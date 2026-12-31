import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyHarvestMaterial,
  computeVehicleRamOutcome,
  isActorAtopVehicle,
  resolveActorAgainstVehicle,
  stepVehicleAirStunt,
  stepVehicleRiderCarry,
  VEHICLE_RAM_FAST_SPEED,
  VEHICLE_SPECS,
  VehiclePhysicsPose,
} from './vehicles.ts';
import {
  addItemToInventory,
  applyConsumable,
  applyDamageToVitals,
  applyEliminationSiphon,
  ARENA_FLOOR_Y,
  ARENA_HALF_SIZE,
  ARENA_WEAPON_WALL_ENTRIES,
  BOT_DIFFICULTY_PROFILES,
  canAffordBuild,
  canDropSlotItem,
  checkMatchOutcome,
  computeDamageDirectionAngle,
  computeStormGuidePoint,
  GAME_MODE_LIST,
  GUN_GAME_LADDER,
  REBOOT_VAN_SPOTS,
  checkRocketRideMount,
  CHEST_HOLD_DURATION,
  CHEST_WEAPON_POOL,
  chooseBotTacticalBuild,
  computeBotAimStep,
  computeBotFlankPoint,
  computeDropPosition,
  computeFlintKnockImpulse,
  computeHealthScaledAccuracy,
  computeMatchSummary,
  computeRocketJumpImpulse,
  computeWeaponDamage,
  createInitialStorm,
  cycleBuildEditState,
  FLOOR_WEAPON_POOL,
  getBuildEditLabel,
  getCrosshairShape,
  getNearestPOI,
  groundHeightAt,
  isInWater,
  isInsideStorm,
  reloadWeaponItem,
  resolveNextAvailableMaterial,
  riverCenterXAt,
  rollChestWeaponId,
  rollChestWeaponRarity,
  rollFloorWeaponId,
  rollFloorWeaponRarity,
  rollNaturalFloorLootCategory,
  rollSupplyDropWeaponId,
  rollSupplyDropWeaponRarity,
  shouldSpawnNaturalFloorDrop,
  snapToBuildGrid,
  stepPitchWithArrows,
  stepStorm,
  computeSlideJumpLaunch,
  findMantleLedge,
  MANTLE_MAX_REACH_Y,
  MANTLE_MIN_HEIGHT,
  resolveWeaponAnimStyle,
  assignOnlineDuoTeams,
  computeMobileRenderBudget,
  computeOnlineDuoOutcome,
  getAdaptiveResolution,
  isFriendlyOnlineTarget,
  shouldSkipDistantBotUpdate,
  sampleMantleArc,
  SLIDE_ENTRY_BOOST,
  SLIDE_JUMP_VY,
  SLIDE_MIN_SPEED,
  STAMINA_MAX,
  stepSlideJumpAir,
  stepSlidePhysics,
  stepStamina,
  stepYawWithArrows,
  resolveTouchControlsActive,
  computeVirtualStickVector,
  computeTouchLookRotation,
  emptyTouchInputState,
  stepSmoothedTouchLook,
  evaluateMobileAutoShoot,
  STORM_PHASES,
  WEAPON_CROSSHAIR_SHAPES,
  computeBotDropProgress,
  stepDownedState,
  DUO_BLEEDOUT_SECONDS,
  DUO_REVIVE_DURATION,
  DUO_REVIVE_HEALTH,
  computeWeaponRecoilKick,
  decayRecoil,
  computeGrapplePullVelocity,
  applyControllerAimAssist,
  BOSS_VAULT_SPOTS,
  computeShockwaveImpulse,
  computeHammerSlamImpulse,
  computeChugSplashHeal,
  MYTHIC_WEAPON_IDS,
  EXOTIC_WEAPON_IDS,
  isBossOnlyMythic,
  isExoticWeapon,
  SUPPLY_DROP_WEAPON_POOL,
  rollChestWeaponLoot,
  rollSupplyDropWeaponLoot,
  frostbiteGroundHeightAt,
  frostbiteMainRiverCenterX,
  getIslandPois,
  isInFrostbiteWater,
  isOnFrozenLakeIce,
  resolveKeybindCode,
  formatKeyCodeLabel,
} from './rules';
import { applyStickDeadzone, assignControllersToPlayers, mapStandardGamepad } from './gamepad';
import {
  BUS_ALTITUDE,
  CANYON_POIS,
  DEFAULT_KEYBINDS,
  EMOTES,
  FROSTBITE_POIS,
  GLIDER_MIN_SKYDIVE_TIME,
  GLIDER_STYLES,
  InventoryItem,
  ISLAND_HALF_SIZE,
  ISLAND_MAPS,
  LAUNCH_PAD_TRIGGER_RADIUS,
  LAUNCH_PAD_VELOCITY,
  LOBBY_POSES,
  PICKAXE_STYLES,
  POIS,
  SHOCKWAVE_FUSE_DELAY,
  SKINS,
  WEAPON_DEFS,
} from './types';

test('giant 1000m island registers all 10 POIs, flattens Dusty Depot, recesses Loot Lake, and carves the diagonal river', () => {
  assert.equal(ISLAND_HALF_SIZE, 500);
  assert.deepEqual(
    POIS.map((p) => p.id),
    [
      'pleasant_park',
      'loot_lake',
      'tilted_towers',
      'dusty_depot',
      'wailing_woods',
      'greasy_grove',
      'retail_row',
      'anarchy_acres',
      'salty_springs',
      'lonely_lodge',
    ]
  );

  const dusty = POIS.find((p) => p.id === 'dusty_depot')!;
  const h1 = groundHeightAt(dusty.x, dusty.z);
  const h2 = groundHeightAt(dusty.x + 12, dusty.z - 8);
  assert.ok(Math.abs(h1 - h2) < 0.25, `Expected flat Dusty Depot pad, got ${h1} vs ${h2}`);

  const lake = POIS.find((p) => p.id === 'loot_lake')!;
  const lakeWaterH = groundHeightAt(lake.x + 48, lake.z);
  const lakeIslandH = groundHeightAt(-12, -185);
  assert.ok(lakeWaterH < -0.5, `Expected Loot Lake water basin < -0.5, got ${lakeWaterH}`);
  assert.ok(lakeIslandH > 0.5, `Expected Loot Lake center island > 0.5, got ${lakeIslandH}`);
  assert.equal(isInWater(lake.x + 48, lake.z), true);

  // River centerline stays carved below water level
  const rMidX = riverCenterXAt(100);
  assert.ok(groundHeightAt(rMidX, 100) < -0.5, 'Expected river bed below water level at z=100');
  assert.equal(isInWater(rMidX, 100), true);

  assert.equal(getNearestPOI(dusty.x, dusty.z), 'Dusty Depot');
  const anarchy = POIS.find((p) => p.id === 'anarchy_acres')!;
  const salty = POIS.find((p) => p.id === 'salty_springs')!;
  const lonely = POIS.find((p) => p.id === 'lonely_lodge')!;
  assert.equal(getNearestPOI(anarchy.x, anarchy.z), 'Anarchy Acres');
  assert.equal(getNearestPOI(salty.x, salty.z), 'Salty Springs');
  assert.equal(getNearestPOI(lonely.x, lonely.z), 'Lonely Lodge');
});

test('damage resolution drains shield before health and detects elimination', () => {
  const res1 = applyDamageToVitals(100, 50, 33);
  assert.equal(res1.shield, 17);
  assert.equal(res1.health, 100);
  assert.equal(res1.shieldHit, 33);
  assert.equal(res1.healthHit, 0);
  assert.equal(res1.eliminated, false);

  const res2 = applyDamageToVitals(100, 17, 45);
  assert.equal(res2.shield, 0);
  assert.equal(res2.health, 72);
  assert.equal(res2.eliminated, false);

  const res3 = applyDamageToVitals(40, 0, 50);
  assert.equal(res3.health, 0);
  assert.equal(res3.eliminated, true);
});

test('weapon damage scales with rarity, headshot, and shotgun falloff', () => {
  const commonBody = computeWeaponDamage('assault_rifle', 'common', 20, false);
  const legendaryBody = computeWeaponDamage('assault_rifle', 'legendary', 20, false);
  const legendaryHead = computeWeaponDamage('assault_rifle', 'legendary', 20, true);
  assert.ok(legendaryBody > commonBody);
  assert.ok(legendaryHead > legendaryBody);

  const closePump = computeWeaponDamage('pump_shotgun', 'rare', 5, false);
  const farPump = computeWeaponDamage('pump_shotgun', 'rare', 30, false);
  assert.ok(closePump > farPump);
});

test('consumables respect caps for bandages, minis, big pots, medkits, and chug jugs', () => {
  const mini1 = applyConsumable(80, 30, 'small_shield');
  assert.equal(mini1.shield, 50);
  assert.equal(mini1.changed, true);

  const mini2 = applyConsumable(80, 50, 'small_shield');
  assert.equal(mini2.shield, 50);
  assert.equal(mini2.changed, false);

  const big = applyConsumable(80, 50, 'big_shield');
  assert.equal(big.shield, 100);

  const bandage = applyConsumable(70, 0, 'bandages');
  assert.equal(bandage.health, 75);

  const medkit = applyConsumable(12, 50, 'medkit');
  assert.equal(medkit.health, 100);

  const chug = applyConsumable(25, 10, 'chug_jug');
  assert.equal(chug.health, 100);
  assert.equal(chug.shield, 100);
  assert.equal(chug.changed, true);
});

test('elimination siphon heals health first and overflows into shield', () => {
  assert.deepEqual(applyEliminationSiphon(60, 10, 25), { health: 85, shield: 10 });
  assert.deepEqual(applyEliminationSiphon(90, 20, 25), { health: 100, shield: 35 });
  assert.deepEqual(applyEliminationSiphon(100, 90, 25), { health: 100, shield: 100 });
});

test('inventory upgrades duplicate weapons and stacks consumables', () => {
  const pickaxe: InventoryItem = { uid: 'p', kind: 'weapon', id: 'pickaxe', rarity: 'common', ammoInMag: 0, count: 1 };
  let slots: (InventoryItem | null)[] = [pickaxe, null, null, null, null, null];

  const greenAR: InventoryItem = { uid: '1', kind: 'weapon', id: 'assault_rifle', rarity: 'uncommon', ammoInMag: 30, count: 1 };
  slots = addItemToInventory(slots, greenAR, 1).slots;
  assert.equal(slots[1]?.rarity, 'uncommon');

  const scar: InventoryItem = { uid: '2', kind: 'weapon', id: 'assault_rifle', rarity: 'legendary', ammoInMag: 30, count: 1 };
  slots = addItemToInventory(slots, scar, 1).slots;
  assert.equal(slots[1]?.rarity, 'legendary');
  assert.equal(slots[2], null);

  const miniA: InventoryItem = { uid: '3', kind: 'consumable', id: 'small_shield', rarity: 'uncommon', ammoInMag: 0, count: 2 };
  const miniB: InventoryItem = { uid: '4', kind: 'consumable', id: 'small_shield', rarity: 'uncommon', ammoInMag: 0, count: 3 };
  slots = addItemToInventory(slots, miniA, 1).slots;
  slots = addItemToInventory(slots, miniB, 1).slots;
  assert.equal(slots[2]?.count, 5);
});

test('reload transfers ammo from reserve to magazine', () => {
  const ar: InventoryItem = { uid: 'ar', kind: 'weapon', id: 'assault_rifle', rarity: 'rare', ammoInMag: 10, count: 1 };
  const res = reloadWeaponItem(ar, { light: 0, medium: 50, shells: 0, heavy: 0, rockets: 0 });
  assert.equal(res.reloaded, true);
  assert.equal(res.item.ammoInMag, 30);
  assert.equal(res.ammo.medium, 30);
});

test('building grid snapping and material check', () => {
  const place = snapToBuildGrid(25.2, 2.4, 10.4, 0, 'ramp', () => 2.4);
  assert.equal(place.piece, 'ramp');
  assert.equal(place.x % 4, 0);
  assert.equal(place.z % 4, 0);
  const wallLow = snapToBuildGrid(0, 0, 12, 0, 'wall', () => 0, 0);
  assert.equal(wallLow.y, 0);
  assert.ok(12 - wallLow.z <= 4.5, `Expected wall close in front, got z=${wallLow.z}`);
  const wallHigh = snapToBuildGrid(0, 0, 12, 0, 'wall', () => 0, -0.6);
  assert.ok(wallHigh.y > wallLow.y, `Expected looking up to stack wall higher: ${wallHigh.y} vs ${wallLow.y}`);
  assert.equal(canAffordBuild({ wood: 10, stone: 0, metal: 0 }, 'wood'), true);
  assert.equal(canAffordBuild({ wood: 5, stone: 0, metal: 0 }, 'wood'), false);
});

test('storm shrinks smoothly on the 1000m island, checks boundary, and resets cleanly', () => {
  let storm = createInitialStorm(() => 0.5);
  assert.equal(storm.currentRadius, 540);
  assert.equal(storm.phaseIndex, 0);
  assert.equal(storm.isShrinking, false);
  assert.equal(isInsideStorm(0, 0, storm), false);
  assert.equal(isInsideStorm(580, 0, storm), true);
  assert.ok(STORM_PHASES[0].waitTime >= 120, 'Expected much slower storm phase 1 wait time');
  assert.ok(STORM_PHASES[0].shrinkTime >= 100, 'Expected much slower storm phase 1 shrink time');

  // Advance past wait time into shrink
  storm = stepStorm(storm, storm.timer + 1, () => 0.5);
  assert.equal(storm.isShrinking, true);
  const prevR = storm.currentRadius;
  storm = stepStorm(storm, 10, () => 0.5);
  assert.ok(storm.currentRadius < prevR);

  // Starting a fresh match creates a clean phase-1 storm
  const reset = createInitialStorm(() => 0.25);
  assert.equal(reset.phaseIndex, 0);
  assert.equal(reset.isShrinking, false);
  assert.equal(reset.currentRadius, 540);
  assert.equal(reset.targetRadius, 330);
  assert.equal(reset.currentX, 0);
  assert.equal(reset.currentZ, 0);
});

test('all 32 iconic PS1 skins are registered with valid hex palettes', () => {
  assert.equal(SKINS.length, 32);
  assert.deepEqual(
    SKINS.map((s) => s.id),
    [
      'ramirez',
      'brawler',
      'jonesy',
      'bunny',
      'cuddle',
      'raven',
      'reaper',
      'skull',
      'black_knight',
      'tomatohead',
      'brite_bomber',
      'drift',
      'omega',
      'peely',
      'fishstick',
      'assault_trooper',
      'beef_boss',
      'marshmello',
      'tomb_raider',
      'kratos',
      'master_chief',
      'peter_griffin',
      'quagmire',
      'leon_kennedy',
      'claire_redfield',
      'jill_valentine',
      'the_brat',
      'chun_li',
      'blue_team_leader',
      'renegade_raider',
      'midas',
      'meowscles',
    ]
  );
  assert.equal(new Set(SKINS.map((s) => s.id)).size, 32);
  const hexRe = /^#[0-9a-f]{6}$/i;
  for (const skin of SKINS) {
    assert.match(skin.torsoColor, hexRe, `${skin.id} torsoColor`);
    assert.match(skin.pantsColor, hexRe, `${skin.id} pantsColor`);
    assert.match(skin.accentColor, hexRe, `${skin.id} accentColor`);
    assert.match(skin.skinColor, hexRe, `${skin.id} skinColor`);
    assert.match(skin.hairColor, hexRe, `${skin.id} hairColor`);
    assert.match(skin.bootColor, hexRe, `${skin.id} bootColor`);
  }
});

test('match win and defeat outcomes', () => {
  assert.equal(checkMatchOutcome(true, 10), 'ongoing');
  assert.equal(checkMatchOutcome(true, 1), 'victory');
  assert.equal(checkMatchOutcome(false, 5), 'defeat');
});

test('all 18 emotes are registered with unique IDs and valid BPM', () => {
  assert.equal(EMOTES.length, 18);
  assert.equal(new Set(EMOTES.map((e) => e.id)).size, 18);
  for (const required of [
    'default_dance',
    'griddy',
    'billy_bounce',
    'laugh_it_up',
    'boogie_down',
    'scenario',
    'electro_shuffle',
    'fresh',
    't_pose',
  ]) {
    assert.ok(EMOTES.some((e) => e.id === required), `Missing emote ${required}`);
  }
  for (const emote of EMOTES) {
    assert.ok(emote.name.length > 0);
    assert.ok(emote.bpm >= 80 && emote.bpm <= 180);
  }
});

test('launch pad gives strong high-altitude boost and generous trigger radius', () => {
  assert.ok(LAUNCH_PAD_VELOCITY >= 52, `Expected super bounce pad velocity >= 52 (higher than rocket jump), got ${LAUNCH_PAD_VELOCITY}`);
  assert.ok(LAUNCH_PAD_TRIGGER_RADIUS >= 2.0);
});

test('high-altitude skydiving lasts at least 15 seconds before glider deploy unlocks', () => {
  assert.ok(BUS_ALTITUDE >= 260, `Expected high Battle Bus altitude >= 260, got ${BUS_ALTITUDE}`);
  assert.equal(GLIDER_MIN_SKYDIVE_TIME, 15);
});

test('all 35 weapons exist with valid damage/range/mag stats including OG, Mythic, and Exotic gear', () => {
  const keys = Object.keys(WEAPON_DEFS);
  assert.equal(keys.length, 35);
  for (const id of [
    'suppressed_smg',
    'heavy_shotgun',
    'revolver',
    'minigun',
    'grenade_launcher',
    'flint_knock',
    'heavy_sniper',
    'drum_gun',
    'double_barrel',
    'thermal_ar',
    'grappler',
    'shockwave_grenade',
  ] as const) {
    const def = WEAPON_DEFS[id];
    assert.ok(def, `Missing WEAPON_DEFS entry for ${id}`);
    assert.ok(def.fireRate > 0 && def.magSize > 0 && def.range > 0);
  }
  assert.ok(WEAPON_DEFS.double_barrel.damage > 0 && WEAPON_DEFS.double_barrel.pellets >= 10);
  assert.equal(WEAPON_DEFS.thermal_ar.scoped, true);
  assert.equal(WEAPON_DEFS.grappler.damage, 0);
  const boogie = WEAPON_DEFS.boogie_bomb;
  assert.equal(boogie.damage, 0);
  assert.ok(boogie.projectileSpeed && boogie.splashRadius && boogie.magSize >= 1);
  const shock = WEAPON_DEFS.shockwave_grenade;
  assert.equal(shock.damage, 0);
  assert.ok(shock.projectileSpeed && shock.splashRadius && shock.structureDamage >= 1000);
  assert.ok(WEAPON_DEFS.heavy_sniper.structureDamage >= 1000);
  assert.ok(computeWeaponDamage('revolver', 'rare', 18, true) > computeWeaponDamage('pistol', 'rare', 18, true));
  assert.ok(computeWeaponDamage('heavy_shotgun', 'epic', 24, false) > 0);
  assert.ok(FLOOR_WEAPON_POOL.includes('revolver'));
  assert.ok(FLOOR_WEAPON_POOL.includes('flint_knock'));
  assert.ok(FLOOR_WEAPON_POOL.includes('drum_gun'));
  assert.ok(FLOOR_WEAPON_POOL.includes('shockwave_grenade'));
  assert.ok(CHEST_WEAPON_POOL.includes('boogie_bomb'));
  assert.ok(CHEST_WEAPON_POOL.includes('heavy_sniper'));
  assert.ok(CHEST_WEAPON_POOL.includes('shockwave_grenade'));
});

test('Flint-Knock impulse, RPG rocket jump, and rocket riding mount physics behave accurately', () => {
  // Aiming down-forward launches player upward-back with fall immunity; crouch cancels
  const launch = computeFlintKnockImpulse(0, -0.8, 0.6, false);
  assert.equal(launch.grantFallImmunity, true);
  assert.ok(launch.vy > 12, `Expected strong upward Flint-Knock launch, got ${launch.vy}`);
  assert.ok(launch.vz < -5, 'Expected backward horizontal knockback');

  const crouched = computeFlintKnockImpulse(0, -0.8, 0.6, true);
  assert.equal(crouched.grantFallImmunity, false);
  assert.equal(crouched.vx, 0);
  assert.equal(crouched.vy, 0);

  // RPG rocket jump near feet boosts skyward dramatically with bounded self-damage
  const rj = computeRocketJumpImpulse(0, 1.0, 0, 0.2, 0.8, 0.1, 6.5);
  assert.equal(rj.hit, true);
  assert.ok(rj.vy >= 34, `Expected supercharged RPG rocket jump vy >= 34, got ${rj.vy}`);
  assert.ok(Math.hypot(rj.vx, rj.vz) >= 16, `Expected strong horizontal rocket jump boost, got ${Math.hypot(rj.vx, rj.vz)}`);
  assert.ok(rj.selfDamage >= 12 && rj.selfDamage <= 40, `Expected bounded self damage, got ${rj.selfDamage}`);

  const farRj = computeRocketJumpImpulse(20, 1, 20, 0, 0, 0, 6.5);
  assert.equal(farRj.hit, false);

  // Rocket ride mount requires descending/low vy and tight proximity above rocket
  assert.equal(checkRocketRideMount(10, 5.4, 10, -2.0, 10.2, 5.0, 10.1), true);
  assert.equal(checkRocketRideMount(10, 5.4, 10, 9.5, 10.2, 5.0, 10.1), false);
  assert.equal(checkRocketRideMount(14, 5.4, 10, -2.0, 10.2, 5.0, 10.1), false);
});

test('natural floor weapon drops are sparse and legendary drops are rare across all tables', () => {
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  let spawnedWeapons = 0;
  let floorLegendaries = 0;
  const trials = 2000;
  for (let i = 0; i < trials; i++) {
    if (shouldSpawnNaturalFloorDrop(rng) && rollNaturalFloorLootCategory(rng) === 'weapon') {
      spawnedWeapons += 1;
      rollFloorWeaponId(rng);
      if (rollFloorWeaponRarity(rng) === 'legendary') {
        floorLegendaries += 1;
      }
    }
  }
  assert.ok(spawnedWeapons / trials < 0.35, `Expected sparse floor weapons < 35%, got ${spawnedWeapons / trials}`);
  assert.equal(floorLegendaries, 0, 'Floor weapons should never spawn as legendary');

  let chestLegendaries = 0;
  let chestUncommons = 0;
  for (let i = 0; i < trials; i++) {
    rollChestWeaponId(rng);
    const rar = rollChestWeaponRarity(rng);
    if (rar === 'legendary') chestLegendaries += 1;
    if (rar === 'uncommon') chestUncommons += 1;
  }
  assert.ok(chestLegendaries / trials < 0.08, `Expected rare chest legendaries < 8%, got ${chestLegendaries / trials}`);
  assert.ok(chestLegendaries < chestUncommons * 0.25);

  let supplyEpics = 0;
  let supplyRockets = 0;
  let supplyExotics = 0;
  const supplyTrials = 1000;
  for (let i = 0; i < supplyTrials; i++) {
    const wid = rollSupplyDropWeaponId(rng);
    if (wid === 'rocket_launcher') supplyRockets += 1;
    if (isExoticWeapon(wid)) supplyExotics += 1;
    if (rollSupplyDropWeaponRarity(rng) === 'epic') supplyEpics += 1;
  }
  assert.ok(supplyEpics > 360 && supplyEpics < 540, `Expected ~45% supply epics, got ${supplyEpics}`);
  assert.ok(supplyRockets > 330 && supplyRockets < 470, `Expected ~40% supply rocket launchers, got ${supplyRockets}`);
  assert.ok(supplyExotics > 140 && supplyExotics < 260, `Expected ~20% supply exotic jackpots, got ${supplyExotics}`);
});

test('computeMatchSummary computes bounded accuracy, XP breakdown, and PS1 rank grades', () => {
  const sPlus = computeMatchSummary({
    victory: true,
    placement: 1,
    totalPlayers: 50,
    eliminations: 7,
    matchTime: 260,
    damageDealt: 980,
    shotsFired: 50,
    shotsHit: 25,
    headshots: 4,
    chestsOpened: 6,
    structuresBuilt: 12,
    materialsGathered: 300,
  });
  assert.equal(sPlus.accuracyPct, 50);
  assert.equal(sPlus.rankGrade, 'S+');
  assert.ok(sPlus.xpEarned > 2000);

  const sLowKillsWin = computeMatchSummary({
    victory: true,
    placement: 1,
    totalPlayers: 50,
    eliminations: 2,
    matchTime: 180,
    damageDealt: 240,
    shotsFired: 0,
    shotsHit: 0,
    headshots: 0,
    chestsOpened: 2,
    structuresBuilt: 3,
    materialsGathered: 100,
  });
  assert.equal(sLowKillsWin.accuracyPct, 0);
  assert.equal(sLowKillsWin.rankGrade, 'S');

  const earlyDefeat = computeMatchSummary({
    victory: false,
    placement: 42,
    totalPlayers: 50,
    eliminations: 0,
    matchTime: 45,
    damageDealt: 30,
    shotsFired: 10,
    shotsHit: 2,
    headshots: 0,
    chestsOpened: 1,
    structuresBuilt: 0,
    materialsGathered: 40,
  });
  assert.equal(earlyDefeat.accuracyPct, 20);
  assert.equal(earlyDefeat.rankGrade, 'C');
});

test('stepYawWithArrows turns left (+yaw) and right (-yaw) smoothly and slows while scoped', () => {
  const leftYaw = stepYawWithArrows(0, true, false, 0.5, 1.0, false);
  const rightYaw = stepYawWithArrows(0, false, true, 0.5, 1.0, false);
  const bothYaw = stepYawWithArrows(0.4, true, true, 0.5, 1.0, false);
  const scopedRightYaw = stepYawWithArrows(0, false, true, 0.5, 1.0, true);

  assert.ok(leftYaw > 0.8, `Expected ArrowLeft to increase yaw, got ${leftYaw}`);
  assert.ok(rightYaw < -0.8, `Expected ArrowRight to decrease yaw, got ${rightYaw}`);
  assert.equal(bothYaw, 0.4);
  assert.ok(Math.abs(scopedRightYaw) < Math.abs(rightYaw), 'Expected scoped arrow turn to be slower');
});

test('stepPitchWithArrows tilts up (-pitch) and down (+pitch) within [-0.95, 1.05]', () => {
  const upPitch = stepPitchWithArrows(0, true, false, 0.5, 1.0, false);
  const downPitch = stepPitchWithArrows(0, false, true, 0.5, 1.0, false);
  const clampedUp = stepPitchWithArrows(-0.9, true, false, 2.0, 1.0, false);
  const clampedDown = stepPitchWithArrows(1.0, false, true, 2.0, 1.0, false);

  assert.ok(upPitch < 0, `Expected ArrowUp to decrease pitch, got ${upPitch}`);
  assert.ok(downPitch > 0, `Expected ArrowDown to increase pitch, got ${downPitch}`);
  assert.equal(clampedUp, -0.95);
  assert.equal(clampedDown, 1.05);
});


test('computeBotDropProgress distributes bots inside [0.06, 0.76] over the island route', () => {
  const drops = Array.from({ length: 26 }, (_, i) => computeBotDropProgress(i, 26));
  for (const d of drops) {
    assert.ok(d >= 0.06 && d <= 0.76, `Expected drop progress in [0.06, 0.76], got ${d}`);
  }
  assert.ok(Math.min(...drops) < 0.12);
  assert.ok(Math.max(...drops) > 0.68);
});

test('1v1 Arena weapon wall exposes all 34 non-pickaxe weapons including Mythics & Exotics and drop helpers guard pickaxe', () => {
  assert.equal(ARENA_HALF_SIZE, 40);
  assert.equal(ARENA_FLOOR_Y, 0);
  assert.equal(ARENA_WEAPON_WALL_ENTRIES.length, 36);
  const wallWeaponIds = new Set(
    ARENA_WEAPON_WALL_ENTRIES.filter((e) => e.kind === 'weapon').map((e) => e.id)
  );
  const expectedWeaponIds = Object.keys(WEAPON_DEFS).filter((id) => id !== 'pickaxe');
  assert.equal(wallWeaponIds.size, expectedWeaponIds.length);
  for (const wid of expectedWeaponIds) {
    assert.ok(wallWeaponIds.has(wid as keyof typeof WEAPON_DEFS), `Missing ${wid} on 1v1 weapon wall`);
  }

  assert.equal(canDropSlotItem(null), false);
  assert.equal(
    canDropSlotItem({ uid: 'p', kind: 'weapon', id: 'pickaxe', rarity: 'common', ammoInMag: 0, count: 1 }),
    false
  );
  assert.equal(
    canDropSlotItem({ uid: 'ar', kind: 'weapon', id: 'assault_rifle', rarity: 'epic', ammoInMag: 30, count: 1 }),
    true
  );

  const dropPos = computeDropPosition(10, 0, 20, 0, 2.5);
  assert.ok(Math.abs(dropPos.x - 10) < 0.001);
  assert.ok(Math.abs(dropPos.z - 17.5) < 0.001);
  assert.ok(dropPos.y > 0);
});

test('slurp_juice, flopper, auto-switch materials, build edit cycles, and locker cosmetic styles work', () => {
  const slurp = applyConsumable(70, 10, 'slurp_juice');
  assert.equal(slurp.changed, true);
  assert.ok(slurp.health > 70 && slurp.shield > 10);

  const flopper = applyConsumable(65, 20, 'flopper');
  assert.equal(flopper.health, 100);
  assert.equal(flopper.shield, 20);
  assert.equal(flopper.changed, true);

  const stayWood = resolveNextAvailableMaterial({ wood: 20, stone: 30, metal: 0 }, 'wood');
  assert.deepEqual(stayWood, { material: 'wood', switched: false, canAfford: true });

  const switchStone = resolveNextAvailableMaterial({ wood: 0, stone: 10, metal: 0 }, 'wood');
  assert.deepEqual(switchStone, { material: 'stone', switched: true, canAfford: true });

  const outOfAll = resolveNextAvailableMaterial({ wood: 5, stone: 0, metal: 9 }, 'stone');
  assert.deepEqual(outOfAll, { material: 'stone', switched: false, canAfford: false });

  assert.equal(cycleBuildEditState('wall', 'solid'), 'door');
  assert.equal(cycleBuildEditState('wall', 'door'), 'window');
  assert.equal(cycleBuildEditState('wall', 'window'), 'arch');
  assert.equal(cycleBuildEditState('wall', 'arch'), 'solid');
  assert.equal(cycleBuildEditState('floor', 'solid'), 'half');
  assert.equal(cycleBuildEditState('floor', 'half'), 'quarter');
  assert.equal(cycleBuildEditState('floor', 'quarter'), 'solid');
  assert.equal(cycleBuildEditState('ramp', 'solid'), 'flipped');
  assert.equal(cycleBuildEditState('ramp', 'flipped'), 'half');
  assert.equal(cycleBuildEditState('ramp', 'half'), 'solid');
  assert.equal(getBuildEditLabel('wall', 'door'), 'Doorway');

  assert.equal(PICKAXE_STYLES.length, 6);
  assert.equal(GLIDER_STYLES.length, 12);
  assert.equal(new Set(GLIDER_STYLES.map((g) => g.modelShape)).size, 12);
  assert.ok(GLIDER_STYLES.some((g) => g.isUmbrella));
});

test('all 35 weapons have boosted ranges and valid crosshair reticles including square shotguns, hammer, blade, and exotic optics', () => {
  const allWeaponIds = Object.keys(WEAPON_DEFS) as (keyof typeof WEAPON_DEFS)[];
  assert.equal(allWeaponIds.length, 35);

  const shapes = allWeaponIds.map((id) => WEAPON_CROSSHAIR_SHAPES[id]);
  assert.ok(shapes.every(Boolean));
  assert.ok(new Set(shapes).size >= 28);

  assert.equal(WEAPON_CROSSHAIR_SHAPES.shockwave_hammer, 'hammer_crest');
  assert.equal(WEAPON_CROSSHAIR_SHAPES.infinity_blade, 'blade_diamond');
  assert.equal(WEAPON_CROSSHAIR_SHAPES.boom_sniper, 'exotic_sniper');
  assert.equal(WEAPON_CROSSHAIR_SHAPES.chug_cannon, 'chug_cross');
  assert.equal(WEAPON_CROSSHAIR_SHAPES.icy_grappler, 'icy_grapple_x');

  for (const shotId of ['pump_shotgun', 'tactical_shotgun', 'heavy_shotgun', 'double_barrel'] as const) {
    assert.ok(
      WEAPON_CROSSHAIR_SHAPES[shotId].startsWith('shotgun_square_'),
      `Expected ${shotId} to use a square crosshair, got ${WEAPON_CROSSHAIR_SHAPES[shotId]}`
    );
  }
  assert.equal(WEAPON_CROSSHAIR_SHAPES.grappler, 'grappler_circle_x');
  assert.equal(WEAPON_CROSSHAIR_SHAPES.shockwave_grenade, 'shockwave_ring');

  // Fallbacks for build mode & consumables
  assert.equal(getCrosshairShape('pump_shotgun', true, false), 'build_blueprint');
  assert.equal(getCrosshairShape(null, false, true), 'consumable_ring');
  assert.equal(getCrosshairShape('grappler', false, false), 'grappler_circle_x');

  // Boosted weapon ranges across the board
  assert.ok(WEAPON_DEFS.pickaxe.range >= 5.5);
  assert.ok(WEAPON_DEFS.double_barrel.range >= 40);
  assert.ok(WEAPON_DEFS.pump_shotgun.range >= 70);
  assert.ok(WEAPON_DEFS.heavy_shotgun.range >= 90);
  assert.ok(WEAPON_DEFS.grappler.range >= 110);
  assert.ok(WEAPON_DEFS.smg.range >= 145);
  assert.ok(WEAPON_DEFS.pistol.range >= 165);
  assert.ok(WEAPON_DEFS.assault_rifle.range >= 275);
  assert.ok(WEAPON_DEFS.rocket_launcher.range >= 320);
  assert.ok(WEAPON_DEFS.bolt_sniper.range >= 450);
  assert.ok(WEAPON_DEFS.heavy_sniper.range >= 520);
});

test('Canyon Island exposes 7 matching POIs, Mirage Oasis water, winding river, Salt Flats, and elevated Sunburst Spire', () => {
  assert.equal(ISLAND_MAPS.length, 3);
  assert.equal(CANYON_POIS.length, 7);
  const names = CANYON_POIS.map((p) => p.name);
  for (const expected of [
    'Redrock Mesa',
    'Sunburst Spire',
    'Pine Ridge',
    'Mirage Oasis',
    'Cinder Yard',
    'Ironworks',
    'Salt Flats',
  ]) {
    assert.ok(names.includes(expected), `Missing Canyon POI: ${expected}`);
  }

  // Sunburst Spire peak stands well above desert floor (Cinder Yard)
  const spireH = groundHeightAt(0, -205, 'canyon');
  const cinderH = groundHeightAt(25, 5, 'canyon');
  assert.ok(spireH > cinderH + 14, `Expected Sunburst Spire (${spireH}) high above Cinder Yard (${cinderH})`);

  // Mirage Oasis pond contains water below WATER_LEVEL
  assert.equal(isInWater(-185, 25, 'canyon'), true);
  // Salt Flats basin is dry and flatter/lower than mesas
  assert.equal(isInWater(205, 185, 'canyon'), false);
  const saltH = groundHeightAt(205, 185, 'canyon');
  assert.ok(saltH > 0.5 && saltH < 3.0, `Expected Salt Flats basin around 1.8m, got ${saltH}`);
  // Winding canyon river bed is submerged
  const riverX = riverCenterXAt(200, 'canyon');
  assert.equal(isInWater(riverX, 200, 'canyon'), true);
  // POI lookups return Canyon names
  assert.equal(getNearestPOI(0, -205, 'canyon'), 'Sunburst Spire');
  assert.equal(getNearestPOI(-185, 25, 'canyon'), 'Mirage Oasis');
  assert.equal(getNearestPOI(205, 185, 'canyon'), 'Salt Flats');
});

test('Chests require 1.5s hold, include rare Exotics & standard weapons, and strictly exclude boss-only Mythics', () => {
  assert.equal(CHEST_HOLD_DURATION, 1.5);
  const expectedNonMythic = Object.keys(WEAPON_DEFS).filter(
    (id) => id !== 'pickaxe' && !isBossOnlyMythic(id as keyof typeof WEAPON_DEFS)
  );
  for (const wid of expectedNonMythic) {
    assert.ok(CHEST_WEAPON_POOL.includes(wid as keyof typeof WEAPON_DEFS), `Missing ${wid} in CHEST_WEAPON_POOL`);
  }
  for (const mid of MYTHIC_WEAPON_IDS) {
    assert.equal(FLOOR_WEAPON_POOL.includes(mid), false, `Mythic ${mid} must never be in floor pool`);
    assert.equal(CHEST_WEAPON_POOL.includes(mid), false, `Mythic ${mid} must never be in chest pool`);
    assert.equal(SUPPLY_DROP_WEAPON_POOL.includes(mid), false, `Mythic ${mid} must never be in supply pool`);
  }
  for (const eid of EXOTIC_WEAPON_IDS) {
    assert.equal(FLOOR_WEAPON_POOL.includes(eid), false, `Exotic ${eid} must never be in floor pool`);
  }
  let seed = 424242;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const seen = new Set<string>();
  for (let i = 0; i < 6000; i++) {
    const loot = rollChestWeaponLoot(rng);
    seen.add(loot.id);
    assert.notEqual(loot.rarity, 'mythic', 'Chests must never drop mythic rarity');
    if (isExoticWeapon(loot.id)) {
      assert.equal(loot.rarity, 'exotic', `Exotic ${loot.id} must spawn with exotic rarity`);
    }
  }
  for (const wid of expectedNonMythic) {
    assert.ok(seen.has(wid), `Expected rollChestWeaponLoot to drop ${wid}`);
  }
});

test('computeBotAimStep prevents instant aimbot snap and scales spread with distance and speed', () => {
  // Large angle delta cannot snap in a single 16ms frame
  const step = computeBotAimStep(0, Math.PI * 0.9, 3.8, 0.016, 0.72, 20, 0, true);
  assert.ok(Math.abs(step.yaw) < 0.1, `Expected bounded turn rate, got yaw=${step.yaw}`);
  assert.ok(step.aimErrorRad > 2.5, 'Expected large remaining aim error before bot finishes turning');

  // Spread widens with distance and moving target speed
  const closeStill = computeBotAimStep(0, 0, 3.8, 0.016, 0.72, 8, 0, true);
  const farFast = computeBotAimStep(0, 0, 3.8, 0.016, 0.72, 55, 8.5, true);
  assert.ok(farFast.spread > closeStill.spread + 0.1, 'Expected wider spread against far moving targets');
});

test('computeVehicleRamOutcome gates damage by speed and applies knockback for both slow and fast hits', () => {
  const crawl = computeVehicleRamOutcome(0.9, 'pickup');
  assert.equal(crawl.hit, false);
  assert.equal(crawl.damage, 0);

  const slow = computeVehicleRamOutcome(5.5, 'pickup');
  assert.equal(slow.hit, true);
  assert.equal(slow.isFastRunOver, false);
  assert.equal(slow.damage, 0, 'Slow vehicle bumps must deal 0 damage');
  assert.ok(slow.knockback > 4 && slow.knockback < 12, `Expected small slow knockback, got ${slow.knockback}`);

  const fast = computeVehicleRamOutcome(VEHICLE_RAM_FAST_SPEED + 9, 'pickup');
  assert.equal(fast.hit, true);
  assert.equal(fast.isFastRunOver, true);
  assert.ok(fast.damage >= 32, `Expected run-over damage >= 32, got ${fast.damage}`);
  assert.ok(fast.knockback > slow.knockback + 5, 'Expected stronger knockback on fast run-overs');
  assert.ok(fast.lift > slow.lift + 2, 'Expected upward launch lift on fast run-overs');

  // 42-player island bot drops (41 bots solo) all stay inside the valid bus route range
  const drops = Array.from({ length: 41 }, (_, i) => computeBotDropProgress(i, 41));
  for (const d of drops) {
    assert.ok(d >= 0.06 && d <= 0.76, `Expected drop progress in [0.06, 0.76], got ${d}`);
  }
});

test('stepVehicleAirStunt allows full 360 motorcycle flips/rolls and clamps pickup truck tilt', () => {
  // Motorcycle frontflip with W
  let state = {
    pitch: 0,
    roll: 0,
    yaw: 0,
    flipAccum: 0,
    rollAccum: 0,
    stuntFlips: 0,
    stuntRolls: 0,
    lastFlipDir: null as 'front' | 'back' | null,
  };
  let stuntBanner: string | null = null;
  for (let i = 0; i < 60; i++) {
    const out = stepVehicleAirStunt(VEHICLE_SPECS.motorcycle, {
      ...state,
      throttle: 1,
      steer: 0,
      dt: 0.016,
    });
    if (out.completedStunt) stuntBanner = out.completedStunt;
    state = {
      pitch: out.pitch,
      roll: out.roll,
      yaw: out.yaw,
      flipAccum: out.flipAccum,
      rollAccum: out.rollAccum,
      stuntFlips: out.stuntFlips,
      stuntRolls: out.stuntRolls,
      lastFlipDir: out.lastFlipDir,
    };
  }
  assert.ok(state.stuntFlips >= 1, `Expected at least 1 frontflip, got ${state.stuntFlips}`);
  assert.equal(state.lastFlipDir, 'front');
  assert.ok(stuntBanner && stuntBanner.includes('FRONTFLIP!'), `Expected FRONTFLIP! banner, got ${stuntBanner}`);

  // Motorcycle backflip with S
  state = {
    pitch: 0,
    roll: 0,
    yaw: 0,
    flipAccum: 0,
    rollAccum: 0,
    stuntFlips: 0,
    stuntRolls: 0,
    lastFlipDir: null,
  };
  stuntBanner = null;
  for (let i = 0; i < 60; i++) {
    const out = stepVehicleAirStunt(VEHICLE_SPECS.motorcycle, {
      ...state,
      throttle: -1,
      steer: 0,
      dt: 0.016,
    });
    if (out.completedStunt) stuntBanner = out.completedStunt;
    state = {
      pitch: out.pitch,
      roll: out.roll,
      yaw: out.yaw,
      flipAccum: out.flipAccum,
      rollAccum: out.rollAccum,
      stuntFlips: out.stuntFlips,
      stuntRolls: out.stuntRolls,
      lastFlipDir: out.lastFlipDir,
    };
  }
  assert.ok(state.stuntFlips >= 1 && state.lastFlipDir === 'back');
  assert.ok(stuntBanner && stuntBanner.includes('BACKFLIP!'));

  // Motorcycle barrel roll with D
  state = {
    pitch: 0,
    roll: 0,
    yaw: 0,
    flipAccum: 0,
    rollAccum: 0,
    stuntFlips: 0,
    stuntRolls: 0,
    lastFlipDir: null,
  };
  stuntBanner = null;
  for (let i = 0; i < 80; i++) {
    const out = stepVehicleAirStunt(VEHICLE_SPECS.motorcycle, {
      ...state,
      throttle: 0,
      steer: 1,
      dt: 0.016,
    });
    if (out.completedStunt) stuntBanner = out.completedStunt;
    state = {
      pitch: out.pitch,
      roll: out.roll,
      yaw: out.yaw,
      flipAccum: out.flipAccum,
      rollAccum: out.rollAccum,
      stuntFlips: out.stuntFlips,
      stuntRolls: out.stuntRolls,
      lastFlipDir: out.lastFlipDir,
    };
  }
  assert.ok(state.stuntRolls >= 1, `Expected barrel roll, got ${state.stuntRolls}`);
  assert.ok(stuntBanner && stuntBanner.includes('BARREL ROLL!'));

  // Pickup truck clamps nose pitch/roll without flipping
  const truckOut = stepVehicleAirStunt(VEHICLE_SPECS.pickup, {
    pitch: 0.5,
    roll: 0.3,
    yaw: 0,
    throttle: 1,
    steer: 1,
    flipAccum: 0,
    rollAccum: 0,
    stuntFlips: 0,
    stuntRolls: 0,
    lastFlipDir: null,
    dt: 0.5,
  });
  assert.ok(Math.abs(truckOut.pitch) <= 0.581);
  assert.ok(Math.abs(truckOut.roll) <= 0.351);
  assert.equal(truckOut.stuntFlips, 0);
  assert.equal(truckOut.completedStunt, null);
});

test('classifyHarvestMaterial assigns metal, stone, and wood accurately across both maps', () => {
  assert.equal(classifyHarvestMaterial('canyon', 25, 10, 12, 8, 12), 'metal'); // Cinder Yard warehouse
  assert.equal(classifyHarvestMaterial('canyon', 210, -20, 10, 10, 10), 'metal'); // Ironworks
  assert.equal(classifyHarvestMaterial('canyon', -115, -18, 6, 4, 6), 'metal'); // Gas station
  assert.equal(classifyHarvestMaterial('canyon', 0, -205, 8, 9, 8), 'stone'); // Sunburst Spire temple
  assert.equal(classifyHarvestMaterial('canyon', -160, 40, 4, 1.5, 1), 'wood'); // Fence/crate

  assert.equal(classifyHarvestMaterial('classic', 10, 0, 14, 7, 14), 'metal'); // Dusty Depot
  assert.equal(classifyHarvestMaterial('classic', -200, 0, 10, 14, 10), 'stone'); // Tilted Towers
  assert.equal(classifyHarvestMaterial('classic', 220, 180, 4, 1.8, 1.2), 'wood'); // Small prop
});

test('vehicles block ground walk-through, support P2 riding in rear bed, and suppress false bumper rams', () => {
  const pickup: VehiclePhysicsPose = {
    id: 'veh_0',
    kind: 'pickup',
    x: 0,
    y: 2,
    z: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    suspensionY: 0,
    grounded: true,
  };

  // Ground-height actor walking into truck side (x=0.8) gets pushed outside hull (>= 1.03 + 0.42 = 1.45)
  const sideHit = resolveActorAgainstVehicle(
    { x: 0.85, y: 2.0, z: 0.0, vy: 0, radius: 0.42, height: 1.75, wasGrounded: true, previousFloorY: 2.0 },
    pickup
  );
  assert.equal(sideHit.blockedHorizontally, true);
  assert.ok(sideHit.x >= 1.44, `Expected actor pushed outside pickup side >= 1.44, got ${sideHit.x}`);
  assert.equal(sideHit.onVehicle, false);
  assert.equal(isActorAtopVehicle(2.0, 2.0, 0, pickup), false);

  // Actor jumping into the open rear truck bed (z = -1.35) lands cleanly at bed surface (~2.76) & counts atop vehicle
  const bedLand = resolveActorAgainstVehicle(
    { x: 0.0, y: 2.82, z: -1.35, vy: -1.2, radius: 0.42, height: 1.75, wasGrounded: false, previousFloorY: 2.0 },
    pickup
  );
  assert.equal(bedLand.onVehicle, true);
  assert.equal(bedLand.onBed, true);
  assert.ok(bedLand.floorY >= 2.74 && bedLand.floorY <= 2.78, `Expected bed surface ~2.76, got ${bedLand.floorY}`);
  assert.equal(isActorAtopVehicle(0.0, bedLand.floorY, -1.35, pickup), true);

  // Motorcycle rear pillion (z = -0.6) also catches a rider jumping on top
  const bike: VehiclePhysicsPose = { ...pickup, id: 'veh_1', kind: 'motorcycle' };
  const bikeLand = resolveActorAgainstVehicle(
    { x: 0.0, y: 2.95, z: -0.6, vy: -0.5, radius: 0.42, height: 1.75, wasGrounded: false, previousFloorY: 2.0 },
    bike
  );
  assert.equal(bikeLand.onVehicle, true);
  assert.equal(bikeLand.onBed, true);
  assert.ok(bikeLand.floorY >= 2.88 && bikeLand.floorY <= 2.92);
});

test('stepVehicleRiderCarry sticks P2 1:1 to pickup & motorcycle across acceleration, turns, and elevation changes', () => {
  const prevTruck: VehiclePhysicsPose = {
    id: 'veh_0',
    kind: 'pickup',
    x: 0,
    y: 2,
    z: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 18,
    suspensionY: 0,
    grounded: true,
  };
  // Straight steady cruise -> carries P2 cleanly along +Z with zero slip
  const currCruise: VehiclePhysicsPose = { ...prevTruck, z: 0.36, speed: 18 };
  const cruiseOut = stepVehicleRiderCarry({
    x: 0,
    y: 2.76,
    z: -1.35,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    prevVehicle: prevTruck,
    currVehicle: currCruise,
    dt: 0.02,
  });
  assert.equal(cruiseOut.detached, false);
  assert.ok(Math.abs(cruiseOut.z - -0.99) < 0.01, `Expected carried Z ~ -0.99, got ${cruiseOut.z}`);
  assert.equal(cruiseOut.slipVx, 0);
  assert.equal(cruiseOut.slipVz, 0);

  // Hard right turn + boost acceleration sticks P2 with zero slip while rotating carried world offset
  const currTurnRight: VehiclePhysicsPose = { ...prevTruck, z: 0.36, yaw: -0.2, speed: 30 };
  const turnOut = stepVehicleRiderCarry({
    x: 0,
    y: 2.76,
    z: -1.35,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    prevVehicle: prevTruck,
    currVehicle: currTurnRight,
    dt: 0.02,
  });
  assert.equal(turnOut.detached, false);
  assert.equal(turnOut.slipVx, 0);
  assert.equal(turnOut.slipVz, 0);
  assert.ok(Math.abs(turnOut.yaw - -0.2) < 0.001, 'Expected rider yaw to rotate smoothly with turning vehicle');

  // Motorcycle stunt / steep bounce keeps P2 stuck when mountedOnThisVehicle is active
  const bikeLift: VehiclePhysicsPose = {
    ...prevTruck,
    kind: 'motorcycle',
    y: 7.2,
    pitch: 0.9,
    grounded: false,
    speed: 22,
  };
  const bikeCarry = stepVehicleRiderCarry({
    x: 0,
    y: 6.9,
    z: -0.6,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    prevVehicle: { ...prevTruck, kind: 'motorcycle', y: 6.0, grounded: false },
    currVehicle: bikeLift,
    dt: 0.02,
  });
  assert.equal(bikeCarry.detached, false);
  const bikeStick = resolveActorAgainstVehicle(
    {
      x: bikeCarry.x,
      y: 6.9,
      z: bikeCarry.z,
      vy: 0,
      radius: 0.42,
      height: 1.75,
      wasGrounded: true,
      previousFloorY: 0,
      mountedOnThisVehicle: true,
    },
    bikeLift
  );
  assert.equal(bikeStick.onVehicle, true);
  assert.equal(bikeStick.onBed, true);
});

test('gamepad deadzone and standard controller button edge detection work cleanly for P2', () => {
  assert.equal(applyStickDeadzone(0.1, 0.16), 0);
  assert.equal(applyStickDeadzone(-0.15, 0.16), 0);
  assert.ok(applyStickDeadzone(0.6, 0.16) > 0.45 && applyStickDeadzone(0.6, 0.16) < 0.6);
  assert.equal(applyStickDeadzone(-1.0, 0.16), -1);

  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  buttons[0] = { pressed: true, value: 1 }; // A -> jumpJust
  buttons[2] = { pressed: true, value: 1 }; // X -> interactJust + interactHeld
  buttons[7] = { pressed: false, value: 0.8 }; // RT -> fireHeld + fireJust
  const snap1 = mapStandardGamepad([0.5, -0.8, -0.4, 0.05], buttons, []);
  assert.equal(snap1.connected, true);
  assert.ok(snap1.moveRight > 0.3);
  assert.ok(snap1.moveForward > 0.7);
  assert.ok(snap1.lookRight < 0);
  assert.equal(snap1.lookDown, 0);
  assert.equal(snap1.jumpJust, true);
  assert.equal(snap1.interactJust, true);
  assert.equal(snap1.interactHeld, true);
  assert.equal(snap1.fireHeld, true);
  assert.equal(snap1.fireJust, true);

  // Holding on frame 2 suppresses edge-triggered *Just flags while keeping *Held true
  const snap2 = mapStandardGamepad([0, 0, 0, 0], buttons, snap1.nextButtons);
  assert.equal(snap2.jumpJust, false);
  assert.equal(snap2.interactJust, false);
  assert.equal(snap2.interactHeld, true);
  assert.equal(snap2.fireHeld, true);
  assert.equal(snap2.fireJust, false);
});

test('Duos DBNO bleed-out pauses during revive, completes at 40 HP, or bleeds out at 0s', () => {
  let downed = { downed: true, bleedOut: DUO_BLEEDOUT_SECONDS, reviveProgress: 0, health: 100 };
  // Tick without revive -> bleedOut decreases
  const t1 = stepDownedState(downed, false, 5);
  assert.equal(t1.downed, true);
  assert.equal(t1.bleedOut, DUO_BLEEDOUT_SECONDS - 5);
  assert.equal(t1.revived, false);

  // Hold revive -> bleedOut pauses and revive completes at DUO_REVIVE_DURATION
  const t2 = stepDownedState(t1, true, 1.0);
  assert.equal(t2.bleedOut, t1.bleedOut);
  assert.equal(t2.revived, false);
  const t3 = stepDownedState(t2, true, DUO_REVIVE_DURATION);
  assert.equal(t3.downed, false);
  assert.equal(t3.revived, true);
  assert.equal(t3.health, DUO_REVIVE_HEALTH);

  // Full bleed-out eliminates actor
  const bled = stepDownedState({ downed: true, bleedOut: 1.0, reviveProgress: 0, health: 5 }, false, 1.5);
  assert.equal(bled.downed, false);
  assert.equal(bled.bledOut, true);
  assert.equal(bled.health, 0);
});

test('weapon recoil kicks upward smoothly, scales down on ADS, decays cleanly, and grappler pulls with vault', () => {
  const hip = computeWeaponRecoilKick('pump_shotgun', false, () => 0.75);
  const ads = computeWeaponRecoilKick('pump_shotgun', true, () => 0.75);
  assert.ok(hip.pitchKick < 0, 'Expected negative pitch kick (upward recoil)');
  assert.ok(Math.abs(ads.pitchKick) < Math.abs(hip.pitchKick));

  const decayed = decayRecoil(hip.pitchKick, hip.yawKick, 0.25);
  assert.ok(Math.abs(decayed.pitchRecoil) < Math.abs(hip.pitchKick) * 0.2);

  const farPull = computeGrapplePullVelocity(0, 2, 0, 20, 12, 0);
  assert.equal(farPull.arrived, false);
  assert.ok(farPull.vx > 20);
  assert.ok(farPull.vy > 10);

  const arrivePull = computeGrapplePullVelocity(19, 12, 0, 20, 12, 0);
  assert.equal(arrivePull.arrived, true);
  assert.ok(arrivePull.vy >= 9.0, 'Expected arrival vault upward lift');

  assert.equal(resolveKeybindCode({ interact: 'KeyF' }, 'interact'), 'KeyF');
  assert.equal(resolveKeybindCode(undefined, 'build'), 'KeyQ');
  assert.equal(formatKeyCodeLabel('Space'), 'SPACE');
  assert.equal(formatKeyCodeLabel('KeyF'), 'F');
  assert.equal(formatKeyCodeLabel('ControlLeft'), 'CTRL');
});

test('bot aiming accuracy scales upward at higher health thresholds while staying fair', () => {
  const base = 0.55;
  const fullHp = computeHealthScaledAccuracy(base, 100, 100, 50, 100);
  const highHp = computeHealthScaledAccuracy(base, 80, 100, 0, 100);
  const midHp = computeHealthScaledAccuracy(base, 55, 100, 0, 100);
  const lowHp = computeHealthScaledAccuracy(base, 20, 100, 0, 100);

  assert.ok(fullHp > highHp, 'Expected shielded full health to beat unshielded high health');
  assert.ok(highHp > midHp, 'Expected high health accuracy to beat mid health');
  assert.ok(midHp > lowHp, 'Expected mid health accuracy to beat critically low health');
  assert.ok(fullHp <= 0.95 && lowHp >= 0.15, 'Accuracy must stay clamped in [0.15, 0.95]');

  const stepHigh = computeBotAimStep(0, 1.0, 2.6, 0.05, highHp, 24, 4, false, 0.95);
  const stepLow = computeBotAimStep(0, 1.0, 2.6, 0.05, lowHp, 24, 4, false, 0.2);
  assert.ok(stepHigh.spread < stepLow.spread, 'High health bot should have tighter spread');
  assert.ok(stepHigh.yaw > stepLow.yaw, 'High health bot should track target faster');
});

test('computeBotFlankPoint adapts angle and radius by archetype, LOS, and health', () => {
  const flankOpen = computeBotFlankPoint({
    botX: 0,
    botZ: 20,
    targetX: 0,
    targetZ: 0,
    flankSide: 1,
    archetype: 'flanker',
    weaponRange: 180,
    hasLOS: true,
    healthRatio: 0.9,
  });
  const flankBlocked = computeBotFlankPoint({
    botX: 0,
    botZ: 20,
    targetX: 0,
    targetZ: 0,
    flankSide: 1,
    archetype: 'flanker',
    weaponRange: 180,
    hasLOS: false,
    healthRatio: 0.9,
  });
  assert.ok(Math.abs(flankBlocked.angleOffset) > Math.abs(flankOpen.angleOffset));

  const sniperPt = computeBotFlankPoint({
    botX: 0,
    botZ: 25,
    targetX: 0,
    targetZ: 0,
    flankSide: -1,
    archetype: 'sniper',
    weaponRange: 300,
    hasLOS: true,
    healthRatio: 0.9,
  });
  const rusherPt = computeBotFlankPoint({
    botX: 0,
    botZ: 25,
    targetX: 0,
    targetZ: 0,
    flankSide: -1,
    archetype: 'rusher',
    weaponRange: 70,
    hasLOS: true,
    healthRatio: 0.9,
  });
  assert.ok(sniperPt.radius > rusherPt.radius + 10);
  assert.ok(sniperPt.angleOffset < 0 && rusherPt.angleOffset < 0);

  const hurtPt = computeBotFlankPoint({
    botX: 0,
    botZ: 20,
    targetX: 0,
    targetZ: 0,
    flankSide: 1,
    archetype: 'flanker',
    weaponRange: 180,
    hasLOS: true,
    healthRatio: 0.25,
  });
  assert.ok(hurtPt.radius > flankOpen.radius, 'Low health bot should flank wider');
});

test('chooseBotTacticalBuild picks reload cover, L-box panic cover, flank walls, and ramp pushes', () => {
  const noMats = chooseBotTacticalBuild({
    archetype: 'builder',
    mats: 5,
    healthRatio: 0.4,
    threatDist: 20,
    wasHitRecently: true,
    isReloading: false,
    hasLOS: true,
    isDuelBot: false,
    strafeDir: 1,
    flanking: false,
  });
  assert.equal(noMats.shouldBuild, false);

  const reloadCover = chooseBotTacticalBuild({
    archetype: 'flanker',
    mats: 30,
    healthRatio: 0.8,
    threatDist: 22,
    wasHitRecently: false,
    isReloading: true,
    hasLOS: true,
    isDuelBot: false,
    strafeDir: 1,
    flanking: false,
  });
  assert.equal(reloadCover.reason, 'reload_cover');
  assert.equal(reloadCover.pieces[0].piece, 'wall');
  assert.equal(reloadCover.shouldCrouch, true);

  const panicBox = chooseBotTacticalBuild({
    archetype: 'survivor',
    mats: 40,
    healthRatio: 0.35,
    threatDist: 18,
    wasHitRecently: true,
    isReloading: false,
    hasLOS: true,
    isDuelBot: false,
    strafeDir: -1,
    flanking: false,
  });
  assert.equal(panicBox.reason, 'panic_box');
  assert.equal(panicBox.pieces.length, 2);
  assert.equal(panicBox.pieces[0].material, 'metal');
  assert.equal(panicBox.shouldStrafeFlip, true);

  const rampPush = chooseBotTacticalBuild({
    archetype: 'builder',
    mats: 50,
    healthRatio: 0.9,
    threatDist: 24,
    wasHitRecently: false,
    isReloading: false,
    hasLOS: true,
    isDuelBot: false,
    strafeDir: 1,
    flanking: false,
  });
  assert.equal(rampPush.reason, 'ramp_push');
  assert.equal(rampPush.pieces[0].piece, 'ramp');
  assert.equal(rampPush.pieces.length, 2);
});

test('progression system tracks Battle Pass tiers, daily quests, and claim rewards', async () => {
  const {
    createInitialProgression,
    recordMatchProgression,
    claimQuestReward,
    getBattlePassStatus,
    ensureDailyQuests,
  } = await import('./progression.ts');

  const init = createInitialProgression('2026-12-22');
  assert.equal(init.quests.length, 3);
  assert.equal(getBattlePassStatus(init.xp).tier, 1);

  const afterMatch = recordMatchProgression(
    init,
    {
      xpEarned: 1250,
      eliminations: 7,
      damageDealt: 950,
      structuresBuilt: 32,
      chestsOpened: 4,
      victory: true,
      rebootsDone: 1,
    },
    '2026-12-22'
  );
  assert.equal(afterMatch.tierBefore, 1);
  assert.equal(afterMatch.tierAfter, 2);
  assert.equal(afterMatch.leveledUp, true);
  const afterMatch2 = recordMatchProgression(
    afterMatch.state,
    {
      xpEarned: 150,
      eliminations: 1,
      damageDealt: 100,
      structuresBuilt: 2,
      chestsOpened: 1,
      victory: false,
      rebootsDone: 0,
    },
    '2026-12-22'
  );
  assert.ok(afterMatch2.state.quests.every((q) => q.progress >= q.goal), 'All 3 daily quests should complete after 2 huge matches');

  const firstQuest = afterMatch2.state.quests[0];
  const claimed = claimQuestReward(afterMatch2.state, firstQuest.id);
  assert.equal(claimed.awardedXp, firstQuest.xpReward);
  const doubleClaim = claimQuestReward(claimed.state, firstQuest.id);
  assert.equal(doubleClaim.awardedXp, 0);

  const rolledDay = ensureDailyQuests(claimed.state, '2026-12-23');
  assert.equal(rolledDay.dateKey, '2026-12-23');
  assert.ok(rolledDay.quests.every((q) => q.progress === 0 && !q.claimed));
});

test('new modes, bot difficulties, reboot vans, storm guide line, and damage arcs behave accurately', () => {
  assert.equal(GAME_MODE_LIST.length, 6);
  assert.equal(GUN_GAME_LADDER.length, 12);
  assert.ok(REBOOT_VAN_SPOTS.classic.length >= 4 && REBOOT_VAN_SPOTS.canyon.length >= 4);
  assert.ok(BOT_DIFFICULTY_PROFILES.pro.accuracyMult > BOT_DIFFICULTY_PROFILES.sweat.accuracyMult);
  assert.ok(BOT_DIFFICULTY_PROFILES.sweat.accuracyMult > BOT_DIFFICULTY_PROFILES.casual.accuracyMult);

  const inside = computeStormGuidePoint(10, 10, 0, 0, 50);
  assert.equal(inside.active, false);
  const outside = computeStormGuidePoint(100, 0, 0, 0, 40);
  assert.equal(outside.active, true);
  assert.equal(outside.distanceM, 60);
  assert.ok(outside.targetX > 35 && outside.targetX <= 40);

  // Player facing north (yaw = 0 -> fwd = (0, -1), right = (1, 0))
  const ahead = computeDamageDirectionAngle(0, 0, 0, 0, -20);
  const right = computeDamageDirectionAngle(0, 0, 0, 20, 0);
  const left = computeDamageDirectionAngle(0, 0, 0, -20, 0);
  const behind = computeDamageDirectionAngle(0, 0, 0, 0, 20);
  assert.ok(Math.abs(ahead) < 0.01);
  assert.ok(Math.abs(right - Math.PI / 2) < 0.01);
  assert.ok(Math.abs(left + Math.PI / 2) < 0.01);
  assert.ok(Math.abs(Math.abs(behind) - Math.PI) < 0.01);
});

test('zipDownload validates real ZIP headers and builds valid CRC32 fallback archives', async () => {
  const { isValidZipBytes, buildValidZip, crc32, formatByteSize } = await import('./zipDownload.ts');

  const encoder = new TextEncoder();
  const fakeHtml = encoder.encode('<!doctype html><html><body>Error 404</body></html>');
  assert.equal(isValidZipBytes(fakeHtml), false);
  assert.equal(isValidZipBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04])), false);

  const readme = encoder.encode('Hello PS1 Fortnite');
  assert.equal(crc32(encoder.encode('123456789')), 0xcbf43926);

  const archive = buildValidZip([
    { name: 'index.html', data: encoder.encode('<!doctype html><html></html>') },
    { name: 'README.txt', data: readme },
  ]);
  assert.equal(isValidZipBytes(archive), true);
  assert.ok(archive.byteLength > readme.byteLength + 100);
  assert.equal(formatByteSize(1536), '2 KB');
  assert.equal(formatByteSize(2 * 1024 * 1024), '2.0 MB');
});

test('isTypingTarget detects editable inputs and ignores non-editable targets', async () => {
  const { isTypingTarget } = await import('./rules.ts');

  assert.equal(isTypingTarget(null), false);
  assert.equal(isTypingTarget({ tagName: 'DIV' } as unknown as EventTarget), false);
  assert.equal(isTypingTarget({ tagName: 'BUTTON' } as unknown as EventTarget), false);
  assert.equal(isTypingTarget({ tagName: 'INPUT' } as unknown as EventTarget), true);
  assert.equal(isTypingTarget({ tagName: 'textarea' } as unknown as EventTarget), true);
  assert.equal(isTypingTarget({ tagName: 'SELECT' } as unknown as EventTarget), true);
  assert.equal(isTypingTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget), true);
  assert.equal(
    isTypingTarget({ tagName: 'DIV', getAttribute: (k: string) => (k === 'role' ? 'textbox' : null) } as unknown as EventTarget),
    true
  );
});

test('computeLobbySquadSlots places joined player in P2 slot and fills P3/P4 for trios and squads', async () => {
  const { computeLobbySquadSlots } = await import('./rules.ts');

  // Solo lobby
  const solo = computeLobbySquadSlots({
    myPlayerId: 'me',
    myDisplayName: 'Alex',
    mySkinId: 'ramirez',
    hostId: null,
    roomMembers: [],
    twoPlayerMode: false,
    p2SkinId: 'jonesy',
  });
  assert.equal(solo.length, 4);
  assert.equal(solo[0].occupied, true);
  assert.equal(solo[0].isLocalPlayer, true);
  assert.equal(solo[1].occupied, false);
  assert.equal(solo[2].occupied, false);
  assert.equal(solo[3].occupied, false);

  // Joining someone else's lobby puts me in P2 (slot 1)!
  const joined = computeLobbySquadSlots({
    myPlayerId: 'guest',
    myDisplayName: 'Guest',
    mySkinId: 'reaper',
    hostId: 'host',
    roomMembers: [
      { playerId: 'host', displayName: 'Host', skinId: 'jonesy' },
      { playerId: 'guest', displayName: 'Guest', skinId: 'peely' },
    ],
    twoPlayerMode: false,
    p2SkinId: 'jonesy',
  });
  assert.equal(joined[0].playerId, 'host');
  assert.equal(joined[0].isHost, true);
  assert.equal(joined[0].isLocalPlayer, false);
  assert.equal(joined[1].playerId, 'guest');
  assert.equal(joined[1].isLocalPlayer, true);
  assert.equal(joined[1].skinId, 'reaper'); // uses my live selected skin
  assert.equal(joined[2].occupied, false);
  assert.equal(joined[3].occupied, false);

  // Full 4-player squad fills P1, P2, P3, P4
  const squad = computeLobbySquadSlots({
    myPlayerId: 'p3',
    myDisplayName: 'Tri',
    mySkinId: 'skull',
    hostId: 'p1',
    roomMembers: [
      { playerId: 'p2', displayName: 'Two', skinId: 'jonesy' },
      { playerId: 'p1', displayName: 'One', skinId: 'ramirez' },
      { playerId: 'p3', displayName: 'Tri', skinId: 'skull' },
      { playerId: 'p4', displayName: 'Quad', skinId: 'peely' },
    ],
    twoPlayerMode: false,
    p2SkinId: 'jonesy',
  });
  assert.equal(squad[0].playerId, 'p1');
  assert.equal(squad[1].playerId, 'p2');
  assert.equal(squad[2].playerId, 'p3');
  assert.equal(squad[2].isLocalPlayer, true);
  assert.equal(squad[3].playerId, 'p4');
});

test('DEFAULT_KEYBINDS match Fortnite PC defaults and formatKeyCodeLabel handles new bindings', () => {
  assert.deepEqual(DEFAULT_KEYBINDS, {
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
  });
  assert.equal(formatKeyCodeLabel('Backspace'), 'BKSP');
  assert.equal(formatKeyCodeLabel('Backquote'), '~');
  assert.equal(formatKeyCodeLabel('KeyZ'), 'Z');
  assert.equal(formatKeyCodeLabel('ShiftLeft'), 'SHIFT');
});

test('Builder Pro gamepad layout and 1P-4P controller assignment map cleanly', () => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  buttons[3] = { pressed: true, value: 1 }; // Y -> pickaxeJust
  buttons[9] = { pressed: true, value: 1 }; // Start -> pauseJust
  buttons[10] = { pressed: true, value: 1 }; // L3 -> sprintHeld + boostHeld
  buttons[12] = { pressed: true, value: 1 }; // D-Pad Up -> buildPieceCycleJust
  buttons[13] = { pressed: true, value: 1 }; // D-Pad Down -> emoteJust
  buttons[14] = { pressed: true, value: 1 }; // D-Pad Left -> buildMatCycleJust
  buttons[15] = { pressed: true, value: 1 }; // D-Pad Right -> editJust

  const snap = mapStandardGamepad([0, 0, 0, 0], buttons, [], 'Sony DualSense Wireless Controller', 2);
  assert.equal(snap.padIndex, 2);
  assert.equal(snap.label, 'PS5 #3');
  assert.equal(snap.pickaxeJust, true);
  assert.equal(snap.pauseJust, true);
  assert.equal(snap.sprintHeld, true);
  assert.equal(snap.boostHeld, true);
  assert.equal(snap.buildPieceCycleJust, true);
  assert.equal(snap.emoteJust, true);
  assert.equal(snap.buildMatCycleJust, true);
  assert.equal(snap.editJust, true);

  // Solo -> Pad 0 goes to P1
  assert.deepEqual(assignControllersToPlayers(1, 1, false), { 1: 0, 2: null, 3: null, 4: null });
  // 2P with 1 pad & P1 on KB+M -> Pad 0 goes to P2 automatically
  assert.deepEqual(assignControllersToPlayers(1, 2, false), { 1: null, 2: 0, 3: null, 4: null });
  // 2P with 1 pad & P1 Controller enabled -> Pad 0 goes to P1
  assert.deepEqual(assignControllersToPlayers(1, 2, true), { 1: 0, 2: null, 3: null, 4: null });
  // 4P with 3 pads & P1 on KB+M -> P2=Pad0, P3=Pad1, P4=Pad2
  assert.deepEqual(assignControllersToPlayers(3, 4, false), { 1: null, 2: 0, 3: 1, 4: 2 });
  // 4P with 4 pads -> every player gets their own pad sequentially
  assert.deepEqual(assignControllersToPlayers(4, 4, false), { 1: 0, 2: 1, 3: 2, 4: 3 });
});

test('computeLobbySquadSlots populates P1-P4 pedestals for 3P and 4P local split-screen', async () => {
  const { computeLobbySquadSlots } = await import('./rules.ts');

  const quad = computeLobbySquadSlots({
    myPlayerId: 'local_p1',
    myDisplayName: 'You',
    mySkinId: 'ramirez',
    hostId: null,
    roomMembers: [],
    twoPlayerMode: true,
    splitPlayerCount: 4,
    p2SkinId: 'jonesy',
    p3SkinId: 'peely',
    p4SkinId: 'skull',
  });
  assert.equal(quad[0].skinId, 'ramirez');
  assert.equal(quad[0].isLocalPlayer, true);
  assert.equal(quad[1].skinId, 'jonesy');
  assert.equal(quad[1].isLocalSplitP2, true);
  assert.equal(quad[2].skinId, 'peely');
  assert.equal(quad[2].isLocalSplitP2, true);
  assert.equal(quad[3].skinId, 'skull');
  assert.equal(quad[3].isLocalSplitP2, true);
});

test('Frostbite Isle exposes 4 themed POIs, Frosty Peaks mountain, Glacier Fort bluff, Frozen Harbor bay, winding river, and Reboot Vans', () => {
  assert.equal(ISLAND_MAPS.some((m) => m.id === 'frostbite'), true);
  assert.equal(FROSTBITE_POIS.length, 4);
  assert.deepEqual(getIslandPois('frostbite'), FROSTBITE_POIS);
  assert.deepEqual(getIslandPois('canyon'), CANYON_POIS);
  assert.deepEqual(getIslandPois('classic'), POIS);
  assert.equal(REBOOT_VAN_SPOTS.frostbite.length, 4);

  const expectedIds = ['frosty_peaks', 'glacier_fort', 'timber_pines', 'frozen_harbor'];
  for (const id of expectedIds) {
    assert.ok(FROSTBITE_POIS.some((p) => p.id === id), `Missing Frostbite POI ${id}`);
  }

  const peakH = frostbiteGroundHeightAt(0, -292);
  const villageH = frostbiteGroundHeightAt(0, 0);
  const fortBluffH = frostbiteGroundHeightAt(-235, -15);
  assert.ok(peakH > villageH + 30, `Expected Frosty Peaks summit (${peakH}) well above central village (${villageH})`);
  assert.ok(fortBluffH > 9.0, `Expected Glacier Fort bluff (${fortBluffH}) > 9.0`);
  assert.equal(isOnFrozenLakeIce(35, 296), true);
  assert.equal(isInFrostbiteWater(0, 296), true);
  assert.equal(isInFrostbiteWater(frostbiteMainRiverCenterX(-12), -12), true);
  assert.equal(isInFrostbiteWater(480, 480), true);

  for (const poi of FROSTBITE_POIS) {
    assert.equal(getNearestPOI(poi.x, poi.z, 'frostbite'), poi.name);
  }
});

test('Boss/Vault spots, Shockwave 0.5s fuse + dash impulse, Aim Assist, and Lobby Poses work cleanly', () => {
  for (const mapId of ['classic', 'canyon', 'frostbite'] as const) {
    const spot = BOSS_VAULT_SPOTS[mapId];
    assert.ok(spot && spot.bossName.length > 0 && spot.poiName.length > 0);
    assert.ok(Math.hypot(spot.bossX - spot.vaultX, spot.bossZ - spot.vaultZ) < 40);
  }

  assert.equal(SHOCKWAVE_FUSE_DELAY, 0.5);

  const hit = computeShockwaveImpulse(3, 1.0, 0, 0, 0.2, 0, 11.5);
  assert.equal(hit.hit, true);
  assert.equal(hit.grantFallImmunity, true);
  assert.ok(hit.vx > 22, `Expected strong outward +X shockwave dash launch, got ${hit.vx}`);
  assert.ok(hit.vy > 20, `Expected high upward shockwave lift, got ${hit.vy}`);

  // When detonating directly underneath the player, fallback direction still launches forward!
  const selfDash = computeShockwaveImpulse(0, 0.2, 0, 0, 0.0, 0, 11.5, 0, -1);
  assert.equal(selfDash.hit, true);
  assert.ok(selfDash.vz < -20, `Expected forward -Z fallback dash impulse, got ${selfDash.vz}`);
  assert.ok(selfDash.vy > 24, `Expected upward self-launch lift, got ${selfDash.vy}`);

  const miss = computeShockwaveImpulse(25, 1, 0, 0, 0, 0, 11.5);
  assert.equal(miss.hit, false);
  assert.equal(miss.grantFallImmunity, false);

  const off = applyControllerAimAssist({
    lookRight: 0.8,
    lookDown: 0.4,
    yaw: 0,
    pitch: 0,
    originX: 0,
    originY: 1.6,
    originZ: 0,
    targets: [{ x: 0, y: 1.6, z: -20 }],
    isAiming: true,
    dt: 0.016,
    enabled: false,
  });
  assert.equal(off.yawPull, 0);
  assert.equal(off.pitchPull, 0);
  assert.equal(off.lockedTarget, false);

  const on = applyControllerAimAssist({
    lookRight: 0.2,
    lookDown: 0,
    yaw: 0,
    pitch: 0,
    originX: 0,
    originY: 1.6,
    originZ: 0,
    targets: [{ x: 1.2, y: 1.6, z: -18 }],
    isAiming: true,
    dt: 0.016,
    enabled: true,
  });
  assert.equal(on.lockedTarget, true);
  assert.ok(Math.abs(on.lookRight) < 0.2, 'Expected sticky friction slowdown near target');
  assert.ok(on.yawPull !== 0, 'Expected gentle rotational pull toward target');

  assert.equal(LOBBY_POSES.length, 6);
  assert.equal(new Set(LOBBY_POSES.map((p) => p.id)).size, 6);
});

test('Mythic weapons are boss-only, Shockwave Hammer has infinite uses, and Exotic loot/mechanics work cleanly', () => {
  assert.equal(MYTHIC_WEAPON_IDS.length, 6);
  assert.equal(EXOTIC_WEAPON_IDS.length, 6);

  for (const mid of MYTHIC_WEAPON_IDS) {
    assert.equal(WEAPON_DEFS[mid].isBossOnly, true, `Mythic ${mid} must be flagged isBossOnly`);
    assert.equal(isBossOnlyMythic(mid), true);
  }
  for (const eid of EXOTIC_WEAPON_IDS) {
    assert.equal(WEAPON_DEFS[eid].isExotic, true, `Exotic ${eid} must be flagged isExotic`);
    assert.equal(isExoticWeapon(eid), true);
    assert.equal(isBossOnlyMythic(eid), false);
  }

  assert.equal(WEAPON_DEFS.shockwave_hammer.infiniteUses, true);
  assert.equal(WEAPON_DEFS.infinity_blade.infiniteUses, true);
  assert.equal(WEAPON_DEFS.icy_grappler.infiniteUses, true);

  for (const mapId of ['classic', 'canyon', 'frostbite'] as const) {
    const spot = BOSS_VAULT_SPOTS[mapId];
    assert.equal(isBossOnlyMythic(spot.bossWeapon), true);
    assert.equal(isBossOnlyMythic(spot.bonusMythic), true);
    assert.ok(spot.extraMythic && isBossOnlyMythic(spot.extraMythic));
  }

  const slamHit = computeHammerSlamImpulse(4, 0, 0, 0, 0, 0, 13.5);
  assert.equal(slamHit.hit, true);
  assert.ok(slamHit.damage >= 90 && slamHit.damage <= 115, `Expected buffed hammer damage 90-115, got ${slamHit.damage}`);
  assert.ok(slamHit.vx > 20 && slamHit.vy > 14, `Expected stronger hammer launch (${slamHit.vx}, ${slamHit.vy})`);
  const slamMiss = computeHammerSlamImpulse(20, 0, 0, 0, 0, 0, 13.5);
  assert.equal(slamMiss.hit, false);
  assert.equal(slamMiss.damage, 0);

  const healed = computeChugSplashHeal(90, 20);
  assert.equal(healed.health, 100);
  assert.equal(healed.shield, 45);
  assert.equal(healed.gained, 35);
  const full = computeChugSplashHeal(100, 100);
  assert.equal(full.gained, 0);

  let seed = 999111;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 600; i++) {
    const loot = rollSupplyDropWeaponLoot(rng);
    assert.equal(isBossOnlyMythic(loot.id), false);
    assert.notEqual(loot.rarity, 'mythic');
    if (isExoticWeapon(loot.id)) assert.equal(loot.rarity, 'exotic');
  }
});

test('stepStamina keeps sprint infinite with full stamina and zero exhaustion', () => {
  // Sprinting while moving never drains stamina and never triggers regen delay
  const s = stepStamina(STAMINA_MAX, 0, false, true, true, 1.5);
  assert.equal(s.isSprinting, true);
  assert.equal(s.stamina, STAMINA_MAX);
  assert.equal(s.regenDelay, 0);
  assert.equal(s.exhausted, false);

  // Even previously low/exhausted inputs immediately recover to full infinite stamina
  const recovered = stepStamina(0, 1.0, true, true, true, 0.01);
  assert.equal(recovered.stamina, STAMINA_MAX);
  assert.equal(recovered.exhausted, false);
  assert.equal(recovered.isSprinting, true);

  // Not holding sprint stops sprinting while staying full
  const idle = stepStamina(STAMINA_MAX, 0, false, false, true, 0.1);
  assert.equal(idle.isSprinting, false);
  assert.equal(idle.stamina, STAMINA_MAX);
});

test('stepSlidePhysics accelerates downhill, drags uphill, steers subtly, and exits below min speed', () => {
  // Flat ground gradually decays speed
  const flat = stepSlidePhysics({
    dirX: 0,
    dirZ: -1,
    speed: SLIDE_ENTRY_BOOST,
    timer: 0,
    steerX: 0,
    steerZ: 0,
    slopeX: 0,
    slopeZ: 0,
    dt: 0.1,
  });
  assert.equal(flat.active, true);
  assert.ok(flat.speed < SLIDE_ENTRY_BOOST);

  // Downhill toward -Z means dH/dZ > 0 (height drops as Z decreases)
  const downhill = stepSlidePhysics({
    dirX: 0,
    dirZ: -1,
    speed: 12.0,
    timer: 0,
    steerX: 0,
    steerZ: 0,
    slopeX: 0,
    slopeZ: 0.55,
    dt: 0.1,
  });
  assert.equal(downhill.active, true);
  assert.ok(downhill.speed > 12.0, 'expected downhill slope to accelerate slide');

  // Uphill toward -Z means dH/dZ < 0 (height rises as Z decreases)
  const uphill = stepSlidePhysics({
    dirX: 0,
    dirZ: -1,
    speed: 12.0,
    timer: 0,
    steerX: 0,
    steerZ: 0,
    slopeX: 0,
    slopeZ: -0.55,
    dt: 0.1,
  });
  assert.ok(uphill.speed < flat.speed - 0.5 || uphill.speed < 10.6, 'expected uphill slope to drag harder than flat');

  // Slow slide deactivates cleanly
  const slow = stepSlidePhysics({
    dirX: 1,
    dirZ: 0,
    speed: SLIDE_MIN_SPEED - 0.05,
    timer: 0.4,
    steerX: 0,
    steerZ: 0,
    slopeX: 0,
    slopeZ: 0,
    dt: 0.1,
  });
  assert.equal(slow.active, false);
});

test('computeSlideJumpLaunch and stepSlideJumpAir deliver fast high launches and preserve momentum in air', () => {
  const launch = computeSlideJumpLaunch(0, -1, SLIDE_ENTRY_BOOST);
  assert.equal(launch.vy, SLIDE_JUMP_VY);
  assert.ok(launch.vy > 11.5, 'expected boosted slide jump vertical impulse');
  assert.ok(launch.launchSpeed > 20, 'expected boosted slide jump horizontal speed');

  // Preserve speed over multiple air steps while steering gently
  let vx = launch.vx;
  let vz = launch.vz;
  for (let i = 0; i < 10; i++) {
    const air = stepSlideJumpAir(vx, vz, 0.3, -1, 0.05);
    vx = air.vx;
    vz = air.vz;
  }
  const finalSpeed = Math.hypot(vx, vz);
  assert.ok(finalSpeed > 19.0, `expected airborne slide-jump speed to stay high, got ${finalSpeed}`);
  assert.ok(vx > 0.5, 'expected subtle lateral air-steering while soaring');
});

test('findMantleLedge finds valid climbable walls, rejects out-of-range heights and blocked headroom', () => {
  const flatGround = () => 0;
  const goodWall = { minX: -2, maxX: 2, minY: 0, maxY: 1.8, minZ: -3, maxZ: -1 };
  const ledge = findMantleLedge({
    x: 0,
    y: 0,
    z: -0.1,
    fwdX: 0,
    fwdZ: -1,
    colliders: [goodWall],
    terrainHeightAt: flatGround,
  });
  assert.ok(ledge, 'expected climbable ledge to be detected');
  assert.equal(ledge.ledgeY, 1.8);
  assert.ok(ledge.targetY >= 1.8);

  // Too low (step height)
  const lowStep = { minX: -2, maxX: 2, minY: 0, maxY: MANTLE_MIN_HEIGHT - 0.2, minZ: -3, maxZ: -1 };
  assert.equal(
    findMantleLedge({ x: 0, y: 0, z: -0.1, fwdX: 0, fwdZ: -1, colliders: [lowStep], terrainHeightAt: flatGround }),
    null
  );

  // Too high (out of reach)
  const tallWall = { minX: -2, maxX: 2, minY: 0, maxY: MANTLE_MAX_REACH_Y + 0.8, minZ: -3, maxZ: -1 };
  assert.equal(
    findMantleLedge({ x: 0, y: 0, z: -0.1, fwdX: 0, fwdZ: -1, colliders: [tallWall], terrainHeightAt: flatGround }),
    null
  );

  // Blocked headroom directly above landing spot
  const blocker = { minX: -2, maxX: 2, minY: 1.9, maxY: 4.0, minZ: -3, maxZ: -1 };
  assert.equal(
    findMantleLedge({
      x: 0,
      y: 0,
      z: -0.1,
      fwdX: 0,
      fwdZ: -1,
      colliders: [goodWall, blocker],
      terrainHeightAt: flatGround,
    }),
    null
  );

  // Angled side-catch succeeds thanks to forgiving multi-ray probe fan
  const angled = findMantleLedge({
    x: 0,
    y: 0,
    z: -0.1,
    fwdX: 0.34,
    fwdZ: -0.94,
    colliders: [goodWall],
    terrainHeightAt: flatGround,
  });
  assert.ok(angled, 'expected angled side approach to catch ledge');
});

test('sampleMantleArc starts at actor origin, clears the ledge lip, and lands cleanly on target', () => {
  const ledge = {
    startX: 0,
    startY: 0.2,
    startZ: 0,
    ledgeY: 1.8,
    targetX: 0,
    targetY: 1.8,
    targetZ: -1.4,
    faceX: 0,
    faceZ: -1,
  };
  const p0 = sampleMantleArc(ledge, 0);
  const pCatch = sampleMantleArc(ledge, 0.36);
  const pVault = sampleMantleArc(ledge, 0.54);
  const pEnd = sampleMantleArc(ledge, 1);

  assert.equal(p0.x, ledge.startX);
  assert.equal(p0.y, ledge.startY);
  assert.equal(p0.z, ledge.startZ);
  assert.ok(pCatch.y > ledge.ledgeY + 0.1, 'expected phase-1 catch to pull chest above lip');
  assert.ok(pVault.y > ledge.ledgeY + 0.2, 'expected phase-2 vault arc peak above ledge');
  assert.equal(pEnd.x, ledge.targetX);
  assert.equal(pEnd.y, ledge.targetY);
  assert.equal(pEnd.z, ledge.targetZ);
});

test('resolveWeaponAnimStyle maps every weapon family, gadget, and consumable to its custom style', () => {
  assert.equal(resolveWeaponAnimStyle(null), 'unarmed');
  assert.equal(resolveWeaponAnimStyle({ uid: '1', kind: 'weapon', id: 'pickaxe', rarity: 'common', ammoInMag: 0, count: 1 }), 'pickaxe');
  assert.equal(resolveWeaponAnimStyle({ uid: '2', kind: 'weapon', id: 'shockwave_hammer', rarity: 'mythic', ammoInMag: 0, count: 1 }), 'hammer');
  assert.equal(resolveWeaponAnimStyle({ uid: '3', kind: 'weapon', id: 'infinity_blade', rarity: 'mythic', ammoInMag: 0, count: 1 }), 'blade');
  assert.equal(resolveWeaponAnimStyle({ uid: '4', kind: 'weapon', id: 'assault_rifle', rarity: 'legendary', ammoInMag: 30, count: 1 }), 'rifle');
  assert.equal(resolveWeaponAnimStyle({ uid: '5', kind: 'weapon', id: 'pump_shotgun', rarity: 'rare', ammoInMag: 5, count: 1 }), 'shotgun');
  assert.equal(resolveWeaponAnimStyle({ uid: '6', kind: 'weapon', id: 'smg', rarity: 'uncommon', ammoInMag: 30, count: 1 }), 'smg');
  assert.equal(resolveWeaponAnimStyle({ uid: '7', kind: 'weapon', id: 'bolt_sniper', rarity: 'epic', ammoInMag: 1, count: 1 }), 'sniper');
  assert.equal(resolveWeaponAnimStyle({ uid: '8', kind: 'weapon', id: 'pistol', rarity: 'common', ammoInMag: 16, count: 1 }), 'pistol');
  assert.equal(resolveWeaponAnimStyle({ uid: '9', kind: 'weapon', id: 'rocket_launcher', rarity: 'legendary', ammoInMag: 1, count: 1 }), 'launcher');
  assert.equal(resolveWeaponAnimStyle({ uid: '10', kind: 'weapon', id: 'grappler', rarity: 'epic', ammoInMag: 10, count: 1 }), 'grappler');
  assert.equal(resolveWeaponAnimStyle({ uid: '11', kind: 'weapon', id: 'shockwave_grenade', rarity: 'epic', ammoInMag: 0, count: 2 }), 'grenade');
  assert.equal(resolveWeaponAnimStyle({ uid: '12', kind: 'consumable', id: 'medkit', rarity: 'uncommon', ammoInMag: 0, count: 1 }), 'consumable');
});

test('resolveTouchControlsActive honors auto, on, and off modes accurately', () => {
  assert.equal(resolveTouchControlsActive('on', false), true);
  assert.equal(resolveTouchControlsActive('off', true), false);
  assert.equal(resolveTouchControlsActive('auto', true), true);
  assert.equal(resolveTouchControlsActive('auto', false), false);
  assert.equal(resolveTouchControlsActive(undefined, true), true);
  assert.equal(resolveTouchControlsActive(undefined, false), false);
});

test('computeVirtualStickVector filters deadzone, normalizes direction, and engages auto-sprint forward', () => {
  const dead = computeVirtualStickVector(3, -3, 50);
  assert.equal(dead.magnitude, 0);
  assert.equal(dead.sprint, false);

  const forwardRun = computeVirtualStickVector(0, -45, 50);
  assert.ok(forwardRun.forward > 0.85);
  assert.ok(Math.abs(forwardRun.right) < 0.01);
  assert.equal(forwardRun.sprint, true);

  const backwardWalk = computeVirtualStickVector(0, 48, 50);
  assert.ok(backwardWalk.forward < -0.9);
  assert.equal(backwardWalk.sprint, false);

  const clampDiag = computeVirtualStickVector(90, -90, 50);
  assert.ok(Math.hypot(clampDiag.right, clampDiag.forward) <= 1.0001);
});

test('computeTouchLookRotation scales yaw/pitch by sensitivity and reduces while scoped', () => {
  const hip = computeTouchLookRotation(20, -10, 1.0, false);
  const scoped = computeTouchLookRotation(20, -10, 1.0, true);
  assert.ok(hip.dYaw < 0, 'dragging right turns yaw right (negative Three.js Y rot)');
  assert.ok(hip.dPitch > 0, 'dragging up turns pitch up');
  assert.ok(Math.abs(scoped.dYaw) < Math.abs(hip.dYaw));

  const empty = emptyTouchInputState();
  assert.equal(empty.moveForward, 0);
  assert.equal(empty.fireHeld, false);

  // Exponential look smoothing preserves full delta over multiple frames without snapping
  let remYaw = -0.32;
  let remPitch = 0.14;
  let totalYaw = 0;
  let totalPitch = 0;
  const firstStep = stepSmoothedTouchLook(remYaw, remPitch, 0.016);
  assert.ok(Math.abs(firstStep.applyYaw) < Math.abs(remYaw), 'Expected first frame to damp smoothly rather than snap 100%');
  for (let i = 0; i < 30; i++) {
    const s = stepSmoothedTouchLook(remYaw, remPitch, 0.016);
    totalYaw += s.applyYaw;
    totalPitch += s.applyPitch;
    remYaw = s.remYaw;
    remPitch = s.remPitch;
  }
  assert.ok(Math.abs(totalYaw - -0.32) < 0.002, 'Smoothed look should converge cleanly to target yaw');
  assert.ok(Math.abs(totalPitch - 0.14) < 0.002, 'Smoothed look should converge cleanly to target pitch');
});

test('evaluateMobileAutoShoot fires ONLY on mobile touch port, obeys LOS/range, and excludes gadgets/self-blast', () => {
  const baseParams = {
    touchActive: true,
    autoShootEnabled: true,
    screen: 'playing' as const,
    alive: true,
    downed: false,
    buildMode: false,
    inVehicle: false,
    boogied: false,
    isReloading: false,
    isUsingConsumable: false,
    weaponDef: WEAPON_DEFS.assault_rifle,
    ammoInMag: 24,
    targetFound: true,
    targetDistance: 22,
    hasLineOfSight: true,
    aimAngleDiffRad: 0.03,
    isAiming: false,
  };

  assert.equal(evaluateMobileAutoShoot(baseParams), true);

  // Desktop mode (touchActive = false) MUST NEVER auto-shoot
  assert.equal(evaluateMobileAutoShoot({ ...baseParams, touchActive: false }), false);
  // Toggled off on mobile MUST NOT auto-shoot
  assert.equal(evaluateMobileAutoShoot({ ...baseParams, autoShootEnabled: false }), false);
  // Blocked wall (no LOS), reloading, downed, or build mode MUST NOT auto-shoot
  assert.equal(evaluateMobileAutoShoot({ ...baseParams, hasLineOfSight: false }), false);
  assert.equal(evaluateMobileAutoShoot({ ...baseParams, buildMode: true }), false);
  assert.equal(evaluateMobileAutoShoot({ ...baseParams, isReloading: true }), false);
  assert.equal(evaluateMobileAutoShoot({ ...baseParams, downed: true }), false);
  // Throwables / grapplers never waste charges automatically
  assert.equal(evaluateMobileAutoShoot({ ...baseParams, weaponDef: WEAPON_DEFS.shockwave_grenade }), false);
  assert.equal(evaluateMobileAutoShoot({ ...baseParams, weaponDef: WEAPON_DEFS.grappler }), false);
  // Rockets do not auto-fire at point-blank self-blast range
  assert.equal(evaluateMobileAutoShoot({ ...baseParams, weaponDef: WEAPON_DEFS.rocket_launcher, targetDistance: 4.5 }), false);
  assert.equal(evaluateMobileAutoShoot({ ...baseParams, weaponDef: WEAPON_DEFS.rocket_launcher, targetDistance: 20 }), true);
  // Pickaxe only swings within true melee reach
  assert.equal(evaluateMobileAutoShoot({ ...baseParams, weaponDef: WEAPON_DEFS.pickaxe, targetDistance: 12 }), false);
  assert.equal(evaluateMobileAutoShoot({ ...baseParams, weaponDef: WEAPON_DEFS.pickaxe, targetDistance: 2.2 }), true);
});

test('computeMobileRenderBudget and getAdaptiveResolution aggressively lower mobile GPU/CPU load without changing desktop', () => {
  const deskMed = computeMobileRenderBudget('medium', false);
  const mobMed = computeMobileRenderBudget('medium', true);
  assert.equal(deskMed.width, 480);
  assert.equal(deskMed.height, 360);
  assert.equal(mobMed.width, 320);
  assert.equal(mobMed.height, 240);
  assert.ok(mobMed.drawDist < deskMed.drawDist);
  assert.ok(mobMed.cameraFar < deskMed.cameraFar);
  assert.ok(mobMed.particleBurstScale < 1);
  assert.ok(mobMed.hudEmitInterval > deskMed.hudEmitInterval);
  assert.ok(mobMed.netSendInterval > deskMed.netSendInterval);
  assert.equal(mobMed.snowFlakesEnabled, false);
  assert.equal(getAdaptiveResolution('low', true).width, 240);
  assert.equal(getAdaptiveResolution('high', true).width, 426);
});

test('shouldSkipDistantBotUpdate never skips desktop or nearby mobile bots, and throttles distant mobile bots', () => {
  // Desktop never skips
  assert.equal(shouldSkipDistantBotUpdate(200 * 200, 1, 0, false), false);
  // Close combat mobile bot (< 78m) never skips
  assert.equal(shouldSkipDistantBotUpdate(40 * 40, 1, 0, true), false);
  // Mid-range mobile bot updates on alternating frames (half rate)
  const midSkipped = [0, 1, 2, 3].filter((t) => shouldSkipDistantBotUpdate(95 * 95, t, 0, true)).length;
  assert.equal(midSkipped, 2);
  // Far mobile bot updates 1 in 4 frames (quarter rate)
  const farSkipped = [0, 1, 2, 3].filter((t) => shouldSkipDistantBotUpdate(160 * 160, t, 0, true)).length;
  assert.equal(farSkipped, 3);
});

test('online Duos team assignment, friendly-fire protection, and match outcome rules', () => {
  const teams = assignOnlineDuoTeams(['p2', 'host', 'p3', 'p4', 'host'], 'host');
  assert.equal(teams.host, 1);
  assert.equal(teams.p2, 1);
  assert.equal(teams.p3, 2);
  assert.equal(teams.p4, 2);

  assert.equal(isFriendlyOnlineTarget('island_duos', 1, 1), true);
  assert.equal(isFriendlyOnlineTarget('island_duos', 1, 2), false);
  assert.equal(isFriendlyOnlineTarget('island', 1, 1), false);
  assert.equal(isFriendlyOnlineTarget('arena_1v1', 1, 1), false);
  assert.equal(isFriendlyOnlineTarget('island_duos', 0, 0), false);

  // Stay ongoing if partner is alive even when local player is eliminated
  assert.equal(computeOnlineDuoOutcome(false, true, 3), 'ongoing');
  assert.equal(computeOnlineDuoOutcome(true, false, 1), 'ongoing');
  assert.equal(computeOnlineDuoOutcome(false, false, 2), 'defeat');
  assert.equal(computeOnlineDuoOutcome(true, false, 0), 'victory');
  assert.equal(computeOnlineDuoOutcome(false, true, 0), 'victory');
});
