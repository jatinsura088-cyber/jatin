import { Check, Lock, X } from 'lucide-react';
import {
  CAREER_LEVELS,
  ENVIRONMENTS,
  EnvironmentId,
  GAME_MODES,
  GameModeId,
} from '../game/types';

interface ModeSelectModalProps {
  selectedMode: GameModeId;
  selectedEnv: EnvironmentId;
  selectedCareerLevel: number;
  careerUnlockedLevel: number;
  careerCompletedLevels: number[];
  onSelectMode: (mode: GameModeId) => void;
  onSelectEnv: (env: EnvironmentId) => void;
  onSelectCareerLevel: (id: number) => void;
  onStartRace: () => void;
  onClose: () => void;
}

export function ModeSelectModal({
  selectedMode,
  selectedEnv,
  selectedCareerLevel,
  careerUnlockedLevel,
  careerCompletedLevels,
  onSelectMode,
  onSelectEnv,
  onSelectCareerLevel,
  onStartRace,
  onClose,
}: ModeSelectModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65 pointer-events-auto">
      <div className="w-full max-w-4xl max-h-[88vh] overflow-y-auto custom-scroll bg-[#0b0f17]/95 border border-white/12 rounded-2xl p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Select Race Mode & Track</h2>
            <p className="text-sm text-slate-400 mt-0.5">
              Choose your challenge format and highway environment.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close mode selector"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Game Modes Grid */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold text-slate-400 mb-2.5">Game Modes</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {GAME_MODES.map((m) => {
              const active = selectedMode === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => onSelectMode(m.id)}
                  className={`text-left p-4 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between ${
                    active
                      ? 'bg-cyan-500/12 border-cyan-400 text-white'
                      : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25 hover:bg-white/[0.06]'
                  }`}
                >
                  <div>
                    <div className="font-display text-base font-bold text-white">{m.name}</div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{m.tagline}</p>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-white/10">
                    {m.rules}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Career Stages OR Environment Track Selection */}
        {selectedMode === 'career' ? (
          <div className="mt-6">
            <h3 className="text-xs font-semibold text-slate-400 mb-2.5">Career Stages</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {CAREER_LEVELS.map((lvl) => {
                const unlocked = lvl.id <= careerUnlockedLevel;
                const completed = careerCompletedLevels.includes(lvl.id);
                const active = selectedCareerLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    disabled={!unlocked}
                    onClick={() => onSelectCareerLevel(lvl.id)}
                    className={`text-left p-3.5 rounded-xl border transition-colors flex flex-col justify-between ${
                      !unlocked
                        ? 'bg-white/[0.02] border-white/5 text-slate-600 cursor-not-allowed'
                        : active
                          ? 'bg-orange-500/15 border-orange-400 text-white cursor-pointer'
                          : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25 cursor-pointer'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-white">{lvl.title}</span>
                        {!unlocked ? (
                          <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        ) : completed ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : null}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{lvl.subtitle}</p>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-amber-400 mt-3 pt-2 border-t border-white/10">
                      <span>{lvl.targetDistance}m · {lvl.timeLimit}s</span>
                      <span>+{lvl.rewardCoins} Coins</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-6">
            <h3 className="text-xs font-semibold text-slate-400 mb-2.5">Racing Environment</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {ENVIRONMENTS.map((env) => {
                const active = selectedEnv === env.id;
                return (
                  <button
                    key={env.id}
                    onClick={() => onSelectEnv(env.id)}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/10 border-cyan-400'
                        : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: env.accentHex }}
                      />
                      <span className="font-display text-base font-bold text-white">{env.name}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{env.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            Back
          </button>
          <button
            onClick={onStartRace}
            className="px-6 py-2.5 text-sm font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors cursor-pointer"
          >
            Start Race
          </button>
        </div>
      </div>
    </div>
  );
}
