import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Pause,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { InputState } from '../game/SpeedXEngine';
import { CameraMode, RaceTelemetry } from '../game/types';

interface RaceHudProps {
  telemetry: RaceTelemetry;
  cameraMode: CameraMode;
  soundEnabled: boolean;
  showTouchControls: boolean;
  onPause: () => void;
  onToggleSound: () => void;
  onCycleCamera: () => void;
  onTouchInput: (key: keyof InputState, pressed: boolean) => void;
}

export function RaceHud({
  telemetry,
  cameraMode,
  soundEnabled,
  showTouchControls,
  onPause,
  onToggleSound,
  onCycleCamera,
  onTouchInput,
}: RaceHudProps) {
  const showNearMiss = performance.now() - telemetry.nearMissFlash < 950;
  const distPct =
    telemetry.targetDistance !== null
      ? Math.min(100, (telemetry.distance / telemetry.targetDistance) * 100)
      : null;

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = (sec % 60).toFixed(1).padStart(4, '0');
    return `${mins}:${rem}`;
  };

  const bindHold = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onTouchInput(key, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onTouchInput(key, false);
    },
    onPointerLeave: () => onTouchInput(key, false),
    onPointerCancel: () => onTouchInput(key, false),
  });

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top HUD Row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Score, Distance, Coins */}
        <div className="bg-[#0b0f17]/86 border border-white/12 rounded-xl px-4 py-2.5 pointer-events-auto min-w-[210px]">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <div className="text-[11px] text-slate-400">Score</div>
              <div className="font-mono-num text-base sm:text-lg font-bold text-white">
                {telemetry.score.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Distance</div>
              <div className="font-mono-num text-base sm:text-lg font-bold text-cyan-400">
                {telemetry.distance.toLocaleString()}m
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Coins</div>
              <div className="font-mono-num text-base sm:text-lg font-bold text-amber-400">
                {telemetry.coinsCollected}
                {telemetry.targetCoins !== null ? `/${telemetry.targetCoins}` : ''}
              </div>
            </div>
          </div>

          {distPct !== null && telemetry.targetDistance !== null && (
            <div className="mt-2 pt-1.5 border-t border-white/10">
              <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                <span>Goal Progress</span>
                <span className="font-mono-num">{telemetry.targetDistance.toLocaleString()}m</span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-cyan-400 transition-all duration-100"
                  style={{ width: `${distPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Center: Timer (Time Trial / Career) + Near Miss notice */}
        <div className="flex flex-col items-center gap-2">
          {telemetry.timeRemaining !== null && (
            <div
              className={`px-4 py-2 rounded-xl border bg-[#0b0f17]/88 font-mono-num text-xl sm:text-2xl font-bold ${
                telemetry.timeRemaining <= 10
                  ? 'border-red-500/60 text-red-400'
                  : 'border-white/12 text-white'
              }`}
            >
              {formatTimer(telemetry.timeRemaining)}
            </div>
          )}

          {showNearMiss && (
            <div className="font-display text-sm sm:text-base font-bold tracking-wide text-orange-400 bg-[#0b0f17]/88 px-3 py-1 rounded-lg border border-orange-500/40">
              Near Miss +100
            </div>
          )}
        </div>

        {/* Top-Right: Camera, Sound, Pause */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onCycleCamera}
            title="Switch Camera (C)"
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0b0f17]/86 border border-white/12 text-xs font-medium text-slate-200 hover:text-white hover:border-white/30 transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4 text-cyan-400" />
            <span className="hidden sm:inline capitalize">{cameraMode}</span>
          </button>

          <button
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="p-2.5 rounded-xl bg-[#0b0f17]/86 border border-white/12 text-slate-200 hover:text-white hover:border-white/30 transition-colors cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>

          <button
            onClick={onPause}
            aria-label="Pause race"
            title="Pause (P / Esc)"
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0b0f17]/86 border border-white/12 text-xs font-semibold text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
            <span className="hidden sm:inline">Pause</span>
          </button>
        </div>
      </div>

      {/* Bottom HUD Row */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Touch Steering OR Desktop Key Guide */}
        {showTouchControls ? (
          <div className="flex items-center gap-3 pointer-events-auto">
            <button
              {...bindHold('left')}
              aria-label="Steer Left"
              className="w-16 h-16 rounded-2xl bg-[#0b0f17]/88 border border-white/20 active:bg-cyan-400 active:text-slate-950 text-white flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-8 h-8" />
            </button>
            <button
              {...bindHold('right')}
              aria-label="Steer Right"
              className="w-16 h-16 rounded-2xl bg-[#0b0f17]/88 border border-white/20 active:bg-cyan-400 active:text-slate-950 text-white flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-8 h-8" />
            </button>
          </div>
        ) : (
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 bg-[#0b0f17]/75 border border-white/10 rounded-lg px-3 py-1.5">
            <span>W / ↑ Accelerate</span>
            <span aria-hidden="true">·</span>
            <span>S / ↓ Brake</span>
            <span aria-hidden="true">·</span>
            <span>A / D Steer</span>
            <span aria-hidden="true">·</span>
            <span>Space Handbrake</span>
            <span aria-hidden="true">·</span>
            <span>C Camera</span>
          </div>
        )}

        {/* Bottom-Right: Speedometer + Touch Pedals */}
        <div className="flex items-end gap-3 ml-auto">
          {showTouchControls && (
            <div className="flex items-center gap-2.5 pointer-events-auto">
              <button
                {...bindHold('handbrake')}
                className="px-3.5 h-14 rounded-xl bg-[#0b0f17]/88 border border-orange-500/40 active:bg-orange-500 active:text-slate-950 text-orange-300 text-xs font-bold"
              >
                Drift
              </button>
              <button
                {...bindHold('brake')}
                className="w-16 h-16 rounded-2xl bg-[#0b0f17]/88 border border-red-500/40 active:bg-red-500 active:text-white text-red-300 text-xs font-bold"
              >
                Brake
              </button>
              <button
                {...bindHold('accelerate')}
                className="w-16 h-20 rounded-2xl bg-cyan-500/20 border border-cyan-400/60 active:bg-cyan-400 active:text-slate-950 text-cyan-200 text-xs font-bold"
              >
                Gas
              </button>
            </div>
          )}

          {/* Digital Speedometer */}
          <div className="bg-[#0b0f17]/88 border border-white/12 rounded-xl px-4 py-3 min-w-[148px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono-num text-3xl sm:text-4xl font-bold text-white leading-none">
                {telemetry.speedKmh}
              </span>
              <div className="text-right">
                <div className="text-[10px] text-slate-400">KM/H</div>
                <div className="font-mono-num text-xs font-bold text-orange-400">
                  G{telemetry.gear}
                </div>
              </div>
            </div>

            {/* Segmented RPM Bar */}
            <div className="grid grid-cols-10 gap-1 mt-2">
              {Array.from({ length: 10 }).map((_, idx) => {
                const active = (idx + 1) / 10 <= telemetry.rpmRatio;
                const colorClass =
                  idx >= 8
                    ? active
                      ? 'bg-red-500'
                      : 'bg-slate-800'
                    : idx >= 6
                      ? active
                        ? 'bg-orange-400'
                        : 'bg-slate-800'
                      : active
                        ? 'bg-cyan-400'
                        : 'bg-slate-800';
                return <div key={idx} className={`h-1.5 rounded-xs ${colorClass}`} />;
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
