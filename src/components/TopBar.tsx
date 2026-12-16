import { Volume2, VolumeX } from 'lucide-react';
import { GameScreen } from '../game/types';

interface TopBarProps {
  activeScreen: GameScreen;
  coins: number;
  soundEnabled: boolean;
  onNavigate: (screen: GameScreen) => void;
  onToggleSound: () => void;
  onQuickPlay: () => void;
}

export function TopBar({
  activeScreen,
  coins,
  soundEnabled,
  onNavigate,
  onToggleSound,
  onQuickPlay,
}: TopBarProps) {
  const navItem = (label: string, target: GameScreen) => {
    const isActive = activeScreen === target;
    return (
      <button
        key={target}
        onClick={() => onNavigate(target)}
        className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b ${
          isActive
            ? 'text-cyan-400 border-cyan-400'
            : 'text-slate-300 border-transparent hover:text-white hover:border-slate-500'
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <header className="w-full flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-8 py-4 bg-[#070a0f]/85 border-b border-white/10">
      {/* Zone 1: Single-line Brand Wordmark */}
      <button
        onClick={() => onNavigate('menu')}
        className="font-display text-xl sm:text-2xl font-bold tracking-wider text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-cyan-400 transition-colors"
      >
        SPEED<span className="text-orange-500">X</span>
      </button>

      {/* Zone 2: Clean single-line navigation links */}
      <nav className="hidden md:flex items-center gap-6">
        {navItem('Home', 'menu')}
        {navItem('Garage', 'garage')}
        {navItem('Race Modes', 'modes')}
        {navItem('High Scores', 'scores')}
        {navItem('Settings', 'settings')}
      </nav>

      {/* Zone 3: Coins summary + Sound toggle + Primary CTA */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        <div className="hidden sm:flex items-center gap-1.5 text-sm text-amber-400 font-mono-num font-semibold whitespace-nowrap shrink-0">
          <span>{coins.toLocaleString()}</span>
          <span className="text-xs text-slate-400 font-sans font-normal">Coins</span>
        </div>

        <button
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          title={soundEnabled ? 'Sound On' : 'Sound Off'}
          className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
        </button>

        <button
          onClick={onQuickPlay}
          className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Play Now
        </button>
      </div>
    </header>
  );
}
