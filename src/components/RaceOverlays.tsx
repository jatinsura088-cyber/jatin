import { RotateCcw, Play, Home, Wrench, Trophy, X } from 'lucide-react';
import {
  GAME_MODES,
  GameSettings,
  PlayerProgress,
  RaceResult,
} from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export function PauseModal({ onResume, onRestart, onMainMenu }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70 pointer-events-auto">
      <div className="w-full max-w-sm bg-[#0b0f17]/95 border border-white/12 rounded-2xl p-6 shadow-2xl">
        <h2 className="font-display text-2xl font-bold text-white">Race Paused</h2>
        <p className="text-sm text-slate-400 mt-1">Take a breather or jump right back in.</p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="w-full py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume Race</span>
          </button>
          <button
            onClick={onRestart}
            className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Race</span>
          </button>
          <button
            onClick={onMainMenu}
            className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  result: RaceResult;
  onRestart: () => void;
  onGarage: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({
  result,
  onRestart,
  onGarage,
  onMainMenu,
}: GameOverModalProps) {
  const headline = result.victory
    ? 'Stage Complete'
    : result.reason === 'timeout'
      ? 'Time Expired'
      : 'Crash Detected';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75 pointer-events-auto">
      <div className="w-full max-w-md bg-[#0b0f17]/96 border border-white/12 rounded-2xl p-6 sm:p-7 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-400">
              {result.carName} · {GAME_MODES.find((m) => m.id === result.mode)?.name}
            </div>
            <h2
              className={`font-display text-3xl font-bold mt-1 ${
                result.victory ? 'text-emerald-400' : 'text-white'
              }`}
            >
              {headline}
            </h2>
          </div>
          {result.isNewRecord && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 pt-1">
              <Trophy className="w-4 h-4" />
              <span>New Best</span>
            </div>
          )}
        </div>

        {/* Summary Metrics */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-y border-white/10 py-4">
          <div>
            <div className="text-xs text-slate-400">Final Score</div>
            <div className="font-mono-num text-2xl font-bold text-white mt-0.5">
              {result.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Best Score</div>
            <div className="font-mono-num text-2xl font-bold text-cyan-400 mt-0.5">
              {Math.max(result.score, result.previousBest).toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Total Distance</div>
            <div className="font-mono-num text-lg font-semibold text-slate-200 mt-0.5">
              {result.distance.toLocaleString()} m
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Coins Earned</div>
            <div className="font-mono-num text-lg font-semibold text-amber-400 mt-0.5">
              +{(result.coinsCollected + result.bonusCoins).toLocaleString()}
              {result.bonusCoins > 0 && (
                <span className="text-xs text-emerald-400 ml-1.5">
                  (+{result.bonusCoins} bonus)
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
          <span>Top Speed: <strong className="font-mono-num text-slate-200">{result.topSpeedReached} km/h</strong></span>
          <span>Near Misses: <strong className="font-mono-num text-slate-200">{result.nearMisses}</strong></span>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          <button
            onClick={onRestart}
            className="flex-1 py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart</span>
          </button>
          <button
            onClick={onGarage}
            className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            <span>Garage</span>
          </button>
          <button
            onClick={onMainMenu}
            className="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface HighScoresModalProps {
  progress: PlayerProgress;
  onClose: () => void;
}

export function HighScoresModal({ progress, onClose }: HighScoresModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70 pointer-events-auto">
      <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto custom-scroll bg-[#0b0f17]/96 border border-white/12 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">High Scores & Records</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Lifetime Distance: <span className="font-mono-num text-slate-200">{progress.totalDistance.toLocaleString()} m</span> · Total Coins Earned: <span className="font-mono-num text-amber-400">{progress.totalCoinsEarned.toLocaleString()}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close high scores"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Bests */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          {GAME_MODES.map((m) => (
            <div key={m.id} className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
              <div className="text-xs text-slate-400">{m.name}</div>
              <div className="font-mono-num text-xl font-bold text-cyan-400 mt-1">
                {(progress.bestScores[m.id] || 0).toLocaleString()}
              </div>
            </div>
          ))}
        </div>

        {/* Recent Runs Table */}
        <div className="mt-6">
          <h3 className="text-xs font-semibold text-slate-400 mb-2">Recent Runs</h3>
          {progress.recentRuns.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-white/10 rounded-xl">
              No completed races yet. Hit the highway to set your first record.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10">
                    <th className="py-2 pr-3 font-medium">Mode</th>
                    <th className="py-2 pr-3 font-medium">Car</th>
                    <th className="py-2 pr-3 font-medium text-right">Distance</th>
                    <th className="py-2 pr-3 font-medium text-right">Coins</th>
                    <th className="py-2 font-medium text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {progress.recentRuns.map((run, idx) => (
                    <tr key={idx} className="text-slate-200">
                      <td className="py-2.5 pr-3">
                        {GAME_MODES.find((m) => m.id === run.mode)?.name || run.mode}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-400">{run.carName}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-num">{run.distance.toLocaleString()} m</td>
                      <td className="py-2.5 pr-3 text-right font-mono-num text-amber-400">+{run.coins}</td>
                      <td className="py-2.5 text-right font-mono-num font-semibold text-white">
                        {run.score.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onUpdate,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70 pointer-events-auto">
      <div className="w-full max-w-md bg-[#0b0f17]/96 border border-white/12 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <h2 className="font-display text-2xl font-bold text-white">Game Settings</h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-white">Sound Effects</div>
              <div className="text-xs text-slate-400">Engine audio, coin chimes, and impacts</div>
            </div>
            <button
              onClick={() => onUpdate({ soundEnabled: !settings.soundEnabled })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                settings.soundEnabled
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              {settings.soundEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-white">Racing Synth Music</div>
              <div className="text-xs text-slate-400">Procedural driving bassline during races</div>
            </div>
            <button
              onClick={() => onUpdate({ musicEnabled: !settings.musicEnabled })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                settings.musicEnabled
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              {settings.musicEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-white">Default Camera</div>
              <div className="text-xs text-slate-400">Switch anytime in race with C key</div>
            </div>
            <div className="flex items-center gap-1 p-1 bg-white/5 rounded-lg">
              {(['chase', 'hood', 'far'] as const).map((cam) => (
                <button
                  key={cam}
                  onClick={() => onUpdate({ cameraMode: cam })}
                  className={`px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer ${
                    settings.cameraMode === cam
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {cam}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-white">On-Screen Controls</div>
              <div className="text-xs text-slate-400">Touch buttons for mobile & tablet</div>
            </div>
            <div className="flex items-center gap-1 p-1 bg-white/5 rounded-lg">
              {(['auto', 'always', 'off'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => onUpdate({ touchControls: mode })}
                  className={`px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer ${
                    settings.touchControls === mode
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between">
          <button
            onClick={onResetProgress}
            className="text-xs text-red-400 hover:text-red-300 transition-colors cursor-pointer"
          >
            Reset Saved Progress
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-sm font-medium text-white transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
