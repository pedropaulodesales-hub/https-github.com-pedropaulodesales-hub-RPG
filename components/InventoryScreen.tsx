import React, { useState } from 'react';
import { Player, Item, DerivedStats, ItemType, ItemRarity } from '../types';

interface InventoryScreenProps {
  party: Player[];
  selectedCharIndex: number;
  onSelectChar: (index: number) => void;
  sharedInventory: Item[];
  materialsPouch: Item[];
  gold: number;
  onClose: () => void;
  onEquip: (item: Item, playerIndex: number) => void;
  onUnequip: (type: ItemType, playerIndex: number) => void;
  onUse: (item: Item, playerIndex: number) => void;
  onDrop: (index: number) => void;
  onDropMaterial: (index: number) => void;
  calculateStats: (p: Player) => DerivedStats;
}

const RARITY_COLORS: Record<ItemRarity, string> = {
  NORMAL: 'border-gray-600 text-gray-400',
  UNCOMMON: 'border-green-600 text-green-400',
  MAGIC: 'border-blue-600 text-blue-400',
  RARE: 'border-yellow-500 text-yellow-400 shadow-[0_0_10px_rgba(234,179,8,0.3)]',
  LEGENDARY: 'border-orange-500 text-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.4)]',
  UNIQUE: 'border-purple-500 text-purple-400 shadow-[0_0_20px_rgba(168,85,247,0.5)]'
};

const RARITY_BG: Record<ItemRarity, string> = {
  NORMAL: 'bg-gray-900/10',
  UNCOMMON: 'bg-green-900/10',
  MAGIC: 'bg-blue-900/10',
  RARE: 'bg-yellow-900/10',
  LEGENDARY: 'bg-orange-900/10',
  UNIQUE: 'bg-purple-900/10'
};

const RARITY_PREFIX: Record<ItemRarity, string> = {
  NORMAL: '',
  UNCOMMON: '[U] ',
  MAGIC: '[M] ',
  RARE: '[R] ',
  LEGENDARY: '[L] ',
  UNIQUE: '[!] '
};

const InventoryScreen: React.FC<InventoryScreenProps> = ({ 
  party,
  selectedCharIndex,
  onSelectChar,
  sharedInventory,
  materialsPouch,
  gold,
  onClose, 
  onEquip, 
  onUnequip, 
  onUse, 
  onDrop,
  onDropMaterial,
  calculateStats
}) => {
  const [selectedBagIndex, setSelectedBagIndex] = useState<number | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<ItemType | null>(null);
  const [activeTab, setActiveTab] = useState<'ITEMS' | 'MATERIALS'>('ITEMS');

  const player = party[selectedCharIndex];
  const currentStats = calculateStats(player);

  const bagItem = activeTab === 'ITEMS' && selectedBagIndex !== null ? sharedInventory[selectedBagIndex] : null;
  const materialItem = activeTab === 'MATERIALS' && selectedBagIndex !== null ? materialsPouch[selectedBagIndex] : null;
  
  const selectedItem = selectedSlot && selectedSlot !== 'consumable'
    ? (player as any)[selectedSlot] as Item | null
    : (bagItem || materialItem);

  // Comparison Logic
  let hypotheticalStats: DerivedStats | null = null;
  let currentEquippedInSlot: Item | null = null;

  if (bagItem && bagItem.type !== 'consumable' && bagItem.type !== 'material') {
    const slot = bagItem.type as keyof Player;
    currentEquippedInSlot = (player as any)[slot] as Item | null;
    const tempPlayer = { ...player, [slot]: bagItem };
    hypotheticalStats = calculateStats(tempPlayer as Player);
  }

  const slots: { type: ItemType; label: string; icon: string }[] = [
    { type: 'weapon', label: 'WEAPON', icon: '⚔️' },
    { type: 'helm', label: 'HELM', icon: '🪖' },
    { type: 'chest', label: 'CHEST', icon: '🛡️' },
    { type: 'gloves', label: 'GLOVES', icon: '🧤' },
    { type: 'boots', label: 'BOOTS', icon: '👢' },
    { type: 'accessory', label: 'ACCESSORY', icon: '💍' },
  ];

  const renderStatComparison = (label: string, current: number, hypothetical: number | undefined, isPercent: boolean = false) => {
    const showComparison = hypothetical !== undefined && hypothetical !== current;
    const diff = hypothetical !== undefined ? hypothetical - current : 0;
    const colorClass = diff > 0 ? 'text-green-400' : diff < 0 ? 'text-red-500' : 'text-emerald-400';
    return (
      <div className="flex justify-between items-center py-0.5 border-b border-emerald-900/10 last:border-0">
        <span className="text-[7px] md:text-[10px] text-emerald-800 font-bold uppercase">{label}:</span>
        <div className="flex items-center gap-1.5 text-[8px] md:text-xs">
          <span className="text-emerald-600 line-through opacity-40">{showComparison ? `${current}${isPercent ? '%' : ''}` : ''}</span>
          <span className={`${colorClass} font-black`}>{hypothetical !== undefined ? hypothetical : current}{isPercent ? '%' : ''}</span>
          {showComparison && <span className={`text-[6px] md:text-[10px] font-bold ${colorClass}`}>({diff > 0 ? '+' : ''}{diff}{isPercent ? '%' : ''})</span>}
        </div>
      </div>
    );
  };

  const activeList = activeTab === 'ITEMS' ? sharedInventory : materialsPouch;

  return (
    <div className="flex flex-col h-full bg-[#020402] text-emerald-500 font-mono p-4 animate-in fade-in zoom-in duration-300 border-4 border-emerald-900 shadow-[0_0_50px_rgba(0,0,0,0.9)] overflow-hidden">
      <div className="flex justify-between items-center border-b-2 border-emerald-900 pb-3 mb-4">
        <h2 className="text-xl md:text-2xl font-black tracking-[0.2em] uppercase text-emerald-400">BAG & GEAR</h2>
        <button onClick={onClose} className="retro-button px-3 py-1 text-[10px] md:text-xs border-red-900 text-red-500 hover:bg-red-900 hover:text-white">EXIT [ESC]</button>
      </div>

      <div className="flex gap-1 mb-4">
        {party.map((p, i) => (
          <button 
            key={p.id}
            onClick={() => { onSelectChar(i); setSelectedSlot(null); setSelectedBagIndex(null); }}
            className={`flex-1 py-1.5 border-2 text-[8px] md:text-xs font-black transition-all ${
              selectedCharIndex === i ? 'bg-emerald-500 text-black border-emerald-300' : 'bg-black text-emerald-800 border-emerald-900'
            }`}
          >
            {p.class}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 flex-1 overflow-hidden min-h-0">
        <div className="flex flex-col gap-2 min-h-0">
          <div className="text-[9px] md:text-xs font-bold text-emerald-800 uppercase tracking-widest border-l-2 border-emerald-800 pl-2">Equipment Slots</div>
          <div className="grid grid-cols-2 gap-2 overflow-y-auto custom-scrollbar pr-1">
            {slots.map((slot) => {
              const item = (player as any)[slot.type] as Item | null;
              const isActive = selectedSlot === slot.type || (bagItem?.type === slot.type);
              return (
                <div 
                  key={slot.type}
                  onClick={() => { setSelectedSlot(slot.type); setSelectedBagIndex(null); }}
                  className={`border-2 p-2 cursor-pointer transition-all flex flex-col justify-between aspect-square relative ${
                    isActive ? 'ring-1 ring-white/50 brightness-110 z-10' : 'hover:brightness-125'
                  } ${item?.rarity ? RARITY_COLORS[item.rarity] : 'border-emerald-950'} ${item?.rarity ? RARITY_BG[item.rarity] : 'bg-black/40'}`}
                >
                  <div className="text-[7px] md:text-[10px] opacity-40 mb-1 flex justify-between items-center"><span>{slot.label}</span><span className="text-lg md:text-xl">{slot.icon}</span></div>
                  <div className={`text-[9px] md:text-sm font-bold leading-tight ${item ? 'text-white' : 'text-emerald-900 italic'}`}>
                    {item ? `${RARITY_PREFIX[item.rarity || 'NORMAL']}${item.name}` : 'EMPTY'}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="bg-emerald-950/20 border-2 border-emerald-900 p-2 text-[8px] mt-auto">
            <div className="text-emerald-700 font-black mb-1 border-b border-emerald-900 pb-0.5 flex justify-between items-center">
              <span className="md:text-xs">{hypotheticalStats ? 'COMPARISON PREVIEW' : 'CHARACTER STATS'}</span>
              <span className="text-yellow-600 text-[10px] md:text-sm">G {gold}</span>
            </div>
            {renderStatComparison('Max HP', currentStats.maxHp, hypotheticalStats?.maxHp)}
            {renderStatComparison('Max MP', currentStats.maxMp, hypotheticalStats?.maxMp)}
            {renderStatComparison('Attack', currentStats.atk, hypotheticalStats?.atk)}
            {renderStatComparison('Magic', currentStats.mAtk, hypotheticalStats?.mAtk)}
            {renderStatComparison('Defen.', currentStats.def, hypotheticalStats?.def)}
            {renderStatComparison('Resist.', currentStats.mDef, hypotheticalStats?.mDef)}
            {renderStatComparison('Crit %', currentStats.critChance, hypotheticalStats?.critChance, true)}
            {renderStatComparison('Evade', currentStats.eva, hypotheticalStats?.eva, true)}
          </div>
        </div>
        
        {/* ... (rest of the component remains same) ... */}
        <div className="flex flex-col border-2 border-emerald-900 bg-black/20 overflow-hidden min-h-0">
          <div className="flex text-[9px] md:text-xs font-black">
            <button 
              onClick={() => { setActiveTab('ITEMS'); setSelectedBagIndex(null); }}
              className={`flex-1 p-2 border-r border-emerald-900 transition-colors ${activeTab === 'ITEMS' ? 'bg-emerald-500 text-black' : 'bg-emerald-950/20 text-emerald-800'}`}
            >
              BAG ({sharedInventory.length})
            </button>
            <button 
              onClick={() => { setActiveTab('MATERIALS'); setSelectedBagIndex(null); }}
              className={`flex-1 p-2 transition-colors ${activeTab === 'MATERIALS' ? 'bg-cyan-600 text-black' : 'bg-emerald-950/20 text-emerald-800'}`}
            >
              POUCH ({materialsPouch.length})
            </button>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-1">
            {activeList.map((item, i) => (
              <div 
                key={`${item.id}-${i}`}
                onClick={() => { setSelectedBagIndex(i); setSelectedSlot(null); }}
                className={`p-2 mb-1 text-[9px] md:text-sm cursor-pointer border-2 flex flex-col transition-all relative overflow-hidden ${
                  selectedBagIndex === i 
                    ? 'bg-emerald-500/20 border-emerald-400 text-white z-10' 
                    : `hover:bg-emerald-900/10 ${item.rarity ? RARITY_COLORS[item.rarity].split(' ')[0] : 'border-transparent'} ${item.rarity ? RARITY_BG[item.rarity] : 'bg-transparent'} border-l-4`
                }`}
              >
                <div className="flex justify-between items-center mb-0.5">
                  <span className={`truncate font-bold ${selectedBagIndex === i ? 'text-white' : (item.rarity ? RARITY_COLORS[item.rarity].split(' ')[1] : 'text-emerald-700')}`}>
                    {RARITY_PREFIX[item.rarity || 'NORMAL']}{item.name}
                  </span>
                </div>
                <div className="flex justify-between items-center opacity-60">
                  <span className="text-[6px] md:text-[10px] uppercase tracking-tighter">{item.type}</span>
                  <span className={`text-[6px] md:text-[10px] uppercase font-black`}>{item.rarity || 'NORMAL'}</span>
                </div>
              </div>
            ))}
            {activeList.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center opacity-20 py-10">
                <div className="text-2xl mb-2">{activeTab === 'ITEMS' ? '🎒' : '🧪'}</div>
                <div className="text-[8px] uppercase font-bold tracking-tighter">Empty</div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="h-44 md:h-56 border-t-2 border-emerald-900 pt-3 flex flex-col justify-between shrink-0">
        {selectedItem ? (
          <div className="flex flex-col h-full gap-2">
            <div className="flex gap-4 flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 animate-in slide-in-from-bottom-2 duration-200">
                <div className="flex justify-between items-start mb-1">
                  <div className={`font-black uppercase text-xs md:text-base ${selectedItem.rarity ? RARITY_COLORS[selectedItem.rarity].split(' ')[1] : 'text-emerald-300'}`}>{selectedItem.name}</div>
                  <div className="text-[8px] md:text-xs text-cyan-400 font-bold border border-cyan-900 px-2 uppercase">{selectedItem.rarity} {selectedItem.type}</div>
                </div>
                <p className="text-[9px] md:text-sm text-emerald-700 leading-tight italic mb-1.5 border-l-2 border-emerald-900 pl-2">"{selectedItem.description}"</p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                  <div className="text-[8px] md:text-xs flex justify-between border-b border-emerald-900/20">
                    <span className="text-emerald-900 uppercase">Base Stat:</span><span className="font-bold text-white">+{selectedItem.stat || 0}</span>
                  </div>
                  <div className="text-[8px] md:text-xs flex justify-between border-b border-emerald-900/20">
                    <span className="text-emerald-900 uppercase">Mag Stat:</span><span className="font-bold text-white">+{selectedItem.magicStat || 0}</span>
                  </div>
                </div>
                {selectedItem.mods && selectedItem.mods.length > 0 && (
                  <div className="mt-2 pt-1 border-t border-emerald-900/40">
                    <div className="text-[7px] md:text-[10px] text-emerald-900 font-black mb-1 uppercase tracking-widest">Properties:</div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
                      {selectedItem.mods.map((mod, mi) => (
                        <div key={mi} className="text-[8px] md:text-xs flex justify-between bg-black/30 px-1"><span className="text-emerald-600">{mod.stat.toUpperCase()}:</span><span className="font-bold text-cyan-400">+{mod.value}</span></div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {currentEquippedInSlot && bagItem && (
                <div className="w-32 md:w-48 flex flex-col border-l border-emerald-900/50 pl-4 opacity-50 text-[8px] md:text-xs">
                  <div className="text-emerald-900 font-black mb-1 uppercase text-[7px] md:text-[10px] tracking-tighter">Replacing:</div>
                  <div className="truncate font-bold mb-1">{currentEquippedInSlot.name}</div>
                  <div className="space-y-0.5">
                    <div className="flex justify-between"><span>BASE:</span><span>{currentEquippedInSlot.stat || 0}</span></div>
                  </div>
                </div>
              )}
            </div>
            <div className="flex gap-2">
              {selectedSlot && (player as any)[selectedSlot] ? (
                <button onClick={() => { onUnequip(selectedSlot, selectedCharIndex); setSelectedSlot(null); }} className="flex-1 retro-button py-2.5 text-xs md:text-sm border-red-900 text-red-500">UNEQUIP FROM {player.class}</button>
              ) : (
                <>
                  {selectedItem.type !== 'material' && selectedItem.type !== 'consumable' ? (
                    <button onClick={() => { onEquip(selectedItem, selectedCharIndex); setSelectedBagIndex(null); }} className="flex-1 retro-button py-2.5 text-xs md:text-sm border-emerald-400 bg-emerald-900/20">EQUIP ON {player.class}</button>
                  ) : selectedItem.type === 'consumable' ? (
                    <button onClick={() => { onUse(selectedItem, selectedCharIndex); setSelectedBagIndex(null); }} className="flex-1 retro-button py-2.5 text-xs md:text-sm border-cyan-500 text-cyan-500">USE POTION</button>
                  ) : (
                    <div className="flex-1 text-[8px] md:text-xs text-emerald-900 border border-emerald-900 flex items-center justify-center italic bg-emerald-950/10 uppercase font-black">Crafting Pouch Item</div>
                  )}
                  <button onClick={() => { if (activeTab === 'ITEMS') onDrop(selectedBagIndex!); else onDropMaterial(selectedBagIndex!); setSelectedBagIndex(null); }} className="px-6 border border-red-900 text-red-900 text-[9px] md:text-xs font-black py-1 hover:bg-red-900 hover:text-white">DROP</button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-[9px] md:text-sm text-emerald-900 uppercase tracking-widest italic border border-dashed border-emerald-950 bg-emerald-950/5">Select bag content or gear slot to manage</div>
        )}
      </div>
    </div>
  );
};

export default InventoryScreen;
