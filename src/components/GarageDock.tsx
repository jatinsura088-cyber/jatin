import { useState } from 'react';
import { ChevronDown, ChevronUp, Lock, Plus, Check } from 'lucide-react';
import {
  CARS_CATALOG,
  CarSpec,
  CarUpgrades,
  getEffectiveCarStats,
  PAINT_SWATCHES,
} from '../game/types';

interface GarageDockProps {
  coins: number;
  selectedCarId: string;
  unlockedCarIds: string[];
  carColors: Record<string, string>;
  carUpgrades: Record<string, CarUpgrades>;
  previewCarId: string;
  onPreviewCar: (carId: string) => void;
  onSelectCar: (carId: string) => void;
  onUnlockCar: (car: CarSpec) => void;
  onChangeColor: (carId: string, hex: string) => void;
  onUpgradeStat: (carId: string, stat: keyof CarUpgrades, cost: number) => void;
  onStartRace: () => void;
}

export function GarageDock({
  coins,
  selectedCarId,
  unlockedCarIds,
  carColors,
  carUpgrades,
  previewCarId,
  onPreviewCar,
  onSelectCar,
  onUnlockCar,
  onChangeColor,
  onUpgradeStat,
  onStartRace,
}: GarageDockProps) {
  const [collapsed, setCollapsed] = useState(false);

  const car = CARS_CATALOG.find((c) => c.id === previewCarId) || CARS_CATALOG[0];
  const isUnlocked = unlockedCarIds.includes(car.id);
  const isEquipped = selectedCarId === car.id;
  const upgrades = carUpgrades[car.id] || { speed: 0, acceleration: 0, handling: 0 };
  const stats = getEffectiveCarStats(car, upgrades);
  const currentColor = carColors[car.id] || car.defaultColor;

  const getUpgradeCost = (level: number) => 80 + level * 70;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(940px,95vw)] pointer-events-auto">
      {/* Collapse / Expand toggle */}
      <div className="flex justify-center mb-1.5">
        <button
          onClick={() => setCollapsed((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#0b0f17]/90 border border-white/10 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{collapsed ? 'Show Garage Controls' : 'Hide Controls'}</span>
        </button>
      </div>

      {!collapsed && (
        <div className="bg-[#0b0f17]/92 border border-white/12 rounded-xl p-4 sm:p-5 shadow-2xl">
          {/* Row 1: Car Selector Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-3 border-b border-white/10">
            {CARS_CATALOG.map((item) => {
              const active = item.id === car.id;
              const owned = unlockedCarIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  onClick={() => onPreviewCar(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {!owned && <Lock className="w-3 h-3 opacity-75" />}
                  <span>{item.name}</span>
                </button>
              );
            })}
          </div>

          {/* Row 2: Car Info + Stats + Upgrades + Paint */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3.5 items-center">
            {/* Left: Car Name, Category & Description */}
            <div className="md:col-span-4 space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-white truncate">{car.name}</h2>
                <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">{car.category}</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">{car.description}</p>

              {/* Paint Swatches */}
              <div className="flex items-center gap-1.5 pt-1">
                <span className="text-xs text-slate-400 mr-1">Paint</span>
                {PAINT_SWATCHES.map((sw) => {
                  const selected = currentColor.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      onClick={() => onChangeColor(car.id, sw.hex)}
                      title={sw.name}
                      aria-label={`Paint ${sw.name}`}
                      className={`w-5 h-5 rounded-full transition-transform cursor-pointer border ${
                        selected ? 'border-white scale-115 ring-2 ring-cyan-400/60' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Middle: Performance Stats & Upgrades */}
            <div className="md:col-span-5 space-y-2">
              {(
                [
                  { key: 'speed', label: 'Top Speed', val: `${stats.topSpeed} km/h`, pct: (stats.topSpeed / 400) * 100 },
                  { key: 'acceleration', label: 'Acceleration', val: `${stats.acceleration}`, pct: stats.acceleration },
                  { key: 'handling', label: 'Handling', val: `${stats.handling}`, pct: stats.handling },
                ] as const
              ).map((row) => {
                const lvl = upgrades[row.key];
                const maxed = lvl >= 4;
                const cost = getUpgradeCost(lvl);
                const canAfford = isUnlocked && !maxed && coins >= cost;

                return (
                  <div key={row.key} className="flex items-center gap-2.5">
                    <div className="w-24 text-xs text-slate-300 shrink-0">{row.label}</div>
                    <div className="flex-1 h-2 bg-slate-800 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-500 to-orange-500 transition-all duration-200"
                        style={{ width: `${Math.min(100, row.pct)}%` }}
                      />
                    </div>
                    <div className="w-16 text-right text-xs font-mono-num text-slate-200 shrink-0">
                      {row.val}
                    </div>
                    {isUnlocked ? (
                      <button
                        disabled={!canAfford}
                        onClick={() => onUpgradeStat(car.id, row.key, cost)}
                        title={maxed ? 'Max Level' : `Upgrade for ${cost} Coins`}
                        className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono-num font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          maxed
                            ? 'bg-white/5 text-slate-500 cursor-default'
                            : canAfford
                              ? 'bg-orange-500/20 text-orange-300 hover:bg-orange-500 hover:text-slate-950 cursor-pointer'
                              : 'bg-white/5 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {maxed ? 'MAX' : (
                          <>
                            <Plus className="w-3 h-3" />
                            <span>{cost}</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="w-12" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Right: Primary Action (Unlock / Select / Race) */}
            <div className="md:col-span-3 flex flex-col gap-2">
              {isUnlocked ? (
                <>
                  <button
                    onClick={() => onSelectCar(car.id)}
                    className={`w-full py-2 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isEquipped
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {isEquipped && <Check className="w-3.5 h-3.5" />}
                    <span>{isEquipped ? 'Selected Car' : 'Select Car'}</span>
                  </button>
                  <button
                    onClick={() => {
                      onSelectCar(car.id);
                      onStartRace();
                    }}
                    className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Race This Car
                  </button>
                </>
              ) : (
                <button
                  disabled={coins < car.price}
                  onClick={() => onUnlockCar(car)}
                  className={`w-full py-3 px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    coins >= car.price
                      ? 'bg-orange-500 hover:bg-orange-400 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {coins >= car.price
                    ? `Unlock · ${car.price} Coins`
                    : `Need ${car.price} Coins`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
