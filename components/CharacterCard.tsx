import React from 'react';
import { Player, DerivedStats } from '../types';

interface CharacterCardProps {
  player: Player | any; // Any for creation screen preview
  stats: DerivedStats;
}

const CharacterCard: React.FC<CharacterCardProps> = ({ player, stats }) => {
  return (
    <div className="bg-black/80 border-2 border-emerald-900/60 p-2 font-mono text-[9px] w-36 md:w-48 md:text-xs shadow-lg shadow-black/50 relative overflow-hidden group">
      <div className="absolute top-0 right-0 p-1 opacity-20 group-hover:opacity-100 transition-opacity">
        <div className="w-1 h-1 bg-emerald-500 rounded-full animate-pulse" />
      </div>
      
      <div className="border-b border-emerald-900/40 mb-1 pb-1 flex justify-between items-center">
        <span className="text-emerald-400 font-black tracking-widest text-[10px] md:text-sm">
          {player.class || 'ADVENTURER'}
        </span>
        <span className="text-[8px] md:text-[10px] text-emerald-700">LVL {player.level || 1}</span>
      </div>

      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 mb-2">
        <StatRow label="STR" value={player.str} color="text-red-400" />
        <StatRow label="INT" value={player.int} color="text-cyan-400" />
        <StatRow label="DEX" value={player.dex} color="text-yellow-400" />
        <StatRow label="VIT" value={player.vit} color="text-green-400" />
        <StatRow label="CHA" value={player.cha} color="text-fuchsia-400" />
      </div>

      <div className="border-t border-emerald-900/40 mt-1 pt-1 space-y-0.5">
        <div className="flex justify-between">
            <span className="text-emerald-800">MAX HP</span>
            <span className="text-green-300 font-bold">{stats.maxHp}</span>
        </div>
        <div className="flex justify-between">
            <span className="text-emerald-800">MAX MP</span>
            <span className="text-blue-300 font-bold">{stats.maxMp}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-emerald-800">ATK/MAG</span>
          <span className="text-emerald-300 font-bold">{stats.atk}/{stats.mAtk}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-emerald-800">DEF/RES</span>
          <span className="text-emerald-300 font-bold">{stats.def}/{stats.mDef}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-emerald-800">ACC/EVA</span>
          <span className="text-emerald-300 font-bold">{stats.acc}%/{stats.eva}%</span>
        </div>
        <div className="flex justify-between">
          <span className="text-emerald-800">CRIT/MUL</span>
          <span className="text-emerald-300 font-bold">{stats.critChance}%/{stats.critDamage}%</span>
        </div>
      </div>
      
      <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,255,0,0.05)_50%)] bg-[length:100%_2px] opacity-20" />
    </div>
  );
};

const StatRow: React.FC<{ label: string, value: number, color: string }> = ({ label, value, color }) => (
  <div className="flex justify-between items-center bg-emerald-950/20 px-1 border-l border-emerald-900/30">
    <span className="text-[7px] md:text-[10px] text-emerald-800 font-bold">{label}</span>
    <span className={`${color} font-black`}>{value}</span>
  </div>
);

export default CharacterCard;
