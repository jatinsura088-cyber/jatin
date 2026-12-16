export type GameScreen = 'menu' | 'garage' | 'modes' | 'racing' | 'paused' | 'gameover' | 'scores' | 'settings';

export type GameModeId = 'endless' | 'timetrial' | 'traffic' | 'career';

export type EnvironmentId = 'night_city' | 'desert_sunset' | 'alpine_day';

export type CameraMode = 'chase' | 'hood' | 'far';

export type CarBodyStyle = 'sports' | 'supercar' | 'racing' | 'muscle' | 'luxury';

export interface CarSpec {
  id: string;
  name: string;
  category: string;
  bodyStyle: CarBodyStyle;
  price: number; // 0 = unlocked by default
  defaultColor: string;
  stripeColor?: string;
  baseStats: {
    topSpeed: number;     // km/h scale (e.g. 220 - 340)
    acceleration: number; // 1 - 100
    handling: number;     // 1 - 100
  };
  description: string;
}

export interface CarUpgrades {
  speed: number;        // 0..4
  acceleration: number; // 0..4
  handling: number;     // 0..4
}

export interface CareerLevel {
  id: number;
  title: string;
  subtitle: string;
  environment: EnvironmentId;
  targetDistance: number; // meters
  targetCoins: number;
  timeLimit: number;      // seconds (0 = no timer)
  trafficDensity: number; // 0.6..1.5
  rewardCoins: number;
}

export interface HighScoreEntry {
  mode: GameModeId;
  score: number;
  distance: number;
  coins: number;
  carName: string;
  date: string;
}

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  touchControls: 'auto' | 'always' | 'off';
  cameraMode: CameraMode;
  graphicsQuality: 'high' | 'balanced';
}

export interface PlayerProgress {
  coins: number;
  selectedCarId: string;
  unlockedCarIds: string[];
  carColors: Record<string, string>;
  carUpgrades: Record<string, CarUpgrades>;
  careerUnlockedLevel: number; // 1..5
  careerCompletedLevels: number[];
  bestScores: Record<GameModeId, number>;
  recentRuns: HighScoreEntry[];
  totalDistance: number;
  totalCoinsEarned: number;
  settings: GameSettings;
}

export interface RaceTelemetry {
  speedKmh: number;
  maxSpeedKmh: number;
  rpmRatio: number;
  gear: number;
  distance: number;
  score: number;
  coinsCollected: number;
  nearMisses: number;
  timeElapsed: number;
  timeRemaining: number | null;
  targetDistance: number | null;
  targetCoins: number | null;
  nitroCharge: number; // 0..100
  isBraking: boolean;
  isDrifting: boolean;
  nearMissFlash: number; // timestamp for subtle HUD notification
}

export interface RaceResult {
  mode: GameModeId;
  careerLevelId?: number;
  victory: boolean;
  reason: 'crashed' | 'completed' | 'timeout';
  score: number;
  distance: number;
  coinsCollected: number;
  bonusCoins: number;
  nearMisses: number;
  topSpeedReached: number;
  isNewRecord: boolean;
  previousBest: number;
  carName: string;
}

export const PAINT_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Crimson Red', hex: '#E11D48' },
  { name: 'Solar Yellow', hex: '#FACC15' },
  { name: 'Electric Cyan', hex: '#06B6D4' },
  { name: 'Cobalt Blue', hex: '#2563EB' },
  { name: 'Blaze Orange', hex: '#F97316' },
  { name: 'Obsidian Black', hex: '#1E293B' },
  { name: 'Pearl Silver', hex: '#E2E8F0' },
  { name: 'Emerald Green', hex: '#10B981' },
];

export const CARS_CATALOG: CarSpec[] = [
  {
    id: 'viper_gt',
    name: 'Viper GT',
    category: 'Sports Car',
    bodyStyle: 'sports',
    price: 0,
    defaultColor: '#E11D48',
    baseStats: { topSpeed: 245, acceleration: 68, handling: 74 },
    description: 'Balanced twin-turbo coupe built for crisp highway lane changes and agile cornering.',
  },
  {
    id: 'apex_huracan',
    name: 'Apex Huracán',
    category: 'Supercar',
    bodyStyle: 'supercar',
    price: 350,
    defaultColor: '#FACC15',
    baseStats: { topSpeed: 295, acceleration: 82, handling: 84 },
    description: 'Mid-engine wedge supercar with razor-sharp aerodynamics and explosive straight-line thrust.',
  },
  {
    id: 'formula_rs',
    name: 'Formula RS',
    category: 'Racing Car',
    bodyStyle: 'racing',
    price: 700,
    defaultColor: '#0284C7',
    stripeColor: '#F8FAFC',
    baseStats: { topSpeed: 335, acceleration: 90, handling: 95 },
    description: 'Track-bred endurance prototype featuring high-downforce wings and competition slicks.',
  },
  {
    id: 'phantom_v8',
    name: 'Phantom V8',
    category: 'Muscle Car',
    bodyStyle: 'muscle',
    price: 250,
    defaultColor: '#1E293B',
    stripeColor: '#F97316',
    baseStats: { topSpeed: 270, acceleration: 86, handling: 66 },
    description: 'Supercharged V8 icon with raw launch torque and unmistakable widebody presence.',
  },
  {
    id: 'aurelia_s',
    name: 'Aurelia S',
    category: 'Luxury Car',
    bodyStyle: 'luxury',
    price: 500,
    defaultColor: '#E2E8F0',
    baseStats: { topSpeed: 285, acceleration: 76, handling: 88 },
    description: 'Grand touring flagship pairing high-speed stability with effortless long-distance poise.',
  },
];

export const ENVIRONMENTS: {
  id: EnvironmentId;
  name: string;
  subtitle: string;
  accentHex: string;
}[] = [
  {
    id: 'night_city',
    name: 'Neon Metropolis',
    subtitle: 'Wet midnight expressway with illuminated city towers',
    accentHex: '#06B6D4',
  },
  {
    id: 'desert_sunset',
    name: 'Canyon Sunset',
    subtitle: 'Golden-hour desert highway framed by sandstone cliffs',
    accentHex: '#F97316',
  },
  {
    id: 'alpine_day',
    name: 'Alpine Circuit',
    subtitle: 'Crisp mountain pass bordered by pine groves and peaks',
    accentHex: '#10B981',
  },
];

export const CAREER_LEVELS: CareerLevel[] = [
  {
    id: 1,
    title: '01. City Warmup',
    subtitle: 'Reach 1,200m and collect 12 coins on the Neon Expressway',
    environment: 'night_city',
    targetDistance: 1200,
    targetCoins: 12,
    timeLimit: 55,
    trafficDensity: 0.75,
    rewardCoins: 120,
  },
  {
    id: 2,
    title: '02. Desert Sprint',
    subtitle: 'Cover 1,800m through Canyon Sunset within 60 seconds',
    environment: 'desert_sunset',
    targetDistance: 1800,
    targetCoins: 15,
    timeLimit: 60,
    trafficDensity: 0.9,
    rewardCoins: 180,
  },
  {
    id: 3,
    title: '03. Alpine Rush',
    subtitle: 'Weave 2,400m of mountain traffic and gather 20 coins',
    environment: 'alpine_day',
    targetDistance: 2400,
    targetCoins: 20,
    timeLimit: 70,
    trafficDensity: 1.05,
    rewardCoins: 260,
  },
  {
    id: 4,
    title: '04. Midnight Gridlock',
    subtitle: 'Survive heavy midnight traffic for 3,000m and 28 coins',
    environment: 'night_city',
    targetDistance: 3000,
    targetCoins: 28,
    timeLimit: 80,
    trafficDensity: 1.25,
    rewardCoins: 360,
  },
  {
    id: 5,
    title: '05. Apex Championship',
    subtitle: 'Ultimate 3,800m endurance gauntlet across Canyon Sunset',
    environment: 'desert_sunset',
    targetDistance: 3800,
    targetCoins: 35,
    timeLimit: 90,
    trafficDensity: 1.4,
    rewardCoins: 550,
  },
];

export const GAME_MODES: {
  id: GameModeId;
  name: string;
  tagline: string;
  rules: string;
}[] = [
  {
    id: 'endless',
    name: 'Endless Racing',
    tagline: 'Outrun escalating traffic as far as you can',
    rules: 'No time limit. Speed and traffic density ramp up with distance.',
  },
  {
    id: 'timetrial',
    name: 'Time Trial',
    tagline: 'Beat the 60-second clock to the 2,500m finish',
    rules: 'Cross 2,500m before time expires. Collisions cost precious momentum.',
  },
  {
    id: 'traffic',
    name: 'Traffic Challenge',
    tagline: 'Dense 4-lane traffic with high coin density',
    rules: 'Weave through heavy vehicles and roadblocks. Double near-miss coin bonuses.',
  },
  {
    id: 'career',
    name: 'Career Mode',
    tagline: 'Complete 5 staged racing contracts for rewards',
    rules: 'Meet distance and coin targets before the stage timer ends to unlock stages.',
  },
];

export function getEffectiveCarStats(car: CarSpec, upgrades?: CarUpgrades) {
  const u = upgrades ?? { speed: 0, acceleration: 0, handling: 0 };
  return {
    topSpeed: car.baseStats.topSpeed + u.speed * 14,
    acceleration: Math.min(100, car.baseStats.acceleration + u.acceleration * 5),
    handling: Math.min(100, car.baseStats.handling + u.handling * 5),
  };
}
