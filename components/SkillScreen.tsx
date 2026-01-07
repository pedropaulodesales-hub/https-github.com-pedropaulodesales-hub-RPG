import React from 'react';
import { Player, Skill, DerivedStats } from '../types';
import { CLASSES } from '../constants';

interface SkillScreenProps {
  party: Player[];
  selectedCharIndex: number;
  onSelectChar: (index: number) => void;
  onUpgradeSkill: (playerIndex: number, skillId: string) => void;
  onClose: () => void;
  calculateStats: (p: Player) => DerivedStats;
}

const SkillScreen: React.FC<SkillScreenProps> = ({ 
  party, 
  selectedCharIndex, 
  onSelectChar, 
  onUpgradeSkill, 
  onClose,
  calculateStats 
}) => {
  const player = party[selectedCharIndex];
  const classDef = CLASSES.find(c => c.type === player.class);
  const currentStats = calculateStats(player);

  if (!classDef) return null;

  return (
    <div className="flex flex-col h-full bg-black text-emerald-500 font-mono p-4 animate-in fade-in zoom-in duration-300 border-4 border-cyan-900 shadow-[0_0_50px_rgba(0,0,0,0.9)] overflow-hidden">
      <div className="flex justify-between items-center border-b-2 border-cyan-900 pb-3 mb-4">
        <h2 className="text-xl md:text-2xl font-black tracking-[0.2em] uppercase text-cyan-400">Skill Sanctum</h2>
        <button onClick={onClose} className="retro-button px-3 py-1 text-[10px] md:text-xs border-red-900 text-red-500 hover:bg-red-900 hover:text-white">EXIT</button>
      </div>

      <div className="flex gap-1 mb-4">
        {party.map((p, i) => (
          <button 
            key={p.id}
            onClick={() => onSelectChar(i)}
            className={`flex-1 py-1.5 border-2 text-[8px] md:text-xs font-black transition-all ${
              selectedCharIndex === i ? 'bg-cyan-500 text-black border-cyan-300' : 'bg-black text-cyan-800 border-cyan-900'
            }`}
          >
            {p.class}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-hidden flex flex-col min-h-0">
        <div className="bg-cyan-950/20 border border-cyan-900/50 p-3 mb-4 flex justify-between items-center rounded-sm">
           <div>
              <div className="text-[10px] md:text-base font-black text-white">{player.class} PROGRESSION</div>
              <div className="text-[8px] md:text-xs text-cyan-700">Level {player.level} Adventurer</div>
           </div>
           <div className="text-right">
              <div className="text-[14px] md:text-xl font-black text-cyan-400">{player.skillPoints} POINTS</div>
              <div className="text-[7px] md:text-[10px] text-cyan-900 uppercase">Available to spend</div>
           </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-2">
           {classDef.skillPool.map(skill => {
             const level = player.skillLevels[skill.id] || 0;
             const isMax = level >= 5;
             const canAfford = player.skillPoints > 0;
             const isPassive = skill.type === 'passive';

             return (
               <div key={skill.id} className={`border-2 p-3 transition-all ${level > 0 ? 'border-cyan-600 bg-cyan-950/10' : 'border-emerald-950 opacity-60'}`}>
                  <div className="flex justify-between items-start mb-2">
                     <div>
                        <div className="flex items-center gap-2">
                           <span className={`text-[10px] md:text-base font-black uppercase ${level > 0 ? 'text-white' : 'text-emerald-900'}`}>{skill.name}</span>
                           <span className={`text-[7px] md:text-[10px] px-1 border uppercase ${isPassive ? 'border-purple-900 text-purple-400' : 'border-cyan-900 text-cyan-600'}`}>{skill.type}</span>
                        </div>
                        <p className="text-[8px] md:text-sm text-cyan-800 leading-tight italic mt-0.5">"{skill.desc}"</p>
                     </div>
                     <div className="flex flex-col items-end">
                        <div className="flex gap-1 mb-1">
                           {[1,2,3,4,5].map(i => (
                             <div key={i} className={`w-2 h-2 md:w-3 md:h-3 border ${i <= level ? 'bg-cyan-400 border-cyan-200 shadow-[0_0_5px_rgba(0,255,255,0.5)]' : 'border-cyan-950'}`} />
                           ))}
                        </div>
                        {!isMax ? (
                           <button 
                             disabled={!canAfford}
                             onClick={() => onUpgradeSkill(selectedCharIndex, skill.id)}
                             className={`px-3 py-1 text-[8px] md:text-xs font-black border transition-all ${canAfford ? 'bg-cyan-600 text-black border-cyan-300 hover:brightness-125' : 'bg-black text-cyan-950 border-cyan-950'}`}
                           >
                             {level === 0 ? 'UNLOCK [1 SP]' : 'UPGRADE [1 SP]'}
                           </button>
                        ) : (
                           <span className="text-[8px] md:text-xs font-black text-cyan-400 uppercase tracking-widest">MAX LEVEL</span>
                        )}
                     </div>
                  </div>
                  {level > 0 && !isPassive && (
                    <div className="text-[7px] md:text-[10px] flex gap-3 text-cyan-700/60 uppercase border-t border-cyan-900/20 pt-1 mt-1">
                       <span>Power Scale: +{(1 + (level - 1) * 20)}%</span>
                       <span>MP Cost: {skill.cost}</span>
                    </div>
                  )}
               </div>
             );
           })}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-cyan-900 text-[8px] md:text-xs grid grid-cols-2 gap-x-4 gap-y-1">
         <div className="flex justify-between border-b border-cyan-900/10"><span>Base Atk:</span> <span className="text-white">{currentStats.atk}</span></div>
         <div className="flex justify-between border-b border-cyan-900/10"><span>Base Mag:</span> <span className="text-white">{currentStats.mAtk}</span></div>
         <div className="flex justify-between border-b border-cyan-900/10"><span>Defense:</span> <span className="text-white">{currentStats.def}</span></div>
         <div className="flex justify-between border-b border-cyan-900/10"><span>Resist:</span> <span className="text-white">{currentStats.mDef}</span></div>
      </div>
    </div>
  );
};

export default SkillScreen;