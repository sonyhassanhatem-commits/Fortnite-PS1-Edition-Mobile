export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'exotic' | 'mythic';

export type WeaponId =
  | 'pickaxe'
  | 'assault_rifle'
  | 'burst_ar'
  | 'pump_shotgun'
  | 'tactical_shotgun'
  | 'heavy_shotgun'
  | 'smg'
  | 'suppressed_smg'
  | 'minigun'
  | 'hunting_rifle'
  | 'bolt_sniper'
  | 'rocket_launcher'
  | 'grenade_launcher'
  | 'pistol'
  | 'revolver'
  | 'boogie_bomb'
  | 'flint_knock'
  | 'heavy_sniper'
  | 'drum_gun'
  | 'double_barrel'
  | 'thermal_ar'
  | 'grappler'
  | 'shockwave_grenade'
  // Boss-Only Mythics
  | 'shockwave_hammer'
  | 'midas_drum_gun'
  | 'sky_scar'
  | 'ocean_burst_ar'
  | 'kit_charge_shotgun'
  | 'infinity_blade'
  // Ultra-Rare Exotics
  | 'boom_sniper'
  | 'the_dub'
  | 'shadow_tracker'
  | 'hop_rock_dualies'
  | 'chug_cannon'
  | 'icy_grappler';

export type ConsumableId = 'small_shield' | 'big_shield' | 'medkit' | 'bandages' | 'chug_jug' | 'slurp_juice' | 'flopper';

export type MaterialType = 'wood' | 'stone' | 'metal';

export type BuildPieceType = 'wall' | 'floor' | 'ramp' | 'roof';

export type BuildEditState = 'solid' | 'door' | 'window' | 'arch' | 'half' | 'quarter' | 'flipped';

export type PickaxeStyleId = 'default' | 'volt_breaker' | 'candy_axe' | 'reaper_scythe' | 'midas_edge' | 'rift_cleaver';
export type GliderStyleId =
  | 'default'
  | 'victory_umbrella'
  | 'stealth_wing'
  | 'brite_rider'
  | 'mako_gold'
  | 'rift_cruiser'
  | 'mello_rider'
  | 'petercopter'
  | 'pelican_wing'
  | 'chaos_wing'
  | 'rpd_chopper'
  | 'raider_canopy';

export type GliderModelShape =
  | 'classic'
  | 'umbrella'
  | 'stealth_jet'
  | 'brite_arc'
  | 'shark_mako'
  | 'rift_portal'
  | 'mello_deck'
  | 'petercopter'
  | 'pelican'
  | 'chaos_wings'
  | 'rpd_chopper'
  | 'tomb_canopy';

export interface PickaxeStyleDef {
  id: PickaxeStyleId;
  name: string;
  rarity: Rarity;
  shaftColor: string;
  headColor: string;
  accentColor: string;
}

export interface GliderStyleDef {
  id: GliderStyleId;
  name: string;
  rarity: Rarity;
  wingColor: string;
  trimColor: string;
  frameColor: string;
  isUmbrella?: boolean;
  modelShape?: GliderModelShape;
  subtitle?: string;
}

export const PICKAXE_STYLES: PickaxeStyleDef[] = [
  { id: 'default', name: 'Default Pick', rarity: 'common', shaftColor: '#7c4a26', headColor: '#8d96a6', accentColor: '#262930' },
  { id: 'volt_breaker', name: 'Volt Breaker', rarity: 'epic', shaftColor: '#334155', headColor: '#facc15', accentColor: '#38e4ff' },
  { id: 'candy_axe', name: 'Candy Axe', rarity: 'epic', shaftColor: '#f8fafc', headColor: '#ef4444', accentColor: '#4ade80' },
  { id: 'reaper_scythe', name: 'Reaper Scythe', rarity: 'rare', shaftColor: '#1e1b4b', headColor: '#334155', accentColor: '#e2e8f0' },
  { id: 'midas_edge', name: 'Midas Edge', rarity: 'legendary', shaftColor: '#1c1917', headColor: '#facc15', accentColor: '#fde047' },
  { id: 'rift_cleaver', name: 'Rift Cleaver', rarity: 'legendary', shaftColor: '#312e81', headColor: '#c084fc', accentColor: '#22d3ee' },
];

export const GLIDER_STYLES: GliderStyleDef[] = [
  { id: 'default', name: 'Classic Glider', rarity: 'common', wingColor: '#3a6eb5', trimColor: '#eab308', frameColor: '#2d333b', modelShape: 'classic', subtitle: 'Standard Frame' },
  { id: 'victory_umbrella', name: 'Victory Umbrella', rarity: 'epic', wingColor: '#cbd5e1', trimColor: '#38bdf8', frameColor: '#475569', isUmbrella: true, modelShape: 'umbrella', subtitle: 'Crown Parasol' },
  { id: 'stealth_wing', name: 'Stealth Jet', rarity: 'rare', wingColor: '#18181b', trimColor: '#ef4444', frameColor: '#3f3f46', modelShape: 'stealth_jet', subtitle: 'Twin-Tail Delta' },
  { id: 'brite_rider', name: 'Brite Unicorn', rarity: 'epic', wingColor: '#ec4899', trimColor: '#38e4ff', frameColor: '#facc15', modelShape: 'brite_arc', subtitle: 'Rainbow Canopy' },
  { id: 'mako_gold', name: 'Mako Shark', rarity: 'legendary', wingColor: '#f59e0b', trimColor: '#fef08a', frameColor: '#0f172a', modelShape: 'shark_mako', subtitle: 'Dorsal Fin Craft' },
  { id: 'rift_cruiser', name: 'Rift Cruiser', rarity: 'legendary', wingColor: '#7c3aed', trimColor: '#22d3ee', frameColor: '#1e1b4b', modelShape: 'rift_portal', subtitle: 'Orbital Portal' },
  { id: 'mello_rider', name: 'Mello Rider', rarity: 'epic', wingColor: '#f8fafc', trimColor: '#22d3ee', frameColor: '#0f172a', modelShape: 'mello_deck', subtitle: 'Icon DJ Turntable' },
  { id: 'petercopter', name: 'Petercopter', rarity: 'legendary', wingColor: '#f8fafc', trimColor: '#15803d', frameColor: '#dc2626', modelShape: 'petercopter', subtitle: 'Spinning Rotor Heli' },
  { id: 'pelican_wing', name: 'UNSC Pelican', rarity: 'legendary', wingColor: '#4d5e3c', trimColor: '#f59e0b', frameColor: '#1f2428', modelShape: 'pelican', subtitle: 'VTOL Dropship' },
  { id: 'chaos_wing', name: 'Spartan Aegis', rarity: 'legendary', wingColor: '#b91c1c', trimColor: '#f59e0b', frameColor: '#292524', modelShape: 'chaos_wings', subtitle: 'Armored War-Wings' },
  { id: 'rpd_chopper', name: 'R.P.D. Evac', rarity: 'epic', wingColor: '#1e293b', trimColor: '#38bdf8', frameColor: '#0f172a', modelShape: 'rpd_chopper', subtitle: 'S.T.A.R.S. Chopper' },
  { id: 'raider_canopy', name: 'Expedition Rig', rarity: 'rare', wingColor: '#0f766e', trimColor: '#d97706', frameColor: '#3f2818', modelShape: 'tomb_canopy', subtitle: 'Arched Paraglider' },
];

export type SkinId =
  | 'ramirez'
  | 'brawler'
  | 'jonesy'
  | 'bunny'
  | 'cuddle'
  | 'raven'
  | 'reaper'
  | 'skull'
  | 'black_knight'
  | 'tomatohead'
  | 'brite_bomber'
  | 'drift'
  | 'omega'
  | 'fishstick'
  | 'peely'
  | 'assault_trooper'
  | 'beef_boss'
  | 'marshmello'
  | 'tomb_raider'
  | 'kratos'
  | 'master_chief'
  | 'peter_griffin'
  | 'quagmire'
  | 'leon_kennedy'
  | 'claire_redfield'
  | 'jill_valentine'
  | 'the_brat'
  | 'chun_li'
  | 'blue_team_leader'
  | 'renegade_raider'
  | 'midas'
  | 'meowscles';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type GameMode =
  | 'island'
  | 'arena_1v1'
  | 'zone_wars'
  | 'team_rumble'
  | 'sandbox'
  | 'gun_game';

export type BotDifficulty = 'casual' | 'sweat' | 'pro';

export interface DamageDirectionUI {
  id: number;
  angleRad: number; // 0 = ahead/top, +PI/2 = right, -PI/2 = left, PI = behind/bottom
  timer: number;
  maxTimer: number;
}

export type AmmoType = 'light' | 'medium' | 'shells' | 'heavy' | 'rockets' | 'none';

export type GameScreen = 'title' | 'waiting' | 'bus' | 'dropping' | 'playing' | 'paused' | 'gameover';

export type EmoteId =
  | 'default_dance'
  | 'floss'
  | 'wave'
  | 'orange_justice'
  | 'dab'
  | 'robot'
  | 'take_the_l'
  | 'hype'
  | 'best_mates'
  | 'salute'
  | 'griddy'
  | 'billy_bounce'
  | 'laugh_it_up'
  | 'boogie_down'
  | 'scenario'
  | 'electro_shuffle'
  | 'fresh'
  | 't_pose';

export interface EmoteDef {
  id: EmoteId;
  name: string;
  shortName: string;
  accentColor: string;
  bpm: number;
}

export const EMOTES: EmoteDef[] = [
  { id: 'default_dance', name: 'Default Dance', shortName: 'Dance', accentColor: '#facc15', bpm: 122 },
  { id: 'griddy', name: 'The Griddy', shortName: 'Griddy', accentColor: '#38e4ff', bpm: 132 },
  { id: 'billy_bounce', name: 'Billy Bounce', shortName: 'Billy', accentColor: '#4ade80', bpm: 124 },
  { id: 'laugh_it_up', name: 'Laugh It Up', shortName: 'Laugh', accentColor: '#fb923c', bpm: 138 },
  { id: 'boogie_down', name: 'Boogie Down', shortName: 'Boogie', accentColor: '#e879f9', bpm: 118 },
  { id: 'scenario', name: 'Scenario', shortName: 'Scenario', accentColor: '#f43f5e', bpm: 134 },
  { id: 'electro_shuffle', name: 'Electro Shuffle', shortName: 'Electro', accentColor: '#38bdf8', bpm: 128 },
  { id: 'fresh', name: 'Fresh', shortName: 'Fresh', accentColor: '#a3e635', bpm: 114 },
  { id: 't_pose', name: 'T-Pose', shortName: 'T-Pose', accentColor: '#e2e8f0', bpm: 90 },
  { id: 'floss', name: 'Floss', shortName: 'Floss', accentColor: '#38bdf8', bpm: 128 },
  { id: 'wave', name: 'Wave', shortName: 'Wave', accentColor: '#34d399', bpm: 100 },
  { id: 'orange_justice', name: 'Orange Justice', shortName: 'Justice', accentColor: '#f97316', bpm: 132 },
  { id: 'dab', name: 'Infinite Dab', shortName: 'Dab', accentColor: '#a855f7', bpm: 112 },
  { id: 'robot', name: 'The Robot', shortName: 'Robot', accentColor: '#f472b6', bpm: 118 },
  { id: 'take_the_l', name: 'Take the L', shortName: 'Take L', accentColor: '#ef4444', bpm: 136 },
  { id: 'hype', name: 'Hype', shortName: 'Hype', accentColor: '#22d3ee', bpm: 140 },
  { id: 'best_mates', name: 'Best Mates', shortName: 'Mates', accentColor: '#fde047', bpm: 126 },
  { id: 'salute', name: 'Salute', shortName: 'Salute', accentColor: '#60a5fa', bpm: 96 },
];

export type LobbyPoseId = 'heroic' | 'relaxed' | 'tactical' | 'flex' | 'arms_crossed' | 'wave_ready';

export interface LobbyPoseDef {
  id: LobbyPoseId;
  name: string;
  subtitle: string;
  accentColor: string;
}

export const LOBBY_POSES: LobbyPoseDef[] = [
  { id: 'heroic', name: 'Heroic', subtitle: 'Confident hands-on-hips stance', accentColor: '#ffe824' },
  { id: 'relaxed', name: 'Relaxed', subtitle: 'Laid-back lobby weight shift', accentColor: '#38e4ff' },
  { id: 'tactical', name: 'Tactical', subtitle: 'Crouched low-ready guard', accentColor: '#4ade80' },
  { id: 'flex', name: 'Champion Flex', subtitle: 'Show off the double bicep', accentColor: '#fb923c' },
  { id: 'arms_crossed', name: 'Arms Crossed', subtitle: 'Cool villain stare-down', accentColor: '#c084fc' },
  { id: 'wave_ready', name: 'Friendly Wave', subtitle: 'Welcoming squad greeting', accentColor: '#f472b6' },
];

export const LAUNCH_PAD_VELOCITY = 54;
export const LAUNCH_PAD_TRIGGER_RADIUS = 2.2;
export const BUS_ALTITUDE = 285;
export const GLIDER_MIN_SKYDIVE_TIME = 15;
export const GLIDER_UNLOCK_ALTITUDE = 72;
export const GLIDER_AUTO_DEPLOY_ALTITUDE = 42;

export const SHOCKWAVE_FUSE_DELAY = 0.5;

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'fall'
  | 'skydive'
  | 'land'
  | 'crouch'
  | 'aim'
  | 'shoot'
  | 'reload'
  | 'harvest'
  | 'build'
  | 'damage'
  | 'victory'
  | 'defeat'
  | 'emote'
  | 'boogie'
  | 'hammer_slam'
  | 'hammer_bounce'
  | 'blade_slash'
  | 'shockwave_throw'
  | 'slide'
  | 'mantle';

export type WeaponAnimStyle =
  | 'unarmed'
  | 'pickaxe'
  | 'hammer'
  | 'blade'
  | 'rifle'
  | 'shotgun'
  | 'smg'
  | 'sniper'
  | 'pistol'
  | 'launcher'
  | 'grenade'
  | 'grappler'
  | 'consumable';

export type AIState =
  | 'WAITING'
  | 'DROPPING'
  | 'LANDING'
  | 'LOOTING'
  | 'EXPLORING'
  | 'DETECTING_PLAYER'
  | 'ENGAGING'
  | 'TAKING_COVER'
  | 'RELOADING'
  | 'RETREATING'
  | 'MOVING_TO_SAFE_ZONE'
  | 'ELIMINATED';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  category: 'melee' | 'rifle' | 'shotgun' | 'smg' | 'sniper' | 'launcher' | 'pistol';
  ammoType: AmmoType;
  damage: number;
  headshotMult: number;
  fireRate: number; // shots per second
  reloadTime: number; // seconds
  magSize: number;
  pellets: number;
  spread: number; // radians
  adsSpreadMult: number;
  range: number;
  auto: boolean;
  burstCount?: number;
  scoped?: boolean;
  projectileSpeed?: number; // if set, fires physical projectile (e.g. rocket)
  splashRadius?: number;
  structureDamage: number;
  infiniteUses?: boolean;
  isBossOnly?: boolean;
  isExotic?: boolean;
  healOnHit?: number;
  revealOnHit?: boolean;
  selfKnockback?: boolean;
  hopBoost?: boolean;
}

export interface ConsumableDef {
  id: ConsumableId;
  name: string;
  shortName: string;
  useTime: number;
  maxStack: number;
  healAmount: number;
  healCap: number;
  shieldAmount: number;
  shieldCap: number;
}

export interface InventoryItem {
  uid: string;
  kind: 'weapon' | 'consumable';
  id: WeaponId | ConsumableId;
  rarity: Rarity;
  ammoInMag: number;
  count: number;
}

export interface AmmoCounts {
  light: number;
  medium: number;
  shells: number;
  heavy: number;
  rockets: number;
}

export interface MaterialCounts {
  wood: number;
  stone: number;
  metal: number;
}

export type KeybindAction =
  | 'jump'
  | 'sprint'
  | 'crouch'
  | 'interact'
  | 'reload'
  | 'pickaxe'
  | 'build'
  | 'wall'
  | 'floor'
  | 'ramp'
  | 'roof'
  | 'edit'
  | 'emote'
  | 'drop';

export type KeybindMap = Record<KeybindAction, string>;

export const DEFAULT_KEYBINDS: KeybindMap = {
  jump: 'Space',
  sprint: 'ShiftLeft',
  crouch: 'ControlLeft',
  interact: 'KeyE',
  reload: 'KeyR',
  pickaxe: 'KeyF',
  build: 'KeyQ',
  wall: 'KeyZ',
  floor: 'KeyX',
  ramp: 'KeyC',
  roof: 'KeyV',
  edit: 'KeyG',
  emote: 'KeyB',
  drop: 'KeyH',
};

export type TouchControlsMode = 'auto' | 'on' | 'off';

export interface TouchInputState {
  moveRight: number; // -1 left .. +1 right
  moveForward: number; // -1 backward .. +1 forward
  sprintHeld: boolean;
  fireHeld: boolean;
  aimHeld: boolean;
  jumpHeld: boolean;
  crouchHeld: boolean;
  interactHeld: boolean;
  boostHeld: boolean;
}

export interface GameSettings {
  quality: GraphicsQuality;
  sensitivity: number;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ps1Jitter: boolean;
  scanlines: boolean;
  aimAssist?: boolean;
  aspect43: boolean;
  selectedSkin: SkinId;
  selectedPickaxe?: PickaxeStyleId;
  selectedGlider?: GliderStyleId;
  selectedLobbyPose?: LobbyPoseId;
  twoPlayerMode?: boolean;
  splitPlayerCount?: 1 | 2 | 3 | 4;
  p2Skin?: SkinId;
  p3Skin?: SkinId;
  p4Skin?: SkinId;
  p1Controller?: boolean;
  touchControls?: TouchControlsMode;
  mobileAutoShoot?: boolean;
  gameMode?: GameMode;
  selectedMap?: IslandMapId;
  botDifficulty?: BotDifficulty;
  keybinds?: KeybindMap;
}

export type IslandMapId = 'classic' | 'canyon' | 'frostbite';

export interface IslandMapDef {
  id: IslandMapId;
  name: string;
  shortName: string;
  description: string;
}

export const ISLAND_MAPS: IslandMapDef[] = [
  {
    id: 'classic',
    name: 'Classic Island',
    shortName: 'Classic',
    description: '10-POI Dusty Depot island · Lush green hills',
  },
  {
    id: 'canyon',
    name: 'Canyon Island',
    shortName: 'Canyon',
    description: '7-POI desert canyon · Oasis, spire & salt flats',
  },
  {
    id: 'frostbite',
    name: 'Frostbite Isle',
    shortName: 'Frostbite',
    description: 'Snowy alpine island · Frosty Peaks, Glacier Fort, Timber Pines & Frozen Harbor',
  },
];

export interface POIInfo {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  color: string;
  description: string;
}

export interface StormPhase {
  phase: number;
  waitTime: number;
  shrinkTime: number;
  targetRadius: number;
  damagePerSec: number;
}

export interface StormState {
  phaseIndex: number;
  isShrinking: boolean;
  timer: number;
  currentX: number;
  currentZ: number;
  currentRadius: number;
  startX: number;
  startZ: number;
  startRadius: number;
  targetX: number;
  targetZ: number;
  targetRadius: number;
  damagePerSec: number;
}

export interface DamageNumberUI {
  id: number;
  x: number; // screen normalized 0..100
  y: number;
  amount: number;
  isShield: boolean;
  isHeadshot: boolean;
  shieldBreak?: boolean;
  age: number;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  isPlayerInvolved: boolean;
  timestamp: number;
}

export interface MinimapBotDot {
  x: number;
  z: number;
}

export interface HUDState {
  screen: GameScreen;
  gameMode?: GameMode;
  mapId?: IslandMapId;
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  playersAlive: number;
  totalPlayers: number;
  eliminations: number;
  matchTime: number;
  yawDeg: number;
  playerX: number;
  playerZ: number;
  slots: (InventoryItem | null)[]; // index 0 is pickaxe, 1..5 are inventory slots
  activeSlot: number;
  ammo: AmmoCounts;
  materials: MaterialCounts;
  buildMode: boolean;
  selectedBuildPiece: BuildPieceType;
  selectedMaterial: MaterialType;
  canPlaceBuild: boolean;
  isReloading: boolean;
  reloadProgress: number;
  isUsingConsumable: boolean;
  consumableProgress: number;
  consumableName: string;
  isAiming: boolean;
  isScoped: boolean;
  inStorm: boolean;
  stormPhase: number;
  stormShrinking: boolean;
  stormTimer: number;
  stormX: number;
  stormZ: number;
  stormRadius: number;
  stormTargetX: number;
  stormTargetZ: number;
  stormTargetRadius: number;
  supplyDrops: { x: number; z: number; landed: boolean }[];
  llamas: { x: number; z: number }[];
  eventBannerText: string | null;
  interactPrompt: string | null;
  interactHoldProgress?: number;
  interactHoldDuration?: number;
  interactHoldLabel?: string | null;
  vehicle?: {
    active: boolean;
    kind: 'pickup' | 'motorcycle';
    name: string;
    speedKmh: number;
    boosting: boolean;
  } | null;
  currentPOI: string;
  busCanJump: boolean;
  busProgress: number;
  isGliding: boolean;
  isSkydiving?: boolean;
  gliderUnlockIn?: number;
  altitude?: number;
  hitmarkerTimer: number;
  hitmarkerHeadshot: boolean;
  hitmarkerShieldBreak?: boolean;
  hitmarkerElim?: boolean;
  damageFlashTimer: number;
  damageDirections?: DamageDirectionUI[];
  botDifficulty?: BotDifficulty;
  rebootVans?: { x: number; z: number }[];
  p1RebootCard?: { x: number; z: number; active: boolean } | null;
  p2RebootCard?: { x: number; z: number; active: boolean } | null;
  stormGuide?: { targetX: number; targetZ: number; distanceM: number; active: boolean } | null;
  bossInfo?: {
    name: string;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    x: number;
    z: number;
    alive: boolean;
  } | null;
  vaultPos?: { x: number; z: number; opened: boolean } | null;
  hasVaultKeycard?: boolean;
  spectating?: {
    active: boolean;
    targetName: string;
    targetHp: number;
    targetShield: number;
    targetIndex: number;
    targetCount: number;
  } | null;
  teamScore?: {
    blue: number;
    red: number;
    goal: number;
    playerTeam: 'blue' | 'red';
    respawnIn?: number;
  } | null;
  gunGame?: {
    level: number;
    maxLevel: number;
    currentWeaponName: string;
    nextWeaponName: string | null;
    leaderLevel: number;
  } | null;
  sandboxBotCount?: number;
  battlePassSummary?: {
    xpAdded: number;
    tierBefore: number;
    tierAfter: number;
    leveledUp: boolean;
  } | null;
  editPrompt?: string | null;
  autoMatNotice?: string | null;
  killBannerText: string | null;
  killFeed: KillFeedEntry[];
  damageNumbers: DamageNumberUI[];
  placement: number;
  victory: boolean;
  deathBeamingOut?: boolean;
  eliminatedBy?: string;
  damageDealt?: number;
  accuracyPct?: number;
  headshots?: number;
  structuresBuilt?: number;
  chestsOpened?: number;
  materialsGathered?: number;
  xpEarned?: number;
  rankGrade?: 'S+' | 'S' | 'A' | 'B' | 'C';
  pointerLocked: boolean;
  weakPointActive: boolean;
  weakPointScreenX: number;
  weakPointScreenY: number;
  targetDurability: { name: string; hp: number; maxHp: number } | null;
  emoteWheelOpen: boolean;
  activeEmote: EmoteId | null;
  activeEmoteName: string | null;
  boogieTimer?: number;
  rocketRiding?: boolean;
  duosMode?: boolean;
  p1Downed?: boolean;
  p1BleedOut?: number;
  p1ReviveProgress?: number;
  twoPlayer?: boolean;
  splitPlayerCount?: 1 | 2 | 3 | 4;
  connectedControllers?: number;
  p1GamepadConnected?: boolean;
  p1ControllerLabel?: string | null;
  p2?: ExtraPlayerHUD;
  p3?: ExtraPlayerHUD;
  p4?: ExtraPlayerHUD;
  stamina?: number;
  maxStamina?: number;
  isSprinting?: boolean;
  sprintExhausted?: boolean;
  isSliding?: boolean;
  isMantling?: boolean;
  touchAutoShooting?: boolean;
  onlineDuos?: {
    active: boolean;
    myTeamId: number;
    partnerId: string;
    partnerName: string;
    partnerPlatform: 'mobile' | 'desktop';
    partnerHp: number;
    partnerShield: number;
    partnerAlive: boolean;
    partnerDowned: boolean;
    partnerBleedOut: number;
    partnerDistanceM: number;
    partnerX: number;
    partnerZ: number;
    partnerReviveProgress: number;
    partnerRebootCardActive: boolean;
  } | null;
  fps: number;
}

export interface ExtraPlayerHUD {
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  alive: boolean;
  downed?: boolean;
  bleedOut?: number;
  reviveProgress?: number;
  gamepadConnected?: boolean;
  controllerLabel?: string | null;
  vehicle?: {
    active: boolean;
    kind: 'pickup' | 'motorcycle';
    name: string;
    speedKmh: number;
    boosting: boolean;
  } | null;
  x: number;
  z: number;
  yawDeg: number;
  eliminations: number;
  slots: (InventoryItem | null)[];
  activeSlot: number;
  ammo: AmmoCounts;
  materials: MaterialCounts;
  buildMode: boolean;
  selectedBuildPiece: BuildPieceType;
  selectedMaterial: MaterialType;
  isReloading: boolean;
  reloadProgress: number;
  isUsingConsumable: boolean;
  consumableProgress: number;
  consumableName: string;
  isScoped: boolean;
  inStorm: boolean;
  isGliding: boolean;
  isSkydiving: boolean;
  altitude: number;
  currentPOI: string;
  hitmarkerTimer: number;
  hitmarkerHeadshot: boolean;
  damageFlashTimer: number;
  interactPrompt: string | null;
  interactHoldProgress?: number;
  interactHoldDuration?: number;
  interactHoldLabel?: string | null;
  rocketRiding: boolean;
  boogieTimer: number;
  activeEmoteName?: string | null;
  hasVaultKeycard?: boolean;
  respawnIn?: number;
}

export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#9ca3af',
  uncommon: '#22c55e',
  rare: '#3b82f6',
  epic: '#a855f7',
  legendary: '#f59e0b',
  exotic: '#00e5ff',
  mythic: '#fde047',
};

export const RARITY_MULT: Record<Rarity, number> = {
  common: 1.0,
  uncommon: 1.08,
  rare: 1.16,
  epic: 1.25,
  legendary: 1.35,
  exotic: 1.42,
  mythic: 1.52,
};

export const WEAPON_DEFS: Record<WeaponId, WeaponDef> = {
  pickaxe: {
    id: 'pickaxe',
    name: 'Harvesting Tool',
    shortName: 'Pickaxe',
    category: 'melee',
    ammoType: 'none',
    damage: 20,
    headshotMult: 1.0,
    fireRate: 1.8,
    reloadTime: 0,
    magSize: 0,
    pellets: 1,
    spread: 0,
    adsSpreadMult: 1,
    range: 5.8,
    auto: true,
    structureDamage: 50,
  },
  assault_rifle: {
    id: 'assault_rifle',
    name: 'Assault Rifle',
    shortName: 'AR',
    category: 'rifle',
    ammoType: 'medium',
    damage: 30,
    headshotMult: 1.5,
    fireRate: 5.5,
    reloadTime: 2.1,
    magSize: 30,
    pellets: 1,
    spread: 0.032,
    adsSpreadMult: 0.45,
    range: 280,
    auto: true,
    structureDamage: 30,
  },
  burst_ar: {
    id: 'burst_ar',
    name: 'Burst Assault Rifle',
    shortName: 'Burst',
    category: 'rifle',
    ammoType: 'medium',
    damage: 27,
    headshotMult: 1.6,
    fireRate: 2.2,
    reloadTime: 2.3,
    magSize: 30,
    pellets: 1,
    spread: 0.022,
    adsSpreadMult: 0.4,
    range: 295,
    auto: false,
    burstCount: 3,
    structureDamage: 27,
  },
  pump_shotgun: {
    id: 'pump_shotgun',
    name: 'Pump Shotgun',
    shortName: 'Pump',
    category: 'shotgun',
    ammoType: 'shells',
    damage: 11,
    headshotMult: 1.7,
    fireRate: 0.85,
    reloadTime: 3.0,
    magSize: 5,
    pellets: 9,
    spread: 0.085,
    adsSpreadMult: 0.72,
    range: 72,
    auto: false,
    structureDamage: 65,
  },
  tactical_shotgun: {
    id: 'tactical_shotgun',
    name: 'Tactical Shotgun',
    shortName: 'Tac',
    category: 'shotgun',
    ammoType: 'shells',
    damage: 9,
    headshotMult: 1.6,
    fireRate: 1.65,
    reloadTime: 2.6,
    magSize: 8,
    pellets: 8,
    spread: 0.095,
    adsSpreadMult: 0.75,
    range: 64,
    auto: true,
    structureDamage: 50,
  },
  heavy_shotgun: {
    id: 'heavy_shotgun',
    name: 'Heavy Shotgun',
    shortName: 'Heavy Shot',
    category: 'shotgun',
    ammoType: 'shells',
    damage: 10,
    headshotMult: 1.85,
    fireRate: 1.0,
    reloadTime: 3.1,
    magSize: 7,
    pellets: 8,
    spread: 0.052,
    adsSpreadMult: 0.65,
    range: 96,
    auto: false,
    structureDamage: 55,
  },
  smg: {
    id: 'smg',
    name: 'Submachine Gun',
    shortName: 'SMG',
    category: 'smg',
    ammoType: 'light',
    damage: 17,
    headshotMult: 1.5,
    fireRate: 10.5,
    reloadTime: 1.8,
    magSize: 30,
    pellets: 1,
    spread: 0.05,
    adsSpreadMult: 0.55,
    range: 150,
    auto: true,
    structureDamage: 18,
  },
  suppressed_smg: {
    id: 'suppressed_smg',
    name: 'Suppressed SMG',
    shortName: 'Supp SMG',
    category: 'smg',
    ammoType: 'light',
    damage: 20,
    headshotMult: 1.5,
    fireRate: 9.0,
    reloadTime: 1.9,
    magSize: 30,
    pellets: 1,
    spread: 0.026,
    adsSpreadMult: 0.45,
    range: 175,
    auto: true,
    structureDamage: 19,
  },
  minigun: {
    id: 'minigun',
    name: 'Minigun',
    shortName: 'Minigun',
    category: 'smg',
    ammoType: 'light',
    damage: 16,
    headshotMult: 1.5,
    fireRate: 12.5,
    reloadTime: 3.6,
    magSize: 60,
    pellets: 1,
    spread: 0.068,
    adsSpreadMult: 0.72,
    range: 195,
    auto: true,
    structureDamage: 32,
  },
  hunting_rifle: {
    id: 'hunting_rifle',
    name: 'Hunting Rifle',
    shortName: 'Hunting',
    category: 'sniper',
    ammoType: 'heavy',
    damage: 78,
    headshotMult: 2.0,
    fireRate: 0.9,
    reloadTime: 1.8,
    magSize: 1,
    pellets: 1,
    spread: 0.008,
    adsSpreadMult: 0.15,
    range: 380,
    auto: false,
    structureDamage: 70,
  },
  bolt_sniper: {
    id: 'bolt_sniper',
    name: 'Bolt-Action Sniper',
    shortName: 'Sniper',
    category: 'sniper',
    ammoType: 'heavy',
    damage: 95,
    headshotMult: 2.2,
    fireRate: 0.6,
    reloadTime: 2.6,
    magSize: 1,
    pellets: 1,
    spread: 0.012,
    adsSpreadMult: 0.05,
    range: 460,
    auto: false,
    scoped: true,
    structureDamage: 75,
  },
  rocket_launcher: {
    id: 'rocket_launcher',
    name: 'Rocket Launcher',
    shortName: 'RPG',
    category: 'launcher',
    ammoType: 'rockets',
    damage: 95,
    headshotMult: 1.0,
    fireRate: 0.55,
    reloadTime: 2.8,
    magSize: 1,
    pellets: 1,
    spread: 0.01,
    adsSpreadMult: 0.5,
    range: 340,
    auto: false,
    projectileSpeed: 34,
    splashRadius: 6.5,
    structureDamage: 240,
  },
  grenade_launcher: {
    id: 'grenade_launcher',
    name: 'Grenade Launcher',
    shortName: 'Nade Lch',
    category: 'launcher',
    ammoType: 'rockets',
    damage: 88,
    headshotMult: 1.0,
    fireRate: 0.95,
    reloadTime: 2.9,
    magSize: 6,
    pellets: 1,
    spread: 0.015,
    adsSpreadMult: 0.55,
    range: 260,
    auto: false,
    projectileSpeed: 28,
    splashRadius: 5.5,
    structureDamage: 210,
  },
  pistol: {
    id: 'pistol',
    name: 'Pistol',
    shortName: 'Pistol',
    category: 'pistol',
    ammoType: 'light',
    damage: 23,
    headshotMult: 1.6,
    fireRate: 4.8,
    reloadTime: 1.4,
    magSize: 16,
    pellets: 1,
    spread: 0.028,
    adsSpreadMult: 0.5,
    range: 170,
    auto: false,
    structureDamage: 22,
  },
  revolver: {
    id: 'revolver',
    name: 'Revolver',
    shortName: 'Revolver',
    category: 'pistol',
    ammoType: 'medium',
    damage: 54,
    headshotMult: 2.0,
    fireRate: 0.95,
    reloadTime: 2.2,
    magSize: 6,
    pellets: 1,
    spread: 0.016,
    adsSpreadMult: 0.35,
    range: 220,
    auto: false,
    structureDamage: 48,
  },
  boogie_bomb: {
    id: 'boogie_bomb',
    name: 'Boogie Bomb',
    shortName: 'Boogie',
    category: 'launcher',
    ammoType: 'none',
    damage: 0,
    headshotMult: 1.0,
    fireRate: 1.35,
    reloadTime: 0,
    magSize: 2,
    pellets: 1,
    spread: 0.01,
    adsSpreadMult: 0.75,
    range: 130,
    auto: false,
    projectileSpeed: 30,
    splashRadius: 5.8,
    structureDamage: 0,
  },
  shockwave_grenade: {
    id: 'shockwave_grenade',
    name: 'Shockwave Grenade',
    shortName: 'Shockwave',
    category: 'launcher',
    ammoType: 'none',
    damage: 0,
    headshotMult: 1.0,
    fireRate: 1.5,
    reloadTime: 0,
    magSize: 3,
    pellets: 1,
    spread: 0.008,
    adsSpreadMult: 0.65,
    range: 155,
    auto: false,
    projectileSpeed: 34,
    splashRadius: 11.5,
    structureDamage: 9999,
  },
  flint_knock: {
    id: 'flint_knock',
    name: 'Flint-Knock Pistol',
    shortName: 'Flint',
    category: 'pistol',
    ammoType: 'heavy',
    damage: 98,
    headshotMult: 2.0,
    fireRate: 0.95,
    reloadTime: 1.75,
    magSize: 1,
    pellets: 1,
    spread: 0.012,
    adsSpreadMult: 0.35,
    range: 160,
    auto: false,
    structureDamage: 160,
  },
  heavy_sniper: {
    id: 'heavy_sniper',
    name: 'Heavy Sniper Rifle',
    shortName: 'Hvy Snip',
    category: 'sniper',
    ammoType: 'heavy',
    damage: 132,
    headshotMult: 2.4,
    fireRate: 0.45,
    reloadTime: 3.3,
    magSize: 1,
    pellets: 1,
    spread: 0.014,
    adsSpreadMult: 0.04,
    range: 540,
    auto: false,
    scoped: true,
    structureDamage: 1050,
  },
  drum_gun: {
    id: 'drum_gun',
    name: 'Drum Gun',
    shortName: 'Drum Gun',
    category: 'smg',
    ammoType: 'medium',
    damage: 24,
    headshotMult: 1.5,
    fireRate: 8.8,
    reloadTime: 2.5,
    magSize: 50,
    pellets: 1,
    spread: 0.044,
    adsSpreadMult: 0.55,
    range: 195,
    auto: true,
    structureDamage: 28,
  },
  double_barrel: {
    id: 'double_barrel',
    name: 'Double Barrel',
    shortName: 'DBL BRL',
    category: 'shotgun',
    ammoType: 'shells',
    damage: 13.5,
    headshotMult: 1.5,
    fireRate: 2.2,
    reloadTime: 2.1,
    magSize: 2,
    pellets: 10,
    spread: 0.145,
    adsSpreadMult: 0.85,
    range: 42,
    auto: false,
    structureDamage: 56,
  },
  thermal_ar: {
    id: 'thermal_ar',
    name: 'Thermal Scoped AR',
    shortName: 'THERMAL',
    category: 'rifle',
    ammoType: 'medium',
    damage: 36,
    headshotMult: 2.0,
    fireRate: 2.2,
    reloadTime: 2.0,
    magSize: 15,
    pellets: 1,
    spread: 0.008,
    adsSpreadMult: 0.12,
    range: 440,
    auto: true,
    scoped: true,
    structureDamage: 30,
  },
  grappler: {
    id: 'grappler',
    name: 'Grappler',
    shortName: 'GRAPPLER',
    category: 'pistol',
    ammoType: 'none',
    damage: 0,
    headshotMult: 1,
    fireRate: 1.15,
    reloadTime: 0.5,
    magSize: 10,
    pellets: 1,
    spread: 0,
    adsSpreadMult: 1,
    range: 115,
    auto: false,
    structureDamage: 0,
  },
  // ===== BOSS-ONLY MYTHIC WEAPONS =====
  shockwave_hammer: {
    id: 'shockwave_hammer',
    name: 'Shockwave Hammer',
    shortName: 'HAMMER ∞',
    category: 'melee',
    ammoType: 'none',
    damage: 115,
    headshotMult: 1.0,
    fireRate: 1.15,
    reloadTime: 0,
    magSize: 0,
    pellets: 1,
    spread: 0,
    adsSpreadMult: 1,
    range: 13.5,
    auto: false,
    splashRadius: 13.5,
    structureDamage: 9999,
    infiniteUses: true,
    isBossOnly: true,
  },
  midas_drum_gun: {
    id: 'midas_drum_gun',
    name: "Midas' Drum Gun",
    shortName: 'MIDAS DRUM',
    category: 'smg',
    ammoType: 'medium',
    damage: 30,
    headshotMult: 1.75,
    fireRate: 11.2,
    reloadTime: 1.9,
    magSize: 45,
    pellets: 1,
    spread: 0.026,
    adsSpreadMult: 0.38,
    range: 265,
    auto: true,
    structureDamage: 42,
    isBossOnly: true,
  },
  sky_scar: {
    id: 'sky_scar',
    name: "Skye's Assault Rifle",
    shortName: 'SKY SCAR',
    category: 'rifle',
    ammoType: 'medium',
    damage: 44,
    headshotMult: 1.75,
    fireRate: 6.8,
    reloadTime: 1.55,
    magSize: 32,
    pellets: 1,
    spread: 0.016,
    adsSpreadMult: 0.25,
    range: 340,
    auto: true,
    structureDamage: 48,
    isBossOnly: true,
  },
  ocean_burst_ar: {
    id: 'ocean_burst_ar',
    name: "Ocean's Burst AR",
    shortName: 'OCEAN AR',
    category: 'rifle',
    ammoType: 'medium',
    damage: 39,
    headshotMult: 1.85,
    fireRate: 3.1,
    reloadTime: 1.65,
    magSize: 30,
    pellets: 1,
    spread: 0.011,
    adsSpreadMult: 0.18,
    range: 375,
    auto: false,
    burstCount: 3,
    scoped: true,
    structureDamage: 44,
    isBossOnly: true,
  },
  kit_charge_shotgun: {
    id: 'kit_charge_shotgun',
    name: "Kit's Charge Shotgun",
    shortName: 'KIT SHOT',
    category: 'shotgun',
    ammoType: 'shells',
    damage: 18,
    headshotMult: 1.95,
    fireRate: 1.25,
    reloadTime: 2.0,
    magSize: 5,
    pellets: 10,
    spread: 0.056,
    adsSpreadMult: 0.55,
    range: 96,
    auto: false,
    structureDamage: 120,
    isBossOnly: true,
  },
  infinity_blade: {
    id: 'infinity_blade',
    name: 'Infinity Blade',
    shortName: 'BLADE ∞',
    category: 'melee',
    ammoType: 'none',
    damage: 95,
    headshotMult: 1.0,
    fireRate: 1.75,
    reloadTime: 0,
    magSize: 0,
    pellets: 1,
    spread: 0,
    adsSpreadMult: 1,
    range: 9.0,
    auto: true,
    structureDamage: 9999,
    infiniteUses: true,
    isBossOnly: true,
  },
  // ===== ULTRA-RARE EXOTIC WEAPONS =====
  boom_sniper: {
    id: 'boom_sniper',
    name: 'Boom Sniper Rifle',
    shortName: 'BOOM SNP',
    category: 'sniper',
    ammoType: 'heavy',
    damage: 95,
    headshotMult: 1.6,
    fireRate: 1.45,
    reloadTime: 1.95,
    magSize: 5,
    pellets: 1,
    spread: 0.006,
    adsSpreadMult: 0.06,
    range: 490,
    auto: false,
    scoped: true,
    projectileSpeed: 88,
    splashRadius: 7.8,
    structureDamage: 360,
    isExotic: true,
  },
  the_dub: {
    id: 'the_dub',
    name: 'The Dub',
    shortName: 'THE DUB',
    category: 'shotgun',
    ammoType: 'shells',
    damage: 17,
    headshotMult: 1.7,
    fireRate: 2.2,
    reloadTime: 1.6,
    magSize: 2,
    pellets: 12,
    spread: 0.1,
    adsSpreadMult: 0.8,
    range: 56,
    auto: false,
    structureDamage: 160,
    isExotic: true,
    selfKnockback: true,
  },
  shadow_tracker: {
    id: 'shadow_tracker',
    name: 'Shadow Tracker',
    shortName: 'TRACKER',
    category: 'pistol',
    ammoType: 'light',
    damage: 36,
    headshotMult: 2.0,
    fireRate: 6.8,
    reloadTime: 1.0,
    magSize: 18,
    pellets: 1,
    spread: 0.012,
    adsSpreadMult: 0.25,
    range: 240,
    auto: false,
    structureDamage: 34,
    isExotic: true,
    revealOnHit: true,
  },
  hop_rock_dualies: {
    id: 'hop_rock_dualies',
    name: 'Hop Rock Dualies',
    shortName: 'DUALIES',
    category: 'pistol',
    ammoType: 'medium',
    damage: 48,
    headshotMult: 1.85,
    fireRate: 2.8,
    reloadTime: 1.6,
    magSize: 20,
    pellets: 1,
    spread: 0.025,
    adsSpreadMult: 0.45,
    range: 215,
    auto: false,
    burstCount: 2,
    structureDamage: 48,
    isExotic: true,
    hopBoost: true,
  },
  chug_cannon: {
    id: 'chug_cannon',
    name: 'Chug Cannon',
    shortName: 'CHUG CAN',
    category: 'launcher',
    ammoType: 'none',
    damage: 0,
    headshotMult: 1.0,
    fireRate: 1.35,
    reloadTime: 1.9,
    magSize: 5,
    pellets: 1,
    spread: 0.01,
    adsSpreadMult: 0.5,
    range: 145,
    auto: false,
    projectileSpeed: 36,
    splashRadius: 8.0,
    structureDamage: 0,
    isExotic: true,
    healOnHit: 35,
  },
  icy_grappler: {
    id: 'icy_grappler',
    name: 'Icy Grappler',
    shortName: 'ICE GRPL',
    category: 'pistol',
    ammoType: 'none',
    damage: 0,
    headshotMult: 1.0,
    fireRate: 1.65,
    reloadTime: 0,
    magSize: 0,
    pellets: 1,
    spread: 0,
    adsSpreadMult: 1,
    range: 165,
    auto: false,
    structureDamage: 0,
    infiniteUses: true,
    isExotic: true,
  },
};

export const CONSUMABLE_DEFS: Record<ConsumableId, ConsumableDef> = {
  small_shield: {
    id: 'small_shield',
    name: 'Small Shield Potion',
    shortName: 'Mini',
    useTime: 1.6,
    maxStack: 6,
    healAmount: 0,
    healCap: 100,
    shieldAmount: 25,
    shieldCap: 50,
  },
  big_shield: {
    id: 'big_shield',
    name: 'Shield Potion',
    shortName: 'Big Pot',
    useTime: 3.2,
    maxStack: 3,
    healAmount: 0,
    healCap: 100,
    shieldAmount: 50,
    shieldCap: 100,
  },
  medkit: {
    id: 'medkit',
    name: 'Med Kit',
    shortName: 'Medkit',
    useTime: 4.0,
    maxStack: 3,
    healAmount: 100,
    healCap: 100,
    shieldAmount: 0,
    shieldCap: 100,
  },
  bandages: {
    id: 'bandages',
    name: 'Bandages',
    shortName: 'Bandage',
    useTime: 2.2,
    maxStack: 15,
    healAmount: 15,
    healCap: 75,
    shieldAmount: 0,
    shieldCap: 100,
  },
  chug_jug: {
    id: 'chug_jug',
    name: 'Chug Jug',
    shortName: 'Chug',
    useTime: 4.5,
    maxStack: 1,
    healAmount: 100,
    healCap: 100,
    shieldAmount: 100,
    shieldCap: 100,
  },
  slurp_juice: {
    id: 'slurp_juice',
    name: 'Slurp Juice',
    shortName: 'Slurp',
    useTime: 1.8,
    maxStack: 2,
    healAmount: 75,
    healCap: 100,
    shieldAmount: 75,
    shieldCap: 100,
  },
  flopper: {
    id: 'flopper',
    name: 'Flopper',
    shortName: 'Flopper',
    useTime: 1.0,
    maxStack: 4,
    healAmount: 40,
    healCap: 100,
    shieldAmount: 0,
    shieldCap: 100,
  },
};

export interface SkinDef {
  id: SkinId;
  name: string;
  role: string;
  torsoColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  accentColor: string;
  bootColor: string;
}

export const SKINS: SkinDef[] = [
  {
    id: 'ramirez',
    name: 'Recruit Ramirez',
    role: 'Default Assault',
    torsoColor: '#48543d',
    pantsColor: '#7a6343',
    skinColor: '#b97b56',
    hairColor: '#3a2216',
    accentColor: '#352b22',
    bootColor: '#25211d',
  },
  {
    id: 'brawler',
    name: 'Yellow Recruit',
    role: 'High-Vis Striker',
    torsoColor: '#eab308',
    pantsColor: '#6b7280',
    skinColor: '#b67854',
    hairColor: '#3a2216',
    accentColor: '#d97706',
    bootColor: '#2a2d34',
  },
  {
    id: 'jonesy',
    name: 'Recruit Jonesy',
    role: 'Default Ranger',
    torsoColor: '#3d4d2c',
    pantsColor: '#9b7b4c',
    skinColor: '#e2a880',
    hairColor: '#e3c04d',
    accentColor: '#d8ceb0',
    bootColor: '#2a251e',
  },
  {
    id: 'bunny',
    name: 'Bunny Brawler',
    role: 'Spring Raider',
    torsoColor: '#eceff4',
    pantsColor: '#e2e6ed',
    skinColor: '#b97b56',
    hairColor: '#ffffff',
    accentColor: '#8b5cf6',
    bootColor: '#d8dee9',
  },
  {
    id: 'cuddle',
    name: 'Cuddle Team Leader',
    role: 'Pink Bear Mascot',
    torsoColor: '#db4b7c',
    pantsColor: '#db4b7c',
    skinColor: '#db4b7c',
    hairColor: '#db4b7c',
    accentColor: '#831843',
    bootColor: '#9d174d',
  },
  {
    id: 'raven',
    name: 'Raven',
    role: 'Nevermore Hood',
    torsoColor: '#23242b',
    pantsColor: '#4b315e',
    skinColor: '#0e0e12',
    hairColor: '#1b1c22',
    accentColor: '#7c4d9c',
    bootColor: '#111216',
  },
  {
    id: 'reaper',
    name: 'The Reaper',
    role: 'Midnight Hitman',
    torsoColor: '#18191e',
    pantsColor: '#18191e',
    skinColor: '#d8a583',
    hairColor: '#141418',
    accentColor: '#2a2c34',
    bootColor: '#101014',
  },
  {
    id: 'skull',
    name: 'Skull Trooper',
    role: 'Spooky Classic',
    torsoColor: '#41454d',
    pantsColor: '#41454d',
    skinColor: '#e5e7eb',
    hairColor: '#e5e7eb',
    accentColor: '#38bdf8',
    bootColor: '#1f232a',
  },
  {
    id: 'black_knight',
    name: 'Black Knight',
    role: 'Wailing Squire',
    torsoColor: '#1a1c22',
    pantsColor: '#22252d',
    skinColor: '#16181d',
    hairColor: '#121318',
    accentColor: '#dc2626',
    bootColor: '#111217',
  },
  {
    id: 'tomatohead',
    name: 'Tomatohead',
    role: 'Pizza Pit Mascot',
    torsoColor: '#ea580c',
    pantsColor: '#0d9488',
    skinColor: '#dc2626',
    hairColor: '#15803d',
    accentColor: '#7c3aed',
    bootColor: '#c2410c',
  },
  {
    id: 'brite_bomber',
    name: 'Brite Bomber',
    role: 'Rainbow Striker',
    torsoColor: '#3730a3',
    pantsColor: '#312e81',
    skinColor: '#d69e78',
    hairColor: '#ec4899',
    accentColor: '#06b6d4',
    bootColor: '#4c1d95',
  },
  {
    id: 'drift',
    name: 'Drift',
    role: 'Kitsune Streetwear',
    torsoColor: '#e11d48',
    pantsColor: '#18181b',
    skinColor: '#f1f5f9',
    hairColor: '#facc15',
    accentColor: '#facc15',
    bootColor: '#ffffff',
  },
  {
    id: 'omega',
    name: 'Omega',
    role: 'Cybernetic Nemesis',
    torsoColor: '#14171f',
    pantsColor: '#14171f',
    skinColor: '#0b0d12',
    hairColor: '#0b0d12',
    accentColor: '#f97316',
    bootColor: '#0b0d12',
  },
  {
    id: 'peely',
    name: 'Peely',
    role: 'Banana Mascot',
    torsoColor: '#facc15',
    pantsColor: '#facc15',
    skinColor: '#facc15',
    hairColor: '#713f12',
    accentColor: '#eab308',
    bootColor: '#ca8a04',
  },
  {
    id: 'fishstick',
    name: 'Fishstick',
    role: 'Atlantean Sailor',
    torsoColor: '#78350f',
    pantsColor: '#78350f',
    skinColor: '#fb923c',
    hairColor: '#06b6d4',
    accentColor: '#eab308',
    bootColor: '#ea580c',
  },
  {
    id: 'assault_trooper',
    name: 'Assault Trooper',
    role: 'Olive Commando',
    torsoColor: '#3a442a',
    pantsColor: '#434e35',
    skinColor: '#784e36',
    hairColor: '#1c1917',
    accentColor: '#ea580c',
    bootColor: '#1c1917',
  },
  {
    id: 'beef_boss',
    name: 'Beef Boss',
    role: 'Durrr Burger Mascot',
    torsoColor: '#ea7a2a',
    pantsColor: '#ea7a2a',
    skinColor: '#4338ca',
    hairColor: '#c9853b',
    accentColor: '#facc15',
    bootColor: '#b91c1c',
  },
  {
    id: 'marshmello',
    name: 'Marshmello',
    role: 'Icon Series DJ',
    torsoColor: '#f8fafc',
    pantsColor: '#e2e8f0',
    skinColor: '#f8fafc',
    hairColor: '#0f172a',
    accentColor: '#22d3ee',
    bootColor: '#ffffff',
  },
  {
    id: 'tomb_raider',
    name: 'Lara Croft',
    role: 'Tomb Raider',
    torsoColor: '#6f7378',
    pantsColor: '#755c44',
    skinColor: '#cfa082',
    hairColor: '#4e3322',
    accentColor: '#3a2b20',
    bootColor: '#4b3626',
  },
  {
    id: 'kratos',
    name: 'Kratos',
    role: 'Ghost of Sparta',
    torsoColor: '#d8d5d0',
    pantsColor: '#292524',
    skinColor: '#d8d5d0',
    hairColor: '#1c1917',
    accentColor: '#b91c1c',
    bootColor: '#3f2818',
  },
  {
    id: 'master_chief',
    name: 'Master Chief',
    role: 'Spartan-117',
    torsoColor: '#4d5e3c',
    pantsColor: '#3a472d',
    skinColor: '#1f2428',
    hairColor: '#f59e0b',
    accentColor: '#f59e0b',
    bootColor: '#2f3825',
  },
  {
    id: 'peter_griffin',
    name: 'Peter Griffin',
    role: 'Family Guy',
    torsoColor: '#f8fafc',
    pantsColor: '#166534',
    skinColor: '#f5c1a3',
    hairColor: '#7c3a1a',
    accentColor: '#f59e0b',
    bootColor: '#4a2c18',
  },
  {
    id: 'quagmire',
    name: 'Quagmire',
    role: 'Family Guy',
    torsoColor: '#dc2626',
    pantsColor: '#0e5a78',
    skinColor: '#f6c7a8',
    hairColor: '#111827',
    accentColor: '#fde047',
    bootColor: '#6b4423',
  },
  {
    id: 'leon_kennedy',
    name: 'Leon S. Kennedy',
    role: 'Resident Evil',
    torsoColor: '#252b36',
    pantsColor: '#23262c',
    skinColor: '#e4c2a8',
    hairColor: '#c9b078',
    accentColor: '#5c4632',
    bootColor: '#181a1f',
  },
  {
    id: 'claire_redfield',
    name: 'Claire Redfield',
    role: 'Resident Evil',
    torsoColor: '#c92a2a',
    pantsColor: '#3b4a5e',
    skinColor: '#e6c2aa',
    hairColor: '#6f321e',
    accentColor: '#1c1d22',
    bootColor: '#232327',
  },
  {
    id: 'jill_valentine',
    name: 'Jill Valentine',
    role: 'S.T.A.R.S. Alpha',
    torsoColor: '#3b82b6',
    pantsColor: '#2a303c',
    skinColor: '#e4c2ad',
    hairColor: '#3d281c',
    accentColor: '#583f2e',
    bootColor: '#1d2026',
  },
  {
    id: 'the_brat',
    name: 'The Brat',
    role: 'Hotdog Mascot',
    torsoColor: '#c94333',
    pantsColor: '#464a52',
    skinColor: '#c94333',
    hairColor: '#252930',
    accentColor: '#eab308',
    bootColor: '#1c1f24',
  },
  {
    id: 'chun_li',
    name: 'Chun-Li',
    role: 'Street Fighter',
    torsoColor: '#1250a8',
    pantsColor: '#124696',
    skinColor: '#e9baa0',
    hairColor: '#3e2618',
    accentColor: '#e5bd4b',
    bootColor: '#1e66bd',
  },
  {
    id: 'blue_team_leader',
    name: 'Blue Team Leader',
    role: 'Beanie Striker',
    torsoColor: '#e8ecf2',
    pantsColor: '#2b3440',
    skinColor: '#b97a54',
    hairColor: '#1e1b18',
    accentColor: '#2563eb',
    bootColor: '#1f2329',
  },
  {
    id: 'renegade_raider',
    name: 'Renegade Raider',
    role: 'Storm Scavenger',
    torsoColor: '#6d5740',
    pantsColor: '#4b5142',
    skinColor: '#c99371',
    hairColor: '#38251a',
    accentColor: '#d97706',
    bootColor: '#2a221c',
  },
  {
    id: 'midas',
    name: 'Midas',
    role: 'Golden Touch',
    torsoColor: '#22252c',
    pantsColor: '#181a20',
    skinColor: '#e5ddd5',
    hairColor: '#241e1a',
    accentColor: '#e8c13b',
    bootColor: '#111216',
  },
  {
    id: 'meowscles',
    name: 'Meowscles',
    role: 'Buff Calico',
    torsoColor: '#efeae0',
    pantsColor: '#2f3d4f',
    skinColor: '#efeae0',
    hairColor: '#262320',
    accentColor: '#d97706',
    bootColor: '#1d2026',
  },
];

export const ISLAND_HALF_SIZE = 500; // Giant 1000m x 1000m island with 10 detailed POIs

export const POIS: POIInfo[] = [
  { id: 'pleasant_park', name: 'Pleasant Park', x: -225, z: -210, radius: 68, color: '#4ade80', description: 'Suburban grid with soccer pitch, gazebo & furnished 2-story homes' },
  { id: 'loot_lake', name: 'Loot Lake', x: -12, z: -180, radius: 92, color: '#2563eb', description: 'Expansive polygonal lake basin with furnished mansion island & wooden docks' },
  { id: 'tilted_towers', name: 'Tilted Towers', x: -200, z: -12, radius: 76, color: '#6b7280', description: 'Multi-story city cluster with clock tower, rooftop access & furnished offices' },
  { id: 'dusty_depot', name: 'Dusty Depot', x: 34, z: -10, radius: 66, color: '#c25b3f', description: 'Three corrugated warehouses — Red, Blue & Gray — with watchtower & yard' },
  { id: 'wailing_woods', name: 'Wailing Woods', x: 245, z: -155, radius: 88, color: '#166534', description: 'Dense pine forest, central hedge maze & cozy bunker lodge' },
  { id: 'greasy_grove', name: 'Greasy Grove', x: -205, z: 210, radius: 68, color: '#14b8a6', description: 'Durrr Burger diner, gas station & furnished suburban homes' },
  { id: 'retail_row', name: 'Retail Row', x: 210, z: 195, radius: 76, color: '#f97316', description: 'Brick shopping strip, parking lot, furnished homes & water tower' },
  { id: 'anarchy_acres', name: 'Anarchy Acres', x: 115, z: -295, radius: 70, color: '#eab308', description: 'Northern farmland with red barn, silo, farmhouse & hay fields' },
  { id: 'salty_springs', name: 'Salty Springs', x: -95, z: 135, radius: 60, color: '#a855f7', description: 'Central brick neighborhood with backyard decks, garages & gas outpost' },
  { id: 'lonely_lodge', name: 'Lonely Lodge', x: 345, z: 20, radius: 64, color: '#84cc16', description: 'Eastern forest timber lodge & towering wooden lookout post' },
];

export const CANYON_POIS: POIInfo[] = [
  { id: 'redrock_mesa', name: 'Redrock Mesa', x: -235, z: -215, radius: 74, color: '#c2410c', description: 'Stepped red-orange sandstone buttes with adobe village houses' },
  { id: 'sunburst_spire', name: 'Sunburst Spire', x: 0, z: -205, radius: 82, color: '#eab308', description: 'Towering golden sandstone mesa crowned with ancient temple ruins' },
  { id: 'pine_ridge', name: 'Pine Ridge', x: 270, z: -185, radius: 74, color: '#15803d', description: 'High green cliff terrace with pine woods and twin wooden watchtowers' },
  { id: 'mirage_oasis', name: 'Mirage Oasis', x: -185, z: 25, radius: 78, color: '#0ea5e9', description: 'Turquoise desert oasis ringed by palms, canvas tents & adobe homes' },
  { id: 'cinder_yard', name: 'Cinder Yard', x: 25, z: 5, radius: 72, color: '#64748b', description: 'Fenced industrial yard with four warehouses and shipping containers' },
  { id: 'ironworks', name: 'Ironworks', x: 205, z: -45, radius: 72, color: '#a8a29e', description: 'Brick foundry with twin smokestacks, steel tank & coal slag piles' },
  { id: 'salt_flats', name: 'Salt Flats', x: 205, z: 185, radius: 92, color: '#f1f5f9', description: 'Bright cracked white salt basin with wooden shack, crane & camp tents' },
];

export const FROSTBITE_POIS: POIInfo[] = [
  { id: 'frosty_peaks', name: 'Frosty Peaks', x: 0, z: -215, radius: 122, color: '#e2e8f0', description: 'Snow-capped alpine peak with ski lodge, twin chairlifts & downhill runs' },
  { id: 'glacier_fort', name: 'Glacier Fort', x: -235, z: -15, radius: 112, color: '#60a5fa', description: 'Icicle-draped stone fortress guarding the Boss & Mythic Vault' },
  { id: 'timber_pines', name: 'Timber Pines', x: 225, z: -15, radius: 114, color: '#4ade80', description: 'Snowy pine forest & bustling lumber mill with towering log stacks' },
  { id: 'frozen_harbor', name: 'Frozen Harbor', x: 0, z: 235, radius: 118, color: '#38bdf8', description: 'Icy coastal bay with timber piers, moored trawlers & harbor sheds' },
];

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'low',
  sensitivity: 1.0,
  masterVolume: 0.7,
  musicVolume: 0.5,
  sfxVolume: 0.85,
  ps1Jitter: true,
  scanlines: false,
  aimAssist: true,
  aspect43: false,
  selectedSkin: 'ramirez',
  selectedPickaxe: 'default',
  selectedGlider: 'default',
  selectedLobbyPose: 'heroic',
  twoPlayerMode: false,
  splitPlayerCount: 1,
  p2Skin: 'jonesy',
  p3Skin: 'brite_bomber',
  p4Skin: 'drift',
  p1Controller: false,
  touchControls: 'auto',
  mobileAutoShoot: true,
  gameMode: 'island',
  selectedMap: 'classic',
  botDifficulty: 'sweat',
  keybinds: { ...DEFAULT_KEYBINDS },
};
