import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type VehicleKind = 'pickup' | 'motorcycle';

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  url: string;
  targetLength: number;
  yawOffset: number;
  maxSpeed: number;
  reverseSpeed: number;
  boostSpeed: number;
  accel: number;
  brake: number;
  steerRate: number;
  colliderRadius: number;
  cameraDist: number;
  cameraHeight: number;
  riderOffsetY: number;
  riderVisible: boolean;
  groundLift?: number;
  mass: number;
  gravity: number;
  jumpVelocity: number;
  airPitchRate: number;
  airRollRate: number;
  canFlip: boolean;
  grip: number;
  maxHp: number;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  pickup: {
    kind: 'pickup',
    name: 'Pickup Truck',
    url: '/psxlow_poly_pickup.glb',
    targetLength: 5.0,
    yawOffset: 0,
    maxSpeed: 23.5,
    reverseSpeed: 9.0,
    boostSpeed: 31.5,
    accel: 12.6,
    brake: 21.0,
    steerRate: 1.9,
    colliderRadius: 1.55,
    cameraDist: 8.8,
    cameraHeight: 3.15,
    riderOffsetY: 1.15,
    riderVisible: false,
    groundLift: 0.08,
    mass: 2.15,
    gravity: 30.5,
    jumpVelocity: 6.8,
    airPitchRate: 1.35,
    airRollRate: 0.65,
    canFlip: false,
    grip: 0.9,
    maxHp: 240,
  },
  motorcycle: {
    kind: 'motorcycle',
    name: 'Old Motorcycle',
    url: '/ps2_styled_old_motorcycle.glb',
    targetLength: 2.65,
    yawOffset: Math.PI,
    maxSpeed: 29.0,
    reverseSpeed: 8.0,
    boostSpeed: 39.5,
    accel: 20.5,
    brake: 27.0,
    steerRate: 2.85,
    colliderRadius: 0.9,
    cameraDist: 6.6,
    cameraHeight: 2.5,
    riderOffsetY: 0.88,
    riderVisible: true,
    mass: 0.85,
    gravity: 21.5,
    jumpVelocity: 11.4,
    airPitchRate: 6.6,
    airRollRate: 5.0,
    canFlip: true,
    grip: 0.82,
    maxHp: 140,
  },
};

const templateCache = new Map<VehicleKind, THREE.Group>();
const loadingPromises = new Map<VehicleKind, Promise<THREE.Group | null>>();
const sharedLoader = new GLTFLoader();

function normalizeVehicleModel(raw: THREE.Object3D, spec: VehicleSpec): THREE.Group {
  const pivot = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(raw);

  // Measure raw bounds after scene-graph transforms
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());

  // Rotate so the longer horizontal axis aligns with Z (forward/back)
  if (size.x > size.z * 1.12) {
    raw.rotation.y += Math.PI / 2;
    inner.updateMatrixWorld(true);
    box.setFromObject(inner);
    box.getSize(size);
  }

  // Uniform scale to desired gameplay length
  const horizLen = Math.max(0.01, Math.max(size.x, size.z));
  const scale = spec.targetLength / horizLen;
  raw.scale.multiplyScalar(scale);
  inner.updateMatrixWorld(true);

  // Recenter X/Z to 0 and ground bottom tires flush at y = 0
  box.setFromObject(inner);
  const center = box.getCenter(new THREE.Vector3());
  raw.position.x -= center.x;
  raw.position.z -= center.z;
  raw.position.y -= box.min.y - (spec.groundLift ?? 0);

  // Apply retro PS1/PS2 crisp nearest filtering & ensure double-sided thin parts render cleanly
  raw.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m) continue;
        m.side = THREE.DoubleSide;
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) {
          std.map.magFilter = THREE.NearestFilter;
          std.map.minFilter = THREE.NearestMipmapLinearFilter;
          std.map.needsUpdate = true;
        }
        // Lift very dark PBR metallic values slightly so vehicles read clearly under PS1 Lambert lighting
        if (typeof std.metalness === 'number' && std.metalness > 0.6) {
          std.metalness = 0.25;
        }
        if (typeof std.roughness === 'number' && std.roughness < 0.3) {
          std.roughness = 0.65;
        }
        m.needsUpdate = true;
      }
    }
  });

  inner.rotation.y = spec.yawOffset;
  pivot.add(inner);
  return pivot;
}

export function loadVehicleTemplate(kind: VehicleKind): Promise<THREE.Group | null> {
  const cached = templateCache.get(kind);
  if (cached) return Promise.resolve(cached);
  const existing = loadingPromises.get(kind);
  if (existing) return existing;

  const spec = VEHICLE_SPECS[kind];
  const promise = new Promise<THREE.Group | null>((resolve) => {
    sharedLoader.load(
      spec.url,
      (gltf) => {
        const normalized = normalizeVehicleModel(gltf.scene, spec);
        templateCache.set(kind, normalized);
        resolve(normalized);
      },
      undefined,
      (err) => {
        console.warn(`[vehicles] Failed to load ${spec.url}`, err);
        resolve(null);
      }
    );
  });
  loadingPromises.set(kind, promise);
  return promise;
}

export function createVehicleInstance(kind: VehicleKind): THREE.Group {
  const holder = new THREE.Group();
  const cached = templateCache.get(kind);
  if (cached) {
    holder.add(cached.clone(true));
    return holder;
  }

  // Subtle retro shadow disc / placeholder while GLB finishes loading (~50ms locally)
  const spec = VEHICLE_SPECS[kind];
  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(kind === 'pickup' ? 2.0 : 0.75, kind === 'pickup' ? 1.4 : 1.05, spec.targetLength * 0.9),
    new THREE.MeshLambertMaterial({ color: kind === 'pickup' ? 0xb45309 : 0x374151, flatShading: true })
  );
  ph.position.y = kind === 'pickup' ? 0.7 : 0.55;
  holder.add(ph);

  loadVehicleTemplate(kind).then((tpl) => {
    if (!tpl) return;
    while (holder.children.length > 0) holder.remove(holder.children[0]);
    holder.add(tpl.clone(true));
  });

  return holder;
}

export interface VehicleStepInput {
  speed: number;
  yaw: number;
  throttle: number; // -1..1
  steer: number; // -1 (left) .. 1 (right)
  boost: boolean;
  inWater: boolean;
  dt: number;
}

export function stepVehicleDrive(spec: VehicleSpec, input: VehicleStepInput): { speed: number; yaw: number } {
  let { speed, yaw } = input;
  const maxFwd = input.inWater ? spec.maxSpeed * 0.42 : input.boost ? spec.boostSpeed : spec.maxSpeed;
  const maxRev = input.inWater ? spec.reverseSpeed * 0.45 : spec.reverseSpeed;

  if (input.throttle > 0) {
    const accel = input.boost ? spec.accel * 1.45 : spec.accel;
    speed += accel * input.throttle * input.dt;
  } else if (input.throttle < 0) {
    if (speed > 1.0) {
      speed -= spec.brake * input.dt;
    } else {
      speed += spec.accel * 0.72 * input.throttle * input.dt;
    }
  } else {
    // Natural coasting rolling drag
    const drag = input.inWater ? 11.0 : 5.2;
    if (Math.abs(speed) <= drag * input.dt) speed = 0;
    else speed -= Math.sign(speed) * drag * input.dt;
  }

  speed = Math.max(-maxRev, Math.min(maxFwd, speed));

  // Steering scales smoothly with vehicle movement (reversing flips steering feel naturally)
  const speedRatio = Math.min(1, Math.abs(speed) / 4.2);
  if (Math.abs(input.steer) > 0.01 && speedRatio > 0.03) {
    const dirSign = speed >= -0.05 ? 1 : -1;
    yaw -= input.steer * dirSign * spec.steerRate * speedRatio * input.dt;
  }

  return { speed, yaw };
}

export interface VehicleRamOutcome {
  hit: boolean;
  damage: number;
  knockback: number;
  lift: number;
  isFastRunOver: boolean;
}

export const VEHICLE_RAM_FAST_SPEED = 10.5; // ~38 km/h
export const VEHICLE_RAM_SLOW_SPEED = 1.8;  // ~6.5 km/h

/**
 * Pure ramming physics outcome:
 * - Very slow bumps (< 1.8 m/s): no hit
 * - Slow contact (1.8..10.5 m/s): 0 damage, gentle knockback
 * - Fast run-over (>= 10.5 m/s): speed-scaled damage + strong knockback & upward lift
 */
export function computeVehicleRamOutcome(speed: number, kind: VehicleKind): VehicleRamOutcome {
  const absSpeed = Math.abs(speed);
  if (absSpeed < VEHICLE_RAM_SLOW_SPEED) {
    return { hit: false, damage: 0, knockback: 0, lift: 0, isFastRunOver: false };
  }
  const massMult = kind === 'pickup' ? 1.18 : 0.92;
  if (absSpeed < VEHICLE_RAM_FAST_SPEED) {
    const t = (absSpeed - VEHICLE_RAM_SLOW_SPEED) / (VEHICLE_RAM_FAST_SPEED - VEHICLE_RAM_SLOW_SPEED);
    return {
      hit: true,
      damage: 0,
      knockback: (4.8 + t * 3.4) * massMult,
      lift: 2.0 + t * 1.2,
      isFastRunOver: false,
    };
  }
  const dmg = Math.round(Math.min(100, Math.max(32, absSpeed * 3.3 * (kind === 'pickup' ? 1.08 : 0.95))));
  const knockback = Math.min(24, (13.5 + (absSpeed - VEHICLE_RAM_FAST_SPEED) * 0.45) * massMult);
  const lift = Math.min(11.5, 6.8 + (absSpeed - VEHICLE_RAM_FAST_SPEED) * 0.18);
  return {
    hit: true,
    damage: dmg,
    knockback,
    lift,
    isFastRunOver: true,
  };
}

export interface VehicleAirStuntInput {
  pitch: number;
  roll: number;
  yaw: number;
  throttle: number; // +1 = W (frontflip), -1 = S (backflip)
  steer: number;    // -1 = A, +1 = D (whip / barrel roll)
  flipAccum: number;
  rollAccum: number;
  stuntFlips: number;
  stuntRolls: number;
  lastFlipDir: 'front' | 'back' | null;
  dt: number;
}

export interface VehicleAirStuntOutput {
  pitch: number;
  roll: number;
  yaw: number;
  flipAccum: number;
  rollAccum: number;
  stuntFlips: number;
  stuntRolls: number;
  lastFlipDir: 'front' | 'back' | null;
  completedStunt: string | null;
}

const FLIP_THRESHOLD_RAD = Math.PI * 1.65; // ~297 deg feels snappy & rewarding mid-air

export function stepVehicleAirStunt(spec: VehicleSpec, input: VehicleAirStuntInput): VehicleAirStuntOutput {
  let { pitch, roll, yaw, flipAccum, rollAccum, stuntFlips, stuntRolls, lastFlipDir } = input;
  let completedStunt: string | null = null;

  if (spec.canFlip) {
    const dp = input.throttle * spec.airPitchRate * input.dt;
    const dr = input.steer * spec.airRollRate * input.dt;
    pitch += dp;
    roll += dr;
    yaw -= input.steer * 0.9 * input.dt; // slight stylish whip

    flipAccum += dp;
    rollAccum += dr;

    if (Math.abs(flipAccum) >= FLIP_THRESHOLD_RAD) {
      const dir: 'front' | 'back' = flipAccum > 0 ? 'front' : 'back';
      flipAccum -= Math.sign(flipAccum) * Math.PI * 2;
      stuntFlips += 1;
      lastFlipDir = dir;
      const prefix = stuntFlips >= 3 ? 'TRIPLE ' : stuntFlips === 2 ? 'DOUBLE ' : '';
      completedStunt = `${prefix}${dir === 'front' ? 'FRONTFLIP!' : 'BACKFLIP!'}`;
    } else if (Math.abs(rollAccum) >= FLIP_THRESHOLD_RAD) {
      rollAccum -= Math.sign(rollAccum) * Math.PI * 2;
      stuntRolls += 1;
      completedStunt = stuntRolls >= 2 ? 'DOUBLE BARREL ROLL!' : 'BARREL ROLL!';
    }
  } else {
    // Heavy pickup truck responds subtly to W/S nose balance without doing wild bike flips
    pitch = Math.max(-0.58, Math.min(0.58, pitch + input.throttle * spec.airPitchRate * input.dt));
    roll = Math.max(-0.35, Math.min(0.35, roll + input.steer * spec.airRollRate * input.dt));
  }

  return { pitch, roll, yaw, flipAccum, rollAccum, stuntFlips, stuntRolls, lastFlipDir, completedStunt };
}

/**
 * Classifies any static world collider / building / prop into Wood, Stone, or Metal
 * so players can gather materials from literally any building, wall, crate, rock, or car.
 */
export function classifyHarvestMaterial(
  mapId: 'classic' | 'canyon' | 'frostbite',
  x: number,
  z: number,
  w: number,
  h: number,
  d: number
): 'wood' | 'stone' | 'metal' {
  const maxSpan = Math.max(w, d);
  // Containers & industrial zones (Cinder Yard / Ironworks / Dusty Depot / Flush)
  if (mapId === 'canyon') {
    if (x > -18 && x < 70 && z > -34 && z < 44) return 'metal'; // Cinder Yard warehouses & containers
    if (x > 165 && x < 265 && z > -85 && z < 35) return 'metal'; // Ironworks
    if (Math.hypot(x + 115, z + 18) < 15) return 'metal'; // Roadside Gas Station
    if (Math.abs(x) < 42 && z < -150) return 'stone'; // Sunburst Spire temple
    if (h <= 2.4 && maxSpan >= 1.5) return 'wood'; // Fences, crates, tables, bridge rails
    return h >= 4.2 || maxSpan >= 6 ? 'stone' : 'wood';
  }
  if (mapId === 'frostbite') {
    if (Math.hypot(x - 295, z + 55) < 92) return 'metal'; // Cryo Foundry steelworks
    if (Math.hypot(x, z - 10) < 55) return 'stone'; // Glacier Ridge caldera & vault
    if (Math.hypot(x + 315, z - 75) < 75) return 'stone'; // Frozen Ruins arches & tower
    if (Math.hypot(x - 265, z - 225) < 35) return 'stone'; // Frostbeam Point lighthouse bluff
    if (h <= 2.4 && maxSpan >= 1.5) return 'wood';
    return h >= 4.5 || maxSpan >= 6 ? 'stone' : 'wood';
  }
  // Classic island
  if (x > -20 && x < 76 && z > -48 && z < 34) return 'metal'; // Dusty Depot warehouses
  if (x > -265 && x < -145 && z > -60 && z < 60) return 'stone'; // Tilted Towers concrete/brick
  if (h <= 2.4 && maxSpan >= 1.5) return 'wood';
  return h >= 5.2 ? 'stone' : 'wood';
}

export interface VehiclePhysicsPose {
  id: string;
  kind: VehicleKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  suspensionY: number;
  grounded: boolean;
}

export interface VehicleCollisionBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  isBedFloor?: boolean;
  isBedRail?: boolean;
  radiusScale?: number;
}

// Local space dimensions calibrated directly against normalized psxlow_poly_pickup.glb & ps2_styled_old_motorcycle.glb bounds
const PICKUP_COLLISION_BOXES: readonly VehicleCollisionBox[] = [
  // Open pickup bed floor (z in [-2.46, -0.20], inner bed surface y = 0.76)
  { id: 'bed_floor', minX: -0.82, maxX: 0.82, minZ: -2.46, maxZ: -0.20, minY: 0.05, maxY: 0.76, isBedFloor: true },
  // Slightly deeper rear tailgate platform so riders stepping/hopping on from behind stick effortlessly
  { id: 'tailgate', minX: -0.88, maxX: 0.88, minZ: -2.62, maxZ: -2.28, minY: 0.05, maxY: 0.78, isBedFloor: true },
  // Left & right bed side walls (contain riders inside the sunken bed without turning into thin side-rim perches)
  { id: 'bed_rail_l', minX: -1.04, maxX: -0.76, minZ: -2.44, maxZ: -0.18, minY: 0.52, maxY: 1.10, isBedRail: true, radiusScale: 0.72 },
  { id: 'bed_rail_r', minX: 0.76, maxX: 1.04, minZ: -2.44, maxZ: -0.18, minY: 0.52, maxY: 1.10, isBedRail: true, radiusScale: 0.72 },
  // Main lower chassis (stops ground actors from clipping under wheels/doors)
  { id: 'chassis', minX: -1.03, maxX: 1.03, minZ: -2.48, maxZ: 2.48, minY: 0.05, maxY: 0.74 },
  // Truck cab & roof
  { id: 'cab', minX: -0.92, maxX: 0.92, minZ: -0.22, maxZ: 1.08, minY: 0.72, maxY: 1.70 },
  // Front hood
  { id: 'hood', minX: -0.96, maxX: 0.96, minZ: 1.04, maxZ: 2.48, minY: 0.72, maxY: 1.14 },
];

const MOTORCYCLE_COLLISION_BOXES: readonly VehicleCollisionBox[] = [
  // Motorcycle frame & rear pillion seat (generous rear deck so P2 can hop on and stick cleanly)
  { id: 'rear_seat', minX: -0.58, maxX: 0.58, minZ: -1.32, maxZ: 0.06, minY: 0.05, maxY: 0.90, isBedFloor: true },
  { id: 'front_Bars', minX: -0.46, maxX: 0.46, minZ: 0.02, maxZ: 1.24, minY: 0.05, maxY: 1.18 },
];

export function getVehicleCollisionBoxes(kind: VehicleKind): readonly VehicleCollisionBox[] {
  return kind === 'pickup' ? PICKUP_COLLISION_BOXES : MOTORCYCLE_COLLISION_BOXES;
}

export function worldToVehicleLocal(wx: number, wz: number, v: Pick<VehiclePhysicsPose, 'x' | 'z' | 'yaw'>): { lx: number; lz: number } {
  const dx = wx - v.x;
  const dz = wz - v.z;
  const c = Math.cos(v.yaw);
  const s = Math.sin(v.yaw);
  return {
    lx: dx * c - dz * s,
    lz: dx * s + dz * c,
  };
}

export function vehicleLocalToWorld(lx: number, lz: number, v: Pick<VehiclePhysicsPose, 'x' | 'z' | 'yaw'>): { wx: number; wz: number } {
  const c = Math.cos(v.yaw);
  const s = Math.sin(v.yaw);
  return {
    wx: v.x + lx * c + lz * s,
    wz: v.z - lx * s + lz * c,
  };
}

export function computeVehicleSurfaceYAtLocal(
  lx: number,
  lz: number,
  baseLocalY: number,
  v: Pick<VehiclePhysicsPose, 'y' | 'suspensionY' | 'pitch' | 'roll'>
): number {
  const cosP = Math.cos(v.pitch);
  const cosR = Math.cos(v.roll);
  // Matches Three.js YXZ Euler tilt so actor feet stay flush on the tilted bed over hills & suspension bounces
  return v.y + v.suspensionY + baseLocalY * cosP * cosR - lz * Math.sin(v.pitch) + lx * Math.sin(v.roll);
}

/**
 * Returns true when an actor is positioned atop the vehicle deck/hood/cab rather than on the road
 * in front of the bumper, preventing false bumper run-over damage while riding on the back.
 */
export function isActorAtopVehicle(
  actorX: number,
  actorY: number,
  actorZ: number,
  v: VehiclePhysicsPose
): boolean {
  const { lx, lz } = worldToVehicleLocal(actorX, actorZ, v);
  const halfW = v.kind === 'pickup' ? 1.25 : 0.72;
  const halfL = v.kind === 'pickup' ? 2.75 : 1.5;
  if (Math.abs(lx) > halfW || Math.abs(lz) > halfL) return false;
  const deckMinY = computeVehicleSurfaceYAtLocal(lx, lz, v.kind === 'pickup' ? 0.52 : 0.65, v);
  return actorY >= deckMinY;
}

export interface ActorVehicleResolveInput {
  x: number;
  y: number;
  z: number;
  vy: number;
  radius: number;
  height: number;
  wasGrounded: boolean;
  previousFloorY: number;
  mountedOnThisVehicle?: boolean;
}

export interface ActorVehicleResolveOutput {
  x: number;
  y: number;
  z: number;
  floorY: number;
  onVehicle: boolean;
  onBed: boolean;
  blockedHorizontally: boolean;
  localX: number;
  localZ: number;
}

export function resolveActorAgainstVehicle(
  actor: ActorVehicleResolveInput,
  v: VehiclePhysicsPose
): ActorVehicleResolveOutput {
  const spec = VEHICLE_SPECS[v.kind];
  const distSq = (actor.x - v.x) * (actor.x - v.x) + (actor.z - v.z) * (actor.z - v.z);
  const broadR = spec.targetLength * 0.68 + actor.radius + 0.6;
  if (distSq > broadR * broadR) {
    return {
      x: actor.x,
      y: actor.y,
      z: actor.z,
      floorY: actor.previousFloorY,
      onVehicle: false,
      onBed: false,
      blockedHorizontally: false,
      localX: 0,
      localZ: 0,
    };
  }

  let { lx, lz } = worldToVehicleLocal(actor.x, actor.z, v);
  const boxes = getVehicleCollisionBoxes(v.kind);
  const stepUp = 0.28;
  let blockedHorizontally = false;

  // Resolve horizontal OBB overlaps first
  for (const box of boxes) {
    if (actor.mountedOnThisVehicle && (box.isBedFloor || box.id === 'chassis')) continue;
    const r = actor.radius * (box.radiusScale ?? 1);
    const minWorldY = computeVehicleSurfaceYAtLocal(lx, lz, box.minY, v);
    const maxWorldY = computeVehicleSurfaceYAtLocal(lx, lz, box.maxY, v);
    const effectiveStepUp = box.isBedRail && actor.vy > 1.2 ? 0.48 : stepUp;

    if (actor.y + actor.height <= minWorldY + 0.05 || actor.y >= maxWorldY - effectiveStepUp) {
      continue;
    }

    if (lx + r > box.minX && lx - r < box.maxX && lz + r > box.minZ && lz - r < box.maxZ) {
      const penL = lx + r - box.minX;
      const penR = box.maxX - (lx - r);
      const penB = lz + r - box.minZ;
      const penF = box.maxZ - (lz - r);
      const minPen = Math.min(penL, penR, penB, penF);

      if (minPen === penL) lx = box.minX - r;
      else if (minPen === penR) lx = box.maxX + r;
      else if (minPen === penB) lz = box.minZ - r;
      else lz = box.maxZ + r;
      blockedHorizontally = true;
    }
  }

  // Find supporting deck surface underneath resolved (lx, lz)
  let floorY = actor.previousFloorY;
  let onVehicle = false;
  let onBed = false;

  for (const box of boxes) {
    if (box.isBedRail) continue;
    const supportR = actor.mountedOnThisVehicle ? actor.radius * 0.95 : actor.radius * 0.68;
    if (lx + supportR > box.minX && lx - supportR < box.maxX && lz + supportR > box.minZ && lz - supportR < box.maxZ) {
      const topY = computeVehicleSurfaceYAtLocal(lx, lz, box.maxY, v);
      const canStickToDeck =
        (actor.mountedOnThisVehicle && box.isBedFloor && actor.vy <= 0.1) ||
        actor.y + (actor.mountedOnThisVehicle ? 0.65 : 0.34) >= topY;
      if (canStickToDeck && topY > floorY) {
        floorY = topY;
        onVehicle = true;
        onBed = !!box.isBedFloor;
      }
    }
  }

  const worldPos = blockedHorizontally ? vehicleLocalToWorld(lx, lz, v) : { wx: actor.x, wz: actor.z };
  return {
    x: worldPos.wx,
    y: actor.y,
    z: worldPos.wz,
    floorY,
    onVehicle,
    onBed,
    blockedHorizontally,
    localX: lx,
    localZ: lz,
  };
}

export interface VehicleRiderCarryInput {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  prevVehicle: VehiclePhysicsPose;
  currVehicle: VehiclePhysicsPose;
  dt: number;
}

export interface VehicleRiderCarryOutput {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  slipVx: number;
  slipVz: number;
  detached: boolean;
}

/**
 * Carries an actor standing on a moving/turning vehicle so they stick cleanly to the
 * bed, hood, roof, or motorcycle pillion with zero involuntary drive-off slip.
 */
export function stepVehicleRiderCarry(input: VehicleRiderCarryInput): VehicleRiderCarryOutput {
  const { prevVehicle, currVehicle } = input;

  // Preserve exact local offset inside the vehicle frame so rider sticks 1:1 through acceleration, boost, and turns
  const prevLocal = worldToVehicleLocal(input.x, input.z, prevVehicle);
  const carriedWorld = vehicleLocalToWorld(prevLocal.lx, prevLocal.lz, currVehicle);

  // Yaw change wrapped cleanly to [-PI, PI]
  let dYaw = currVehicle.yaw - prevVehicle.yaw;
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;

  const dyVeh =
    currVehicle.y + currVehicle.suspensionY - (prevVehicle.y + prevVehicle.suspensionY);

  return {
    x: carriedWorld.wx,
    y: input.y + dyVeh,
    z: carriedWorld.wz,
    vx: input.vx,
    vy: input.vy,
    vz: input.vz,
    yaw: input.yaw + dYaw,
    slipVx: 0,
    slipVz: 0,
    detached: false,
  };
}



