
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";
import { 
  Direction, Position, Player, Enemy, GameState, LogMessage, Item, DerivedStats, Skill, ItemType, ItemRarity, ItemMod, Buff, CombatResult
} from './types';
import { ITEMS, MATERIALS, ENEMIES, CLASSES, ClassDefinition, MOD_POOL, generateDungeon } from './constants';
import DungeonRenderer from './components/DungeonRenderer';
import BattleScreen from './components/BattleScreen';
import InventoryScreen from './components/InventoryScreen';
import MerchantScreen from './components/MerchantScreen';
import SkillScreen from './components/SkillScreen';
import Minimap from './components/Minimap';
import BattleTransition from './components/BattleTransition';
import CharacterCard from './components/CharacterCard';
import { sounds } from './soundManager';

const ATB_MAX = 100;
const ATB_TICK_RATE = 50; // ms

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>('TITLE');
  const [showBattleTransition, setShowBattleTransition] = useState(false);
  const [party, setParty] = useState<Player[]>([]);
  const [creatingParty, setCreatingParty] = useState<ClassDefinition[]>([]);
  const [activeEnemies, setActiveEnemies] = useState<Enemy[]>([]);
  const [creationPhase, setCreationPhase] = useState<'SELECTING' | 'CONFIRMING'>('SELECTING');
  
  // Inventory State
  const [sharedInventory, setSharedInventory] = useState<Item[]>([]);
  const [materialsPouch, setMaterialsPouch] = useState<Item[]>([]);
  const [selectedInventoryChar, setSelectedInventoryChar] = useState(0);

  // Merchant State
  const [merchantInventory, setMerchantInventory] = useState<Item[]>([]);
  const [showMerchantPrompt, setShowMerchantPrompt] = useState(false);

  // Dungeon State
  const [dungeonFloors, setDungeonFloors] = useState<number[][][]>([]);
  const [currentFloor, setCurrentFloor] = useState(0);
  const [currentPos, setCurrentPos] = useState<Position>({ x: 1, y: 1 });
  const [currentDir, setCurrentDir] = useState<Direction>(Direction.NORTH);
  const [explored, setExplored] = useState<Record<number, Set<string>>>({});

  // ATB State
  const [atbValues, setAtbValues] = useState<Record<string, number>>({});
  const [activeCharIndex, setActiveCharIndex] = useState<number | null>(null);

  const [gold, setGold] = useState(100); // Reduced starting gold
  const [skeletonSprite, setSkeletonSprite] = useState<string | null>(null);
  const [merchantSprite, setMerchantSprite] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogMessage[]>([]);
  const [combatResult, setCombatResult] = useState<CombatResult | null>(null);

  const logEndRef = useRef<HTMLDivElement>(null);
  const atbTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Music Management
  useEffect(() => {
    if (gameState === 'EXPLORE' || gameState === 'COMBAT') {
      sounds.playMusic(currentFloor);
    } else if (gameState === 'TITLE' || gameState === 'DEATH') {
      sounds.stopMusic();
    }
  }, [gameState, currentFloor]);

  const generateRandomItem = (base: Item, levelFactor: number = 1): Item => {
    if (base.type === 'consumable' || base.type === 'material') return { ...base, rarity: 'NORMAL', mods: [] };
    const roll = Math.random() * 100;
    let rarity: ItemRarity = 'NORMAL';
    let modCount = 0;
    if (roll > 98) { rarity = 'UNIQUE'; modCount = 5; }
    else if (roll > 92) { rarity = 'LEGENDARY'; modCount = 4; }
    else if (roll > 80) { rarity = 'RARE'; modCount = 3; }
    else if (roll > 60) { rarity = 'MAGIC'; modCount = 2; }
    else if (roll > 40) { rarity = 'UNCOMMON'; modCount = 1; }
    const mods: ItemMod[] = [];
    const pool = [...MOD_POOL];
    for (let i = 0; i < modCount; i++) {
      if (pool.length === 0) break;
      const idx = Math.floor(Math.random() * pool.length);
      const modTemplate = pool.splice(idx, 1)[0];
      mods.push({ ...modTemplate, value: Math.floor(modTemplate.value * (1 + (levelFactor - 1) * 0.2)) });
    }
    let finalName = base.name;
    if (mods.length > 0) finalName = `${base.name} ${mods[0].name}`;
    return { ...base, name: rarity === 'UNIQUE' ? `[Unique] ${finalName}` : finalName, rarity, mods, value: Math.floor(base.value * levelFactor * (1 + modCount * 0.5)) };
  };

  const calculateDerivedStats = (ent: Player | Enemy | any): DerivedStats => {
    const equipped = ent.weapon ? [ent.weapon, ent.helm, ent.chest, ent.gloves, ent.boots, ent.accessory].filter(Boolean) as Item[] : [];
    
    // Skill Passives
    let passiveStr = 0;
    let passiveInt = 0;
    let passiveDex = 0;
    let passiveVit = 0;
    let passiveCha = 0;
    let passiveHp = 0;
    let passiveMp = 0;
    let passiveAtk = 0;

    if (ent.skillLevels) {
      Object.entries(ent.skillLevels).forEach(([id, level]) => {
        const lvl = level as number;
        if (id === 'w_pas_tough') passiveVit += lvl * 2;
        if (id === 'w_pas_might') passiveStr += lvl * 2;
        if (id === 'm_pas_flow') passiveInt += lvl * 2;
        if (id === 'm_pas_mind') passiveMp += lvl * 10;
        if (id === 'c_pas_grace') passiveCha += lvl * 2;
        if (id === 'c_pas_faith') passiveVit += lvl * 2;
        if (id === 'b_pas_wild') passiveHp += lvl * 15;
        if (id === 'b_pas_brute') passiveStr += lvl * 2;
        if (id === 'a_pas_swift') passiveDex += lvl * 2;
        if (id === 'a_pas_keen') passiveAtk += lvl * 5;
        if (id === 'r_pas_dead') passiveDex += lvl * 2;
        if (id === 'r_pas_luck') passiveCha += lvl * 2;
      });
    }

    // Gear Modifiers
    const modValues: Record<string, number> = { str: 0, int: 0, dex: 0, vit: 0, atk: 0, def: 0, mAtk: 0, mDef: 0, hp: 0, mp: 0 };
    equipped.forEach(item => { item.mods?.forEach(mod => { modValues[mod.stat] = (modValues[mod.stat] || 0) + mod.value; }); });
    
    // Buff Modifiers
    const buffValues: Record<string, number> = { str: 0, int: 0, dex: 0, vit: 0, atk: 0, def: 0, mAtk: 0, mDef: 0, acc: 0, eva: 0, critChance: 0, maxHp: 0 };
    if (ent.buffs) {
        ent.buffs.forEach((b: Buff) => {
            if (b.stat) buffValues[b.stat] = (buffValues[b.stat] || 0) + b.value;
        });
    }

    // Effective Attributes
    const effectiveStr = ent.str + modValues.str + passiveStr + buffValues.str;
    const effectiveInt = ent.int + modValues.int + passiveInt + buffValues.int;
    const effectiveDex = ent.dex + modValues.dex + passiveDex + buffValues.dex;
    const effectiveVit = ent.vit + modValues.vit + passiveVit + buffValues.vit;
    
    // Gear Base Stats
    const weaponBonus = (ent.weapon?.stat || 0); 
    const armorBonus = [ent.helm, ent.chest, ent.gloves, ent.boots].reduce((sum, i) => sum + (i?.stat || 0), 0);
    const accessoryStat = (ent.accessory?.stat || 0);
    const accessoryMagic = (ent.accessory?.magicStat || 0);

    // Derived Stats Formulas
    // ATK
    const atk = Math.floor(effectiveStr * 2) + weaponBonus + accessoryStat + modValues.atk + passiveAtk + buffValues.atk;
    
    // mATK
    const mAtk = Math.floor(effectiveInt * 2) + (ent.weapon?.magicStat || 0) + accessoryMagic + modValues.mAtk + buffValues.mAtk;
    
    // DEF
    const def = Math.floor(effectiveVit * 1.5) + armorBonus + modValues.def + buffValues.def;
    
    // mDEF
    const mDef = Math.floor(effectiveInt * 1.0) + accessoryMagic + modValues.mDef + buffValues.mDef;
    
    // ACC
    const acc = Math.min(99, Math.floor(85 + (effectiveDex * 0.5) + buffValues.acc));
    
    // EVA
    const eva = Math.min(75, Math.floor(effectiveDex * 0.8) + buffValues.eva);
    
    // Crit Chance
    const critChance = Math.min(80, Math.floor(effectiveDex * 0.5) + buffValues.critChance);
    
    const critDamage = 150 + (effectiveStr * 2);

    // Max HP/MP Calculation including mods and passives
    const baseMaxHp = ent.maxHp ?? ent.hp; 
    const baseMaxMp = ent.maxMp ?? ent.mp;
    const maxHp = baseMaxHp + modValues.hp + passiveHp + buffValues.maxHp;
    const maxMp = baseMaxMp + modValues.mp + passiveMp;

    return { atk, mAtk, def, mDef, acc, eva, critChance, critDamage, maxHp, maxMp };
  };

  const updateExploration = useCallback((p: Position, f: number) => {
    setExplored(prev => {
      const current = new Set(prev[f] || []);
      let changed = false;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const key = `${p.x + dx},${p.y + dy}`;
          if (!current.has(key)) { current.add(key); changed = true; }
        }
      }
      return changed ? { ...prev, [f]: current } : prev;
    });
  }, []);

  useEffect(() => {
    if (gameState === 'EXPLORE') updateExploration(currentPos, currentFloor);
  }, [currentPos, currentFloor, gameState, updateExploration]);

  useEffect(() => {
    const fetchSprites = async () => {
      // Skeleton Sprite fetch
      const skelCached = localStorage.getItem('skeleton_sprite_v4');
      if (skelCached) setSkeletonSprite(skelCached);
      else {
        try {
          const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
          const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: [{ text: 'Pixel art sprite: skeletal undead warrior, front view, isolated on solid black background, retro RPG style' }] },
            config: { imageConfig: { aspectRatio: "1:1" } }
          });
          for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) {
              const dataUrl = `data:image/png;base64,${part.inlineData.data}`;
              setSkeletonSprite(dataUrl);
              localStorage.setItem('skeleton_sprite_v4', dataUrl);
              break;
            }
          }
        } catch (e) { console.error("Skeleton sprite generation failed:", e); }
      }

      // MERCHANT SPRITE - FIXED SEED AND REMOVED BACKGROUND
      const merchCached = localStorage.getItem('merchant_sprite_fixed_54321_v2');
      if (merchCached) {
        setMerchantSprite(merchCached);
      } else {
        try {
          const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
          const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: [{ text: 'low poly pixel art Merchant NPC portrait sprite, focusing on head and torso, radar-line oldschool style graphics, game asset, isolated on strictly transparent background' }] },
            config: { 
              seed: 54321, 
              imageConfig: { aspectRatio: "1:1" }
            }
          });
          for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) {
              const dataUrl = `data:image/png;base64,${part.inlineData.data}`;
              setMerchantSprite(dataUrl);
              localStorage.setItem('merchant_sprite_fixed_54321_v2', dataUrl);
              break;
            }
          }
        } catch (e) { console.error("Merchant fixed sprite generation failed:", e); }
      }
    };
    fetchSprites();
  }, []);

  const addLog = (text: string, type: LogMessage['type'] = 'info') => {
    setLogs(prev => [...prev.slice(-49), { text, type }]);
  };

  const startAtbClock = useCallback(() => {
    if (atbTimerRef.current) return;
    atbTimerRef.current = setInterval(() => {
      setAtbValues(prev => {
        const next = { ...prev };
        let triggeredId: string | null = null;
        party.forEach(p => {
          if (p.hp > 0 && !triggeredId) {
            const fillRate = 1.0 + (p.dex * 0.1);
            next[p.id] = Math.min(ATB_MAX, (next[p.id] || 0) + fillRate);
            if (next[p.id] >= ATB_MAX) triggeredId = p.id;
          }
        });
        activeEnemies.forEach(e => {
          if (e.hp > 0 && !triggeredId) {
            const fillRate = 1.0 + (e.dex * 0.1);
            next[e.instanceId] = Math.min(ATB_MAX, (next[e.instanceId] || 0) + fillRate);
            if (next[e.instanceId] >= ATB_MAX) triggeredId = e.instanceId;
          }
        });
        if (triggeredId) { stopAtbClock(); handleTurn(triggeredId); }
        return next;
      });
    }, ATB_TICK_RATE);
  }, [party, activeEnemies]);

  const stopAtbClock = () => { if (atbTimerRef.current) { clearInterval(atbTimerRef.current); atbTimerRef.current = null; } };

  // Handle Turn Start: Decrement Buffs
  const handleTurn = (id: string) => {
    // Decrement buffs for the acting entity
    if (id.startsWith('hero')) {
        setParty(prev => prev.map(p => {
            if (p.id === id) {
                // Filter out expired buffs
                const activeBuffs = p.buffs.map(b => ({...b, duration: b.duration - 1})).filter(b => b.duration > 0);
                if (activeBuffs.length < p.buffs.length) {
                    // Some expired
                    const expired = p.buffs.filter(b => !activeBuffs.find(ab => ab.id === b.id));
                    expired.forEach(b => addLog(`${b.name} faded from ${p.class}.`, 'info'));
                }
                return { ...p, buffs: activeBuffs };
            }
            return p;
        }));
    } else {
        setActiveEnemies(prev => prev.map(e => {
            if (e.instanceId === id) {
                 const activeBuffs = e.buffs.map(b => ({...b, duration: b.duration - 1})).filter(b => b.duration > 0);
                 return { ...e, buffs: activeBuffs };
            }
            return e;
        }));
    }

    const playerIdx = party.findIndex(p => p.id === id);
    if (playerIdx !== -1) setActiveCharIndex(playerIdx);
    else {
      const enemy = activeEnemies.find(e => e.instanceId === id);
      if (enemy) setTimeout(() => executeEnemyTurn(enemy), 500);
    }
  };

  const executeEnemyTurn = (enemy: Enemy) => {
    const alivePartyIndices = party.map((p, i) => p.hp > 0 ? i : -1).filter(i => i !== -1);
    if (alivePartyIndices.length === 0) { setGameState('DEATH'); return; }
    
    // Enemy Stats Logic
    const enemyStats = calculateDerivedStats(enemy);

    // CHALLENGE: IMPROVED ENEMY AI
    let targetIdx: number;
    // Calculate stats to find lowest HP % using EFFECTIVE max HP
    const partyStats = party.map(p => calculateDerivedStats(p));
    
    const lowestHpIdx = alivePartyIndices.reduce((acc, curr) => 
      (party[curr].hp / partyStats[curr].maxHp < party[acc].hp / partyStats[acc].maxHp) ? curr : acc, alivePartyIndices[0]);
    
    if (Math.random() < 0.4) targetIdx = lowestHpIdx;
    else targetIdx = alivePartyIndices[Math.floor(Math.random() * alivePartyIndices.length)];

    const target = party[targetIdx];
    const targetStats = partyStats[targetIdx];
    const isDefending = target.buffs.some(b => b.id.startsWith('posture_'));

    setAtbValues(prev => ({ ...prev, [enemy.instanceId]: 0 }));
    
    if (Math.random() * 100 < targetStats.eva) {
      addLog(`💨 MISS! ${target.class} dodged ${enemy.name}'s strike!`, 'miss');
      setCombatResult({ targetId: target.id, value: 'MISS', type: 'miss', timestamp: Date.now() });
      sounds.playEffect('miss');
    } else {
      let dmg = Math.max(1, (enemyStats.atk || (enemy.str * 2)) - Math.floor(targetStats.def * 0.5));
      
      const isEnemyCrit = Math.random() < 0.05;
      if (isEnemyCrit) {
        dmg = Math.floor(dmg * 1.5);
        addLog(`👹 CRITICAL! ${enemy.name} brutally rends ${target.class} for ${dmg} damage!`, 'enemy_action');
      } else {
        addLog(`👹 ${enemy.name} strikes ${target.class} for ${dmg} damage!`, 'enemy_action');
      }
      
      if (isDefending) {
          dmg = Math.floor(dmg * 0.5);
          addLog("🛡️ Attack blocked!", 'info');
          setCombatResult({ targetId: target.id, value: 'BLOCK', type: 'block', timestamp: Date.now() });
          // Delay damage number slightly so block text appears first
          setTimeout(() => {
             setCombatResult({ targetId: target.id, value: dmg, type: 'damage', timestamp: Date.now() });
          }, 300);
      } else {
          setCombatResult({ targetId: target.id, value: dmg, type: isEnemyCrit ? 'crit' : 'damage', timestamp: Date.now() });
      }

      setParty(prev => {
        const next = [...prev];
        next[targetIdx] = { ...target, hp: Math.max(0, target.hp - dmg) };
        return next;
      });
      sounds.playEffect('hit');
      if (party[targetIdx].hp - dmg <= 0) addLog(`💀 ${target.class} has fallen!`, 'combat');
    }
    if (party.every(p => p.hp <= 0)) setGameState('DEATH');
    else setTimeout(startAtbClock, 600);
  };

  const resetAtb = (id: string) => { setAtbValues(prev => ({ ...prev, [id]: 0 })); setActiveCharIndex(null); startAtbClock(); };

  const spawnEnemies = () => {
    const enemyCount = Math.floor(Math.random() * 2) + 2;
    const potential = ENEMIES.filter(e => e.level <= currentFloor + 2);
    const newEnemies: Enemy[] = [];
    const newAtb: Record<string, number> = {};
    for (let i = 0; i < enemyCount; i++) {
      const template = potential[Math.floor(Math.random() * potential.length)];
      const instId = `enemy-${Date.now()}-${i}`;
      
      // Removed auto-scaling to follow exact stats
      newEnemies.push({
        ...template, 
        instanceId: instId,
        hp: template.maxHp,
        maxHp: template.maxHp,
        mp: template.maxMp,
        maxMp: template.maxMp,
        buffs: []
      });
      newAtb[instId] = Math.random() * 30;
    }
    party.forEach(p => newAtb[p.id] = Math.random() * 40);
    setAtbValues(newAtb);
    setActiveEnemies(newEnemies);
    setShowBattleTransition(true);
    addLog(`⚔️ ENCOUNTER! Monsters emerge from the shadows.`, 'combat');
    setTimeout(() => { setGameState('COMBAT'); startAtbClock(); }, 200);
  };

  const move = (dirMod: number) => {
    if (gameState !== 'EXPLORE') return;
    const vecs = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
    const vec = vecs[currentDir];
    const nx = currentPos.x + vec.x * -dirMod;
    const ny = currentPos.y + vec.y * -dirMod;
    
    // Safety check for map existence
    if (!dungeonFloors[currentFloor]) return;
    
    const currentMap = dungeonFloors[currentFloor];
    if (ny < 0 || ny >= currentMap.length || nx < 0 || nx >= currentMap[0].length || currentMap[ny][nx] === 1) return;
    sounds.playEffect('move');
    setCurrentPos({ x: nx, y: ny });
    checkSquare(nx, ny);
  };

  const turn = (rot: number) => {
    if (gameState !== 'EXPLORE') return;
    sounds.playEffect('turn');
    setCurrentDir((currentDir + rot + 4) % 4);
  };

  const checkSquare = (x: number, y: number) => {
    if (!dungeonFloors[currentFloor]) return;
    const currentMap = dungeonFloors[currentFloor];
    const tile = currentMap[y][x];
    
    if (tile === 4) {
      sounds.playEffect('loot');
      const baseItem = ITEMS[Math.floor(Math.random() * ITEMS.length)];
      const rolledItem = generateRandomItem(baseItem, 1 + currentFloor * 0.2);
      setSharedInventory(prev => [...prev, rolledItem]);
      // Reduced gold finding
      const goldRoll = 25 + Math.floor(Math.random() * 25);
      setGold(g => g + goldRoll);
      addLog(`💰 Found ${rolledItem.name} and ${goldRoll} gold coins!`, 'loot');
      
      // Update map state to remove chest
      const newFloors = [...dungeonFloors];
      const newMap = [...newFloors[currentFloor]];
      const newRow = [...newMap[y]];
      newRow[x] = 0;
      newMap[y] = newRow;
      newFloors[currentFloor] = newMap;
      setDungeonFloors(newFloors);
      
    } else if (tile === 3) {
      sounds.playEffect('stairs');
      if (currentFloor + 1 >= dungeonFloors.length) {
          // Reached end of generated floors - for now just restart or show victory
          addLog(`🏆 You have conquered the final floor! Returning to surface...`, 'combat');
          setTimeout(() => setGameState('TITLE'), 3000);
      } else { 
          setCurrentFloor(f => f + 1); 
          // Reset to 1,1 for new floor (generator ensures 1,1 is safe)
          setCurrentPos({ x: 1, y: 1 }); 
      }
    } else if (tile === 5) {
      setShowMerchantPrompt(true);
    } else if (Math.random() < 0.18) spawnEnemies(); 
  };

  const generateMerchantStock = () => {
    const levels = party.map(p => p.level);
    levels.sort((a, b) => a - b);
    const medianLevel = levels[Math.floor(levels.length / 2)];
    // Economic pressure: Items get expensive fast
    const levelFactor = 1.25 + (medianLevel - 1) * 0.25; 
    const stock: Item[] = [];
    const count = 5 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const base = ITEMS[Math.floor(Math.random() * ITEMS.length)];
      const item = generateRandomItem(base, levelFactor);
      stock.push(item);
    }
    setMerchantInventory(stock);
  };

  const handleAttack = (targetId: string) => {
    if (activeCharIndex === null) return;
    const attacker = party[activeCharIndex];
    const stats = calculateDerivedStats(attacker);
    const target = activeEnemies.find(e => e.instanceId === targetId);
    if (!target || target.hp <= 0) return;
    
    // Enemy Target Stats
    const targetStats = calculateDerivedStats(target);

    addLog(`⚔️ ${attacker.class} strikes at ${target.name}...`, 'player_action');
    if (Math.random() * 100 > stats.acc) {
      sounds.playEffect('miss');
      addLog(`💨 MISS! The attack whistled past the target.`, 'miss');
      setCombatResult({ targetId, value: 'MISS', type: 'miss', timestamp: Date.now() });
    } else {
      let dmg = Math.max(1, stats.atk - Math.floor(targetStats.def * 0.5));
      const isCrit = Math.random() * 100 < stats.critChance;
      if (isCrit) {
        dmg = Math.floor(dmg * (stats.critDamage / 100));
        sounds.playEffect('crit');
        addLog(`🌟 CRITICAL HIT! 💥 ${target.name} is devastated for ${dmg} damage!`, 'crit');
      } else {
        sounds.playEffect('attack');
        addLog(`💥 ${target.name} takes ${dmg} damage.`, 'damage');
      }
      setCombatResult({ targetId, value: dmg, type: isCrit ? 'crit' : 'damage', timestamp: Date.now() });

      const newEnemies = activeEnemies.map(e => e.instanceId === targetId ? { ...e, hp: Math.max(0, e.hp - dmg) } : e);
      setActiveEnemies(newEnemies);
      if (newEnemies.filter(e => e.hp > 0).length === 0) { handleVictory(newEnemies); return; }
    }
    resetAtb(attacker.id);
  };

  const handleDefend = () => {
    if (activeCharIndex === null) return;
    const defender = party[activeCharIndex];
    
    // Add buffs
    const defBuff: Buff = { id: 'posture_def', name: 'Defending', type: 'buff', stat: 'def', value: 50, duration: 1 };
    const mDefBuff: Buff = { id: 'posture_mdef', name: 'Defending', type: 'buff', stat: 'mDef', value: 50, duration: 1 };
    
    setParty(prev => prev.map((p, i) => {
        if (i === activeCharIndex) {
            // Filter out old defending buffs if any
            const otherBuffs = p.buffs.filter(b => !b.id.startsWith('posture_'));
            return { ...p, buffs: [...otherBuffs, defBuff, mDefBuff] };
        }
        return p;
    }));

    sounds.playEffect('skill');
    addLog(`🛡️ ${defender.class} adopts a defensive stance.`, 'player_action');
    setCombatResult({ targetId: defender.id, value: 'DEFEND', type: 'block', timestamp: Date.now() });
    resetAtb(defender.id);
  };

  const handleSkill = (skill: Skill, targetId: string) => {
    if (activeCharIndex === null) return;
    const attacker = party[activeCharIndex];
    const stats = calculateDerivedStats(attacker);
    const skillLevel = attacker.skillLevels[skill.id] || 0; // Fixed default level
    
    if (skillLevel <= 0) {
      addLog(`${attacker.class} has not learned ${skill.name} yet!`, 'miss');
      return;
    }

    const levelPowerMult = 1 + (skillLevel - 1) * 0.2;
    
    sounds.playEffect('skill');
    addLog(`🔥 ${attacker.class} uses skill: ${skill.name} (Lv.${skillLevel})!`, 'player_action');
    setParty(prev => prev.map(m => m.id === attacker.id ? { ...m, mp: m.mp - skill.cost } : m));

    if (skill.isAoe) {
      if (skill.targetType === 'enemy') {
        const newEnemies = activeEnemies.map(e => {
            if (e.hp <= 0) return e;
            const power = (skill.basePower || 1.0) * levelPowerMult;
            const dmg = skill.type === 'attack' ? Math.floor(stats.atk * power) : Math.floor(stats.mAtk * power);
            return { ...e, hp: Math.max(0, e.hp - dmg) };
        });
        
        // Stagger visuals for AOE
        activeEnemies.forEach((e, i) => {
            if (e.hp <= 0) return;
            const power = (skill.basePower || 1.0) * levelPowerMult;
            const dmg = skill.type === 'attack' ? Math.floor(stats.atk * power) : Math.floor(stats.mAtk * power);
            setTimeout(() => {
                setCombatResult({ targetId: e.instanceId, value: dmg, type: 'damage', timestamp: Date.now() });
                addLog(`💥 ${e.name} takes ${dmg} AoE damage.`, 'damage');
            }, i * 150);
        });

        setActiveEnemies(newEnemies);
        if (newEnemies.filter(e => e.hp > 0).length === 0) { handleVictory(newEnemies); return; }
      } else if (skill.targetType === 'ally') {
          // HEAL or BUFF ALL
          if (skill.type === 'heal' || skill.id === 'm_surge') {
            const healAmt = skill.type === 'heal' ? Math.floor(attacker.int * 1.5 * levelPowerMult) : 0;
            
            // Stagger visuals
            party.forEach((m, i) => {
                if (m.hp <= 0) return;
                setTimeout(() => {
                    const val = (skill.type === 'special' && skill.id === 'm_surge') ? 15 * skillLevel : healAmt;
                    setCombatResult({ targetId: m.id, value: val, type: 'heal', timestamp: Date.now() });
                }, i * 150);
            });

            setParty(prev => prev.map(m => {
              if (m.hp <= 0) return m;
              const targetStats = calculateDerivedStats(m);
              if (skill.type === 'special' && skill.id === 'm_surge') return { ...m, mp: Math.min(targetStats.maxMp, m.mp + (15 * skillLevel)) };
              return { ...m, hp: Math.min(targetStats.maxHp, m.hp + healAmt) };
            }));
            if (healAmt > 0) addLog(`💚 HEAL! Restored ${healAmt} HP to all allies.`, 'heal');
          } else if (skill.type === 'buff') {
            // e.g., b_shout
            setParty(prev => prev.map(m => {
                 if (m.hp <= 0) return m;
                 let newBuffs = [...m.buffs];
                 if (skill.id === 'b_shout') {
                    // Remove old instance
                    newBuffs = newBuffs.filter(b => b.id !== 'b_shout');
                    newBuffs.push({ id: 'b_shout', name: 'War Cry', type: 'buff', stat: 'atk', value: Math.floor(stats.atk * 0.2 * levelPowerMult), duration: 3 });
                 }
                 setCombatResult({ targetId: m.id, value: 'BUFF', type: 'heal', timestamp: Date.now() });
                 return { ...m, buffs: newBuffs };
            }));
            addLog(`🛡️ Party feels the power of the War Cry!`, 'info');
          }
      }
    } else {
      if (skill.targetType === 'enemy' || (skill.type === 'special' && skill.id === 'r_gold')) {
        const target = activeEnemies.find(e => e.instanceId === targetId);
        if (target) {
          let dmg = 0;
          const power = (skill.basePower || 1.0) * levelPowerMult;

          if (skill.id === 'r_stab') dmg = Math.floor(stats.atk * power);
          else if (skill.id === 'b_blood') {
            dmg = Math.floor(stats.atk * power);
            setParty(prev => prev.map(m => m.id === attacker.id ? { ...m, hp: Math.min(stats.maxHp, m.hp + Math.floor(dmg * 0.3)) } : m));
            setCombatResult({ targetId: attacker.id, value: Math.floor(dmg * 0.3), type: 'heal', timestamp: Date.now() });
          }
          else if (skill.id === 'r_gold') {
              dmg = 5;
              setGold(g => g + (10 * skillLevel));
              addLog(`💰 Stole ${10 * skillLevel} gold!`, 'loot');
          }
          else dmg = skill.type === 'attack' ? Math.floor(stats.atk * power) : Math.floor(stats.mAtk * power);
          
          setCombatResult({ targetId: target.instanceId, value: dmg, type: 'damage', timestamp: Date.now() });

          // Apply Debuffs
          let newEnemy = { ...target, hp: Math.max(0, target.hp - dmg) };
          if (skill.id === 'w_bash') {
              // Daze: Reduce ATB
              setAtbValues(prev => ({...prev, [targetId]: Math.max(0, (prev[targetId] || 0) - 30)}));
              addLog(`${target.name} is dazed! ATB reduced.`, 'info');
          } else if (skill.id === 'r_pois') {
               newEnemy.buffs = [...newEnemy.buffs.filter(b => b.id !== 'poison'), { id: 'poison', name: 'Poison', type: 'debuff', stat: 'def', value: -5, duration: 3 }];
               addLog(`${target.name} is poisoned!`, 'info');
          } else if (skill.id === 'a_fire') {
               newEnemy.buffs = [...newEnemy.buffs.filter(b => b.id !== 'burn'), { id: 'burn', name: 'Burn', type: 'debuff', stat: 'def', value: -10, duration: 2 }];
               addLog(`${target.name} is burning!`, 'info');
          }

          const newEnemies = activeEnemies.map(e => e.instanceId === targetId ? newEnemy : e);
          setActiveEnemies(newEnemies);
          addLog(`💥 ${target.name} takes ${dmg} damage.`, 'damage');
          if (newEnemies.filter(e => e.hp > 0).length === 0) { handleVictory(newEnemies); return; }
        }
      } else if (skill.targetType === 'ally' || skill.targetType === 'self') {
        const target = party.find(p => p.id === targetId) || attacker;
        const targetStats = calculateDerivedStats(target);

        if (skill.type === 'heal') {
          const healAmt = Math.floor((30 + (attacker.int * 2)) * levelPowerMult);
          setParty(prev => prev.map(m => m.id === target.id ? { ...m, hp: Math.min(targetStats.maxHp, m.hp + healAmt) } : m));
          sounds.playEffect('heal');
          setCombatResult({ targetId: target.id, value: healAmt, type: 'heal', timestamp: Date.now() });
          addLog(`💚 HEAL! Restored ${healAmt} HP to the target.`, 'heal');
        } else if (skill.type === 'buff') {
          setParty(prev => prev.map(m => {
              if (m.id !== target.id) return m;
              
              let newBuffs = [...m.buffs];
              let buffsToAdd: Buff[] = [];

              if (skill.id === 'w_sw') { // Shield Wall: +DEF
                  buffsToAdd.push({ id: 'w_sw', name: 'Shield Wall', type: 'buff', stat: 'def', value: Math.floor(targetStats.def * 0.5), duration: 3 });
              } else if (skill.id === 'm_shld') { // Mana Shield: +mDEF
                  buffsToAdd.push({ id: 'm_shld', name: 'Mana Shield', type: 'buff', stat: 'mDef', value: Math.floor(targetStats.mDef * 0.5), duration: 3 });
              } else if (skill.id === 'c_bless') { // Blessing: +STR/INT/DEX/VIT
                  buffsToAdd.push({ id: 'c_bless_s', name: 'Blessing (Str)', type: 'buff', stat: 'str', value: Math.ceil(target.str * 0.2), duration: 3 });
                  buffsToAdd.push({ id: 'c_bless_i', name: 'Blessing (Int)', type: 'buff', stat: 'int', value: Math.ceil(target.int * 0.2), duration: 3 });
              } else if (skill.id === 'b_endure') { // Endure: +VIT (Max HP implicitly)
                  buffsToAdd.push({ id: 'b_endure', name: 'Endure', type: 'buff', stat: 'vit', value: Math.ceil(target.vit * 0.5), duration: 3 });
                  // Heal a bit to represent the "HP gain" feeling immediately
                  m.hp = Math.min(targetStats.maxHp + 50, m.hp + 50); 
              } else if (skill.id === 'a_eye') { // Eagle Eye: +ACC +CRIT
                   buffsToAdd.push({ id: 'a_eye_a', name: 'Eagle Eye', type: 'buff', stat: 'acc', value: 20, duration: 3 });
                   buffsToAdd.push({ id: 'a_eye_c', name: 'Eagle Eye', type: 'buff', stat: 'critChance', value: 20, duration: 3 });
              } else if (skill.id === 'r_inv') { // Vanish: +EVA
                   buffsToAdd.push({ id: 'r_inv', name: 'Vanish', type: 'buff', stat: 'eva', value: 30, duration: 2 });
              }

              // Remove existing same ID buffs and add new ones
              buffsToAdd.forEach(newB => {
                  newBuffs = newBuffs.filter(b => b.id !== newB.id);
                  newBuffs.push(newB);
              });
              
              setCombatResult({ targetId: m.id, value: 'BUFF', type: 'heal', timestamp: Date.now() });
              return { ...m, buffs: newBuffs };
          }));
          addLog(`🛡️ ${target.class} receives powerful buffs!`, 'info');
        }
      }
    }
    resetAtb(attacker.id);
  };

  const handleVictory = (finalEnemies: Enemy[]) => {
    stopAtbClock();
    sounds.playEffect('victory');
    const totalXp = finalEnemies.reduce((sum, e) => sum + e.xpValue, 0);
    let totalGold = finalEnemies.reduce((sum, e) => sum + e.goldValue, 0);
    const droppedItems: Item[] = [];
    const droppedMaterials: Item[] = [];
    finalEnemies.forEach(e => {
      if (Math.random() < 0.3) { // Even lower material drop rate
        const mat = MATERIALS[Math.floor(Math.random() * MATERIALS.length)];
        droppedMaterials.push({ ...mat, rarity: 'NORMAL' });
      }
      if (Math.random() < 0.15) { // Even lower gear drop rate
        const baseItem = ITEMS[Math.floor(Math.random() * ITEMS.length)];
        droppedItems.push(generateRandomItem(baseItem, 1 + currentFloor * 0.2));
      }
      totalGold += Math.floor(Math.random() * 8);
    });
    setGold(g => g + totalGold);
    setSharedInventory(prev => [...prev, ...droppedItems]);
    setMaterialsPouch(prev => [...prev, ...droppedMaterials]);
    
    setParty(p => p.map(m => {
        const nextXp = m.xp + Math.floor(totalXp / 3);
        const xpToLevel = m.level * 150; // PUNISHING XP CURVE
        let leveledUp = false;
        let curXp = nextXp;
        let nextLevel = m.level;
        let skillPoints = m.skillPoints;

        if (curXp >= xpToLevel) { 
          leveledUp = true;
          nextLevel++; 
          curXp -= xpToLevel; 
          skillPoints += 1; 
          addLog(`🎊 LEVEL UP! ${m.class} reached level ${nextLevel}! +1 Skill Point.`, 'level'); 
        }

        const nextMaxHp = m.maxHp + (leveledUp ? 8 : 0); // Update base maxHp

        return { 
            ...m, 
            xp: curXp, 
            level: nextLevel, 
            skillPoints: skillPoints,
            maxHp: nextMaxHp,
            hp: Math.min(nextMaxHp, m.hp + 2), // Recalculate caps on next render, but for now safe to use base
            str: m.str + (leveledUp ? 1 : 0),
            vit: m.vit + (leveledUp ? 1 : 0),
            int: m.int + (leveledUp ? 1 : 0),
            dex: m.dex + (leveledUp ? 1 : 0),
            buffs: [] // Clear buffs on victory
        };
    }));
    addLog(`🏆 VICTORY! Gathered ${totalGold} gold.`, 'loot');
    setGameState('EXPLORE');
  };

  const handleEquip = (item: Item, playerIndex: number) => {
    const slot = item.type as keyof Player;
    const oldItem = (party[playerIndex] as any)[slot];
    
    setSharedInventory(prev => {
      let next = prev.filter(i => i !== item);
      if (oldItem) next = [...next, oldItem];
      return next;
    });

    setParty(prev => {
      const next = [...prev];
      next[playerIndex] = { ...next[playerIndex], [slot]: item };
      return next;
    });
    sounds.playEffect('loot');
  };

  const handleUnequip = (type: ItemType, playerIndex: number) => {
    const item = (party[playerIndex] as any)[type];
    if (!item) return;

    setSharedInventory(prev => [...prev, item]);
    setParty(prev => {
      const next = [...prev];
      next[playerIndex] = { ...next[playerIndex], [type]: null };
      return next;
    });
    sounds.playEffect('loot');
  };

  const handleUseItem = (item: Item, playerIndex: number) => {
    if (item.type === 'consumable') {
      setSharedInventory(prev => prev.filter(i => i !== item));
      setParty(prev => {
        const next = [...prev];
        const stats = calculateDerivedStats(next[playerIndex]); // Get effective max HP
        next[playerIndex] = { 
          ...next[playerIndex], 
          hp: Math.min(stats.maxHp, next[playerIndex].hp + (item.stat || 0)) 
        };
        return next;
      });
      sounds.playEffect('heal');
      addLog(`🧪 Used ${item.name} on ${party[playerIndex].class}.`, 'heal');
    }
  };

  const handleAddChar = (cls: ClassDefinition) => {
    if (creatingParty.length < 3) {
      setCreatingParty(prev => {
        const next = [...prev, cls];
        if (next.length === 3) setCreationPhase('CONFIRMING');
        return next;
      });
      sounds.playEffect('loot');
    }
  };

  const handleConfirmParty = () => {
    const floors = generateDungeon();
    setDungeonFloors(floors);
    
    const newParty: Player[] = creatingParty.map((cls, i) => ({
      id: `hero_${Date.now()}_${i}`,
      class: cls.type,
      name: cls.type,
      level: 1,
      xp: 0,
      hp: cls.hp, maxHp: cls.hp,
      mp: cls.mp, maxMp: cls.mp,
      str: cls.str, int: cls.int, dex: cls.dex, vit: cls.vit, cha: cls.cha,
      inventory: [],
      weapon: null, helm: null, chest: null, gloves: null, boots: null, accessory: null,
      skills: cls.skillPool,
      skillPoints: 0,
      skillLevels: cls.starterSkillIds.reduce((acc, id) => ({...acc, [id]: 1}), {}),
      buffs: []
    }));

    setParty(newParty);
    setCurrentFloor(0);
    setCurrentPos({x: 1, y: 1});
    setExplored({});
    setGameState('EXPLORE');
    sounds.playEffect('victory');
    addLog("The descent begins...", 'info');
  };

  const handleUpgradeSkill = (playerIndex: number, skillId: string) => {
    setParty(prev => {
      const next = [...prev];
      const p = next[playerIndex];
      if (p.skillPoints > 0) {
        const cur = p.skillLevels[skillId] || 0;
        if (cur < 5) {
          p.skillPoints--;
          p.skillLevels = { ...p.skillLevels, [skillId]: cur + 1 };
          addLog(`✨ ${p.class} upgraded skill!`, 'level');
          sounds.playEffect('loot');
        }
      }
      return next;
    });
  };

  const handleBuy = (item: Item) => {
    if (gold >= item.value) {
      setGold(g => g - item.value);
      setSharedInventory(prev => [...prev, item]);
      setMerchantInventory(prev => prev.filter(i => i.id !== item.id));
      sounds.playEffect('loot');
      addLog(`Bought ${item.name}`, 'loot');
    } else {
      sounds.playEffect('miss');
    }
  };

  const handleSell = (item: Item) => {
    const val = Math.floor(item.value / 2);
    setGold(g => g + val);
    setSharedInventory(prev => prev.filter(i => i !== item));
    setMerchantInventory(prev => [...prev, item]);
    sounds.playEffect('loot');
    addLog(`Sold ${item.name} for ${val}G`, 'loot');
  };

  const renderLogs = () => (
    <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-1 text-[10px] md:text-xs font-mono bg-black/60 h-full">
        {logs.map((msg, i) => {
            let color = 'text-emerald-500';
            if (msg.type === 'damage') color = 'text-red-400';
            if (msg.type === 'heal') color = 'text-green-400';
            if (msg.type === 'loot') color = 'text-yellow-400';
            if (msg.type === 'crit') color = 'text-orange-500 font-bold';
            if (msg.type === 'miss') color = 'text-gray-500 italic';
            if (msg.type === 'level') color = 'text-cyan-400 font-black';
            if (msg.type === 'combat') color = 'text-red-600 font-bold';
            
            return (
                <div key={i} className={`${color} leading-tight break-words border-l-2 border-transparent pl-1 hover:border-emerald-500/30`}>
                    <span className="opacity-30 mr-2 text-[8px]">[{new Date().toLocaleTimeString().split(' ')[0]}]</span>
                    {msg.text}
                </div>
            );
        })}
        <div ref={logEndRef} />
    </div>
  );

  useEffect(() => {
    if (logEndRef.current) {
        logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  return (
    <div className="flex flex-col h-full w-full bg-black text-emerald-500 font-mono select-none overflow-hidden max-w-lg md:max-w-6xl md:h-[90vh] md:border-4 md:border-emerald-950 md:shadow-2xl mx-auto border-x-2 border-emerald-950 relative">
      {/* ... previous content ... */}
      {showBattleTransition && <BattleTransition onComplete={() => setShowBattleTransition(false)} />}
      
      {showMerchantPrompt && (
        <div className="absolute inset-0 z-[100] bg-black/80 flex items-center justify-center p-8 animate-in fade-in duration-300">
            <div className="bg-black border-4 border-emerald-900 p-6 w-full shadow-[0_0_50px_rgba(0,0,0,1)] flex flex-col items-center gap-6 max-w-md">
                <div className="text-center flex flex-col items-center">
                    {merchantSprite ? (
                      <div className="w-24 h-24 mb-4 border-2 border-emerald-900 bg-emerald-950/20 p-2 shadow-[0_0_20px_rgba(51,255,51,0.2)]">
                        <img src={merchantSprite} className="w-full h-full object-contain pixelated" alt="Merchant" />
                      </div>
                    ) : (
                      <div className="text-3xl mb-2">💎</div>
                    )}
                    <h3 className="text-xl font-black text-emerald-400 tracking-widest uppercase mb-2">Merchant</h3>
                    <p className="text-[10px] md:text-base text-emerald-700 leading-tight">"Greetings, travelers. Looking to browse my wares or offload some findings?"</p>
                </div>
                <div className="flex gap-4 w-full">
                    <button onClick={() => { setShowMerchantPrompt(false); generateMerchantStock(); setGameState('MERCHANT'); }} className="flex-1 retro-button py-3 text-sm">YES, TRADE</button>
                    <button onClick={() => setShowMerchantPrompt(false)} className="flex-1 retro-button py-3 text-sm border-red-900 text-red-500 hover:bg-red-900">NOT NOW</button>
                </div>
            </div>
        </div>
      )}

      {gameState === 'TITLE' && (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-12">
          <h1 className="text-4xl font-bold uppercase tracking-tighter leading-none">Dungeon of the</h1>
          <h1 className="text-red-600 text-6xl font-black tracking-widest drop-shadow-[0_0_15px_rgba(255,0,0,0.5)]">CRIMSON EYE</h1>
          <button onClick={() => { sounds.init(); setGameState('CREATION'); setCreatingParty([]); setCreationPhase('SELECTING'); }} className="retro-button px-12 py-4 text-xl">NEW QUEST</button>
        </div>
      )}

      {gameState === 'CREATION' && (
        <div className="flex-1 flex flex-col p-4 overflow-hidden bg-[radial-gradient(circle_at_50%_0%,#051505_0%,#000_70%)]">
          {creationPhase === 'SELECTING' ? (
            <>
              <div className="text-center mb-6 border-b-2 border-emerald-900 pb-2">
                <h2 className="text-2xl font-black tracking-[0.3em] text-emerald-400">SELECT HERO ({creatingParty.length}/3)</h2>
                <div className="flex justify-center gap-2 mt-2">
                   {[0,1,2].map(i => (
                     <div key={i} className={`w-3 h-3 border ${i < creatingParty.length ? 'bg-emerald-500 border-emerald-300' : 'border-emerald-900'}`} />
                   ))}
                </div>
              </div>
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 overflow-y-auto custom-scrollbar pr-1">
                {CLASSES.map(cls => (
                  <div key={cls.type} className="border-2 border-emerald-900 p-3 flex gap-4 bg-emerald-950/10 hover:border-emerald-500 transition-all group">
                    <div className="flex-1">
                        <div className="flex justify-between items-start mb-1">
                            <h3 className="text-lg font-black text-white group-hover:text-emerald-400">{cls.type}</h3>
                            <button onClick={() => handleAddChar(cls)} className="bg-emerald-500 text-black text-[10px] px-4 py-1.5 font-black hover:bg-emerald-300">ADD TO PARTY</button>
                        </div>
                        <p className="text-[10px] text-emerald-700 leading-tight mb-3">"{cls.description}"</p>
                        <div className="grid grid-cols-4 gap-1">
                            <div className="stat-preview">STR {cls.str}</div>
                            <div className="stat-preview">INT {cls.int}</div>
                            <div className="stat-preview">DEX {cls.dex}</div>
                            <div className="stat-preview border-r-0">VIT {cls.vit}</div>
                            <div className="stat-preview text-cyan-400">HP {cls.hp}</div>
                            <div className="stat-preview text-blue-400 border-r-0">MP {cls.mp}</div>
                        </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center animate-in fade-in zoom-in duration-500">
               <div className="text-center mb-10">
                  <h2 className="text-3xl font-black text-white tracking-widest uppercase mb-2">Final Review</h2>
                  <p className="text-xs text-emerald-700">DO YOU WISH TO PROCEED WITH THIS EXPEDITION?</p>
               </div>
               <div className="flex flex-col md:flex-row gap-4 mb-12">
                 {creatingParty.map((c, i) => (
                   <div key={i} className="animate-in slide-in-from-bottom duration-500" style={{ animationDelay: `${i * 100}ms` }}>
                    <CharacterCard player={c} stats={calculateDerivedStats(c)} />
                   </div>
                 ))}
               </div>
               <div className="flex flex-col gap-4 w-full max-w-xs">
                 <button onClick={handleConfirmParty} className="retro-button py-5 text-xl bg-emerald-500 text-black border-emerald-300">START QUEST</button>
                 <button onClick={() => { setCreatingParty([]); setCreationPhase('SELECTING'); }} className="retro-button py-2 text-[10px] border-red-900 text-red-500">REFORGE PARTY</button>
               </div>
            </div>
          )}
          <style dangerouslySetInnerHTML={{ __html: `
            .stat-preview {
                font-size: 8px;
                color: #33ff33;
                border-right: 1px solid #063306;
                font-weight: bold;
                text-align: center;
                opacity: 0.6;
            }
          `}} />
        </div>
      )}

      {gameState === 'EXPLORE' && (
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Main Area: Dungeon + PC Logs */}
          <div className="w-full md:w-2/3 flex flex-col relative border-r border-emerald-900">
            <div className="relative">
                <DungeonRenderer 
                  pos={currentPos} 
                  dir={currentDir} 
                  floor={currentFloor} 
                  merchantSprite={merchantSprite}
                  mapData={dungeonFloors[currentFloor]}
                />
            </div>
            {/* Desktop Only Logs - Placed under dungeon view */}
            <div className="hidden md:flex flex-1 min-h-0 border-t border-emerald-900">
                 {renderLogs()}
            </div>
          </div>

          {/* Sidebar: Stats, Minimap, Controls */}
          <div className="w-full md:w-1/3 flex flex-col md:bg-black/90 md:h-full">
            <div className="p-3 md:p-4 border-b border-emerald-900 flex flex-col gap-4">
                 <div className="flex justify-center">
                    <Minimap 
                      pos={currentPos} 
                      dir={currentDir} 
                      floor={currentFloor} 
                      explored={explored[currentFloor] || new Set()}
                      mapData={dungeonFloors[currentFloor]} 
                    />
                 </div>
                 
                 <div className="flex justify-center gap-2">
                    <button onClick={() => move(-1)} className="retro-button p-3 text-lg leading-none">▲</button>
                 </div>
                 <div className="flex justify-center gap-2">
                    <button onClick={() => turn(-1)} className="retro-button p-3 text-lg leading-none">◀</button>
                    <button onClick={() => move(1)} className="retro-button p-3 text-lg leading-none">▼</button>
                    <button onClick={() => turn(1)} className="retro-button p-3 text-lg leading-none">▶</button>
                 </div>
            </div>

            {/* Party Stats */}
            <div className="p-3 grid grid-cols-3 md:grid-cols-1 gap-2 border-t md:border-t-0 border-emerald-900 bg-black/80 md:bg-transparent md:overflow-y-auto">
                {party.map(p => {
                  const stats = calculateDerivedStats(p);
                  return (
                    <div key={p.id} className={`text-[8px] md:text-xs border p-1 md:p-2 ${p.hp <= 0 ? 'border-red-900 bg-red-950/20 opacity-50' : 'border-emerald-900 md:bg-emerald-950/10'}`}>
                        <div className={`font-bold uppercase ${p.hp <= 0 ? 'text-red-500' : 'text-white'} md:mb-1`}>{p.class} {p.hp <= 0 ? 'KO' : ''}</div>
                        <div className="flex justify-between"><span>HP:</span> <span>{p.hp}/{stats.maxHp}</span></div>
                        <div className="flex justify-between"><span>MP:</span> <span>{p.mp}/{stats.maxMp}</span></div>
                        <div className="flex justify-between text-[6px] md:text-[9px] opacity-40 md:mt-1"><span>LVL: {p.level} | SP: {p.skillPoints}</span></div>
                    </div>
                  );
                })}
            </div>

             {/* Action Buttons */}
            <div className="p-2 flex gap-2 border-t border-emerald-900 mt-auto md:mt-0">
                <button onClick={() => setGameState('INVENTORY')} className="flex-1 retro-button py-2 text-[8px] md:text-sm border-emerald-400 bg-emerald-950/40">🎒 BAG</button>
                <button onClick={() => setGameState('SKILLS')} className="flex-1 retro-button py-2 text-[8px] md:text-sm border-cyan-400 bg-cyan-950/40">✨ SKILLS</button>
            </div>

             {/* Mobile Only Logs */}
            <div className="flex-1 p-2 flex flex-col gap-2 overflow-hidden bg-black/40 md:hidden min-h-[100px]">
                {renderLogs()}
            </div>
          </div>
        </div>
      )}
      
      {/* Overlays / Auxiliary Screens - Centered on PC */}
      {gameState === 'SKILLS' && (
        <div className="absolute inset-0 z-50 md:flex md:items-center md:justify-center md:bg-black/80 md:backdrop-blur-sm">
            <div className="w-full h-full md:max-w-3xl md:h-[80vh] md:relative">
                <SkillScreen 
                party={party}
                selectedCharIndex={selectedInventoryChar}
                onSelectChar={setSelectedInventoryChar}
                onUpgradeSkill={handleUpgradeSkill}
                onClose={() => setGameState('EXPLORE')}
                calculateStats={calculateDerivedStats}
                />
            </div>
        </div>
      )}
      {gameState === 'INVENTORY' && (
        <div className="absolute inset-0 z-50 md:flex md:items-center md:justify-center md:bg-black/80 md:backdrop-blur-sm">
            <div className="w-full h-full md:max-w-4xl md:h-[85vh] md:relative">
                <InventoryScreen 
                party={party}
                selectedCharIndex={selectedInventoryChar}
                onSelectChar={setSelectedInventoryChar}
                sharedInventory={sharedInventory}
                materialsPouch={materialsPouch}
                gold={gold}
                onClose={() => setGameState('EXPLORE')}
                onEquip={handleEquip}
                onUnequip={handleUnequip}
                onUse={handleUseItem}
                onDrop={(idx) => setSharedInventory(prev => prev.filter((_, i) => i !== idx))}
                onDropMaterial={(idx) => setMaterialsPouch(prev => prev.filter((_, i) => i !== idx))}
                calculateStats={calculateDerivedStats}
                />
            </div>
        </div>
      )}
      {/* ... merchant and death screens ... */}
      {gameState === 'MERCHANT' && (
        <div className="absolute inset-0 z-50 md:flex md:items-center md:justify-center md:bg-black/80 md:backdrop-blur-sm">
             <div className="w-full h-full md:max-w-2xl md:h-[70vh] md:relative">
                <MerchantScreen 
                merchantInventory={merchantInventory}
                playerInventory={sharedInventory}
                gold={gold}
                merchantSprite={merchantSprite}
                onBuy={handleBuy}
                onSell={handleSell}
                onClose={() => setGameState('EXPLORE')}
                />
            </div>
        </div>
      )}
      {gameState === 'COMBAT' && (
        <div className="absolute inset-0 z-40 w-full h-full">
            <BattleScreen 
            party={party} 
            enemies={activeEnemies} 
            activeCharIndex={activeCharIndex}
            atbValues={atbValues}
            skeletonSprite={skeletonSprite}
            onAttack={handleAttack} 
            onDefend={handleDefend}
            onSkill={handleSkill}
            onRun={() => { stopAtbClock(); setGameState('EXPLORE'); addLog(`🏃 Party retreated safely.`, 'info'); }}
            calculateStats={calculateDerivedStats}
            logs={logs}
            combatResult={combatResult}
            />
        </div>
      )}
      {gameState === 'DEATH' && (
        <div className="flex-1 flex flex-col items-center justify-center p-8 bg-red-950/20 text-center animate-pulse">
          <h2 className="text-red-600 text-6xl font-black mb-8">PARTY WIPED</h2>
          <button onClick={() => setGameState('TITLE')} className="retro-button px-8 py-4 text-red-600 border-red-600 hover:bg-red-600 hover:text-white">GRAVEYARD</button>
        </div>
      )}
    </div>
  );
};

export default App;
