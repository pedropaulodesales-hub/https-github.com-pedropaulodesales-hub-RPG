import React, { useState } from 'react';
import { Item, ItemRarity } from '../types';

interface MerchantScreenProps {
  merchantInventory: Item[];
  playerInventory: Item[];
  gold: number;
  merchantSprite: string | null;
  onBuy: (item: Item) => void;
  onSell: (item: Item) => void;
  onClose: () => void;
}

const RARITY_COLORS: Record<ItemRarity, string> = {
  NORMAL: 'border-gray-600 text-gray-400',
  UNCOMMON: 'border-green-600 text-green-400',
  MAGIC: 'border-blue-600 text-blue-400',
  RARE: 'border-yellow-500 text-yellow-400 shadow-[0_0_10px_rgba(234,179,8,0.3)]',
  LEGENDARY: 'border-orange-500 text-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.4)]',
  UNIQUE: 'border-purple-500 text-purple-400 shadow-[0_0_20px_rgba(168,85,247,0.5)]'
};

const MerchantScreen: React.FC<MerchantScreenProps> = ({ 
  merchantInventory, 
  playerInventory, 
  gold, 
  merchantSprite,
  onBuy, 
  onSell, 
  onClose 
}) => {
  const [activeTab, setActiveTab] = useState<'BUY' | 'SELL'>('BUY');
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  const inventory = activeTab === 'BUY' ? merchantInventory : playerInventory;

  return (
    <div className="flex flex-col h-full bg-[#020402] text-emerald-500 font-mono p-4 animate-in fade-in zoom-in duration-300 border-4 border-emerald-900 shadow-[0_0_50px_rgba(0,0,0,0.9)] overflow-hidden">
      <div className="flex justify-between items-center border-b-2 border-emerald-900 pb-3 mb-4">
        <div className="flex items-center gap-3">
          {merchantSprite ? (
            <div className="w-10 h-10 border border-emerald-900 bg-emerald-950/20 p-1">
              <img src={merchantSprite} className="w-full h-full object-contain pixelated" alt="M" />
            </div>
          ) : (
            <div className="text-xl">💎</div>
          )}
          <h2 className="text-xl md:text-2xl font-black tracking-[0.2em] uppercase text-emerald-400">MERCHANT</h2>
        </div>
        <div className="text-yellow-500 font-black text-sm md:text-lg">GOLD: {gold}</div>
        <button onClick={onClose} className="retro-button px-3 py-1 text-[10px] md:text-xs border-red-900 text-red-500">LEAVE</button>
      </div>

      <div className="flex gap-1 mb-4">
        <button 
          onClick={() => { setActiveTab('BUY'); setSelectedItem(null); }}
          className={`flex-1 py-1.5 border-2 text-[10px] md:text-xs font-black transition-all ${activeTab === 'BUY' ? 'bg-emerald-500 text-black border-emerald-300' : 'bg-black text-emerald-800 border-emerald-900'}`}
        >
          BUY ITEMS
        </button>
        <button 
          onClick={() => { setActiveTab('SELL'); setSelectedItem(null); }}
          className={`flex-1 py-1.5 border-2 text-[10px] md:text-xs font-black transition-all ${activeTab === 'SELL' ? 'bg-emerald-500 text-black border-emerald-300' : 'bg-black text-emerald-800 border-emerald-900'}`}
        >
          SELL ITEMS
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-1 mb-4 border border-emerald-900/50">
        <div className="grid grid-cols-1 gap-1">
          {inventory.map((item, i) => (
            <div 
              key={`${item.id}-${i}`}
              onClick={() => setSelectedItem(item)}
              className={`p-2 text-[10px] md:text-sm cursor-pointer border-2 flex justify-between items-center transition-all ${
                selectedItem === item ? 'bg-emerald-500/20 border-emerald-400 text-white' : `bg-black/40 ${item.rarity ? RARITY_COLORS[item.rarity].split(' ')[0] : 'border-emerald-900'} border-l-4`
              }`}
            >
              <div className="flex flex-col">
                <span className="font-bold">{item.name}</span>
                <span className="text-[7px] md:text-[10px] uppercase opacity-60">{item.type} | {item.rarity || 'NORMAL'}</span>
              </div>
              <div className="text-yellow-600 font-black">
                {activeTab === 'BUY' ? item.value : Math.floor(item.value * 0.5)} G
              </div>
            </div>
          ))}
          {inventory.length === 0 && (
            <div className="text-center py-10 opacity-20 uppercase font-bold text-xs">Nothing to show</div>
          )}
        </div>
      </div>

      <div className="h-40 md:h-52 border-t-2 border-emerald-900 pt-3">
        {selectedItem ? (
          <div className="flex flex-col h-full justify-between">
            <div className="flex flex-col gap-1">
              <div className="flex justify-between items-start">
                <div className={`font-black uppercase text-xs md:text-lg ${selectedItem.rarity ? RARITY_COLORS[selectedItem.rarity].split(' ')[1] : 'text-emerald-300'}`}>{selectedItem.name}</div>
                <div className="text-[10px] md:text-sm text-yellow-500 font-black">{activeTab === 'BUY' ? selectedItem.value : Math.floor(selectedItem.value * 0.5)} G</div>
              </div>
              <p className="text-[9px] md:text-xs text-emerald-700 italic">"{selectedItem.description}"</p>
              {selectedItem.mods && selectedItem.mods.length > 0 && (
                <div className="flex flex-wrap gap-x-2 gap-y-0.5 mt-1">
                  {selectedItem.mods.map((mod, mi) => (
                    <div key={mi} className="text-[7px] md:text-[10px] bg-black/30 px-1 border border-emerald-900/50">
                      <span className="text-emerald-600 uppercase">{mod.stat}:</span> <span className="font-bold text-cyan-400">+{mod.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <button 
              onClick={() => {
                if (activeTab === 'BUY') onBuy(selectedItem);
                else onSell(selectedItem);
                setSelectedItem(null);
              }}
              disabled={activeTab === 'BUY' && gold < selectedItem.value}
              className={`w-full py-2.5 text-xs md:text-base font-black border-2 transition-all ${
                activeTab === 'BUY' 
                  ? (gold >= selectedItem.value ? 'bg-emerald-600 text-white border-emerald-400' : 'bg-red-950/40 text-red-700 border-red-900 opacity-50 cursor-not-allowed')
                  : 'bg-yellow-600 text-black border-yellow-400'
              }`}
            >
              {activeTab === 'BUY' ? (gold < selectedItem.value ? 'INSUFFICIENT GOLD' : 'BUY ITEM') : 'SELL ITEM'}
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-[10px] md:text-sm text-emerald-900 uppercase italic border border-dashed border-emerald-950">
            Select an item from the list
          </div>
        )}
      </div>
    </div>
  );
};

export default MerchantScreen;