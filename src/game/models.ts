import * as THREE from 'three';
import { applyPs1MaterialEffect } from './ps1Shader';
import { getSkinTextures, makePixelTex } from './skinTextures';
import { PS1TextureBank } from './textures';
import {
  CharacterAnimState,
  ConsumableId,
  EmoteId,
  GLIDER_STYLES,
  GliderStyleId,
  LobbyPoseId,
  PICKAXE_STYLES,
  PickaxeStyleId,
  RARITY_COLORS,
  Rarity,
  SKINS,
  SkinId,
  WeaponAnimStyle,
  WeaponId,
} from './types';

function ps1Mat(color: number | string, flatShading = true, map?: THREE.Texture): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: map ? 0xffffff : color,
    map: map ?? null,
    flatShading,
  });
  return applyPs1MaterialEffect(mat, { affine: false });
}

interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  ox?: number;
  oz?: number;
}

interface BodyProfile {
  /** Overall uniform character scale inside root (feet stay flush at y=0). */
  height: number;
  chestW: number;
  chestD: number;
  chestY?: number;
  hipW: number;
  hipD: number;
  armSpread: number;
  armThick: number;
  forearmThick: number;
  legSpread: number;
  thighX: number;
  thighZ: number;
  calfThick: number;
  headX: number;
  headY: number;
  headZ: number;
  neckScale: number;
}

/** Distinct anatomical & stylized body proportions for all 32 skins (unified height = 1.0). */
const BODY_PROFILES: Record<SkinId, BodyProfile> = {
  // Hulking warriors & heavy armor (massive shoulders/limbs)
  kratos:           { height: 1.0, chestW: 1.32, chestD: 1.24, hipW: 1.06, hipD: 1.08, armSpread: 0.278, armThick: 1.32, forearmThick: 1.26, legSpread: 1.08, thighX: 1.22, thighZ: 1.20, calfThick: 1.18, headX: 0.96, headY: 0.98, headZ: 0.98, neckScale: 1.28 },
  master_chief:     { height: 1.0, chestW: 1.28, chestD: 1.26, hipW: 1.14, hipD: 1.14, armSpread: 0.274, armThick: 1.24, forearmThick: 1.20, legSpread: 1.08, thighX: 1.22, thighZ: 1.22, calfThick: 1.22, headX: 1.04, headY: 1.04, headZ: 1.04, neckScale: 1.15 },
  omega:            { height: 1.0, chestW: 1.24, chestD: 1.20, hipW: 1.10, hipD: 1.12, armSpread: 0.268, armThick: 1.18, forearmThick: 1.14, legSpread: 1.04, thighX: 1.16, thighZ: 1.16, calfThick: 1.14, headX: 1.00, headY: 1.02, headZ: 1.00, neckScale: 1.10 },
  black_knight:     { height: 1.0, chestW: 1.24, chestD: 1.20, hipW: 1.12, hipD: 1.12, armSpread: 0.266, armThick: 1.18, forearmThick: 1.14, legSpread: 1.04, thighX: 1.16, thighZ: 1.16, calfThick: 1.16, headX: 1.02, headY: 1.02, headZ: 1.02, neckScale: 1.10 },
  // Massively swole cartoon bodybuilder cat (extreme V-taper!)
  meowscles:        { height: 1.0, chestW: 1.44, chestD: 1.30, hipW: 0.88, hipD: 0.94, armSpread: 0.302, armThick: 1.40, forearmThick: 1.26, legSpread: 1.02, thighX: 1.12, thighZ: 1.12, calfThick: 1.02, headX: 0.92, headY: 0.92, headZ: 0.92, neckScale: 1.32 },
  // Buff rotund Peter Griffin
  peter_griffin:    { height: 1.0, chestW: 1.46, chestD: 1.34, hipW: 1.18, hipD: 1.22, armSpread: 0.292, armThick: 1.36, forearmThick: 1.24, legSpread: 1.12, thighX: 1.24, thighZ: 1.22, calfThick: 1.16, headX: 1.12, headY: 1.04, headZ: 1.08, neckScale: 1.35 },
  // Sleek tailored males
  midas:            { height: 1.0, chestW: 0.92, chestD: 0.94, hipW: 0.86, hipD: 0.88, armSpread: 0.214, armThick: 0.88, forearmThick: 0.86, legSpread: 0.92, thighX: 0.88, thighZ: 0.88, calfThick: 0.86, headX: 0.94, headY: 0.97, headZ: 0.95, neckScale: 0.90 },
  reaper:           { height: 1.0, chestW: 0.96, chestD: 0.96, hipW: 0.90, hipD: 0.92, armSpread: 0.220, armThick: 0.92, forearmThick: 0.90, legSpread: 0.94, thighX: 0.92, thighZ: 0.92, calfThick: 0.90, headX: 0.96, headY: 0.98, headZ: 0.96, neckScale: 0.94 },
  drift:            { height: 1.0, chestW: 1.02, chestD: 1.00, hipW: 0.94, hipD: 0.96, armSpread: 0.230, armThick: 0.98, forearmThick: 0.96, legSpread: 0.96, thighX: 0.96, thighZ: 0.96, calfThick: 0.94, headX: 0.98, headY: 0.99, headZ: 0.98, neckScale: 0.96 },
  // Athletic muscular soldiers
  jonesy:           { height: 1.0, chestW: 1.18, chestD: 1.12, hipW: 0.96, hipD: 1.00, armSpread: 0.256, armThick: 1.18, forearmThick: 1.14, legSpread: 1.00, thighX: 1.08, thighZ: 1.06, calfThick: 1.06, headX: 0.98, headY: 1.00, headZ: 0.98, neckScale: 1.08 },
  skull:            { height: 1.0, chestW: 1.14, chestD: 1.08, hipW: 0.94, hipD: 0.98, armSpread: 0.248, armThick: 1.12, forearmThick: 1.08, legSpread: 1.00, thighX: 1.06, thighZ: 1.04, calfThick: 1.04, headX: 0.98, headY: 1.00, headZ: 0.98, neckScale: 1.04 },
  assault_trooper:  { height: 1.0, chestW: 1.12, chestD: 1.08, hipW: 0.96, hipD: 1.00, armSpread: 0.244, armThick: 1.10, forearmThick: 1.06, legSpread: 1.00, thighX: 1.06, thighZ: 1.04, calfThick: 1.04, headX: 1.00, headY: 1.00, headZ: 1.00, neckScale: 1.02 },
  // Lean athletic males
  leon_kennedy:     { height: 1.0, chestW: 1.06, chestD: 1.02, hipW: 0.90, hipD: 0.94, armSpread: 0.236, armThick: 1.02, forearmThick: 0.98, legSpread: 0.96, thighX: 0.98, thighZ: 0.96, calfThick: 0.96, headX: 0.96, headY: 0.98, headZ: 0.96, neckScale: 0.96 },
  raven:            { height: 1.0, chestW: 1.08, chestD: 1.04, hipW: 0.94, hipD: 0.98, armSpread: 0.238, armThick: 1.02, forearmThick: 0.98, legSpread: 0.98, thighX: 0.98, thighZ: 0.98, calfThick: 0.96, headX: 0.98, headY: 1.00, headZ: 0.98, neckScale: 0.98 },
  // Iconic Chun-Li hourglass silhouette (narrow shoulders/waist, wide hips, THICK muscular thighs!)
  chun_li:          { height: 1.0, chestW: 0.86, chestD: 0.96, hipW: 1.24, hipD: 1.20, armSpread: 0.200, armThick: 0.84, forearmThick: 0.82, legSpread: 1.18, thighX: 1.38, thighZ: 1.32, calfThick: 1.14, headX: 0.96, headY: 0.96, headZ: 0.96, neckScale: 0.84 },
  // Slim athletic females (same height as males, distinct curvy/narrower build)
  tomb_raider:      { height: 1.0, chestW: 0.86, chestD: 0.92, hipW: 1.04, hipD: 1.04, armSpread: 0.198, armThick: 0.80, forearmThick: 0.78, legSpread: 0.96, thighX: 0.94, thighZ: 0.94, calfThick: 0.88, headX: 0.96, headY: 0.96, headZ: 0.96, neckScale: 0.82 },
  jill_valentine:   { height: 1.0, chestW: 0.88, chestD: 0.94, hipW: 1.06, hipD: 1.04, armSpread: 0.202, armThick: 0.82, forearmThick: 0.78, legSpread: 0.98, thighX: 0.96, thighZ: 0.94, calfThick: 0.88, headX: 0.96, headY: 0.96, headZ: 0.96, neckScale: 0.84 },
  claire_redfield:  { height: 1.0, chestW: 0.86, chestD: 0.92, hipW: 1.04, hipD: 1.02, armSpread: 0.200, armThick: 0.80, forearmThick: 0.78, legSpread: 0.96, thighX: 0.94, thighZ: 0.92, calfThick: 0.86, headX: 0.96, headY: 0.96, headZ: 0.96, neckScale: 0.82 },
  blue_team_leader: { height: 1.0, chestW: 0.86, chestD: 0.94, hipW: 1.08, hipD: 1.06, armSpread: 0.198, armThick: 0.80, forearmThick: 0.78, legSpread: 1.00, thighX: 0.98, thighZ: 0.96, calfThick: 0.90, headX: 0.96, headY: 0.96, headZ: 0.96, neckScale: 0.84 },
  renegade_raider:  { height: 1.0, chestW: 0.88, chestD: 0.92, hipW: 1.08, hipD: 1.04, armSpread: 0.202, armThick: 0.82, forearmThick: 0.80, legSpread: 1.00, thighX: 1.00, thighZ: 0.98, calfThick: 0.92, headX: 0.96, headY: 0.96, headZ: 0.96, neckScale: 0.84 },
  ramirez:          { height: 1.0, chestW: 0.88, chestD: 0.94, hipW: 1.10, hipD: 1.06, armSpread: 0.202, armThick: 0.82, forearmThick: 0.80, legSpread: 1.02, thighX: 1.02, thighZ: 1.00, calfThick: 0.92, headX: 0.96, headY: 0.96, headZ: 0.96, neckScale: 0.84 },
  brite_bomber:     { height: 1.0, chestW: 0.86, chestD: 0.92, hipW: 1.10, hipD: 1.06, armSpread: 0.198, armThick: 0.80, forearmThick: 0.78, legSpread: 1.02, thighX: 1.00, thighZ: 0.98, calfThick: 0.90, headX: 0.96, headY: 0.96, headZ: 0.96, neckScale: 0.84 },
  brawler:          { height: 1.0, chestW: 0.92, chestD: 0.96, hipW: 1.12, hipD: 1.08, armSpread: 0.208, armThick: 0.88, forearmThick: 0.84, legSpread: 1.02, thighX: 1.04, thighZ: 1.02, calfThick: 0.94, headX: 0.96, headY: 0.96, headZ: 0.96, neckScale: 0.86 },
  bunny:            { height: 1.0, chestW: 0.88, chestD: 0.94, hipW: 1.12, hipD: 1.08, armSpread: 0.202, armThick: 0.82, forearmThick: 0.80, legSpread: 1.02, thighX: 1.04, thighZ: 1.02, calfThick: 0.94, headX: 0.96, headY: 0.96, headZ: 0.96, neckScale: 0.86 },
  cuddle:           { height: 1.0, chestW: 0.96, chestD: 0.98, hipW: 1.08, hipD: 1.06, armSpread: 0.214, armThick: 0.90, forearmThick: 0.88, legSpread: 1.00, thighX: 1.02, thighZ: 1.02, calfThick: 0.96, headX: 1.32, headY: 1.09, headZ: 1.24, neckScale: 0.92 },
  // Cartoon & food mascots
  peely:            { height: 1.0, chestW: 0.86, chestD: 0.86, hipW: 0.84, hipD: 0.84, armSpread: 0.208, armThick: 0.78, forearmThick: 0.74, legSpread: 0.92, thighX: 0.80, thighZ: 0.80, calfThick: 0.78, headX: 1.00, headY: 1.00, headZ: 1.00, neckScale: 1.00 },
  the_brat:         { height: 1.0, chestW: 1.08, chestD: 1.08, hipW: 0.92, hipD: 0.96, armSpread: 0.242, armThick: 0.76, forearmThick: 0.72, legSpread: 0.94, thighX: 0.86, thighZ: 0.86, calfThick: 0.82, headX: 1.00, headY: 1.00, headZ: 1.00, neckScale: 1.00 },
  fishstick:        { height: 1.0, chestW: 0.92, chestD: 0.96, hipW: 0.96, hipD: 0.98, armSpread: 0.200, armThick: 0.72, forearmThick: 0.70, legSpread: 0.98, thighX: 0.76, thighZ: 0.76, calfThick: 0.74, headX: 1.40, headY: 1.08, headZ: 1.24, neckScale: 0.90 },
  quagmire:         { height: 1.0, chestW: 0.90, chestD: 0.90, hipW: 0.88, hipD: 0.90, armSpread: 0.204, armThick: 0.78, forearmThick: 0.74, legSpread: 0.92, thighX: 0.84, thighZ: 0.84, calfThick: 0.80, headX: 1.12, headY: 1.06, headZ: 1.10, neckScale: 0.90 },
  tomatohead:       { height: 1.0, chestW: 1.10, chestD: 1.14, hipW: 1.06, hipD: 1.10, armSpread: 0.240, armThick: 1.04, forearmThick: 1.02, legSpread: 1.04, thighX: 1.06, thighZ: 1.06, calfThick: 1.04, headX: 1.00, headY: 1.00, headZ: 1.00, neckScale: 1.00 },
  beef_boss:        { height: 1.0, chestW: 1.14, chestD: 1.18, hipW: 1.08, hipD: 1.12, armSpread: 0.246, armThick: 1.06, forearmThick: 1.04, legSpread: 1.04, thighX: 1.08, thighZ: 1.08, calfThick: 1.04, headX: 1.00, headY: 1.00, headZ: 1.00, neckScale: 1.00 },
  marshmello:       { height: 1.0, chestW: 1.04, chestD: 1.02, hipW: 0.96, hipD: 0.98, armSpread: 0.232, armThick: 0.98, forearmThick: 0.96, legSpread: 0.98, thighX: 0.98, thighZ: 0.98, calfThick: 0.96, headX: 1.00, headY: 1.00, headZ: 1.00, neckScale: 1.00 },
};

/**
 * Builds an authentic closed low-poly lofted mesh with continuous 360-degree wrap UVs
 * (u = 0.5 dead center front +Z; u = 0 / 1 seam at back -Z) and smooth PS1 Gouraud normals.
 */
function createLoftedPart(rings: LoftRing[], sides = 8, capEnds = true): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const minY = rings[0].y;
  const maxY = rings[rings.length - 1].y;
  const spanY = Math.max(0.0001, maxY - minY);
  const cols = sides + 1;

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const ox = ring.ox ?? 0;
    const oz = ring.oz ?? 0;
    const v = (ring.y - minY) / spanY;
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const theta = u * Math.PI * 2 - Math.PI;
      const x = ox + Math.sin(theta) * ring.rx;
      const z = oz + Math.cos(theta) * ring.rz;
      positions.push(x, ring.y, z);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * cols;
    const rowB = (r + 1) * cols;
    for (let s = 0; s < sides; s++) {
      const a = rowA + s;
      const b = rowA + s + 1;
      const c = rowB + s + 1;
      const d = rowB + s;
      indices.push(a, b, c, a, c, d);
    }
  }

  if (capEnds) {
    // Bottom cap
    const botCenterIdx = positions.length / 3;
    const r0 = rings[0];
    positions.push(r0.ox ?? 0, r0.y, r0.oz ?? 0);
    uvs.push(0.5, 0);
    for (let s = 0; s < sides; s++) {
      indices.push(botCenterIdx, s + 1, s);
    }

    // Top cap
    const topCenterIdx = positions.length / 3;
    const rLast = rings[rings.length - 1];
    const topRow = (rings.length - 1) * cols;
    positions.push(rLast.ox ?? 0, rLast.y, rLast.oz ?? 0);
    uvs.push(0.5, 1);
    for (let s = 0; s < sides; s++) {
      indices.push(topCenterIdx, topRow + s, topRow + s + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createBootFootGeometry(): THREE.BufferGeometry {
  // Low-poly sloped PS1 boot toe + heel (6-ring horizontal profile oriented +Z forward)
  const geo = createLoftedPart(
    [
      { y: -0.095, rx: 0.056, rz: 0.115, oz: 0.032 },
      { y: -0.068, rx: 0.058, rz: 0.118, oz: 0.034 },
      { y: -0.025, rx: 0.052, rz: 0.092, oz: 0.018 },
      { y: 0.02, rx: 0.052, rz: 0.06, oz: 0.002 },
    ],
    6,
    true
  );
  return geo;
}

export interface CharacterRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  forearmL: THREE.Group;
  armR: THREE.Group;
  forearmR: THREE.Group;
  handSocket: THREE.Group;
  legL: THREE.Group;
  shinL: THREE.Group;
  legR: THREE.Group;
  shinR: THREE.Group;
  glider: THREE.Group;
  shadowDisc: THREE.Mesh;
  hitFlashMeshes: THREE.Mesh[];
  heldWeaponGroup: THREE.Group;
  gaitPhase?: number;
  poseInitialized?: boolean;
  updateSkin: (skinId: SkinId) => void;
  updateGlider: (styleId: GliderStyleId) => void;
}

export function createGliderModel(styleId: GliderStyleId = 'default'): THREE.Group {
  const g = new THREE.Group();
  const style = GLIDER_STYLES.find((s) => s.id === styleId) ?? GLIDER_STYLES[0];
  const shape = style.modelShape ?? (style.isUmbrella ? 'umbrella' : 'classic');
  const frameMat = ps1Mat(style.frameColor);
  const wingMat = ps1Mat(style.wingColor);
  const trimMat = ps1Mat(style.trimColor);
  const darkMat = ps1Mat(0x111827);
  const brightMat = new THREE.MeshBasicMaterial({ color: style.trimColor });

  const addHandleBar = (span = 0.86, y = -0.35) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(span, 0.055, 0.055), frameMat);
    bar.position.set(0, y, 0.1);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.48, 0.045), frameMat);
    strutL.position.set(-span * 0.38, y + 0.24, 0.1);
    const strutR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.48, 0.045), frameMat);
    strutR.position.set(span * 0.38, y + 0.24, 0.1);
    g.add(bar, strutL, strutR);
  };

  if (shape === 'umbrella') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.72, 6), frameMat);
    shaft.position.set(0, -0.05, 0.08);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.05), frameMat);
    bar.position.set(0, -0.38, 0.08);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.48, 0.56, 8), wingMat);
    canopy.position.set(0, 0.36, 0.08);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.045, 5, 10), trimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.09, 0.08);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), trimMat);
    spike.position.set(0, 0.72, 0.08);
    g.add(shaft, bar, canopy, rim, spike);
    return g;
  }

  if (shape === 'petercopter' || shape === 'rpd_chopper') {
    const isPeter = shape === 'petercopter';
    const bodyMat = isPeter ? ps1Mat(0xf8fafc) : wingMat;
    const accent = trimMat;
    const glassMat = new THREE.MeshPhongMaterial({ color: isPeter ? 0x93c5fd : 0x38bdf8, shininess: 90, specular: 0xffffff });
    // Helicopter cockpit pod
    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 9), bodyMat);
    pod.scale.set(1.08, 0.86, 1.35);
    pod.position.set(0, 0.22, 0.14);
    const windshield = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), glassMat);
    windshield.scale.set(1.02, 0.65, 0.92);
    windshield.position.set(0, 0.26, 0.42);
    g.add(pod, windshield);
    if (isPeter) {
      // Iconic Peter Griffin nose + cleft chin + round glasses on chopper nose!
      const skin = ps1Mat(0xf3bfa0);
      const cleftL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), skin);
      cleftL.position.set(-0.11, 0.05, 0.72);
      const cleftR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), skin);
      cleftR.position.set(0.11, 0.05, 0.72);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), skin);
      nose.position.set(0, 0.24, 0.82);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.14, 0.9), accent);
      stripe.position.set(0, 0.12, 0.05);
      const gRim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 5, 10), darkMat);
      gRim.position.set(-0.15, 0.36, 0.74);
      const gRim2 = gRim.clone();
      gRim2.position.x = 0.15;
      g.add(cleftL, cleftR, nose, stripe, gRim, gRim2);
    } else {
      // R.P.D. twin side weapon/searchlight pods
      for (const s of [-1, 1]) {
        const podSide = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 8), frameMat);
        podSide.rotation.x = Math.PI / 2;
        podSide.position.set(s * 0.62, 0.1, 0.14);
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), brightMat);
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(s * 0.62, 0.1, 0.46);
        g.add(podSide, lamp);
      }
      const badge = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.1, 0.6), accent);
      badge.position.set(0, 0.18, 0.1);
      g.add(badge);
    }
    // Tail boom & tail rotor
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 1.35), isPeter ? accent : frameMat);
    tail.position.set(0, 0.24, -0.78);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.28), accent);
    tailFin.position.set(0, 0.42, -1.36);
    tailFin.rotation.x = -0.25;
    const skidL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.25), darkMat);
    skidL.position.set(-0.46, -0.18, 0.12);
    const skidR = skidL.clone();
    skidR.position.x = 0.46;
    g.add(tail, tailFin, skidL, skidR);
    // Spinning Main Rotor Assembly
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.24, 6), darkMat);
    mast.position.set(0, 0.68, 0.05);
    g.add(mast);
    const rotorGroup = new THREE.Group();
    rotorGroup.name = 'gliderRotor';
    rotorGroup.position.set(0, 0.78, 0.05);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.03, 0.14), isPeter ? frameMat : accent);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 2.85), isPeter ? frameMat : accent);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8), darkMat);
    rotorGroup.add(bladeA, bladeB, hub);
    g.add(rotorGroup);
    addHandleBar(0.76, -0.36);
    return g;
  }

  if (shape === 'mello_deck') {
    // Marshmello speaker-wing DJ console + glowing cyan/magenta turntable discs
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 0.85), wingMat);
    deck.position.set(0, 0.24, 0.06);
    const frontScreen = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.14), darkMat);
    frontScreen.position.set(0, 0.28, 0.48);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.03), brightMat);
    eyeL.position.set(-0.14, 0.31, 0.56);
    eyeL.rotation.z = 0.78;
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.14;
    eyeR.rotation.z = -0.78;
    const smile = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.03), brightMat);
    smile.position.set(0, 0.22, 0.56);
    g.add(deck, frontScreen, eyeL, eyeR, smile);
    for (const s of [-1, 1]) {
      const spkWing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.72), darkMat);
      spkWing.position.set(s * 1.18, 0.32, 0.02);
      spkWing.rotation.z = -s * 0.22;
      const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 12), s < 0 ? brightMat : ps1Mat(0xec4899));
      platter.position.set(s * 0.52, 0.33, 0.06);
      const eq = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.12), s < 0 ? brightMat : ps1Mat(0xec4899));
      eq.position.set(s * 1.24, 0.38, 0.36);
      eq.rotation.z = -s * 0.22;
      g.add(spkWing, platter, eq);
    }
    addHandleBar();
    return g;
  }

  if (shape === 'pelican') {
    // UNSC Pelican heavy dropship with cockpit canopy, stub wings & tilted VTOL thruster nacelles
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.42, 1.85), wingMat);
    hull.position.set(0, 0.28, -0.05);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.65, 4), wingMat);
    nose.rotation.x = Math.PI / 2;
    nose.rotation.y = Math.PI / 4;
    nose.position.set(0, 0.26, 1.05);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.48), trimMat);
    canopy.position.set(0, 0.42, 0.52);
    const tailRamp = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.55), frameMat);
    tailRamp.position.set(0, 0.24, -1.05);
    g.add(hull, nose, canopy, tailRamp);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.58), wingMat);
      wing.position.set(s * 0.92, 0.34, -0.08);
      wing.rotation.y = -s * 0.28;
      wing.rotation.z = -s * 0.08;
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.68, 8), frameMat);
      pod.rotation.x = Math.PI * 0.38;
      pod.position.set(s * 1.48, 0.28, -0.14);
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 8), brightMat);
      glow.rotation.x = Math.PI * 0.38;
      glow.position.set(s * 1.48, 0.14, -0.42);
      g.add(wing, pod, glow);
    }
    addHandleBar();
    return g;
  }

  if (shape === 'chaos_wings') {
    // Kratos Spartan Omega shield center + swept metallic-crimson Blade-wings!
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.1, 12), trimMat);
    shield.position.set(0, 0.26, 0.06);
    const shieldBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 10), wingMat);
    shieldBoss.position.set(0, 0.26, 0.06);
    g.add(shield, shieldBoss);
    for (const s of [-1, 1]) {
      for (let f = 0; f < 3; f++) {
        const feather = new THREE.Mesh(
          new THREE.BoxGeometry(0.95 - f * 0.16, 0.06, 0.26),
          f === 1 ? trimMat : wingMat
        );
        feather.position.set(s * (0.88 - f * 0.08), 0.3 + f * 0.04, 0.16 - f * 0.26);
        feather.rotation.y = -s * (0.28 + f * 0.14);
        feather.rotation.z = -s * 0.18;
        g.add(feather);
      }
      const ember = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.65, 4), brightMat);
      ember.rotation.z = s * Math.PI * 0.42;
      ember.position.set(s * 1.38, 0.38, 0.12);
      g.add(ember);
    }
    addHandleBar();
    return g;
  }

  if (shape === 'tomb_canopy') {
    // Arched multi-cell Expedition Paraglider wing with dark wood crossbar
    for (let i = -3; i <= 3; i++) {
      const cell = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.92), i % 2 === 0 ? wingMat : trimMat);
      const angle = i * 0.14;
      cell.position.set(Math.sin(angle) * 1.7, 0.56 - (1 - Math.cos(angle)) * 1.35, 0.05);
      cell.rotation.z = -angle;
      g.add(cell);
    }
    addHandleBar(0.92, -0.35);
    return g;
  }

  if (shape === 'stealth_jet') {
    // Twin-tail swept delta stealth craft with glowing crimson thrusters
    const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.85, 4), frameMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.rotation.y = Math.PI / 4;
    fuselage.position.set(0, 0.25, 0.15);
    const delta = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.25, 3), wingMat);
    delta.rotation.x = Math.PI / 2;
    delta.scale.set(1.2, 0.08, 1.0);
    delta.position.set(0, 0.25, 0.0);
    g.add(fuselage, delta);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.42), trimMat);
      fin.position.set(s * 0.52, 0.4, -0.45);
      fin.rotation.z = -s * 0.35;
      const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.18, 6), brightMat);
      jet.rotation.x = Math.PI / 2;
      jet.position.set(s * 0.22, 0.24, -0.68);
      g.add(fin, jet);
    }
    addHandleBar();
    return g;
  }

  if (shape === 'shark_mako') {
    // Mako Gold shark aircraft with dorsal fin, torpedo snout, and notched tail
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 1.6, 8), wingMat);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.24, 0.05);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.6, 8), trimMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.24, 1.12);
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.52, 4), trimMat);
    dorsal.position.set(0, 0.52, 0.02);
    dorsal.rotation.x = -0.35;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.34), frameMat);
    tail.position.set(0, 0.34, -0.82);
    tail.rotation.x = -0.4;
    g.add(body, snout, dorsal, tail);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.55), wingMat);
      fin.position.set(s * 0.72, 0.24, 0.08);
      fin.rotation.y = -s * 0.32;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.5), trimMat);
      tip.position.set(s * 1.28, 0.26, -0.08);
      g.add(fin, tip);
    }
    addHandleBar();
    return g;
  }

  if (shape === 'rift_portal') {
    // Orbital crystalline Rift Cruiser with glowing ring & hovering shards
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.075, 6, 14), brightMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.32, 0.02);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), wingMat);
    core.position.set(0, 0.36, 0.02);
    g.add(halo, core);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 0.44), wingMat);
      wing.position.set(s * 1.05, 0.32, -0.04);
      wing.rotation.z = -s * 0.18;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), brightMat);
      crystal.position.set(s * 1.56, 0.42, 0.05);
      g.add(wing, crystal);
    }
    addHandleBar();
    return g;
  }

  if (shape === 'brite_arc') {
    // Brite Unicorn curved rainbow wing + golden unicorn horn prow
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.65, 6), frameMat);
    horn.rotation.x = Math.PI / 2;
    horn.position.set(0, 0.32, 0.92);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.95), wingMat);
    crest.position.set(0, 0.28, 0.22);
    g.add(horn, crest);
    for (const s of [-1, 1]) {
      const arc = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.65), wingMat);
      arc.position.set(s * 0.78, 0.34, 0.04);
      arc.rotation.z = -s * 0.22;
      const rainbow = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.09, 0.2), trimMat);
      rainbow.position.set(s * 0.78, 0.38, -0.22);
      rainbow.rotation.z = -s * 0.22;
      g.add(arc, rainbow);
    }
    addHandleBar();
    return g;
  }

  // Classic default glider
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 1.4), frameMat);
  spine.position.set(0, 0.15, 0);
  g.add(spine);

  const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.75), wingMat);
  wingL.position.set(-0.68, 0.25, 0);
  wingL.rotation.z = 0.16;
  wingL.rotation.y = 0.15;
  g.add(wingL);

  const wingR = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.75), wingMat);
  wingR.position.set(0.68, 0.25, 0);
  wingR.rotation.z = -0.16;
  wingR.rotation.y = -0.15;
  g.add(wingR);

  const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 0.78), trimMat);
  tipL.position.set(-1.32, 0.34, 0.08);
  g.add(tipL);

  const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 0.78), trimMat);
  tipR.position.set(1.32, 0.34, 0.08);
  g.add(tipR);

  addHandleBar(0.9, -0.35);

  return g;
}

export function createCharacterRig(skinId: SkinId, textures?: PS1TextureBank): CharacterRig {
  const root = new THREE.Group();
  const hitFlashMeshes: THREE.Mesh[] = [];

  const skin = SKINS.find((s) => s.id === skinId) ?? SKINS[0];
  const tex = getSkinTextures(skinId);

  // Smooth Gouraud PS1 character materials (flatShading: false on sculpted low-poly geometry)
  const torsoMat = ps1Mat(0xffffff, false, tex.torso);
  const pelvisMat = ps1Mat(0xffffff, false, tex.pelvis);
  const headMat = ps1Mat(0xffffff, false, tex.head);
  const upperArmMat = ps1Mat(0xffffff, false, tex.upperArm);
  const forearmMat = ps1Mat(0xffffff, false, tex.forearm);
  const thighRMat = ps1Mat(0xffffff, false, tex.thighR);
  const thighLMat = ps1Mat(0xffffff, false, tex.thighL);
  const calfRMat = ps1Mat(0xffffff, false, tex.calfR);
  const calfLMat = ps1Mat(0xffffff, false, tex.calfL);

  const skinMat = ps1Mat(skin.skinColor, false);
  const hairMat = ps1Mat(skin.hairColor, false);
  const bootMat = ps1Mat(skin.bootColor, false);
  const accentMat = ps1Mat(skin.accentColor, false);

  // Clean dark translucent PS1 contact shadow disc
  const shadowGeo = new THREE.CircleGeometry(0.48, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures?.rainbowShadow ?? null,
    color: 0x090b12,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);

  // bodyScale wraps hips so per-skin heights stay flush at y=0 even when engine resets root.scale=1
  const bodyScale = new THREE.Group();
  root.add(bodyScale);

  // Hips / Pelvis (sculpted 8-sided tapered hips)
  const hips = new THREE.Group();
  hips.position.y = 0.9;
  bodyScale.add(hips);

  const pelvisGeo = createLoftedPart(
    [
      { y: -0.1, rx: 0.148, rz: 0.105 },
      { y: -0.01, rx: 0.184, rz: 0.125 },
      { y: 0.11, rx: 0.14, rz: 0.1 },
    ],
    8
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, pelvisMat);
  hips.add(pelvisMesh);
  hitFlashMeshes.push(pelvisMesh);

  const beltGeo = createLoftedPart(
    [
      { y: 0.055, rx: 0.156, rz: 0.114 },
      { y: 0.115, rx: 0.148, rz: 0.108 },
    ],
    8
  );
  const darkBeltMat = ps1Mat(0x1f232b, false);
  const brownBeltMat = ps1Mat(0x4b3523, false);
  const tombWrapMat = ps1Mat(0xcfd4cc, false);
  const beltMesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(beltGeo, accentMat);
  hips.add(beltMesh);

  // 3D Tactical Belt Ammo Pouches & Metallic Buckle
  const beltPouches = new THREE.Group();
  const pouchMat = ps1Mat(0x27231e, false);
  const buckleMat = ps1Mat(0x94a3b8, false);
  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.052, 0.03), buckleMat);
  beltBuckle.position.set(0, 0.088, 0.132);
  const hipPouchR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.065), pouchMat);
  hipPouchR.position.set(-0.188, 0.06, 0.035);
  const hipPouchL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.065), pouchMat);
  hipPouchL.position.set(0.188, 0.06, 0.035);
  beltPouches.add(beltBuckle, hipPouchR, hipPouchL);
  hips.add(beltPouches);

  // Bunny Brawler fluffy white pom-pom tail
  const bunnyTail = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 1), ps1Mat(0xf8fafc, false));
  bunnyTail.position.set(0, -0.01, -0.152);
  hips.add(bunnyTail);

  // Reaper hanging suit jacket coat-tails
  const reaperSkirt = new THREE.Mesh(
    createLoftedPart(
      [
        { y: -0.15, rx: 0.195, rz: 0.142 },
        { y: 0.01, rx: 0.18, rz: 0.132 },
        { y: 0.11, rx: 0.15, rz: 0.11 },
      ],
      8
    ),
    ps1Mat(0x18191e, false)
  );
  hips.add(reaperSkirt);

  // Drift flowing black-and-gold trenchcoat lower tails
  const driftCoattails = new THREE.Group();
  const coatMat = ps1Mat(0x1c1e26, false);
  const coatGold = ps1Mat(0xeab308, false);
  const coatTailBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.04), coatMat);
  coatTailBack.position.set(0, -0.09, -0.125);
  coatTailBack.rotation.x = 0.14;
  const coatTailTrim = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.035, 0.044), coatGold);
  coatTailTrim.position.set(0, -0.25, -0.148);
  coatTailTrim.rotation.x = 0.14;
  const coatSideR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.18), coatMat);
  coatSideR.position.set(-0.185, -0.08, -0.02);
  coatSideR.rotation.z = -0.12;
  const coatSideL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.18), coatMat);
  coatSideL.position.set(0.185, -0.08, -0.02);
  coatSideL.rotation.z = 0.12;
  driftCoattails.add(coatTailBack, coatTailTrim, coatSideR, coatSideL);
  hips.add(driftCoattails);

  // Tomatohead white apron waist-skirt
  const tomatoApronSkirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.16, 0.035),
    ps1Mat(0xf1f5f9, false)
  );
  tomatoApronSkirt.position.set(0, 0.01, 0.136);
  hips.add(tomatoApronSkirt);

  // Kratos Spartan crimson leather battle waistcloth / pteruges
  const kratosSkirt = new THREE.Group();
  const kRedClothMat = ps1Mat(0xb91c1c, false);
  const kGoldMetalMat = ps1Mat(0xd97706, false);
  const kLoinFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.04), kRedClothMat);
  kLoinFront.position.set(0, -0.05, 0.135);
  kLoinFront.rotation.x = -0.1;
  const kLoinBack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.04), kRedClothMat);
  kLoinBack.position.set(0, -0.04, -0.135);
  kLoinBack.rotation.x = 0.12;
  const kBeltGold = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.05), kGoldMetalMat);
  kBeltGold.position.set(0, 0.085, 0.145);
  kratosSkirt.add(kLoinFront, kLoinBack, kBeltGold);
  hips.add(kratosSkirt);

  // Midas twin gleaming solid gold grenades on left hip + silver pocket chain
  const midasHipGear = new THREE.Group();
  const midasHipGoldMat = new THREE.MeshPhongMaterial({ color: 0xe8bc3d, shininess: 125, specular: 0xfff6be });
  const midasSilverMat = new THREE.MeshPhongMaterial({ color: 0xbac4d4, shininess: 95, specular: 0xffffff });
  for (let gi = 0; gi < 2; gi++) {
    const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.115, 8), midasHipGoldMat);
    gBody.position.set(0.185 + gi * 0.042, 0.045, 0.04 - gi * 0.05);
    const gCap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.024, 7), midasHipGoldMat);
    gCap.position.set(0.185 + gi * 0.042, 0.11, 0.04 - gi * 0.05);
    const gLever = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.075, 0.014), midasHipGoldMat);
    gLever.position.set(0.205 + gi * 0.042, 0.068, 0.052 - gi * 0.05);
    midasHipGear.add(gBody, gCap, gLever);
  }
  const pocketChainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.035, 0.06, 0.132),
    new THREE.Vector3(0.085, -0.08, 0.136),
    new THREE.Vector3(0.15, -0.065, 0.105),
    new THREE.Vector3(0.175, 0.05, 0.055),
  ]);
  const pocketChain = new THREE.Mesh(new THREE.TubeGeometry(pocketChainCurve, 12, 0.007, 5, false), midasSilverMat);
  midasHipGear.add(pocketChain);
  hips.add(midasHipGear);

  // Torso (sculpted V-taper 8-sided athletic chest)
  const torso = new THREE.Group();
  torso.position.y = 0.1;
  hips.add(torso);

  const chestGeo = createLoftedPart(
    [
      { y: 0.0, rx: 0.136, rz: 0.098 },
      { y: 0.14, rx: 0.152, rz: 0.11 },
      { y: 0.29, rx: 0.204, rz: 0.132, oz: 0.01 },
      { y: 0.42, rx: 0.22, rz: 0.122 },
      { y: 0.49, rx: 0.108, rz: 0.088 },
    ],
    8
  );
  const chestMesh = new THREE.Mesh(chestGeo, torsoMat);
  torso.add(chestMesh);
  hitFlashMeshes.push(chestMesh);

  // 3D Shoulder Harness Straps & Chest Rig (shared silhouette detail)
  const chestHarness = new THREE.Group();
  const strapMat = ps1Mat(0x27272a, false);
  const strapR = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.44, 0.295), strapMat);
  strapR.position.set(-0.088, 0.24, 0.005);
  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.44, 0.295), strapMat);
  strapL.position.set(0.088, 0.24, 0.005);
  const chestPouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.05), strapMat);
  chestPouch.position.set(0.055, 0.26, 0.146);
  chestHarness.add(strapR, strapL, chestPouch);
  torso.add(chestHarness);

  // Ramirez silver dog-tags pendant
  const dogTags = new THREE.Group();
  const tagChain = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.025), buckleMat);
  tagChain.position.set(0, 0.44, 0.102);
  const tagPlate = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.048, 0.016), buckleMat);
  tagPlate.position.set(0, 0.375, 0.126);
  dogTags.add(tagChain, tagPlate);
  torso.add(dogTags);

  // Bunny Brawler sculpted Easter Egg backpack (back-bling as shown in user screenshot)
  const eggBackpack = new THREE.Group();
  eggBackpack.position.set(0, 0.28, -0.17);
  const eggMatPink = ps1Mat(0xf472b6, false);
  const eggMatCyan = ps1Mat(0x06b6d4, false);
  const eggMatYellow = ps1Mat(0xfacc15, false);
  const eggMatStrap = ps1Mat(0xf1f5f9, false);

  const eggLower = new THREE.Mesh(
    createLoftedPart(
      [
        { y: -0.16, rx: 0.05, rz: 0.05 },
        { y: -0.06, rx: 0.125, rz: 0.115 },
        { y: 0.0, rx: 0.142, rz: 0.13 },
      ],
      8
    ),
    eggMatPink
  );
  const eggStripe = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.0, rx: 0.142, rz: 0.13 },
        { y: 0.07, rx: 0.14, rz: 0.128 },
        { y: 0.12, rx: 0.13, rz: 0.118 },
      ],
      8
    ),
    eggMatCyan
  );
  const eggCap = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.12, rx: 0.13, rz: 0.118 },
        { y: 0.19, rx: 0.095, rz: 0.088 },
        { y: 0.24, rx: 0.035, rz: 0.035 },
      ],
      8
    ),
    eggMatYellow
  );
  const eggStrapR = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.38, 0.18), eggMatStrap);
  eggStrapR.position.set(-0.09, 0.04, 0.09);
  const eggStrapL = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.38, 0.18), eggMatStrap);
  eggStrapL.position.set(0.09, 0.04, 0.09);
  eggBackpack.add(eggLower, eggStripe, eggCap, eggStrapR, eggStrapL);
  torso.add(eggBackpack);

  // Tomatohead chunky purple folded collar & golden pepperoni pizza slice chest badge
  const tomatoGear = new THREE.Group();
  const tCollarMat = ps1Mat(0x6d28d9, false);
  const tomatoCollar = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.43, rx: 0.145, rz: 0.125, oz: 0.01 },
        { y: 0.515, rx: 0.12, rz: 0.105, oz: 0.006 },
      ],
      8
    ),
    tCollarMat
  );
  const tCollarFoldR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.04), tCollarMat);
  tCollarFoldR.position.set(-0.068, 0.445, 0.115);
  tCollarFoldR.rotation.set(0.28, 0, 0.36);
  const tCollarFoldL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.04), tCollarMat);
  tCollarFoldL.position.set(0.068, 0.445, 0.115);
  tCollarFoldL.rotation.set(0.28, 0, -0.36);
  const pizzaMat = ps1Mat(0xfacc15, false);
  const pepMat = ps1Mat(0xdc2626, false);
  const pizzaCrustMat = ps1Mat(0xd97706, false);
  const pizzaBadge = new THREE.Group();
  pizzaBadge.position.set(0.072, 0.34, 0.145);
  pizzaBadge.rotation.set(-0.18, 0.18, -1.25);
  const pizzaSlice = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.115, 3), pizzaMat);
  const pizzaCrust = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.02, 0.022), pizzaCrustMat);
  pizzaCrust.position.set(0, -0.056, 0);
  const pepDot1 = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), pepMat);
  pepDot1.position.set(0.01, -0.015, 0.016);
  const pepDot2 = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 5), pepMat);
  pepDot2.position.set(-0.015, -0.032, 0.014);
  const pepDot3 = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 5), pepMat);
  pepDot3.position.set(0.0, 0.022, 0.012);
  pizzaBadge.add(pizzaSlice, pizzaCrust, pepDot1, pepDot2, pepDot3);
  tomatoGear.add(tomatoCollar, tCollarFoldR, tCollarFoldL, pizzaBadge);
  torso.add(tomatoGear);

  // Fishstick high folded teal-blue cowl collar (matches reference image)
  const fishGear = new THREE.Group();
  const fTealLight = ps1Mat(0x4db0be, false);
  const fCowl = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.42, rx: 0.148, rz: 0.128, oz: 0.008 },
        { y: 0.51, rx: 0.122, rz: 0.106, oz: 0.005 },
        { y: 0.545, rx: 0.112, rz: 0.1, oz: 0.004 },
      ],
      8
    ),
    fTealLight
  );
  fishGear.add(fCowl);
  torso.add(fishGear);

  // Fishstick twin chunky brown leather waist pouches
  const fishBeltGear = new THREE.Group();
  const fLeatherMat = ps1Mat(0x6b4423, false);
  const fPouchFront = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.092, 0.056), fLeatherMat);
  fPouchFront.position.set(0.058, 0.045, 0.142);
  const fPouchFlap1 = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.03, 0.062), ps1Mat(0x82552e, false));
  fPouchFlap1.position.set(0.058, 0.078, 0.145);
  const fPouchSide = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.098, 0.076), fLeatherMat);
  fPouchSide.position.set(0.175, 0.048, 0.068);
  fPouchSide.rotation.y = 0.45;
  const fPouchFlap2 = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.032, 0.08), ps1Mat(0x82552e, false));
  fPouchFlap2.position.set(0.175, 0.082, 0.068);
  fPouchFlap2.rotation.y = 0.45;
  fishBeltGear.add(fPouchFront, fPouchFlap1, fPouchSide, fPouchFlap2);
  hips.add(fishBeltGear);

  // Beef Boss (Durrr Burger) bowtie, suspenders & folded split collar
  const beefGear = new THREE.Group();
  const bOrangeMat = ps1Mat(0xdf762d, false);
  const bPurpleMat = ps1Mat(0x4338ca, false);
  const bStrapMat = ps1Mat(0x7c4a26, false);
  const bBowKnot = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.036), bOrangeMat);
  bBowKnot.position.set(0, 0.43, 0.145);
  const bBowL = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.072, 4), bOrangeMat);
  bBowL.position.set(0.048, 0.43, 0.142);
  bBowL.rotation.z = Math.PI / 2;
  const bBowR = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.072, 4), bOrangeMat);
  bBowR.position.set(-0.048, 0.43, 0.142);
  bBowR.rotation.z = -Math.PI / 2;
  const bCollarR = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.06, 0.036), bPurpleMat);
  bCollarR.position.set(-0.062, 0.452, 0.105);
  bCollarR.rotation.set(0.25, 0, 0.35);
  const bCollarL = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.06, 0.036), bOrangeMat);
  bCollarL.position.set(0.062, 0.452, 0.105);
  bCollarL.rotation.set(0.25, 0, -0.35);
  const bSuspR = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.43, 0.285), bStrapMat);
  bSuspR.position.set(-0.145, 0.24, 0.004);
  const bSuspL = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.43, 0.285), bStrapMat);
  bSuspL.position.set(0.145, 0.24, 0.004);
  beefGear.add(bBowKnot, bBowL, bBowR, bCollarR, bCollarL, bSuspR, bSuspL);
  torso.add(beefGear);

  // Beef Boss right-hip pouch & left-hip mustard squeeze bottle in silver holster
  const beefHipGear = new THREE.Group();
  const bSilverMat = ps1Mat(0x94a3b8, false);
  const bMustardMat = ps1Mat(0xfacc15, false);
  const bBeltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.056, 0.036), bSilverMat);
  bBeltBuckle.position.set(0, 0.088, 0.138);
  const bPouchR = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.125, 0.085), bStrapMat);
  bPouchR.position.set(-0.195, 0.025, 0.02);
  const bHolsterCup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.12, 8), bSilverMat);
  bHolsterCup.position.set(0.205, -0.025, -0.015);
  bHolsterCup.rotation.z = -0.22;
  const bBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.115, 8), bMustardMat);
  bBottle.position.set(0.22, 0.052, -0.015);
  bBottle.rotation.z = -0.22;
  const bNozzle = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 6), bMustardMat);
  bNozzle.position.set(0.236, 0.132, -0.015);
  bNozzle.rotation.z = -0.22;
  beefHipGear.add(bBeltBuckle, bPouchR, bHolsterCup, bBottle, bNozzle);
  hips.add(beefHipGear);

  // Peely seamless giant curved low-poly banana body (replaces default head/neck/torso/pelvis!)
  const peelyBodyGroup = new THREE.Group();
  const pBodyYellow = ps1Mat(0xffe135, false);
  const pCreamMat = ps1Mat(0xf5ebd1, false);
  const pWoodStemMat = ps1Mat(0x5c3518, false);
  const pDarkEyeMat = new THREE.MeshPhongMaterial({ color: 0x2a1608, shininess: 95, specular: 0x7a5636 });
  const pMouthBgMat = ps1Mat(0x2a120a, false);
  const pTongueMat = ps1Mat(0xe11d48, false);
  const pSpecMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const peelyBodyGeo = createLoftedPart(
    [
      { y: -0.19, rx: 0.158, rz: 0.132, oz: 0.012 },
      { y: -0.06, rx: 0.21, rz: 0.162, oz: 0.025 },
      { y: 0.16, rx: 0.244, rz: 0.188, oz: 0.036 },
      { y: 0.36, rx: 0.236, rz: 0.182, oz: 0.028 },
      { y: 0.56, rx: 0.205, rz: 0.165, oz: 0.015 },
      { y: 0.74, rx: 0.158, rz: 0.136, oz: -0.005 },
      { y: 0.90, rx: 0.112, rz: 0.102, oz: -0.032 },
      { y: 1.03, rx: 0.072, rz: 0.068, oz: -0.06 },
    ],
    10
  );
  const peelyBodyMesh = new THREE.Mesh(peelyBodyGeo, pBodyYellow);
  peelyBodyGroup.add(peelyBodyMesh);
  hitFlashMeshes.push(peelyBodyMesh);
  // Seamless rounded shoulder caps where Peely's yellow arms merge into the banana body
  for (const side of [-1, 1]) {
    const pShCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), pBodyYellow);
    pShCap.position.set(side * 0.205, 0.39, 0.01);
    peelyBodyGroup.add(pShCap);
  }

  // Boxy dark-brown woody top stem cap (matching Peely reference!)
  const pTopStem = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.088, 0.112), pWoodStemMat);
  pTopStem.position.set(0, 1.06, -0.066);
  pTopStem.rotation.x = -0.22;
  peelyBodyGroup.add(pTopStem);

  // Left & Right peeled-back banana flaps showing cream inner peel flesh
  for (const side of [-1, 1]) {
    const flapGroup = new THREE.Group();
    flapGroup.position.set(side * 0.115, 0.91, -0.025);
    flapGroup.rotation.z = -side * 0.65;
    flapGroup.rotation.x = 0.18;
    const flapOuter = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.19, 0.028), pBodyYellow);
    flapOuter.position.set(side * 0.02, -0.06, -0.014);
    const flapInner = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.175, 0.022), pCreamMat);
    flapInner.position.set(side * 0.02, -0.056, 0.008);
    const flapCurl = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.095, 0.024), pBodyYellow);
    flapCurl.position.set(side * 0.048, -0.155, -0.02);
    flapCurl.rotation.z = -side * 0.72;
    const flapCurlIn = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.082, 0.02), pCreamMat);
    flapCurlIn.position.set(side * 0.048, -0.152, 0.002);
    flapCurlIn.rotation.z = -side * 0.72;
    flapGroup.add(flapOuter, flapInner, flapCurl, flapCurlIn);
    peelyBodyGroup.add(flapGroup);
  }
  // Exposed cream flesh strip behind peeled front
  const backFlap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.028), pCreamMat);
  backFlap.position.set(0, 0.94, 0.025);
  backFlap.rotation.x = -0.3;
  peelyBodyGroup.add(backFlap);

  // Glossy big round dark-brown cartoon eyes + white shine dots
  for (const side of [-1, 1]) {
    const pEye = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), pDarkEyeMat);
    pEye.scale.set(0.95, 1.08, 0.65);
    pEye.position.set(side * 0.076, 0.68, 0.152);
    const pShine = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), pSpecMat);
    pShine.position.set(side * 0.064, 0.702, 0.186);
    peelyBodyGroup.add(pEye, pShine);
  }
  // Cute small open happy smile with red tongue
  const pMouth = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.022, 8), pMouthBgMat);
  pMouth.rotation.x = Math.PI / 2;
  pMouth.scale.set(1.15, 1.0, 0.68);
  pMouth.position.set(0, 0.585, 0.168);
  const pTongue = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.018, 0.018), pTongueMat);
  pTongue.position.set(0, 0.572, 0.175);
  peelyBodyGroup.add(pMouth, pTongue);
  torso.add(peelyBodyGroup);

  // Drift hot-pink streetwear hoodie vest collar & central gold zipper (image_45efed58.png)
  const driftVestGroup = new THREE.Group();
  const dVestPink = ps1Mat(0xe11d48, false);
  const dVestGold = ps1Mat(0xfacc15, false);
  const dHoodCollar = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.42, rx: 0.145, rz: 0.125, oz: -0.01 },
        { y: 0.51, rx: 0.13, rz: 0.112, oz: -0.015 },
      ],
      8
    ),
    dVestPink
  );
  const dZipper = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.36, 0.025), dVestGold);
  dZipper.position.set(0, 0.23, 0.138);
  driftVestGroup.add(dHoodCollar, dZipper);
  torso.add(driftVestGroup);

  // Assault Trooper white neck ascot / bandana (image_45efed58.png)
  const assaultAscot = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.42, rx: 0.136, rz: 0.118, oz: 0.015 },
        { y: 0.51, rx: 0.112, rz: 0.098, oz: 0.01 },
      ],
      8
    ),
    ps1Mat(0xf1f5f9, false)
  );
  torso.add(assaultAscot);

  // Jonesy sculpted cream draped neck scarf + olive tactical vest pockets
  const jonesyScarf = new THREE.Group();
  const scarfRing = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.41, rx: 0.16, rz: 0.13, oz: 0.022 },
        { y: 0.485, rx: 0.135, rz: 0.115, oz: 0.014 },
        { y: 0.54, rx: 0.098, rz: 0.094, oz: 0.006 },
      ],
      8
    ),
    ps1Mat(0xdfd3b4, false)
  );
  const scarfFront = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.19, 4), ps1Mat(0xcfc29f, false));
  scarfFront.rotation.x = Math.PI;
  scarfFront.rotation.y = Math.PI / 4;
  scarfFront.scale.set(1.1, 1.0, 0.55);
  scarfFront.position.set(0, 0.37, 0.125);
  const jStrap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.42, 0.255), ps1Mat(0x303329, false));
  jStrap.position.set(-0.02, 0.24, 0.002);
  jStrap.rotation.z = -0.52;
  const jPocketR = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.088, 0.032), ps1Mat(0x344024, false));
  jPocketR.position.set(-0.088, 0.24, 0.132);
  const jPocketL = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.088, 0.032), ps1Mat(0x344024, false));
  jPocketL.position.set(0.088, 0.24, 0.132);
  jonesyScarf.add(scarfRing, scarfFront, jStrap, jPocketR, jPocketL);
  torso.add(jonesyScarf);

  // Reaper 3D open jacket lapels, necktie & gold Continental lapel pin
  const reaperSuit = new THREE.Group();
  const lapelMat = ps1Mat(0x27272a, false);
  const lapelR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.03), lapelMat);
  lapelR.position.set(-0.065, 0.34, 0.125);
  lapelR.rotation.z = -0.22;
  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.03), lapelMat);
  lapelL.position.set(0.065, 0.34, 0.125);
  lapelL.rotation.z = 0.22;
  const tieMesh = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.024), ps1Mat(0x09090b, false));
  tieMesh.position.set(0, 0.34, 0.126);
  const goldPin = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), ps1Mat(0xfacc15, false));
  goldPin.position.set(-0.075, 0.35, 0.145);
  reaperSuit.add(lapelR, lapelL, tieMesh, goldPin);
  torso.add(reaperSuit);

  // Raven multi-tiered ragged purple-black feathered shoulder mantle/cloak
  const ravenMantle = new THREE.Group();
  const mantleMat = ps1Mat(0x5b3a78, false);
  const mantleMesh = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.38, rx: 0.25, rz: 0.155 },
        { y: 0.48, rx: 0.175, rz: 0.125 },
        { y: 0.54, rx: 0.11, rz: 0.095 },
      ],
      8
    ),
    mantleMat
  );
  const featherCape = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.038), ps1Mat(0x1f1c2b, false));
  featherCape.position.set(0, 0.22, -0.135);
  featherCape.rotation.x = 0.16;
  ravenMantle.add(mantleMesh, featherCape);
  torso.add(ravenMantle);

  // Black Knight layered shoulder pauldrons, crimson chest plate & flowing back cape
  const knightPauldrons = new THREE.Group();
  const pauldronMat = ps1Mat(0x1f222a, false);
  const pauldronTrimMat = ps1Mat(0xdc2626, false);
  const pauldronGeo = createLoftedPart(
    [
      { y: -0.055, rx: 0.115, rz: 0.105 },
      { y: 0.04, rx: 0.095, rz: 0.088 },
      { y: 0.095, rx: 0.05, rz: 0.05 },
    ],
    6
  );
  const pauldronR = new THREE.Mesh(pauldronGeo, pauldronMat);
  pauldronR.position.set(-0.245, 0.44, 0);
  pauldronR.rotation.z = 0.28;
  const pauldronL = new THREE.Mesh(pauldronGeo, pauldronMat);
  pauldronL.position.set(0.245, 0.44, 0);
  pauldronL.rotation.z = -0.28;
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 0.045), pauldronTrimMat);
  chestPlate.position.set(0, 0.3, 0.148);
  const knightCape = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.03), ps1Mat(0x181920, false));
  knightCape.position.set(0, 0.19, -0.168);
  knightCape.rotation.x = 0.16;
  knightPauldrons.add(pauldronR, pauldronL, chestPlate, knightCape);
  torso.add(knightPauldrons);

  // Tomatohead 3D pizzeria apron bib & green collar tie
  const tomatoTorso = new THREE.Group();
  const apronBib = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.032), ps1Mat(0xf1f5f9, false));
  apronBib.position.set(0, 0.19, 0.125);
  const greenTie = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 4), ps1Mat(0x16a34a, false));
  greenTie.rotation.x = Math.PI;
  greenTie.position.set(0, 0.4, 0.135);
  tomatoTorso.add(apronBib, greenTie);
  torso.add(tomatoTorso);

  // Drift raised black-and-gold coat collar
  const driftCollar = new THREE.Group();
  const collarBase = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.44, rx: 0.16, rz: 0.13, oz: -0.01 },
        { y: 0.55, rx: 0.15, rz: 0.122, oz: -0.018 },
      ],
      8
    ),
    ps1Mat(0x1c1e26, false)
  );
  const collarTrim = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.545, rx: 0.153, rz: 0.124, oz: -0.018 },
        { y: 0.575, rx: 0.146, rz: 0.118, oz: -0.02 },
      ],
      8
    ),
    ps1Mat(0xeab308, false)
  );
  driftCollar.add(collarBase, collarTrim);
  torso.add(driftCollar);

  // Omega angled armored shoulder fins, reactor core & back exo-pack
  const omegaShoulders = new THREE.Group();
  const omegaMetal = ps1Mat(0x14171f, false);
  const omegaGlow = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const oFinGeo = new THREE.ConeGeometry(0.088, 0.2, 4);
  const oFinR = new THREE.Mesh(oFinGeo, omegaMetal);
  oFinR.position.set(-0.265, 0.465, 0);
  oFinR.rotation.z = 0.65;
  const oFinL = new THREE.Mesh(oFinGeo, omegaMetal);
  oFinL.position.set(0.265, 0.465, 0);
  oFinL.rotation.z = -0.65;
  const oCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), omegaGlow);
  oCore.position.set(0, 0.31, 0.152);
  const oSpine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.08), omegaMetal);
  oSpine.position.set(0, 0.29, -0.168);
  omegaShoulders.add(oFinR, oFinL, oCore, oSpine);
  torso.add(omegaShoulders);

  // Marshmello white hoodie hood-collar & cyan/magenta DJ strap
  const melloTorsoGear = new THREE.Group();
  const mWhiteCloth = ps1Mat(0xf8fafc, false);
  const mHoodRest = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.42, rx: 0.15, rz: 0.135, oz: -0.03 },
        { y: 0.51, rx: 0.135, rz: 0.125, oz: -0.04 },
      ],
      8
    ),
    mWhiteCloth
  );
  const mStringR = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.14, 0.018), ps1Mat(0x22d3ee, false));
  mStringR.position.set(-0.042, 0.37, 0.135);
  const mStringL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.14, 0.018), ps1Mat(0xec4899, false));
  mStringL.position.set(0.042, 0.37, 0.135);
  melloTorsoGear.add(mHoodRest, mStringR, mStringL);
  torso.add(melloTorsoGear);

  // Lara Croft (Survivor look): jade pendant necklace + single diagonal dark leather chest strap (NO bulky box backpack!)
  const tombBackpack = new THREE.Group();
  const tStrapMat = ps1Mat(0x2d241c, false);
  const tJadeMat = new THREE.MeshPhongMaterial({ color: 0x2e8b57, shininess: 95, specular: 0xb7f7cf });
  const tDiagStrap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.48, 0.252), tStrapMat);
  tDiagStrap.position.set(0.015, 0.255, 0.004);
  tDiagStrap.rotation.z = 0.42;
  const tStrapBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.024, 0.024), ps1Mat(0x94a3b8, false));
  tStrapBuckle.position.set(0.018, 0.245, 0.134);
  tStrapBuckle.rotation.z = 0.42;
  const tNeckCord = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.006, 4, 10), ps1Mat(0x1f1914, false));
  tNeckCord.rotation.x = Math.PI / 2 - 0.35;
  tNeckCord.position.set(0, 0.47, 0.032);
  const tJadePendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), tJadeMat);
  tJadePendant.scale.set(0.8, 1.25, 0.5);
  tJadePendant.position.set(0, 0.415, 0.12);
  tombBackpack.add(tDiagStrap, tStrapBuckle, tNeckCord, tJadePendant);
  torso.add(tombBackpack);

  // Kratos single bronze Spartan shoulder pauldron + diagonal strap + Blades of Chaos hilts on back
  const kratosTorsoGear = new THREE.Group();
  const kBronzeMat = ps1Mat(0xb45309, false);
  const kLeatherMat = ps1Mat(0x5c3518, false);
  const kBladeSteelMat = ps1Mat(0x64748b, false);
  const kEmberMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const kSinglePauldron = new THREE.Mesh(pauldronGeo, kBronzeMat);
  kSinglePauldron.scale.set(1.12, 1.05, 1.12);
  kSinglePauldron.position.set(-0.255, 0.44, 0);
  kSinglePauldron.rotation.z = 0.25;
  const kDiagStrap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.46, 0.275), kLeatherMat);
  kDiagStrap.position.set(-0.02, 0.26, 0.0);
  kDiagStrap.rotation.z = -0.48;
  for (const s of [-1, 1]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.4, 0.024), kBladeSteelMat);
    blade.position.set(s * 0.075, 0.28, -0.17);
    blade.rotation.z = s * 0.56;
    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.2, 0.028), kEmberMat);
    rune.position.set(s * 0.075, 0.28, -0.172);
    rune.rotation.z = s * 0.56;
    kratosTorsoGear.add(blade, rune);
  }
  kratosTorsoGear.add(kSinglePauldron, kDiagStrap);
  torso.add(kratosTorsoGear);

  // Master Chief Mjolnir Mark VI heavy armor chestplate, shoulder pauldrons & fusion backpack
  const chiefTorsoGear = new THREE.Group();
  const mcArmorMat = ps1Mat(0x4d5e3c, false);
  const mcTrimMat = ps1Mat(0x2d3824, false);
  const mcChestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.275), mcArmorMat);
  mcChestPlate.position.set(0, 0.31, 0.008);
  const mcCollar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.22), mcTrimMat);
  mcCollar.position.set(0, 0.465, 0);
  const mcBackPack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.12), mcArmorMat);
  mcBackPack.position.set(0, 0.31, -0.165);
  for (const s of [-1, 1]) {
    const mcVent = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.1, 6), mcTrimMat);
    mcVent.position.set(s * 0.08, 0.42, -0.2);
    mcVent.rotation.x = 0.35;
    const mcPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.16, 0.18), mcArmorMat);
    mcPauldron.position.set(s * 0.265, 0.41, 0);
    mcPauldron.rotation.z = -s * 0.22;
    chiefTorsoGear.add(mcVent, mcPauldron);
  }
  chiefTorsoGear.add(mcChestPlate, mcCollar, mcBackPack);
  torso.add(chiefTorsoGear);

  // Buff Fortnite Peter Griffin: sculpted broad pecs, deep-V unbuttoned peach chest, white collar lapels & black belt + oval gold buckle
  const peterTorsoGear = new THREE.Group();
  const pWhiteMat = ps1Mat(0xf8fafc, false);
  const pCollarMat = ps1Mat(0xe2e8f0, false);
  const pChestSkinMat = ps1Mat(0xf5c1a3, false);
  const pBlackBeltMat = ps1Mat(0x111827, false);
  const pGoldBuckleMat = new THREE.MeshPhongMaterial({ color: 0xf59e0b, shininess: 85, specular: 0xfff3c4 });
  for (const s of [-1, 1]) {
    const pPec = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.21, 0.12), pWhiteMat);
    pPec.position.set(s * 0.115, 0.31, 0.105);
    pPec.rotation.z = -s * 0.08;
    pPec.rotation.y = s * 0.16;
    const pCollarLapel = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.14, 0.042), pCollarMat);
    pCollarLapel.position.set(s * 0.088, 0.435, 0.148);
    pCollarLapel.rotation.z = -s * 0.42;
    hitFlashMeshes.push(pPec);
    peterTorsoGear.add(pPec, pCollarLapel);
  }
  const pChestCleavage = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.22, 4), pChestSkinMat);
  pChestCleavage.rotation.x = Math.PI;
  pChestCleavage.rotation.y = Math.PI / 4;
  pChestCleavage.scale.set(1.0, 1.0, 0.42);
  pChestCleavage.position.set(0, 0.395, 0.145);
  const pCollarBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.16, 0.068, 8, 1, false, Math.PI * 0.55, Math.PI * 0.9),
    pCollarMat
  );
  pCollarBack.position.set(0, 0.475, -0.025);
  const pBeltRing = new THREE.Mesh(new THREE.BoxGeometry(0.395, 0.055, 0.275), pBlackBeltMat);
  pBeltRing.position.set(0, 0.028, 0.0);
  const pGoldBuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.028, 10), pGoldBuckleMat);
  pGoldBuckle.rotation.x = Math.PI / 2;
  pGoldBuckle.scale.set(1.35, 1.0, 0.85);
  pGoldBuckle.position.set(0, 0.028, 0.145);
  peterTorsoGear.add(pChestCleavage, pCollarBack, pBeltRing, pGoldBuckle);
  torso.add(peterTorsoGear);

  // Glenn Quagmire open red Hawaiian V-collar & pointed untucked front shirt-tail hem
  const quagmireTorsoGear = new THREE.Group();
  const qShirtMat = ps1Mat(0xdc2626, false);
  for (const s of [-1, 1]) {
    const qLapel = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.095, 0.03), qShirtMat);
    qLapel.position.set(s * 0.055, 0.455, 0.12);
    qLapel.rotation.z = -s * 0.35;
    const qTail = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.1, 4), qShirtMat);
    qTail.rotation.x = Math.PI;
    qTail.rotation.y = Math.PI / 4;
    qTail.scale.set(1.2, 1.0, 0.45);
    qTail.position.set(s * 0.068, -0.02, 0.115);
    quagmireTorsoGear.add(qLapel, qTail);
  }
  torso.add(quagmireTorsoGear);

  // Leon S. Kennedy (RE4 Remake look): olive shoulder holster harness + brown diagonal knife chest strap & combat knife hilt
  const leonTorsoGear = new THREE.Group();
  const lOliveMat = ps1Mat(0x4b533e, false);
  const lLeatherMat = ps1Mat(0x4a3121, false);
  for (const s of [-1, 1]) {
    const lHarness = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.42, 0.268), lOliveMat);
    lHarness.position.set(s * 0.115, 0.27, 0.002);
    leonTorsoGear.add(lHarness);
  }
  const lKnifeStrap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.46, 0.274), lLeatherMat);
  lKnifeStrap.position.set(0.02, 0.26, 0.006);
  lKnifeStrap.rotation.z = 0.42;
  const lSheath = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.15, 0.026), ps1Mat(0x2a241e, false));
  lSheath.position.set(0.095, 0.285, 0.142);
  lSheath.rotation.z = 0.08;
  const lKnifeHilt = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.075, 0.028), ps1Mat(0x523928, false));
  lKnifeHilt.position.set(0.088, 0.39, 0.142);
  lKnifeHilt.rotation.z = 0.08;
  const lGuard = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.014, 0.03), ps1Mat(0x94a3b8, false));
  lGuard.position.set(0.091, 0.355, 0.142);
  lGuard.rotation.z = 0.08;
  const lHolsterGun = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.11, 0.085), ps1Mat(0x1f1e1b, false));
  lHolsterGun.position.set(-0.21, 0.26, 0.01);
  lHolsterGun.rotation.z = -0.22;
  leonTorsoGear.add(lKnifeStrap, lSheath, lKnifeHilt, lGuard, lHolsterGun);
  torso.add(leonTorsoGear);

  // Claire Redfield bright crimson zip biker jacket lapels & silver zipper trim
  const claireTorsoGear = new THREE.Group();
  const cJacketMat = ps1Mat(0xc92a2a, false);
  const cZipMat = ps1Mat(0xdbe4ef, false);
  const cLapelR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.03), cJacketMat);
  cLapelR.position.set(-0.062, 0.34, 0.122);
  cLapelR.rotation.z = -0.2;
  const cLapelL = cLapelR.clone();
  cLapelL.position.x = 0.062;
  cLapelL.rotation.z = 0.2;
  const cCollar = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.44, rx: 0.12, rz: 0.105 },
        { y: 0.505, rx: 0.108, rz: 0.095 },
      ],
      8
    ),
    ps1Mat(0x9e1f1f, false)
  );
  const cZip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.32, 0.018), cZipMat);
  cZip.position.set(0.036, 0.22, 0.13);
  claireTorsoGear.add(cLapelR, cLapelL, cCollar, cZip);
  torso.add(claireTorsoGear);

  // Jill Valentine (RE3 Remake look): cerulean tank layered over white racerback under-tank + brown diagonal chest strap
  const jillTorsoGear = new THREE.Group();
  const jWhiteMat = ps1Mat(0xf1f5f9, false);
  const jBrownMat = ps1Mat(0x4e3523, false);
  for (const s of [-1, 1]) {
    const jUnderStrap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.13, 0.222), jWhiteMat);
    jUnderStrap.position.set(s * 0.098, 0.425, 0.002);
    jillTorsoGear.add(jUnderStrap);
  }
  const jWhiteCollar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.028), jWhiteMat);
  jWhiteCollar.position.set(0, 0.425, 0.108);
  const jDiagStrap = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.46, 0.252), jBrownMat);
  jDiagStrap.position.set(-0.01, 0.255, 0.004);
  jDiagStrap.rotation.z = -0.4;
  const jBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.028, 0.028), ps1Mat(0xcbd5e1, false));
  jBuckle.position.set(-0.015, 0.27, 0.134);
  jBuckle.rotation.z = -0.4;
  jillTorsoGear.add(jWhiteCollar, jDiagStrap, jBuckle);
  torso.add(jillTorsoGear);

  // Skull Trooper revamped neck scarf cowl & diagonal chest strap (matches image_3061d783.png)
  const skullTorsoGear = new THREE.Group();
  const skScarfMat = ps1Mat(0x2a2e36, false);
  const skScarf = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.42, rx: 0.165, rz: 0.138, oz: 0.006 },
        { y: 0.51, rx: 0.128, rz: 0.112, oz: 0.004 },
        { y: 0.545, rx: 0.106, rz: 0.098, oz: 0.002 },
      ],
      8
    ),
    skScarfMat
  );
  const skDiagStrap = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.44, 0.255), ps1Mat(0x21242b, false));
  skDiagStrap.position.set(0.01, 0.25, 0.0);
  skDiagStrap.rotation.z = -0.44;
  skullTorsoGear.add(skScarf, skDiagStrap);
  torso.add(skullTorsoGear);

  // The Brat (Hotdog mascot) full sculpted frankfurter, split toasted bun, relish, mustard squiggle, sausage necklace, sunglasses & backwards cap (image_e6156411.png)
  const bratBodyGroup = new THREE.Group();
  const bratWienerMat = new THREE.MeshPhongMaterial({ color: 0xcc4433, shininess: 48, specular: 0xffa694 });
  const bratBunOuterMat = ps1Mat(0xdca963, false);
  const bratBunInnerMat = ps1Mat(0xf0e1bc, false);
  const bratRelishMat = ps1Mat(0x527d1c, false);
  const bratRelishHiMat = ps1Mat(0x7ca62c, false);
  const bratMustardMat = new THREE.MeshPhongMaterial({ color: 0xe8c400, shininess: 68, specular: 0xfff59d });
  const bratCapMat = ps1Mat(0x252932, false);
  const bratGlassMat = new THREE.MeshPhongMaterial({ color: 0x0b0c10, shininess: 120, specular: 0xffffff });
  const bratGeo = createLoftedPart(
    [
      { y: -0.02, rx: 0.148, rz: 0.14 },
      { y: 0.16, rx: 0.156, rz: 0.146 },
      { y: 0.44, rx: 0.154, rz: 0.144 },
      { y: 0.66, rx: 0.148, rz: 0.138 },
      { y: 0.78, rx: 0.128, rz: 0.122 },
      { y: 0.855, rx: 0.088, rz: 0.084 },
      { y: 0.9, rx: 0.036, rz: 0.034 },
    ],
    12
  );
  const bratMesh = new THREE.Mesh(bratGeo, bratWienerMat);
  bratBodyGroup.add(bratMesh);
  hitFlashMeshes.push(bratMesh);

  // Split toasted golden hotdog bun halves hugging frankfurter smoothly
  for (const s of [-1, 1]) {
    const bunHalf = new THREE.Mesh(
      createLoftedPart(
        [
          { y: -0.05, rx: 0.088, rz: 0.136 },
          { y: 0.14, rx: 0.114, rz: 0.166 },
          { y: 0.36, rx: 0.106, rz: 0.158 },
          { y: 0.54, rx: 0.058, rz: 0.108 },
        ],
        9
      ),
      bratBunOuterMat
    );
    bunHalf.position.set(s * 0.14, 0.04, -0.014);
    bunHalf.rotation.z = -s * 0.11;
    const bunCrumb = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.5, 0.06), bratBunInnerMat);
    bunCrumb.position.set(s * 0.1, 0.28, 0.124);
    bunCrumb.rotation.z = -s * 0.1;
    bratBodyGroup.add(bunHalf, bunCrumb);
    hitFlashMeshes.push(bunHalf);
    // Green relish bumpy strips tucked in crease
    for (let ri = 0; ri < 7; ri++) {
      const relish = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.026 + (ri % 2) * 0.008, 0),
        ri % 2 === 0 ? bratRelishMat : bratRelishHiMat
      );
      relish.position.set(s * (0.095 - ri * 0.003), 0.12 + ri * 0.072, 0.148 + Math.sin(ri) * 0.008);
      relish.scale.set(0.85, 1.32, 0.78);
      bratBodyGroup.add(relish);
    }
  }
  // Thick glossy yellow mustard squiggle down front torso
  const mustardCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.044, 0.4, 0.156),
    new THREE.Vector3(0.054, 0.35, 0.164),
    new THREE.Vector3(-0.056, 0.295, 0.166),
    new THREE.Vector3(0.056, 0.238, 0.166),
    new THREE.Vector3(-0.052, 0.175, 0.164),
    new THREE.Vector3(0.046, 0.118, 0.16),
    new THREE.Vector3(-0.015, 0.072, 0.156),
  ]);
  const mustardMesh = new THREE.Mesh(new THREE.TubeGeometry(mustardCurve, 28, 0.023, 6, false), bratMustardMat);
  bratBodyGroup.add(mustardMesh);

  // Red sausage-link necklace draping clearly across upper chest
  for (let ni = -3; ni <= 3; ni++) {
    const t = ni / 3;
    const link = new THREE.Mesh(new THREE.SphereGeometry(0.023, 6, 5), bratWienerMat);
    link.scale.set(1.28, 0.85, 0.85);
    link.position.set(t * 0.098, 0.468 + t * t * 0.088, 0.166 - Math.abs(t) * 0.028);
    link.rotation.z = -t * 0.65;
    bratBodyGroup.add(link);
  }
  // Glossy black sunglasses + wide happy open smile on hotdog face
  const bratShadesL = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.064, 0.036), bratGlassMat);
  bratShadesL.position.set(-0.05, 0.695, 0.144);
  const bratShadesR = bratShadesL.clone();
  bratShadesR.position.x = 0.05;
  const bratBridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.03), bratGlassMat);
  bratBridge.position.set(0, 0.71, 0.146);
  const bratArmR = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.02, 0.16), bratGlassMat);
  bratArmR.position.set(-0.11, 0.71, 0.066);
  const bratArmL = bratArmR.clone();
  bratArmL.position.x = 0.11;
  const bratMouth = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.056, 0.024), ps1Mat(0x0b0505, false));
  bratMouth.position.set(0, 0.604, 0.162);
  const bratTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.016, 0.026), ps1Mat(0xf8fafc, false));
  bratTeeth.position.set(0, 0.622, 0.166);
  const bratTongue = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.02, 0.026), ps1Mat(0xf9a8d4, false));
  bratTongue.position.set(0, 0.588, 0.166);
  bratBodyGroup.add(bratShadesL, bratShadesR, bratBridge, bratArmR, bratArmL, bratMouth, bratTeeth, bratTongue);

  // Backwards matte black snapback cap on rounded hotdog crown
  const bratCapDome = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.745, rx: 0.142, rz: 0.136, oz: -0.005 },
        { y: 0.835, rx: 0.128, rz: 0.122, oz: -0.008 },
        { y: 0.905, rx: 0.078, rz: 0.075, oz: -0.01 },
      ],
      10
    ),
    bratCapMat
  );
  const bratCapBand = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.028, 0.024), ps1Mat(0x475569, false));
  bratCapBand.position.set(0, 0.772, 0.132);
  const bratCapClasp = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.028), ps1Mat(0x0f172a, false));
  bratCapClasp.position.set(0.042, 0.772, 0.134);
  const bratCapBill = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.022, 0.152), bratCapMat);
  bratCapBill.position.set(0, 0.755, -0.162);
  bratCapBill.rotation.x = 0.08;
  bratBodyGroup.add(bratCapDome, bratCapBand, bratCapClasp, bratCapBill);
  torso.add(bratBodyGroup);

  // Chun-Li royal blue qipao Mandarin collar with crisp white inner trim & gold outer rim
  const chunLiTorsoGear = new THREE.Group();
  const clBlueMat = ps1Mat(0x1250a8, false);
  const clGoldMat = new THREE.MeshPhongMaterial({ color: 0xe5bd4b, shininess: 90, specular: 0xfff3b0 });
  const clWhiteMat = ps1Mat(0xf8fafc, false);
  const clCollar = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.43, rx: 0.118, rz: 0.102, oz: 0.004 },
        { y: 0.515, rx: 0.095, rz: 0.086, oz: 0.002 },
      ],
      8
    ),
    clBlueMat
  );
  const clCollarWhite = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.011, 5, 10), clWhiteMat);
  clCollarWhite.rotation.x = Math.PI / 2;
  clCollarWhite.position.set(0, 0.506, 0.003);
  const clCollarGold = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 5, 10), clGoldMat);
  clCollarGold.rotation.x = Math.PI / 2;
  clCollarGold.position.set(0, 0.518, 0.002);
  const clHemGold = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.024, 0.21), clGoldMat);
  clHemGold.position.set(0, 0.155, 0.005);
  chunLiTorsoGear.add(clCollar, clCollarWhite, clCollarGold, clHemGold);
  torso.add(chunLiTorsoGear);

  // Blue Team Leader camo backpack shoulder straps with yellow buckles & twin dog tags (image_41c9edf6.png)
  const btlTorsoGear = new THREE.Group();
  const btlStrapMat = ps1Mat(0x3a402e, false);
  const btlBuckleMat = ps1Mat(0xeab308, false);
  for (const s of [-1, 1]) {
    const bStrap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.42, 0.245), btlStrapMat);
    bStrap.position.set(s * 0.115, 0.26, 0.004);
    const bBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.028, 0.028), btlBuckleMat);
    bBuckle.position.set(s * 0.115, 0.34, 0.13);
    btlTorsoGear.add(bStrap, bBuckle);
  }
  const bTagChain = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.012, 0.018), ps1Mat(0x64748b, false));
  bTagChain.position.set(0, 0.44, 0.106);
  const bTag1 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.048, 0.012), ps1Mat(0xcbd5e1, false));
  bTag1.position.set(-0.014, 0.37, 0.128);
  bTag1.rotation.z = 0.16;
  const bTag2 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.048, 0.012), ps1Mat(0x334155, false));
  bTag2.position.set(0.014, 0.372, 0.132);
  bTag2.rotation.z = -0.14;
  btlTorsoGear.add(bTagChain, bTag1, bTag2);
  torso.add(btlTorsoGear);

  // Renegade Raider desert olive flight scarf
  const renegadeTorsoGear = new THREE.Group();
  const rrScarf = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.42, rx: 0.15, rz: 0.128, oz: 0.012 },
        { y: 0.51, rx: 0.122, rz: 0.106, oz: 0.008 },
      ],
      8
    ),
    ps1Mat(0x5b6446, false)
  );
  renegadeTorsoGear.add(rrScarf);
  torso.add(renegadeTorsoGear);

  // Midas white collared shirt, slim black necktie, silver tie bar & double shoulder holsters holding twin SOLID GOLD pistols
  const midasTorsoGear = new THREE.Group();
  const midasGoldMat = new THREE.MeshPhongMaterial({ color: 0xe8bc3d, shininess: 125, specular: 0xfff6be });
  const midasHolsterMat = ps1Mat(0x17181c, false);
  const mShirtCollar = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.44, rx: 0.118, rz: 0.106, oz: 0.002 },
        { y: 0.515, rx: 0.095, rz: 0.088, oz: 0.0 },
      ],
      8
    ),
    ps1Mat(0xf1f5f9, false)
  );
  const mTie = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.022), ps1Mat(0x12141a, false));
  mTie.position.set(0, 0.34, 0.128);
  const mTieBar = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.026), midasSilverMat);
  mTieBar.position.set(0, 0.33, 0.132);
  // Twin armpit leather holsters + solid gold pistol grips peeking out BOTH sides
  for (const s of [-1, 1]) {
    const mStrap = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.36, 0.27), midasHolsterMat);
    mStrap.position.set(s * 0.135, 0.295, 0.0);
    mStrap.rotation.z = -s * 0.12;
    const mHolster = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.145, 0.092), midasHolsterMat);
    mHolster.position.set(s * 0.21, 0.255, 0.01);
    mHolster.rotation.x = 0.28;
    mHolster.rotation.z = -s * 0.2;
    const mGoldGrip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.068, 0.088), midasGoldMat);
    mGoldGrip.position.set(s * 0.212, 0.305, 0.072);
    mGoldGrip.rotation.x = -0.35;
    mGoldGrip.rotation.z = -s * 0.18;
    midasTorsoGear.add(mStrap, mHolster, mGoldGrip);
  }
  midasTorsoGear.add(mShirtCollar, mTie, mTieBar);
  torso.add(midasTorsoGear);

  // Meowscles red tactical collar & shiny gold bell
  const meowsclesTorsoGear = new THREE.Group();
  const mCollar = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.45, rx: 0.145, rz: 0.125, oz: 0.004 },
        { y: 0.50, rx: 0.128, rz: 0.112, oz: 0.002 },
      ],
      8
    ),
    ps1Mat(0x991b1b, false)
  );
  const mBell = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 7), midasGoldMat);
  mBell.position.set(0, 0.435, 0.138);
  meowsclesTorsoGear.add(mCollar, mBell);
  torso.add(meowsclesTorsoGear);

  // Head (sculpted 8-sided low-poly PS1 cranium, chin, jawline, cheeks, brow, crown)
  const head = new THREE.Group();
  head.position.y = 0.5;
  torso.add(head);

  const neck = new THREE.Mesh(
    createLoftedPart(
      [
        { y: -0.02, rx: 0.072, rz: 0.068 },
        { y: 0.11, rx: 0.058, rz: 0.06 },
      ],
      6
    ),
    skinMat
  );
  head.add(neck);

  const headGeo = createLoftedPart(
    [
      { y: 0.08, rx: 0.064, rz: 0.074, oz: 0.015 },
      { y: 0.145, rx: 0.104, rz: 0.116, oz: 0.012 },
      { y: 0.225, rx: 0.128, rz: 0.138, oz: 0.006 },
      { y: 0.305, rx: 0.125, rz: 0.136, oz: 0.0 },
      { y: 0.372, rx: 0.106, rz: 0.118, oz: -0.008 },
      { y: 0.415, rx: 0.05, rz: 0.056, oz: -0.01 },
    ],
    8
  );
  const headMesh = new THREE.Mesh(headGeo, headMat);
  head.add(headMesh);
  hitFlashMeshes.push(headMesh);

  // Sculpted low-poly hair + ponytail (Ramirez / Brite Bomber)
  const ponytail = new THREE.Group();
  const bangs = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.12, 6), hairMat);
  bangs.position.set(0, 0.39, -0.02);
  bangs.rotation.x = -0.25;
  const tail = new THREE.Mesh(
    createLoftedPart(
      [
        { y: -0.22, rx: 0.022, rz: 0.022 },
        { y: -0.1, rx: 0.046, rz: 0.044 },
        { y: 0.0, rx: 0.032, rz: 0.032 },
      ],
      6
    ),
    hairMat
  );
  tail.position.set(0, 0.28, -0.15);
  tail.rotation.x = 0.24;
  ponytail.add(bangs, tail);
  head.add(ponytail);

  // Yellow Recruit (Brawler) distinct short high afro-puff bun hair
  const brawlerBun = new THREE.Group();
  const puffBack = new THREE.Mesh(new THREE.OctahedronGeometry(0.088, 1), hairMat);
  puffBack.position.set(0, 0.385, -0.085);
  const puffTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.078, 1), hairMat);
  puffTop.position.set(0, 0.425, -0.01);
  brawlerBun.add(puffBack, puffTop);
  head.add(brawlerBun);

  // Assault Trooper (Headhunter) signature dark angled bob haircut + side-swept bangs
  const headhunterBob = new THREE.Group();
  const bobSweep = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.13, 5), hairMat);
  bobSweep.position.set(-0.045, 0.365, 0.075);
  bobSweep.rotation.x = 0.55;
  bobSweep.rotation.z = 0.45;
  const bobBack = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.11, rx: 0.118, rz: 0.1, oz: -0.055 },
        { y: 0.25, rx: 0.138, rz: 0.125, oz: -0.035 },
        { y: 0.37, rx: 0.122, rz: 0.118, oz: -0.015 },
      ],
      6
    ),
    hairMat
  );
  headhunterBob.add(bobSweep, bobBack);
  head.add(headhunterBob);

  // Reaper slicked-back dark pompadour hair + jawline beard shadow
  const reaperHair = new THREE.Group();
  const slickBack = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.14, rx: 0.114, rz: 0.11, oz: -0.032 },
        { y: 0.31, rx: 0.13, rz: 0.136, oz: -0.018 },
        { y: 0.4, rx: 0.11, rz: 0.12, oz: -0.006 },
      ],
      7
    ),
    hairMat
  );
  reaperHair.add(slickBack);
  head.add(reaperHair);

  // Jonesy thick swept golden-blonde forehead hair spikes & cropped side crown
  const jonesyHair = new THREE.Group();
  const jonesyHairMat = ps1Mat(0xdcb848, false);
  const jonesyCrown = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.285, rx: 0.132, rz: 0.142, oz: -0.006 },
        { y: 0.385, rx: 0.128, rz: 0.138, oz: 0.004 },
        { y: 0.435, rx: 0.088, rz: 0.105, oz: 0.012 },
      ],
      8
    ),
    jonesyHairMat
  );
  const spikeMain = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.15, 5), jonesyHairMat);
  spikeMain.position.set(-0.01, 0.415, 0.095);
  spikeMain.rotation.set(0.95, 0, -0.18);
  const spikeL = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.13, 5), jonesyHairMat);
  spikeL.position.set(0.068, 0.40, 0.082);
  spikeL.rotation.set(0.88, 0, -0.45);
  const spikeR = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.125, 5), jonesyHairMat);
  spikeR.position.set(-0.072, 0.398, 0.078);
  spikeR.rotation.set(0.85, 0, 0.36);
  jonesyHair.add(jonesyCrown, spikeMain, spikeL, spikeR);
  head.add(jonesyHair);

  // Bunny Brawler faceted low-poly ears + white bunny hood cowl
  const bunnyEars = new THREE.Group();
  const earWhiteMat = ps1Mat(0xf1f5f9, false);
  const earPurpleMat = ps1Mat(0x7c3aed, false);
  const bunnyHoodCowl = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.06, rx: 0.115, rz: 0.115, oz: -0.015 },
        { y: 0.24, rx: 0.138, rz: 0.136, oz: -0.018 },
        { y: 0.39, rx: 0.118, rz: 0.125, oz: -0.012 },
      ],
      8
    ),
    earWhiteMat
  );
  const earGeoR = createLoftedPart(
    [
      { y: 0.0, rx: 0.044, rz: 0.032 },
      { y: 0.16, rx: 0.048, rz: 0.03 },
      { y: 0.3, rx: 0.024, rz: 0.018 },
    ],
    6
  );
  const earR = new THREE.Mesh(earGeoR, earWhiteMat);
  earR.position.set(-0.065, 0.37, -0.01);
  earR.rotation.z = 0.14;
  const earL = new THREE.Mesh(earGeoR, earWhiteMat);
  earL.position.set(0.075, 0.36, -0.01);
  earL.rotation.z = -0.62;
  const earLStripe = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.22, 4), earPurpleMat);
  earLStripe.position.set(0.15, 0.46, 0.01);
  earLStripe.rotation.z = -0.62;
  bunnyEars.add(bunnyHoodCowl, earR, earL, earLStripe);
  head.add(bunnyEars);

  // Cuddle Team Leader sculpted mascot ears + protruding tapered snout
  const bearExtras = new THREE.Group();
  const bearPink = ps1Mat(0xdb4b7c, false);
  const bearWhite = ps1Mat(0xf8fafc, false);
  const earDiscGeo = new THREE.CylinderGeometry(0.066, 0.066, 0.042, 7);
  earDiscGeo.rotateX(Math.PI / 2);
  const innerDiscGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.048, 7);
  innerDiscGeo.rotateX(Math.PI / 2);
  const bearEarR = new THREE.Mesh(earDiscGeo, bearPink);
  bearEarR.position.set(-0.145, 0.39, -0.01);
  const bearEarL = new THREE.Mesh(earDiscGeo, bearPink);
  bearEarL.position.set(0.145, 0.39, -0.01);
  const bearInnerR = new THREE.Mesh(innerDiscGeo, bearWhite);
  bearInnerR.position.set(-0.145, 0.39, -0.005);
  const bearInnerL = new THREE.Mesh(innerDiscGeo, bearWhite);
  bearInnerL.position.set(0.145, 0.39, -0.005);
  const bearSnout = new THREE.Mesh(
    createLoftedPart(
      [
        { y: -0.048, rx: 0.068, rz: 0.058 },
        { y: 0.048, rx: 0.054, rz: 0.044 },
      ],
      6
    ),
    bearWhite
  );
  bearSnout.position.set(0, 0.17, 0.158);
  const bearNose = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), ps1Mat(0x111827, false));
  bearNose.position.set(0, 0.2, 0.21);
  bearExtras.add(bearEarR, bearEarL, bearInnerR, bearInnerL, bearSnout, bearNose);
  head.add(bearExtras);

  // Raven pointed Nevermore hood beak + deep shadowy cowl + glowing magenta eyes
  const ravenExtras = new THREE.Group();
  const hoodRim = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.3, 6), ps1Mat(0x1b1c24, false));
  hoodRim.position.set(0, 0.42, -0.02);
  hoodRim.rotation.x = -0.18;
  const hoodBeak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 4), ps1Mat(0x272834, false));
  hoodBeak.position.set(0, 0.365, 0.11);
  hoodBeak.rotation.x = Math.PI * 0.58;
  const glowEyeMat = new THREE.MeshBasicMaterial({ color: 0xe879f9 });
  const rEyeR = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), glowEyeMat);
  rEyeR.scale.set(1.3, 0.65, 0.6);
  rEyeR.position.set(-0.054, 0.245, 0.136);
  rEyeR.rotation.z = -0.22;
  const rEyeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), glowEyeMat);
  rEyeL.scale.set(1.3, 0.65, 0.6);
  rEyeL.position.set(0.054, 0.245, 0.136);
  rEyeL.rotation.z = 0.22;
  ravenExtras.add(hoodRim, hoodBeak, rEyeR, rEyeL);
  head.add(ravenExtras);

  // Reaper sculpted 3D dark wraparound sunglasses
  const reaperGlasses = new THREE.Group();
  const glassMat = ps1Mat(0x090a0e, false);
  const visor = new THREE.Mesh(
    createLoftedPart(
      [
        { y: -0.02, rx: 0.128, rz: 0.14 },
        { y: 0.022, rx: 0.128, rz: 0.14 },
      ],
      8
    ),
    glassMat
  );
  visor.position.set(0, 0.255, 0.008);
  reaperGlasses.add(visor);
  head.add(reaperGlasses);

  // Black Knight angular visor snout, helmet crest & glowing crimson eyes
  const knightExtras = new THREE.Group();
  const kMetal = ps1Mat(0x1f222a, false);
  const kEyeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const helmCrest = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.13, 0.27), kMetal);
  helmCrest.position.set(0, 0.42, -0.005);
  const browGuard = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.045, 0.065), kMetal);
  browGuard.position.set(0, 0.305, 0.115);
  const visorSnout = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.14, 4), kMetal);
  visorSnout.rotation.x = Math.PI / 2;
  visorSnout.position.set(0, 0.19, 0.128);
  const kEyeR = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), kEyeMat);
  kEyeR.scale.set(1.4, 0.55, 0.5);
  kEyeR.position.set(-0.048, 0.255, 0.135);
  const kEyeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), kEyeMat);
  kEyeL.scale.set(1.4, 0.55, 0.5);
  kEyeL.position.set(0.048, 0.255, 0.135);
  knightExtras.add(helmCrest, browGuard, visorSnout, kEyeR, kEyeL);
  head.add(knightExtras);

  // Tomatohead custom plump glossy red tomato globe, 5-leaf calyx, stem, googly eyes, handlebar mustache & grinning smile
  const tomatoExtras = new THREE.Group();
  const tRedMat = new THREE.MeshPhongMaterial({ color: 0xf04824, shininess: 52, specular: 0xff9a76 });
  const tNoseMat = new THREE.MeshPhongMaterial({ color: 0xf85a30, shininess: 60, specular: 0xffb296 });
  const stemMat = ps1Mat(0x22a33d, false);
  const stemLightMat = ps1Mat(0x34bd4f, false);
  const tGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.245, 12, 10), tRedMat);
  tGlobe.scale.set(1.16, 0.9, 1.08);
  tGlobe.position.set(0, 0.265, 0.012);
  tomatoExtras.add(tGlobe);
  hitFlashMeshes.push(tGlobe);

  // Subtle green stem angled slightly up-left & 5 curved calyx leaves hugging crown
  const stemCore = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.145, 6), stemMat);
  stemCore.position.set(0.012, 0.515, -0.005);
  stemCore.rotation.set(-0.18, 0, -0.22);
  tomatoExtras.add(stemCore);
  for (let li = 0; li < 5; li++) {
    const angle = (li / 5) * Math.PI * 2 + 0.2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.21, 4), li % 2 === 0 ? stemMat : stemLightMat);
    leaf.scale.set(1.0, 1.0, 0.34);
    leaf.position.set(Math.cos(angle) * 0.105, 0.458, Math.sin(angle) * 0.095 + 0.01);
    leaf.rotation.z = -Math.cos(angle) * 1.18;
    leaf.rotation.x = Math.sin(angle) * 1.18;
    tomatoExtras.add(leaf);
  }
  const tWhiteMat = ps1Mat(0xf8fafc, false);
  const tBlackMat = ps1Mat(0x111827, false);
  const tMustacheMat = ps1Mat(0x4a220e, false);
  const tMouthDarkMat = ps1Mat(0x1e0e0b, false);

  // Close-set expressive white oval eyes + pupils + raised eyebrows
  for (const side of [-1, 1]) {
    const tEye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 7), tWhiteMat);
    tEye.scale.set(0.86, 1.08, 0.65);
    tEye.position.set(side * 0.042, 0.305, 0.242);
    const tPupil = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), tBlackMat);
    tPupil.position.set(side * 0.036, 0.305, 0.268);
    const tBrow = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.016, 0.022), tMustacheMat);
    tBrow.position.set(side * 0.048, 0.365, 0.236);
    tBrow.rotation.z = -side * 0.28;
    tomatoExtras.add(tEye, tPupil, tBrow);
  }
  // Plump tomato nose
  const tNose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), tNoseMat);
  tNose.scale.set(1.15, 0.9, 0.85);
  tNose.position.set(0, 0.252, 0.265);
  tomatoExtras.add(tNose);

  // Bold sculpted curved dark-brown handlebar mustache sweeping UP at ends
  const musCenter = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.052, 0.056), tMustacheMat);
  musCenter.position.set(0, 0.214, 0.264);
  tomatoExtras.add(musCenter);
  for (const side of [-1, 1]) {
    const musMid = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.048, 0.052), tMustacheMat);
    musMid.position.set(side * 0.092, 0.204, 0.24);
    musMid.rotation.set(0, -side * 0.35, side * 0.24);
    const musTip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.1, 5), tMustacheMat);
    musTip.position.set(side * 0.162, 0.236, 0.204);
    musTip.rotation.set(0, -side * 0.42, -side * 0.48);
    tomatoExtras.add(musMid, musTip);
  }
  // Clean smiling dark mouth recess tucked neatly beneath mustache + curved white tooth grin
  const tMouthBg = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.072, 0.05), tMouthDarkMat);
  tMouthBg.position.set(0, 0.155, 0.232);
  const tTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.032, 0.042), tWhiteMat);
  tTeeth.position.set(0, 0.165, 0.248);
  tomatoExtras.add(tMouthBg, tTeeth);
  head.add(tomatoExtras);

  // Brite Bomber forehead tactical shades
  const briteGoggles = new THREE.Group();
  const goggleBand = new THREE.Mesh(
    createLoftedPart(
      [
        { y: -0.022, rx: 0.12, rz: 0.13 },
        { y: 0.022, rx: 0.12, rz: 0.13 },
      ],
      8
    ),
    ps1Mat(0x18181b, false)
  );
  goggleBand.position.set(0, 0.34, 0.006);
  const lensMat = ps1Mat(0xec4899, false);
  const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.042, 0.02), lensMat);
  lensR.position.set(-0.048, 0.342, 0.134);
  const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.042, 0.02), lensMat);
  lensL.position.set(0.048, 0.342, 0.134);
  briteGoggles.add(goggleBand, lensR, lensL);
  head.add(briteGoggles);

  // Drift sculpted Kitsune fox ears + protruding tapered fox mask snout
  const driftExtras = new THREE.Group();
  const foxWhiteMat = ps1Mat(0xf1f5f9, false);
  const foxGoldMat = ps1Mat(0xeab308, false);
  const foxEarGeo = new THREE.ConeGeometry(0.058, 0.165, 4);
  const foxEarR = new THREE.Mesh(foxEarGeo, foxWhiteMat);
  foxEarR.position.set(-0.09, 0.43, 0.01);
  foxEarR.rotation.z = 0.36;
  const foxEarL = new THREE.Mesh(foxEarGeo, foxWhiteMat);
  foxEarL.position.set(0.09, 0.43, 0.01);
  foxEarL.rotation.z = -0.36;
  const foxCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), foxGoldMat);
  foxCrest.position.set(0, 0.33, 0.125);
  const foxMuzzle = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 4), foxWhiteMat);
  foxMuzzle.rotation.x = Math.PI / 2;
  foxMuzzle.position.set(0, 0.185, 0.155);
  driftExtras.add(foxEarR, foxEarL, foxCrest, foxMuzzle);
  head.add(driftExtras);

  // Omega swept helmet horns + glowing neon orange visor slit
  const omegaExtras = new THREE.Group();
  const oHelmMat = ps1Mat(0x14171f, false);
  const oHornGeo = new THREE.ConeGeometry(0.042, 0.19, 4);
  const oHornR = new THREE.Mesh(oHornGeo, oHelmMat);
  oHornR.position.set(-0.095, 0.425, -0.02);
  oHornR.rotation.x = -0.45;
  oHornR.rotation.z = 0.32;
  const oHornL = new THREE.Mesh(oHornGeo, oHelmMat);
  oHornL.position.set(0.095, 0.425, -0.02);
  oHornL.rotation.x = -0.45;
  oHornL.rotation.z = -0.32;
  const oVisor = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.026, 0.022), omegaGlow);
  oVisor.position.set(0, 0.255, 0.134);
  omegaExtras.add(oHornR, oHornL, oVisor);
  head.add(omegaExtras);

  // Fishstick wide orange fish head, side-mounted googly eyes, yellow puckered lips & stitched khaki sailor helmet
  const fishExtras = new THREE.Group();
  const fCapMat = ps1Mat(0x8d7545, false);
  const fCapDarkMat = ps1Mat(0x523f22, false);
  const fLipMat = ps1Mat(0xf5cf38, false);
  const fMouthSlitMat = ps1Mat(0x4a1f0b, false);

  // Huge protruding side-mounted white spherical googly eyes tucked snugly on fish head rim
  for (const side of [-1, 1]) {
    const fEye = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), tWhiteMat);
    fEye.position.set(side * 0.148, 0.274, 0.088);
    const fPupil = new THREE.Mesh(new THREE.SphereGeometry(0.02, 7, 6), tBlackMat);
    fPupil.position.set(side * 0.15, 0.274, 0.138);
    const fShine = new THREE.Mesh(new THREE.SphereGeometry(0.008, 5, 4), pSpecMat);
    fShine.position.set(side * 0.142, 0.288, 0.15);
    fishExtras.add(fEye, fPupil, fShine);
  }
  // Wide thick puckered bright-yellow fish lips with dark horizontal mouth slit
  const lipUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.175, 8), fLipMat);
  lipUpper.rotation.z = Math.PI / 2;
  lipUpper.position.set(0, 0.194, 0.168);
  const lipLower = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.165, 8), fLipMat);
  lipLower.rotation.z = Math.PI / 2;
  lipLower.position.set(0, 0.162, 0.164);
  const lipSlit = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.016, 0.036), fMouthSlitMat);
  lipSlit.position.set(0, 0.178, 0.174);
  fishExtras.add(lipUpper, lipLower, lipSlit);

  // Khaki stitched domed leather sailor/aviator helmet cap + rolled brim + ear flaps + chin strap + top tuft
  const capDome = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.305, rx: 0.178, rz: 0.166, oz: -0.006 },
        { y: 0.375, rx: 0.158, rz: 0.148, oz: -0.008 },
        { y: 0.435, rx: 0.105, rz: 0.1, oz: -0.01 },
        { y: 0.468, rx: 0.042, rz: 0.042, oz: -0.01 },
      ],
      10
    ),
    fCapMat
  );
  const capBrim = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.022, 6, 12), fCapDarkMat);
  capBrim.rotation.x = Math.PI / 2;
  capBrim.scale.set(1.06, 0.98, 1.0);
  capBrim.position.set(0, 0.312, -0.006);
  const capSeam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.165, 0.255), fCapDarkMat);
  capSeam.position.set(0, 0.39, -0.008);
  // Cute pinched leather top tuft/fin
  const capTuftStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.055, 6), fCapDarkMat);
  capTuftStem.position.set(0, 0.482, -0.01);
  const capTuftFin = new THREE.Mesh(new THREE.ConeGeometry(0.054, 0.095, 4), fCapMat);
  capTuftFin.position.set(0, 0.528, -0.012);
  capTuftFin.rotation.x = -0.35;
  // Side ear flaps + thin chin strap
  for (const side of [-1, 1]) {
    const earFlap = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.068), fCapDarkMat);
    earFlap.position.set(side * 0.172, 0.215, 0.0);
    earFlap.rotation.z = side * 0.18;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.17, 0.016), fCapDarkMat);
    strap.position.set(side * 0.095, 0.105, 0.07);
    strap.rotation.z = -side * 0.62;
    strap.rotation.x = -0.45;
    fishExtras.add(earFlap, strap);
  }
  fishExtras.add(capDome, capBrim, capSeam, capTuftStem, capTuftFin);
  head.add(fishExtras);

  // Beef Boss (Durrr Burger) layered cheeseburger head with melted cheese, floppy tongue, googly eyes & olive toothpick
  const burgerExtras = new THREE.Group();
  const bunBottomMat = ps1Mat(0xdf974c, false);
  const bunTopMat = ps1Mat(0xe8a152, false);
  const pattyMat = ps1Mat(0x63331f, false);
  const tomatoSliceMat = ps1Mat(0xf04438, false);
  const cheeseMat = ps1Mat(0xffe026, false);
  const tongueMat = new THREE.MeshPhongMaterial({ color: 0xf44f74, shininess: 42, specular: 0xffa6bb });
  const sesameMat = ps1Mat(0xfef3c7, false);
  const oliveMat = ps1Mat(0x5c9112, false);
  const pimentoMat = ps1Mat(0xdc2626, false);
  const bNeckMat = ps1Mat(0x4338ca, false);

  const bPurpleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 0.14, 8), bNeckMat);
  bPurpleNeck.position.set(0, 0.05, 0);
  burgerExtras.add(bPurpleNeck);
  const bNeckStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.085, 0.025, 8), ps1Mat(0xea580c, false));
  bNeckStripe.position.set(0, 0.005, 0);
  burgerExtras.add(bNeckStripe);

  // Bottom golden bun
  const bBottomBun = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.095, rx: 0.15, rz: 0.145 },
        { y: 0.135, rx: 0.215, rz: 0.205 },
        { y: 0.185, rx: 0.222, rz: 0.212 },
      ],
      10
    ),
    bunBottomMat
  );
  // Grilled dark-brown beef patty
  const bPatty = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.22, 0.056, 10), pattyMat);
  bPatty.position.set(0, 0.205, 0.005);
  // Bright red tomato slice
  const bTomato = new THREE.Mesh(new THREE.CylinderGeometry(0.218, 0.218, 0.024, 10), tomatoSliceMat);
  bTomato.position.set(0, 0.242, 0.014);
  // Melted yellow cheddar cheese slab rotated 45 deg with prominent front-left & front-right drooping corners!
  const bCheese = new THREE.Mesh(new THREE.BoxGeometry(0.382, 0.026, 0.382), cheeseMat);
  bCheese.position.set(0, 0.232, 0.014);
  bCheese.rotation.y = Math.PI / 4;
  for (const ang of [0, 0.72, -0.72, Math.PI / 2, -Math.PI / 2]) {
    const droop = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.105, 3), cheeseMat);
    droop.position.set(Math.sin(ang) * 0.228, 0.195, Math.cos(ang) * 0.222 + 0.02);
    droop.rotation.x = Math.PI - 0.18;
    droop.rotation.y = ang;
    burgerExtras.add(droop);
  }
  // Thick domed sesame top bun
  const bTopBun = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.258, rx: 0.228, rz: 0.218 },
        { y: 0.325, rx: 0.23, rz: 0.22 },
        { y: 0.398, rx: 0.195, rz: 0.188 },
        { y: 0.448, rx: 0.118, rz: 0.114 },
        { y: 0.468, rx: 0.052, rz: 0.05 },
      ],
      10
    ),
    bunTopMat
  );
  burgerExtras.add(bBottomBun, bPatty, bTomato, bCheese, bTopBun);
  hitFlashMeshes.push(bTopBun, bBottomBun);

  // Cream sesame seeds on crown of top bun
  const seedCoords: Array<[number, number, number]> = [
    [-0.08, 0.425, 0.13], [0.06, 0.43, 0.11], [-0.01, 0.448, 0.08],
    [0.12, 0.395, 0.14], [-0.13, 0.388, 0.12], [0.05, 0.395, 0.19],
    [-0.06, 0.392, 0.19], [0.0, 0.41, -0.17], [-0.11, 0.39, -0.13], [0.1, 0.385, -0.14],
  ];
  for (const [sx, sy, sz] of seedCoords) {
    const seed = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.01, 0.014), sesameMat);
    seed.position.set(sx, sy, sz);
    seed.rotation.set(0.3, sx * 4, sz * 2);
    burgerExtras.add(seed);
  }
  // Huge floppy bright coral-pink cartoon tongue draping generously down over the bottom bun!
  const bTongueRoot = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.036, 0.13), tongueMat);
  bTongueRoot.position.set(0.015, 0.256, 0.192);
  bTongueRoot.rotation.x = 0.34;
  const bTongueDrop = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.175, 0.036), tongueMat);
  bTongueDrop.position.set(0.02, 0.172, 0.25);
  bTongueDrop.rotation.x = -0.14;
  const bTongueTip = new THREE.Mesh(new THREE.CylinderGeometry(0.061, 0.061, 0.036, 10), tongueMat);
  bTongueTip.rotation.x = Math.PI / 2;
  bTongueTip.position.set(0.02, 0.088, 0.26);
  burgerExtras.add(bTongueRoot, bTongueDrop, bTongueTip);

  // Side-mounted white spherical googly eyes on top bun rim
  for (const side of [-1, 1]) {
    const bEye = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), tWhiteMat);
    bEye.position.set(side * 0.172, 0.378, 0.088);
    const bPupil = new THREE.Mesh(new THREE.SphereGeometry(0.021, 7, 6), tBlackMat);
    bPupil.position.set(side * 0.178, 0.378, 0.136);
    const bShine = new THREE.Mesh(new THREE.SphereGeometry(0.008, 5, 4), pSpecMat);
    bShine.position.set(side * 0.17, 0.394, 0.15);
    burgerExtras.add(bEye, bPupil, bShine);
  }
  // Green olive with red pimento skewered on thin silver toothpick at center crown
  const bToothpick = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 6), bSilverMat);
  bToothpick.position.set(0, 0.515, 0.0);
  const bOlive = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 7), oliveMat);
  bOlive.scale.set(0.95, 1.15, 0.95);
  bOlive.position.set(0, 0.515, 0.0);
  const bPimento = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 5), pimentoMat);
  bPimento.position.set(0, 0.515, 0.036);
  burgerExtras.add(bToothpick, bOlive, bPimento);
  head.add(burgerExtras);

  // Brite Bomber vibrant cropped magenta/pink bob haircut with bangs (image_45efed58.png)
  const briteBob = new THREE.Group();
  const bBobMat = ps1Mat(0xec4899, false);
  const bBangs = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.09, 0.08), bBobMat);
  bBangs.position.set(0, 0.34, 0.095);
  bBangs.rotation.x = -0.2;
  const bSideR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.17, 0.16), bBobMat);
  bSideR.position.set(-0.115, 0.28, 0.02);
  const bSideL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.17, 0.16), bBobMat);
  bSideL.position.set(0.115, 0.28, 0.02);
  const bBack = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.2, rx: 0.125, rz: 0.115, oz: -0.03 },
        { y: 0.33, rx: 0.135, rz: 0.125, oz: -0.02 },
        { y: 0.41, rx: 0.11, rz: 0.105, oz: -0.01 },
      ],
      8
    ),
    bBobMat
  );
  briteBob.add(bBangs, bSideR, bSideL, bBack);
  head.add(briteBob);

  // Drift spiky blond anime hair (behind/above Kitsune mask - image_45efed58.png)
  const driftHairGroup = new THREE.Group();
  const dHairMat = ps1Mat(0xfacc15, false);
  const dHairSpike1 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 4), dHairMat);
  dHairSpike1.position.set(0, 0.45, -0.01);
  dHairSpike1.rotation.set(-0.35, 0, 0);
  const dHairSpikeR = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.15, 4), dHairMat);
  dHairSpikeR.position.set(-0.07, 0.42, -0.02);
  dHairSpikeR.rotation.set(-0.3, 0, -0.4);
  const dHairSpikeL = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.15, 4), dHairMat);
  dHairSpikeL.position.set(0.07, 0.42, -0.02);
  dHairSpikeL.rotation.set(-0.3, 0, 0.4);
  driftHairGroup.add(dHairSpike1, dHairSpikeR, dHairSpikeL);
  head.add(driftHairGroup);

  // Assault Trooper Olive Military Helmet with bright orange center racing stripe (image_45efed58.png)
  const assaultHelmet = new THREE.Group();
  const aHelmMat = ps1Mat(0x3a442a, false);
  const aStripeMat = ps1Mat(0xea580c, false);
  const aDome = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.26, rx: 0.138, rz: 0.144, oz: -0.005 },
        { y: 0.37, rx: 0.132, rz: 0.138, oz: -0.008 },
        { y: 0.44, rx: 0.09, rz: 0.095, oz: -0.01 },
      ],
      8
    ),
    aHelmMat
  );
  const aBrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.1), aHelmMat);
  aBrim.position.set(0, 0.29, 0.115);
  const aStripe = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.18, 0.28), aStripeMat);
  aStripe.position.set(0, 0.36, -0.005);
  const aEarGuardR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.09), aHelmMat);
  aEarGuardR.position.set(-0.132, 0.23, 0);
  const aEarGuardL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.09), aHelmMat);
  aEarGuardL.position.set(0.132, 0.23, 0);
  assaultHelmet.add(aDome, aBrim, aStripe, aEarGuardR, aEarGuardL);
  head.add(assaultHelmet);

  // Peely banana stem with curling peel flaps at head crown (image_45efed58.png)
  const peelyStem = new THREE.Group();
  const pStemMat = ps1Mat(0x713f12, false);
  const pPeelMat = ps1Mat(0xfacc15, false);
  const stemTip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.09, 6), pStemMat);
  stemTip.position.set(0, 0.47, 0);
  for (let pi = 0; pi < 3; pi++) {
    const pAngle = (pi / 3) * Math.PI * 2;
    const flap = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.12, 4), pPeelMat);
    flap.position.set(Math.cos(pAngle) * 0.048, 0.42, Math.sin(pAngle) * 0.048);
    flap.rotation.z = -Math.cos(pAngle) * 0.85;
    flap.rotation.x = Math.sin(pAngle) * 0.85;
    peelyStem.add(flap);
  }
  peelyStem.add(stemTip);
  head.add(peelyStem);

  // Marshmello iconic cylindrical DJ bucket helmet + black X-eyes + curved smile + DJ headphone muffs
  const melloHeadGear = new THREE.Group();
  const mBucketMat = ps1Mat(0xf8fafc, false);
  const mBlackMat = ps1Mat(0x0f172a, false);
  const mCyanGlow = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const mBucket = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.164, 0.34, 14), mBucketMat);
  mBucket.position.set(0, 0.265, 0.0);
  hitFlashMeshes.push(mBucket);
  const mTopRim = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.016, 6, 14), mCyanGlow);
  mTopRim.rotation.x = Math.PI / 2;
  mTopRim.position.set(0, 0.43, 0);
  // Crisp X-eyes on front face of bucket
  for (const s of [-1, 1]) {
    for (const rot of [0.78, -0.78]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.02, 0.024), mBlackMat);
      bar.position.set(s * 0.064, 0.305, 0.162);
      bar.rotation.z = rot;
      melloHeadGear.add(bar);
    }
    const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.055, 10), mBlackMat);
    earCup.rotation.z = Math.PI / 2;
    earCup.position.set(s * 0.175, 0.25, 0);
    const earRing = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.01, 5, 10), mCyanGlow);
    earRing.rotation.y = Math.PI / 2;
    earRing.position.set(s * 0.204, 0.25, 0);
    melloHeadGear.add(earCup, earRing);
  }
  // Curved smiley mouth built from angled segments
  const mSmileMid = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.024), mBlackMat);
  mSmileMid.position.set(0, 0.185, 0.165);
  const mSmileL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.024), mBlackMat);
  mSmileL.position.set(0.072, 0.2, 0.15);
  mSmileL.rotation.z = 0.48;
  mSmileL.rotation.y = 0.38;
  const mSmileR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.024), mBlackMat);
  mSmileR.position.set(-0.072, 0.2, 0.15);
  mSmileR.rotation.z = -0.48;
  mSmileR.rotation.y = -0.38;
  melloHeadGear.add(mBucket, mTopRim, mSmileMid, mSmileL, mSmileR);
  head.add(melloHeadGear);

  // Master Chief Mjolnir Mark VI enclosed Spartan helmet + reflective gold visor
  const chiefHelmetGear = new THREE.Group();
  const cOliveMat = ps1Mat(0x4d5e3c, false);
  const cDarkTrimMat = ps1Mat(0x1f2428, false);
  const cVisorMat = new THREE.MeshPhongMaterial({ color: 0xf59e0b, shininess: 110, specular: 0xfef08a });
  const cDome = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.09, rx: 0.115, rz: 0.138, oz: 0.008 },
        { y: 0.19, rx: 0.145, rz: 0.162, oz: 0.004 },
        { y: 0.32, rx: 0.142, rz: 0.158, oz: -0.006 },
        { y: 0.42, rx: 0.105, rz: 0.125, oz: -0.014 },
      ],
      8
    ),
    cOliveMat
  );
  hitFlashMeshes.push(cDome);
  const cSunBrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.048, 0.12), cOliveMat);
  cSunBrim.position.set(0, 0.355, 0.115);
  cSunBrim.rotation.x = 0.22;
  const cVisor = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.115, 0.065), cVisorMat);
  cVisor.position.set(0, 0.275, 0.138);
  const cChinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.1), cDarkTrimMat);
  cChinGuard.position.set(0, 0.135, 0.11);
  const cCheekR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.1, 0.11), cOliveMat);
  cCheekR.position.set(-0.135, 0.19, 0.05);
  const cCheekL = cCheekR.clone();
  cCheekL.position.x = 0.135;
  chiefHelmetGear.add(cDome, cSunBrim, cVisor, cChinGuard, cCheekR, cCheekL);
  head.add(chiefHelmetGear);

  // Kratos sculpted full thick dark beard + chin tuft + furrowed brow ridge
  const kratosHeadGear = new THREE.Group();
  const kBeardMat = ps1Mat(0x1c1917, false);
  const kBeardMain = new THREE.Mesh(
    createLoftedPart(
      [
        { y: -0.01, rx: 0.055, rz: 0.065, oz: 0.032 },
        { y: 0.065, rx: 0.092, rz: 0.105, oz: 0.025 },
        { y: 0.14, rx: 0.112, rz: 0.118, oz: 0.014 },
      ],
      7
    ),
    kBeardMat
  );
  const kBrow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.028, 0.045), ps1Mat(0xc4bfb8, false));
  kBrow.position.set(0, 0.305, 0.115);
  kratosHeadGear.add(kBeardMain, kBrow);
  head.add(kratosHeadGear);

  // Buff Peter Griffin: seamless thick muscular neck-to-head column + sculpted cleft chin + round nose + wire glasses + neat chestnut hair cap
  const peterHeadGear = new THREE.Group();
  const pSkinMat = ps1Mat(0xf5c1a3, false);
  const pHairMat = ps1Mat(0x7c3a1a, false);
  const pBlackFrame = ps1Mat(0x111827, false);
  const pThickNeck = new THREE.Mesh(
    createLoftedPart(
      [
        { y: -0.055, rx: 0.135, rz: 0.128, oz: -0.004 },
        { y: 0.08, rx: 0.132, rz: 0.126, oz: -0.002 },
        { y: 0.18, rx: 0.126, rz: 0.124, oz: 0 },
      ],
      10
    ),
    pSkinMat
  );
  const pChinL = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 7), pSkinMat);
  pChinL.position.set(-0.028, 0.102, 0.138);
  const pChinR = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 7), pSkinMat);
  pChinR.position.set(0.028, 0.102, 0.138);
  const pChinCrease = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.042, 0.018), ps1Mat(0x9a5b3c, false));
  pChinCrease.position.set(0, 0.102, 0.166);
  const pNose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), pSkinMat);
  pNose.position.set(0, 0.228, 0.168);
  const pHairCap = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.295, rx: 0.128, rz: 0.136, oz: -0.012 },
        { y: 0.385, rx: 0.122, rz: 0.128, oz: -0.01 },
        { y: 0.435, rx: 0.078, rz: 0.086, oz: -0.008 },
      ],
      10
    ),
    pHairMat
  );
  const pSpecL = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 5, 10), pBlackFrame);
  pSpecL.position.set(-0.044, 0.268, 0.156);
  const pSpecR = pSpecL.clone();
  pSpecR.position.x = 0.044;
  const pSpecBridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.009, 0.01), pBlackFrame);
  pSpecBridge.position.set(0, 0.272, 0.158);
  peterHeadGear.add(pThickNeck, pChinL, pChinR, pChinCrease, pNose, pHairCap, pSpecL, pSpecR, pSpecBridge);
  head.add(peterHeadGear);

  // Glenn Quagmire: giant bulbous cheeks + wide protruding rounded jaw/chin + long hooked nose + jet black hair
  const quagmireHeadGear = new THREE.Group();
  const qSkinMat = ps1Mat(0xf6c7a8, false);
  const qHairMat = ps1Mat(0x111827, false);
  const qJaw = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.105, 0.205), qSkinMat);
  qJaw.position.set(0, 0.12, 0.045);
  const qCheekR = new THREE.Mesh(new THREE.SphereGeometry(0.095, 9, 8), qSkinMat);
  qCheekR.scale.set(1.05, 0.92, 1.05);
  qCheekR.position.set(-0.085, 0.148, 0.055);
  const qCheekL = qCheekR.clone();
  qCheekL.position.x = 0.085;
  const qNoseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.085, 0.068), qSkinMat);
  qNoseBridge.position.set(0, 0.225, 0.16);
  qNoseBridge.rotation.x = 0.28;
  const qNoseTip = new THREE.Mesh(new THREE.SphereGeometry(0.028, 7, 6), qSkinMat);
  qNoseTip.position.set(0, 0.195, 0.192);
  const qHairCap = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.29, rx: 0.132, rz: 0.14, oz: -0.008 },
        { y: 0.375, rx: 0.132, rz: 0.146, oz: 0.006 },
        { y: 0.425, rx: 0.088, rz: 0.1, oz: 0.01 },
      ],
      8
    ),
    qHairMat
  );
  quagmireHeadGear.add(qJaw, qCheekR, qCheekL, qNoseBridge, qNoseTip, qHairCap);
  head.add(quagmireHeadGear);

  // Lara Croft warm chestnut-brown hair with rounded dome, delicate cheek-framing wisps & ponytail
  const tombHairGear = new THREE.Group();
  const lHairMat = ps1Mat(0x4e3322, false);
  const lHairCrown = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.295, rx: 0.135, rz: 0.144, oz: -0.01 },
        { y: 0.375, rx: 0.128, rz: 0.136, oz: -0.008 },
        { y: 0.428, rx: 0.088, rz: 0.096, oz: -0.008 },
      ],
      8
    ),
    lHairMat
  );
  tombHairGear.add(lHairCrown);
  for (const s of [-1, 1]) {
    const wisp = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.16, 4), lHairMat);
    wisp.position.set(s * 0.112, 0.23, 0.086);
    wisp.rotation.set(0.16, 0, s * 0.22);
    tombHairGear.add(wisp);
  }
  for (let bi = 0; bi < 4; bi++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(0.044 - bi * 0.005, 7, 6), lHairMat);
    seg.position.set(0, 0.28 - bi * 0.068, -0.155 - bi * 0.014);
    tombHairGear.add(seg);
  }
  head.add(tombHairGear);

  // Leon S. Kennedy silky ash-blonde middle-parted curtain hair sweeping cleanly around eyes
  const leonHairGear = new THREE.Group();
  const leonHairMat = ps1Mat(0xc9b078, false);
  const lDome = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.295, rx: 0.138, rz: 0.145, oz: -0.012 },
        { y: 0.385, rx: 0.128, rz: 0.136, oz: -0.008 },
        { y: 0.435, rx: 0.084, rz: 0.094, oz: -0.006 },
      ],
      8
    ),
    leonHairMat
  );
  const lBangR = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.155, 4), leonHairMat);
  lBangR.position.set(-0.086, 0.335, 0.112);
  lBangR.rotation.set(0.28, 0, -0.44);
  const lBangL = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.155, 4), leonHairMat);
  lBangL.position.set(0.086, 0.335, 0.112);
  lBangL.rotation.set(0.28, 0, 0.44);
  leonHairGear.add(lDome, lBangR, lBangL);
  head.add(leonHairGear);

  // Claire Redfield auburn rounded crown, high ponytail & framing side wisps
  const claireHairGear = new THREE.Group();
  const clHairMat = ps1Mat(0x6f321e, false);
  const clCrown = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.295, rx: 0.135, rz: 0.143, oz: -0.01 },
        { y: 0.375, rx: 0.128, rz: 0.136, oz: -0.008 },
        { y: 0.428, rx: 0.088, rz: 0.096, oz: -0.008 },
      ],
      8
    ),
    clHairMat
  );
  const clTail = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.27, 6), clHairMat);
  clTail.position.set(0, 0.245, -0.168);
  clTail.rotation.x = 2.72;
  for (const s of [-1, 1]) {
    const cWisp = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.14, 4), clHairMat);
    cWisp.position.set(s * 0.112, 0.245, 0.086);
    cWisp.rotation.set(0.14, 0, s * 0.22);
    claireHairGear.add(cWisp);
  }
  claireHairGear.add(clCrown, clTail);
  head.add(claireHairGear);

  // Jill Valentine (RE3 Remake look): sleek chin-length swept dark-brown bob hair with BOTH eyes clear
  const jillHeadGear = new THREE.Group();
  const jHairMat = ps1Mat(0x3d281c, false);
  const jCrown = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.298, rx: 0.138, rz: 0.144, oz: -0.012 },
        { y: 0.388, rx: 0.128, rz: 0.134, oz: -0.008 },
        { y: 0.428, rx: 0.088, rz: 0.094, oz: -0.006 },
      ],
      8
    ),
    jHairMat
  );
  const jBob = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.14, rx: 0.132, rz: 0.118, oz: -0.032 },
        { y: 0.285, rx: 0.14, rz: 0.134, oz: -0.018 },
      ],
      8
    ),
    jHairMat
  );
  const jBangSweep = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.135, 4), jHairMat);
  jBangSweep.position.set(0.094, 0.35, 0.106);
  jBangSweep.rotation.set(0.28, 0, 0.56);
  const jSideR = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.15, 4), jHairMat);
  jSideR.position.set(-0.114, 0.23, 0.072);
  jSideR.rotation.set(0.08, 0, -0.18);
  jillHeadGear.add(jCrown, jBob, jBangSweep, jSideR);
  head.add(jillHeadGear);

  // Skull Trooper glowing cyan eyes tucked cleanly onto white balaclava eye sockets (image_3061d783.png)
  const skullHeadGear = new THREE.Group();
  const skCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const skCyanCoreMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  for (const s of [-1, 1]) {
    const eyeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.023, 6, 5), skCyanMat);
    eyeGlow.scale.set(1.18, 0.86, 0.48);
    eyeGlow.position.set(s * 0.047, 0.258, 0.138);
    const eyeCore = new THREE.Mesh(new THREE.SphereGeometry(0.012, 5, 4), skCyanCoreMat);
    eyeCore.position.set(s * 0.047, 0.258, 0.145);
    skullHeadGear.add(eyeGlow, eyeCore);
  }
  head.add(skullHeadGear);

  // Chun-Li double dark-brown hair buns with metallic gold wraps & trailing gold silk ribbons (image_05fafb9e.png)
  const chunLiHeadGear = new THREE.Group();
  const chunLiHairMat = ps1Mat(0x3a2216, false);
  const clCrownHair = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.28, rx: 0.132, rz: 0.14, oz: -0.01 },
        { y: 0.39, rx: 0.118, rz: 0.125, oz: -0.008 },
      ],
      8
    ),
    chunLiHairMat
  );
  chunLiHeadGear.add(clCrownHair);
  for (const s of [-1, 1]) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.072, 9, 8), chunLiHairMat);
    bun.position.set(s * 0.128, 0.365, -0.02);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.013, 5, 10), clGoldMat);
    band.position.set(s * 0.112, 0.365, -0.02);
    band.rotation.y = Math.PI / 2;
    const ribbonTop = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.2, 0.008), clGoldMat);
    ribbonTop.position.set(s * 0.155, 0.275, -0.085);
    ribbonTop.rotation.set(0.55, 0, -s * 0.42);
    const ribbonBot = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.17, 0.008), ps1Mat(0xf8fafc, false));
    ribbonBot.position.set(s * 0.18, 0.24, -0.115);
    ribbonBot.rotation.set(0.68, 0, -s * 0.56);
    chunLiHeadGear.add(bun, band, ribbonTop, ribbonBot);
  }
  head.add(chunLiHeadGear);

  // Blue Team Leader royal-blue ribbed knit beanie with cuff, dark side-swept bangs & low ponytail (image_41c9edf6.png)
  const btlHeadGear = new THREE.Group();
  const btlBlueMat = ps1Mat(0x2563eb, false);
  const btlCuffMat = ps1Mat(0x1d4ed8, false);
  const btlHairMat = ps1Mat(0x1e1b18, false);
  const btlDome = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.305, rx: 0.146, rz: 0.152, oz: -0.012 },
        { y: 0.395, rx: 0.136, rz: 0.142, oz: -0.016 },
        { y: 0.468, rx: 0.098, rz: 0.104, oz: -0.022 },
        { y: 0.505, rx: 0.048, rz: 0.052, oz: -0.026 },
      ],
      10
    ),
    btlBlueMat
  );
  const btlCuff = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.285, rx: 0.158, rz: 0.162, oz: -0.01 },
        { y: 0.355, rx: 0.156, rz: 0.16, oz: -0.012 },
      ],
      10
    ),
    btlCuffMat
  );
  // Delicate side-swept temple hair wisps framing eyes (never blocking eye sockets!)
  const btlBang = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.125, 4), btlHairMat);
  btlBang.position.set(0.104, 0.295, 0.102);
  btlBang.rotation.set(0.18, 0, 0.44);
  const btlBangL = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.1, 4), btlHairMat);
  btlBangL.position.set(-0.106, 0.3, 0.098);
  btlBangL.rotation.set(0.15, 0, -0.4);
  const btlTail = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.15, 6), btlHairMat);
  btlTail.position.set(0, 0.14, -0.145);
  btlTail.rotation.x = 2.6;
  btlHeadGear.add(btlDome, btlCuff, btlBang, btlBangL, btlTail);
  head.add(btlHeadGear);

  // Renegade Raider leather pilot helmet with amber goggles resting on brow
  const renegadeHeadGear = new THREE.Group();
  const rrHelmMat = ps1Mat(0x523b28, false);
  const rrGoggleMat = new THREE.MeshPhongMaterial({ color: 0xf59e0b, shininess: 95, specular: 0xfff3b0 });
  const rrDome = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.27, rx: 0.142, rz: 0.148, oz: -0.008 },
        { y: 0.37, rx: 0.134, rz: 0.14, oz: -0.01 },
        { y: 0.435, rx: 0.085, rz: 0.09, oz: -0.012 },
      ],
      9
    ),
    rrHelmMat
  );
  for (const s of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.032, 9), rrGoggleMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(s * 0.056, 0.345, 0.138);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.009, 5, 9), ps1Mat(0x1f1914, false));
    rim.position.set(s * 0.056, 0.345, 0.146);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.12, 0.082), rrHelmMat);
    flap.position.set(s * 0.138, 0.21, -0.01);
    renegadeHeadGear.add(lens, rim, flap);
  }
  renegadeHeadGear.add(rrDome);
  head.add(renegadeHeadGear);

  // Midas sleek swept espresso side-part hair raised slightly so both scarred & gold eyes shine clearly
  const midasHeadGear = new THREE.Group();
  const mHairMat = ps1Mat(0x241e1a, false);
  const mSlick = new THREE.Mesh(
    createLoftedPart(
      [
        { y: 0.318, rx: 0.132, rz: 0.14, oz: -0.006 },
        { y: 0.398, rx: 0.132, rz: 0.145, oz: 0.012 },
        { y: 0.448, rx: 0.095, rz: 0.112, oz: 0.022 },
      ],
      8
    ),
    mHairMat
  );
  const mSideSwept = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.052, 0.08), mHairMat);
  mSideSwept.position.set(0.045, 0.418, 0.088);
  mSideSwept.rotation.set(0.24, 0.16, -0.18);
  midasHeadGear.add(mSlick, mSideSwept);
  head.add(midasHeadGear);

  // Meowscles expressive calico cat ears with pink inner triangles, glowing emerald cat eyes, muzzle, pink nose & whiskers
  const meowsclesHeadGear = new THREE.Group();
  const catPinkMat = ps1Mat(0xf472b6, false);
  const catEyeGreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const catEyePupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0f0c });
  const catEyeShineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const catEarR = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.175, 4), ps1Mat(0x2a2622, false));
  catEarR.position.set(-0.1, 0.435, 0.0);
  catEarR.rotation.z = 0.28;
  const catEarInnerR = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.105, 3), catPinkMat);
  catEarInnerR.position.set(-0.096, 0.422, 0.044);
  catEarInnerR.rotation.z = 0.28;
  const catEarL = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.175, 4), ps1Mat(0xd97724, false));
  catEarL.position.set(0.1, 0.435, 0.0);
  catEarL.rotation.z = -0.28;
  const catEarInnerL = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.105, 3), catPinkMat);
  catEarInnerL.position.set(0.096, 0.422, 0.044);
  catEarInnerL.rotation.z = -0.28;
  for (const s of [-1, 1]) {
    const catEye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 7, 6), catEyeGreenMat);
    catEye.scale.set(1.18, 0.96, 0.45);
    catEye.position.set(s * 0.048, 0.262, 0.136);
    const catPupil = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 0.014), catEyePupilMat);
    catPupil.position.set(s * 0.048, 0.262, 0.145);
    const catShine = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.009, 0.015), catEyeShineMat);
    catShine.position.set(s * 0.042, 0.27, 0.147);
    meowsclesHeadGear.add(catEye, catPupil, catShine);
  }
  const catMuzzle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), ps1Mat(0xf4efe6, false));
  catMuzzle.scale.set(1.24, 0.72, 0.76);
  catMuzzle.position.set(0, 0.168, 0.13);
  const catNose = new THREE.Mesh(new THREE.OctahedronGeometry(0.021, 0), catPinkMat);
  catNose.scale.set(1.2, 0.9, 0.7);
  catNose.position.set(0, 0.195, 0.178);
  meowsclesHeadGear.add(catEarR, catEarInnerR, catEarL, catEarInnerL, catMuzzle, catNose);
  for (const s of [-1, 1]) {
    const whisker = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.008, 0.008), ps1Mat(0x1f1b18, false));
    whisker.position.set(s * 0.092, 0.178, 0.155);
    whisker.rotation.z = -s * 0.1;
    const whisker2 = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.007, 0.008), ps1Mat(0x1f1b18, false));
    whisker2.position.set(s * 0.086, 0.158, 0.152);
    whisker2.rotation.z = s * 0.07;
    meowsclesHeadGear.add(whisker, whisker2);
  }
  head.add(meowsclesHeadGear);

  // Sculpted tapered 6-sided limb geometries with clean deltoid socket overlap
  const upperArmGeo = createLoftedPart(
    [
      { y: -0.24, rx: 0.05, rz: 0.05 },
      { y: -0.12, rx: 0.058, rz: 0.058 },
      { y: -0.03, rx: 0.07, rz: 0.068 },
      { y: 0.04, rx: 0.058, rz: 0.058 },
    ],
    6
  );
  const forearmGeo = createLoftedPart(
    [
      { y: -0.25, rx: 0.038, rz: 0.042 },
      { y: -0.13, rx: 0.052, rz: 0.052 },
      { y: -0.05, rx: 0.054, rz: 0.054 },
      { y: 0.015, rx: 0.046, rz: 0.046 },
    ],
    6
  );
  const handGeo = createLoftedPart(
    [
      { y: -0.095, rx: 0.026, rz: 0.032 },
      { y: -0.045, rx: 0.042, rz: 0.048 },
      { y: 0.0, rx: 0.04, rz: 0.044 },
    ],
    6
  );

  // Anatomically correct RIGHT Arm (x = -0.225 overlaps shoulder smoothly)
  const armR = new THREE.Group();
  armR.position.set(-0.225, 0.41, 0);
  torso.add(armR);

  const shoulderR = new THREE.Mesh(upperArmGeo, upperArmMat);
  armR.add(shoulderR);
  hitFlashMeshes.push(shoulderR);

  // Yellow Recruit bicep armband
  const brawlerArmBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.063, 0.063, 0.04, 6),
    ps1Mat(0xeab308, false)
  );
  brawlerArmBand.position.y = -0.11;
  armR.add(brawlerArmBand);

  // Recruit Jonesy red bicep bandana tied on right upper arm with trailing tails
  const jonesyBandanaR = new THREE.Group();
  const jRedMat = ps1Mat(0xba2525, false);
  const jBandRing = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.073, 0.038, 7), jRedMat);
  jBandRing.position.y = -0.17;
  const jTail1 = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.12, 3), jRedMat);
  jTail1.position.set(-0.09, -0.21, -0.02);
  jTail1.rotation.z = -0.95;
  const jTail2 = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.105, 3), jRedMat);
  jTail2.position.set(-0.085, -0.23, -0.045);
  jTail2.rotation.z = -1.25;
  jonesyBandanaR.add(jBandRing, jTail1, jTail2);
  armR.add(jonesyBandanaR);

  // Buff Peter rolled-up white short-sleeve cuff ring on right bicep
  const peterSleeveR = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.092, 0.045, 8),
    ps1Mat(0xf8fafc, false)
  );
  peterSleeveR.position.y = -0.105;
  armR.add(peterSleeveR);

  const forearmR = new THREE.Group();
  forearmR.position.y = -0.23;
  armR.add(forearmR);

  const forearmMeshR = new THREE.Mesh(forearmGeo, forearmMat);
  forearmR.add(forearmMeshR);
  const gloveR = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(handGeo, bootMat);
  gloveR.position.y = -0.24;
  forearmR.add(gloveR);

  // 3D Tactical Wrist Communicator on Right Forearm
  const wristCommR = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.055, 0.078), ps1Mat(0x1f2329, false));
  wristCommR.position.set(0, -0.175, 0);
  forearmR.add(wristCommR);

  // Skull Trooper glowing cyan wrist comm screen overlay
  const skullWristScreen = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.032, 0.016), skCyanMat);
  skullWristScreen.position.set(0, -0.175, 0.038);
  forearmR.add(skullWristScreen);

  // The Brat matte black wristwatch band
  const bratWatchR = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.038, 8), ps1Mat(0x17191d, false));
  bratWatchR.position.set(0, -0.185, 0);
  forearmR.add(bratWatchR);

  // Chun-Li black leather spiked wristband (Right)
  const chunLiWristR = new THREE.Group();
  const cwBandR = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.054, 0.068, 8), ps1Mat(0x18181b, false));
  cwBandR.position.set(0, -0.195, 0);
  chunLiWristR.add(cwBandR);
  for (let si = 0; si < 5; si++) {
    const a = (si / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.034, 4), ps1Mat(0xe2e8f0, false));
    spike.position.set(Math.sin(a) * 0.062, -0.195, Math.cos(a) * 0.062);
    spike.rotation.z = -Math.sin(a) * (Math.PI / 2);
    spike.rotation.x = Math.cos(a) * (Math.PI / 2);
    chunLiWristR.add(spike);
  }
  forearmR.add(chunLiWristR);

  // Omega glowing orange forearm energy rail
  const omegaRailR = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.03), omegaGlow);
  omegaRailR.position.set(-0.048, -0.12, 0);
  forearmR.add(omegaRailR);

  const handSocket = new THREE.Group();
  handSocket.position.set(0, -0.28, 0.04);
  handSocket.rotation.x = Math.PI / 2;
  forearmR.add(handSocket);

  const heldWeaponGroup = new THREE.Group();
  handSocket.add(heldWeaponGroup);

  // Anatomically correct LEFT Arm (x = +0.225 overlaps shoulder smoothly)
  const armL = new THREE.Group();
  armL.position.set(0.225, 0.41, 0);
  torso.add(armL);

  const shoulderL = new THREE.Mesh(upperArmGeo, upperArmMat);
  armL.add(shoulderL);
  hitFlashMeshes.push(shoulderL);

  const peterSleeveL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.092, 0.045, 8),
    ps1Mat(0xf8fafc, false)
  );
  peterSleeveL.position.y = -0.105;
  armL.add(peterSleeveL);

  // Blue Team Leader royal-blue upper arm band on left bicep (image_41c9edf6.png)
  const btlArmBandL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.064, 0.042, 7),
    ps1Mat(0x2563eb, false)
  );
  btlArmBandL.position.y = -0.105;
  armL.add(btlArmBandL);

  // Jill Valentine (RE3 Remake) dark tactical left bicep armband
  const jillArmBandL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.062, 0.056, 7),
    ps1Mat(0x1f242c, false)
  );
  jillArmBandL.position.y = -0.165;
  armL.add(jillArmBandL);

  const forearmL = new THREE.Group();
  forearmL.position.y = -0.23;
  armL.add(forearmL);

  const forearmMeshL = new THREE.Mesh(forearmGeo, forearmMat);
  forearmL.add(forearmMeshL);
  const gloveL = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(handGeo, bootMat);
  gloveL.position.y = -0.24;
  forearmL.add(gloveL);

  const omegaRailL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.03), omegaGlow);
  omegaRailL.position.set(0.048, -0.12, 0);
  forearmL.add(omegaRailL);

  // Chun-Li black leather spiked wristband (Left)
  const chunLiWristL = chunLiWristR.clone();
  forearmL.add(chunLiWristL);

  // Sculpted tapered 6-sided leg geometries
  const thighGeo = createLoftedPart(
    [
      { y: -0.4, rx: 0.064, rz: 0.068 },
      { y: -0.24, rx: 0.078, rz: 0.082 },
      { y: -0.1, rx: 0.09, rz: 0.094 },
      { y: 0.03, rx: 0.084, rz: 0.088 },
    ],
    6
  );
  const calfGeo = createLoftedPart(
    [
      { y: -0.34, rx: 0.044, rz: 0.048 },
      { y: -0.21, rx: 0.062, rz: 0.066 },
      { y: -0.1, rx: 0.072, rz: 0.076 },
      { y: 0.015, rx: 0.062, rz: 0.064 },
    ],
    6
  );
  const bootGeo = createBootFootGeometry();
  const flipperGeo = createLoftedPart(
    [
      { y: -0.095, rx: 0.092, rz: 0.145, oz: 0.052 },
      { y: -0.065, rx: 0.088, rz: 0.14, oz: 0.048 },
      { y: -0.02, rx: 0.054, rz: 0.08, oz: 0.015 },
      { y: 0.02, rx: 0.048, rz: 0.055, oz: 0.002 },
    ],
    6,
    true
  );

  // Fishstick flared teal-blue sailor culottes (shorts)
  const fishCulotteGeo = createLoftedPart(
    [
      { y: -0.37, rx: 0.114, rz: 0.118 },
      { y: -0.21, rx: 0.114, rz: 0.11 },
      { y: -0.02, rx: 0.104, rz: 0.104 },
    ],
    6
  );
  const fishCulotteMat = ps1Mat(0x3a8f9b, false);
  const flipperMat = ps1Mat(0xeab308, false);
  const beefGloveMat = ps1Mat(0xdf762d, false);
  const tomatoGloveMat = ps1Mat(0x6d28d9, false);
  const peelyBruiseMat = ps1Mat(0x5c3518, false);

  // Right Leg (x < 0 -> thigh holster side)
  const legR = new THREE.Group();
  legR.position.set(-0.096, -0.055, 0);
  hips.add(legR);

  const thighR = new THREE.Mesh(thighGeo, thighRMat);
  legR.add(thighR);
  hitFlashMeshes.push(thighR);

  const fishCulotteR = new THREE.Mesh(fishCulotteGeo, fishCulotteMat);
  fishCulotteR.visible = false;
  legR.add(fishCulotteR);

  // 3D Drop-Leg Pistol Holster on Right Thigh
  const thighHolster = new THREE.Group();
  const holsterBox = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.13, 0.085), ps1Mat(0x1f1c19, false));
  holsterBox.position.set(-0.092, -0.2, 0);
  const holsterStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.024, 6), ps1Mat(0x1f1c19, false));
  holsterStrap.position.set(0, -0.16, 0);
  thighHolster.add(holsterBox, holsterStrap);
  legR.add(thighHolster);

  const shinR = new THREE.Group();
  shinR.position.y = -0.4;
  legR.add(shinR);

  const calfR = new THREE.Mesh(calfGeo, calfRMat);
  shinR.add(calfR);
  const kneePadR = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.078, 0.04), ps1Mat(0x272a30, false));
  kneePadR.position.set(0, -0.02, 0.065);
  shinR.add(kneePadR);
  const peelyBruiseR = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.062, 0.024), peelyBruiseMat);
  peelyBruiseR.position.set(0, -0.015, 0.064);
  shinR.add(peelyBruiseR);

  const shinGuardMat = ps1Mat(0x3f4a32, false);
  const shinGuardPartGeo = createLoftedPart(
    [
      { y: -0.24, rx: 0.068, rz: 0.074 },
      { y: -0.1, rx: 0.078, rz: 0.084 },
      { y: -0.02, rx: 0.07, rz: 0.075 },
    ],
    6
  );
  const shinGuardR = new THREE.Mesh(shinGuardPartGeo, shinGuardMat);
  shinGuardR.visible = false;
  shinR.add(shinGuardR);

  // Skull Trooper white tibia bone plate on right shin guard
  const skullShinTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.175, 0.022), ps1Mat(0xeef2f6, false));
  skullShinTrimR.position.set(0, -0.125, 0.078);
  shinR.add(skullShinTrimR);

  const bootR = new THREE.Mesh(bootGeo, bootMat);
  bootR.position.set(0, -0.345, 0);
  shinR.add(bootR);

  // Left Leg (x > 0 -> shin guard / cyber shin side)
  const legL = new THREE.Group();
  legL.position.set(0.096, -0.055, 0);
  hips.add(legL);

  const thighL = new THREE.Mesh(thighGeo, thighLMat);
  legL.add(thighL);
  hitFlashMeshes.push(thighL);

  const thighHolsterL = new THREE.Group();
  const holsterBoxL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.13, 0.085), ps1Mat(0x1f1c19, false));
  holsterBoxL.position.set(0.092, -0.2, 0);
  const holsterStrapL = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.024, 6), ps1Mat(0x1f1c19, false));
  holsterStrapL.position.set(0, -0.16, 0);
  thighHolsterL.add(holsterBoxL, holsterStrapL);
  legL.add(thighHolsterL);

  const fishCulotteL = new THREE.Mesh(fishCulotteGeo, fishCulotteMat);
  fishCulotteL.visible = false;
  legL.add(fishCulotteL);

  const shinL = new THREE.Group();
  shinL.position.y = -0.4;
  legL.add(shinL);

  const calfL = new THREE.Mesh(calfGeo, calfLMat);
  shinL.add(calfL);
  const kneePadL = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.078, 0.04), ps1Mat(0x272a30, false));
  kneePadL.position.set(0, -0.02, 0.065);
  shinL.add(kneePadL);
  const peelyBruiseL = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.062, 0.024), peelyBruiseMat);
  peelyBruiseL.position.set(0, -0.015, 0.064);
  shinL.add(peelyBruiseL);

  // 3D Armored / Cyber Shin Guard on Left Shin
  const shinGuardL = new THREE.Mesh(shinGuardPartGeo, shinGuardMat);
  shinL.add(shinGuardL);

  // Skull Trooper white tibia bone plate on left shin guard
  const skullShinTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.175, 0.022), ps1Mat(0xeef2f6, false));
  skullShinTrimL.position.set(0, -0.125, 0.078);
  shinL.add(skullShinTrimL);

  const bootL = new THREE.Mesh(bootGeo, bootMat);
  bootL.position.set(0, -0.345, 0);
  shinL.add(bootL);

  // Peely dark-brown flat banana shoe sole trims
  const peelySoleR = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.028, 0.228), peelyBruiseMat);
  peelySoleR.position.set(0, -0.095, 0.032);
  bootR.add(peelySoleR);
  const peelySoleL = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.028, 0.228), peelyBruiseMat);
  peelySoleL.position.set(0, -0.095, 0.032);
  bootL.add(peelySoleL);

  // Glider attached above head
  const glider = new THREE.Group();
  glider.position.set(0, 2.35, 0);
  glider.visible = false;
  glider.add(createGliderModel('default'));
  root.add(glider);

  let currentGliderStyle: GliderStyleId = 'default';
  const updateGlider = (styleId: GliderStyleId) => {
    if (currentGliderStyle === styleId && glider.children.length > 0) return;
    currentGliderStyle = styleId;
    while (glider.children.length > 0) {
      glider.remove(glider.children[0]);
    }
    glider.add(createGliderModel(styleId));
  };

  const updateSkin = (nextSkinId: SkinId) => {
    const s = SKINS.find((sk) => sk.id === nextSkinId) ?? SKINS[0];
    const t = getSkinTextures(s.id);

    torsoMat.map = t.torso;
    torsoMat.needsUpdate = true;

    pelvisMat.map = t.pelvis;
    pelvisMat.needsUpdate = true;

    headMat.map = t.head;
    headMat.needsUpdate = true;

    upperArmMat.map = t.upperArm;
    upperArmMat.needsUpdate = true;
    forearmMat.map = t.forearm;
    forearmMat.needsUpdate = true;

    thighRMat.map = t.thighR;
    thighRMat.needsUpdate = true;
    thighLMat.map = t.thighL;
    thighLMat.needsUpdate = true;
    calfRMat.map = t.calfR;
    calfRMat.needsUpdate = true;
    calfLMat.map = t.calfL;
    calfLMat.needsUpdate = true;

    skinMat.color.set(s.skinColor);
    hairMat.color.set(s.hairColor);
    bootMat.color.set(s.bootColor);
    accentMat.color.set(s.accentColor);

    // Apply distinct per-skin BodyProfile inside bodyScale (keeps feet flush at y=0 & survives root.scale resets)
    const p = BODY_PROFILES[s.id];
    const isBuffPeter = s.id === 'peter_griffin';
    const isSlimQuagmire = s.id === 'quagmire';
    const isFish = s.id === 'fishstick';
    const isBanana = s.id === 'peely';
    const isHotdog = s.id === 'the_brat';
    const isBurger = s.id === 'beef_boss';

    bodyScale.scale.setScalar(p.height);
    shadowDisc.scale.setScalar(Math.max(0.88, p.height * (0.5 + 0.5 * Math.max(p.chestW, p.hipW))));

    // Hide default head/neck/chest/pelvis when custom sculpted full silhouette replaces them
    peelyBodyGroup.visible = isBanana;
    bratBodyGroup.visible = isHotdog;
    headMesh.visible =
      !isBanana &&
      !isHotdog &&
      !isBurger &&
      s.id !== 'tomatohead' &&
      s.id !== 'marshmello' &&
      s.id !== 'master_chief';
    neck.visible = !isBanana && !isHotdog && !isBurger && !isBuffPeter;
    chestMesh.visible = !isBanana && !isHotdog;
    pelvisMesh.visible = !isBanana;

    chestMesh.scale.set(p.chestW, p.chestY ?? 1.0, p.chestD);
    pelvisMesh.scale.set(p.hipW, 1.0, p.hipD);
    beltMesh.scale.set(p.hipW, 1.0, p.hipD);
    neck.scale.set(p.neckScale, 1.0, p.neckScale);

    armR.position.x = -p.armSpread;
    armL.position.x = p.armSpread;
    shoulderR.scale.set(p.armThick, 1.0, p.armThick);
    shoulderL.scale.set(p.armThick, 1.0, p.armThick);
    forearmMeshR.scale.set(p.forearmThick, 1.0, p.forearmThick);
    forearmMeshL.scale.set(p.forearmThick, 1.0, p.forearmThick);

    legR.position.x = -0.096 * p.legSpread;
    legL.position.x = 0.096 * p.legSpread;
    thighR.scale.set(p.thighX, 1.0, p.thighZ);
    thighL.scale.set(p.thighX, 1.0, p.thighZ);
    calfR.scale.set(p.calfThick, 1.0, p.calfThick);
    calfL.scale.set(p.calfThick, 1.0, p.calfThick);

    // Hair & head extras
    ponytail.visible = s.id === 'ramirez';
    briteBob.visible = s.id === 'brite_bomber';
    brawlerBun.visible = s.id === 'brawler';
    headhunterBob.visible = false;
    assaultHelmet.visible = s.id === 'assault_trooper';
    assaultAscot.visible = s.id === 'assault_trooper';
    reaperHair.visible = s.id === 'reaper';
    jonesyHair.visible = s.id === 'jonesy';
    jonesyScarf.visible = s.id === 'jonesy';
    jonesyBandanaR.visible = s.id === 'jonesy';
    bunnyEars.visible = s.id === 'bunny';
    bunnyTail.visible = s.id === 'bunny';
    eggBackpack.visible = s.id === 'bunny';
    bearExtras.visible = s.id === 'cuddle';
    ravenExtras.visible = s.id === 'raven';
    ravenMantle.visible = s.id === 'raven';
    reaperGlasses.visible = false;
    reaperSuit.visible = s.id === 'reaper';
    reaperSkirt.visible = s.id === 'reaper';
    knightExtras.visible = s.id === 'black_knight';
    knightPauldrons.visible = s.id === 'black_knight';
    tomatoExtras.visible = s.id === 'tomatohead';
    tomatoGear.visible = s.id === 'tomatohead';
    tomatoTorso.visible = false;
    tomatoApronSkirt.visible = false;
    burgerExtras.visible = isBurger;
    beefGear.visible = isBurger;
    beefHipGear.visible = isBurger;
    briteGoggles.visible = s.id === 'brite_bomber';
    driftExtras.visible = s.id === 'drift';
    driftVestGroup.visible = s.id === 'drift';
    driftHairGroup.visible = s.id === 'drift';
    driftCollar.visible = false;
    driftCoattails.visible = false;
    peelyStem.visible = false;
    peelyBruiseR.visible = isBanana;
    peelyBruiseL.visible = isBanana;
    peelySoleR.visible = isBanana;
    peelySoleL.visible = isBanana;
    omegaExtras.visible = s.id === 'omega';
    omegaShoulders.visible = s.id === 'omega';
    omegaRailR.visible = s.id === 'omega';
    omegaRailL.visible = s.id === 'omega';
    fishExtras.visible = isFish;
    fishGear.visible = isFish;
    fishBeltGear.visible = isFish;
    fishCulotteR.visible = isFish;
    fishCulotteL.visible = isFish;
    dogTags.visible = s.id === 'ramirez';
    brawlerArmBand.visible = s.id === 'brawler';

    // Bespoke 3D skin accessories
    melloHeadGear.visible = s.id === 'marshmello';
    melloTorsoGear.visible = s.id === 'marshmello';
    tombHairGear.visible = s.id === 'tomb_raider';
    tombBackpack.visible = s.id === 'tomb_raider';
    kratosHeadGear.visible = s.id === 'kratos';
    kratosTorsoGear.visible = s.id === 'kratos';
    kratosSkirt.visible = s.id === 'kratos';
    chiefHelmetGear.visible = s.id === 'master_chief';
    chiefTorsoGear.visible = s.id === 'master_chief';
    peterHeadGear.visible = isBuffPeter;
    peterTorsoGear.visible = isBuffPeter;
    peterSleeveR.visible = isBuffPeter;
    peterSleeveL.visible = isBuffPeter;
    quagmireHeadGear.visible = isSlimQuagmire;
    quagmireTorsoGear.visible = isSlimQuagmire;
    leonHairGear.visible = s.id === 'leon_kennedy';
    leonTorsoGear.visible = s.id === 'leon_kennedy';
    claireHairGear.visible = s.id === 'claire_redfield';
    claireTorsoGear.visible = s.id === 'claire_redfield';
    jillHeadGear.visible = s.id === 'jill_valentine';
    jillTorsoGear.visible = s.id === 'jill_valentine';
    jillArmBandL.visible = s.id === 'jill_valentine';

    // Revamped Skull Trooper + 6 new skins 3D gear toggles
    const isSkull = s.id === 'skull';
    skullHeadGear.visible = isSkull;
    skullTorsoGear.visible = isSkull;
    skullWristScreen.visible = isSkull;
    skullShinTrimR.visible = isSkull;
    skullShinTrimL.visible = isSkull;
    bratWatchR.visible = isHotdog;
    chunLiHeadGear.visible = s.id === 'chun_li';
    chunLiTorsoGear.visible = s.id === 'chun_li';
    chunLiWristR.visible = s.id === 'chun_li';
    chunLiWristL.visible = s.id === 'chun_li';
    btlHeadGear.visible = s.id === 'blue_team_leader';
    btlTorsoGear.visible = s.id === 'blue_team_leader';
    btlArmBandL.visible = s.id === 'blue_team_leader';
    renegadeHeadGear.visible = s.id === 'renegade_raider';
    renegadeTorsoGear.visible = s.id === 'renegade_raider';
    midasHeadGear.visible = s.id === 'midas';
    midasTorsoGear.visible = s.id === 'midas';
    midasHipGear.visible = s.id === 'midas';
    meowsclesHeadGear.visible = s.id === 'meowscles';
    meowsclesTorsoGear.visible = s.id === 'meowscles';

    // Shared 3D Tactical Gear toggles
    chestHarness.visible = s.id === 'assault_trooper';
    beltPouches.visible =
      s.id === 'ramirez' ||
      s.id === 'brawler' ||
      s.id === 'jonesy' ||
      s.id === 'assault_trooper' ||
      s.id === 'skull' ||
      s.id === 'brite_bomber' ||
      s.id === 'leon_kennedy' ||
      s.id === 'jill_valentine';
    wristCommR.visible =
      s.id === 'ramirez' ||
      s.id === 'brawler' ||
      s.id === 'jonesy' ||
      s.id === 'cuddle' ||
      s.id === 'assault_trooper' ||
      s.id === 'jill_valentine';
    thighHolster.visible =
      s.id === 'ramirez' ||
      s.id === 'brawler' ||
      s.id === 'jonesy' ||
      s.id === 'cuddle' ||
      s.id === 'raven' ||
      s.id === 'brite_bomber' ||
      s.id === 'assault_trooper' ||
      s.id === 'tomb_raider' ||
      s.id === 'claire_redfield' ||
      s.id === 'leon_kennedy' ||
      s.id === 'jill_valentine';
    thighHolsterL.visible = false;
    kneePadR.visible =
      s.id === 'ramirez' ||
      s.id === 'brawler' ||
      s.id === 'jonesy' ||
      s.id === 'assault_trooper' ||
      s.id === 'skull' ||
      s.id === 'black_knight' ||
      s.id === 'omega' ||
      s.id === 'leon_kennedy' ||
      s.id === 'master_chief';
    kneePadL.visible = kneePadR.visible;

    // Shin guards
    const hasShinGuard =
      s.id === 'ramirez' ||
      s.id === 'brawler' ||
      s.id === 'cuddle' ||
      s.id === 'brite_bomber' ||
      s.id === 'assault_trooper' ||
      s.id === 'skull' ||
      s.id === 'tomatohead' ||
      isBurger ||
      s.id === 'master_chief' ||
      s.id === 'kratos';
    shinGuardL.visible = hasShinGuard;
    shinGuardR.visible = s.id === 'skull' || s.id === 'tomatohead' || isBurger || s.id === 'master_chief' || s.id === 'kratos';
    if (s.id === 'tomatohead') {
      shinGuardMat.color.set(0xd8451f);
    } else if (isBurger) {
      shinGuardMat.color.set(0x3e54d3);
    } else if (s.id === 'skull') {
      shinGuardMat.color.set(0x232833);
    } else if (s.id === 'ramirez') {
      shinGuardMat.color.set(0x3f4a32);
    } else if (s.id === 'cuddle') {
      shinGuardMat.color.set(0xcbd5e1);
    } else if (s.id === 'brite_bomber') {
      shinGuardMat.color.set(0xec4899);
    } else if (s.id === 'master_chief') {
      shinGuardMat.color.set(0x4d5e3c);
    } else if (s.id === 'kratos') {
      shinGuardMat.color.set(0x3f2818);
    } else {
      shinGuardMat.color.set(0x2d323a);
    }

    // Footwear / flippers
    if (isFish) {
      bootR.geometry = flipperGeo;
      bootL.geometry = flipperGeo;
      bootR.material = flipperMat;
      bootL.material = flipperMat;
    } else {
      bootR.geometry = bootGeo;
      bootL.geometry = bootGeo;
      bootR.material = bootMat;
      bootL.material = bootMat;
    }

    // Head scaling from per-skin BodyProfile
    headMesh.scale.set(p.headX, p.headY, p.headZ);

    // Peely clean banana silhouette without tactical clutter
    if (isBanana) {
      beltMesh.visible = false;
      beltPouches.visible = false;
      thighHolster.visible = false;
      kneePadR.visible = false;
      kneePadL.visible = false;
      shinGuardL.visible = false;
      shinGuardR.visible = false;
    } else {
      beltMesh.visible =
        s.id !== 'reaper' &&
        s.id !== 'bunny' &&
        s.id !== 'fishstick' &&
        s.id !== 'tomatohead' &&
        s.id !== 'beef_boss' &&
        s.id !== 'kratos' &&
        s.id !== 'marshmello' &&
        s.id !== 'quagmire';
      beltMesh.material =
        s.id === 'renegade_raider' || s.id === 'tomb_raider' || s.id === 'jill_valentine'
          ? brownBeltMat
          : s.id === 'skull' ||
              s.id === 'jonesy' ||
              s.id === 'leon_kennedy' ||
              s.id === 'claire_redfield' ||
              s.id === 'the_brat' ||
              s.id === 'blue_team_leader' ||
              s.id === 'midas' ||
              s.id === 'meowscles'
            ? darkBeltMat
            : accentMat;
    }

    // Bare hands, Lara pale cloth hand wraps, metallic gold Midas hands, or dark gloves
    const bareHands =
      s.id === 'reaper' ||
      isFish ||
      isBanana ||
      isHotdog ||
      s.id === 'chun_li' ||
      s.id === 'blue_team_leader' ||
      s.id === 'meowscles' ||
      s.id === 'peter_griffin' ||
      s.id === 'quagmire' ||
      s.id === 'kratos';
    const gMat =
      s.id === 'midas'
        ? midasGoldMat
        : s.id === 'tomb_raider'
          ? tombWrapMat
          : isBurger
            ? beefGloveMat
            : s.id === 'tomatohead'
              ? tomatoGloveMat
              : bareHands
                ? skinMat
                : bootMat;
    gloveL.material = gMat;
    gloveR.material = gMat;
  };
  updateSkin(skinId);

  return {
    root,
    hips,
    torso,
    head,
    armL,
    forearmL,
    armR,
    forearmR,
    handSocket,
    legL,
    shinL,
    legR,
    shinR,
    glider,
    shadowDisc,
    hitFlashMeshes,
    heldWeaponGroup,
    updateSkin,
    updateGlider,
  };
}

export function animateCharacterRig(
  rig: CharacterRig,
  state: CharacterAnimState,
  time: number,
  aimPitch = 0,
  isPickaxe = false,
  unarmed = false,
  emoteId: EmoteId | null = null,
  dt = 0.016,
  shootPulse = 0,
  actionProgress = 0,
  moveSpeed = 0,
  turnLean = 0,
  weaponStyle?: WeaponAnimStyle,
  moveLocalX = 0,
  moveLocalZ = 1
): void {
  const wStyle: WeaponAnimStyle =
    weaponStyle ?? (unarmed ? 'unarmed' : isPickaxe ? 'pickaxe' : 'rifle');
  const restArmOut = unarmed ? 0.22 : 0.16;
  const target = {
    hipsPos: [0, 0.9, 0] as [number, number, number],
    hipsRot: [0, 0, 0] as [number, number, number],
    torsoRot: [0, 0, 0] as [number, number, number],
    headRot: [0, 0, 0] as [number, number, number],
    armLRot: [0, 0, restArmOut] as [number, number, number],
    forearmLRot: [-0.24, 0, 0] as [number, number, number],
    armRRot: [0, 0, -restArmOut] as [number, number, number],
    forearmRRot: [-0.24, 0, 0] as [number, number, number],
    legLRot: [0, 0, 0] as [number, number, number],
    shinLRot: [0, 0, 0] as [number, number, number],
    legRRot: [0, 0, 0] as [number, number, number],
    shinRRot: [0, 0, 0] as [number, number, number],
  };

  if (rig.glider.visible) {
    rig.glider.traverse((obj) => {
      if (obj.name === 'gliderRotor') {
        obj.rotation.y = time * 24;
      }
    });
  }

  if (state === 'emote' && emoteId) {
    animateEmotePose(rig, emoteId, time);
    rig.poseInitialized = true;
    return;
  }

  if (state === 'boogie') {
    const b = time * 8.4;
    const s = Math.sin(b);
    const c = Math.cos(b);
    target.hipsPos = [c * 0.08, 0.85 + Math.abs(s) * 0.1, 0];
    target.hipsRot = [0.04, s * 0.28, -c * 0.1];
    target.torsoRot = [-0.08 + Math.abs(c) * 0.08, -s * 0.24, c * 0.12];
    target.headRot = [Math.sin(b * 2) * 0.12, s * 0.18, -c * 0.12];
    // Iconic Saturday Night Fever disco finger point + hip hand
    target.armRRot = [-2.45 + Math.sin(b * 2) * 0.25, -0.1, -0.35 + c * 0.18];
    target.forearmRRot = [-0.2, 0, 0];
    target.armLRot = [0.15, 0.3, 0.82 + s * 0.14];
    target.forearmLRot = [-1.4, -0.35, 0];
    target.legLRot = [-0.2 + Math.max(0, s) * 0.45, 0, 0.14];
    target.shinLRot = [0.28 + Math.max(0, -s) * 0.4, 0, 0];
    target.legRRot = [-0.2 + Math.max(0, -s) * 0.45, 0, -0.14];
    target.shinRRot = [0.28 + Math.max(0, s) * 0.4, 0, 0];
  } else if (state === 'idle') {
    const breath = Math.sin(time * 1.95);
    const breathSlow = Math.sin(time * 0.92);
    const sway = Math.sin(time * 1.05);
    const glance = Math.sin(time * 0.68) * 0.12 + Math.sin(time * 1.73) * 0.035;
    const microShift = Math.sin(time * 0.44);

    // Alive contrapposto weight shift + subtle asymmetric breathing
    target.hipsPos = [-0.028 + sway * 0.016 + microShift * 0.01, 0.892 + breath * 0.013, sway * 0.008];
    target.hipsRot = [0.02 + breathSlow * 0.012, -0.12 + sway * 0.035, -0.052 + sway * 0.022];
    target.torsoRot = [0.032 + breath * 0.032, 0.14 - sway * 0.03, 0.044 - sway * 0.022];
    target.headRot = [-0.025 - breath * 0.024 + breathSlow * 0.015, glance - 0.03, -0.022 + sway * 0.012];

    target.legLRot = [-0.09 + sway * 0.025, 0.12, 0.068];
    target.shinLRot = [0.16 - sway * 0.035, 0, 0];
    target.legRRot = [0.07 - sway * 0.025, -0.09, -0.048];
    target.shinRRot = [0.06 + sway * 0.035, 0, 0];

    if (unarmed) {
      target.armLRot = [0.07 + breath * 0.04, 0.12, 0.23 + breath * 0.025];
      target.forearmLRot = [-0.36 - breath * 0.04, 0, 0];
      target.armRRot = [-0.05 - breath * 0.04, -0.12, -0.22 - breath * 0.025];
      target.forearmRRot = [-0.32 - breath * 0.04, 0, 0];
    } else if (isPickaxe) {
      target.armRRot = [-0.42 + breath * 0.028, -0.24, -0.36 - breath * 0.015];
      target.forearmRRot = [-0.52 - breath * 0.02, -0.18, 0];
      target.armLRot = [0.08 + breath * 0.025, 0.15, 0.26 + breath * 0.022];
      target.forearmLRot = [-0.4 - breath * 0.02, 0, 0];
    } else {
      target.armRRot = [-0.88 + breath * 0.025, -0.14, -0.18];
      target.forearmRRot = [-0.58 - breath * 0.02, 0, 0];
      target.armLRot = [-0.74 + breath * 0.02, 0.28, 0.28];
      target.forearmLRot = [-0.78 - breath * 0.018, -0.22, 0];
    }
  } else if (state === 'walk' || state === 'run' || state === 'sprint') {
    const isSprint = state === 'sprint';
    const isRun = state === 'run';
    // Continuous velocity-scaled locomotion so walk -> run -> sprint blends seamlessly
    const speedRef = isSprint ? 11.2 : isRun ? 7.0 : 3.6;
    const actualSpeed = moveSpeed > 0.1 ? moveSpeed : speedRef;
    const norm = Math.max(0.25, Math.min(1.45, actualSpeed / 7.1));
    const sprintFactor = isSprint ? Math.max(0.65, Math.min(1.25, (actualSpeed - 7.0) / 4.4)) : 0;

    // Normalize directional components (forward = +1, backpedal = -1, right strafe = +1, left strafe = -1)
    const dirLen = Math.hypot(moveLocalX, moveLocalZ);
    const dStrafe = dirLen > 0.05 ? Math.max(-1, Math.min(1, moveLocalX / Math.max(1, dirLen))) : 0;
    const dFwd = dirLen > 0.05 ? Math.max(-1, Math.min(1, moveLocalZ / Math.max(1, dirLen))) : 1;
    const backFactor = Math.max(0, -dFwd);
    const fwdSign = dFwd >= -0.25 ? 1 : -1;
    const strafeAbs = Math.abs(dStrafe);

    const freq = isSprint ? 13.8 : 6.4 + norm * 3.8;
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    rig.gaitPhase = ((rig.gaitPhase ?? time * freq) + clampedDt * freq) % (Math.PI * 200);
    const p = rig.gaitPhase;
    const s = Math.sin(p);
    const c = Math.cos(p);
    const dbl = Math.cos(p * 2);

    const bank = Math.max(-0.32, Math.min(0.32, turnLean + dStrafe * 0.18));
    const stride = Math.min(1.18, 0.34 + norm * 0.44 + sprintFactor * 0.28) * (1 - strafeAbs * 0.22);
    const bounce = Math.min(0.125, 0.026 + norm * 0.044 + sprintFactor * 0.036);
    const baseLean = Math.min(0.46, 0.06 + norm * 0.14 + sprintFactor * 0.22);
    // Weapon-specific torso weight lean!
    const weightLean =
      wStyle === 'launcher'
        ? -0.14
        : wStyle === 'blade' && isSprint
          ? 0.18
          : wStyle === 'hammer' && isSprint
            ? 0.08
            : wStyle === 'grappler'
              ? 0.12
              : wStyle === 'sniper'
                ? -0.04
                : 0;
    const lean = (baseLean + weightLean) * (1 - backFactor * 1.45) - backFactor * 0.14;
    const twist = Math.min(0.34, 0.08 + norm * 0.11 + sprintFactor * 0.1);

    // Double-bounce pelvis, directional lateral sway, hip twist & strafe banking
    target.hipsPos = [
      -s * (0.024 + norm * 0.014) + bank * 0.045 + dStrafe * s * 0.032,
      0.88 - sprintFactor * 0.038 - backFactor * 0.04 + (1 - dbl) * 0.5 * bounce,
      Math.sin(p * 2) * (0.014 + sprintFactor * 0.016) * fwdSign,
    ];
    target.hipsRot = [
      0.03 + sprintFactor * 0.08 - backFactor * 0.1 - dbl * 0.025,
      -s * twist * 0.72 * fwdSign + dStrafe * 0.22,
      s * (0.048 + norm * 0.022) - bank * 0.36,
    ];
    target.torsoRot = [
      lean + Math.abs(c) * (0.028 + sprintFactor * 0.035),
      s * twist * 1.18 * fwdSign - dStrafe * 0.26,
      -s * (0.036 + norm * 0.018) - bank * 0.55 - dStrafe * 0.12,
    ];
    target.headRot = [
      -lean * 0.68 + Math.abs(s) * 0.022,
      -s * twist * 0.52 * fwdSign + bank * 0.42 + dStrafe * 0.22,
      bank * 0.2,
    ];

    // Directional legs: forward drive, reversed backpedal, lateral strafe crossover!
    const legDriveL = s * stride * fwdSign - sprintFactor * 0.08 * fwdSign;
    const legDriveR = -s * stride * fwdSign - sprintFactor * 0.08 * fwdSign;
    const strafeLegL = dStrafe * s * 0.32;
    const strafeLegR = -dStrafe * s * 0.32;
    target.legLRot = [legDriveL, dStrafe * 0.16, 0.05 + Math.abs(bank) * 0.04 + strafeLegL];
    target.legRRot = [legDriveR, dStrafe * 0.16, -0.05 - Math.abs(bank) * 0.04 + strafeLegR];
    const kneeMax = Math.min(1.42, 0.42 + norm * 0.48 + sprintFactor * 0.36);
    const sEff = s * fwdSign;
    const cEff = c * fwdSign;
    const kneeLiftL = Math.max(0.08, (-cEff * 0.78 + (sEff < 0 ? 0.34 : 0.08)) * kneeMax);
    const kneeLiftR = Math.max(0.08, (cEff * 0.78 + (sEff > 0 ? 0.34 : 0.08)) * kneeMax);
    target.shinLRot = [kneeLiftL, 0, 0];
    target.shinRRot = [kneeLiftR, 0, 0];

    // Dedicated custom directional upper-body animation for EVERY weapon class!
    const pump = s * fwdSign;
    if (wStyle === 'hammer') {
      // Heavy Shockwave Hammer: slung powerfully over right shoulder with weighty bounce
      target.torsoRot[1] += -0.18 + pump * 0.1;
      target.torsoRot[2] += -0.06;
      if (isSprint) {
        target.armRRot = [-0.28 + pump * 0.2, -0.35, -0.58];
        target.forearmRRot = [-1.42 + Math.abs(c) * 0.12, 0.18, 0];
        target.armLRot = [-0.55 - pump * 0.55, 0.24, 0.44];
        target.forearmLRot = [-1.2 + pump * 0.28, -0.15, 0];
      } else {
        target.armRRot = [-0.58 + pump * 0.18, -0.3, -0.46];
        target.forearmRRot = [-1.18, 0.12, 0];
        target.armLRot = [-0.62 - pump * 0.24, 0.34, 0.32];
        target.forearmLRot = [-0.88, -0.22, 0];
      }
    } else if (wStyle === 'blade') {
      // Infinity Blade: dramatic trailing ninja/anime reverse sweep during sprint, duel guard on strafes!
      if (isSprint) {
        target.torsoRot[1] += 0.28;
        target.armRRot = [0.78 + pump * 0.16, -0.38, -0.52];
        target.forearmRRot = [-0.32, 0.14, 0];
        target.armLRot = [-0.86 - pump * 0.32, 0.46, 0.38];
        target.forearmLRot = [-0.96 + pump * 0.18, -0.2, 0];
      } else {
        target.torsoRot[1] += 0.2 + dStrafe * -0.18;
        target.armRRot = [-0.92 + pump * 0.22, -0.42 + dStrafe * 0.22, -0.42];
        target.forearmRRot = [-0.62, -0.18, 0];
        target.armLRot = [-0.45 - pump * 0.28, 0.28, 0.52];
        target.forearmLRot = [-0.82, -0.14, 0];
      }
    } else if (wStyle === 'launcher') {
      // Heavy bazooka / rocket launcher braced high on right shoulder leaning back against weight
      target.torsoRot[1] += 0.24;
      target.armRRot = [-1.38 + Math.abs(c) * 0.06, -0.24, -0.22];
      target.forearmRRot = [-1.05, 0.15, 0];
      target.armLRot = [-1.18 + Math.abs(c) * 0.05, 0.42, 0.32];
      target.forearmLRot = [-0.92, -0.24, 0];
    } else if (wStyle === 'shotgun') {
      // Wide aggressive chest-low pump-shotgun sweep with pumping shoulder sway
      target.torsoRot[1] += 0.18 + pump * 0.08;
      target.armRRot = [-1.08 + (isSprint ? 0.22 : 0) + pump * 0.1, -0.22, -0.28];
      target.forearmRRot = [-0.52 + Math.abs(c) * 0.08, 0, 0];
      target.armLRot = [-0.92 + (isSprint ? 0.18 : 0) - pump * 0.08, 0.42, 0.34];
      target.forearmLRot = [-0.68, -0.2, 0];
    } else if (wStyle === 'smg') {
      // Tight close-quarters CQB sprint tuck, snappy hip-twist strafes
      if (isSprint) {
        target.armRRot = [-0.72 + pump * 0.34, -0.28, -0.18];
        target.forearmRRot = [-1.22 + pump * 0.16, 0.2, 0];
        target.armLRot = [-0.68 - pump * 0.68, 0.2, 0.24];
        target.forearmLRot = [-1.38 + pump * 0.22, -0.18, 0];
      } else {
        target.armRRot = [-1.18 + pump * 0.08, -0.18, -0.14];
        target.forearmRRot = [-0.46, 0, 0];
        target.armLRot = [-1.02 - pump * 0.06, 0.36, 0.22];
        target.forearmLRot = [-0.64, -0.18, 0];
      }
    } else if (wStyle === 'sniper') {
      // Long steady sniper barrel angled diagonally across body on sprint, balanced upright carry when strafing
      if (isSprint) {
        target.armRRot = [-0.48 + pump * 0.14, -0.45, -0.26];
        target.forearmRRot = [-1.05, 0.25, 0];
        target.armLRot = [-0.88 + pump * 0.1, 0.56, 0.18];
        target.forearmLRot = [-0.88, -0.26, 0];
      } else {
        target.torsoRot[1] += 0.22;
        target.armRRot = [-1.26 + Math.abs(c) * 0.04, -0.12, -0.14];
        target.forearmRRot = [-0.36, 0, 0];
        target.armLRot = [-1.08 + Math.abs(c) * 0.04, 0.44, 0.18];
        target.forearmLRot = [-0.52, -0.22, 0];
      }
    } else if (wStyle === 'pistol') {
      // Sleek one-hand lead tactical sprint pump, dual low-ready brace while strafing/backpedaling
      if (isSprint) {
        target.armRRot = [-0.58 + pump * 0.42, -0.16, -0.22];
        target.forearmRRot = [-0.95 + pump * 0.2, 0.1, 0];
        target.armLRot = [-pump * stride * 0.9 - 0.15, 0.16, 0.26];
        target.forearmLRot = [-1.28 + pump * 0.22, -0.15, 0];
      } else {
        target.armRRot = [-1.18 + Math.abs(c) * 0.05, -0.14, -0.12];
        target.forearmRRot = [-0.42, 0, 0];
        target.armLRot = [-1.04 + Math.abs(c) * 0.05, 0.34, 0.2];
        target.forearmLRot = [-0.58, -0.22, 0];
      }
    } else if (wStyle === 'grenade') {
      // Poised cocked throwable side-ready carry with free arm pumping dynamically
      target.torsoRot[1] += -0.12;
      target.armRRot = [-0.38 + pump * 0.24, -0.22, -0.44];
      target.forearmRRot = [-1.28 + Math.abs(c) * 0.12, 0.1, 0];
      target.armLRot = [-pump * stride * 0.85 - 0.12, 0.16, 0.28];
      target.forearmLRot = [(isSprint ? -1.3 : -0.78) + pump * 0.2, -0.12, 0];
    } else if (wStyle === 'grappler') {
      // Forward-leaning hook-ready zip carry
      target.armRRot = [-1.04 + pump * 0.16, -0.18, -0.22];
      target.forearmRRot = [-0.55, 0.08, 0];
      target.armLRot = [-pump * stride * 0.78 - 0.22, 0.18, 0.3];
      target.forearmLRot = [-1.12 + pump * 0.18, -0.12, 0];
    } else if (wStyle === 'consumable') {
      // Protective upright chest-carry jog
      target.armRRot = [-0.84 + Math.abs(c) * 0.06, -0.28, -0.14];
      target.forearmRRot = [-1.18, 0.22, 0];
      target.armLRot = [-0.78 + Math.abs(c) * 0.06, 0.3, 0.16];
      target.forearmLRot = [-1.12, -0.22, 0];
    } else if (wStyle === 'pickaxe') {
      // Diagonal cross-body sprint tuck / athletic shoulder swing while jogging
      const elbowBend = isSprint ? -1.42 : isRun ? -0.96 : -0.54;
      target.armLRot = [-pump * stride * 0.9 - (isSprint ? 0.2 : 0), pump * 0.14, 0.2];
      target.forearmLRot = [elbowBend + pump * 0.22, -0.18, 0];
      if (isSprint) {
        target.armRRot = [0.54 + pump * 0.34, -0.34, -0.48];
        target.forearmRRot = [-0.72, 0.12, 0];
      } else {
        target.armRRot = [-0.34 + pump * stride * 0.48, -0.22, -0.38];
        target.forearmRRot = [-0.58, -0.1, 0];
      }
    } else if (wStyle === 'rifle') {
      // Crisp tactical high-ready AR/rifle carry, canted tight across chest during sprint
      if (isSprint) {
        target.torsoRot[1] += 0.16;
        target.armRRot = [-0.62 + pump * 0.16, -0.32, -0.22];
        target.forearmRRot = [-1.12, 0.22, 0];
        target.armLRot = [-0.78 + pump * 0.12, 0.48, 0.22];
        target.forearmLRot = [-0.94, -0.22, 0];
      } else {
        target.torsoRot[1] += 0.14;
        target.armRRot = [-1.14 + Math.abs(c) * 0.05, -0.14, -0.16];
        target.forearmRRot = [-0.46, 0, 0];
        target.armLRot = [-0.98 + Math.abs(c) * 0.05, 0.36, 0.2];
        target.forearmLRot = [-0.66, -0.18, 0];
      }
    } else {
      // Unarmed athletic sprinter pump
      const elbowBend = isSprint ? -1.44 : isRun ? -0.96 : -0.54;
      target.armLRot = [-pump * stride * 0.94 - (isSprint ? 0.22 : 0), pump * 0.16, 0.18];
      target.forearmLRot = [elbowBend + pump * 0.24, -0.22, 0];
      target.armRRot = [pump * stride * 0.94 - (isSprint ? 0.22 : 0), -pump * 0.16, -0.18];
      target.forearmRRot = [elbowBend - pump * 0.24, 0.22, 0];
    }
  } else if (state === 'crouch') {
    const isCrouchMoving = moveSpeed > 0.35;
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    const breathe = Math.sin(time * 2.4) * 0.018;
    if (isCrouchMoving) {
      const cFreq = Math.min(8.2, 4.4 + moveSpeed * 0.78);
      rig.gaitPhase = ((rig.gaitPhase ?? time * cFreq) + clampedDt * cFreq) % (Math.PI * 200);
      const cp = rig.gaitPhase;
      const cs = Math.sin(cp);
      const cc = Math.cos(cp);
      const bank = Math.max(-0.18, Math.min(0.18, turnLean));

      target.hipsPos = [-cs * 0.022, 0.6 + Math.abs(cs) * 0.045, -0.04];
      target.hipsRot = [0.1, -cs * 0.18, cs * 0.04 - bank * 0.22];
      target.torsoRot = [0.34 + Math.abs(cc) * 0.025, cs * 0.2, -cs * 0.03 - bank * 0.35];
      target.headRot = [-0.34, -cs * 0.1, bank * 0.18];
      target.legLRot = [-0.72 + cs * 0.46, 0.1, 0.14];
      target.shinLRot = [1.05 + Math.max(0, -cc) * 0.32, 0, 0];
      target.legRRot = [-0.72 - cs * 0.46, -0.1, -0.14];
      target.shinRRot = [1.05 + Math.max(0, cc) * 0.32, 0, 0];
      target.armLRot = [-0.5 - cs * 0.22, 0.24, 0.26];
      target.forearmLRot = [-0.78 + cs * 0.12, 0, 0];
      target.armRRot = [-0.54 + cs * 0.22, -0.18, -0.24];
      target.forearmRRot = [-0.66 - cs * 0.12, 0, 0];
    } else {
      target.hipsPos = [-0.02, 0.6 + breathe, -0.04];
      target.hipsRot = [0.08, -0.14, -0.03];
      target.torsoRot = [0.32 + breathe, 0.16, 0.02];
      target.headRot = [-0.34 - breathe, -0.06, 0];
      target.legLRot = [-0.82, 0.12, 0.14];
      target.shinLRot = [1.22, 0, 0];
      target.legRRot = [-0.62, -0.1, -0.14];
      target.shinRRot = [1.18, 0, 0];
      target.armLRot = [-0.46, 0.24, 0.26];
      target.forearmLRot = [-0.78, 0, 0];
      target.armRRot = [-0.52, -0.18, -0.24];
      target.forearmRRot = [-0.66, 0, 0];
    }
  } else if (state === 'slide') {
    // Iconic Fortnite low tactical baseball slide!
    const bank = Math.max(-0.24, Math.min(0.24, turnLean));
    const microBuzz = Math.sin(time * 24) * 0.01;
    target.hipsPos = [0.04, 0.31 + microBuzz, -0.06];
    target.hipsRot = [-0.54, -0.28, -0.18 - bank * 0.35];
    target.torsoRot = [-0.32 + microBuzz, 0.34, 0.2 - bank * 0.35];
    target.headRot = [0.62, -0.14, 0.04];
    // Lead leg extended straight forward skimming the ground
    target.legLRot = [-1.02, 0.06, 0.08];
    target.shinLRot = [0.18, 0, 0];
    // Back leg tucked tightly beneath hips
    target.legRRot = [-0.28, -0.22, -0.3];
    target.shinRRot = [1.62, 0, 0];
    // Trailing left arm skimming low for balance, right arm tucked forward
    target.armLRot = [0.58 + microBuzz * 2, 0.32, 1.08];
    target.forearmLRot = [-0.32, 0, 0];
    target.armRRot = [isPickaxe ? -0.45 : -0.78, -0.26, -0.34];
    target.forearmRRot = [-0.62, 0, 0];
  } else if (state === 'mantle') {
    // Dramatic three-phase Fortnite parkour ledge-catch, muscle-up & one-leg vault!
    const p = Math.max(0, Math.min(1, actionProgress));
    if (p < 0.34) {
      // Phase 1: explosive snatch overhead, slam both hands onto ledge lip, legs whip back & coil!
      const u = p / 0.34;
      const pull = Math.sin(u * (Math.PI / 2));
      target.hipsPos = [0, 0.72 + pull * 0.24, -0.2 + pull * 0.12];
      target.hipsRot = [-0.28 + pull * 0.62, 0, -0.06 * pull];
      target.torsoRot = [-0.22 + pull * 0.64, 0.12 * pull, 0];
      target.headRot = [-0.58 + pull * 0.22, 0, 0];
      target.armLRot = [-2.95 + pull * 1.15, 0.18, 0.34];
      target.forearmLRot = [-0.22 - pull * 0.96, 0, 0];
      target.armRRot = [-2.95 + pull * 1.15, -0.18, -0.34];
      target.forearmRRot = [-0.22 - pull * 0.96, 0, 0];
      target.legLRot = [0.68 - pull * 0.4, 0, 0.14];
      target.shinLRot = [0.85 + pull * 0.65, 0, 0];
      target.legRRot = [0.76 - pull * 1.48, 0, -0.18];
      target.shinRRot = [0.95 + pull * 0.7, 0, 0];
    } else if (p < 0.72) {
      // Phase 2: gritty muscle-up — right knee plants high onto lip, left leg kicks dynamically out behind!
      const u = (p - 0.34) / 0.38;
      const s = u * u * (3 - 2 * u);
      const kick = Math.sin(u * Math.PI);
      target.hipsPos = [0.06 * kick, 0.96 + kick * 0.18, -0.08 + s * 0.22];
      target.hipsRot = [0.34 + kick * 0.24, -0.24 * kick, -0.12 * kick];
      target.torsoRot = [0.42 + kick * 0.28, 0.28 * kick, 0.12 * kick];
      target.headRot = [-0.36 - kick * 0.12, -0.12 * kick, 0];
      target.armLRot = [-1.8 + s * 1.55, 0.18, 0.42];
      target.forearmLRot = [-1.18 + s * 0.62, 0, 0];
      target.armRRot = [-1.8 + s * 1.55, -0.18, -0.42];
      target.forearmRRot = [-1.18 + s * 0.62, 0, 0];
      // Right knee slams high over ledge lip
      target.legRRot = [-1.22 + s * 0.42, -0.16, -0.22];
      target.shinRRot = [1.62 - s * 0.52, 0, 0];
      // Left leg whips back & sweeps across to clear the edge
      target.legLRot = [0.58 * kick - 0.35 * s, 0.14, 0.26 * kick];
      target.shinLRot = [1.18 * (1 - s * 0.45), 0, 0];
    } else {
      // Phase 3: heroic vault push-off & snappy crouched-to-standing recovery
      const u = (p - 0.72) / 0.28;
      const smooth = u * u * (3 - 2 * u);
      const dip = Math.sin(u * Math.PI);
      target.hipsPos = [0, 0.94 - smooth * 0.06 - dip * 0.14, 0.14 - smooth * 0.14];
      target.hipsRot = [0.32 * (1 - smooth), 0, 0];
      target.torsoRot = [0.38 * (1 - smooth) + 0.14 * dip, 0, 0];
      target.headRot = [-0.28 * (1 - smooth), 0, 0];
      target.armLRot = [-0.25 - 0.2 * dip, 0.18, 0.38 * (1 - smooth * 0.4)];
      target.forearmLRot = [-0.56 + 0.16 * smooth, 0, 0];
      target.armRRot = [-0.25 - 0.2 * dip, -0.18, -0.38 * (1 - smooth * 0.4)];
      target.forearmRRot = [-0.56 + 0.16 * smooth, 0, 0];
      target.legLRot = [-0.35 * (1 - smooth) - 0.3 * dip, 0, 0.08];
      target.shinLRot = [0.72 * (1 - smooth) + 0.58 * dip, 0, 0];
      target.legRRot = [-0.8 * (1 - smooth) - 0.2 * dip, 0, -0.08];
      target.shinRRot = [1.1 * (1 - smooth) + 0.36 * dip, 0, 0];
    }
  } else if (state === 'jump' || state === 'fall') {
    if (rig.glider.visible) {
      const sway = Math.sin(time * 2.6) * 0.1 + Math.max(-0.2, Math.min(0.2, turnLean)) * 0.65;
      const flutter = Math.sin(time * 4.4) * 0.045;
      target.hipsPos = [sway * 0.08, 0.92, 0];
      target.hipsRot = [0.14, 0, sway * 0.18];
      target.torsoRot = [0.16, 0, -sway * 0.12];
      target.headRot = [-0.22, 0, 0];
      target.armLRot = [-2.55, 0.1, 0.36];
      target.forearmLRot = [-0.25, 0, 0];
      target.armRRot = [-2.55, -0.1, -0.36];
      target.forearmRRot = [-0.25, 0, 0];
      target.legLRot = [0.28 + flutter, 0, 0.1];
      target.shinLRot = [0.45, 0, 0];
      target.legRRot = [0.42 - flutter, 0, -0.1];
      target.shinRRot = [0.68, 0, 0];
    } else if (state === 'jump') {
      const bank = Math.max(-0.2, Math.min(0.2, turnLean));
      target.hipsPos = [0, 0.98, 0.04];
      target.hipsRot = [0.12, 0.1, -bank * 0.25];
      target.torsoRot = [0.22, -0.08, -bank * 0.2];
      target.headRot = [-0.18, 0, 0];
      target.legLRot = [-0.82, 0, 0.09];
      target.shinLRot = [1.24, 0, 0];
      target.legRRot = [0.46, 0, -0.09];
      target.shinRRot = [0.56, 0, 0];
      target.armLRot = [-0.62, 0.1, 0.68];
      target.forearmLRot = [-0.74, 0, 0];
      target.armRRot = [-0.32, -0.1, -0.62];
      target.forearmRRot = [-0.58, 0, 0];
    } else {
      const fallFlutter = Math.sin(time * 5.8) * 0.065;
      const bank = Math.max(-0.2, Math.min(0.2, turnLean));
      target.hipsPos = [0, 0.94, -0.03];
      target.hipsRot = [0.02, 0.08, -bank * 0.22];
      target.torsoRot = [0.02, -0.06, -bank * 0.2];
      target.headRot = [-0.06, 0, 0];
      target.legLRot = [-0.46 + fallFlutter, 0, 0.12];
      target.shinLRot = [0.88 - fallFlutter * 0.6, 0, 0];
      target.legRRot = [0.28 - fallFlutter, 0, -0.12];
      target.shinRRot = [0.52 + fallFlutter * 0.6, 0, 0];
      target.armLRot = [-0.35 + fallFlutter, 0, 0.86];
      target.forearmLRot = [-0.6, 0, 0];
      target.armRRot = [-0.22 - fallFlutter, 0, -0.82];
      target.forearmRRot = [-0.52, 0, 0];
    }
  } else if (state === 'skydive') {
    // Clean, steady belly-down arch without high-frequency wobble/jitter
    const flutter = Math.sin(time * 6.4) * 0.06;
    const roll = Math.sin(time * 2.4) * 0.07;

    target.hipsPos = [0, 1.05, 0];
    target.hipsRot = [1.4, roll * 0.25, roll];
    target.torsoRot = [-0.16 + Math.abs(flutter) * 0.06, 0, -roll * 0.3];
    target.headRot = [-1.08, 0, 0];

    target.armLRot = [0.3 + flutter * 0.4, 0.22, 1.24 + flutter * 0.15];
    target.forearmLRot = [-0.36, 0.15, 0];
    target.armRRot = [0.3 - flutter * 0.4, -0.22, -1.24 - flutter * 0.15];
    target.forearmRRot = [-0.36, -0.15, 0];

    target.legLRot = [-0.12 + flutter * 0.45, 0, 0.24];
    target.shinLRot = [0.98 - flutter * 0.25, 0, 0];
    target.legRRot = [-0.12 - flutter * 0.45, 0, -0.24];
    target.shinRRot = [0.98 + flutter * 0.25, 0, 0];
  } else if (state === 'land') {
    // Springy athletic landing compression
    const spring = Math.max(0, Math.min(1, actionProgress > 0 ? 1 - Math.abs(actionProgress * 2 - 1) : 1));
    target.hipsPos = [0, 0.86 - 0.22 * spring, -0.04 * spring];
    target.torsoRot = [0.14 + 0.26 * spring, 0, 0];
    target.headRot = [-0.22 * spring, 0, 0];
    target.legLRot = [-0.66 * spring - 0.12, 0.12, 0.16];
    target.shinLRot = [1.14 * spring + 0.15, 0, 0];
    target.legRRot = [-0.66 * spring - 0.12, -0.12, -0.16];
    target.shinRRot = [1.14 * spring + 0.15, 0, 0];
    target.armLRot = [0.18 * spring, 0, 0.62];
    target.forearmLRot = [-0.56, 0, 0];
    target.armRRot = [0.18 * spring, 0, -0.62];
    target.forearmRRot = [-0.56, 0, 0];
  } else if (state === 'harvest') {
    const cycle = (time * 2.15) % 1;
    let phase = 0;
    if (cycle < 0.36) {
      phase = -Math.sin((cycle / 0.36) * (Math.PI / 2));
    } else if (cycle < 0.58) {
      const t = (cycle - 0.36) / 0.22;
      phase = -1 + t * t * 2.25;
    } else {
      const t = (cycle - 0.58) / 0.42;
      phase = 1.25 * (1 - t);
    }
    target.hipsPos = [0, 0.87 - Math.max(0, phase) * 0.04, 0];
    target.hipsRot = [0, -phase * 0.18, 0];
    target.torsoRot = [0.12 + Math.max(0, phase) * 0.2, phase * 0.48, -phase * 0.08];
    target.headRot = [-0.08, -phase * 0.32, 0];
    target.legLRot = [-0.18, 0, 0.08];
    target.shinLRot = [0.26, 0, 0];
    target.legRRot = [0.16, 0, -0.08];
    target.shinRRot = [0.12, 0, 0];
    target.armRRot = [-1.35 + phase * 1.15, -0.25 + phase * 0.2, -0.45 + phase * 0.22];
    target.forearmRRot = [-0.58 + phase * 0.28, -0.15, 0];
    target.armLRot = [-1.05 + phase * 0.72, 0.25, 0.36];
    target.forearmLRot = [-0.75, 0, 0];
  } else if (state === 'reload') {
    const t = (time * 1.45) % 1;
    const drop = Math.sin(Math.min(1, t * 2.2) * Math.PI);
    const rack = t > 0.65 ? Math.sin(((t - 0.65) / 0.35) * Math.PI) : 0;
    target.torsoRot = [0.08, 0.16, 0];
    target.headRot = [0.22, -0.1, 0];
    target.armRRot = [-1.05, -0.18, -0.12];
    target.forearmRRot = [-0.78, 0.15, -0.25];
    target.armLRot = [-0.92 + drop * 0.48 - rack * 0.22, 0.36, 0.24];
    target.forearmLRot = [-0.88 - drop * 0.2 + rack * 0.35, -0.2, 0];
  } else if (state === 'build') {
    const tap = Math.max(0, Math.sin(time * 7.5));
    target.torsoRot = [0.08, 0.1, 0];
    target.headRot = [0.12, -0.05, 0];
    target.armLRot = [-1.12, 0.25, 0.22];
    target.forearmLRot = [-0.78, -0.15, 0];
    target.armRRot = [-1.02 - tap * 0.18, -0.2, -0.18];
    target.forearmRRot = [-0.82 + tap * 0.24, 0, 0];
  } else if (state === 'damage') {
    const flinch = Math.sin(time * 14) * 0.04;
    target.hipsPos = [0, 0.85, -0.06];
    target.torsoRot = [-0.3, flinch, 0.16];
    target.headRot = [-0.24, -0.15, -0.08];
    target.armLRot = [-0.3, 0, 0.65];
    target.forearmLRot = [-0.7, 0, 0];
    target.armRRot = [-0.2, 0, -0.58];
    target.forearmRRot = [-0.55, 0, 0];
  } else if (state === 'victory') {
    const b = time * 7.8;
    const hop = Math.abs(Math.sin(b)) * 0.18;
    const pump = Math.sin(b);
    target.hipsPos = [Math.sin(b * 0.5) * 0.04, 0.88 + hop, 0];
    target.torsoRot = [-0.08, Math.sin(b * 0.5) * 0.22, Math.sin(b * 0.5) * 0.12];
    target.headRot = [-0.18, -Math.sin(b * 0.5) * 0.15, 0];
    target.armLRot = [-2.35 + pump * 0.42, 0, 0.44];
    target.forearmLRot = [-0.55 + pump * 0.3, 0, 0];
    target.armRRot = [-2.35 - pump * 0.42, 0, -0.44];
    target.forearmRRot = [-0.55 - pump * 0.3, 0, 0];
    target.legLRot = [Math.max(0, pump) * -0.42, 0, 0.12];
    target.shinLRot = [Math.max(0, pump) * 0.68, 0, 0];
    target.legRRot = [Math.max(0, -pump) * -0.42, 0, -0.12];
    target.shinRRot = [Math.max(0, -pump) * 0.68, 0, 0];
  } else if (state === 'hammer_slam') {
    const p = Math.max(0, Math.min(1, actionProgress));
    if (p < 0.28) {
      // Dramatic overhead windup: rear back, raise hammer sky-high!
      const u = Math.sin((p / 0.28) * (Math.PI / 2));
      target.hipsPos = [0, 0.92 + u * 0.14, -u * 0.12];
      target.hipsRot = [-u * 0.16, u * 0.18, 0];
      target.torsoRot = [-0.42 * u, -0.2 * u, 0];
      target.headRot = [0.22 * u, 0.12 * u, 0];
      target.armRRot = [-2.95 * u - 0.35 * (1 - u), -0.18, -0.18];
      target.forearmRRot = [-0.45 * u, 0, 0];
      target.armLRot = [-2.85 * u - 0.35 * (1 - u), 0.24, 0.22];
      target.forearmLRot = [-0.48 * u, 0, 0];
      target.legLRot = [-0.45 * u, 0, 0.12];
      target.shinLRot = [0.65 * u, 0, 0];
      target.legRRot = [0.42 * u, 0, -0.12];
      target.shinRRot = [0.35 * u, 0, 0];
    } else if (p < 0.5) {
      // Crushing downward slam into the earth!
      const u = (p - 0.28) / 0.22;
      const snap = u * u * (3 - 2 * u);
      target.hipsPos = [0, 1.06 - snap * 0.42, -0.12 + snap * 0.3];
      target.hipsRot = [-0.16 + snap * 0.44, 0.18 - snap * 0.24, 0];
      target.torsoRot = [-0.42 + snap * 1.12, -0.2 + snap * 0.26, 0];
      target.headRot = [0.22 - snap * 0.56, 0, 0];
      target.armRRot = [-2.95 + snap * 2.55, -0.16, -0.12];
      target.forearmRRot = [-0.45 + snap * 0.35, 0, 0];
      target.armLRot = [-2.85 + snap * 2.45, 0.22, 0.16];
      target.forearmLRot = [-0.48 + snap * 0.38, 0, 0];
      target.legLRot = [-0.45 - snap * 0.45, 0, 0.16];
      target.shinLRot = [0.65 + snap * 0.55, 0, 0];
      target.legRRot = [0.42 - snap * 0.65, 0, -0.16];
      target.shinRRot = [0.35 + snap * 0.72, 0, 0];
    } else {
      // Impact hold & spring recoil recovery
      const u = (p - 0.5) / 0.5;
      const r = u * u;
      target.hipsPos = [0, 0.64 + r * 0.26, 0.18 - r * 0.18];
      target.hipsRot = [0.28 * (1 - r), -0.06 * (1 - r), 0];
      target.torsoRot = [0.7 * (1 - r), 0.06 * (1 - r), 0];
      target.headRot = [-0.34 * (1 - r), 0, 0];
      target.armRRot = [-0.4 - r * 0.55, -0.16, -0.14];
      target.forearmRRot = [-0.1 - r * 0.45, 0, 0];
      target.armLRot = [-0.4 - r * 0.4, 0.22, 0.2];
      target.forearmLRot = [-0.1 - r * 0.62, 0, 0];
      target.legLRot = [-0.9 * (1 - r), 0, 0.14 * (1 - r)];
      target.shinLRot = [1.2 * (1 - r), 0, 0];
      target.legRRot = [-0.23 * (1 - r), 0, -0.14 * (1 - r)];
      target.shinRRot = [1.07 * (1 - r), 0, 0];
    }
  } else if (state === 'hammer_bounce') {
    const p = Math.max(0, Math.min(1, actionProgress));
    // Explosive 360-degree midair front-flip tuck holding the Shockwave Hammer!
    const spin = p * Math.PI * 2;
    target.hipsPos = [0, 1.02 + Math.sin(p * Math.PI) * 0.16, 0];
    target.hipsRot = [spin, 0.15 * Math.sin(p * Math.PI), 0];
    target.torsoRot = [0.42, 0.12, 0];
    target.headRot = [-0.32, 0, 0];
    target.legLRot = [-1.18, 0, 0.14];
    target.shinLRot = [1.45, 0, 0];
    target.legRRot = [-1.12, 0, -0.14];
    target.shinRRot = [1.42, 0, 0];
    target.armRRot = [-2.35, -0.22, -0.24];
    target.forearmRRot = [-0.55, 0, 0];
    target.armLRot = [-2.15, 0.3, 0.25];
    target.forearmLRot = [-0.62, 0, 0];
  } else if (state === 'blade_slash') {
    const p = Math.max(0, Math.min(1, actionProgress));
    // Dynamic wide horizontal-diagonal Infinity Blade lunge cleave!
    const swing = p < 0.24 ? -Math.sin((p / 0.24) * (Math.PI / 2)) : Math.sin(((p - 0.24) / 0.76) * (Math.PI / 2));
    const lunge = Math.sin(p * Math.PI);
    target.hipsPos = [0, 0.86 - lunge * 0.14, lunge * 0.22];
    target.hipsRot = [0.12 * lunge, swing * 0.58, 0];
    target.torsoRot = [0.34 * lunge, swing * 0.92, -swing * 0.18];
    target.headRot = [-0.22 * lunge, -swing * 0.55, 0];
    target.legLRot = [-0.58 * lunge, 0, 0.14];
    target.shinLRot = [0.76 * lunge, 0, 0];
    target.legRRot = [0.55 * lunge, 0, -0.14];
    target.shinRRot = [0.35 * lunge, 0, 0];
    target.armRRot = [-1.42 + swing * 0.48, -swing * 1.45, -0.82];
    target.forearmRRot = [-0.24, -0.2, 0];
    target.armLRot = [0.22, 0.25, 0.92];
    target.forearmLRot = [-0.55, 0, 0];
  } else if (state === 'shockwave_throw') {
    const p = Math.max(0, Math.min(1, actionProgress));
    // Crisp athletic overhand Shockwave Grenade throw!
    const cock = p < 0.35 ? Math.sin((p / 0.35) * (Math.PI / 2)) : Math.cos(((p - 0.35) / 0.65) * (Math.PI / 2));
    const snap = p >= 0.3 ? Math.sin(Math.min(1, (p - 0.3) / 0.4) * (Math.PI / 2)) : 0;
    target.hipsPos = [0, 0.88 - snap * 0.05, snap * 0.12];
    target.hipsRot = [0.06 * snap, -cock * 0.45 + snap * 0.38, 0];
    target.torsoRot = [-0.14 * cock + 0.28 * snap, -cock * 0.6 + snap * 0.52, 0];
    target.headRot = [-0.08, cock * 0.38 - snap * 0.3, 0];
    target.legLRot = [-0.42 * snap, 0, 0.1];
    target.shinLRot = [0.48 * snap, 0, 0];
    target.legRRot = [0.32 * snap, 0, -0.1];
    target.shinRRot = [0.2 * snap, 0, 0];
    target.armRRot = [p < 0.35 ? -2.75 * cock - 0.2 : -2.75 + snap * 1.65, -0.25 * cock, -0.18];
    target.forearmRRot = [-0.85 * cock * (1 - snap) - 0.12, 0, 0];
    target.armLRot = [-1.1 * (1 - snap * 0.4), 0.2, 0.42];
    target.forearmLRot = [-0.45, 0, 0];
  } else if (state === 'defeat') {
    target.hipsPos = [0, 0.24, 0];
    target.hipsRot = [-Math.PI / 2, 0, 0.14];
    target.armLRot = [0.15, 0, 0.82];
    target.armRRot = [-0.1, 0, -0.74];
    target.headRot = [0, 0.32, 0.2];
    target.shinLRot = [0.28, 0, 0];
  }

  // Bladed tactical Aim / Shoot / weapon carry override (smooth pulse instead of jittery sine)
  if (
    !unarmed &&
    (state === 'aim' || state === 'shoot' || !isPickaxe) &&
    state !== 'harvest' &&
    state !== 'victory' &&
    state !== 'defeat' &&
    state !== 'reload' &&
    state !== 'build' &&
    state !== 'boogie' &&
    state !== 'hammer_slam' &&
    state !== 'hammer_bounce' &&
    state !== 'blade_slash' &&
    state !== 'shockwave_throw' &&
    state !== 'mantle' &&
    state !== 'slide' &&
    !rig.glider.visible
  ) {
    if (state === 'aim' || state === 'shoot') {
      const kick = state === 'shoot' ? Math.max(0.03, shootPulse) * 0.16 : 0;
      target.torsoRot[1] = 0.22;
      target.torsoRot[0] += -kick * 0.28;
      target.headRot = [-aimPitch * 0.42 - kick * 0.14, -0.22, 0.08];
      target.armRRot = [-1.48 - aimPitch * 0.72 - kick, -0.1, -0.06];
      target.forearmRRot = [-0.14 - kick * 0.26, 0, 0];
      target.armLRot = [-1.26 - aimPitch * 0.72 - kick * 0.45, -0.48, 0.12];
      target.forearmLRot = [-0.34, 0, 0];
    } else if (
      !isPickaxe &&
      state !== 'sprint' &&
      state !== 'run' &&
      state !== 'walk' &&
      state !== 'idle'
    ) {
      target.armRRot = [-1.12, -0.14, -0.16];
      target.forearmRRot = [-0.42, 0, 0];
      target.armLRot = [-0.92, 0.28, 0.26];
      target.forearmLRot = [-0.68, -0.18, 0];
    }
  }

  // Smooth adaptive pose damping: fluid & alive on locomotion, crisp on combat actions
  const isActionAnim =
    state === 'hammer_slam' ||
    state === 'hammer_bounce' ||
    state === 'blade_slash' ||
    state === 'shockwave_throw';
  const isImmediate = !rig.poseInitialized || state === 'defeat' || state === 'hammer_bounce';
  const blendRate = isActionAnim
    ? 36
    : state === 'harvest' || state === 'shoot'
      ? 26
      : state === 'mantle'
        ? 22
        : state === 'land'
          ? 18
          : state === 'slide'
            ? 15
            : state === 'sprint' || state === 'run' || state === 'walk' || state === 'crouch' || state === 'idle'
              ? 11.5
              : 13;
  const alpha = isImmediate ? 1 : 1 - Math.exp(-blendRate * Math.min(0.05, Math.max(0.001, dt)));
  rig.poseInitialized = true;

  const dampVec = (cur: THREE.Vector3 | THREE.Euler, dst: [number, number, number]) => {
    cur.x += (dst[0] - cur.x) * alpha;
    cur.y += (dst[1] - cur.y) * alpha;
    cur.z += (dst[2] - cur.z) * alpha;
  };

  dampVec(rig.hips.position, target.hipsPos);
  dampVec(rig.hips.rotation, target.hipsRot);
  dampVec(rig.torso.rotation, target.torsoRot);
  dampVec(rig.head.rotation, target.headRot);
  dampVec(rig.armL.rotation, target.armLRot);
  dampVec(rig.forearmL.rotation, target.forearmLRot);
  dampVec(rig.armR.rotation, target.armRRot);
  dampVec(rig.forearmR.rotation, target.forearmRRot);
  dampVec(rig.legL.rotation, target.legLRot);
  dampVec(rig.shinL.rotation, target.shinLRot);
  dampVec(rig.legR.rotation, target.legRRot);
  dampVec(rig.shinR.rotation, target.shinRRot);
}

function animateEmotePose(rig: CharacterRig, emoteId: EmoteId, time: number): void {
  if (emoteId === 'default_dance') {
    // Iconic rhythmic groove: bounce, clap, hip sway, alternating kick
    const beat = time * 6.4;
    const step = Math.sin(beat);
    const step2 = Math.sin(beat * 0.5);
    const bounce = Math.abs(Math.sin(beat)) * 0.1;
    const clapPhase = ((time * 2.05) % 4) < 1.1;

    rig.hips.position.set(step2 * 0.07, 0.87 + bounce, 0);
    rig.hips.rotation.y = step2 * 0.34;
    rig.torso.rotation.y = -step2 * 0.28;
    rig.torso.rotation.z = step * 0.09;
    rig.torso.rotation.x = 0.06 + Math.abs(step) * 0.06;
    rig.head.rotation.z = -step2 * 0.14;
    rig.head.rotation.x = Math.sin(beat) * 0.09;

    if (clapPhase) {
      // Classic snappy front clap
      const clap = Math.pow(Math.abs(Math.sin(beat * 1.5)), 0.55);
      rig.armL.rotation.set(-1.35, -0.3 - clap * 0.35, 0.18);
      rig.forearmL.rotation.set(-0.9, 0.55, 0);
      rig.armR.rotation.set(-1.35, 0.3 + clap * 0.35, -0.18);
      rig.forearmR.rotation.set(-0.9, -0.55, 0);
    } else {
      // Alternating arm swing + shoulder shimmy
      rig.armL.rotation.set(-0.95 + step * 0.65, 0.15, 0.55 + Math.abs(step2) * 0.25);
      rig.forearmL.rotation.set(-1.1 + step2 * 0.3, 0, 0);
      rig.armR.rotation.set(-0.95 - step * 0.65, -0.15, -0.55 - Math.abs(step2) * 0.25);
      rig.forearmR.rotation.set(-1.1 - step2 * 0.3, 0, 0);
    }

    rig.legL.rotation.set(Math.max(0, step2) * 0.48 - 0.1, 0, 0.08);
    rig.shinL.rotation.set(Math.max(0, -step2) * 0.55 + 0.15, 0, 0);
    rig.legR.rotation.set(Math.max(0, -step2) * 0.48 - 0.1, 0, -0.08);
    rig.shinR.rotation.set(Math.max(0, step2) * 0.55 + 0.15, 0, 0);
  } else if (emoteId === 'floss') {
    // Crisp side-to-side hip sway with stiff swinging arms passing front and back
    const f = Math.sin(time * 8.6);
    const frontBack = Math.cos(time * 8.6);

    rig.hips.position.set(f * 0.16, 0.89 + Math.abs(frontBack) * 0.04, 0);
    rig.hips.rotation.z = -f * 0.18;
    rig.torso.rotation.z = f * 0.2;
    rig.torso.rotation.y = f * 0.18;
    rig.head.rotation.z = -f * 0.12;

    // Both arms swing stiffly in unison across body
    const swingZ = f * 0.95;
    const passFront = frontBack > 0 ? -0.46 : 0.38;
    rig.armL.rotation.set(passFront, f * 0.15, swingZ + 0.15);
    rig.forearmL.rotation.set(-0.18, 0, 0);
    rig.armR.rotation.set(passFront, f * 0.15, swingZ - 0.15);
    rig.forearmR.rotation.set(-0.18, 0, 0);

    rig.legL.rotation.set(-0.08, 0, -f * 0.1 + 0.12);
    rig.legR.rotation.set(-0.08, 0, -f * 0.1 - 0.12);
    rig.shinL.rotation.set(0.16, 0, 0);
    rig.shinR.rotation.set(0.16, 0, 0);
  } else if (emoteId === 'wave') {
    // Friendly high wave with right hand + left hand on hip
    const w = Math.sin(time * 9.5);
    const nod = Math.sin(time * 3.8);
    rig.hips.position.set(nod * 0.03, 0.9 + Math.abs(nod) * 0.025, 0);
    rig.torso.rotation.z = -0.06 + nod * 0.04;
    rig.head.rotation.z = 0.12 + nod * 0.06;
    rig.head.rotation.x = -0.06;

    // Right arm raised high waving side to side
    rig.armR.rotation.set(-2.65, 0, -0.35 + w * 0.24);
    rig.forearmR.rotation.set(-0.2, 0, w * 0.55);

    // Left arm casually on hip
    rig.armL.rotation.set(0.1, 0.25, 0.78);
    rig.forearmL.rotation.set(-1.35, -0.4, 0);
  } else if (emoteId === 'orange_justice') {
    // High-energy stomping stance + big sweeping alternating arms
    const b = time * 8.2;
    const s = Math.sin(b);
    const c = Math.cos(b);
    const bounce = Math.abs(s) * 0.14;

    rig.hips.position.set(c * 0.08, 0.8 + bounce, 0);
    rig.torso.rotation.x = -0.22 + s * 0.24;
    rig.torso.rotation.y = c * 0.4;
    rig.torso.rotation.z = s * 0.16;
    rig.head.rotation.x = -0.1 - s * 0.16;

    rig.armL.rotation.set(-1.35 + c * 1.15, 0.2, 0.72 + s * 0.42);
    rig.forearmL.rotation.set(-0.85, 0, 0);
    rig.armR.rotation.set(-1.35 - c * 1.15, -0.2, -0.72 + s * 0.42);
    rig.forearmR.rotation.set(-0.85, 0, 0);

    // Wide knee bends & alternating stomps
    rig.legL.rotation.set(-0.35 + Math.max(0, s) * 0.65, 0, 0.26);
    rig.shinL.rotation.set(0.55 + Math.max(0, -s) * 0.55, 0, 0);
    rig.legR.rotation.set(-0.35 + Math.max(0, -s) * 0.65, 0, -0.26);
    rig.shinR.rotation.set(0.55 + Math.max(0, s) * 0.55, 0, 0);
  } else if (emoteId === 'dab') {
    // Snappy Infinite Dab flipping left & right on beat
    const flip = Math.floor(time * 2.2) % 2 === 0 ? 1 : -1;
    const pulse = Math.abs(Math.sin(time * 6.9));
    const snap = Math.min(1, pulse * 2.4);

    rig.hips.position.set(flip * -0.06, 0.83 + (1 - snap) * 0.06, 0);
    rig.torso.rotation.x = 0.28 * snap;
    rig.torso.rotation.z = flip * -0.24 * snap;
    rig.torso.rotation.y = flip * 0.32 * snap;
    rig.head.rotation.x = 0.5 * snap;
    rig.head.rotation.y = flip * -0.58 * snap;

    if (flip === 1) {
      // Right arm tucked across face, left arm extended straight out/up
      rig.armR.rotation.set(-1.55, 1.05, -0.2);
      rig.forearmR.rotation.set(-1.45, 0.35, 0);
      rig.armL.rotation.set(-2.25, -0.15, 0.98);
      rig.forearmL.rotation.set(-0.08, 0, 0);
    } else {
      rig.armL.rotation.set(-1.55, -1.05, 0.2);
      rig.forearmL.rotation.set(-1.45, -0.35, 0);
      rig.armR.rotation.set(-2.25, 0.15, -0.98);
      rig.forearmR.rotation.set(-0.08, 0, 0);
    }

    rig.legL.rotation.set(-0.22, 0, 0.22);
    rig.shinL.rotation.set(0.38, 0, 0);
    rig.legR.rotation.set(-0.22, 0, -0.22);
    rig.shinR.rotation.set(0.38, 0, 0);
  } else if (emoteId === 'robot') {
    // Quantized mechanical step animation
    const q = Math.floor(time * 5.2);
    const phase = q % 4;

    rig.hips.position.set(0, 0.88 + (q % 2) * 0.04, 0);
    rig.torso.rotation.y = phase === 1 ? 0.38 : phase === 3 ? -0.38 : 0;
    rig.torso.rotation.x = phase === 2 ? 0.16 : 0;
    rig.head.rotation.y = phase === 0 ? -0.42 : phase === 2 ? 0.42 : 0;
    rig.head.rotation.z = (q % 2 === 0 ? 1 : -1) * 0.14;

    // Stiff 90-degree forearm locks alternating up/down
    const leftUp = q % 2 === 0;
    rig.armL.rotation.set(leftUp ? -1.45 : -0.35, 0, leftUp ? 0.22 : 0.45);
    rig.forearmL.rotation.set(-1.45, 0, 0);
    rig.armR.rotation.set(leftUp ? -0.35 : -1.45, 0, leftUp ? -0.45 : -0.22);
    rig.forearmR.rotation.set(-1.45, 0, 0);

    rig.legL.rotation.set(leftUp ? -0.32 : 0.18, 0, 0.1);
    rig.shinL.rotation.set(leftUp ? 0.48 : 0.08, 0, 0);
    rig.legR.rotation.set(leftUp ? 0.18 : -0.32, 0, -0.1);
    rig.shinR.rotation.set(leftUp ? 0.08 : 0.48, 0, 0);
  } else if (emoteId === 'take_the_l') {
    // Classic high-knee hop skip with L-hand raised to forehead
    const t = time * 8.2;
    const hop = Math.abs(Math.sin(t));
    const stepL = Math.sin(t) >= 0;

    rig.hips.position.set(Math.sin(t) * 0.07, 0.85 + hop * 0.12, 0);
    rig.torso.rotation.set(-0.08, Math.sin(t) * 0.18, Math.sin(t) * -0.12);
    rig.head.rotation.set(0.04, Math.sin(t) * -0.15, Math.sin(t) * 0.12);

    // Right arm up at forehead making the L sign, left arm loose out for balance
    rig.armR.rotation.set(-2.35, -0.25, -0.32);
    rig.forearmR.rotation.set(-1.1, 0.45, 0);
    rig.armL.rotation.set(-0.45 + Math.sin(t) * 0.35, 0, 0.52);
    rig.forearmL.rotation.set(-0.55, 0, 0);

    // Alternating high-knee skips
    rig.legL.rotation.set(stepL ? -1.05 : 0.25, 0, 0.08);
    rig.shinL.rotation.set(stepL ? 1.15 : 0.12, 0, 0);
    rig.legR.rotation.set(stepL ? 0.25 : -1.05, 0, -0.08);
    rig.shinR.rotation.set(stepL ? 0.12 : 1.15, 0, 0);
  } else if (emoteId === 'hype') {
    // Fast bouncy shoot-dance kick and arm pump
    const t = time * 9.0;
    const kick = Math.max(0, Math.sin(t));
    const side = Math.floor(time * 2.0) % 2 === 0 ? 1 : -1;

    rig.hips.position.set(side * -0.05, 0.82 + kick * 0.12, 0);
    rig.torso.rotation.set(0.18 * kick, side * -0.22, side * 0.18 * kick);
    rig.head.rotation.set(-0.12 * kick, side * 0.2, side * -0.1);

    if (side === 1) {
      rig.armR.rotation.set(-1.55 - kick * 0.65, 0.1, -0.42);
      rig.forearmR.rotation.set(-0.45, 0, 0);
      rig.armL.rotation.set(-0.55 + kick * 0.4, 0, 0.65);
      rig.forearmL.rotation.set(-1.1, 0, 0);
      rig.legR.rotation.set(-0.95 * kick, 0, -0.22);
      rig.shinR.rotation.set(0.42 * kick, 0, 0);
      rig.legL.rotation.set(-0.22, 0, 0.14);
      rig.shinL.rotation.set(0.38, 0, 0);
    } else {
      rig.armL.rotation.set(-1.55 - kick * 0.65, -0.1, 0.42);
      rig.forearmL.rotation.set(-0.45, 0, 0);
      rig.armR.rotation.set(-0.55 + kick * 0.4, 0, -0.65);
      rig.forearmR.rotation.set(-1.1, 0, 0);
      rig.legL.rotation.set(-0.95 * kick, 0, 0.22);
      rig.shinL.rotation.set(0.42 * kick, 0, 0);
      rig.legR.rotation.set(-0.22, 0, -0.14);
      rig.shinR.rotation.set(0.38, 0, 0);
    }
  } else if (emoteId === 'best_mates') {
    // Sweeping synchronized double-arm bounce march
    const t = time * 6.8;
    const bounce = Math.abs(Math.sin(t));
    const swing = Math.sin(t * 0.5);

    rig.hips.position.set(swing * 0.12, 0.8 + bounce * 0.14, 0);
    rig.torso.rotation.set(-0.18, swing * 0.22, swing * -0.18);
    rig.head.rotation.set(0.1 + bounce * 0.08, swing * -0.18, 0);

    rig.armL.rotation.set(-1.15 - Math.cos(t) * 0.65, 0.18, 0.55 + Math.abs(swing) * 0.25);
    rig.forearmL.rotation.set(-1.05, 0, 0);
    rig.armR.rotation.set(-1.15 - Math.cos(t) * 0.65, -0.18, -0.55 - Math.abs(swing) * 0.25);
    rig.forearmR.rotation.set(-1.05, 0, 0);

    rig.legL.rotation.set(-0.55 - Math.max(0, swing) * 0.45, 0, 0.24);
    rig.shinL.rotation.set(0.72 + Math.max(0, swing) * 0.42, 0, 0);
    rig.legR.rotation.set(-0.55 - Math.max(0, -swing) * 0.45, 0, -0.24);
    rig.shinR.rotation.set(0.72 + Math.max(0, -swing) * 0.42, 0, 0);
  } else if (emoteId === 'salute') {
    // Crisp military salute with gentle proud idle breath
    const breath = Math.sin(time * 2.4);
    rig.hips.position.set(0, 0.9 + breath * 0.015, 0);
    rig.torso.rotation.set(-0.04, 0, 0);
    rig.head.rotation.set(-0.06, 0, 0);

    // Right arm crisp brow salute, left arm straight at attention
    rig.armR.rotation.set(-2.05, -0.45, -0.58);
    rig.forearmR.rotation.set(-1.42, 0.35, 0);
    rig.armL.rotation.set(0.05, 0, 0.14);
    rig.forearmL.rotation.set(-0.08, 0, 0);

    rig.legL.rotation.set(0, 0, 0.04);
    rig.shinL.rotation.set(0.04, 0, 0);
    rig.legR.rotation.set(0, 0, -0.04);
    rig.shinR.rotation.set(0.04, 0, 0);
  } else if (emoteId === 'griddy') {
    // Iconic The Griddy: bouncy heel-tap strut + low hip swings alternating with eye-goggle "binos"!
    const t = time * 8.4;
    const bounce = Math.abs(Math.sin(t * 2)) * 0.075;
    const step = Math.sin(t);
    const binosPhase = (time % 2.4) > 1.55;

    rig.hips.position.set(step * 0.06, 0.85 + bounce, 0);
    rig.hips.rotation.y = step * 0.16;
    rig.torso.rotation.set(0.14 + Math.abs(step) * 0.06, -step * 0.18, step * 0.07);
    rig.head.rotation.set(0.08 + Math.sin(t * 2) * 0.1, step * 0.12, 0);

    if (binosPhase) {
      // Hands raised up to eyes like "bino" goggles while heels tap!
      rig.armL.rotation.set(-1.75, -0.32, 0.25);
      rig.forearmL.rotation.set(-1.55, 0.45, 0);
      rig.armR.rotation.set(-1.75, 0.32, -0.25);
      rig.forearmR.rotation.set(-1.55, -0.45, 0);
    } else {
      // Crisp Griddy alternating low arm swing front-to-back past hips
      rig.armL.rotation.set(step * 0.95 - 0.18, 0.1, 0.36);
      rig.forearmL.rotation.set(-0.75 + Math.abs(step) * 0.25, 0, 0);
      rig.armR.rotation.set(-step * 0.95 - 0.18, -0.1, -0.36);
      rig.forearmR.rotation.set(-0.75 + Math.abs(step) * 0.25, 0, 0);
    }

    // Alternating brisk heel kicks forward
    rig.legL.rotation.set(Math.max(0, step) * -0.82 + 0.1, 0, 0.1);
    rig.shinL.rotation.set(Math.max(0, -step) * 0.7 + 0.18, 0, 0);
    rig.legR.rotation.set(Math.max(0, -step) * -0.82 + 0.1, 0, -0.1);
    rig.shinR.rotation.set(Math.max(0, step) * 0.7 + 0.18, 0, 0);
  } else if (emoteId === 'billy_bounce') {
    // Springy Billy Bounce hip-hop double bounce + forward heel pop + flapping chest arms
    const t = time * 8.0;
    const dbl = Math.abs(Math.sin(t));
    const side = Math.sin(t * 0.5);

    rig.hips.position.set(side * 0.08, 0.77 + dbl * 0.14, 0);
    rig.hips.rotation.z = side * -0.1;
    rig.torso.rotation.set(0.2 - dbl * 0.1, side * 0.22, side * 0.08);
    rig.head.rotation.set(-0.14 + dbl * 0.12, -side * 0.12, side * -0.1);

    rig.armL.rotation.set(-0.85 - dbl * 0.45, 0.2, 0.68 + dbl * 0.32);
    rig.forearmL.rotation.set(-1.1 + dbl * 0.35, -0.35, 0);
    rig.armR.rotation.set(-0.85 - dbl * 0.45, -0.2, -0.68 - dbl * 0.32);
    rig.forearmR.rotation.set(-1.1 + dbl * 0.35, 0.35, 0);

    rig.legL.rotation.set(-0.55 - Math.max(0, side) * 0.42, 0, 0.18);
    rig.shinL.rotation.set(0.85 - Math.max(0, side) * 0.35, 0, 0);
    rig.legR.rotation.set(-0.55 - Math.max(0, -side) * 0.42, 0, -0.18);
    rig.shinR.rotation.set(0.85 - Math.max(0, -side) * 0.35, 0, 0);
  } else if (emoteId === 'laugh_it_up') {
    // Hysterical Donkey Laugh: head thrown back laughing, belly clutch + thigh slap!
    const t = time * 11.5;
    const shake = Math.sin(t);
    const lunge = Math.sin(time * 4.2);

    rig.hips.position.set(0, 0.84 + Math.abs(lunge) * 0.05, -0.04);
    rig.torso.rotation.set(-0.28 + lunge * 0.18, shake * 0.1, shake * 0.06);
    rig.head.rotation.set(-0.46 + Math.sin(t * 1.4) * 0.14, shake * 0.22, shake * 0.14);

    // Left arm clutches stomach, right arm slaps thigh / points skyward on laugh peaks
    rig.armL.rotation.set(-0.95, -0.42, 0.28);
    rig.forearmL.rotation.set(-1.45, 0.55, 0);
    rig.armR.rotation.set(-0.65 - Math.max(0, lunge) * 0.85, 0.15, -0.42 + shake * 0.18);
    rig.forearmR.rotation.set(-0.9 + Math.max(0, -lunge) * 0.4, 0, 0);

    // Staggered knee stomp
    rig.legL.rotation.set(-0.32 + Math.max(0, lunge) * 0.28, 0, 0.14);
    rig.shinL.rotation.set(0.45, 0, 0);
    rig.legR.rotation.set(-0.18 + Math.max(0, -lunge) * 0.28, 0, -0.14);
    rig.shinR.rotation.set(0.28, 0, 0);
  } else if (emoteId === 'boogie_down') {
    // Classic 70s Boogie Down alternating sky-high diagonal finger points & groovy hip pops
    const b = time * 7.8;
    const s = Math.sin(b);
    const c = Math.cos(b);
    const leftLead = Math.sin(b * 0.5) >= 0;

    rig.hips.position.set(c * 0.09, 0.84 + Math.abs(s) * 0.11, 0);
    rig.hips.rotation.set(0.05, s * 0.3, -c * 0.12);
    rig.torso.rotation.set(-0.08 + Math.abs(c) * 0.08, -s * 0.26, c * 0.14);
    rig.head.rotation.set(Math.sin(b * 2) * 0.1, s * 0.2, -c * 0.14);

    if (leftLead) {
      rig.armR.rotation.set(-2.45 + Math.sin(b * 2) * 0.22, -0.12, -0.36 + c * 0.16);
      rig.forearmR.rotation.set(-0.2, 0, 0);
      rig.armL.rotation.set(0.14, 0.3, 0.82 + s * 0.14);
      rig.forearmL.rotation.set(-1.38, -0.35, 0);
    } else {
      rig.armL.rotation.set(-2.45 + Math.sin(b * 2) * 0.22, 0.12, 0.36 + c * 0.16);
      rig.forearmL.rotation.set(-0.2, 0, 0);
      rig.armR.rotation.set(0.14, -0.3, -0.82 + s * 0.14);
      rig.forearmR.rotation.set(-1.38, 0.35, 0);
    }

    rig.legL.rotation.set(-0.22 + Math.max(0, s) * 0.45, 0, 0.14);
    rig.shinL.rotation.set(0.3 + Math.max(0, -s) * 0.38, 0, 0);
    rig.legR.rotation.set(-0.22 + Math.max(0, -s) * 0.45, 0, -0.14);
    rig.shinR.rotation.set(0.3 + Math.max(0, s) * 0.38, 0, 0);
  } else if (emoteId === 'scenario') {
    // High-energy rhythmic knee-bounce + alternating palm-swipe chest wave
    const b = time * 8.6;
    const step = Math.sin(b);
    const bounce = Math.abs(Math.sin(b));
    const alt = Math.sin(b * 0.5);

    rig.hips.position.set(alt * 0.08, 0.8 + bounce * 0.12, 0);
    rig.hips.rotation.set(0.06, alt * 0.24, -alt * 0.1);
    rig.torso.rotation.set(0.14 - bounce * 0.08, -alt * 0.22, alt * 0.1);
    rig.head.rotation.set(-0.08 + bounce * 0.12, alt * 0.22, -alt * 0.08);

    rig.armL.rotation.set(-1.15 + Math.max(0, step) * 0.55, -0.35 + alt * 0.3, 0.52);
    rig.forearmL.rotation.set(-1.1 + step * 0.35, 0.25, 0);
    rig.armR.rotation.set(-1.15 + Math.max(0, -step) * 0.55, 0.35 + alt * 0.3, -0.52);
    rig.forearmR.rotation.set(-1.1 - step * 0.35, -0.25, 0);

    rig.legL.rotation.set(-0.36 + Math.max(0, alt) * 0.48, 0, 0.14);
    rig.shinL.rotation.set(0.56 - Math.max(0, alt) * 0.2, 0, 0);
    rig.legR.rotation.set(-0.36 + Math.max(0, -alt) * 0.48, 0, -0.14);
    rig.shinR.rotation.set(0.56 - Math.max(0, -alt) * 0.2, 0, 0);
  } else if (emoteId === 'electro_shuffle') {
    // Crisp side-stepping shuffle with sweeping diagonal arms & snappy torso twist
    const b = time * 8.2;
    const sw = Math.sin(b * 0.5);
    const kick = Math.sin(b);

    rig.hips.position.set(sw * 0.14, 0.85 + Math.abs(kick) * 0.1, 0);
    rig.hips.rotation.set(0.04, -sw * 0.42, sw * 0.14);
    rig.torso.rotation.set(0.06, sw * 0.38, -sw * 0.16);
    rig.head.rotation.set(0.04 * Math.cos(b), -sw * 0.25, sw * 0.1);

    rig.armL.rotation.set(-1.35 + kick * 0.65, 0.25, 0.88 + sw * 0.25);
    rig.forearmL.rotation.set(-0.65 + sw * 0.35, 0, 0);
    rig.armR.rotation.set(-1.35 - kick * 0.65, -0.25, -0.88 + sw * 0.25);
    rig.forearmR.rotation.set(-0.65 - sw * 0.35, 0, 0);

    rig.legL.rotation.set(-0.2 + kick * 0.52, 0, 0.22 + sw * 0.14);
    rig.shinL.rotation.set(0.28 + Math.max(0, -kick) * 0.46, 0, 0);
    rig.legR.rotation.set(-0.2 - kick * 0.52, 0, -0.22 + sw * 0.14);
    rig.shinR.rotation.set(0.28 + Math.max(0, kick) * 0.46, 0, 0);
  } else if (emoteId === 'fresh') {
    // Smooth wide-swing side sway with relaxed bent elbows & finger snaps
    const b = time * 6.4;
    const sway = Math.sin(b);
    const bounce = Math.abs(Math.cos(b));

    rig.hips.position.set(sway * 0.11, 0.84 + bounce * 0.08, 0);
    rig.hips.rotation.set(0, sway * 0.24, -sway * 0.08);
    rig.torso.rotation.set(-0.04, -sway * 0.3, sway * 0.14);
    rig.head.rotation.set(0.04, -sway * 0.26, sway * 0.16);

    rig.armL.rotation.set(-0.55, 0.1, 0.86 + sway * 0.32);
    rig.forearmL.rotation.set(-1.25 + sway * 0.25, 0.2, 0);
    rig.armR.rotation.set(-0.55, -0.1, -0.86 + sway * 0.32);
    rig.forearmR.rotation.set(-1.25 - sway * 0.25, -0.2, 0);

    rig.legL.rotation.set(-0.14, 0, 0.18 + Math.max(0, sway) * 0.22);
    rig.shinL.rotation.set(0.24 + bounce * 0.14, 0, 0);
    rig.legR.rotation.set(-0.14, 0, -0.18 - Math.max(0, -sway) * 0.22);
    rig.shinR.rotation.set(0.24 + bounce * 0.14, 0, 0);
  } else if (emoteId === 't_pose') {
    // Iconic unbothered stone-still T-Pose with microscopic float
    const hover = Math.sin(time * 2.1) * 0.015;
    rig.hips.position.set(0, 0.9 + hover, 0);
    rig.hips.rotation.set(0, 0, 0);
    rig.torso.rotation.set(0, 0, 0);
    rig.head.rotation.set(0, 0, 0);
    rig.armL.rotation.set(0, 0, Math.PI * 0.5);
    rig.forearmL.rotation.set(0, 0, 0);
    rig.armR.rotation.set(0, 0, -Math.PI * 0.5);
    rig.forearmR.rotation.set(0, 0, 0);
    rig.legL.rotation.set(0, 0, 0.03);
    rig.shinL.rotation.set(0, 0, 0);
    rig.legR.rotation.set(0, 0, -0.03);
    rig.shinR.rotation.set(0, 0, 0);
  }
}

/**
 * Applies a selectable looping idle pose on the lobby pedestal without overriding emotes.
 */
export function applyLobbyIdlePose(rig: CharacterRig, poseId: LobbyPoseId, time: number): void {
  const breathe = Math.sin(time * 2.2);
  rig.hips.position.set(0, 0.9 + breathe * 0.012, 0);
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.armL.rotation.set(0, 0, 0.1);
  rig.forearmL.rotation.set(-0.2, 0, 0);
  rig.armR.rotation.set(0, 0, -0.1);
  rig.forearmR.rotation.set(-0.2, 0, 0);
  rig.legL.rotation.set(0, 0, 0.05);
  rig.shinL.rotation.set(0.05, 0, 0);
  rig.legR.rotation.set(0, 0, -0.05);
  rig.shinR.rotation.set(0.05, 0, 0);

  if (poseId === 'heroic') {
    rig.torso.rotation.set(-0.04 + breathe * 0.02, 0.08, 0);
    rig.head.rotation.set(-0.03, -0.08, 0.02);
    rig.armL.rotation.set(0.18, 0.35, 0.68);
    rig.forearmL.rotation.set(-1.35, -0.45, 0);
    rig.armR.rotation.set(0.18, -0.35, -0.68);
    rig.forearmR.rotation.set(-1.35, 0.45, 0);
    rig.legL.rotation.set(-0.05, 0.08, 0.12);
    rig.legR.rotation.set(0.05, -0.08, -0.12);
  } else if (poseId === 'relaxed') {
    const sway = Math.sin(time * 1.4) * 0.03;
    rig.hips.position.set(0.04 + sway, 0.89 + breathe * 0.01, 0);
    rig.hips.rotation.set(0, -0.14, 0.06);
    rig.torso.rotation.set(0.02, 0.14, -0.06);
    rig.head.rotation.set(0.04, -0.06 + Math.sin(time * 0.9) * 0.08, 0.04);
    rig.armL.rotation.set(0.08, 0.15, 0.18);
    rig.forearmL.rotation.set(-0.35, 0, 0);
    rig.armR.rotation.set(0.12, -0.25, -0.48);
    rig.forearmR.rotation.set(-1.15, 0.3, 0);
    rig.legL.rotation.set(-0.08, 0.06, 0.06);
    rig.shinL.rotation.set(0.12, 0, 0);
    rig.legR.rotation.set(0.04, -0.06, -0.1);
  } else if (poseId === 'tactical') {
    rig.hips.position.set(0, 0.83 + breathe * 0.015, 0);
    rig.hips.rotation.set(0.06, 0.22, 0);
    rig.torso.rotation.set(0.12, -0.2, 0);
    rig.head.rotation.set(-0.1, 0.12, 0);
    rig.armL.rotation.set(-0.78, -0.32, 0.22);
    rig.forearmL.rotation.set(-1.05, 0.3, 0);
    rig.armR.rotation.set(-0.62, 0.2, -0.25);
    rig.forearmR.rotation.set(-1.18, -0.2, 0);
    rig.legL.rotation.set(-0.28, 0.08, 0.14);
    rig.shinL.rotation.set(0.42, 0, 0);
    rig.legR.rotation.set(0.14, -0.1, -0.14);
    rig.shinR.rotation.set(0.24, 0, 0);
  } else if (poseId === 'flex') {
    const pump = Math.sin(time * 3.0) * 0.06;
    rig.torso.rotation.set(-0.08, 0, 0);
    rig.head.rotation.set(-0.04, Math.sin(time * 1.1) * 0.1, 0);
    rig.armL.rotation.set(-0.12, 0.05, 1.48 + pump);
    rig.forearmL.rotation.set(-0.15, 0, 1.72 + pump);
    rig.armR.rotation.set(-0.12, -0.05, -1.48 - pump);
    rig.forearmR.rotation.set(-0.15, 0, -1.72 - pump);
    rig.legL.rotation.set(-0.06, 0.12, 0.14);
    rig.legR.rotation.set(-0.06, -0.12, -0.14);
  } else if (poseId === 'arms_crossed') {
    rig.torso.rotation.set(-0.05 + breathe * 0.015, -0.1, 0);
    rig.head.rotation.set(0.03, 0.12, -0.04);
    rig.armL.rotation.set(-0.95, -0.42, 0.34);
    rig.forearmL.rotation.set(-1.45, 0.85, 0.15);
    rig.armR.rotation.set(-0.88, 0.48, -0.34);
    rig.forearmR.rotation.set(-1.4, -0.82, -0.15);
    rig.legL.rotation.set(-0.04, 0.08, 0.12);
    rig.legR.rotation.set(0.04, -0.08, -0.12);
  } else if (poseId === 'wave_ready') {
    const w = Math.sin(time * 6.0);
    rig.torso.rotation.set(0, -0.08, 0.04);
    rig.head.rotation.set(-0.04, 0.08, -0.05);
    rig.armL.rotation.set(0.16, 0.28, 0.55);
    rig.forearmL.rotation.set(-1.25, -0.35, 0);
    rig.armR.rotation.set(-2.35, -0.2, -0.42 + w * 0.24);
    rig.forearmR.rotation.set(-0.25 + w * 0.18, 0, -w * 0.22);
    rig.legL.rotation.set(-0.05, 0.06, 0.08);
    rig.legR.rotation.set(0.03, -0.06, -0.1);
  }
}

export function createWeaponModel(
  weaponId: WeaponId,
  rarity: Rarity = 'common',
  pickaxeStyle: PickaxeStyleId = 'default'
): THREE.Group {
  const g = new THREE.Group();
  const darkMetal = ps1Mat(0x262930);
  const steelMat = ps1Mat(0x7d8594);
  const woodMat = ps1Mat(0x7c4a26);
  const scarTan = ps1Mat(0xd6a64c);
  const rarityMat = ps1Mat(RARITY_COLORS[rarity]);

  if (weaponId === 'pickaxe') {
    const style = PICKAXE_STYLES.find((p) => p.id === pickaxeStyle) ?? PICKAXE_STYLES[0];
    const shaftMat = ps1Mat(style.shaftColor);
    const headMat = ps1Mat(style.headColor);
    const accMat = ps1Mat(style.accentColor);
    const pick = new THREE.Group();
    // +Z rotation inside handSocket tilts +Y shaft out toward -X (viewer's right) and upward
    pick.rotation.set(0.18, 0, 0.62);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.025, 1.16, 6), shaftMat);
    shaft.position.y = 0.24;
    pick.add(shaft);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.24, 6), accMat);
    grip.position.y = -0.16;
    pick.add(grip);

    if (pickaxeStyle === 'reaper_scythe') {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.18), accMat);
      collar.position.y = 0.8;
      pick.add(collar);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.64), headMat);
      blade.position.set(0, 0.78, 0.34);
      blade.rotation.x = 0.28;
      pick.add(blade);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 4), accMat);
      tip.rotation.x = Math.PI * 0.75;
      tip.position.set(0, 0.65, 0.68);
      pick.add(tip);
    } else if (pickaxeStyle === 'volt_breaker' || pickaxeStyle === 'rift_cleaver') {
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), accMat);
      core.position.y = 0.8;
      pick.add(core);
      const bladeF = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.42), headMat);
      bladeF.position.set(0, 0.8, 0.22);
      pick.add(bladeF);
      const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.28), headMat);
      bladeB.position.set(0, 0.8, -0.18);
      pick.add(bladeB);
    } else {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.16), accMat);
      collar.position.y = 0.8;
      pick.add(collar);
      const frontBlade = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.38, 4), headMat);
      frontBlade.rotation.x = Math.PI / 2;
      frontBlade.position.set(0, 0.8, 0.22);
      pick.add(frontBlade);
      const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 4), headMat);
      backSpike.rotation.x = -Math.PI / 2;
      backSpike.position.set(0, 0.8, -0.17);
      pick.add(backSpike);
    }

    g.add(pick);
    return g;
  }

  g.scale.setScalar(1.1);

  // Firearms built along +Z barrel forward, +Y top
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.15, 0.075), darkMetal);
  grip.position.set(0, -0.07, -0.03);
  grip.rotation.x = 0.22;
  g.add(grip);

  if (weaponId === 'pistol' || weaponId === 'revolver') {
    const isRevolver = weaponId === 'revolver';
    const bodyCol = isRevolver ? steelMat : rarity === 'epic' || rarity === 'legendary' ? steelMat : darkMetal;
    if (isRevolver) {
      // Classic cowboy revolver: wood grip, revolving cylinder drum, long ventilated barrel
      grip.material = woodMat;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.08, 0.24), bodyCol);
      frame.position.set(0, 0.035, 0.05);
      g.add(frame);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.09, 7), darkMetal);
      cyl.rotation.x = Math.PI / 2;
      cyl.position.set(0, 0.055, 0.08);
      g.add(cyl);
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.055, 0.28), bodyCol);
      barrel.position.set(0, 0.06, 0.28);
      g.add(barrel);
      return g;
    }
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.085, 0.32), bodyCol);
    slide.position.set(0, 0.035, 0.08);
    g.add(slide);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, 0.27);
    g.add(barrel);
    return g;
  }

  if (weaponId === 'smg' || weaponId === 'suppressed_smg') {
    const isSupp = weaponId === 'suppressed_smg';
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.34), isSupp ? ps1Mat(0x1f2937) : darkMetal);
    body.position.set(0, 0.035, 0.09);
    g.add(body);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.055), steelMat);
    mag.position.set(0, -0.09, 0.14);
    mag.rotation.x = -0.18;
    g.add(mag);
    if (isSupp) {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.16), darkMetal);
      stock.position.set(0, 0.02, -0.14);
      g.add(stock);
      const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.26, 7), ps1Mat(0x111827));
      suppressor.rotation.x = Math.PI / 2;
      suppressor.position.set(0, 0.05, 0.39);
      g.add(suppressor);
    } else {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 6), steelMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.05, 0.35);
      g.add(barrel);
    }
    return g;
  }

  if (weaponId === 'minigun') {
    // Underslung heavy rotary Minigun with side ammo drum & 4-barrel cluster
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.34), darkMetal);
    housing.position.set(0, 0.02, 0.1);
    g.add(housing);
    const topHandle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.18), steelMat);
    topHandle.position.set(0, 0.13, 0.04);
    g.add(topHandle);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 8), ps1Mat(0x3f4a32));
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0.08, -0.04, 0.14);
    g.add(drum);
    const barrelRing = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 7), rarityMat);
    barrelRing.rotation.x = Math.PI / 2;
    barrelRing.position.set(0, 0.02, 0.68);
    g.add(barrelRing);
    for (const [bx, by] of [[-0.032, 0.052], [0.032, 0.052], [-0.032, -0.012], [0.032, -0.012]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 5), steelMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(bx, by, 0.52);
      g.add(b);
    }
    return g;
  }

  if (weaponId === 'assault_rifle' || weaponId === 'burst_ar') {
    const isScar = weaponId === 'assault_rifle' && (rarity === 'epic' || rarity === 'legendary');
    const recMat = isScar ? scarTan : darkMetal;
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.44), recMat);
    rec.position.set(0, 0.04, 0.14);
    g.add(rec);

    const stock = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.11, 0.22),
      weaponId === 'burst_ar' ? woodMat : recMat
    );
    stock.position.set(0, 0.02, -0.17);
    g.add(stock);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.36, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, 0.5);
    g.add(barrel);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.17, 0.075), darkMetal);
    mag.position.set(0, -0.09, 0.17);
    mag.rotation.x = -0.2;
    g.add(mag);

    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.045, 0.08), rarityMat);
    sight.position.set(0, 0.125, 0.12);
    g.add(sight);
    return g;
  }

  if (weaponId === 'pump_shotgun' || weaponId === 'tactical_shotgun' || weaponId === 'heavy_shotgun') {
    const isHeavy = weaponId === 'heavy_shotgun';
    const bodyCol = weaponId === 'tactical_shotgun' ? ps1Mat(0x991b1b) : isHeavy ? ps1Mat(0x1f2937) : darkMetal;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.46), bodyCol);
    body.position.set(0, 0.035, 0.14);
    g.add(body);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.24), isHeavy ? ps1Mat(0xb91c1c) : woodMat);
    stock.position.set(0, 0.01, -0.18);
    g.add(stock);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, isHeavy ? 0.48 : 0.4, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, isHeavy ? 0.56 : 0.52);
    g.add(barrel);

    if (isHeavy) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.11, 8), ps1Mat(0xdc2626));
      drum.rotation.z = Math.PI / 2;
      drum.position.set(0, -0.04, 0.18);
      g.add(drum);
    } else {
      const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.2, 6), woodMat);
      pump.rotation.x = Math.PI / 2;
      pump.position.set(0, 0.01, 0.44);
      g.add(pump);
    }
    return g;
  }

  if (weaponId === 'shockwave_hammer') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 1.12, 6), ps1Mat(0x581c87));
    shaft.rotation.x = Math.PI / 2 - 0.15;
    shaft.position.set(0, 0.06, 0.34);
    g.add(shaft);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), ps1Mat(0xfde047));
    collar.position.set(0, 0.12, 0.68);
    g.add(collar);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.34), ps1Mat(0x7e22ce));
    head.position.set(0, 0.14, 0.84);
    g.add(head);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    for (const sx of [-0.24, 0.24]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.28), glowMat);
      cap.position.set(sx, 0.14, 0.84);
      g.add(cap);
    }
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.36), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    trim.position.set(0, 0.28, 0.84);
    g.add(trim);
    return g;
  }

  if (weaponId === 'infinity_blade') {
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.28), darkMetal);
    hilt.position.set(0, 0.04, 0.06);
    g.add(hilt);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.08), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    guard.position.set(0, 0.04, 0.22);
    g.add(guard);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.96), new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
    blade.position.set(0, 0.04, 0.72);
    g.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 4), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    tip.rotation.x = Math.PI / 2;
    tip.rotation.y = Math.PI / 4;
    tip.position.set(0, 0.04, 1.32);
    g.add(tip);
    return g;
  }

  if (weaponId === 'midas_drum_gun') {
    const goldMat = ps1Mat(0xf59e0b);
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    grip.material = goldMat;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.125, 0.42), goldMat);
    body.position.set(0, 0.04, 0.12);
    g.add(body);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.11, 0.24), ps1Mat(0x1f2937));
    stock.position.set(0, 0.015, -0.18);
    g.add(stock);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.34, 6), shineMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, 0.46);
    g.add(barrel);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 10), shineMat);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -0.075, 0.18);
    g.add(drum);
    return g;
  }

  if (weaponId === 'sky_scar' || weaponId === 'ocean_burst_ar') {
    const isOcean = weaponId === 'ocean_burst_ar';
    const bodyCol = isOcean ? ps1Mat(0x0284c7) : ps1Mat(0xfacc15);
    const trimCol = new THREE.MeshBasicMaterial({ color: isOcean ? 0x00e5ff : 0xfde047 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.125, 0.5), bodyCol);
    body.position.set(0, 0.04, 0.14);
    g.add(body);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.36, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.54);
    g.add(barrel);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.18, 0.085), trimCol);
    mag.position.set(0, -0.09, 0.2);
    mag.rotation.x = 0.2;
    g.add(mag);
    if (isOcean) {
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.24, 6), darkMetal);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.14, 0.18);
      g.add(scope);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.04), trimCol);
      lens.position.set(0, 0.14, 0.31);
      g.add(lens);
    }
    return g;
  }

  if (weaponId === 'kit_charge_shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.48), ps1Mat(0x1f2937));
    body.position.set(0, 0.04, 0.14);
    g.add(body);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 8), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 0.12, 0.2);
    g.add(tank);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.44, 6), ps1Mat(0xf59e0b));
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, 0.56);
    g.add(barrel);
    return g;
  }

  if (weaponId === 'boom_sniper') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.12, 0.56), ps1Mat(0x0284c7));
    body.position.set(0, 0.04, 0.16);
    g.add(body);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.62, 6), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, 0.72);
    g.add(barrel);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.12), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    tip.position.set(0, 0.055, 1.02);
    g.add(tip);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.34, 6), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.145, 0.18);
    g.add(scope);
    return g;
  }

  if (weaponId === 'the_dub') {
    grip.material = ps1Mat(0x0284c7);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.28), ps1Mat(0x0369a1));
    body.position.set(0, 0.03, 0.12);
    g.add(body);
    const bMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    for (const sx of [-0.04, 0.04]) {
      const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.36, 6), bMat);
      brl.rotation.x = Math.PI / 2;
      brl.position.set(sx, 0.05, 0.42);
      g.add(brl);
    }
    return g;
  }

  if (weaponId === 'shadow_tracker') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.095, 0.28), ps1Mat(0x0f172a));
    body.position.set(0, 0.04, 0.08);
    g.add(body);
    const supp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 6), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
    supp.rotation.x = Math.PI / 2;
    supp.position.set(0, 0.06, 0.34);
    g.add(supp);
    return g;
  }

  if (weaponId === 'hop_rock_dualies') {
    const bMat = ps1Mat(0x581c87);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    for (const ox of [-0.09, 0.09]) {
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.28), bMat);
      gun.position.set(ox, 0.04, 0.14);
      g.add(gun);
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.03, 0.24), glowMat);
      slide.position.set(ox, 0.09, 0.15);
      g.add(slide);
    }
    return g;
  }

  if (weaponId === 'chug_cannon') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.48), ps1Mat(0x0284c7));
    body.position.set(0, 0.06, 0.16);
    g.add(body);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 8), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 0.12, 0.14);
    g.add(tank);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.065, 0.16, 8), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.06, 0.46);
    g.add(nozzle);
    return g;
  }

  if (weaponId === 'icy_grappler') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.3), ps1Mat(0x0284c7));
    body.position.set(0, 0.04, 0.12);
    g.add(body);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 6), new THREE.MeshBasicMaterial({ color: 0xbae6fd }));
    rod.rotation.x = Math.PI / 2;
    rod.position.set(0, 0.06, 0.38);
    g.add(rod);
    const cup = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.12, 8), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
    cup.rotation.x = -Math.PI / 2;
    cup.position.set(0, 0.06, 0.54);
    g.add(cup);
    return g;
  }

  if (weaponId === 'boogie_bomb') {
    g.remove(grip);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), ps1Mat(0x38bdf8));
    orb.position.set(0, 0.06, 0.1);
    g.add(orb);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.022, 4, 8),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    band.position.set(0, 0.06, 0.1);
    band.rotation.x = Math.PI / 2;
    g.add(band);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.07, 6), steelMat);
    cap.position.set(0, 0.21, 0.1);
    g.add(cap);
    return g;
  }

  if (weaponId === 'shockwave_grenade') {
    g.remove(grip);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.26, 8),
      new THREE.MeshBasicMaterial({ color: 0x38e4ff })
    );
    core.position.set(0, 0.08, 0.1);
    g.add(core);
    for (const ry of [-0.02, 0.18]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 8), darkMetal);
      cap.position.set(0, ry, 0.1);
      g.add(cap);
    }
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.125, 0.02, 5, 10),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.08, 0.1);
    g.add(band);
    return g;
  }

  if (weaponId === 'flint_knock') {
    grip.material = woodMat;
    grip.rotation.x = 0.42;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, 0.26), woodMat);
    body.position.set(0, 0.03, 0.06);
    g.add(body);
    const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.1), ps1Mat(0xfacc15));
    lockPlate.position.set(0, 0.03, 0.06);
    g.add(lockPlate);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.028, 0.34, 7), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, 0.26);
    g.add(barrel);
    return g;
  }

  if (weaponId === 'drum_gun') {
    grip.material = woodMat;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.12, 0.4), darkMetal);
    body.position.set(0, 0.04, 0.12);
    g.add(body);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.22), woodMat);
    stock.position.set(0, 0.015, -0.17);
    g.add(stock);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.32, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, 0.44);
    g.add(barrel);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.085, 10), ps1Mat(0x334155));
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -0.075, 0.17);
    g.add(drum);
    const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.065), woodMat);
    foregrip.position.set(0, -0.06, 0.34);
    g.add(foregrip);
    return g;
  }

  if (weaponId === 'double_barrel') {
    grip.material = woodMat;
    grip.rotation.x = 0.36;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.09, 0.24), woodMat);
    body.position.set(0, 0.03, 0.06);
    g.add(body);
    const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.44, 6), steelMat);
    barrelL.rotation.x = Math.PI / 2;
    barrelL.position.set(-0.036, 0.058, 0.34);
    const barrelR = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.44, 6), steelMat);
    barrelR.rotation.x = Math.PI / 2;
    barrelR.position.set(0.036, 0.058, 0.34);
    g.add(barrelL, barrelR);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.08), darkMetal);
    band.position.set(0, 0.052, 0.52);
    g.add(band);
    return g;
  }

  if (weaponId === 'thermal_ar') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.44), darkMetal);
    body.position.set(0, 0.035, 0.1);
    g.add(body);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.34, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, 0.46);
    g.add(barrel);
    const scope = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.28), ps1Mat(0x0f172a));
    scope.position.set(0, 0.12, 0.14);
    g.add(scope);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.03), new THREE.MeshBasicMaterial({ color: 0x38e4ff }));
    lens.position.set(0, 0.12, 0.29);
    g.add(lens);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.07), darkMetal);
    mag.position.set(0, -0.07, 0.18);
    g.add(mag);
    return g;
  }

  if (weaponId === 'grappler') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.32), steelMat);
    body.position.set(0, 0.04, 0.1);
    g.add(body);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 6), woodMat);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(0, 0.045, 0.32);
    g.add(rod);
    const plunger = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.14, 8), ps1Mat(0xdc2626));
    plunger.rotation.x = -Math.PI / 2;
    plunger.position.set(0, 0.045, 0.42);
    g.add(plunger);
    return g;
  }

  if (weaponId === 'hunting_rifle' || weaponId === 'bolt_sniper' || weaponId === 'heavy_sniper') {
    const isHeavy = weaponId === 'heavy_sniper';
    const stockMat = weaponId === 'hunting_rifle' ? woodMat : ps1Mat(isHeavy ? 0x3b4728 : 0x3f4a32);
    const body = new THREE.Mesh(new THREE.BoxGeometry(isHeavy ? 0.095 : 0.08, isHeavy ? 0.13 : 0.11, isHeavy ? 0.65 : 0.55), stockMat);
    body.position.set(0, 0.03, 0.1);
    g.add(body);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(isHeavy ? 0.03 : 0.022, isHeavy ? 0.032 : 0.024, isHeavy ? 0.72 : 0.58, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, isHeavy ? 0.68 : 0.62);
    g.add(barrel);

    if (weaponId === 'bolt_sniper' || isHeavy) {
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, isHeavy ? 0.36 : 0.3, 6), darkMetal);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.14, 0.14);
      g.add(scope);
    }
    if (isHeavy) {
      const brake = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.14), darkMetal);
      brake.position.set(0, 0.06, 1.04);
      g.add(brake);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.11), darkMetal);
      mag.position.set(0, -0.07, 0.18);
      g.add(mag);
    }
    return g;
  }

  if (weaponId === 'grenade_launcher') {
    // Drum rotary Grenade Launcher
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.24), darkMetal);
    stock.position.set(0, 0.02, -0.14);
    g.add(stock);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 8), ps1Mat(0x334155));
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, 0.045, 0.12);
    g.add(drum);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.34, 7), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.07, 0.38);
    g.add(barrel);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.06), rarityMat);
    cap.position.set(0, 0.14, 0.48);
    g.add(cap);
    return g;
  }

  // Rocket Launcher
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.96, 8), ps1Mat(0x3f4f2f));
  tube.rotation.x = Math.PI / 2;
  tube.position.set(0, 0.09, 0.16);
  g.add(tube);

  const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 6), ps1Mat(0xef4444));
  warhead.rotation.x = Math.PI / 2;
  warhead.position.set(0, 0.09, 0.72);
  g.add(warhead);

  return g;
}

export function createConsumableModel(id: ConsumableId): THREE.Group {
  const g = new THREE.Group();
  if (id === 'small_shield' || id === 'big_shield') {
    const rad = id === 'big_shield' ? 0.12 : 0.085;
    const h = id === 'big_shield' ? 0.24 : 0.18;
    const flask = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.78, rad, h, 7),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    flask.position.set(0, 0.06, 0.05);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 6), ps1Mat(0x9ca3af));
    cork.position.set(0, 0.06 + h * 0.58, 0.05);
    g.add(flask, cork);
  } else if (id === 'chug_jug') {
    const jug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.34, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    jug.position.set(0, 0.1, 0.06);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), ps1Mat(0xd97706));
    cap.position.set(0, 0.29, 0.06);
    g.add(jug, cap);
  } else if (id === 'medkit') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.14), ps1Mat(0xf8fafc));
    box.position.set(0, 0.06, 0.06);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.15), ps1Mat(0xdc2626));
    crossH.position.set(0, 0.06, 0.06);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.15), ps1Mat(0xdc2626));
    crossV.position.set(0, 0.06, 0.06);
    g.add(box, crossH, crossV);
  } else {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.18, 7), ps1Mat(0xf1f5f9));
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 0.04, 0.05);
    g.add(roll);
  }
  return g;
}

export function createChestModel(textures: PS1TextureBank): { group: THREE.Group; lid: THREE.Group } {
  const group = new THREE.Group();
  const woodMat = applyPs1MaterialEffect(
    new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.chest, flatShading: true }),
    { affine: true }
  );
  const darkWoodMat = ps1Mat(0xb67a1e);
  const steelMat = ps1Mat(0x7c8694);
  const darkSteelMat = ps1Mat(0x47505c);
  const brightSteelMat = ps1Mat(0xc5cdd8);
  const brassMat = ps1Mat(0xeab308);
  const keyholeMat = ps1Mat(0x2a1d0c);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffc83d,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xfff3a1 });

  const makeSlottedScrew = (radius = 0.048, depth = 0.032): THREE.Group => {
    const s = new THREE.Group();
    const head = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.05, depth, 10), brightSteelMat);
    head.rotation.x = Math.PI / 2;
    s.add(head);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.45, radius * 0.28, depth + 0.012), darkSteelMat);
    slot.rotation.z = 0.55;
    s.add(slot);
    return s;
  };

  // Warm golden aura halo under and behind chest
  const baseGlow = new THREE.Mesh(new THREE.CircleGeometry(1.05, 16), glowMat);
  baseGlow.rotation.x = -Math.PI / 2;
  baseGlow.position.y = 0.025;
  group.add(baseGlow);

  const seamGlow = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.06, 0.78),
    new THREE.MeshBasicMaterial({ color: 0xffd147, transparent: true, opacity: 0.55, depthWrite: false })
  );
  seamGlow.position.y = 0.56;
  group.add(seamGlow);

  // Subtle floating sparkle pips
  const sparkCoords: [number, number, number][] = [
    [-0.45, 0.28, 0.52],
    [0.32, 0.16, 0.54],
    [0.64, 0.48, 0.2],
    [-0.66, 0.65, 0.1],
    [0.08, 1.04, 0.25],
    [-0.22, 0.96, -0.18],
  ];
  for (const [sx, sy, sz] of sparkCoords) {
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), sparkleMat);
    sp.position.set(sx, sy, sz);
    group.add(sp);
  }

  // Slight flared base plinth & corner wooden posts
  const footPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.09, 0.8), darkWoodMat);
  footPlinth.position.y = 0.045;
  group.add(footPlinth);

  // Slightly tapered wooden body
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.52, 0.74), woodMat);
  base.position.y = 0.31;
  group.add(base);

  // Corner wooden vertical framing rails
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.35, 0.35]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.58, 0.085), darkWoodMat);
      post.position.set(sx, 0.29, sz);
      group.add(post);
    }
  }

  // Lower dark rim trim along seam
  const upperRim = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.055, 0.78), darkSteelMat);
  upperRim.position.y = 0.56;
  group.add(upperRim);

  // Vertical front & back thick steel straps aligned with lid straps
  const strapXs = [-0.36, 0.36];
  for (const sx of strapXs) {
    const frontStrap = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.56, 0.055), steelMat);
    frontStrap.position.set(sx, 0.28, 0.382);
    frontStrap.rotation.x = 0.04;
    group.add(frontStrap);

    const frontFoot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.075, 0.085), darkSteelMat);
    frontFoot.position.set(sx, 0.04, 0.398);
    group.add(frontFoot);

    const backStrap = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.56, 0.055), steelMat);
    backStrap.position.set(sx, 0.28, -0.382);
    group.add(backStrap);

    const backFoot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.075, 0.085), darkSteelMat);
    backFoot.position.set(sx, 0.04, -0.398);
    group.add(backFoot);

    // Slotted screws on lower front straps
    for (const sy of [0.16, 0.44]) {
      const scr = makeSlottedScrew(0.044, 0.032);
      scr.position.set(sx, sy, 0.41);
      group.add(scr);
    }
  }

  // Ornate beveled silver front lock plate + protruding brass keyhole housing
  const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.06), brightSteelMat);
  lockPlate.position.set(0, 0.46, 0.395);
  group.add(lockPlate);

  const lockBevelTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.07), steelMat);
  lockBevelTop.position.set(0, 0.66, 0.395);
  group.add(lockBevelTop);

  const lockBevelBot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.065), steelMat);
  lockBevelBot.position.set(0, 0.27, 0.392);
  group.add(lockBevelBot);

  // 4 slotted screws at corners of front lock plate
  for (const [rx, ry] of [
    [-0.14, 0.57],
    [0.14, 0.57],
    [-0.135, 0.35],
    [0.135, 0.35],
  ]) {
    const scr = makeSlottedScrew(0.042, 0.03);
    scr.position.set(rx, ry, 0.428);
    group.add(scr);
  }

  // Protruding trapezoidal brass keyhole housing
  const keyHousing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.075), brassMat);
  keyHousing.position.set(0, 0.465, 0.435);
  group.add(keyHousing);

  const keyHoleCircle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 10), keyholeMat);
  keyHoleCircle.rotation.x = Math.PI / 2;
  keyHoleCircle.position.set(0, 0.5, 0.468);
  group.add(keyHoleCircle);

  const keyHoleSlot = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.075, 0.04), keyholeMat);
  keyHoleSlot.position.set(0, 0.445, 0.468);
  group.add(keyHoleSlot);

  // Hanging iron side ring handles
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.18), darkSteelMat);
    plate.position.set(side * 0.565, 0.4, 0);
    group.add(plate);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.028, 6, 14), steelMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(side * 0.59, 0.29, 0);
    group.add(ring);
  }

  // Rear hinges
  for (const sx of strapXs) {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.17, 8), darkSteelMat);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(sx, 0.57, -0.39);
    group.add(hinge);
  }

  // Warm glowing interior plane revealed when lid opens
  const insideGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.64),
    new THREE.MeshBasicMaterial({ color: 0xffd54f })
  );
  insideGlow.rotation.x = -Math.PI / 2;
  insideGlow.position.y = 0.555;
  group.add(insideGlow);

  // Hinged Vaulted / Arched Wooden Lid (pivots cleanly backward around z = -0.37, y = 0.57)
  const lid = new THREE.Group();
  lid.position.set(0, 0.57, -0.37);
  group.add(lid);

  const archShape = new THREE.Shape();
  archShape.moveTo(-0.39, 0);
  archShape.lineTo(0.39, 0);
  archShape.lineTo(0.39, 0.14);
  archShape.quadraticCurveTo(0.39, 0.42, 0, 0.46);
  archShape.quadraticCurveTo(-0.39, 0.42, -0.39, 0.14);
  archShape.closePath();

  const lidWoodGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 1.14,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 8,
  });
  lidWoodGeo.rotateY(Math.PI / 2);
  lidWoodGeo.translate(-0.57, 0, 0.37);
  const lidWood = new THREE.Mesh(lidWoodGeo, woodMat);
  lid.add(lidWood);

  // Side steel rim frames curving over left & right ends of lid
  const rimShape = new THREE.Shape();
  rimShape.moveTo(-0.405, 0);
  rimShape.lineTo(0.405, 0);
  rimShape.lineTo(0.405, 0.145);
  rimShape.quadraticCurveTo(0.405, 0.445, 0, 0.485);
  rimShape.quadraticCurveTo(-0.405, 0.445, -0.405, 0.145);
  rimShape.closePath();

  const rimHole = new THREE.Path();
  rimHole.moveTo(-0.34, 0.055);
  rimHole.lineTo(0.34, 0.055);
  rimHole.lineTo(0.34, 0.14);
  rimHole.quadraticCurveTo(0.34, 0.37, 0, 0.405);
  rimHole.quadraticCurveTo(-0.34, 0.37, -0.34, 0.14);
  rimHole.closePath();
  rimShape.holes.push(rimHole);

  const sideRimGeo = new THREE.ExtrudeGeometry(rimShape, {
    depth: 0.055,
    bevelEnabled: false,
    curveSegments: 8,
  });
  sideRimGeo.rotateY(Math.PI / 2);
  for (const sx of [-0.595, 0.54]) {
    const rimMesh = new THREE.Mesh(sideRimGeo, darkSteelMat);
    rimMesh.position.set(sx, 0, 0.37);
    lid.add(rimMesh);
  }

  // Two thick arched steel straps wrapping over the vaulted lid
  const strapShape = new THREE.Shape();
  strapShape.moveTo(-0.415, -0.01);
  strapShape.lineTo(0.415, -0.01);
  strapShape.lineTo(0.415, 0.145);
  strapShape.quadraticCurveTo(0.415, 0.46, 0, 0.5);
  strapShape.quadraticCurveTo(-0.415, 0.46, -0.415, 0.145);
  strapShape.closePath();

  const strapHole = new THREE.Path();
  strapHole.moveTo(-0.365, -0.01);
  strapHole.lineTo(0.365, -0.01);
  strapHole.lineTo(0.365, 0.14);
  strapHole.quadraticCurveTo(0.365, 0.405, 0, 0.445);
  strapHole.quadraticCurveTo(-0.365, 0.405, -0.365, 0.14);
  strapHole.closePath();
  strapShape.holes.push(strapHole);

  const strapGeo = new THREE.ExtrudeGeometry(strapShape, {
    depth: 0.145,
    bevelEnabled: false,
    curveSegments: 10,
  });
  strapGeo.rotateY(Math.PI / 2);
  strapGeo.translate(-0.0725, 0, 0.37);
  for (const sx of strapXs) {
    const strap = new THREE.Mesh(strapGeo, steelMat);
    strap.position.x = sx;
    lid.add(strap);

    // Front slotted screw & top rivet on each lid strap
    const frontLidScr = makeSlottedScrew(0.044, 0.032);
    frontLidScr.position.set(sx, 0.085, 0.785);
    lid.add(frontLidScr);

    const topRivet = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.03, 8), brightSteelMat);
    topRivet.position.set(sx, 0.48, 0.37);
    lid.add(topRivet);

    const rearRivet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.03, 8), brightSteelMat);
    rearRivet.rotation.x = Math.PI / 2;
    rearRivet.position.set(sx, 0.12, -0.05);
    lid.add(rearRivet);
  }

  return { group, lid };
}

export function createSupplyDropModel(): THREE.Group {
  const g = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), ps1Mat(0x2563eb));
  crate.position.y = 0.75;
  g.add(crate);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.32, 1.54), ps1Mat(0xfacc15));
  stripe.position.y = 0.75;
  g.add(stripe);

  const balloon = new THREE.Mesh(new THREE.SphereGeometry(1.35, 8, 6), ps1Mat(0xeab308));
  balloon.position.y = 4.2;
  balloon.scale.y = 1.25;
  g.add(balloon);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(1.37, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), ps1Mat(0x1d4ed8));
  cap.position.y = 4.2;
  cap.scale.y = 1.25;
  g.add(cap);

  for (const sx of [-0.6, 0.6]) {
    for (const sz of [-0.6, 0.6]) {
      const rope = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.1, 0.05), ps1Mat(0xd1d5db));
      rope.position.set(sx, 2.35, sz);
      g.add(rope);
    }
  }

  // Vertical cyan/gold signal flare column so players spot supply drops from across the island
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.45, 28, 6),
    new THREE.MeshBasicMaterial({ color: 0x38e4ff, transparent: true, opacity: 0.28, depthWrite: false })
  );
  beacon.position.y = 14;
  g.add(beacon);
  return g;
}

/**
 * Iconic Fortnite-style Elimination Drone in 1999 PS1 low-poly geometry:
 * silver-slate hovering housing, glowing cyan optic core, 4 thruster pods,
 * top antenna fins, and a translucent cyan teleportation beam cone.
 */
export function createEliminationDroneModel(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = ps1Mat(0x94a3b8);
  const darkMat = ps1Mat(0x1e293b);
  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x38e4ff });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });

  // Main beveled hexagonal hull
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.38, 0.32, 8), hullMat);
  g.add(body);

  // Top dome & dual angled Vindertech antennae
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.14, 8), darkMat);
  dome.position.y = 0.22;
  g.add(dome);

  const antL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.04), hullMat);
  antL.position.set(-0.22, 0.38, -0.06);
  antL.rotation.z = 0.38;
  const antR = antL.clone();
  antR.position.x = 0.22;
  antR.rotation.z = -0.38;
  g.add(antL, antR);

  // Glowing cyan optical scanner eye on front & cyan belly emitter ring
  const opticHousing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.16), darkMat);
  opticHousing.position.set(0, 0.02, 0.4);
  g.add(opticHousing);
  const optic = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.05), cyanMat);
  optic.position.set(0, 0.02, 0.47);
  g.add(optic);

  const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.08, 8), cyanMat);
  emitter.position.y = -0.18;
  g.add(emitter);

  // Four corner rotor/thruster pods with glowing blue underside pips
  for (const [tx, tz] of [[-0.48, -0.36], [0.48, -0.36], [-0.48, 0.36], [0.48, 0.36]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), darkMat);
    arm.position.set(tx * 0.65, 0.04, tz * 0.65);
    arm.rotation.y = Math.atan2(tx, tz);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.12, 6), darkMat);
    pod.position.set(tx, 0.04, tz);
    const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.04, 0.05, 6), glowMat);
    thruster.position.set(tx, -0.04, tz);
    g.add(arm, pod, thruster);
  }

  // Translucent cyan hologram teleportation beam shining downward
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 1.05, 3.2, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38e4ff,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.name = 'droneBeam';
  beam.position.y = -1.78;
  g.add(beam);

  const holoRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.65, 8),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
  );
  holoRing.name = 'droneHoloRing';
  holoRing.rotation.x = Math.PI / 2;
  holoRing.position.y = -1.5;
  g.add(holoRing);

  return g;
}

function getBattleBusBalloonTexture(): THREE.CanvasTexture {
  return makePixelTex(64, 48, (ctx) => {
    // Alternating Fortnite Battle Bus blue / royal blue vertical gores
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1d4ed8' : '#2563eb';
      ctx.fillRect(i * 8, 0, 8, 48);
      // Thin dark seam between gores
      ctx.fillStyle = '#0f2557';
      ctx.fillRect(i * 8, 0, 1, 48);
    }
    // Bright sky-blue upper dome accent
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 0, 64, 7);
    // Bold yellow / gold equator band with orange trim
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, 19, 64, 2);
    ctx.fillRect(0, 29, 64, 2);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 21, 64, 8);
    // Repeating crisp retro star/chevron diamonds along equator band
    ctx.fillStyle = '#1e3a8a';
    for (let x = 2; x < 64; x += 8) {
      ctx.fillRect(x, 24, 4, 2);
      ctx.fillRect(x + 1, 23, 2, 4);
    }
    // Lower dark-navy heat skirt
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 39, 64, 9);
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(0, 37, 64, 2);
  });
}

function getLaunchPadGridTexture(): THREE.CanvasTexture {
  return makePixelTex(32, 32, (ctx) => {
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, 0, 32, 32);
    // Glowing cyan center radial feel
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(3, 3, 26, 26);
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(7, 7, 18, 18);
    ctx.fillStyle = '#ecfeff';
    ctx.fillRect(12, 12, 8, 8);
    // Dark steel trampoline cross-grid mesh
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i <= 32; i += 8) {
      ctx.fillRect(i - 1, 0, 2, 32);
      ctx.fillRect(0, i - 1, 32, 2);
    }
    // Diagonal corner brackets
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 5, 2);
    ctx.fillRect(0, 0, 2, 5);
    ctx.fillRect(27, 0, 5, 2);
    ctx.fillRect(30, 0, 2, 5);
    ctx.fillRect(0, 30, 5, 2);
    ctx.fillRect(0, 27, 2, 5);
    ctx.fillRect(27, 30, 5, 2);
    ctx.fillRect(30, 27, 2, 5);
  });
}

export function createBattleBusModel(): THREE.Group {
  const g = new THREE.Group();
  const busBlue = ps1Mat(0x2563eb);
  const busDeepBlue = ps1Mat(0x1d4ed8);
  const busRoofBlue = ps1Mat(0x60a5fa);
  const darkMetal = ps1Mat(0x1f2937);
  const chrome = ps1Mat(0xcbd5e1);
  const windowMat = new THREE.MeshLambertMaterial({ color: 0xbae6fd, flatShading: true, emissive: 0x1e3a5f, emissiveIntensity: 0.35 });
  applyPs1MaterialEffect(windowMat, { affine: false });
  const yellow = ps1Mat(0xfacc15);
  const orange = ps1Mat(0xf97316);
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const taillightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const thrusterGlow = new THREE.MeshBasicMaterial({ color: 0x38e4ff });

  // Main lower armored bus hull
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.55, 8.8), busDeepBlue);
  body.position.set(0, 1.25, -0.2);
  g.add(body);

  // Upper cabin shell slightly inset for classic bus silhouette
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.26, 1.35, 8.5), busBlue);
  cabin.position.set(0, 2.55, -0.25);
  g.add(cabin);

  // Chamfered roof cap + light-blue trim overhang
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.24, 8.75), busRoofBlue);
  roof.position.set(0, 3.3, -0.25);
  g.add(roof);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.22, 7.6), busRoofBlue);
  roofCap.position.set(0, 3.49, -0.25);
  g.add(roofCap);

  // Classic sloped Battle Bus nose / engine hood
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.15, 1.45), busBlue);
  hood.position.set(0, 1.12, 4.75);
  g.add(hood);
  const hoodSlope = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.24, 1.35), busRoofBlue);
  hoodSlope.position.set(0, 1.72, 4.65);
  hoodSlope.rotation.x = 0.14;
  g.add(hoodSlope);

  // Front grille slats + chrome bumper
  const grill = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 0.16), darkMetal);
  grill.position.set(0, 1.05, 5.48);
  g.add(grill);
  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.2), chrome);
    slat.position.set(i * 0.34, 1.05, 5.5);
    g.add(slat);
  }
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.32, 0.38), chrome);
  frontBumper.position.set(0, 0.62, 5.46);
  g.add(frontBumper);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.32, 0.38), chrome);
  rearBumper.position.set(0, 0.62, -4.68);
  g.add(rearBumper);

  // Dual glowing headlights + orange blinkers
  for (const sx of [-1.1, 1.1]) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 8), darkMetal);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(sx, 1.08, 5.48);
    g.add(bezel);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.18, 8), headlightMat);
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(sx, 1.08, 5.5);
    g.add(bulb);
    const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.1), orange);
    blinker.position.set(sx * 1.12, 1.44, 5.46);
    g.add(blinker);
  }

  // Windshield (split dual pane like an old school bus)
  const windshieldL = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.92, 0.14), windowMat);
  windshieldL.position.set(-0.74, 2.52, 4.02);
  const windshieldR = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.92, 0.14), windowMat);
  windshieldR.position.set(0.74, 2.52, 4.02);
  g.add(windshieldL, windshieldR);

  // Side windows (4 windows per side with crisp pillars)
  for (const sx of [-1.65, 1.65]) {
    for (let i = 0; i < 4; i++) {
      const wz = -2.85 + i * 1.9;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 1.42), windowMat);
      win.position.set(sx, 2.52, wz);
      g.add(win);
    }
    // Side stripe racing bands (yellow + orange)
    const yStripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 8.85), yellow);
    yStripe.position.set(sx * 1.045, 1.66, -0.2);
    const oStripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 8.85), orange);
    oStripe.position.set(sx * 1.045, 1.42, -0.2);
    g.add(yStripe, oStripe);

    // Side wing mirrors
    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.08), darkMetal);
    mirrorArm.position.set(sx * 1.12, 2.38, 3.85);
    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.22), darkMetal);
    mirrorHead.position.set(sx * 1.24, 2.28, 3.85);
    g.add(mirrorArm, mirrorHead);

    // Wheel arch fender flares
    for (const wz of [-2.4, 2.75]) {
      const flare = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 1.75), darkMetal);
      flare.position.set(sx * 0.99, 1.05, wz);
      g.add(flare);
    }
  }

  // Front roof destination sign & amber marker lights
  const roofSign = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.36, 0.26), darkMetal);
  roofSign.position.set(0, 3.42, 3.85);
  const signFace = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.2, 0.06), yellow);
  signFace.position.set(0, 3.42, 3.98);
  g.add(roofSign, signFace);
  for (const lx of [-1.25, 1.25]) {
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.22), orange);
    marker.position.set(lx, 3.42, 3.9);
    g.add(marker);
  }

  // Rear emergency exit door + taillights + rear jump beacon
  const rearDoor = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.05, 0.12), darkMetal);
  rearDoor.position.set(0, 1.65, -4.55);
  const rearDoorWin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.16), windowMat);
  rearDoorWin.position.set(0, 2.25, -4.55);
  g.add(rearDoor, rearDoorWin);
  for (const rx of [-1.18, 1.18]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.14), taillightMat);
    tail.position.set(rx, 1.15, -4.58);
    g.add(tail);
    // Vertical chrome exhaust stacks
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.7, 7), chrome);
    stack.position.set(rx * 1.12, 2.25, -4.72);
    const stackTip = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.24, 7), darkMetal);
    stackTip.position.set(rx * 1.12, 3.65, -4.72);
    g.add(stack, stackTip);
  }

  // Cyan hovering/boost jet glow under the rear chassis (iconic Battle Bus flight feel!)
  const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.72, 0.85, 8), thrusterGlow);
  thruster.rotation.x = Math.PI / 2;
  thruster.position.set(0, 0.88, -4.95);
  thruster.name = 'busThruster';
  g.add(thruster);

  // Oversized chunky off-road tires with chrome hubs
  for (const wx of [-1.72, 1.72]) {
    for (const wz of [-2.4, 2.75]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.54, 10), darkMetal);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.62, wz);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.58, 8), chrome);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(wx, 0.62, wz);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.62, 6), yellow);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(wx, 0.62, wz);
      g.add(wheel, hub, cap);
    }
  }

  // Roof metal burner cage & fuel tanks
  const cageBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 4.4), darkMetal);
  cageBase.position.set(0, 3.66, -0.2);
  g.add(cageBase);
  for (const sx of [-1.2, 1.2]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 4.2), chrome);
    rail.position.set(sx, 3.92, -0.2);
    g.add(rail);
  }
  for (const fx of [-0.72, 0.72]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.6, 8), yellow);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(fx, 3.92, -0.2);
    g.add(tank);
  }

  // Twin animated burner flames feeding the balloon!
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.72, 1.85, 7),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  flameOuter.position.set(0, 4.8, -0.2);
  flameOuter.name = 'busFlameOuter';
  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 1.25, 6),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  flameInner.position.set(0, 4.65, -0.2);
  flameInner.name = 'busFlameInner';
  g.add(flameOuter, flameInner);

  // Diagonal truss cables converging from roof rack to balloon rigging ring
  const ringY = 6.2;
  const cableStartPoints: [number, number, number][] = [
    [-1.25, 3.7, -2.2],
    [1.25, 3.7, -2.2],
    [-1.25, 3.7, 1.8],
    [1.25, 3.7, 1.8],
  ];
  cableStartPoints.forEach(([cx, cy, cz]) => {
    const start = new THREE.Vector3(cx, cy, cz);
    const end = new THREE.Vector3(cx * 0.78, ringY, cz * 0.65 - 0.1);
    const dir = end.clone().sub(start);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, dir.length(), 5), darkMetal);
    cable.position.copy(start).addScaledVector(dir, 0.5);
    cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    g.add(cable);
  });

  // Lower rigging collar ring beneath balloon mouth
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.35, 0.55, 10, 1, true), darkMetal);
  collar.material = ps1Mat(0x1f2937);
  collar.material.side = THREE.DoubleSide;
  collar.position.set(0, ringY, -0.2);
  g.add(collar);

  // Huge sculpted Fortnite Hot-Air Balloon using lofted teardrop profile + striped gore canvas texture
  const balloonTex = getBattleBusBalloonTexture();
  const balloonMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: balloonTex,
    flatShading: true,
    emissive: 0x1e3a8a,
    emissiveMap: balloonTex,
    emissiveIntensity: 0.45,
  });
  applyPs1MaterialEffect(balloonMat, { affine: false });
  const balloonGeo = createLoftedPart(
    [
      { y: 0.0, rx: 1.45, rz: 1.45 },
      { y: 1.0, rx: 2.55, rz: 2.65 },
      { y: 2.4, rx: 3.95, rz: 4.15 },
      { y: 4.0, rx: 4.85, rz: 5.05 },
      { y: 5.6, rx: 5.05, rz: 5.25 },
      { y: 7.1, rx: 4.55, rz: 4.7 },
      { y: 8.3, rx: 3.2, rz: 3.35 },
      { y: 9.0, rx: 1.45, rz: 1.5 },
    ],
    12,
    true
  );
  const balloon = new THREE.Mesh(balloonGeo, balloonMat);
  balloon.position.set(0, 6.2, -0.2);
  balloon.name = 'busBalloon';
  g.add(balloon);

  // Top vent cap disc on crown of balloon
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.55, 0.35, 10), yellow);
  crown.position.set(0, 15.25, -0.2);
  g.add(crown);

  return g;
}

export function createCarModel(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = ps1Mat(colorHex);
  const darkMat = ps1Mat(0x1e2229);
  const glassMat = ps1Mat(0x78a5c8);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 4.4), bodyMat);
  chassis.position.y = 0.72;
  g.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 2.2), bodyMat);
  cabin.position.set(0, 1.45, -0.2);
  g.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.56, 2.26), glassMat);
  windshield.position.set(0, 1.45, -0.2);
  g.add(windshield);

  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.24, 0.22), darkMat);
  bumperF.position.set(0, 0.42, 2.22);
  g.add(bumperF);

  const headlightL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), ps1Mat(0xfef08a));
  headlightL.position.set(-0.68, 0.75, 2.21);
  g.add(headlightL);

  const headlightR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), ps1Mat(0xfef08a));
  headlightR.position.set(0.68, 0.75, 2.21);
  g.add(headlightR);

  for (const wx of [-1.02, 1.02]) {
    for (const wz of [-1.35, 1.35]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 8), darkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.42, wz);
      g.add(wheel);
    }
  }
  return g;
}

export function createStreetlightModel(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = ps1Mat(0x9ca3af);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.2, 0.18), poleMat);
  pole.position.y = 2.6;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.5), poleMat);
  arm.position.set(0, 5.15, 0.65);
  arm.rotation.x = -0.18;
  g.add(arm);

  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.55), ps1Mat(0x3b82f6));
  lamp.position.set(0, 5.22, 1.3);
  g.add(lamp);

  return g;
}

export function createShelfRackModel(): THREE.Group {
  const g = new THREE.Group();
  const steel = ps1Mat(0x6b7280);
  const shelf = ps1Mat(0x4b5563);

  for (const px of [-1.2, 1.2]) {
    for (const pz of [-0.45, 0.45]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.6, 0.12), steel);
      post.position.set(px, 1.8, pz);
      g.add(post);
    }
  }
  for (const sy of [0.2, 1.6, 3.0]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 1.0), shelf);
    plank.position.y = sy;
    g.add(plank);
  }
  return g;
}

export function createLlamaModel(): THREE.Group {
  const g = new THREE.Group();
  const purple = ps1Mat(0x9333ea);
  const cyan = ps1Mat(0x38bdf8);
  const pink = ps1Mat(0xf472b6);
  const gold = ps1Mat(0xfacc15);
  const white = ps1Mat(0xf8fafc);

  // Legs
  for (const lx of [-0.26, 0.26]) {
    for (const lz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.18), cyan);
      leg.position.set(lx, 0.26, lz);
      g.add(leg);
    }
  }
  // Body & Saddlebags
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.58, 1.05), purple);
  body.position.set(0, 0.78, 0);
  g.add(body);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.42, 0.55), pink);
  saddle.position.set(0, 0.82, 0);
  g.add(saddle);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.12, 0.58), gold);
  trim.position.set(0, 0.72, 0);
  g.add(trim);
  // Neck + Head + Ears
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.32), purple);
  neck.position.set(0, 1.25, 0.36);
  g.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.48), cyan);
  head.position.set(0, 1.56, 0.48);
  g.add(head);
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.26, 0.08), pink);
  earL.position.set(-0.12, 1.82, 0.34);
  const earR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.26, 0.08), pink);
  earR.position.set(0.12, 1.82, 0.34);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), white);
  eyeL.position.set(-0.14, 1.6, 0.72);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), white);
  eyeR.position.set(0.14, 1.6, 0.72);
  g.add(earL, earR, eyeL, eyeR);
  return g;
}

export function createLaunchPadModel(): THREE.Group {
  const g = new THREE.Group();
  const baseSteel = ps1Mat(0x334155);
  const darkIron = ps1Mat(0x1e293b);
  const hazardYellow = ps1Mat(0xfacc15);
  const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x38e4ff });

  // Heavy chamfered octagonal armored deck plate
  const outerRim = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.28, 0.24, 8), darkIron);
  outerRim.position.y = 0.12;
  g.add(outerRim);

  const innerDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.9, 0.28, 8), baseSteel);
  innerDeck.position.y = 0.14;
  g.add(innerDeck);

  // 4 bold industrial yellow corner bumpers & cyan vent strips
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const bx = Math.cos(a) * 1.82;
    const bz = Math.sin(a) * 1.82;
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.34, 0.42), hazardYellow);
    bumper.position.set(bx, 0.2, bz);
    bumper.rotation.y = -a + Math.PI / 2;
    g.add(bumper);

    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.38, 0.16), darkIron);
    bolt.position.set(bx, 0.21, bz);
    bolt.rotation.y = -a + Math.PI / 2;
    g.add(bolt);

    // Side glowing cyan vent lights between bumpers
    const va = (i / 4) * Math.PI * 2;
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.16), cyanGlow);
    vent.position.set(Math.cos(va) * 1.98, 0.14, Math.sin(va) * 1.98);
    vent.rotation.y = -va + Math.PI / 2;
    g.add(vent);
  }

  // Animated spring-loaded trampoline core with textured dark cross-grid + electric glow
  const coreGroup = new THREE.Group();
  coreGroup.name = 'padCore';
  const gridTex = getLaunchPadGridTexture();
  const corePad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.48, 0.2, 8),
    new THREE.MeshBasicMaterial({ map: gridTex })
  );
  corePad.position.y = 0.26;
  coreGroup.add(corePad);
  // Bright center emitter disc
  const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.23, 8), new THREE.MeshBasicMaterial({ color: 0xecfeff }));
  emitter.position.y = 0.26;
  coreGroup.add(emitter);
  g.add(coreGroup);

  // 4 floating upward chevron arrows so bounce direction & visibility pop unmistakably
  const arrowsGroup = new THREE.Group();
  arrowsGroup.name = 'padArrows';
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 4), arrowMat);
    cone.position.set(Math.cos(a) * 1.25, 0.95, Math.sin(a) * 1.25);
    cone.rotation.y = -a;
    arrowsGroup.add(cone);
  }
  g.add(arrowsGroup);

  // Twin rising holographic energy rings
  const ringA = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.45, 0.55, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x38e4ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
  );
  ringA.position.y = 0.55;
  ringA.name = 'padRingA';
  const ringB = new THREE.Mesh(
    new THREE.CylinderGeometry(1.32, 1.32, 0.4, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
  );
  ringB.position.y = 1.2;
  ringB.name = 'padRingB';
  g.add(ringA, ringB);

  return g;
}

export function createForageModel(kind: 'mushroom' | 'apple'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'mushroom') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 6), ps1Mat(0xe2e8f0));
    stem.position.y = 0.11;
    g.add(stem);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 7), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    cap.position.y = 0.28;
    g.add(cap);
  } else {
    const fruit = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), ps1Mat(0xef4444));
    fruit.position.y = 0.18;
    g.add(fruit);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.06), ps1Mat(0x22c55e));
    leaf.position.set(0.05, 0.36, 0);
    g.add(leaf);
  }
  return g;
}

export function createShippingContainerModel(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.9, 6.6), mat);
  body.position.y = 1.45;
  g.add(body);
  const trim = ps1Mat(0x1f2937);
  for (const sz of [-3.25, 3.25]) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(3.08, 2.96, 0.14), trim);
    rim.position.set(0, 1.45, sz);
    g.add(rim);
  }
  return g;
}

export function createHayBaleModel(textures: PS1TextureBank): THREE.Group {
  const g = new THREE.Group();
  const hayMat = ps1Mat(0xffffff, true, textures.hay);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 1.1), hayMat);
  b1.position.y = 0.5;
  g.add(b1);
  return g;
}

export function createBarrelModel(textures: PS1TextureBank): THREE.Group {
  const g = new THREE.Group();
  const barMat = ps1Mat(0xffffff, true, textures.barrel);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.15, 8), barMat);
  barrel.position.y = 0.575;
  g.add(barrel);
  return g;
}

export function createCampfireModel(): THREE.Group {
  const g = new THREE.Group();
  const rockMat = ps1Mat(0x6b7280);
  const logMat = ps1Mat(0x5c3a21);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), rockMat);
    stone.position.set(Math.cos(a) * 0.72, 0.12, Math.sin(a) * 0.72);
    g.add(stone);
  }
  const log1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.18), logMat);
  log1.position.y = 0.12;
  log1.rotation.y = 0.5;
  const log2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.18), logMat);
  log2.position.y = 0.16;
  log2.rotation.y = -0.6;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.75, 5), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  flame.position.y = 0.5;
  g.add(log1, log2, flame);
  return g;
}

export function createPicnicTableModel(woodMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 1.0), woodMat);
  top.position.y = 0.78;
  const bench1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.36), woodMat);
  bench1.position.set(0, 0.44, 0.78);
  const bench2 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.36), woodMat);
  bench2.position.set(0, 0.44, -0.78);
  const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 1.5), woodMat);
  leg1.position.set(-0.75, 0.39, 0);
  const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 1.5), woodMat);
  leg2.position.set(0.75, 0.39, 0);
  g.add(top, bench1, bench2, leg1, leg2);
  return g;
}

export function createRowboatModel(woodMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 3.2), woodMat);
  hull.position.y = 0.25;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.9, 4), woodMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.25, 2.0);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.35), ps1Mat(0x4b321d));
  seat.position.set(0, 0.48, 0);
  g.add(hull, bow, seat);
  return g;
}

export interface RebootVanModelParts {
  group: THREE.Group;
  beacon: THREE.Mesh;
  holoCard: THREE.Group;
  dishRing: THREE.Mesh;
}

/**
 * Stylized low-poly PS1 Reboot Van inspired by Fortnite:
 * faceted two-tone blue & off-white van shell, sloped armored windshield,
 * chunky flared fenders, octagonal wheels with hubcaps, glowing side Reboot decks,
 * rear double doors, roof rack, angled antenna dish, rotating holo card, and sky beacon.
 */
export function createStylizedRebootVanModel(): RebootVanModelParts {
  const group = new THREE.Group();

  const bodyBlue = ps1Mat(0x2563eb, true);
  const darkBlue = ps1Mat(0x1e3a8a, true);
  const roofWhite = ps1Mat(0xe2e8f0, true);
  const stripeCyan = ps1Mat(0x38bdf8, true);
  const trimSlate = ps1Mat(0x1f2937, true);
  const bumperSteel = ps1Mat(0x475569, true);
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x0f172a, flatShading: true });
  const tireMat = ps1Mat(0x111827, true);
  const hubMat = ps1Mat(0x94a3b8, true);
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const glowWhite = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
  const headLightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  // Ground contact shadow pad
  const shadowPad = new THREE.Mesh(
    new THREE.CircleGeometry(3.25, 10),
    new THREE.MeshBasicMaterial({ color: 0x04070d, transparent: true, opacity: 0.36, depthWrite: false })
  );
  shadowPad.rotation.x = -Math.PI / 2;
  shadowPad.scale.set(0.76, 1.15, 1);
  shadowPad.position.y = 0.03;
  group.add(shadowPad);

  // Underbody chassis rail
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.34, 4.95), trimSlate);
  chassis.position.set(0, 0.56, 0);
  group.add(chassis);

  // Lower flared armored skirt
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.72, 4.9), darkBlue);
  lowerBody.position.set(0, 1.04, -0.05);
  group.add(lowerBody);

  // Main stylized van cargo shell (tapered roof profile using slightly narrower top box)
  const midBody = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.88, 3.85), bodyBlue);
  midBody.position.set(0, 1.78, -0.58);
  group.add(midBody);

  const upperShell = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.62, 3.7), roofWhite);
  upperShell.position.set(0, 2.46, -0.58);
  group.add(upperShell);

  // Slight beveled roof crown
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.16, 3.45), stripeCyan);
  roofCap.position.set(0, 2.82, -0.58);
  group.add(roofCap);

  // Bold wrap-around cyan racing stripe
  const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.24, 3.92), stripeCyan);
  sideStripe.position.set(0, 1.56, -0.56);
  group.add(sideStripe);

  // Chunky tapered cab nose (+Z front)
  const cabBase = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.82, 1.32), bodyBlue);
  cabBase.position.set(0, 1.26, 1.88);
  group.add(cabBase);

  const hoodSlope = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.34, 0.92), stripeCyan);
  hoodSlope.position.set(0, 1.66, 1.98);
  hoodSlope.rotation.x = 0.26;
  group.add(hoodSlope);

  // Cab roof & angled windshield visor
  const cabTop = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.42, 1.05), roofWhite);
  cabTop.position.set(0, 2.44, 1.48);
  group.add(cabTop);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.78, 0.2), glassMat);
  windshield.position.set(0, 2.02, 1.96);
  windshield.rotation.x = -0.34;
  group.add(windshield);

  // Left & Right cab side windows + side mirrors
  for (const side of [-1, 1] as const) {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.82), glassMat);
    sideWin.position.set(side * 1.24, 2.04, 1.44);
    group.add(sideWin);

    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.1), trimSlate);
    mirrorArm.position.set(side * 1.4, 1.86, 1.72);
    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.2), bumperSteel);
    mirrorHead.position.set(side * 1.54, 1.88, 1.72);
    group.add(mirrorArm, mirrorHead);
  }

  // Front grille, heavy push bumper, and glowing low-poly headlights
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.36, 0.42), bumperSteel);
  frontBumper.position.set(0, 0.78, 2.6);
  group.add(frontBumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.42, 0.16), trimSlate);
  grille.position.set(0, 1.24, 2.54);
  group.add(grille);

  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.2), stripeCyan);
    slat.position.set(i * 0.24, 1.24, 2.56);
    group.add(slat);
  }

  for (const side of [-1, 1] as const) {
    const hlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.16), trimSlate);
    hlBezel.position.set(side * 0.96, 1.26, 2.54);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.18), headLightMat);
    hl.position.set(side * 0.96, 1.26, 2.56);
    group.add(hlBezel, hl);
  }

  // Rear double doors, bumper step, rear windows, taillights & side ladder
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.28, 0.36), bumperSteel);
  rearBumper.position.set(0, 0.74, -2.6);
  group.add(rearBumper);

  const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.72, 0.1), trimSlate);
  doorSeam.position.set(0, 1.74, -2.52);
  group.add(doorSeam);

  for (const side of [-1, 1] as const) {
    const rearWin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.48, 0.12), glassMat);
    rearWin.position.set(side * 0.56, 2.24, -2.51);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.46, 0.14), tailLightMat);
    tail.position.set(side * 1.12, 1.26, -2.52);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.14), roofWhite);
    handle.position.set(side * 0.2, 1.56, -2.53);
    group.add(rearWin, tail, handle);
  }

  // Chunky flared wheel arches + octagonal PS1 rubber wheels + hubcaps
  const tireGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.42, 8);
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.46, 6);
  hubGeo.rotateZ(Math.PI / 2);
  const fenderGeo = new THREE.BoxGeometry(0.46, 0.36, 1.38);

  for (const [wx, wz] of [
    [-1.36, -1.55],
    [1.36, -1.55],
    [-1.36, 1.55],
    [1.36, 1.55],
  ] as [number, number][]) {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.set(wx, 0.56, wz);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.set(wx, 0.56, wz);
    const fender = new THREE.Mesh(fenderGeo, trimSlate);
    fender.position.set(wx > 0 ? 1.24 : -1.24, 1.04, wz);
    group.add(tire, hub, fender);
  }

  // Side glowing Reboot Card console panels (both sides so it reads from every angle)
  for (const side of [-1, 1] as const) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.86, 1.52), trimSlate);
    frame.position.set(side * 1.35, 1.92, -0.55);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 1.24), glowCyan);
    screen.position.set(side * 1.36, 1.92, -0.55);
    // Stylized low-poly lightning/reboot cross bar
    const crossA = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.52), glowWhite);
    crossA.position.set(side * 1.37, 1.92, -0.55);
    const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.44, 0.16), glowWhite);
    crossB.position.set(side * 1.37, 1.92, -0.55);
    group.add(frame, screen, crossA, crossB);
  }

  // Roof rack rails & front spotlight bar
  for (const side of [-1, 1] as const) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 2.8), bumperSteel);
    rail.position.set(side * 0.96, 2.94, -0.58);
    group.add(rail);
  }
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 0.2), trimSlate);
  lightBar.position.set(0, 2.74, 1.72);
  const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.22), headLightMat);
  lightStrip.position.set(0, 2.74, 1.74);
  group.add(lightBar, lightStrip);

  // Iconic Rooftop Reboot Pad & Antenna Dish
  const roofBase = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.2, 0.28, 8), trimSlate);
  roofBase.position.set(0, 3.0, -0.45);
  group.add(roofBase);

  const dishRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.1, 5, 8),
    glowCyan
  );
  dishRing.rotation.x = Math.PI / 2;
  dishRing.position.set(0, 3.16, -0.45);
  group.add(dishRing);

  const padCore = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.78, 0.12, 8), glowWhite);
  padCore.position.set(0, 3.14, -0.45);
  group.add(padCore);

  // Four angled low-poly stabilizer pylons around the roof pad
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.14), bumperSteel);
    pylon.position.set(Math.cos(ang) * 1.05, 3.3, -0.45 + Math.sin(ang) * 1.05);
    pylon.rotation.z = Math.cos(ang) * 0.28;
    pylon.rotation.x = -Math.sin(ang) * 0.28;
    group.add(pylon);
  }

  // Floating rotating holographic Reboot Card + crystal diamond
  const holoCard = new THREE.Group();
  holoCard.position.set(0, 4.05, -0.45);
  const cardBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.94, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
  );
  const cardTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 1.02, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.75 })
  );
  const cardDiamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe824 })
  );
  cardDiamond.position.set(0, 0, 0.09);
  const cardDiamondBack = cardDiamond.clone();
  cardDiamondBack.position.set(0, 0, -0.09);
  holoCard.add(cardTrim, cardBody, cardDiamond, cardDiamondBack);
  group.add(holoCard);

  // Stylized tapered skyward cyan beacon beam
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.94, 22, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beacon.position.set(0, 14.1, -0.45);
  group.add(beacon);

  return { group, beacon, holoCard, dishRing };
}
