import {
  AmmoCounts,
  BotDifficulty,
  BuildEditState,
  BuildPieceType,
  CANYON_POIS,
  CONSUMABLE_DEFS,
  ConsumableId,
  DEFAULT_KEYBINDS,
  FROSTBITE_POIS,
  GameMode,
  GameScreen,
  GameSettings,
  InventoryItem,
  ISLAND_HALF_SIZE,
  IslandMapId,
  KeybindAction,
  KeybindMap,
  MaterialCounts,
  MaterialType,
  POIInfo,
  POIS,
  RARITY_MULT,
  Rarity,
  SkinId,
  StormPhase,
  StormState,
  TouchControlsMode,
  TouchInputState,
  WEAPON_DEFS,
  WeaponAnimStyle,
  WeaponDef,
  WeaponId,
} from './types';

export const BUILD_GRID_SIZE = 4.0;
export const BUILD_WALL_HEIGHT = 3.2;
export const CHEST_HOLD_DURATION = 1.5;

export const STORM_PHASES: StormPhase[] = [
  { phase: 1, waitTime: 165, shrinkTime: 135, targetRadius: 330, damagePerSec: 1 },
  { phase: 2, waitTime: 125, shrinkTime: 110, targetRadius: 205, damagePerSec: 2 },
  { phase: 3, waitTime: 95, shrinkTime: 85, targetRadius: 115, damagePerSec: 4 },
  { phase: 4, waitTime: 75, shrinkTime: 65, targetRadius: 58, damagePerSec: 6 },
  { phase: 5, waitTime: 55, shrinkTime: 45, targetRadius: 22, damagePerSec: 10 },
  { phase: 6, waitTime: 40, shrinkTime: 35, targetRadius: 0, damagePerSec: 15 },
];

export type CrosshairShape =
  | 'pickaxe_diamond'
  | 'ar_classic'
  | 'burst_chevron'
  | 'thermal_optic'
  | 'shotgun_square_pump'
  | 'shotgun_square_tac'
  | 'shotgun_square_heavy'
  | 'shotgun_square_double'
  | 'smg_compact'
  | 'smg_stealth'
  | 'minigun_gatling'
  | 'drum_gun_brackets'
  | 'pistol_open_top'
  | 'revolver_wheel'
  | 'flint_knock_compass'
  | 'hunting_iron'
  | 'bolt_sniper_mil'
  | 'heavy_sniper_heavy_mil'
  | 'rpg_blast_ladder'
  | 'grenade_arc_ladder'
  | 'boogie_disco'
  | 'shockwave_ring'
  | 'grappler_circle_x'
  | 'hammer_crest'
  | 'blade_diamond'
  | 'exotic_sniper'
  | 'chug_cross'
  | 'icy_grapple_x'
  | 'build_blueprint'
  | 'consumable_ring';

export const WEAPON_CROSSHAIR_SHAPES: Record<WeaponId, CrosshairShape> = {
  pickaxe: 'pickaxe_diamond',
  assault_rifle: 'ar_classic',
  burst_ar: 'burst_chevron',
  thermal_ar: 'thermal_optic',
  pump_shotgun: 'shotgun_square_pump',
  tactical_shotgun: 'shotgun_square_tac',
  heavy_shotgun: 'shotgun_square_heavy',
  double_barrel: 'shotgun_square_double',
  smg: 'smg_compact',
  suppressed_smg: 'smg_stealth',
  minigun: 'minigun_gatling',
  drum_gun: 'drum_gun_brackets',
  pistol: 'pistol_open_top',
  revolver: 'revolver_wheel',
  flint_knock: 'flint_knock_compass',
  hunting_rifle: 'hunting_iron',
  bolt_sniper: 'bolt_sniper_mil',
  heavy_sniper: 'heavy_sniper_heavy_mil',
  rocket_launcher: 'rpg_blast_ladder',
  grenade_launcher: 'grenade_arc_ladder',
  boogie_bomb: 'boogie_disco',
  shockwave_grenade: 'shockwave_ring',
  grappler: 'grappler_circle_x',
  // Mythics
  shockwave_hammer: 'hammer_crest',
  midas_drum_gun: 'drum_gun_brackets',
  sky_scar: 'ar_classic',
  ocean_burst_ar: 'thermal_optic',
  kit_charge_shotgun: 'shotgun_square_heavy',
  infinity_blade: 'blade_diamond',
  // Exotics
  boom_sniper: 'exotic_sniper',
  the_dub: 'shotgun_square_double',
  shadow_tracker: 'smg_stealth',
  hop_rock_dualies: 'flint_knock_compass',
  chug_cannon: 'chug_cross',
  icy_grappler: 'icy_grapple_x',
};

export function getCrosshairShape(
  weaponId: WeaponId | null | undefined,
  buildMode: boolean,
  hasConsumable = false
): CrosshairShape {
  if (buildMode) return 'build_blueprint';
  if (weaponId) return WEAPON_CROSSHAIR_SHAPES[weaponId];
  if (hasConsumable) return 'consumable_ring';
  return 'pistol_open_top';
}

export const MATERIAL_MAX_HP: Record<MaterialType, number> = {
  wood: 150,
  stone: 260,
  metal: 400,
};

export const BUILD_COST = 10;

// Deterministic hash-noise helpers for procedural island terrain
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export const WATER_LEVEL = -0.4;

/**
 * Deterministic X centerline of the winding canyon river from Mirage Oasis
 * south-east past Cinder Yard to the southern ocean bay.
 */
export function canyonRiverCenterXAt(z: number): number {
  if (z <= -55) return -110 + (z + 55) * 0.15;
  if (z < 90) {
    // Curves around east side of Mirage Oasis and west side of Cinder Yard
    const t = Math.max(0, Math.min(1, (z + 55) / 145));
    return -110 + t * 52 + Math.sin(t * Math.PI) * 32;
  }
  const t = Math.max(0, Math.min(1, (z - 90) / 360));
  return -58 + t * 76 + Math.sin(z * 0.019 + 0.4) * 26;
}

/**
 * Deterministic terrain height for Canyon Island (matching Island Compact reference).
 */
export function canyonGroundHeightAt(x: number, z: number): number {
  const angle = Math.atan2(z, x);
  const coastNoise =
    Math.sin(angle * 5 - 0.3) * 28 +
    Math.cos(angle * 8 + 1.1) * 19 +
    Math.sin(angle * 13 + 0.7) * 11;
  const distFromCenter = Math.hypot(x * 0.96, z * 1.04);
  const coastLimit = ISLAND_HALF_SIZE - 52 + coastNoise;

  // Southern bay mouth where the canyon river reaches the ocean
  const riverX = canyonRiverCenterXAt(z);
  const bayCarve =
    z > 275
      ? (1 - smoothstep(14, 68, Math.abs(x - riverX))) * smoothstep(275, 390, z) * 92
      : 0;
  // Slight NE cove near Pine Ridge & Sunburst Spire
  const neCove = Math.exp(-((x - 165) ** 2 + (z + 365) ** 2) / 5200) * 58;
  const effectiveDist = distFromCenter + bayCarve + neCove;
  const edgeBlend = smoothstep(coastLimit - 42, coastLimit + 20, effectiveDist);

  // Warm undulating desert canyon floor
  const n1 = valueNoise(x * 0.006 + 3.1, z * 0.006 + 8.9) * 2 - 1;
  const n2 = valueNoise(x * 0.016 - 5.4, z * 0.016 + 2.3) * 2 - 1;
  const n3 = valueNoise(x * 0.036 + 1.2, z * 0.036 - 4.8) * 2 - 1;
  let h = 4.2 + n1 * 4.4 + n2 * 2.2 + n3 * 0.7;

  // Sunburst Spire (North-Center: 0, -205) — towering golden stepped sandstone mesa
  {
    const sd = Math.hypot((x - 0) * 0.92, (z + 205) * 1.05);
    const tier1 = (1 - smoothstep(48, 86, sd)) * 13.5;
    const tier2 = (1 - smoothstep(22, 46, sd)) * 8.5;
    const tier3 = (1 - smoothstep(9, 21, sd)) * 6.5;
    h = Math.max(h, 4.2 + tier1 + tier2 + tier3);
  }

  // Redrock Mesa (Northwest: -235, -215) — stepped flat-topped red-orange buttes framing village
  {
    const butte1 = (1 - smoothstep(28, 44, Math.hypot(x + 288, z + 262))) * 16.5;
    const butte2 = (1 - smoothstep(22, 36, Math.hypot(x + 188, z + 272))) * 14.5;
    const butte3 = (1 - smoothstep(18, 31, Math.hypot(x + 298, z + 170))) * 10.5;
    h = Math.max(h, 4.6 + butte1 + butte2 * 0.96);
    h = Math.max(h, 4.6 + butte3);
  }

  // Pine Ridge (Northeast: 270, -185) — elevated grassy green plateau terrace
  {
    const pd = Math.hypot((x - 275) * 0.88, (z + 190) * 1.08);
    const plateau = (1 - smoothstep(52, 76, pd)) * 10.8;
    h = Math.max(h, 4.4 + plateau);
  }

  // SW rocky canyon bluff above the desert village
  {
    const bd = Math.hypot((x + 235) * 1.05, (z - 220) * 0.95);
    const bluff = (1 - smoothstep(24, 44, bd)) * 12.2;
    h = Math.max(h, 4.4 + bluff);
  }

  // Carve winding turquoise canyon river from NW fork/Mirage Oasis down to southern bay
  if (z > -110 && z < ISLAND_HALF_SIZE) {
    const riverDist = Math.abs(x - riverX);
    const widthOuter = z > 250 ? 28 + (z - 250) * 0.22 : 21;
    const widthInner = z > 250 ? 14 + (z - 250) * 0.14 : 10.5;
    const riverCut = 1 - smoothstep(widthInner, widthOuter, riverDist);
    const targetBed = -2.3;
    h = h * (1 - riverCut) + targetBed * riverCut;
  }

  // Carve Mirage Oasis turquoise pond (West-Center: -185, 25)
  {
    const od = Math.hypot((x + 185) * 0.88, (z - 25) * 1.12);
    const pondOuter = 58;
    const pondInner = 34;
    if (od < pondOuter + 24) {
      const shoreFlat = 1 - smoothstep(pondOuter - 4, pondOuter + 24, od);
      h = h * (1 - shoreFlat) + 3.6 * shoreFlat;
      const basin = 1 - smoothstep(pondInner, pondOuter, od);
      h = h * (1 - basin) + -2.2 * basin;
    }
  }

  // Flatten POI playable pads cleanly
  for (const poi of CANYON_POIS) {
    if (poi.id === 'mirage_oasis' || poi.id === 'sunburst_spire' || poi.id === 'pine_ridge') continue;
    const d = Math.hypot(x - poi.x, z - poi.z);
    if (poi.id === 'cinder_yard') {
      const flat = 1 - smoothstep(poi.radius * 0.78, poi.radius + 20, d);
      h = h * (1 - flat) + 4.0 * flat;
    } else if (poi.id === 'ironworks') {
      const flat = 1 - smoothstep(poi.radius * 0.74, poi.radius + 22, d);
      h = h * (1 - flat) + 4.6 * flat;
    } else if (poi.id === 'salt_flats') {
      const saltD = Math.hypot((x - poi.x) * 0.9, (z - poi.z) * 1.08);
      if (saltD < poi.radius + 26) {
        const basin = 1 - smoothstep(poi.radius * 0.72, poi.radius + 20, saltD);
        h = h * (1 - basin) + 1.85 * basin;
      }
    } else if (poi.id === 'redrock_mesa') {
      // Keep the adobe village pad flat south-east of the two tall buttes
      const vd = Math.hypot(x + 215, z + 175);
      const flat = 1 - smoothstep(26, 48, vd);
      h = h * (1 - flat) + 4.8 * flat;
    }
  }

  // Sandy coastal apron near the shoreline
  const beachStart = coastLimit - 66;
  const beachEnd = coastLimit - 24;
  if (effectiveDist > beachStart && effectiveDist < beachEnd) {
    const beachBlend =
      smoothstep(beachStart, beachStart + 20, effectiveDist) *
      (1 - smoothstep(beachEnd - 12, beachEnd, effectiveDist));
    h = h * (1 - beachBlend * 0.55) + 0.75 * (beachBlend * 0.55);
  }

  // Steep coastal cliff drop into ocean floor
  h = h * (1 - edgeBlend) + -6.8 * edgeBlend;
  return h;
}

export function isInCanyonWater(x: number, z: number): boolean {
  return canyonGroundHeightAt(x, z) < WATER_LEVEL - 0.1;
}

export function getIslandPois(mapId: IslandMapId = 'classic'): POIInfo[] {
  if (mapId === 'canyon') return CANYON_POIS;
  if (mapId === 'frostbite') return FROSTBITE_POIS;
  return POIS;
}

/**
 * Signed/unsigned distance helpers for the winding icy river on the new Frostbite Isle
 * (matching the 4-POI alpine map: NW channel -> center fork -> SW mouth, plus NE branch).
 */
export function frostbiteMainRiverCenterX(z: number): number {
  const t = Math.max(0, Math.min(1, (z + 185) / 530));
  return -125 + Math.sin(t * Math.PI * 1.45 - 0.1) * 62 - t * 65;
}

export function frostbiteEastBranchZ(x: number): number {
  const t = Math.max(0, Math.min(1, (x + 65) / 215));
  return -15 + Math.sin(t * Math.PI * 1.15) * -58 - t * 92;
}

export function frostbiteRiverDist(x: number, z: number): number {
  // Main channel sweeping from NW (-145, -180) through center (-65, -25) to SW coast (-210, 320)
  const mainX = frostbiteMainRiverCenterX(z);
  const dMain = z > -210 && z < 410 ? Math.abs(x - mainX) : 999;
  // Secondary eastern fork splitting near center (-65, -25) toward NE coast (145, -175)
  const brZ = frostbiteEastBranchZ(x);
  const dBranch = x > -72 && x < 245 ? Math.abs(z - brZ) : 999;
  return Math.min(dMain, dBranch);
}

/**
 * Deterministic alpine snow terrain height for Frostbite Isle (4-POI map):
 * - North: Frosty Peaks (tall rocky-snow mountain peak + ski lodge shelf)
 * - West:  Glacier Fort (elevated snowy castle plateau)
 * - East:  Timber Pines (level lumber mill clearing surrounded by dense pines)
 * - South: Frozen Harbor (U-shaped icy bay carved into the south coast)
 */
export function frostbiteGroundHeightAt(x: number, z: number): number {
  const n1 = valueNoise(x * 0.0075 + 2.3, z * 0.0075 - 4.1) * 2 - 1;
  const n2 = valueNoise(x * 0.02 + 8.7, z * 0.02 + 1.9) * 2 - 1;

  // Crisp rounded-diamond alpine island footprint surrounded by icy blue ocean
  const dx = Math.abs(x) / 368;
  const dz = Math.abs(z) / 365;
  const diamond = Math.pow(Math.pow(dx, 1.55) + Math.pow(dz, 1.55), 1 / 1.55);
  const coastWarp = (n1 * 0.045 + n2 * 0.022);
  const coastMask = 1 - smoothstep(0.88 + coastWarp, 1.04 + coastWarp, diamond);
  if (coastMask <= 0.001) return -6.8;

  // Base rolling snowy floor
  let h = 4.6 + n1 * 1.45 + n2 * 0.65;

  // 1. North: Frosty Peaks (jagged rocky snow summit at (0, -292) + wide ski lodge terrace)
  {
    const mDist = Math.hypot(x * 0.78, (z + 292) * 1.02) + n2 * 7.5;
    if (mDist < 185) {
      const slope = 1 - smoothstep(14, 178, mDist);
      const peak = Math.pow(slope, 1.42) * 52.0;
      const shoulder = Math.exp(-((x - 52) ** 2 + (z + 240) ** 2) / 5600) * 14.5;
      const westRidge = Math.exp(-((x + 68) ** 2 + (z + 248) ** 2) / 4800) * 12.0;
      h = Math.max(h, 4.6 + peak + shoulder + westRidge);
    }
    // Flat snowy ski-lodge shelf perched on the west-central flank (-44, -206)
    const lodgeD = Math.hypot((x + 44) * 0.85, (z + 206) * 1.15);
    const lodgeFlat = 1 - smoothstep(26, 44, lodgeD);
    if (lodgeFlat > 0.001) {
      h = h * (1 - lodgeFlat) + 15.8 * lodgeFlat;
    }
    // Smooth wide downhill ski slope running from (42, -238) toward (88, -115)
    const runT = Math.max(0, Math.min(1, (z + 245) / 140));
    const runCenter = 28 + runT * 52;
    const runD = Math.abs(x - runCenter);
    if (z > -255 && z < -95 && runD < 28) {
      const runFlat = 1 - smoothstep(14, 28, runD);
      const targetRunY = 20.5 - runT * 14.8;
      h = h * (1 - runFlat * 0.72) + targetRunY * (runFlat * 0.72);
    }
  }

  // 2. West: Glacier Fort (-235, -15) — raised flat-topped fortress bluff
  {
    const fDist = Math.hypot((x + 235) * 0.96, (z + 15) * 1.02);
    const bluff = 1 - smoothstep(64, 96, fDist);
    if (bluff > 0.001) {
      h = h * (1 - bluff) + 10.2 * bluff;
    }
  }

  // 3. East: Timber Pines (225, -15) — clean level sawmill clearing + gentle pine hills
  {
    const tDist = Math.hypot((x - 225) * 0.95, (z + 15) * 0.98);
    const millFlat = 1 - smoothstep(62, 92, tDist);
    if (millFlat > 0.001) {
      h = h * (1 - millFlat) + 5.2 * millFlat;
    }
    // Slight northern forested rise behind Timber Pines
    h += Math.exp(-((x - 245) ** 2 + (z + 135) ** 2) / 5600) * 5.2;
  }

  // 4. South: Frozen Harbor (0, 235) — low flat dockland & carved U-shaped harbor cove!
  {
    const harborPad = 1 - smoothstep(82, 128, Math.hypot(x * 0.85, z - 215));
    if (harborPad > 0.001) {
      h = h * (1 - harborPad) + 3.2 * harborPad;
    }
    // Carve icy U-shaped bay centered at (0, 295) opening south into the ocean
    const bayDist = Math.hypot(x * 0.86, (z - 296) * 1.08) + n2 * 3.5;
    const bayCut = 1 - smoothstep(48, 76, bayDist);
    if (bayCut > 0.001) {
      h = h * (1 - bayCut) + -3.8 * bayCut;
    }
    const mouthCut = smoothstep(298, 355, z) * (1 - smoothstep(52, 96, Math.abs(x)));
    if (mouthCut > 0.001) {
      h = h * (1 - mouthCut) + -5.6 * mouthCut;
    }
  }

  // 5. Winding central icy-blue river & eastern fork
  {
    const rd = frostbiteRiverDist(x, z);
    const rCut = 1 - smoothstep(9.5, 20.5, rd);
    if (rCut > 0.001 && h < 14.5) {
      h = h * (1 - rCut) + -2.2 * rCut;
    }
  }

  // Apply crisp coastal cliff drop to ocean floor
  h = -6.8 + (h + 6.8) * coastMask;
  return h;
}

export function isOnFrozenLakeIce(x: number, z: number): boolean {
  // Shallow frozen river ice patches along the harbor inlet & river edge
  const bayDist = Math.hypot(x * 0.86, (z - 296) * 1.08);
  return bayDist < 42 && bayDist > 26;
}

export function isInFrostbiteWater(x: number, z: number): boolean {
  return frostbiteGroundHeightAt(x, z) < WATER_LEVEL - 0.1;
}

/**
 * Deterministic X centerline of the central diagonal river as it exits
 * the south end of Loot Lake and winds south toward the ocean bay.
 */
export function riverCenterXAt(z: number, mapId: IslandMapId = 'classic'): number {
  if (mapId === 'canyon') return canyonRiverCenterXAt(z);
  if (mapId === 'frostbite') return frostbiteMainRiverCenterX(z);
  const t = Math.max(0, Math.min(1, (z + 100) / 560));
  return -55 + t * 88 + Math.sin(z * 0.014 + 0.6) * 28;
}

/**
 * Returns true if the world point lies in shallow or deep water
 * (ocean shoreline, Loot Lake/Mirage Oasis basin, or the central diagonal river).
 */
export function isInWater(x: number, z: number, mapId: IslandMapId = 'classic'): boolean {
  return groundHeightAt(x, z, mapId) < WATER_LEVEL - 0.1;
}

/**
 * Deterministic terrain height at world (x, z) across the 1000m x 1000m island.
 * Supports Classic Island, Canyon Island, and Frostbite Isle maps.
 */
export function groundHeightAt(x: number, z: number, mapId: IslandMapId = 'classic'): number {
  if (mapId === 'canyon') return canyonGroundHeightAt(x, z);
  if (mapId === 'frostbite') return frostbiteGroundHeightAt(x, z);
  const angle = Math.atan2(z, x);
  const coastNoise =
    Math.sin(angle * 5 + 0.4) * 26 +
    Math.cos(angle * 9 - 0.9) * 18 +
    Math.sin(angle * 13 + 1.7) * 10;
  const distFromCenter = Math.hypot(x * 0.98, z * 1.03);
  const coastLimit = ISLAND_HALF_SIZE - 24 + coastNoise;

  // Southern ocean bay mouth where the central river empties into the sea
  const riverX = riverCenterXAt(z);
  const bayCarve = z > 315 ? (1 - smoothstep(14, 72, Math.abs(x - riverX))) * smoothstep(315, 415, z) * 95 : 0;
  const effectiveDist = distFromCenter + bayCarve;

  const edgeBlend = smoothstep(coastLimit - 48, coastLimit + 24, effectiveDist);

  // Rolling faceted green hills across the huge 1000m island
  const n1 = valueNoise(x * 0.0056 + 10.2, z * 0.0056 + 4.7) * 2 - 1;
  const n2 = valueNoise(x * 0.015 - 3.1, z * 0.015 + 9.4) * 2 - 1;
  const n3 = valueNoise(x * 0.032 + 1.7, z * 0.032 - 6.2) * 2 - 1;
  let h = 4.4 + n1 * 10.8 + n2 * 4.8 + n3 * 1.4;

  // Scenic rocky ridges framing the POIs
  h += Math.exp(-((x - 75) ** 2 + (z + 360) ** 2) / 7800) * 15.0; // North ridge above Loot Lake
  h += Math.exp(-((x + 355) ** 2 + (z + 75) ** 2) / 9200) * 13.5; // West ridge behind Tilted
  h += Math.exp(-((x + 345) ** 2 + (z - 255) ** 2) / 8400) * 12.0; // SW hill behind Greasy
  h += Math.exp(-((x - 375) ** 2 + (z - 125) ** 2) / 9800) * 13.0; // East bluff behind Retail/Lonely
  h += Math.exp(-((x + 92) ** 2 + (z + 28) ** 2) / 3200) * 5.5; // Canyon bluff beside river north of bridge
  h += Math.exp(-((x - 118) ** 2 + (z - 108) ** 2) / 5600) * 7.8; // Central hill between Dusty & Retail

  // Diagonal river carved from Loot Lake south outlet to southern ocean bay
  if (z > -118 && z < ISLAND_HALF_SIZE) {
    const riverDist = Math.abs(x - riverX);
    const widthOuter = z > 280 ? 28 + (z - 280) * 0.25 : 23;
    const widthInner = z > 280 ? 14 + (z - 280) * 0.14 : 11.5;
    const riverCut = 1 - smoothstep(widthInner, widthOuter, riverDist);
    const targetBed = -2.4;
    h = h * (1 - riverCut) + targetBed * riverCut;
  }

  // Flatten POI pads cleanly while preserving Loot Lake basin & central island
  for (const poi of POIS) {
    const d = Math.hypot(x - poi.x, z - poi.z);
    if (poi.id === 'loot_lake') {
      const lAng = Math.atan2(z - poi.z, x - poi.x);
      const lakeR = poi.radius + Math.sin(lAng * 4 + 0.5) * 12 + Math.cos(lAng * 7 - 0.8) * 8;
      const distLake = Math.hypot((x - poi.x) * 0.92, (z - poi.z) * 1.12);
      if (distLake < lakeR + 24) {
        const basin = 1 - smoothstep(lakeR - 10, lakeR + 24, distLake);
        const islandDist = Math.hypot(x - -12, z - -185);
        const islandMound = 1 - smoothstep(13, 27, islandDist);
        const targetH = -2.6 * (1 - islandMound) + 2.3 * islandMound;
        h = h * (1 - basin) + targetH * basin;
      }
    } else if (d < poi.radius + 26) {
      const targetH =
        poi.id === 'tilted_towers'
          ? 4.4
          : poi.id === 'dusty_depot'
            ? 3.8
            : poi.id === 'wailing_woods'
              ? 4.6
              : poi.id === 'pleasant_park'
                ? 4.0
                : poi.id === 'retail_row'
                  ? 3.8
                  : poi.id === 'anarchy_acres'
                    ? 4.2
                    : poi.id === 'salty_springs'
                      ? 4.0
                      : poi.id === 'lonely_lodge'
                        ? 5.2
                        : 3.6;
      const flat = 1 - smoothstep(poi.radius * 0.78, poi.radius + 26, d);
      h = h * (1 - flat) + targetH * flat;
    }
  }

  // Smooth sandy beach apron near the coastline, then steep rocky cliff drop to ocean floor
  const beachStart = coastLimit - 74;
  const beachEnd = coastLimit - 34;
  if (effectiveDist > beachStart && effectiveDist < beachEnd && z > 200) {
    const beachBlend = smoothstep(beachStart, beachStart + 20, effectiveDist) * (1 - smoothstep(beachEnd - 15, beachEnd, effectiveDist));
    h = h * (1 - beachBlend * 0.65) + 0.55 * (beachBlend * 0.65);
  }

  // Drop below water at island coast
  h = h * (1 - edgeBlend) + -6.5 * edgeBlend;
  return h;
}

export function getNearestPOI(x: number, z: number, mapId: IslandMapId = 'classic'): string {
  const list = getIslandPois(mapId);
  for (const poi of list) {
    if (Math.hypot(x - poi.x, z - poi.z) <= poi.radius + 12) {
      return poi.name;
    }
  }
  if (mapId === 'canyon') return 'Canyon Island';
  if (mapId === 'frostbite') return 'Frostbite Isle';
  return 'Battle Island';
}

export type BotArchetype = 'rusher' | 'builder' | 'sniper' | 'looter' | 'flanker' | 'survivor';

/**
 * Scales a bot's aiming accuracy based on its current health/shield threshold.
 * Healthy bots (>= 75% HP) gain confident precision, while wounded bots (< 35% HP)
 * suffer slight panic/flinch spread. Always clamped below 0.95 to stay fair and human-like.
 */
export function computeHealthScaledAccuracy(
  baseAccuracy: number,
  health: number,
  maxHealth: number = 100,
  shield: number = 0,
  maxShield: number = 100
): number {
  const safeBase = Math.max(0.15, Math.min(0.92, baseAccuracy));
  const hpRatio = maxHealth > 0 ? Math.max(0, Math.min(1, health / maxHealth)) : 0;
  const shRatio = maxShield > 0 ? Math.max(0, Math.min(1, shield / maxShield)) : 0;

  let modifier = 0;
  if (hpRatio >= 0.75) {
    // Confident, steady aim at high health thresholds (plus modest bonus with shield)
    const highFactor = (hpRatio - 0.75) / 0.25;
    modifier = 0.08 + highFactor * 0.1 + shRatio * 0.04;
  } else if (hpRatio >= 0.35) {
    // Smooth transition around base accuracy in mid-health fights
    const midFactor = (hpRatio - 0.35) / 0.4;
    modifier = -0.06 + midFactor * 0.14 + shRatio * 0.025;
  } else {
    // Slight panic/flinch penalty when critically low
    const lowFactor = hpRatio / 0.35;
    modifier = -0.14 + lowFactor * 0.08;
  }

  return Math.max(0.15, Math.min(0.95, safeBase + modifier));
}

/**
 * Smooth, fair human-like bot aiming step:
 * limits yaw turn rate per frame, computes realistic angular spread scaled by distance,
 * target speed, and optional health confidence ratio (no instant aimbot snap).
 */
export function computeBotAimStep(
  currentYaw: number,
  targetYaw: number,
  maxTurnRateRadPerSec: number,
  dt: number,
  accuracy: number,
  distance: number,
  targetSpeed: number,
  isDuelBot: boolean,
  healthRatio?: number
): { yaw: number; aimErrorRad: number; spread: number } {
  let diff = targetYaw - currentYaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  const clampedHealth =
    healthRatio !== undefined ? Math.max(0, Math.min(1, healthRatio)) : undefined;
  const turnConfidence =
    clampedHealth !== undefined
      ? clampedHealth >= 0.75
        ? 1.12 + ((clampedHealth - 0.75) / 0.25) * 0.12
        : clampedHealth < 0.35
          ? 0.88 + (clampedHealth / 0.35) * 0.08
          : 0.96 + ((clampedHealth - 0.35) / 0.4) * 0.16
      : 1.0;

  const maxStep = Math.max(0.01, maxTurnRateRadPerSec * turnConfidence * dt);
  const clampedDiff = Math.max(-maxStep, Math.min(maxStep, diff));
  let yaw = currentYaw + clampedDiff;
  while (yaw > Math.PI) yaw -= Math.PI * 2;
  while (yaw < -Math.PI) yaw += Math.PI * 2;
  const remainingErr = Math.abs(diff - clampedDiff);

  const effectiveAccuracy =
    clampedHealth !== undefined
      ? Math.max(
          0.15,
          Math.min(
            0.95,
            accuracy + (clampedHealth >= 0.75 ? 0.04 + ((clampedHealth - 0.75) / 0.25) * 0.04 : 0)
          )
        )
      : Math.max(0, Math.min(1, accuracy));

  const baseSpread = (1 - Math.max(0, Math.min(1, effectiveAccuracy))) * (isDuelBot ? 0.2 : 0.34);
  const distPenalty = Math.min(0.14, distance * 0.0016);
  const movePenalty = Math.min(0.11, targetSpeed * 0.012);
  return {
    yaw,
    aimErrorRad: remainingErr,
    spread: baseSpread + distPenalty + movePenalty,
  };
}

/**
 * Computes a tactical flanking waypoint around a target based on bot archetype,
 * preferred flank side, weapon range, line-of-sight, and health ratio.
 * Wounded bots pull wider; blocked LOS increases sweep angle to wrap around cover.
 */
export function computeBotFlankPoint(params: {
  botX: number;
  botZ: number;
  targetX: number;
  targetZ: number;
  flankSide: number;
  archetype: BotArchetype;
  weaponRange: number;
  hasLOS: boolean;
  healthRatio: number;
  sweepMultiplier?: number;
}): { x: number; z: number; radius: number; angleOffset: number } {
  const {
    botX,
    botZ,
    targetX,
    targetZ,
    flankSide,
    archetype,
    weaponRange,
    hasLOS,
    healthRatio,
    sweepMultiplier = 1,
  } = params;
  const sign = flankSide >= 0 ? 1 : -1;
  const hp = Math.max(0, Math.min(1, healthRatio));
  const curDist = Math.hypot(botX - targetX, botZ - targetZ);
  const baseAng = Math.atan2(botZ - targetZ, botX - targetX);

  let angleOffset = 0.85;
  let radius = 15;

  switch (archetype) {
    case 'flanker':
      angleOffset = 1.25;
      radius = curDist > 22 ? 15 : 11.5;
      break;
    case 'rusher':
      angleOffset = 0.68;
      radius = Math.min(11, Math.max(7, weaponRange * 0.14));
      break;
    case 'sniper':
      angleOffset = 0.72;
      radius = Math.min(44, Math.max(26, weaponRange * 0.25));
      break;
    case 'builder':
      angleOffset = 0.88;
      radius = 16;
      break;
    case 'survivor':
      angleOffset = 1.05;
      radius = hp < 0.5 ? 25 : 19;
      break;
    case 'looter':
    default:
      angleOffset = 0.82;
      radius = 17;
      break;
  }

  // Wrap further around blocking walls/cover when line of sight is broken
  if (!hasLOS) {
    angleOffset += 0.42;
    radius = Math.max(radius, 12);
  }
  // Pull slightly wider and more oblique when hurt
  if (hp < 0.45) {
    radius += 5;
    angleOffset += 0.22;
  }

  angleOffset = Math.min(2.15, Math.max(0.45, angleOffset * sweepMultiplier));
  const flankAng = baseAng + sign * angleOffset;

  return {
    x: targetX + Math.cos(flankAng) * radius,
    z: targetZ + Math.sin(flankAng) * radius,
    radius,
    angleOffset: sign * angleOffset,
  };
}

export interface BotTacticalBuildPiece {
  piece: BuildPieceType;
  yawOffset: number;
  material: MaterialType;
}

export interface BotTacticalBuildDecision {
  shouldBuild: boolean;
  pieces: BotTacticalBuildPiece[];
  cooldown: number;
  shouldStrafeFlip: boolean;
  shouldCrouch: boolean;
  reason: 'none' | 'panic_box' | 'reload_cover' | 'flank_cover' | 'ramp_push';
}

/**
 * Selects tactical cover/push building pieces for a bot based on threat distance,
 * hit state, reload state, health, available mats, and archetype.
 */
export function chooseBotTacticalBuild(params: {
  archetype: BotArchetype;
  mats: number;
  healthRatio: number;
  threatDist: number;
  wasHitRecently: boolean;
  isReloading: boolean;
  hasLOS: boolean;
  isDuelBot: boolean;
  strafeDir: number;
  flanking: boolean;
}): BotTacticalBuildDecision {
  const {
    archetype,
    mats,
    healthRatio,
    threatDist,
    wasHitRecently,
    isReloading,
    hasLOS,
    isDuelBot,
    strafeDir,
    flanking,
  } = params;

  const none: BotTacticalBuildDecision = {
    shouldBuild: false,
    pieces: [],
    cooldown: 0,
    shouldStrafeFlip: false,
    shouldCrouch: false,
    reason: 'none',
  };

  if (mats < 10 || threatDist > 68) return none;

  const hp = Math.max(0, Math.min(1, healthRatio));
  const sideSign = strafeDir >= 0 ? 1 : -1;
  const defensiveMat: MaterialType =
    hp < 0.45 && mats >= 30
      ? 'metal'
      : archetype === 'builder' || hp < 0.7 || isDuelBot
        ? 'stone'
        : 'wood';

  // 1) Reload cover: pop a shield wall toward threat so the bot can finish reloading safely
  if (isReloading && threatDist < 42) {
    return {
      shouldBuild: true,
      pieces: [{ piece: 'wall', yawOffset: 0, material: defensiveMat }],
      cooldown: isDuelBot ? 2.1 : archetype === 'builder' ? 2.2 : 3.2,
      shouldStrafeFlip: false,
      shouldCrouch: true,
      reason: 'reload_cover',
    };
  }

  // 2) Panic L-cover / mini-box when hit under pressure (front wall + side corner wall)
  if (wasHitRecently && (hp < 0.6 || (isDuelBot && mats >= 20) || archetype === 'builder')) {
    const pieces: BotTacticalBuildPiece[] = [
      { piece: 'wall', yawOffset: 0, material: defensiveMat },
    ];
    if (mats >= 20) {
      pieces.push({
        piece: 'wall',
        yawOffset: sideSign * (Math.PI * 0.5),
        material: defensiveMat,
      });
    }
    return {
      shouldBuild: true,
      pieces,
      cooldown: isDuelBot ? 2.0 : archetype === 'builder' ? 2.0 : 3.2,
      shouldStrafeFlip: true,
      shouldCrouch: true,
      reason: 'panic_box',
    };
  }

  // 3) Flank cover: angled front wall when absorbing fire while maneuvering across open space
  if (wasHitRecently && threatDist >= 10) {
    const pieces: BotTacticalBuildPiece[] = [
      { piece: 'wall', yawOffset: 0, material: defensiveMat },
    ];
    if (flanking && mats >= 20 && threatDist < 48) {
      pieces.push({
        piece: 'wall',
        yawOffset: -sideSign * (Math.PI * 0.5),
        material: 'wood',
      });
    }
    return {
      shouldBuild: true,
      pieces,
      cooldown: archetype === 'builder' ? 2.2 : 3.4,
      shouldStrafeFlip: true,
      shouldCrouch: true,
      reason: 'flank_cover',
    };
  }

  // 4) High-ground ramp push for builders, duel bots, and healthy rushers/flankers
  if (
    hasLOS &&
    threatDist >= 14 &&
    threatDist <= 40 &&
    hp >= 0.65 &&
    mats >= 20 &&
    (isDuelBot || archetype === 'builder' || archetype === 'rusher' || (archetype === 'flanker' && mats >= 30))
  ) {
    const pieces: BotTacticalBuildPiece[] = [
      { piece: 'ramp', yawOffset: 0, material: isDuelBot || archetype === 'builder' ? 'stone' : 'wood' },
    ];
    if (mats >= 30 && (isDuelBot || archetype === 'builder')) {
      pieces.push({ piece: 'wall', yawOffset: 0, material: 'wood' });
    }
    return {
      shouldBuild: true,
      pieces,
      cooldown: isDuelBot ? 2.8 : archetype === 'builder' ? 2.8 : 4.2,
      shouldStrafeFlip: false,
      shouldCrouch: false,
      reason: 'ramp_push',
    };
  }

  return none;
}

export function computeWeaponDamage(
  weaponId: WeaponId,
  rarity: Rarity,
  distance: number,
  isHeadshot: boolean
): number {
  const def = WEAPON_DEFS[weaponId];
  const base = def.damage * RARITY_MULT[rarity];
  let falloff = 1.0;
  if (def.category === 'shotgun') {
    if (distance > 18) {
      falloff = Math.max(0.28, 1 - (distance - 18) / Math.max(1, def.range - 18));
    }
  } else if (def.category === 'smg' || def.category === 'pistol') {
    if (distance > 42) {
      falloff = Math.max(0.45, 1 - (distance - 42) / Math.max(1, def.range - 42));
    }
  } else if (def.category === 'rifle') {
    if (distance > 90) {
      falloff = Math.max(0.65, 1 - (distance - 90) / Math.max(1, def.range - 90));
    }
  }
  const head = isHeadshot ? def.headshotMult : 1.0;
  return Math.max(1, Math.round(base * falloff * head));
}

export function applyDamageToVitals(
  health: number,
  shield: number,
  amount: number
): { health: number; shield: number; shieldHit: number; healthHit: number; eliminated: boolean } {
  const dmg = Math.max(0, Math.round(amount));
  const shieldHit = Math.min(shield, dmg);
  const nextShield = Math.max(0, shield - shieldHit);
  const remainder = dmg - shieldHit;
  const healthHit = Math.min(health, remainder);
  const nextHealth = Math.max(0, health - healthHit);
  return {
    health: nextHealth,
    shield: nextShield,
    shieldHit,
    healthHit,
    eliminated: nextHealth <= 0,
  };
}

export function applyConsumable(
  health: number,
  shield: number,
  consumableId: ConsumableId
): { health: number; shield: number; changed: boolean } {
  const def = CONSUMABLE_DEFS[consumableId];
  let nextHealth = health;
  let nextShield = shield;
  if (consumableId === 'slurp_juice') {
    let pool = 75;
    if (nextHealth < 100) {
      const heal = Math.min(pool, 100 - nextHealth);
      nextHealth += heal;
      pool -= heal;
    }
    if (pool > 0 && nextShield < 100) {
      const sh = Math.min(pool, 100 - nextShield);
      nextShield += sh;
    }
    return {
      health: nextHealth,
      shield: nextShield,
      changed: nextHealth !== health || nextShield !== shield,
    };
  }
  if (def.healAmount > 0 && health < def.healCap) {
    nextHealth = Math.min(def.healCap, health + def.healAmount);
  }
  if (def.shieldAmount > 0 && shield < def.shieldCap) {
    nextShield = Math.min(def.shieldCap, shield + def.shieldAmount);
  }
  return {
    health: nextHealth,
    shield: nextShield,
    changed: nextHealth !== health || nextShield !== shield,
  };
}

export function canUseConsumable(health: number, shield: number, consumableId: ConsumableId): boolean {
  const def = CONSUMABLE_DEFS[consumableId];
  if (def.healAmount > 0 && health < def.healCap) return true;
  if (def.shieldAmount > 0 && shield < def.shieldCap) return true;
  return false;
}

export interface BuildPlacement {
  gx: number;
  gy: number;
  gz: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  piece: BuildPieceType;
  key: string;
}

export function snapToBuildGrid(
  playerX: number,
  playerY: number,
  playerZ: number,
  yaw: number,
  piece: BuildPieceType,
  groundAt: (x: number, z: number) => number = groundHeightAt,
  pitch = 0
): BuildPlacement {
  // Direction player is facing in XZ
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);

  // Cardinal yaw snapped to 90-degree increments
  const cardinalIdx = Math.round(yaw / (Math.PI / 2));
  const rotY = cardinalIdx * (Math.PI / 2);
  const dirX = -Math.sin(rotY);
  const dirZ = -Math.cos(rotY);

  // Target cell directly ahead of player (tighter so builds feel instant & predictable)
  const probeDist = piece === 'floor' || piece === 'roof' ? 2.6 : 2.9;
  const targetX = playerX + forwardX * probeDist;
  const targetZ = playerZ + forwardZ * probeDist;

  const gx = Math.round(targetX / BUILD_GRID_SIZE);
  const gz = Math.round(targetZ / BUILD_GRID_SIZE);
  const worldX = gx * BUILD_GRID_SIZE;
  const worldZ = gz * BUILD_GRID_SIZE;

  const groundY = groundAt(worldX, worldZ);
  const baseY = Math.max(groundY, playerY);
  let gy = Math.max(0, Math.round((baseY - groundY) / BUILD_WALL_HEIGHT));
  // Looking up sharply lets you stack builds cleanly one level higher
  if (pitch < -0.35 && piece !== 'floor') {
    gy += 1;
  }
  const worldY = groundY + gy * BUILD_WALL_HEIGHT;

  // For walls, anchor on the front edge of the player's current cell so it never jumps far away
  let finalX = worldX;
  let finalZ = worldZ;
  if (piece === 'wall') {
    const cellX = Math.round((playerX + dirX * 1.1) / BUILD_GRID_SIZE) * BUILD_GRID_SIZE;
    const cellZ = Math.round((playerZ + dirZ * 1.1) / BUILD_GRID_SIZE) * BUILD_GRID_SIZE;
    finalX = cellX + dirX * (BUILD_GRID_SIZE * 0.5);
    finalZ = cellZ + dirZ * (BUILD_GRID_SIZE * 0.5);
  }

  const key = `${piece}:${Math.round(finalX * 2)}:${Math.round(worldY)}:${Math.round(finalZ * 2)}:${((cardinalIdx % 4) + 4) % 4}`;
  return {
    gx,
    gy,
    gz,
    x: finalX,
    y: worldY,
    z: finalZ,
    rotY,
    piece,
    key,
  };
}

export function createInitialStorm(rng: () => number = Math.random): StormState {
  const first = STORM_PHASES[0];
  const angle = rng() * Math.PI * 2;
  const dist = rng() * 95;
  return {
    phaseIndex: 0,
    isShrinking: false,
    timer: first.waitTime,
    currentX: 0,
    currentZ: 0,
    currentRadius: 540,
    startX: 0,
    startZ: 0,
    startRadius: 540,
    targetX: Math.cos(angle) * dist,
    targetZ: Math.sin(angle) * dist,
    targetRadius: first.targetRadius,
    damagePerSec: first.damagePerSec,
  };
}

export function stepStorm(storm: StormState, dt: number, rng: () => number = Math.random): StormState {
  const next = { ...storm };
  const phaseDef = STORM_PHASES[Math.min(next.phaseIndex, STORM_PHASES.length - 1)];
  next.damagePerSec = phaseDef.damagePerSec;

  next.timer -= dt;
  if (!next.isShrinking) {
    if (next.timer <= 0) {
      next.isShrinking = true;
      next.timer = phaseDef.shrinkTime;
      next.startX = next.currentX;
      next.startZ = next.currentZ;
      next.startRadius = next.currentRadius;
    }
  } else {
    const progress = 1 - Math.max(0, next.timer) / phaseDef.shrinkTime;
    next.currentX = next.startX + (next.targetX - next.startX) * progress;
    next.currentZ = next.startZ + (next.targetZ - next.startZ) * progress;
    next.currentRadius = next.startRadius + (next.targetRadius - next.startRadius) * progress;

    if (next.timer <= 0) {
      next.currentX = next.targetX;
      next.currentZ = next.targetZ;
      next.currentRadius = next.targetRadius;
      next.isShrinking = false;

      if (next.phaseIndex < STORM_PHASES.length - 1) {
        next.phaseIndex += 1;
        const nextDef = STORM_PHASES[next.phaseIndex];
        next.timer = nextDef.waitTime;
        const maxShift = Math.max(0, next.currentRadius - nextDef.targetRadius) * 0.6;
        const angle = rng() * Math.PI * 2;
        const shift = rng() * maxShift;
        next.targetX = next.currentX + Math.cos(angle) * shift;
        next.targetZ = next.currentZ + Math.sin(angle) * shift;
        next.targetRadius = nextDef.targetRadius;
      } else {
        next.timer = 999;
      }
    }
  }
  return next;
}

export function isInsideStorm(x: number, z: number, storm: StormState): boolean {
  return Math.hypot(x - storm.currentX, z - storm.currentZ) > storm.currentRadius;
}

export function addItemToInventory(
  slots: (InventoryItem | null)[],
  incoming: InventoryItem,
  activeSlot: number
): { slots: (InventoryItem | null)[]; placedSlot: number; replaced: InventoryItem | null } {
  const next = slots.map((s) => (s ? { ...s } : null));

  // Stack consumables if already present
  if (incoming.kind === 'consumable') {
    const cDef = CONSUMABLE_DEFS[incoming.id as ConsumableId];
    for (let i = 1; i < next.length; i++) {
      const s = next[i];
      if (s && s.kind === 'consumable' && s.id === incoming.id && s.count < cDef.maxStack) {
        const space = cDef.maxStack - s.count;
        const add = Math.min(space, incoming.count);
        s.count += add;
        if (add === incoming.count) {
          return { slots: next, placedSlot: i, replaced: null };
        }
        incoming = { ...incoming, count: incoming.count - add };
      }
    }
  }

  // Upgrade same weapon if higher rarity
  const rarityOrder: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  if (incoming.kind === 'weapon') {
    for (let i = 1; i < next.length; i++) {
      const s = next[i];
      if (s && s.kind === 'weapon' && s.id === incoming.id) {
        if (rarityOrder.indexOf(incoming.rarity) > rarityOrder.indexOf(s.rarity)) {
          const old = s;
          next[i] = incoming;
          return { slots: next, placedSlot: i, replaced: old };
        }
      }
    }
  }

  // First empty slot (1..5)
  for (let i = 1; i < next.length; i++) {
    if (!next[i]) {
      next[i] = incoming;
      return { slots: next, placedSlot: i, replaced: null };
    }
  }

  // Replace active slot if it is 1..5, else slot 1
  const targetSlot = activeSlot >= 1 && activeSlot <= 5 ? activeSlot : 1;
  const old = next[targetSlot];
  next[targetSlot] = incoming;
  return { slots: next, placedSlot: targetSlot, replaced: old };
}

export function reloadWeaponItem(
  item: InventoryItem,
  ammo: AmmoCounts
): { item: InventoryItem; ammo: AmmoCounts; reloaded: boolean } {
  if (item.kind !== 'weapon') return { item, ammo, reloaded: false };
  const def = WEAPON_DEFS[item.id as WeaponId];
  if (def.ammoType === 'none' || def.magSize <= 0) return { item, ammo, reloaded: false };
  const reserve = ammo[def.ammoType];
  if (reserve <= 0 || item.ammoInMag >= def.magSize) return { item, ammo, reloaded: false };
  const needed = def.magSize - item.ammoInMag;
  const take = Math.min(needed, reserve);
  return {
    item: { ...item, ammoInMag: item.ammoInMag + take },
    ammo: { ...ammo, [def.ammoType]: reserve - take },
    reloaded: true,
  };
}

export function getResolutionForQuality(quality: GameSettings['quality']): { width: number; height: number } {
  switch (quality) {
    case 'low':
      return { width: 320, height: 240 };
    case 'medium':
      return { width: 480, height: 360 };
    case 'high':
      return { width: 640, height: 480 };
  }
}

export function checkMatchOutcome(
  playerAlive: boolean,
  aliveCount: number
): 'ongoing' | 'victory' | 'defeat' {
  if (!playerAlive) return 'defeat';
  if (aliveCount <= 1) return 'victory';
  return 'ongoing';
}

export function canAffordBuild(materials: MaterialCounts, matType: MaterialType): boolean {
  return materials[matType] >= BUILD_COST;
}

export function resolveNextAvailableMaterial(
  materials: MaterialCounts,
  preferred: MaterialType
): { material: MaterialType; switched: boolean; canAfford: boolean } {
  if (materials[preferred] >= BUILD_COST) {
    return { material: preferred, switched: false, canAfford: true };
  }
  const order: MaterialType[] = ['wood', 'stone', 'metal'];
  const startIdx = order.indexOf(preferred);
  for (let i = 1; i < order.length; i++) {
    const cand = order[(startIdx + i) % order.length];
    if (materials[cand] >= BUILD_COST) {
      return { material: cand, switched: true, canAfford: true };
    }
  }
  return { material: preferred, switched: false, canAfford: false };
}

export function cycleBuildEditState(piece: BuildPieceType, current: BuildEditState): BuildEditState {
  if (piece === 'wall') {
    const seq: BuildEditState[] = ['solid', 'door', 'window', 'arch'];
    return seq[(seq.indexOf(current) + 1) % seq.length];
  }
  if (piece === 'floor' || piece === 'roof') {
    const seq: BuildEditState[] = ['solid', 'half', 'quarter'];
    return seq[(seq.indexOf(current) + 1) % seq.length];
  }
  if (piece === 'ramp') {
    const seq: BuildEditState[] = ['solid', 'flipped', 'half'];
    return seq[(seq.indexOf(current) + 1) % seq.length];
  }
  return 'solid';
}

export function getBuildEditLabel(piece: BuildPieceType, state: BuildEditState): string {
  if (state === 'solid') return 'Solid';
  if (piece === 'wall') {
    if (state === 'door') return 'Doorway';
    if (state === 'window') return 'Window';
    if (state === 'arch') return 'Low Wall';
  }
  if (piece === 'ramp') {
    if (state === 'flipped') return 'Flipped Ramp';
    if (state === 'half') return 'Half Ramp';
  }
  if (state === 'half') return 'Half Tile';
  if (state === 'quarter') return 'Corner Tile';
  return state;
}

export function applyEliminationSiphon(
  health: number,
  shield: number,
  siphonAmount = 25
): { health: number; shield: number } {
  const missingHealth = Math.max(0, 100 - health);
  const healGain = Math.min(siphonAmount, missingHealth);
  const nextHealth = health + healGain;
  const leftover = siphonAmount - healGain;
  const nextShield = Math.min(100, shield + leftover);
  return { health: nextHealth, shield: nextShield };
}

export const MYTHIC_WEAPON_IDS: WeaponId[] = [
  'shockwave_hammer',
  'midas_drum_gun',
  'sky_scar',
  'ocean_burst_ar',
  'kit_charge_shotgun',
  'infinity_blade',
];

export const EXOTIC_WEAPON_IDS: WeaponId[] = [
  'boom_sniper',
  'the_dub',
  'shadow_tracker',
  'hop_rock_dualies',
  'chug_cannon',
  'icy_grappler',
];

export function isBossOnlyMythic(id: WeaponId): boolean {
  return Boolean(WEAPON_DEFS[id]?.isBossOnly);
}

export function isExoticWeapon(id: WeaponId): boolean {
  return Boolean(WEAPON_DEFS[id]?.isExotic);
}

export const FLOOR_WEAPON_POOL: WeaponId[] = [
  'pistol',
  'revolver',
  'flint_knock',
  'smg',
  'suppressed_smg',
  'drum_gun',
  'pump_shotgun',
  'tactical_shotgun',
  'assault_rifle',
  'burst_ar',
  'hunting_rifle',
  'boogie_bomb',
  'shockwave_grenade',
];

export const CHEST_WEAPON_POOL: WeaponId[] = [
  'assault_rifle',
  'burst_ar',
  'pump_shotgun',
  'tactical_shotgun',
  'heavy_shotgun',
  'smg',
  'suppressed_smg',
  'drum_gun',
  'minigun',
  'revolver',
  'flint_knock',
  'pistol',
  'hunting_rifle',
  'bolt_sniper',
  'heavy_sniper',
  'rocket_launcher',
  'grenade_launcher',
  'boogie_bomb',
  'shockwave_grenade',
  'double_barrel',
  'thermal_ar',
  'grappler',
  // Ultra-rare Exotics (NO Mythics — Mythics are strictly boss-only!)
  'boom_sniper',
  'the_dub',
  'shadow_tracker',
  'hop_rock_dualies',
  'chug_cannon',
  'icy_grappler',
];

export const SUPPLY_DROP_WEAPON_POOL: WeaponId[] = [
  'assault_rifle',
  'heavy_shotgun',
  'bolt_sniper',
  'heavy_sniper',
  'rocket_launcher',
  'grenade_launcher',
  'drum_gun',
  'minigun',
  'pump_shotgun',
  'boogie_bomb',
  'double_barrel',
  'thermal_ar',
  'grappler',
  // High-tier Exotic jackpots (ZERO Mythics!)
  'boom_sniper',
  'the_dub',
  'shadow_tracker',
  'hop_rock_dualies',
  'chug_cannon',
  'icy_grappler',
];

/**
 * Natural floor loot spawns are intentionally sparser (~56% populated, ~48% of those weapons)
 * so players loot buildings and chests rather than tripping over guns everywhere.
 */
export function shouldSpawnNaturalFloorDrop(rng: () => number = Math.random): boolean {
  return rng() < 0.56;
}

export function rollNaturalFloorLootCategory(rng: () => number = Math.random): 'weapon' | 'consumable' | 'ammo' {
  const r = rng();
  if (r < 0.48) return 'weapon';
  if (r < 0.78) return 'consumable';
  return 'ammo';
}

/** Floor weapons never drop as Legendary; mostly Common/Uncommon with rare Epic finds. */
export function rollFloorWeaponRarity(rng: () => number = Math.random): Rarity {
  const r = rng();
  if (r < 0.58) return 'common';
  if (r < 0.88) return 'uncommon';
  if (r < 0.98) return 'rare';
  return 'epic';
}

/** Chests favor Uncommon/Rare, with Epic uncommon (~14%) and Legendary truly prized (~4%). */
export function rollChestWeaponRarity(rng: () => number = Math.random): Rarity {
  const r = rng();
  if (r < 0.44) return 'uncommon';
  if (r < 0.82) return 'rare';
  if (r < 0.96) return 'epic';
  return 'legendary';
}

/** Supply drops reward high-tier Epic (45%) or Legendary (55%) weapons. */
export function rollSupplyDropWeaponRarity(rng: () => number = Math.random): Rarity {
  return rng() < 0.45 ? 'epic' : 'legendary';
}

export function rollFloorWeaponId(rng: () => number = Math.random): WeaponId {
  const weighted: [WeaponId, number][] = [
    ['pistol', 12],
    ['revolver', 9],
    ['flint_knock', 10],
    ['smg', 11],
    ['suppressed_smg', 10],
    ['drum_gun', 7],
    ['pump_shotgun', 12],
    ['tactical_shotgun', 12],
    ['assault_rifle', 9],
    ['burst_ar', 6],
    ['hunting_rifle', 4],
    ['boogie_bomb', 15],
  ];
  return pickWeightedWeapon(weighted, rng);
}

export function rollChestWeaponId(rng: () => number = Math.random): WeaponId {
  const weighted: [WeaponId, number][] = [
    ['assault_rifle', 11],
    ['burst_ar', 7],
    ['pump_shotgun', 9],
    ['tactical_shotgun', 9],
    ['heavy_shotgun', 6],
    ['smg', 7],
    ['suppressed_smg', 7],
    ['drum_gun', 6],
    ['revolver', 5],
    ['flint_knock', 7],
    ['pistol', 4],
    ['hunting_rifle', 5],
    ['bolt_sniper', 6],
    ['heavy_sniper', 6],
    ['minigun', 4],
    ['grenade_launcher', 4],
    ['rocket_launcher', 4],
    ['boogie_bomb', 9],
    ['shockwave_grenade', 9],
    ['double_barrel', 6],
    ['thermal_ar', 8],
    ['grappler', 8],
    // Very rare Exotic jackpots in chests (ZERO Mythics — Mythics are boss-only!)
    ['boom_sniper', 1],
    ['the_dub', 1],
    ['shadow_tracker', 1],
    ['hop_rock_dualies', 1],
    ['chug_cannon', 1],
    ['icy_grappler', 1],
  ];
  return pickWeightedWeapon(weighted, rng);
}

/** Rolls a chest weapon pairing Exotic IDs strictly with 'exotic' rarity, never Mythic. */
export function rollChestWeaponLoot(rng: () => number = Math.random): { id: WeaponId; rarity: Rarity } {
  const id = rollChestWeaponId(rng);
  if (isExoticWeapon(id)) return { id, rarity: 'exotic' };
  return { id, rarity: rollChestWeaponRarity(rng) };
}

export function rollSupplyDropWeaponId(rng: () => number = Math.random): WeaponId {
  // 20% Exotic jackpot, 40% Rocket Launcher, 40% other high-tier weapons (NEVER Mythics!)
  const r = rng();
  if (r < 0.2) {
    return EXOTIC_WEAPON_IDS[Math.floor(rng() * EXOTIC_WEAPON_IDS.length) % EXOTIC_WEAPON_IDS.length];
  }
  if (r < 0.6) return 'rocket_launcher';
  const others = SUPPLY_DROP_WEAPON_POOL.filter((id) => id !== 'rocket_launcher' && !isExoticWeapon(id));
  return others[Math.floor(rng() * others.length) % others.length];
}

export function rollSupplyDropWeaponLoot(rng: () => number = Math.random): { id: WeaponId; rarity: Rarity } {
  const id = rollSupplyDropWeaponId(rng);
  if (isExoticWeapon(id)) return { id, rarity: 'exotic' };
  return { id, rarity: rollSupplyDropWeaponRarity(rng) };
}

function pickWeightedWeapon(entries: [WeaponId, number][], rng: () => number): WeaponId {
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng() * total;
  for (const [id, w] of entries) {
    roll -= w;
    if (roll <= 0) return id;
  }
  return entries[0][0];
}

/**
 * Flint-Knock Pistol self-knockback launch: blasts the shooter opposite their aim direction.
 * Shooting downward rocket-jumps skyward; shooting forward blasts backward; crouching cancels.
 */
export function computeFlintKnockImpulse(
  aimDirX: number,
  aimDirY: number,
  aimDirZ: number,
  isCrouching: boolean
): { vx: number; vy: number; vz: number; grantFallImmunity: boolean } {
  if (isCrouching) {
    return { vx: 0, vy: 0, vz: 0, grantFallImmunity: false };
  }
  const len = Math.hypot(aimDirX, aimDirY, aimDirZ) || 1;
  const nx = -aimDirX / len;
  const ny = -aimDirY / len;
  const nz = -aimDirZ / len;
  const horizPower = 23.5;
  const vertPower = ny > 0.32 ? 18.0 * ny + 6.5 : ny < -0.32 ? -9.5 : 4.2;
  return {
    vx: nx * horizPower,
    vy: vertPower,
    vz: nz * horizPower,
    grantFallImmunity: true,
  };
}

/**
 * RPG Rocket-Jump impulse when detonating near the shooter's own feet.
 * Grants a huge vertical launch and caps self-damage so rocket jumping is safe & fun.
 */
export function computeRocketJumpImpulse(
  actorX: number,
  actorY: number,
  actorZ: number,
  expX: number,
  expY: number,
  expZ: number,
  splashRadius: number
): { hit: boolean; vx: number; vy: number; vz: number; selfDamage: number } {
  const dx = actorX - expX;
  const dy = actorY + 0.85 - expY;
  const dz = actorZ - expZ;
  const dist = Math.hypot(dx, dy, dz);
  if (dist > splashRadius) {
    return { hit: false, vx: 0, vy: 0, vz: 0, selfDamage: 0 };
  }
  const falloff = 1 - (dist / Math.max(0.1, splashRadius)) * 0.45;
  const horizLen = Math.hypot(dx, dz) || 1;
  const horizBoost = 25.0 * falloff;
  return {
    hit: true,
    vx: (dx / horizLen) * horizBoost,
    vy: 28.0 + 16.0 * falloff,
    vz: (dz / horizLen) * horizBoost,
    selfDamage: Math.max(12, Math.round(16 * falloff)),
  };
}

/**
 * Checks whether an airborne actor can mount onto the top of a flying RPG rocket for Rocket Riding.
 */
export function checkRocketRideMount(
  actorX: number,
  actorY: number,
  actorZ: number,
  actorVy: number,
  rocketX: number,
  rocketY: number,
  rocketZ: number
): boolean {
  if (actorVy > 5.2) return false;
  const horizDist = Math.hypot(actorX - rocketX, actorZ - rocketZ);
  if (horizDist > 1.25) return false;
  const dy = actorY - rocketY;
  return dy >= -0.65 && dy <= 1.35;
}

export interface MatchSummaryInput {
  victory: boolean;
  placement: number;
  totalPlayers: number;
  eliminations: number;
  matchTime: number;
  damageDealt: number;
  shotsFired: number;
  shotsHit: number;
  headshots: number;
  chestsOpened: number;
  structuresBuilt: number;
  materialsGathered: number;
}

export interface MatchSummaryResult {
  accuracyPct: number;
  xpEarned: number;
  rankGrade: 'S+' | 'S' | 'A' | 'B' | 'C';
}

export function computeMatchSummary(input: MatchSummaryInput): MatchSummaryResult {
  const accuracyPct =
    input.shotsFired > 0 ? Math.min(100, Math.round((input.shotsHit / input.shotsFired) * 100)) : 0;

  const placementBonus = input.victory
    ? 500
    : Math.max(25, Math.round((1 - (input.placement - 1) / Math.max(1, input.totalPlayers)) * 300));
  const elimXp = input.eliminations * 120;
  const dmgXp = Math.round(input.damageDealt * 0.25);
  const survXp = Math.round(input.matchTime * 1.5);
  const utilXp = input.chestsOpened * 35 + input.structuresBuilt * 10 + Math.round(input.materialsGathered * 0.2);
  const xpEarned = placementBonus + elimXp + dmgXp + survXp + utilXp;

  let rankGrade: MatchSummaryResult['rankGrade'] = 'C';
  if (input.victory && (input.eliminations >= 5 || input.damageDealt >= 600)) {
    rankGrade = 'S+';
  } else if (input.victory || (input.placement <= 3 && input.eliminations >= 4)) {
    rankGrade = 'S';
  } else if (input.placement <= 8 || input.eliminations >= 3) {
    rankGrade = 'A';
  } else if (input.placement <= 16 || input.eliminations >= 1) {
    rankGrade = 'B';
  }

  return { accuracyPct, xpEarned, rankGrade };
}

/**
 * Rotates camera yaw smoothly when solo players hold Left/Right arrow keys.
 * ArrowLeft turns left (+yaw), ArrowRight turns right (-yaw), matching mouse look.
 */
export function stepYawWithArrows(
  yaw: number,
  leftPressed: boolean,
  rightPressed: boolean,
  dt: number,
  sensitivity: number,
  isScoped: boolean
): number {
  const dir = (leftPressed ? 1 : 0) - (rightPressed ? 1 : 0);
  if (dir === 0 || dt <= 0) return yaw;
  const clampedSens = Math.max(0.5, Math.min(2.5, sensitivity));
  const turnRate = 3.4 * clampedSens * (isScoped ? 0.42 : 1.0);
  return yaw + dir * turnRate * dt;
}

/**
 * Tilts camera pitch smoothly when solo players hold Up/Down arrow keys.
 * ArrowUp tilts up (decreases pitch), ArrowDown tilts down (increases pitch).
 */
export function stepPitchWithArrows(
  pitch: number,
  upPressed: boolean,
  downPressed: boolean,
  dt: number,
  sensitivity: number,
  isScoped: boolean
): number {
  const dir = (downPressed ? 1 : 0) - (upPressed ? 1 : 0);
  if (dir === 0 || dt <= 0) return pitch;
  const clampedSens = Math.max(0.5, Math.min(2.5, sensitivity));
  const pitchRate = 2.4 * clampedSens * (isScoped ? 0.42 : 1.0);
  const next = pitch + dir * pitchRate * dt;
  return Math.max(-0.95, Math.min(1.05, next));
}

/**
 * Schedules a bot's Battle Bus jump slot inside [0.06, 0.76] so bots visibly eject
 * soon after the bus crosses onto the island and continue steadily across the map.
 */
export function computeBotDropProgress(index: number, totalBots: number): number {
  const safeTotal = Math.max(1, totalBots);
  const baseFrac = (index + 0.5) / safeTotal;
  const goldenJitter = ((index * 0.6180339887) % 1) * 0.12 - 0.06;
  const raw = 0.06 + baseFrac * 0.7 + goldenJitter;
  return Math.max(0.06, Math.min(0.76, raw));
}

export const ARENA_HALF_SIZE = 40;
export const ARENA_FLOOR_Y = 0;

export interface ArenaWallEntry {
  kind: 'weapon' | 'consumable';
  id: WeaponId | ConsumableId;
  rarity: Rarity;
  label: string;
}

/**
 * All 21 usable (non-pickaxe) weapons plus 3 signature consumables arranged
 * in a clean 2x12 grid (24 slots) on the 1v1 Arena's giant clickable Weapon Wall.
 */
export const ARENA_WEAPON_WALL_ENTRIES: ArenaWallEntry[] = [
  // Row 1 (12): Rifles, Shotguns, SMGs & Drum Gun
  { kind: 'weapon', id: 'assault_rifle', rarity: 'legendary', label: 'SCAR' },
  { kind: 'weapon', id: 'burst_ar', rarity: 'rare', label: 'BURST' },
  { kind: 'weapon', id: 'thermal_ar', rarity: 'legendary', label: 'THERMAL' },
  { kind: 'weapon', id: 'pump_shotgun', rarity: 'epic', label: 'PUMP' },
  { kind: 'weapon', id: 'tactical_shotgun', rarity: 'rare', label: 'TAC SHOT' },
  { kind: 'weapon', id: 'heavy_shotgun', rarity: 'legendary', label: 'HVY SHOT' },
  { kind: 'weapon', id: 'double_barrel', rarity: 'legendary', label: 'DBL BRL' },
  { kind: 'weapon', id: 'smg', rarity: 'rare', label: 'SMG' },
  { kind: 'weapon', id: 'suppressed_smg', rarity: 'rare', label: 'SUPP SMG' },
  { kind: 'weapon', id: 'drum_gun', rarity: 'rare', label: 'DRUM GUN' },
  { kind: 'weapon', id: 'minigun', rarity: 'legendary', label: 'MINIGUN' },
  { kind: 'weapon', id: 'pistol', rarity: 'uncommon', label: 'PISTOL' },
  // Row 2 (12): Snipers, Launchers, Specials & Healing
  { kind: 'weapon', id: 'revolver', rarity: 'rare', label: 'REVOLVER' },
  { kind: 'weapon', id: 'flint_knock', rarity: 'uncommon', label: 'FLINT' },
  { kind: 'weapon', id: 'grappler', rarity: 'epic', label: 'GRAPPLER' },
  { kind: 'weapon', id: 'hunting_rifle', rarity: 'rare', label: 'HUNTING' },
  { kind: 'weapon', id: 'bolt_sniper', rarity: 'legendary', label: 'BOLT SNP' },
  { kind: 'weapon', id: 'heavy_sniper', rarity: 'legendary', label: 'HVY SNP' },
  { kind: 'weapon', id: 'rocket_launcher', rarity: 'legendary', label: 'RPG' },
  { kind: 'weapon', id: 'grenade_launcher', rarity: 'epic', label: 'GRENADE' },
  { kind: 'weapon', id: 'boogie_bomb', rarity: 'rare', label: 'BOOGIE' },
  { kind: 'weapon', id: 'shockwave_grenade', rarity: 'epic', label: 'SHOCKWAVE' },
  { kind: 'consumable', id: 'small_shield', rarity: 'uncommon', label: 'MINIS' },
  { kind: 'consumable', id: 'chug_jug', rarity: 'legendary', label: 'CHUG JUG' },
  // Row 3 (12): 6 Boss-Only Mythics + 6 Ultra-Rare Exotics
  { kind: 'weapon', id: 'shockwave_hammer', rarity: 'mythic', label: 'HAMMER ∞' },
  { kind: 'weapon', id: 'infinity_blade', rarity: 'mythic', label: 'BLADE ∞' },
  { kind: 'weapon', id: 'midas_drum_gun', rarity: 'mythic', label: 'MIDAS DRUM' },
  { kind: 'weapon', id: 'sky_scar', rarity: 'mythic', label: 'SKY SCAR' },
  { kind: 'weapon', id: 'ocean_burst_ar', rarity: 'mythic', label: 'OCEAN AR' },
  { kind: 'weapon', id: 'kit_charge_shotgun', rarity: 'mythic', label: 'KIT SHOT' },
  { kind: 'weapon', id: 'boom_sniper', rarity: 'exotic', label: 'BOOM SNP' },
  { kind: 'weapon', id: 'the_dub', rarity: 'exotic', label: 'THE DUB' },
  { kind: 'weapon', id: 'shadow_tracker', rarity: 'exotic', label: 'TRACKER' },
  { kind: 'weapon', id: 'hop_rock_dualies', rarity: 'exotic', label: 'DUALIES' },
  { kind: 'weapon', id: 'chug_cannon', rarity: 'exotic', label: 'CHUG CAN' },
  { kind: 'weapon', id: 'icy_grappler', rarity: 'exotic', label: 'ICE GRPL' },
];

export function canDropSlotItem(item: InventoryItem | null): boolean {
  if (!item) return false;
  if (item.kind === 'weapon' && item.id === 'pickaxe') return false;
  return true;
}

export function computeDropPosition(
  x: number,
  y: number,
  z: number,
  yaw: number,
  dist = 2.2
): { x: number; y: number; z: number } {
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  return {
    x: x + fwdX * dist,
    y: y + 0.15,
    z: z + fwdZ * dist,
  };
}

export const DUO_REVIVE_DURATION = 1.8;
export const DUO_BLEEDOUT_SECONDS = 30;
export const DUO_REVIVE_HEALTH = 40;
export const DUO_REVIVE_RANGE = 3.0;

export interface DownedTickResult {
  downed: boolean;
  bleedOut: number;
  reviveProgress: number;
  health: number;
  revived: boolean;
  bledOut: boolean;
}

/**
 * Advances a downed (DBNO) Duos teammate's bleed-out and revive timer.
 * Holding revive pauses bleed-out and restores the player at 40 HP once completed.
 */
export function stepDownedState(
  state: { downed: boolean; bleedOut: number; reviveProgress: number; health: number },
  beingRevived: boolean,
  dt: number,
  reviveDuration = DUO_REVIVE_DURATION
): DownedTickResult {
  if (!state.downed) {
    return {
      downed: false,
      bleedOut: 0,
      reviveProgress: 0,
      health: state.health,
      revived: false,
      bledOut: false,
    };
  }
  const safeDt = Math.max(0, dt);
  if (beingRevived) {
    const nextRevive = state.reviveProgress + safeDt;
    if (nextRevive >= reviveDuration) {
      return {
        downed: false,
        bleedOut: 0,
        reviveProgress: 0,
        health: DUO_REVIVE_HEALTH,
        revived: true,
        bledOut: false,
      };
    }
    return {
      downed: true,
      bleedOut: state.bleedOut,
      reviveProgress: nextRevive,
      health: Math.max(1, state.health),
      revived: false,
      bledOut: false,
    };
  }

  const nextRevive = Math.max(0, state.reviveProgress - safeDt * 1.4);
  const nextBleed = Math.max(0, state.bleedOut - safeDt);
  if (nextBleed <= 0) {
    return {
      downed: false,
      bleedOut: 0,
      reviveProgress: 0,
      health: 0,
      revived: false,
      bledOut: true,
    };
  }
  return {
    downed: true,
    bleedOut: nextBleed,
    reviveProgress: nextRevive,
    health: Math.max(1, Math.ceil((nextBleed / DUO_BLEEDOUT_SECONDS) * 100)),
    revived: false,
    bledOut: false,
  };
}

/**
 * Returns camera pitch/yaw recoil kick in radians for a fired weapon.
 * Negative pitchKick raises the camera aim upward smoothly; ADS/scoped cuts kick by ~40%.
 */
export function computeWeaponRecoilKick(
  weaponId: WeaponId,
  isAiming: boolean,
  rng: () => number = Math.random
): { pitchKick: number; yawKick: number } {
  const def = WEAPON_DEFS[weaponId];
  let pitchMag = 0.012;
  let yawMag = 0.004;
  if (def.category === 'shotgun') {
    pitchMag = weaponId === 'double_barrel' || weaponId === 'the_dub' ? 0.068 : weaponId === 'kit_charge_shotgun' ? 0.06 : weaponId === 'pump_shotgun' ? 0.052 : 0.036;
    yawMag = 0.014;
  } else if (def.category === 'sniper') {
    pitchMag = weaponId === 'heavy_sniper' ? 0.075 : weaponId === 'boom_sniper' ? 0.056 : 0.048;
    yawMag = 0.01;
  } else if (def.category === 'launcher') {
    pitchMag = weaponId === 'rocket_launcher' ? 0.058 : weaponId === 'chug_cannon' ? 0.024 : 0.035;
    yawMag = 0.012;
  } else if (def.category === 'rifle') {
    pitchMag = weaponId === 'thermal_ar' || weaponId === 'ocean_burst_ar' ? 0.022 : weaponId === 'burst_ar' ? 0.019 : weaponId === 'sky_scar' ? 0.013 : 0.015;
    yawMag = 0.008;
  } else if (def.category === 'smg') {
    pitchMag = weaponId === 'minigun' ? 0.01 : weaponId === 'drum_gun' || weaponId === 'midas_drum_gun' ? 0.013 : 0.009;
    yawMag = 0.007;
  } else if (def.category === 'pistol') {
    pitchMag = weaponId === 'flint_knock' ? 0.064 : weaponId === 'hop_rock_dualies' ? 0.028 : weaponId === 'revolver' ? 0.034 : 0.014;
    yawMag = 0.008;
  } else {
    return { pitchKick: 0, yawKick: 0 };
  }
  const adsMult = isAiming ? 0.62 : 1.0;
  const jitter = (rng() - 0.5) * 2;
  return {
    pitchKick: -pitchMag * adsMult,
    yawKick: jitter * yawMag * adsMult,
  };
}

/**
 * Exponentially decays transient camera recoil offsets back to 0.
 */
export function decayRecoil(
  pitchRecoil: number,
  yawRecoil: number,
  dt: number,
  recoveryRate = 11.5
): { pitchRecoil: number; yawRecoil: number } {
  const factor = Math.exp(-Math.max(0, dt) * recoveryRate);
  const nextPitch = Math.abs(pitchRecoil * factor) < 0.0002 ? 0 : pitchRecoil * factor;
  const nextYaw = Math.abs(yawRecoil * factor) < 0.0002 ? 0 : yawRecoil * factor;
  return { pitchRecoil: nextPitch, yawRecoil: nextYaw };
}

/**
 * Computes smooth Grappler reel velocity along a taut rope toward (targetX, targetY, targetZ)
 * with slight upward arc lift so the player clears ledges and builds cleanly.
 */
export function computeGrapplePullVelocity(
  playerX: number,
  playerY: number,
  playerZ: number,
  targetX: number,
  targetY: number,
  targetZ: number,
  pullSpeed = 40
): { vx: number; vy: number; vz: number; dist: number; arrived: boolean } {
  const dx = targetX - playerX;
  const dy = targetY + 0.6 - playerY;
  const dz = targetZ - playerZ;
  const dist = Math.hypot(dx, dy, dz);
  if (dist <= 2.35) {
    // Vault upward slightly on arrival so players crest roofs instead of smacking the edge
    const horiz = Math.hypot(dx, dz) || 1;
    return {
      vx: (dx / horiz) * 11,
      vy: 9.5,
      vz: (dz / horiz) * 11,
      dist,
      arrived: true,
    };
  }
  const nx = dx / dist;
  const ny = dy / dist;
  const nz = dz / dist;
  // Subtle upward arc lift early in the reel
  const arcLift = Math.min(8.5, Math.max(2.0, dist * 0.24));
  return {
    vx: nx * pullSpeed,
    vy: Math.max(ny * pullSpeed + arcLift, 7.5),
    vz: nz * pullSpeed,
    dist,
    arrived: false,
  };
}

export function resolveKeybindCode(
  keybinds: Partial<KeybindMap> | undefined,
  action: KeybindAction
): string {
  return keybinds?.[action] || DEFAULT_KEYBINDS[action];
}

export function formatKeyCodeLabel(code: string): string {
  if (!code) return '?';
  if (code.startsWith('Key')) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'SPACE';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'AltLeft' || code === 'AltRight') return 'ALT';
  if (code === 'Backspace') return 'BKSP';
  if (code === 'Backquote') return '~';
  if (code === 'Tab') return 'TAB';
  if (code === 'CapsLock') return 'CAPS';
  if (code.startsWith('Arrow')) return code.slice(5).toUpperCase();
  return code.toUpperCase();
}

export interface BotDifficultyProfile {
  id: BotDifficulty;
  label: string;
  description: string;
  accuracyMult: number;
  turnRateMult: number;
  fireCooldownMult: number;
  buildCooldownMult: number;
  reactionMult: number;
  flankChance: number;
}

export const BOT_DIFFICULTY_PROFILES: Record<BotDifficulty, BotDifficultyProfile> = {
  casual: {
    id: 'casual',
    label: 'Casual',
    description: 'Relaxed fights, slower reactions',
    accuracyMult: 0.72,
    turnRateMult: 0.78,
    fireCooldownMult: 1.38,
    buildCooldownMult: 1.55,
    reactionMult: 1.4,
    flankChance: 0.3,
  },
  sweat: {
    id: 'sweat',
    label: 'Sweat',
    description: 'Balanced tactical bots & builders',
    accuracyMult: 1.0,
    turnRateMult: 1.0,
    fireCooldownMult: 1.0,
    buildCooldownMult: 1.0,
    reactionMult: 1.0,
    flankChance: 0.6,
  },
  pro: {
    id: 'pro',
    label: 'Pro',
    description: 'Fast crankers, sharp high-HP aim',
    accuracyMult: 1.24,
    turnRateMult: 1.32,
    fireCooldownMult: 0.76,
    buildCooldownMult: 0.68,
    reactionMult: 0.68,
    flankChance: 0.88,
  },
};

export interface GameModeMeta {
  id: GameMode;
  name: string;
  shortName: string;
  badge: string;
  description: string;
  accent: string;
  usesIsland: boolean;
}

export const GAME_MODE_LIST: GameModeMeta[] = [
  {
    id: 'island',
    name: 'Battle Royale',
    shortName: 'Royale',
    badge: '42 PLAYERS',
    description: 'Classic, Canyon, or Frostbite Isle · Last squad standing',
    accent: '#facc15',
    usesIsland: true,
  },
  {
    id: 'arena_1v1',
    name: '1v1 Arena',
    shortName: '1v1',
    badge: 'DUEL',
    description: 'Build-fight platform · Full weapon wall',
    accent: '#38bdf8',
    usesIsland: false,
  },
  {
    id: 'zone_wars',
    name: 'Zone Wars',
    shortName: 'Zone Wars',
    badge: '12 PLAYERS',
    description: 'Fast moving endgame storm · Stacked loadout',
    accent: '#a855f7',
    usesIsland: true,
  },
  {
    id: 'team_rumble',
    name: 'Team Rumble',
    shortName: 'Rumble',
    badge: '10v10 TDM',
    description: 'Respawn skydives · First team to 30 elims',
    accent: '#ef4444',
    usesIsland: true,
  },
  {
    id: 'gun_game',
    name: 'Gun Game',
    shortName: 'Gun Game',
    badge: '12 TIERS',
    description: 'New weapon every elim · Finish the ladder to win',
    accent: '#fb923c',
    usesIsland: true,
  },
  {
    id: 'sandbox',
    name: 'Free-Build Sandbox',
    shortName: 'Sandbox',
    badge: 'UNLIMITED',
    description: 'No storm · Infinite mats · Spawn target bots',
    accent: '#4ade80',
    usesIsland: true,
  },
];

export const TEAM_RUMBLE_GOAL = 30;

export const GUN_GAME_LADDER: WeaponId[] = [
  'assault_rifle',
  'burst_ar',
  'tactical_shotgun',
  'pump_shotgun',
  'smg',
  'suppressed_smg',
  'heavy_shotgun',
  'revolver',
  'drum_gun',
  'bolt_sniper',
  'rocket_launcher',
  'flint_knock',
];

export const REBOOT_VAN_HOLD_SECONDS = 3.0;
export const REBOOT_VAN_RANGE = 4.6;
export const REBOOT_VAN_SPOTS: Record<IslandMapId, { x: number; z: number; name: string }[]> = {
  classic: [
    { x: 18, z: -12, name: 'Dusty Depot' },
    { x: -195, z: -175, name: 'Tilted Towers' },
    { x: 165, z: 165, name: 'Retail Row' },
    { x: -210, z: 170, name: 'Greasy Grove' },
    { x: 15, z: -225, name: 'Pleasant Park' },
  ],
  canyon: [
    { x: 12, z: 14, name: 'Cinder Yard' },
    { x: -175, z: -145, name: 'Sunburst Spire' },
    { x: 185, z: -45, name: 'Ironworks' },
    { x: -140, z: 165, name: 'Mirage Oasis' },
    { x: 185, z: 170, name: 'Salt Flats' },
  ],
  frostbite: [
    { x: -12, z: -178, name: 'Frosty Peaks' },
    { x: -195, z: 22, name: 'Glacier Fort' },
    { x: 185, z: 18, name: 'Timber Pines' },
    { x: -24, z: 196, name: 'Frozen Harbor' },
  ],
};

export interface BossVaultSpot {
  bossName: string;
  bossSkin: SkinId;
  bossWeapon: WeaponId;
  bonusMythic: WeaponId;
  extraMythic?: WeaponId;
  bossX: number;
  bossZ: number;
  vaultX: number;
  vaultZ: number;
  vaultRotY: number;
  poiName: string;
}

export const BOSS_VAULT_SPOTS: Record<IslandMapId, BossVaultSpot> = {
  classic: {
    bossName: 'IRON MIDAS',
    bossSkin: 'midas',
    bossWeapon: 'midas_drum_gun',
    bonusMythic: 'shockwave_hammer',
    extraMythic: 'sky_scar',
    bossX: 52,
    bossZ: -26,
    vaultX: 58,
    vaultZ: -38,
    vaultRotY: 0,
    poiName: 'Dusty Depot',
  },
  canyon: {
    bossName: 'SPARTAN KRATOS',
    bossSkin: 'kratos',
    bossWeapon: 'infinity_blade',
    bonusMythic: 'shockwave_hammer',
    extraMythic: 'ocean_burst_ar',
    bossX: 25,
    bossZ: 18,
    vaultX: 46,
    vaultZ: 10,
    vaultRotY: -Math.PI / 2,
    poiName: 'Cinder Yard',
  },
  frostbite: {
    bossName: 'MEOWSCLES PRIME',
    bossSkin: 'meowscles',
    bossWeapon: 'shockwave_hammer',
    bonusMythic: 'kit_charge_shotgun',
    extraMythic: 'infinity_blade',
    bossX: -232,
    bossZ: -12,
    vaultX: -252,
    vaultZ: -15,
    vaultRotY: Math.PI / 2,
    poiName: 'Glacier Fort',
  },
};

/**
 * Pure impulse helper for Shockwave Grenade launches.
 * Strong directional dash-knockback + upward lift + fall-damage immunity.
 * Uses optional fallbackDir when detonating straight beneath an actor so it still dashes forward!
 */
export function computeShockwaveImpulse(
  actorX: number,
  actorY: number,
  actorZ: number,
  blastX: number,
  blastY: number,
  blastZ: number,
  radius: number = 11.5,
  fallbackDirX = 0,
  fallbackDirZ = 0
): { hit: boolean; vx: number; vy: number; vz: number; grantFallImmunity: boolean } {
  const dx = actorX - blastX;
  const dy = actorY + 0.9 - blastY;
  const dz = actorZ - blastZ;
  const dist = Math.hypot(dx, dy, dz);
  if (dist > radius) {
    return { hit: false, vx: 0, vy: 0, vz: 0, grantFallImmunity: false };
  }
  const strength = 1 - (dist / radius) * 0.45;
  const hLen = Math.hypot(dx, dz);
  let nx = 0;
  let nz = 0;
  if (hLen > 0.28) {
    nx = dx / hLen;
    nz = dz / hLen;
  } else {
    const fLen = Math.hypot(fallbackDirX, fallbackDirZ);
    if (fLen > 0.05) {
      nx = fallbackDirX / fLen;
      nz = fallbackDirZ / fLen;
    }
  }
  const hBoost = Math.hypot(nx, nz) > 0.05 ? 36.0 * strength : 0;
  const vBoost = 22.5 * strength + 8.5;
  return {
    hit: true,
    vx: nx * hBoost,
    vy: vBoost,
    vz: nz * hBoost,
    grantFallImmunity: true,
  };
}

/**
 * Pure impulse & damage helper for the Mythic Shockwave Hammer slam (infinite uses!).
 */
export function computeHammerSlamImpulse(
  actorX: number,
  actorY: number,
  actorZ: number,
  slamX: number,
  slamY: number,
  slamZ: number,
  radius: number = 13.5
): { hit: boolean; damage: number; vx: number; vy: number; vz: number; grantFallImmunity: boolean } {
  const dx = actorX - slamX;
  const dy = actorY + 0.9 - slamY;
  const dz = actorZ - slamZ;
  const dist = Math.hypot(dx, dy, dz);
  if (dist > radius) {
    return { hit: false, damage: 0, vx: 0, vy: 0, vz: 0, grantFallImmunity: false };
  }
  const strength = 1 - (dist / radius) * 0.4;
  const hLen = Math.hypot(dx, dz);
  const nx = hLen > 0.08 ? dx / hLen : 0;
  const nz = hLen > 0.08 ? dz / hLen : 0;
  return {
    hit: true,
    damage: Math.round(115 * (1 - (dist / radius) * 0.25)),
    vx: nx * 42.0 * strength,
    vy: 21.5 * strength + 9.0,
    vz: nz * 42.0 * strength,
    grantFallImmunity: true,
  };
}

/**
 * Pure heal helper for Exotic Chug Cannon splashes: heals HP up to 100 first, overflowing into Shield.
 */
export function computeChugSplashHeal(
  health: number,
  shield: number,
  amount: number = 35
): { health: number; shield: number; gained: number } {
  const hpRoom = Math.max(0, 100 - health);
  const hpAdd = Math.min(hpRoom, amount);
  const overflow = amount - hpAdd;
  const shRoom = Math.max(0, 100 - shield);
  const shAdd = Math.min(shRoom, overflow);
  return {
    health: Math.round(health + hpAdd),
    shield: Math.round(shield + shAdd),
    gained: Math.round(hpAdd + shAdd),
  };
}

export interface AimAssistTarget {
  x: number;
  y: number;
  z: number;
}

/**
 * Pure controller aim assist: applies subtle sticky slowdown near targets and gentle
 * rotational pull when aiming toward an enemy within the assist cone.
 */
export function applyControllerAimAssist(params: {
  lookRight: number;
  lookDown: number;
  yaw: number;
  pitch: number;
  originX: number;
  originY: number;
  originZ: number;
  targets: AimAssistTarget[];
  isAiming: boolean;
  dt: number;
  enabled: boolean;
}): { lookRight: number; lookDown: number; yawPull: number; pitchPull: number; lockedTarget: boolean } {
  const { lookRight, lookDown, yaw, pitch, originX, originY, originZ, targets, isAiming, dt, enabled } = params;
  if (!enabled || targets.length === 0) {
    return { lookRight, lookDown, yawPull: 0, pitchPull: 0, lockedTarget: false };
  }

  // Forward direction from yaw/pitch matching Three.js camera (-sin(yaw)*cos(pitch), -sin(pitch), -cos(yaw)*cos(pitch))
  const cosP = Math.cos(pitch);
  const fx = -Math.sin(yaw) * cosP;
  const fy = -Math.sin(pitch);
  const fz = -Math.cos(yaw) * cosP;

  const coneRad = isAiming ? 0.24 : 0.16;
  const maxDist = isAiming ? 78 : 52;
  let bestAngle = coneRad;
  let bestTarget: AimAssistTarget | null = null;
  let bestDx = 0;
  let bestDy = 0;
  let bestDz = 0;

  for (const t of targets) {
    const dx = t.x - originX;
    const dy = t.y - originY;
    const dz = t.z - originZ;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 1.2 || dist > maxDist) continue;
    const dot = (dx * fx + dy * fy + dz * fz) / dist;
    const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
    if (angle < bestAngle) {
      bestAngle = angle;
      bestTarget = t;
      bestDx = dx;
      bestDy = dy;
      bestDz = dz;
    }
  }

  if (!bestTarget) {
    return { lookRight, lookDown, yawPull: 0, pitchPull: 0, lockedTarget: false };
  }

  const closeness = 1 - bestAngle / coneRad;
  // Sticky friction slows down right-stick speed over target
  const friction = 1 - (isAiming ? 0.42 : 0.26) * closeness;

  // Gentle rotational magnetism (stronger while ADS or actively moving stick)
  const targetYaw = Math.atan2(-bestDx, -bestDz);
  let dyaw = targetYaw - yaw;
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;

  const hDist = Math.max(0.01, Math.hypot(bestDx, bestDz));
  const targetPitch = -Math.atan2(bestDy, hDist);
  const dpitch = targetPitch - pitch;

  const stickActive = Math.hypot(lookRight, lookDown) > 0.08;
  const pullStrength = (isAiming ? 3.8 : stickActive ? 2.2 : 0.9) * Math.max(0.25, closeness);
  const maxStep = (isAiming ? 1.25 : 0.72) * dt;
  const yawPull = Math.max(-maxStep, Math.min(maxStep, dyaw * Math.min(1, pullStrength * dt)));
  const pitchPull = Math.max(-maxStep * 0.75, Math.min(maxStep * 0.75, dpitch * Math.min(1, pullStrength * dt)));

  return {
    lookRight: lookRight * friction,
    lookDown: lookDown * friction,
    yawPull,
    pitchPull,
    lockedTarget: true,
  };
}

/**
 * Computes the nearest point inside the target safe zone circle from a player position.
 * Returns active: false if the player is already safely inside the target circle.
 */
export function computeStormGuidePoint(
  playerX: number,
  playerZ: number,
  targetX: number,
  targetZ: number,
  targetRadius: number
): { targetX: number; targetZ: number; distanceM: number; active: boolean } {
  const dx = playerX - targetX;
  const dz = playerZ - targetZ;
  const distFromCenter = Math.hypot(dx, dz);
  if (distFromCenter <= Math.max(0, targetRadius)) {
    return { targetX, targetZ, distanceM: 0, active: false };
  }
  const safeEdgeDist = Math.max(0, targetRadius - 2);
  const nx = dx / Math.max(0.0001, distFromCenter);
  const nz = dz / Math.max(0.0001, distFromCenter);
  return {
    targetX: targetX + nx * safeEdgeDist,
    targetZ: targetZ + nz * safeEdgeDist,
    distanceM: Math.round(distFromCenter - targetRadius),
    active: true,
  };
}

/**
 * Computes the screen-space damage arc angle relative to the player's facing yaw.
 * Returns radians where 0 = ahead (top of screen), +PI/2 = right, -PI/2 = left, ±PI = behind.
 */
export function computeDamageDirectionAngle(
  victimX: number,
  victimZ: number,
  victimYaw: number,
  attackerX: number,
  attackerZ: number
): number {
  const dx = attackerX - victimX;
  const dz = attackerZ - victimZ;
  if (Math.abs(dx) < 0.001 && Math.abs(dz) < 0.001) return Math.PI;
  // Camera forward vector matches (-sin(yaw), -cos(yaw)) in engine.ts
  const fwdX = -Math.sin(victimYaw);
  const fwdZ = -Math.cos(victimYaw);
  const rightX = Math.cos(victimYaw);
  const rightZ = -Math.sin(victimYaw);
  const dotFwd = dx * fwdX + dz * fwdZ;
  const dotRight = dx * rightX + dz * rightZ;
  return Math.atan2(dotRight, dotFwd);
}

/**
 * Returns true when keyboard focus is inside a text input / editable control
 * so gameplay keybinds, emotes, and lobby shortcuts never steal typing input.
 */
export function isTypingTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: unknown; isContentEditable?: unknown; getAttribute?: (name: string) => string | null };
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable === true) return true;
  if (typeof el.getAttribute === 'function') {
    const ce = el.getAttribute('contenteditable');
    if (ce === '' || ce === 'true' || ce === 'plaintext-only') return true;
    if (el.getAttribute('role') === 'textbox') return true;
  }
  return false;
}

export interface LobbySquadMemberInput {
  playerId: string;
  displayName: string;
  skinId: string;
}

export interface LobbySquadSlot {
  slotIndex: 0 | 1 | 2 | 3;
  occupied: boolean;
  playerId: string | null;
  displayName: string;
  skinId: string;
  isLocalPlayer: boolean;
  isHost: boolean;
  isLocalSplitP2: boolean;
}

/**
 * Maps solo, local 2P split-screen, and online lobby rooms (Duos / Trios / Squads)
 * onto the 4 3D lobby pedestals.
 * - Solo: you stand on P1 (slot 0); local split-screen P2 takes slot 1; slots 2-3 are silhouettes.
 * - Online party: host stays on P1 (slot 0), joining players fill P2 (slot 1), P3 (slot 2), P4 (slot 3).
 *   When you join someone else's lobby, you appear right in the P2 slot (or next open slot).
 */
export function computeLobbySquadSlots(params: {
  myPlayerId: string;
  myDisplayName: string;
  mySkinId: string;
  hostId: string | null;
  roomMembers: LobbySquadMemberInput[];
  twoPlayerMode: boolean;
  p2SkinId: string;
  splitPlayerCount?: 1 | 2 | 3 | 4;
  p3SkinId?: string;
  p4SkinId?: string;
}): LobbySquadSlot[] {
  const {
    myPlayerId,
    myDisplayName,
    mySkinId,
    hostId,
    roomMembers,
    twoPlayerMode,
    p2SkinId,
    splitPlayerCount,
    p3SkinId = 'brite_bomber',
    p4SkinId = 'drift',
  } = params;
  const effectiveLocalCount = Math.max(twoPlayerMode ? 2 : 1, splitPlayerCount ?? (twoPlayerMode ? 2 : 1));
  const localExtras = [
    { id: 'local_p2', name: 'Player 2', skin: p2SkinId },
    { id: 'local_p3', name: 'Player 3', skin: p3SkinId },
    { id: 'local_p4', name: 'Player 4', skin: p4SkinId },
  ].slice(0, Math.max(0, effectiveLocalCount - 1));

  const slots: LobbySquadSlot[] = [0, 1, 2, 3].map((i) => ({
    slotIndex: i as 0 | 1 | 2 | 3,
    occupied: false,
    playerId: null,
    displayName: '',
    skinId: 'ramirez',
    isLocalPlayer: false,
    isHost: false,
    isLocalSplitP2: false,
  }));

  if (roomMembers.length > 0) {
    // Place host first at slot 0, then remaining members in join order so joiner takes P2 (slot 1)
    const ordered: LobbySquadMemberInput[] = [];
    const hostMember = hostId ? roomMembers.find((m) => m.playerId === hostId) : undefined;
    if (hostMember) ordered.push(hostMember);
    for (const m of roomMembers) {
      if (hostMember && m.playerId === hostMember.playerId) continue;
      ordered.push(m);
    }
    for (let i = 0; i < Math.min(4, ordered.length); i++) {
      const m = ordered[i];
      const isMe = Boolean(myPlayerId) && m.playerId === myPlayerId;
      slots[i] = {
        slotIndex: i as 0 | 1 | 2 | 3,
        occupied: true,
        playerId: m.playerId,
        displayName: isMe ? myDisplayName : m.displayName,
        skinId: isMe ? mySkinId : m.skinId,
        isLocalPlayer: isMe,
        isHost: i === 0,
        isLocalSplitP2: false,
      };
    }
    for (const ex of localExtras) {
      const openIdx = slots.findIndex((s) => !s.occupied);
      if (openIdx < 0) break;
      slots[openIdx] = {
        slotIndex: openIdx as 0 | 1 | 2 | 3,
        occupied: true,
        playerId: ex.id,
        displayName: ex.name,
        skinId: ex.skin,
        isLocalPlayer: false,
        isHost: false,
        isLocalSplitP2: true,
      };
    }
    return slots;
  }

  // Solo / offline lobby
  slots[0] = {
    slotIndex: 0,
    occupied: true,
    playerId: myPlayerId || 'local_p1',
    displayName: myDisplayName || 'You',
    skinId: mySkinId,
    isLocalPlayer: true,
    isHost: true,
    isLocalSplitP2: false,
  };
  for (let i = 0; i < localExtras.length && i + 1 < 4; i++) {
    const ex = localExtras[i];
    slots[i + 1] = {
      slotIndex: (i + 1) as 0 | 1 | 2 | 3,
      occupied: true,
      playerId: ex.id,
      displayName: ex.name,
      skinId: ex.skin,
      isLocalPlayer: false,
      isHost: false,
      isLocalSplitP2: true,
    };
  }
  return slots;
}

// ---------------------------------------------------------------------------
// Movement Overhaul: Tactical Sprint, Slope-Aware Sliding & Ledge Mantling
// ---------------------------------------------------------------------------

export const STAMINA_MAX = 100;
export const STAMINA_DRAIN_PER_SEC = 19;
export const STAMINA_REGEN_PER_SEC = 28;
export const STAMINA_REGEN_DELAY = 0.72;
export const STAMINA_EXHAUST_RECOVER = 18;

export const RUN_SPEED = 7.1;
export const TACTICAL_SPRINT_SPEED = 11.4;
export const CROUCH_SPEED = 4.0;
export const AIM_SPEED = 4.5;

export const SLIDE_TRIGGER_SPEED = 5.2;
export const SLIDE_ENTRY_BOOST = 16.4;
export const SLIDE_MAX_SPEED = 24.0;
export const SLIDE_MIN_SPEED = 4.2;
export const SLIDE_MAX_DURATION = 3.6;
export const SLIDE_JUMP_VY = 12.2;
export const SLIDE_JUMP_BOOST = 1.38;
export const SLIDE_JUMP_MAX_SPEED = 26.5;
export const SLIDE_JUMP_GRAVITY = 17.2;
export const SLIDE_JUMP_AIR_DRAG = 0.9;

export const MANTLE_MIN_HEIGHT = 0.38;
export const MANTLE_MAX_REACH_Y = 3.55;
export const MANTLE_REACH_DIST = 2.05;
export const MANTLE_DURATION = 0.42;

export interface StaminaStepResult {
  stamina: number;
  regenDelay: number;
  exhausted: boolean;
  isSprinting: boolean;
}

/**
 * Tactical Sprint now has infinite stamina with zero drain or exhaustion lockout.
 */
export function stepStamina(
  _stamina: number,
  _regenDelay: number,
  _exhausted: boolean,
  wantsSprint: boolean,
  isMoving: boolean,
  _dt: number
): StaminaStepResult {
  return {
    stamina: STAMINA_MAX,
    regenDelay: 0,
    exhausted: false,
    isSprinting: wantsSprint && isMoving,
  };
}

export interface SlideStepInput {
  dirX: number;
  dirZ: number;
  speed: number;
  timer: number;
  steerX: number;
  steerZ: number;
  /** Terrain height gradient dH/dX (positive means uphill toward +X) */
  slopeX: number;
  /** Terrain height gradient dH/dZ (positive means uphill toward +Z) */
  slopeZ: number;
  dt: number;
}

export interface SlideStepResult {
  active: boolean;
  dirX: number;
  dirZ: number;
  speed: number;
  timer: number;
  vx: number;
  vz: number;
  /** Negative when sliding downhill, positive when sliding uphill */
  slopeGrade: number;
}

/**
 * Advances a Fortnite-style tactical slide with responsive steering, fast downhill
 * acceleration, and long-lasting flat-ground glide momentum.
 */
export function stepSlidePhysics(input: SlideStepInput): SlideStepResult {
  const safeDt = Math.max(0, Math.min(0.1, input.dt));
  const len = Math.hypot(input.dirX, input.dirZ) || 1;
  let dirX = input.dirX / len;
  let dirZ = input.dirZ / len;

  // Responsive lateral steering while sliding so curves feel fluid
  const steerMag = Math.hypot(input.steerX, input.steerZ);
  if (steerMag > 0.05) {
    const sx = input.steerX / steerMag;
    const sz = input.steerZ / steerMag;
    const steerBlend = 1 - Math.exp(-2.6 * safeDt);
    dirX += (sx - dirX) * steerBlend;
    dirZ += (sz - dirZ) * steerBlend;
    const nLen = Math.hypot(dirX, dirZ) || 1;
    dirX /= nLen;
    dirZ /= nLen;
  }

  // Positive slopeGrade means moving uphill; negative means moving downhill
  const slopeGrade = input.slopeX * dirX + input.slopeZ * dirZ;
  let speed = input.speed;

  if (slopeGrade < -0.04) {
    // Rapid downhill speed build!
    speed += Math.min(1.0, Math.abs(slopeGrade)) * 21.5 * safeDt;
    speed -= 0.85 * safeDt;
  } else if (slopeGrade > 0.04) {
    // Uphill drag cuts the slide short naturally
    speed -= (6.8 + Math.min(1.0, slopeGrade) * 20.0) * safeDt;
  } else {
    // Long-lasting high-speed flat-ground glide
    speed -= 3.6 * safeDt;
  }

  speed = Math.min(SLIDE_MAX_SPEED, Math.max(0, speed));
  const timer = input.timer + safeDt;
  const active = speed >= SLIDE_MIN_SPEED && timer < SLIDE_MAX_DURATION;

  return {
    active,
    dirX,
    dirZ,
    speed,
    timer,
    vx: dirX * speed,
    vz: dirZ * speed,
    slopeGrade,
  };
}

/**
 * Computes explosive horizontal & vertical launch velocity when jumping out of a slide.
 */
export function computeSlideJumpLaunch(
  dirX: number,
  dirZ: number,
  slideSpeed: number
): { vx: number; vz: number; vy: number; launchSpeed: number } {
  const len = Math.hypot(dirX, dirZ) || 1;
  const nx = dirX / len;
  const nz = dirZ / len;
  const launchSpeed = Math.min(
    SLIDE_JUMP_MAX_SPEED,
    Math.max(SLIDE_ENTRY_BOOST * 1.15, slideSpeed * SLIDE_JUMP_BOOST)
  );
  return {
    vx: nx * launchSpeed,
    vz: nz * launchSpeed,
    vy: SLIDE_JUMP_VY,
    launchSpeed,
  };
}

/**
 * Steps airborne horizontal velocity during a slide-jump, preserving high launch momentum
 * with minimal air drag while permitting smooth directional air-steering.
 */
export function stepSlideJumpAir(
  vx: number,
  vz: number,
  steerX: number,
  steerZ: number,
  dt: number
): { vx: number; vz: number; speed: number } {
  const safeDt = Math.max(0, Math.min(0.1, dt));
  const curSpeed = Math.hypot(vx, vz);
  if (curSpeed < 0.05) {
    return { vx, vz, speed: curSpeed };
  }
  let dirX = vx / curSpeed;
  let dirZ = vz / curSpeed;
  const steerMag = Math.hypot(steerX, steerZ);
  if (steerMag > 0.05) {
    const sx = steerX / steerMag;
    const sz = steerZ / steerMag;
    const steerBlend = 1 - Math.exp(-3.2 * safeDt);
    dirX += (sx - dirX) * steerBlend;
    dirZ += (sz - dirZ) * steerBlend;
    const nLen = Math.hypot(dirX, dirZ) || 1;
    dirX /= nLen;
    dirZ /= nLen;
  }
  const nextSpeed = Math.max(TACTICAL_SPRINT_SPEED, curSpeed - SLIDE_JUMP_AIR_DRAG * safeDt);
  return {
    vx: dirX * nextSpeed,
    vz: dirZ * nextSpeed,
    speed: nextSpeed,
  };
}

export interface MantleCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isRamp?: boolean;
}

export interface MantleLedge {
  startX: number;
  startY: number;
  startZ: number;
  ledgeY: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  faceX: number;
  faceZ: number;
}

/**
 * Finds a climbable ledge lip in front of the actor within [MANTLE_MIN_HEIGHT, MANTLE_MAX_REACH_Y].
 * Verifies clear standing headroom above the landing spot so mantling never clips inside roofs/walls.
 */
export function findMantleLedge(params: {
  x: number;
  y: number;
  z: number;
  fwdX: number;
  fwdZ: number;
  radius?: number;
  height?: number;
  colliders: readonly MantleCollider[];
  terrainHeightAt: (x: number, z: number) => number;
}): MantleLedge | null {
  const { x, y, z, colliders, terrainHeightAt } = params;
  const radius = params.radius ?? 0.42;
  const height = params.height ?? 1.75;
  const fLen = Math.hypot(params.fwdX, params.fwdZ);
  if (fLen < 0.05) return null;
  const fwdX = params.fwdX / fLen;
  const fwdZ = params.fwdZ / fLen;

  const probeDistances = [0.62, 0.98, 1.38, 1.72, MANTLE_REACH_DIST];
  const sideAngles = [0, -0.38, 0.38];
  let best: MantleLedge | null = null;
  let bestScore = Infinity;

  for (const col of colliders) {
    if (col.isRamp) continue;
    const ledgeHeight = col.maxY - y;
    if (ledgeHeight < MANTLE_MIN_HEIGHT || ledgeHeight > MANTLE_MAX_REACH_Y) continue;
    // Skip super thin floating ceiling strips far above ground
    if (col.maxY - col.minY < 0.14) continue;

    // Check forward fan (center, slight left, slight right) so angled/grazing jumps still catch easily
    let hitDist = -1;
    let hitDirX = fwdX;
    let hitDirZ = fwdZ;
    let landingX = 0;
    let landingZ = 0;

    for (const ang of sideAngles) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const dx = fwdX * ca - fwdZ * sa;
      const dz = fwdX * sa + fwdZ * ca;
      for (const d of probeDistances) {
        const px = x + dx * d;
        const pz = z + dz * d;
        if (
          px + radius * 0.72 > col.minX &&
          px - radius * 0.72 < col.maxX &&
          pz + radius * 0.72 > col.minZ &&
          pz - radius * 0.72 < col.maxZ
        ) {
          hitDist = d + Math.abs(ang) * 0.25;
          hitDirX = dx;
          hitDirZ = dz;
          const margin = Math.min(0.45, Math.min(col.maxX - col.minX, col.maxZ - col.minZ) * 0.24);
          landingX = Math.max(col.minX + margin, Math.min(col.maxX - margin, x + dx * (d + 0.52)));
          landingZ = Math.max(col.minZ + margin, Math.min(col.maxZ - margin, z + dz * (d + 0.52)));
          break;
        }
      }
      if (hitDist >= 0) break;
    }
    if (hitDist < 0) continue;

    const landingY = Math.max(col.maxY, terrainHeightAt(landingX, landingZ));

    // Verify clear headroom above landing spot (no solid collider blocking torso/head)
    let blocked = false;
    for (const other of colliders) {
      if (other === col || other.isRamp) continue;
      if (other.maxY <= landingY + 0.25 || other.minY >= landingY + height * 0.85) continue;
      if (
        landingX + radius * 0.68 > other.minX &&
        landingX - radius * 0.68 < other.maxX &&
        landingZ + radius * 0.68 > other.minZ &&
        landingZ - radius * 0.68 < other.maxZ
      ) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const score = hitDist + Math.abs(ledgeHeight - 1.65) * 0.28;
    if (score < bestScore) {
      bestScore = score;
      best = {
        startX: x,
        startY: y,
        startZ: z,
        ledgeY: col.maxY,
        targetX: landingX,
        targetY: landingY,
        targetZ: landingZ,
        faceX: hitDirX,
        faceZ: hitDirZ,
      };
    }
  }

  return best;
}

/**
 * Evaluates a dramatic three-phase Fortnite mantle vault curve:
 * - Phase 1 (0..0.34): rapid upward snatch pulling chest to ledge lip
 * - Phase 2 (0.34..0.72): muscular vault arc clearing well above the edge
 * - Phase 3 (0.72..1): clean landing settle onto top surface
 */
export function sampleMantleArc(
  ledge: MantleLedge,
  rawProgress: number
): { x: number; y: number; z: number } {
  const t = Math.max(0, Math.min(1, rawProgress));
  const lipY = Math.max(ledge.ledgeY, ledge.targetY) + 0.22;
  if (t <= 0.36) {
    const u = t / 0.36;
    const easeOut = 1 - Math.pow(1 - u, 3);
    return {
      x: ledge.startX + (ledge.targetX - ledge.startX) * (easeOut * 0.2),
      y: ledge.startY + (lipY - ledge.startY) * easeOut,
      z: ledge.startZ + (ledge.targetZ - ledge.startZ) * (easeOut * 0.2),
    };
  }
  if (t <= 0.72) {
    const u = (t - 0.36) / 0.36;
    const smooth = u * u * (3 - 2 * u);
    const archBoost = Math.sin(u * Math.PI) * 0.24;
    return {
      x: ledge.startX + (ledge.targetX - ledge.startX) * (0.2 + smooth * 0.58),
      y: lipY + archBoost,
      z: ledge.startZ + (ledge.targetZ - ledge.startZ) * (0.2 + smooth * 0.58),
    };
  }
  const u = (t - 0.72) / 0.28;
  const settle = 1 - (1 - u) * (1 - u);
  return {
    x: ledge.startX + (ledge.targetX - ledge.startX) * (0.78 + settle * 0.22),
    y: lipY + (ledge.targetY - lipY) * settle,
    z: ledge.startZ + (ledge.targetZ - ledge.startZ) * (0.78 + settle * 0.22),
  };
}

/**
 * Maps an equipped inventory item to its dedicated directional locomotion animation style.
 */
export function resolveWeaponAnimStyle(item: InventoryItem | null | undefined): WeaponAnimStyle {
  if (!item) return 'unarmed';
  if (item.kind === 'consumable') return 'consumable';
  const id = item.id as WeaponId;
  if (id === 'pickaxe') return 'pickaxe';
  if (id === 'shockwave_hammer') return 'hammer';
  if (id === 'infinity_blade') return 'blade';
  if (id === 'grappler' || id === 'icy_grappler') return 'grappler';
  if (id === 'shockwave_grenade' || id === 'boogie_bomb') return 'grenade';
  const def = WEAPON_DEFS[id];
  if (!def) return 'unarmed';
  if (def.category === 'melee') return 'pickaxe';
  return def.category;
}

/**
 * Resolves whether the mobile/cross-play Touchpad overlay should be active
 * given the user's `touchControls` mode ('auto' | 'on' | 'off') and device touch capability.
 */
export function resolveTouchControlsActive(
  mode: TouchControlsMode | undefined,
  hasTouch: boolean
): boolean {
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return Boolean(hasTouch);
}

/**
 * Maps raw joystick drag pixel deltas into normalized movement axes [-1..1],
 * radial magnitude [0..1], and whether auto-sprint threshold (74%) is reached.
 * Uses a progressive low-speed curve so beginners get smooth control near center.
 * Note: positive `dy` is down on screen, so `forward` is `-dy / dist`.
 */
export function computeVirtualStickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.12
): { right: number; forward: number; magnitude: number; sprint: boolean } {
  const safeRadius = Math.max(12, maxRadius);
  const rawDist = Math.hypot(dx, dy);
  const normMag = Math.min(1, rawDist / safeRadius);
  if (!Number.isFinite(normMag) || normMag <= deadzone) {
    return { right: 0, forward: 0, magnitude: 0, sprint: false };
  }
  const dirX = dx / rawDist;
  const dirY = dy / rawDist;
  const linearMag = Math.min(1, (normMag - deadzone) / Math.max(0.05, 1 - deadzone));
  const curvedMag = Math.min(1, Math.pow(linearMag, 1.26));
  return {
    right: Math.max(-1, Math.min(1, dirX * curvedMag)),
    forward: Math.max(-1, Math.min(1, -dirY * curvedMag)),
    magnitude: curvedMag,
    sprint: normMag >= 0.74 && -dirY > 0.35,
  };
}

/**
 * Converts touch look-pad pixel deltas into camera yaw/pitch radians with a
 * beginner-friendly precision-to-flick response curve, spike clamping, and ADS damping.
 */
export function computeTouchLookRotation(
  dx: number,
  dy: number,
  sensitivity: number,
  isScoped: boolean
): { dYaw: number; dPitch: number } {
  const sens = Math.max(0.2, Math.min(3.5, sensitivity || 1.0));
  const scopeMult = isScoped ? 0.42 : 1.0;
  const clampedDx = Math.max(-85, Math.min(85, dx));
  const clampedDy = Math.max(-85, Math.min(85, dy));
  const mag = Math.hypot(clampedDx, clampedDy);
  const curveMult = mag <= 12 ? 0.78 + (mag / 12) * 0.18 : Math.min(1.42, 0.96 + (mag - 12) * 0.012);
  const baseRadPerPx = 0.0045 * sens * scopeMult * curveMult;
  return {
    dYaw: -clampedDx * baseRadPerPx,
    dPitch: -clampedDy * baseRadPerPx * 0.82,
  };
}

/**
 * Smoothly drains accumulated touch look deltas using exponential frame damping
 * so mobile camera panning glides at 60fps+ instead of stepping on raw touch events.
 */
export function stepSmoothedTouchLook(
  pendingYaw: number,
  pendingPitch: number,
  dt: number
): { applyYaw: number; applyPitch: number; remYaw: number; remPitch: number } {
  const clampedDt = Math.max(0, Math.min(0.05, dt));
  const alpha = 1 - Math.exp(-28 * clampedDt);
  const applyYaw = pendingYaw * alpha;
  const applyPitch = pendingPitch * alpha;
  const remYaw = pendingYaw - applyYaw;
  const remPitch = pendingPitch - applyPitch;
  return {
    applyYaw,
    applyPitch,
    remYaw: Math.abs(remYaw) < 1e-5 ? 0 : remYaw,
    remPitch: Math.abs(remPitch) < 1e-5 ? 0 : remPitch,
  };
}

const MOBILE_AUTOSHOOT_EXCLUDED_IDS = new Set<WeaponId>([
  'shockwave_grenade',
  'boogie_bomb',
  'grappler',
  'icy_grappler',
  'chug_cannon',
]);

/**
 * Determines whether mobile-only auto-shoot should fire at a crosshair target.
 * Strictly returns false whenever `touchActive` is false (desktop mode) or during
 * building/reloading/utility tools/self-blast rocket range.
 */
export function evaluateMobileAutoShoot(params: {
  touchActive: boolean;
  autoShootEnabled: boolean;
  screen: GameScreen;
  alive: boolean;
  downed: boolean;
  buildMode: boolean;
  inVehicle: boolean;
  boogied: boolean;
  isReloading: boolean;
  isUsingConsumable: boolean;
  weaponDef: WeaponDef | null | undefined;
  ammoInMag: number;
  targetFound: boolean;
  targetDistance: number;
  hasLineOfSight: boolean;
  aimAngleDiffRad: number;
  isAiming: boolean;
}): boolean {
  if (!params.touchActive || !params.autoShootEnabled) return false;
  if (
    params.screen !== 'playing' ||
    !params.alive ||
    params.downed ||
    params.buildMode ||
    params.inVehicle ||
    params.boogied ||
    params.isReloading ||
    params.isUsingConsumable
  ) {
    return false;
  }
  const def = params.weaponDef;
  if (!def || MOBILE_AUTOSHOOT_EXCLUDED_IDS.has(def.id)) return false;
  if (!params.targetFound || !params.hasLineOfSight) return false;
  if (!def.infiniteUses && params.ammoInMag <= 0) return false;

  if (def.category === 'melee') {
    const maxMeleeReach = def.id === 'shockwave_hammer' ? 6.5 : def.range + 0.65;
    return params.targetDistance <= maxMeleeReach && params.aimAngleDiffRad <= 0.24;
  }

  if (def.category === 'launcher' && params.targetDistance < 9.0) {
    return false;
  }

  if (params.targetDistance > def.range * 0.96) return false;

  const maxConeRad =
    def.category === 'sniper'
      ? params.isAiming
        ? 0.036
        : 0.056
      : def.category === 'shotgun'
        ? 0.115
        : params.isAiming
          ? 0.072
          : 0.092;

  return params.aimAngleDiffRad <= maxConeRad;
}

export function emptyTouchInputState(): TouchInputState {
  return {
    moveRight: 0,
    moveForward: 0,
    sprintHeld: false,
    fireHeld: false,
    aimHeld: false,
    jumpHeld: false,
    crouchHeld: false,
    interactHeld: false,
    boostHeld: false,
  };
}

export interface MobileRenderBudget {
  width: number;
  height: number;
  drawDist: number;
  busFogNear: number;
  busFogFar: number;
  dropFogNear: number;
  dropFogFar: number;
  cameraFar: number;
  pixelRatioCap: number;
  particleBurstScale: number;
  hudEmitInterval: number;
  netSendInterval: number;
  botMidDistSq: number;
  botFarDistSq: number;
  snowFlakesEnabled: boolean;
}

/**
 * Computes conservative, crisp rendering and tick budgets tailored for mobile
 * GPUs/CPUs while keeping desktop visuals completely untouched.
 */
export function getAdaptiveResolution(
  quality: GameSettings['quality'],
  isMobilePort: boolean
): { width: number; height: number } {
  if (!isMobilePort) return getResolutionForQuality(quality);
  switch (quality) {
    case 'low':
      return { width: 240, height: 180 };
    case 'medium':
      return { width: 320, height: 240 };
    case 'high':
      return { width: 426, height: 320 };
  }
}

export function computeMobileRenderBudget(
  quality: GameSettings['quality'],
  isMobilePort: boolean
): MobileRenderBudget {
  const res = getAdaptiveResolution(quality, isMobilePort);
  if (!isMobilePort) {
    const drawDist = quality === 'low' ? 880 : quality === 'medium' ? 1120 : 1380;
    return {
      ...res,
      drawDist,
      busFogNear: 680,
      busFogFar: 1850,
      dropFogNear: 640,
      dropFogFar: 1750,
      cameraFar: 2600,
      pixelRatioCap: 1,
      particleBurstScale: 1,
      hudEmitInterval: 0.08,
      netSendInterval: 0.05,
      botMidDistSq: 1e9,
      botFarDistSq: 1e9,
      snowFlakesEnabled: true,
    };
  }
  const drawDist = quality === 'low' ? 420 : quality === 'medium' ? 540 : 660;
  return {
    ...res,
    drawDist,
    busFogNear: 300,
    busFogFar: 820,
    dropFogNear: 260,
    dropFogFar: 760,
    cameraFar: 920,
    pixelRatioCap: 1,
    particleBurstScale: quality === 'low' ? 0.35 : 0.5,
    hudEmitInterval: 0.11,
    netSendInterval: 0.075,
    botMidDistSq: 78 * 78,
    botFarDistSq: 138 * 138,
    snowFlakesEnabled: quality === 'high',
  };
}

/**
 * Throttles off-range bot updates on mobile so close fights stay 100% responsive
 * while distant bots across the island consume far fewer CPU cycles.
 */
export function shouldSkipDistantBotUpdate(
  distSq: number,
  frameTick: number,
  botIndex: number,
  isMobilePort: boolean,
  midDistSq = 78 * 78,
  farDistSq = 138 * 138
): boolean {
  if (!isMobilePort) return false;
  if (distSq >= farDistSq) return (frameTick + botIndex) % 4 !== 0;
  if (distSq >= midDistSq) return (frameTick + botIndex) % 2 !== 0;
  return false;
}

/**
 * Deterministically assigns online players to 2-player Duo teams (1, 2, 3...),
 * always placing the room host and the first joining partner together on Team 1.
 */
export function assignOnlineDuoTeams(
  memberIds: string[],
  hostId: string | null
): Record<string, number> {
  const unique: string[] = [];
  if (hostId && memberIds.includes(hostId)) unique.push(hostId);
  for (const id of memberIds) {
    if (!unique.includes(id)) unique.push(id);
  }
  const teams: Record<string, number> = {};
  unique.forEach((id, idx) => {
    teams[id] = Math.floor(idx / 2) + 1;
  });
  return teams;
}

export function isFriendlyOnlineTarget(
  roomMode: string | null | undefined,
  myTeamId: number,
  targetTeamId: number | undefined
): boolean {
  if (roomMode !== 'island_duos') return false;
  if (myTeamId <= 0 || !targetTeamId || targetTeamId <= 0) return false;
  return myTeamId === targetTeamId;
}

export function computeOnlineDuoOutcome(
  localAlive: boolean,
  partnerAlive: boolean,
  enemyActorsAlive: number
): 'ongoing' | 'victory' | 'defeat' {
  if (!localAlive && !partnerAlive) return 'defeat';
  if (enemyActorsAlive <= 0) return 'victory';
  return 'ongoing';
}


