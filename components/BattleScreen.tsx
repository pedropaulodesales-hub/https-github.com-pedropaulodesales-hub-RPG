import React, { useState, useEffect, useRef } from 'react';
import { Player, Enemy, DerivedStats, Skill, LogMessage, CombatResult } from '../types';

interface BattleScreenProps {
  party: Player[];
  enemies: Enemy[];
  activeCharIndex: number | null;
  atbValues: Record<string, number>;
  skeletonSprite: string | null;
  onAttack: (targetId: string) => void;
  onDefend: () => void;
  onSkill: (skill: Skill, targetId: string) => void;
  onRun: () => void;
  calculateStats: (p: Player) => DerivedStats;
  logs: LogMessage[];
  combatResult: CombatResult | null;
}

type AnimationType = 'physical' | 'magical' | 'heal' | 'defend' | 'none';

interface FloatingText {
    id: string; // Target ID to follow
    text: string | number;
    type: 'damage' | 'heal' | 'miss' | 'crit' | 'block';
    key: number;
}

const BattleScreen: React.FC<BattleScreenProps> = ({ 
  party, 
  enemies, 
  activeCharIndex,
  atbValues,
  skeletonSprite,
  onAttack, 
  onRun, 
  onDefend,
  onSkill,
  calculateStats,
  logs,
  combatResult
}) => {
  const [targetIndex, setTargetIndex] = useState(0);
  const [allyTargetIndex, setAllyTargetIndex] = useState(0);
  const [showSkillMenu, setShowSkillMenu] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [impactIds, setImpactIds] = useState<string[]>([]);
  const [currentAnim, setCurrentAnim] = useState<AnimationType>('none');
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  
  const activeChar = activeCharIndex !== null ? party[activeCharIndex] : null;
  const logEndRef = useRef<HTMLDivElement>(null);
  
  // Auto-scroll logs
  useEffect(() => {
    if (logEndRef.current) {
        logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  // Handle floating text spawning
  useEffect(() => {
    if (combatResult) {
        const newText: FloatingText = {
            id: combatResult.targetId,
            text: combatResult.value,
            type: combatResult.type,
            key: Date.now() + Math.random()
        };
        setFloatingTexts(prev => [...prev, newText]);
        
        // Cleanup after animation
        setTimeout(() => {
            setFloatingTexts(prev => prev.filter(ft => ft.key !== newText.key));
        }, 1000);
    }
  }, [combatResult]);
  
  useEffect(() => {
    const firstAlive = enemies.findIndex(e => e.hp > 0);
    if (firstAlive !== -1 && (enemies[targetIndex]?.hp <= 0 || targetIndex >= enemies.length)) {
      setTargetIndex(firstAlive);
    }
    const firstAllyAlive = party.findIndex(p => p.hp > 0);
    if (firstAllyAlive !== -1 && (party[allyTargetIndex]?.hp <= 0 || allyTargetIndex >= party.length)) {
      setAllyTargetIndex(firstAllyAlive);
    }
  }, [enemies, party, targetIndex, allyTargetIndex]);

  const triggerAnimation = (actorId: string, targetIds: string[], type: AnimationType, callback: () => void) => {
    setActingId(actorId);
    setCurrentAnim(type);
    setTimeout(() => {
      setImpactIds(targetIds);
      setTimeout(() => {
        setActingId(null);
        setImpactIds([]);
        setCurrentAnim('none');
        callback();
      }, 500);
    }, 250);
  };

  const handleAttackAction = () => {
    if (!activeChar || !enemies[targetIndex]) return;
    triggerAnimation(activeChar.id, [enemies[targetIndex].instanceId], 'physical', () => {
      onAttack(enemies[targetIndex].instanceId);
    });
  };

  const handleDefendAction = () => {
    if (!activeChar) return;
    triggerAnimation(activeChar.id, [activeChar.id], 'defend', () => {
      onDefend();
    });
  };

  const handleSkillSelect = (skill: Skill) => {
    if (!activeChar || activeChar.mp < skill.cost) return;
    
    let targetIds: string[] = [];
    let mainTargetId = '';
    const animType: AnimationType = skill.type === 'heal' ? 'heal' : skill.type === 'attack' ? 'physical' : 'magical';

    if (skill.isAoe) {
      if (skill.targetType === 'enemy') {
        targetIds = enemies.filter(e => e.hp > 0).map(e => e.instanceId);
      } else if (skill.targetType === 'ally') {
        targetIds = party.filter(p => p.hp > 0).map(p => p.id);
      }
    } else {
      if (skill.targetType === 'self') mainTargetId = activeChar.id;
      else if (skill.targetType === 'ally') mainTargetId = party[allyTargetIndex].id;
      else mainTargetId = enemies[targetIndex].instanceId;
      targetIds = [mainTargetId];
    }

    triggerAnimation(activeChar.id, targetIds, animType, () => {
      onSkill(skill, mainTargetId);
      setShowSkillMenu(false);
    });
  };

  const renderImpactOverlay = (type: AnimationType) => {
    switch (type) {
      case 'physical':
        return (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
            <div className="w-full h-1 bg-white rotate-45 animate-slash shadow-[0_0_10px_#fff]" />
            <div className="absolute w-full h-1 bg-white -rotate-45 animate-slash shadow-[0_0_10px_#fff]" />
          </div>
        );
      case 'magical':
        return (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
            <div className="w-8 h-8 rounded-full bg-cyan-400 animate-burst shadow-[0_0_20px_#22d3ee]" />
          </div>
        );
      case 'heal':
        return (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
            <div className="text-2xl text-green-400 animate-float-up">✚</div>
          </div>
        );
      case 'defend':
        return (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
            <div className="text-4xl animate-bounce">🛡️</div>
          </div>
        );
      default:
        return null;
    }
  };

  const renderFloatingText = (targetId: string) => {
     const texts = floatingTexts.filter(t => t.id === targetId);
     if (texts.length === 0) return null;
     
     return (
         <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
             {texts.map(ft => {
                 let colorClass = "text-white";
                 let animClass = "animate-float-up";
                 let scaleClass = "";

                 if (ft.type === 'damage') colorClass = "text-red-500 font-bold text-shadow-red";
                 else if (ft.type === 'heal') colorClass = "text-green-400 font-bold";
                 else if (ft.type === 'miss') {
                     colorClass = "text-gray-400 font-bold";
                     animClass = "animate-fade-up"; 
                 }
                 else if (ft.type === 'crit') {
                     colorClass = "text-orange-500 font-black text-2xl text-shadow-orange";
                     animClass = "animate-crit-shake";
                 }
                 else if (ft.type === 'block') colorClass = "text-blue-300 font-bold";

                 return (
                     <div key={ft.key} className={`absolute ${colorClass} ${animClass} text-lg md:text-2xl drop-shadow-md`}>
                         {ft.text}
                     </div>
                 );
             })}
         </div>
     );
  };

  const renderBuffs = (buffs: any[]) => {
      if (!buffs || buffs.length === 0) return null;
      return (
          <div className="flex gap-1 mt-1 justify-center flex-wrap">
              {buffs.map((b, i) => (
                  <div key={i} className={`text-[6px] px-1 rounded border ${b.type === 'buff' ? 'border-emerald-500 text-emerald-300 bg-emerald-900/40' : 'border-red-500 text-red-300 bg-red-900/40'}`}>
                      {b.name.substring(0, 3).toUpperCase()} {b.duration}
                  </div>
              ))}
          </div>
      );
  };

  return (
    <div className="flex flex-col h-full bg-black overflow-hidden relative border-4 border-emerald-950 font-mono">
      {/* CSS for custom animations */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes float-up {
          0% { transform: translateY(0); opacity: 1; }
          100% { transform: translateY(-40px); opacity: 0; }
        }
        .animate-float-up { animation: float-up 0.8s ease-out forwards; }
        
        @keyframes fade-up {
          0% { transform: translateY(0); opacity: 0; }
          20% { opacity: 1; }
          100% { transform: translateY(-20px); opacity: 0; }
        }
        .animate-fade-up { animation: fade-up 0.8s ease-out forwards; }

        @keyframes crit-shake {
          0% { transform: scale(1) translate(0,0); }
          10% { transform: scale(1.5) translate(-2px, -2px); }
          20% { transform: scale(1.5) translate(2px, 2px); }
          30% { transform: scale(1.5) translate(-2px, 2px); }
          40% { transform: scale(1.5) translate(2px, -2px); }
          100% { transform: scale(1) translateY(-40px); opacity: 0; }
        }
        .animate-crit-shake { animation: crit-shake 1s ease-out forwards; }
        .text-shadow-red { text-shadow: 0 0 5px #ff0000; }
        .text-shadow-orange { text-shadow: 0 0 10px #ff6600; }
      `}} />

      {showSkillMenu && activeChar && (
        <div className="absolute inset-0 z-[100] bg-black/95 flex flex-col p-6 animate-in fade-in slide-in-from-bottom duration-300">
          <div className="flex justify-between items-center border-b border-emerald-900 pb-2 mb-4">
            <div>
              <h3 className="text-white font-black uppercase text-lg md:text-2xl">{activeChar.class} SKILLS</h3>
              <div className="text-[10px] md:text-sm text-emerald-600">MANA: {activeChar.mp}/{activeChar.maxMp}</div>
            </div>
            <button onClick={() => setShowSkillMenu(false)} className="text-red-500 font-bold hover:text-white transition-colors text-sm md:text-lg">[CLOSE X]</button>
          </div>
          <div className="flex-1 grid gap-3 overflow-y-auto custom-scrollbar pr-2">
            {activeChar.skills
              .filter(skill => (activeChar.skillLevels[skill.id] || 0) > 0)
              .map(skill => (
              <button 
                key={skill.id}
                disabled={activeChar.mp < skill.cost}
                onClick={() => handleSkillSelect(skill)}
                className={`p-3 border-2 text-left transition-all ${
                  activeChar.mp < skill.cost 
                    ? 'border-emerald-900/20 opacity-30 grayscale cursor-not-allowed' 
                    : 'border-emerald-900 bg-emerald-950/20 hover:bg-emerald-900/40 hover:border-emerald-400'
                }`}
              >
                <div className="flex justify-between font-black mb-1">
                  <span className="text-emerald-400 md:text-lg">{skill.name}</span>
                  <span className="text-cyan-400 md:text-sm">{skill.cost} MP</span>
                </div>
                <div className="text-[9px] md:text-xs text-emerald-700 leading-tight mb-2 italic">"{skill.desc}"</div>
                <div className="flex gap-2">
                   <div className="text-[7px] md:text-[10px] text-emerald-900 uppercase border border-emerald-900 px-1">{skill.targetType}</div>
                   {skill.isAoe && <div className="text-[7px] md:text-[10px] text-cyan-900 uppercase border border-cyan-900 px-1">AREA OF EFFECT</div>}
                </div>
              </button>
            ))}
            {activeChar.skills.filter(skill => (activeChar.skillLevels[skill.id] || 0) > 0).length === 0 && (
                <div className="text-center py-10 opacity-40 text-emerald-800 uppercase font-black">No Skills Learned</div>
            )}
          </div>
        </div>
      )}

      {/* Main Battle Area (Enemies) - 50% Height */}
      <div className="h-1/2 flex items-center justify-center p-4 gap-6 relative bg-[radial-gradient(circle_at_50%_50%,#051005_0%,#000_100%)]">
        <div className="flex justify-center gap-4 w-full">
          {enemies.map((enemy, idx) => {
            const isDead = enemy.hp <= 0;
            const isTargeted = targetIndex === idx && !isDead;
            const atb = atbValues[enemy.instanceId] || 0;
            const isImpacted = impactIds.includes(enemy.instanceId);
            const isActing = actingId === enemy.instanceId;

            return (
              <div 
                key={enemy.instanceId}
                onClick={() => !isDead && setTargetIndex(idx)}
                className={`relative flex flex-col items-center transition-all duration-300 ${
                  isDead ? 'opacity-20 scale-90 grayscale' : 
                  isTargeted ? 'scale-110 cursor-pointer' : 'opacity-60 grayscale-[0.5] cursor-pointer'
                } ${isImpacted ? 'animate-shake' : ''} ${isActing ? 'translate-y-6 brightness-150 z-20' : ''}`}
              >
                {isTargeted && (
                  <div className="absolute -inset-4 border-2 border-red-600/50 rounded-full animate-ping pointer-events-none" />
                )}

                {isImpacted && renderImpactOverlay(currentAnim)}
                {renderFloatingText(enemy.instanceId)}
                
                <div className="relative">
                  <div 
                    className={`w-20 h-20 md:w-32 md:h-32 transform rotate-45 border-2 shadow-lg transition-colors`}
                    style={{ 
                      borderColor: isTargeted ? '#ff0000' : (isDead ? '#333' : enemy.color), 
                      backgroundColor: 'rgba(0,0,0,0.8)'
                    }}
                  >
                     {enemy.id.includes('skeleton') && skeletonSprite ? (
                       <img src={skeletonSprite} className={`w-full h-full object-contain -rotate-45 scale-150 ${isDead ? 'brightness-50' : ''}`} alt="enemy" />
                     ) : (
                       <div className="absolute inset-1 border border-white/10" />
                     )}
                  </div>
                </div>
                
                <div className="mt-4 text-center w-24 md:w-32">
                  <div className="text-[10px] md:text-sm font-black uppercase truncate" style={{ color: isDead ? '#444' : enemy.color }}>{enemy.name}</div>
                  {!isDead && (
                    <>
                      <div className="w-full h-1 bg-emerald-950 mt-1">
                        <div className="h-full bg-red-600 transition-all duration-500" style={{ width: `${(enemy.hp/enemy.maxHp)*100}%` }} />
                      </div>
                      <div className="w-full h-[2px] bg-black mt-1">
                        <div className="h-full bg-yellow-500" style={{ width: `${atb}%` }} />
                      </div>
                      {renderBuffs(enemy.buffs)}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Party Status - 20% Height */}
      <div className="h-[20%] bg-emerald-950/20 border-t-2 border-b-2 border-emerald-900 p-2 grid grid-cols-3 gap-2">
        {party.map((member, idx) => {
          const isDead = member.hp <= 0;
          const isTargeted = allyTargetIndex === idx && !isDead;
          const isActing = activeCharIndex === idx || actingId === member.id;
          const isImpacted = impactIds.includes(member.id);
          const atb = atbValues[member.id] || 0;
          const stats = calculateStats(member);

          return (
            <div 
              key={member.id} 
              onClick={() => !isDead && setAllyTargetIndex(idx)}
              className={`p-1 border transition-all cursor-pointer relative flex flex-col justify-center ${
                isDead ? 'border-red-900 bg-red-950/10 opacity-50' :
                isTargeted ? 'border-emerald-400 bg-emerald-900/60 scale-[1.02]' :
                isActing ? 'border-white bg-emerald-900/80 shadow-[0_0_10px_rgba(255,255,255,0.3)] -translate-y-2' : 'border-emerald-900 bg-black/40'
              } ${isImpacted ? 'animate-shake bg-red-900/40' : ''}`}
            >
              {isImpacted && renderImpactOverlay(currentAnim)}
              {renderFloatingText(member.id)}
              <div className="flex justify-between text-[8px] md:text-sm font-bold">
                <span className={isDead ? 'text-red-700' : isActing ? 'text-white underline' : 'text-emerald-700'}>
                  {member.class} {isDead ? '(KO)' : ''}
                </span>
                <span className="text-[7px] md:text-xs">{member.level}</span>
              </div>
              <div className="w-full h-1 bg-black my-1">
                <div className={`h-full ${isDead ? 'bg-red-900' : 'bg-emerald-500'} transition-all duration-500`} style={{ width: `${(member.hp/stats.maxHp)*100}%` }} />
              </div>
              <div className="w-full h-[2px] bg-black mb-1">
                <div className={`h-full ${atb >= 100 ? 'bg-white animate-pulse' : 'bg-cyan-600'}`} style={{ width: `${atb}%` }} />
              </div>
              <div className="flex justify-between text-[7px] md:text-xs text-emerald-400">
                <span>HP {member.hp}</span>
                <span>MP {member.mp}</span>
              </div>
              {renderBuffs(member.buffs)}
            </div>
          );
        })}
      </div>

      {/* Combat Log Area - 15% Height */}
      <div className="h-[15%] bg-black/80 p-2 overflow-y-auto custom-scrollbar text-[10px] font-mono border-b-2 border-emerald-900">
        <div className="flex flex-col gap-0.5">
            {logs.slice(-6).map((msg, i) => { // Only show last 6 logs in battle to prevent clutter
                let color = 'text-emerald-500';
                if (msg.type === 'damage') color = 'text-red-400';
                if (msg.type === 'heal') color = 'text-green-400';
                if (msg.type === 'crit') color = 'text-orange-500 font-bold';
                if (msg.type === 'miss') color = 'text-gray-500 italic';
                if (msg.type === 'combat') color = 'text-white font-bold bg-red-900/40 px-1';
                return (
                    <div key={i} className={`${color} leading-none`}>
                        <span className="opacity-30 mr-2 text-[8px]">&gt;</span>
                        {msg.text}
                    </div>
                );
            })}
            <div ref={logEndRef} />
        </div>
      </div>

      {/* Action Buttons - 15% Height */}
      <div className={`h-[15%] p-3 bg-black grid grid-cols-3 gap-2 transition-opacity duration-300 ${(!activeChar || actingId) ? 'opacity-20 pointer-events-none' : 'opacity-100'}`}>
        <button 
          onClick={handleAttackAction}
          disabled={!activeChar || !enemies[targetIndex] || enemies[targetIndex].hp <= 0 || !!actingId}
          className="retro-button text-xs md:text-lg flex flex-col items-center justify-center disabled:opacity-20"
        >
          <span>⚔️</span>
          <span>ATTACK</span>
        </button>
        <button 
          onClick={() => setShowSkillMenu(true)}
          disabled={!activeChar || !!actingId}
          className="retro-button text-xs md:text-lg flex flex-col items-center justify-center border-cyan-800 text-cyan-500 disabled:opacity-20"
        >
          <span>✨</span>
          <span>SKILLS</span>
        </button>
        <button 
          onClick={handleDefendAction}
          disabled={!activeChar || !!actingId}
          className="retro-button text-xs md:text-lg flex flex-col items-center justify-center border-blue-900 text-blue-400 disabled:opacity-20"
        >
          <span>🛡️</span>
          <span>DEFEND</span>
        </button>
        <button onClick={onRun} className="absolute bottom-1 right-1 px-2 py-1 text-[8px] border border-yellow-900 text-yellow-600 opacity-60 hover:opacity-100">
          RUN
        </button>
      </div>
    </div>
  );
};

export default BattleScreen;