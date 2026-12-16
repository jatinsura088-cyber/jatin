import { CARS_CATALOG, PlayerProgress } from './types';

const STORAGE_KEY = 'speedx_racing_progress_v1';

export function getDefaultProgress(): PlayerProgress {
  const carColors: Record<string, string> = {};
  const carUpgrades: Record<string, { speed: number; acceleration: number; handling: number }> = {};
  for (const car of CARS_CATALOG) {
    carColors[car.id] = car.defaultColor;
    carUpgrades[car.id] = { speed: 0, acceleration: 0, handling: 0 };
  }

  return {
    coins: 200, // Starter welcome purse so player can experiment with paint or save up quickly
    selectedCarId: 'viper_gt',
    unlockedCarIds: ['viper_gt'],
    carColors,
    carUpgrades,
    careerUnlockedLevel: 1,
    careerCompletedLevels: [],
    bestScores: {
      endless: 0,
      timetrial: 0,
      traffic: 0,
      career: 0,
    },
    recentRuns: [],
    totalDistance: 0,
    totalCoinsEarned: 0,
    settings: {
      soundEnabled: true,
      musicEnabled: true,
      touchControls: 'auto',
      cameraMode: 'chase',
      graphicsQuality: 'high',
    },
  };
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const defaults = getDefaultProgress();
    return {
      ...defaults,
      ...parsed,
      carColors: { ...defaults.carColors, ...(parsed.carColors || {}) },
      carUpgrades: { ...defaults.carUpgrades, ...(parsed.carUpgrades || {}) },
      bestScores: { ...defaults.bestScores, ...(parsed.bestScores || {}) },
      settings: { ...defaults.settings, ...(parsed.settings || {}) },
      unlockedCarIds:
        Array.isArray(parsed.unlockedCarIds) && parsed.unlockedCarIds.length > 0
          ? parsed.unlockedCarIds
          : defaults.unlockedCarIds,
      careerCompletedLevels: Array.isArray(parsed.careerCompletedLevels)
        ? parsed.careerCompletedLevels
        : [],
      recentRuns: Array.isArray(parsed.recentRuns) ? parsed.recentRuns.slice(0, 15) : [],
    };
  } catch {
    return getDefaultProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
