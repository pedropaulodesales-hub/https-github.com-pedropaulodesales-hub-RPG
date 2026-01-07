
import { Item, Enemy, Skill, PlayerClass, ItemMod } from './types';

export const DUNGEON_SIZE = 20;

export const generateDungeon = (): number[][][] => {
  const floors: number[][][] = [];
  
  for (let i = 0; i < 5; i++) {
    // 1. Initialize with walls (1)
    const grid = Array(DUNGEON_SIZE).fill(0).map(() => Array(DUNGEON_SIZE).fill(1));
    
    // 2. Corridor-based Generation
    // Start at 1,1
    let cx = 1;
    let cy = 1;
    grid[cy][cx] = 0;
    
    const floorTiles: {x: number, y: number}[] = [{x: cx, y: cy}];
    const targetFloorCount = Math.floor(DUNGEON_SIZE * DUNGEON_SIZE * 0.35); // 35% density for corridors
    let currentFloorCount = 1;
    let attempts = 0;
    const maxAttempts = 5000;

    // Dig corridors
    while (currentFloorCount < targetFloorCount && attempts < maxAttempts) {
      attempts++;
      
      // Pick a start point: 50% chance for latest (winding path), 50% random (branching)
      const origin = Math.random() > 0.5 
        ? floorTiles[floorTiles.length - 1] 
        : floorTiles[Math.floor(Math.random() * floorTiles.length)];
        
      let tx = origin.x;
      let ty = origin.y;
      
      // Pick random direction
      const dirs = [{x:0, y:-1}, {x:1, y:0}, {x:0, y:1}, {x:-1, y:0}];
      const dir = dirs[Math.floor(Math.random() * dirs.length)];
      
      // Random corridor length (longer = more corridor-like)
      const len = 3 + Math.floor(Math.random() * 5); // 3 to 7
      
      for (let j = 0; j < len; j++) {
        const nx = tx + dir.x;
        const ny = ty + dir.y;
        
        // Keep 1-tile border
        if (nx >= 1 && nx < DUNGEON_SIZE - 1 && ny >= 1 && ny < DUNGEON_SIZE - 1) {
           if (grid[ny][nx] === 1) {
             grid[ny][nx] = 0;
             currentFloorCount++;
             floorTiles.push({x: nx, y: ny});
           }
           tx = nx;
           ty = ny;
        } else {
           break; // Hit edge
        }
      }
    }
    
    // 3. Identify all empty spots for feature placement
    const emptySpots: {x:number, y:number}[] = [];
    for (let r = 0; r < DUNGEON_SIZE; r++) {
      for (let c = 0; c < DUNGEON_SIZE; c++) {
        if (grid[r][c] === 0 && !(r === 1 && c === 1)) {
          emptySpots.push({x: c, y: r});
        }
      }
    }
    
    // 4. Place Stairs (3) - Find the spot farthest from start (1,1)
    let maxDist = -1;
    let stairSpot = emptySpots[0];
    
    // Use pathfinding distance if possible, but Manhattan is okay for generated mazes
    emptySpots.forEach(spot => {
      const dist = Math.abs(spot.x - 1) + Math.abs(spot.y - 1); // Manhattan distance
      if (dist > maxDist) {
        maxDist = dist;
        stairSpot = spot;
      }
    });
    
    if (stairSpot) {
      grid[stairSpot.y][stairSpot.x] = 3;
      const idx = emptySpots.indexOf(stairSpot);
      if (idx > -1) emptySpots.splice(idx, 1);
    }
    
    // 5. Place Chests (4) - 3 to 5 per floor (increased slightly for larger map)
    const chestCount = 3 + Math.floor(Math.random() * 3);
    for (let c = 0; c < chestCount; c++) {
      if (emptySpots.length === 0) break;
      const randIdx = Math.floor(Math.random() * emptySpots.length);
      const spot = emptySpots[randIdx];
      grid[spot.y][spot.x] = 4;
      emptySpots.splice(randIdx, 1);
    }
    
    // 6. Place Merchant (5)
    if (i === 2 || Math.random() < 0.25) {
       if (emptySpots.length > 0) {
         const randIdx = Math.floor(Math.random() * emptySpots.length);
         const spot = emptySpots[randIdx];
         grid[spot.y][spot.x] = 5;
         emptySpots.splice(randIdx, 1);
       }
    }

    floors.push(grid);
  }
  
  return floors;
};

export const ITEMS: Item[] = [
  { id: 'p_minor', name: 'Minor Potion', type: 'consumable', value: 45, stat: 25, description: 'Heals 25 HP' },
  { id: 'w_rust', name: 'Rusty Dagger', type: 'weapon', value: 35, stat: 2, description: '+2 Attack' },
  { id: 'w_steel', name: 'Steel Sword', type: 'weapon', value: 250, stat: 6, description: '+6 Attack' },
  { id: 'h_leather', name: 'Leather Cap', type: 'helm', value: 65, stat: 1, description: '+1 Defense' },
  { id: 'c_leather', name: 'Leather Vest', type: 'chest', value: 125, stat: 3, description: '+3 Defense' },
  { id: 'g_leather', name: 'Leather Gloves', type: 'gloves', value: 55, stat: 1, description: '+1 Defense' },
  { id: 'b_leather', name: 'Leather Boots', type: 'boots', value: 65, stat: 1, description: '+1 Defense' },
  { id: 'acc_ring', name: 'Bronze Ring', type: 'accessory', value: 120, stat: 2, magicStat: 2, description: '+2 Atk, +2 Mag' },
  { id: 'c_plate', name: 'Plate Mail', type: 'chest', value: 650, stat: 8, description: '+8 Defense' },
];

export const MOD_POOL: ItemMod[] = [
  { stat: 'str', value: 1, name: 'of Might' },
  { stat: 'int', value: 1, name: 'of Wisdom' },
  { stat: 'dex', value: 1, name: 'of Speed' },
  { stat: 'vit', value: 1, name: 'of Vitality' },
  { stat: 'atk', value: 2, name: 'of Sharpness' },
  { stat: 'def', value: 2, name: 'of Guarding' },
  { stat: 'mAtk', value: 2, name: 'of Power' },
  { stat: 'mDef', value: 2, name: 'of Warding' },
  { stat: 'hp', value: 5, name: 'of the Bear' },
  { stat: 'mp', value: 5, name: 'of the Eagle' },
];

export const MATERIALS: Item[] = [
  { id: 'mat_bone', name: 'Cursed Bone', type: 'material', value: 10, description: 'Cold to the touch.' },
  { id: 'mat_slime', name: 'Glowing Ooze', type: 'material', value: 15, description: 'Smells like ozone.' },
  { id: 'mat_fur', name: 'Dire Fur', type: 'material', value: 20, description: 'Coarse and bloody.' },
  { id: 'mat_stone', name: 'Runestone Shard', type: 'material', value: 40, description: 'Humming with energy.' },
  { id: 'mat_soul', name: 'Specter Dust', type: 'material', value: 25, description: 'Barely visible.' },
];

export interface ClassDefinition {
  type: PlayerClass;
  description: string;
  str: number;
  int: number;
  dex: number;
  vit: number;
  cha: number;
  hp: number;
  mp: number;
  skillPool: Skill[];
  starterSkillIds: string[];
}

export const CLASSES: ClassDefinition[] = [
  { 
    type: 'WARRIOR', 
    description: 'A bastion of defense, but vulnerable to magic.', 
    str: 11, int: 5, dex: 7, vit: 12, cha: 7, hp: 85, mp: 20,
    starterSkillIds: ['w_pwr', 'w_sw'],
    skillPool: [
      { id: 'w_pwr', name: 'Power Strike', desc: 'Heavy physical hit', cost: 15, type: 'attack', targetType: 'enemy', basePower: 1.6 },
      { id: 'w_sw', name: 'Shield Wall', desc: 'Massive DEF boost for self', cost: 22, type: 'buff', targetType: 'self' },
      { id: 'w_cleave', name: 'Cleave', desc: 'Wide swing hitting all enemies', cost: 28, type: 'attack', targetType: 'enemy', isAoe: true, basePower: 1.0 },
      { id: 'w_bash', name: 'Shield Bash', desc: 'Moderate damage and dazes target', cost: 18, type: 'attack', targetType: 'enemy', basePower: 1.2 },
      { id: 'w_inspire', name: 'Rally', desc: 'Slightly heals all allies', cost: 35, type: 'heal', targetType: 'ally', isAoe: true },
      { id: 'w_pas_tough', name: 'Steel Skin', desc: 'Permanent +2 VIT per level', cost: 0, type: 'passive', targetType: 'self' },
      { id: 'w_pas_might', name: 'Heavy Hand', desc: 'Permanent +2 STR per level', cost: 0, type: 'passive', targetType: 'self' }
    ]
  },
  { 
    type: 'MAGE', 
    description: 'Master of arcane destruction. Extremely fragile.', 
    str: 3, int: 15, dex: 9, vit: 5, cha: 8, hp: 45, mp: 65,
    starterSkillIds: ['m_bolt', 'm_fb'],
    skillPool: [
      { id: 'm_fb', name: 'Fireball', desc: 'High single-target fire damage', cost: 22, type: 'attack', targetType: 'enemy', basePower: 2.0 },
      { id: 'm_bliz', name: 'Blizzard', desc: 'Freezing rain hitting all enemies', cost: 45, type: 'attack', targetType: 'enemy', isAoe: true, basePower: 0.9 },
      { id: 'm_bolt', name: 'Arcane Bolt', desc: 'Low cost reliable magic missile', cost: 10, type: 'attack', targetType: 'enemy', basePower: 1.2 },
      { id: 'm_shld', name: 'Mana Shield', desc: 'Increases magic resistance', cost: 20, type: 'buff', targetType: 'self' },
      { id: 'm_surge', name: 'Mana Surge', desc: 'Restores some MP to all allies', cost: 0, type: 'special', targetType: 'ally', isAoe: true },
      { id: 'm_pas_flow', name: 'Leyline Tap', desc: 'Permanent +2 INT per level', cost: 0, type: 'passive', targetType: 'self' },
      { id: 'm_pas_mind', name: 'Deep Mind', desc: 'Permanent +10 MP per level', cost: 0, type: 'passive', targetType: 'self' }
    ]
  },
  { 
    type: 'CLERIC', 
    description: 'Devout healer. Essential for survival.', 
    str: 7, int: 10, dex: 5, vit: 9, cha: 13, hp: 65, mp: 50,
    starterSkillIds: ['c_heal', 'c_smite'],
    skillPool: [
      { id: 'c_heal', name: 'Divine Heal', desc: 'Large single-target restoration', cost: 25, type: 'heal', targetType: 'ally', basePower: 2.2 },
      { id: 'c_pray', name: 'Holy Prayer', desc: 'Heals all allies moderately', cost: 55, type: 'heal', targetType: 'ally', isAoe: true, basePower: 1.0 },
      { id: 'c_smite', name: 'Smite', desc: 'Holy energy blasts an enemy', cost: 18, type: 'attack', targetType: 'enemy', basePower: 1.4 },
      { id: 'c_bless', name: 'Blessing', desc: 'Increases stats for one ally', cost: 22, type: 'buff', targetType: 'ally' },
      { id: 'c_purge', name: 'Judgement', desc: 'Holy light damages all enemies', cost: 32, type: 'attack', targetType: 'enemy', isAoe: true, basePower: 1.0 },
      { id: 'c_pas_grace', name: 'Serenity', desc: 'Permanent +2 CHA per level', cost: 0, type: 'passive', targetType: 'self' },
      { id: 'c_pas_faith', name: 'Bastion', desc: 'Permanent +2 VIT per level', cost: 0, type: 'passive', targetType: 'self' }
    ]
  },
  { 
    type: 'BARBARIAN', 
    description: 'A wild combatant. Brutal, but reckless.', 
    str: 15, int: 2, dex: 11, vit: 13, cha: 3, hp: 100, mp: 10,
    starterSkillIds: ['b_rage', 'b_endure'],
    skillPool: [
      { id: 'b_rage', name: 'Furious Blow', desc: 'Massive damage, hurts self', cost: 15, type: 'attack', targetType: 'enemy', basePower: 2.2 },
      { id: 'b_whirl', name: 'Whirlwind', desc: 'Spinning attack hitting all', cost: 25, type: 'attack', targetType: 'enemy', isAoe: true, basePower: 0.8 },
      { id: 'b_shout', name: 'War Cry', desc: 'Boosts attack of all allies', cost: 20, type: 'buff', targetType: 'ally', isAoe: true },
      { id: 'b_blood', name: 'Blood Thirst', desc: 'Lifesteal: Attack and heal', cost: 30, type: 'special', targetType: 'enemy', basePower: 1.1 },
      { id: 'b_endure', name: 'Endure', desc: 'Increases HP temporarily', cost: 12, type: 'buff', targetType: 'self' },
      { id: 'b_pas_wild', name: 'Wild Heart', desc: 'Permanent +10 HP per level', cost: 0, type: 'passive', targetType: 'self' },
      { id: 'b_pas_brute', name: 'Raw Might', desc: 'Permanent +2 STR per level', cost: 0, type: 'passive', targetType: 'self' }
    ]
  },
  { 
    type: 'ARCHER', 
    description: 'Precision specialist. Low survivability.', 
    str: 7, int: 7, dex: 15, vit: 7, cha: 7, hp: 60, mp: 30,
    starterSkillIds: ['a_fire', 'a_eye'],
    skillPool: [
      { id: 'a_snip', name: 'Snipe', desc: 'High accuracy critical shot', cost: 22, type: 'attack', targetType: 'enemy', basePower: 2.2 },
      { id: 'a_rain', name: 'Arrow Rain', desc: 'Volley hitting all enemies', cost: 35, type: 'attack', targetType: 'enemy', isAoe: true, basePower: 0.7 },
      { id: 'a_trip', name: 'Triple Shot', desc: 'Fires three arrows', cost: 20, type: 'attack', targetType: 'enemy', basePower: 1.6 },
      { id: 'a_eye', name: 'Eagle Eye', desc: 'Increases Crit and Accuracy', cost: 15, type: 'buff', targetType: 'self' },
      { id: 'a_fire', name: 'Fire Arrow', desc: 'Damage and burns target', cost: 12, type: 'attack', targetType: 'enemy', basePower: 1.3 },
      { id: 'a_pas_swift', name: 'Quick Step', desc: 'Permanent +2 DEX per level', cost: 0, type: 'passive', targetType: 'self' },
      { id: 'a_pas_keen', name: 'True Shot', desc: 'Permanent +5 ATK per level', cost: 0, type: 'passive', targetType: 'self' }
    ]
  },
  { 
    type: 'ROGUE', 
    description: 'Cunning shadow-dweller. Glass cannon.', 
    str: 7, int: 7, dex: 14, vit: 5, cha: 14, hp: 55, mp: 35,
    starterSkillIds: ['r_pois', 'r_gold'],
    skillPool: [
      { id: 'r_stab', name: 'Backstab', desc: 'Guaranteed critical hit', cost: 25, type: 'attack', targetType: 'enemy', basePower: 2.5 },
      { id: 'r_pois', name: 'Envenom', desc: 'Weakens enemy with poison', cost: 15, type: 'attack', targetType: 'enemy', basePower: 1.0 },
      { id: 'r_dage', name: 'Dagger Fan', desc: 'Blades at all enemies', cost: 30, type: 'attack', targetType: 'enemy', isAoe: true, basePower: 0.6 },
      { id: 'r_inv', name: 'Vanish', desc: 'Increases Evasion', cost: 30, type: 'buff', targetType: 'self' },
      { id: 'r_gold', name: 'Pickpocket', desc: 'Steal gold and minor damage', cost: 10, type: 'special', targetType: 'enemy', basePower: 0.4 },
      { id: 'r_pas_dead', name: 'Killer Inst.', desc: 'Permanent +2 DEX per level', cost: 0, type: 'passive', targetType: 'self' },
      { id: 'r_pas_luck', name: 'Luck Charm', desc: 'Permanent +2 CHA per level', cost: 0, type: 'passive', targetType: 'self' }
    ]
  },
];

const createEnemyTemplate = (
  id: string, name: string, level: number, 
  hp: number, mp: number, 
  str: number, int: number, dex: number, vit: number, 
  xp: number, gold: number, 
  seed: number, prompt: string, color: string
): Enemy => ({
  id,
  instanceId: '', 
  name,
  level,
  hp,
  maxHp: hp,
  mp,
  maxMp: mp,
  str,
  int,
  dex,
  vit,
  cha: 10,
  buffs: [],
  xpValue: xp,
  goldValue: gold,
  seed,
  prompt: `pixel art ${prompt}, game asset sprite, high contrast, solid black background, retro RPG style`,
  color
});

export const ENEMIES: Enemy[] = [
  // LEVEL 1
  createEnemyTemplate('shadow_bat', 'Shadow Bat', 1, 32, 10, 4, 5, 19, 4, 10, 8, 1001, 'sinister small flying bat', '#666666'),
  createEnemyTemplate('cave_slime', 'Cave Slime', 1, 49, 10, 6, 4, 8, 14, 10, 8, 1002, 'green gelatinous slime monster', '#33ff33'),
  
  // LEVEL 2
  createEnemyTemplate('blood_hound', 'Blood Hound', 2, 74, 20, 12, 5, 18, 9, 20, 16, 1003, 'demonic red dog with glowing eyes', '#ff3333'),
  createEnemyTemplate('skeleton_warrior', 'Skeleton Warrior', 2, 87, 20, 14, 5, 12, 18, 20, 16, 1004, 'undead warrior with rusty sword', '#ffffff'),
  
  // LEVEL 3
  createEnemyTemplate('chest_mimic', 'Chest Mimic', 3, 128, 30, 18, 10, 10, 23, 30, 24, 1005, 'treasure chest with teeth', '#aa8822'),
  createEnemyTemplate('dungeon_specter', 'Dungeon Specter', 3, 112, 30, 8, 20, 15, 9, 30, 24, 1006, 'ghostly floating spirit', '#aaaaff'),
  
  // LEVEL 4
  createEnemyTemplate('stone_guardian', 'Stone Guardian', 4, 180, 40, 22, 6, 9, 29, 40, 32, 1007, 'living stone statue', '#888888'),
  
  // LEVEL 5 (BOSS)
  createEnemyTemplate('lich_lord', 'Lich Lord', 5, 270, 50, 12, 29, 17, 21, 50, 40, 1008, 'undead sorcerer', '#00ffaa'),
];
