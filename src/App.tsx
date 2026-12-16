import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Flag, Settings as SettingsIcon, Wrench } from 'lucide-react';
import { GarageDock } from './components/GarageDock';
import { ModeSelectModal } from './components/ModeSelectModal';
import { RaceHud } from './components/RaceHud';
import {
  GameOverModal,
  HighScoresModal,
  PauseModal,
  SettingsModal,
} from './components/RaceOverlays';
import { TopBar } from './components/TopBar';
import { soundEngine } from './game/audio';
import { InputState, SpeedXEngine } from './game/SpeedXEngine';
import { getDefaultProgress, loadProgress, saveProgress } from './game/storage';
import {
  CameraMode,
  CARS_CATALOG,
  CarSpec,
  CarUpgrades,
  EnvironmentId,
  ENVIRONMENTS,
  GAME_MODES,
  GameModeId,
  GameScreen,
  GameSettings,
  getEffectiveCarStats,
  PlayerProgress,
  RaceResult,
  RaceTelemetry,
} from './game/types';

const INITIAL_TELEMETRY: RaceTelemetry = {
  speedKmh: 80,
  maxSpeedKmh: 245,
  rpmRatio: 0.3,
  gear: 2,
  distance: 0,
  score: 0,
  coinsCollected: 0,
  nearMisses: 0,
  timeElapsed: 0,
  timeRemaining: null,
  targetDistance: null,
  targetCoins: null,
  nitroCharge: 0,
  isBraking: false,
  isDrifting: false,
  nearMissFlash: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SpeedXEngine | null>(null);

  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [screen, setScreen] = useState<GameScreen>('menu');
  const [previewCarId, setPreviewCarId] = useState<string>(() => loadProgress().selectedCarId);
  const [selectedMode, setSelectedMode] = useState<GameModeId>('endless');
  const [selectedEnv, setSelectedEnv] = useState<EnvironmentId>('night_city');
  const [selectedCareerLevel, setSelectedCareerLevel] = useState<number>(() =>
    loadProgress().careerUnlockedLevel
  );

  const [telemetry, setTelemetry] = useState<RaceTelemetry>(INITIAL_TELEMETRY);
  const [raceResult, setRaceResult] = useState<RaceResult | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const [isTouchDevice, setIsTouchDevice] = useState(false);

  // Refs so callbacks inside Three.js engine always read latest state without re-creating canvas
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    const hasTouch =
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 768;
    setIsTouchDevice(hasTouch);
  }, []);

  // Sync audio preferences
  useEffect(() => {
    soundEngine.setPreferences(progress.settings.soundEnabled, progress.settings.musicEnabled);
  }, [progress.settings.soundEnabled, progress.settings.musicEnabled]);

  // Persist progress on changes
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const handleRaceFinish = useCallback((result: RaceResult) => {
    setRaceResult(result);
    setScreen('gameover');

    setProgress((prev) => {
      const earned = result.coinsCollected + result.bonusCoins;
      const prevBest = prev.bestScores[result.mode] || 0;
      const newBestScores = {
        ...prev.bestScores,
        [result.mode]: Math.max(prevBest, result.score),
      };

      let careerUnlockedLevel = prev.careerUnlockedLevel;
      let careerCompletedLevels = prev.careerCompletedLevels;
      if (result.mode === 'career' && result.victory && result.careerLevelId) {
        if (!careerCompletedLevels.includes(result.careerLevelId)) {
          careerCompletedLevels = [...careerCompletedLevels, result.careerLevelId];
        }
        if (result.careerLevelId >= careerUnlockedLevel && careerUnlockedLevel < 5) {
          careerUnlockedLevel = result.careerLevelId + 1;
        }
      }

      const newRun = {
        mode: result.mode,
        score: result.score,
        distance: result.distance,
        coins: earned,
        carName: result.carName,
        date: new Date().toISOString(),
      };

      return {
        ...prev,
        coins: prev.coins + earned,
        totalDistance: prev.totalDistance + result.distance,
        totalCoinsEarned: prev.totalCoinsEarned + earned,
        bestScores: newBestScores,
        careerUnlockedLevel,
        careerCompletedLevels,
        recentRuns: [newRun, ...prev.recentRuns].slice(0, 15),
      };
    });
  }, []);

  // Initialize Three.js WebGL Engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new SpeedXEngine(mount, {
      onTelemetry: (t) => setTelemetry(t),
      onRaceFinish: handleRaceFinish,
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
    });
    engineRef.current = engine;

    const initialCar =
      CARS_CATALOG.find((c) => c.id === progressRef.current.selectedCarId) || CARS_CATALOG[0];
    const initialColor =
      progressRef.current.carColors[initialCar.id] || initialCar.defaultColor;
    engine.enterShowroom(initialCar, initialColor);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleRaceFinish]);

  // Update 3D Showroom car when previewing or painting in menu/garage
  useEffect(() => {
    if (screen === 'racing' || screen === 'paused' || screen === 'gameover') return;
    const engine = engineRef.current;
    if (!engine) return;
    const targetCarId = screen === 'garage' ? previewCarId : progress.selectedCarId;
    const car = CARS_CATALOG.find((c) => c.id === targetCarId) || CARS_CATALOG[0];
    const color = progress.carColors[car.id] || car.defaultColor;
    engine.setShowroomCar(car, color);
  }, [screen, previewCarId, progress.selectedCarId, progress.carColors]);

  const launchRace = useCallback(
    (overrideMode?: GameModeId) => {
      const engine = engineRef.current;
      if (!engine) return;
      soundEngine.unlock();
      soundEngine.playClick();

      const modeToUse = overrideMode || selectedMode;
      const p = progressRef.current;
      const car = CARS_CATALOG.find((c) => c.id === p.selectedCarId) || CARS_CATALOG[0];
      const color = p.carColors[car.id] || car.defaultColor;
      const upgrades = p.carUpgrades[car.id] || { speed: 0, acceleration: 0, handling: 0 };

      setRaceResult(null);
      setTelemetry(INITIAL_TELEMETRY);
      setScreen('racing');

      engine.startRace({
        car,
        colorHex: color,
        upgrades,
        mode: modeToUse,
        environment: selectedEnv,
        careerLevelId: selectedCareerLevel,
        cameraMode: p.settings.cameraMode,
        previousBest: p.bestScores[modeToUse] || 0,
      });
    },
    [selectedMode, selectedEnv, selectedCareerLevel]
  );

  const returnToShowroom = useCallback((targetScreen: GameScreen = 'menu') => {
    const engine = engineRef.current;
    const p = progressRef.current;
    const car = CARS_CATALOG.find((c) => c.id === p.selectedCarId) || CARS_CATALOG[0];
    const color = p.carColors[car.id] || car.defaultColor;
    setPreviewCarId(car.id);
    setScreen(targetScreen);
    engine?.enterShowroom(car, color);
  }, []);

  const togglePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (screenRef.current === 'racing') {
      engine.setPaused(true);
      setScreen('paused');
    } else if (screenRef.current === 'paused') {
      engine.setPaused(false);
      setScreen('racing');
    }
  }, []);

  const cycleCamera = useCallback(() => {
    const order: CameraMode[] = ['chase', 'hood', 'far'];
    const current = progressRef.current.settings.cameraMode;
    const next = order[(order.indexOf(current) + 1) % order.length];
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, cameraMode: next },
    }));
    engineRef.current?.setCameraMode(next);
  }, []);

  // Keyboard Controls
  useEffect(() => {
    const mapKey = (code: string, pressed: boolean) => {
      const engine = engineRef.current;
      if (!engine) return;

      switch (code) {
        case 'KeyA':
        case 'ArrowLeft':
          engine.input.left = pressed;
          break;
        case 'KeyD':
        case 'ArrowRight':
          engine.input.right = pressed;
          break;
        case 'KeyW':
        case 'ArrowUp':
          engine.input.accelerate = pressed;
          break;
        case 'KeyS':
        case 'ArrowDown':
          engine.input.brake = pressed;
          break;
        case 'Space':
          engine.input.handbrake = pressed;
          break;
        default:
          break;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) &&
        screenRef.current === 'racing'
      ) {
        e.preventDefault();
      }
      if (!e.repeat) {
        if ((e.code === 'KeyP' || e.code === 'Escape') && (screenRef.current === 'racing' || screenRef.current === 'paused')) {
          togglePause();
          return;
        }
        if (e.code === 'KeyC' && screenRef.current === 'racing') {
          cycleCamera();
          return;
        }
      }
      mapKey(e.code, true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      mapKey(e.code, false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [togglePause, cycleCamera]);

  const handleTouchInput = useCallback((key: keyof InputState, pressed: boolean) => {
    if (engineRef.current) {
      engineRef.current.input[key] = pressed;
    }
  }, []);

  const handleNavigate = (target: GameScreen) => {
    soundEngine.playClick();
    if (target === 'garage') {
      setPreviewCarId(progress.selectedCarId);
    }
    setScreen(target);
  };

  const handleToggleSound = () => {
    soundEngine.unlock();
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, soundEnabled: !prev.settings.soundEnabled },
    }));
  };

  const handleSelectCar = (carId: string) => {
    soundEngine.playClick();
    setProgress((prev) => ({ ...prev, selectedCarId: carId }));
  };

  const handleUnlockCar = (car: CarSpec) => {
    soundEngine.playVictory();
    setProgress((prev) => {
      if (prev.coins < car.price || prev.unlockedCarIds.includes(car.id)) return prev;
      return {
        ...prev,
        coins: prev.coins - car.price,
        unlockedCarIds: [...prev.unlockedCarIds, car.id],
        selectedCarId: car.id,
      };
    });
  };

  const handleChangeColor = (carId: string, hex: string) => {
    soundEngine.playClick();
    setProgress((prev) => ({
      ...prev,
      carColors: { ...prev.carColors, [carId]: hex },
    }));
  };

  const handleUpgradeStat = (carId: string, stat: keyof CarUpgrades, cost: number) => {
    soundEngine.playCoin();
    setProgress((prev) => {
      if (prev.coins < cost) return prev;
      const cur = prev.carUpgrades[carId] || { speed: 0, acceleration: 0, handling: 0 };
      if (cur[stat] >= 4) return prev;
      return {
        ...prev,
        coins: prev.coins - cost,
        carUpgrades: {
          ...prev.carUpgrades,
          [carId]: { ...cur, [stat]: cur[stat] + 1 },
        },
      };
    });
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    soundEngine.playClick();
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
    if (patch.cameraMode) {
      engineRef.current?.setCameraMode(patch.cameraMode);
    }
  };

  const handleResetProgress = () => {
    soundEngine.playClick();
    const fresh = getDefaultProgress();
    setProgress(fresh);
    setPreviewCarId(fresh.selectedCarId);
    setSelectedCareerLevel(fresh.careerUnlockedLevel);
  };

  const activeCar = useMemo(
    () => CARS_CATALOG.find((c) => c.id === progress.selectedCarId) || CARS_CATALOG[0],
    [progress.selectedCarId]
  );
  const activeStats = useMemo(
    () => getEffectiveCarStats(activeCar, progress.carUpgrades[activeCar.id]),
    [activeCar, progress.carUpgrades]
  );

  const showTouchControls =
    progress.settings.touchControls === 'always' ||
    (progress.settings.touchControls === 'auto' && isTouchDevice);

  const inShowroomShell =
    screen === 'menu' ||
    screen === 'garage' ||
    screen === 'modes' ||
    screen === 'scores' ||
    screen === 'settings';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#070a0f]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 w-full h-full" />

      {/* Graceful WebGL Context Loss Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070a0f] p-6">
          <div className="max-w-sm text-center space-y-3 bg-[#0d131f] border border-white/15 rounded-2xl p-6">
            <h2 className="font-display text-xl font-bold text-white">3D Renderer Interrupted</h2>
            <p className="text-sm text-slate-400">
              WebGL graphics context was paused by your browser. Reload to restore the track.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2 rounded-lg bg-cyan-400 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {/* Top Navigation Bar (Showroom / Menu Screens) */}
      {inShowroomShell && (
        <div className="fixed top-0 left-0 right-0 z-20 pointer-events-auto">
          <TopBar
            activeScreen={screen}
            coins={progress.coins}
            soundEnabled={progress.settings.soundEnabled}
            onNavigate={handleNavigate}
            onToggleSound={handleToggleSound}
            onQuickPlay={() => launchRace()}
          />
        </div>
      )}

      {/* Main Menu Hero Overlay (Leaves Center 3D Car Unobstructed) */}
      {screen === 'menu' && (
        <div className="fixed inset-x-0 bottom-0 z-10 pointer-events-none p-5 sm:p-10 flex flex-col md:flex-row md:items-end justify-between gap-6 bg-gradient-to-t from-[#070a0f] via-[#070a0f]/70 to-transparent">
          <div className="max-w-xl pointer-events-auto">
            <div className="flex items-center gap-2 text-xs text-slate-300 mb-2">
              <span className="text-cyan-400 font-medium">{activeCar.name}</span>
              <span aria-hidden="true">·</span>
              <span>{activeCar.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{activeStats.topSpeed} km/h</span>
              <span aria-hidden="true">·</span>
              <span>{GAME_MODES.find((m) => m.id === selectedMode)?.name}</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
              Own Every Lane on the Open Highway
            </h1>

            <p className="text-sm sm:text-base text-slate-300 mt-2.5 max-w-lg leading-relaxed">
              Weave past highway traffic, collect coins for performance upgrades, and unlock five custom sports machines.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                onClick={() => launchRace()}
                className="px-6 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                Play Now
              </button>
              <button
                onClick={() => handleNavigate('modes')}
                className="px-4 py-3 rounded-xl bg-[#0b0f17]/90 hover:bg-white/15 border border-white/15 text-white font-medium text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Flag className="w-4 h-4 text-orange-400" />
                <span>Modes & Tracks</span>
              </button>
              <button
                onClick={() => handleNavigate('garage')}
                className="px-4 py-3 rounded-xl bg-[#0b0f17]/90 hover:bg-white/15 border border-white/15 text-white font-medium text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Wrench className="w-4 h-4 text-cyan-400" />
                <span>Garage</span>
              </button>
            </div>

            {/* Mobile quick access to High Scores & Settings */}
            <div className="mt-4 flex md:hidden items-center gap-4 text-xs text-slate-300">
              <button
                onClick={() => handleNavigate('scores')}
                className="flex items-center gap-1.5 hover:text-white cursor-pointer"
              >
                <Award className="w-3.5 h-3.5 text-amber-400" />
                <span>High Scores</span>
              </button>
              <button
                onClick={() => handleNavigate('settings')}
                className="flex items-center gap-1.5 hover:text-white cursor-pointer"
              >
                <SettingsIcon className="w-3.5 h-3.5 text-slate-400" />
                <span>Settings</span>
              </button>
              <span className="font-mono-num text-amber-400 ml-auto">{progress.coins} Coins</span>
            </div>
          </div>

          {/* Subtle drag hint & active track info on desktop right */}
          <div className="hidden md:flex flex-col items-end text-right text-xs text-slate-400 space-y-1">
            <span className="text-slate-300 font-medium">
              Track: {ENVIRONMENTS.find((e) => e.id === selectedEnv)?.name}
            </span>
            <span>Drag showroom floor to rotate vehicle</span>
          </div>
        </div>
      )}

      {/* Garage Unified Bottom Dock */}
      {screen === 'garage' && (
        <GarageDock
          coins={progress.coins}
          selectedCarId={progress.selectedCarId}
          unlockedCarIds={progress.unlockedCarIds}
          carColors={progress.carColors}
          carUpgrades={progress.carUpgrades}
          previewCarId={previewCarId}
          onPreviewCar={(id) => {
            soundEngine.playClick();
            setPreviewCarId(id);
          }}
          onSelectCar={handleSelectCar}
          onUnlockCar={handleUnlockCar}
          onChangeColor={handleChangeColor}
          onUpgradeStat={handleUpgradeStat}
          onStartRace={() => launchRace()}
        />
      )}

      {/* Mode & Track Selector */}
      {screen === 'modes' && (
        <ModeSelectModal
          selectedMode={selectedMode}
          selectedEnv={selectedEnv}
          selectedCareerLevel={selectedCareerLevel}
          careerUnlockedLevel={progress.careerUnlockedLevel}
          careerCompletedLevels={progress.careerCompletedLevels}
          onSelectMode={(m) => {
            soundEngine.playClick();
            setSelectedMode(m);
          }}
          onSelectEnv={(e) => {
            soundEngine.playClick();
            setSelectedEnv(e);
          }}
          onSelectCareerLevel={(id) => {
            soundEngine.playClick();
            setSelectedCareerLevel(id);
          }}
          onStartRace={() => launchRace()}
          onClose={() => handleNavigate('menu')}
        />
      )}

      {/* High Scores Modal */}
      {screen === 'scores' && (
        <HighScoresModal progress={progress} onClose={() => handleNavigate('menu')} />
      )}

      {/* Settings Modal */}
      {screen === 'settings' && (
        <SettingsModal
          settings={progress.settings}
          onUpdate={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => handleNavigate('menu')}
        />
      )}

      {/* In-Race HUD */}
      {(screen === 'racing' || screen === 'paused') && (
        <RaceHud
          telemetry={telemetry}
          cameraMode={progress.settings.cameraMode}
          soundEnabled={progress.settings.soundEnabled}
          showTouchControls={showTouchControls}
          onPause={togglePause}
          onToggleSound={handleToggleSound}
          onCycleCamera={cycleCamera}
          onTouchInput={handleTouchInput}
        />
      )}

      {/* Pause Modal */}
      {screen === 'paused' && (
        <PauseModal
          onResume={togglePause}
          onRestart={() => launchRace()}
          onMainMenu={() => returnToShowroom('menu')}
        />
      )}

      {/* Game Over / Race Finish Modal */}
      {screen === 'gameover' && raceResult && (
        <GameOverModal
          result={raceResult}
          onRestart={() => launchRace()}
          onGarage={() => returnToShowroom('garage')}
          onMainMenu={() => returnToShowroom('menu')}
        />
      )}
    </div>
  );
}
