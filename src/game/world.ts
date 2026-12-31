import * as THREE from 'three';
import {
  createBarrelModel,
  createCampfireModel,
  createCarModel,
  createHayBaleModel,
  createPicnicTableModel,
  createRowboatModel,
  createShelfRackModel,
  createShippingContainerModel,
  createStreetlightModel,
} from './models';
import { applyPs1MaterialEffect } from './ps1Shader';
import { groundHeightAt, riverCenterXAt, WATER_LEVEL } from './rules';
import { PS1TextureBank } from './textures';
import { ISLAND_HALF_SIZE, IslandMapId, MaterialType, POIS } from './types';
import { buildCanyonIslandWorld } from './canyonWorld';
import { buildFrostbiteIslandWorld } from './frostbiteWorld';

export interface WorldCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isRamp?: boolean;
  rampDir?: 'px' | 'nx' | 'pz' | 'nz';
  rampLowY?: number;
  rampHighY?: number;
  isBuildingStructure?: boolean;
  buildId?: string;
}

export interface HarvestableObject {
  id: string;
  name: string;
  mesh: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  hp: number;
  maxHp: number;
  materialType: MaterialType;
  yieldPerHit: number;
  colliderId?: string;
  destroyed: boolean;
  shakeTimer: number;
}

export interface ChestSpawnPoint {
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface LootSpawnPoint {
  x: number;
  y: number;
  z: number;
}

export interface ForageSpawnPoint {
  x: number;
  y: number;
  z: number;
  kind: 'mushroom' | 'apple';
}

export interface VehicleSpawnPoint {
  x: number;
  y: number;
  z: number;
  rotY: number;
  kind: 'pickup' | 'motorcycle';
}

export interface BuiltWorld {
  group: THREE.Group;
  colliders: WorldCollider[];
  harvestables: HarvestableObject[];
  chestSpawns: ChestSpawnPoint[];
  lootSpawns: LootSpawnPoint[];
  launchPadSpawns: LootSpawnPoint[];
  forageSpawns: ForageSpawnPoint[];
  llamaSpawns: LootSpawnPoint[];
  vehicleSpawns?: VehicleSpawnPoint[];
  waterMesh: THREE.Mesh;
  minimapCanvas: HTMLCanvasElement;
  update?: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

type BuildingStyle = 'house' | 'office' | 'shop' | 'diner' | 'cabin';

function lamberMat(color: number, map?: THREE.Texture, doubleSide = false): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: map ? 0xffffff : color,
    map: map ?? null,
    flatShading: true,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
  return applyPs1MaterialEffect(mat, { affine: !!map });
}

function createWindowBandTexture(wallHex: string, winHex = '#1f2937', glowHex = '#fef08a'): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 64, 64);

  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect((i * 19) % 64, (i * 29) % 64, 4, 2);
  }
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const wx = 7 + col * 19;
      const wy = 9 + row * 28;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wx - 1, wy - 1, 12, 14);
      ctx.fillStyle = (row + col) % 3 === 1 ? glowHex : winHex;
      ctx.fillRect(wx, wy, 10, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(wx, wy, 4, 4);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createClockFaceTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 32;
  cv.height = 32;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(16, 16, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.fillStyle = '#111827';
    ctx.fillRect(15 + Math.cos(a) * 9, 15 + Math.sin(a) * 9, 2, 2);
  }
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 16);
  ctx.lineTo(16, 8);
  ctx.moveTo(16, 16);
  ctx.lineTo(22, 18);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

function createSignTexture(bg: string, fg: string, label: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 32;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 32);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 124, 28);
  ctx.fillStyle = fg;
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 17);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

export function buildBattleRoyaleWorld(textures: PS1TextureBank, mapId: IslandMapId = 'classic'): BuiltWorld {
  if (mapId === 'canyon') {
    return buildCanyonIslandWorld(textures);
  }
  if (mapId === 'frostbite') {
    return buildFrostbiteIslandWorld(textures);
  }
  const group = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const harvestables: HarvestableObject[] = [];
  const chestSpawns: ChestSpawnPoint[] = [];
  const lootSpawns: LootSpawnPoint[] = [];
  const launchPadSpawns: LootSpawnPoint[] = [];
  const forageSpawns: ForageSpawnPoint[] = [];
  const llamaSpawns: LootSpawnPoint[] = [];
  const vehicleSpawns: VehicleSpawnPoint[] = [];
  const disposables: { dispose: () => void }[] = [];

  let colCounter = 0;
  let harvCounter = 0;
  let houseSeed = 1;

  const addBoxCollider = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    extra?: Partial<WorldCollider>
  ): string => {
    const id = `col_${++colCounter}`;
    colliders.push({
      id,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: cy - h / 2,
      maxY: cy + h / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      ...extra,
    });
    return id;
  };

  const addWall = (
    cx: number,
    baseY: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, baseY + h / 2, cz);
    group.add(mesh);
    addBoxCollider(cx, baseY + h / 2, cz, w, h, d);
    return mesh;
  };

  const addPyramidRoofColliders = (
    cx: number,
    baseY: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    steps = 5
  ) => {
    const stepH = h / steps;
    for (let i = 0; i < steps; i++) {
      const frac = 1 - (i + 0.5) / steps;
      const tierW = Math.max(0.8, w * frac);
      const tierD = Math.max(0.8, d * frac);
      addBoxCollider(cx, baseY + (i + 0.5) * stepH, cz, tierW, stepH, tierD);
    }
  };

  const addGableRoofColliders = (
    cx: number,
    baseY: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    steps = 5
  ) => {
    const stepH = h / steps;
    for (let i = 0; i < steps; i++) {
      const frac = 1 - (i + 0.5) / steps;
      const tierW = Math.max(0.9, w * frac);
      addBoxCollider(cx, baseY + (i + 0.5) * stepH, cz, tierW, stepH, d);
    }
  };

  // =========================================================
  // 1. EXPANDED 1000m x 1000m LOW-POLY TERRAIN
  // =========================================================
  const terrainSize = ISLAND_HALF_SIZE * 2 + 180; // 1180m wide including underwater shelf
  const segs = 148;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);

    if (y < WATER_LEVEL - 0.5) {
      c.setHex(0x4b9aa8);
    } else if (y < 0.85) {
      c.setHex(0xd9c391);
    } else if (y > 11.8) {
      c.setHex(0x7c766d);
    } else if (y > 8.6) {
      c.setHex(0x989a7a);
    } else if (x > 140 && z < -40) {
      c.setHex(0x789c62);
    } else if (y > 5.8) {
      c.setHex(0xb4cb82);
    } else {
      c.setHex(0xffffff);
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshLambertMaterial({
    map: textures.grass,
    vertexColors: true,
    flatShading: true,
  });
  applyPs1MaterialEffect(terrainMat, { affine: true, jitterScale: 0.72 });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // =========================================================
  // 2. DARK DITHERED OCEAN & RIVER WATER PLANE
  // =========================================================
  const waterGeo = new THREE.PlaneGeometry(5200, 5200, 20, 20);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = lamberMat(0xffffff, textures.water);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  group.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // =========================================================
  // 3. SHARED MATERIALS & ARCHITECTURAL DETAIL BANK
  // =========================================================
  const roadMat = lamberMat(0xffffff, textures.asphalt);
  const dirtMat = lamberMat(0xffffff, textures.dirt);
  const concreteMat = lamberMat(0xffffff, textures.concrete);
  const woodMat = lamberMat(0xffffff, textures.woodPlank);
  const darkWoodMat = lamberMat(0x5c3a21);
  const brickMat = lamberMat(0xffffff, textures.brick);
  const stoneMat = lamberMat(0xffffff, textures.stone);
  const metalMat = lamberMat(0xffffff, textures.metal);
  const fenceMetalMat = lamberMat(0x64748b);
  const crateMat = lamberMat(0xffffff, textures.crate);
  const redWareMat = lamberMat(0xffffff, textures.warehouseRed);
  const blueWareMat = lamberMat(0xffffff, textures.warehouseBlue);
  const greyWareMat = lamberMat(0xffffff, textures.warehouseGrey);
  const greenWareMat = lamberMat(0xffffff, textures.shippingGreen);
  const bushMat = lamberMat(0x3a6e24);
  const hedgeMat = lamberMat(0x28541d);
  const darkPineMat = lamberMat(0x1f4b23);

  // Interior & rooftop materials
  const interiorWallMat = lamberMat(0xe7dec8);
  const oakWoodFloorMat = lamberMat(0x8e633b);
  const tileFloorMat = lamberMat(0xcbd5e1);
  const sofaNavyMat = lamberMat(0x2b4570);
  const sofaBurgundyMat = lamberMat(0x7c2d3b);
  const sofaOliveMat = lamberMat(0x4b5d3b);
  const rugBlueMat = lamberMat(0x1e40af);
  const rugRedMat = lamberMat(0x991b1b);
  const rugGoldMat = lamberMat(0xb45309);
  const bedSheetMat = lamberMat(0x38bdf8);
  const bedRedSheetMat = lamberMat(0xdc2626);
  const pillowMat = lamberMat(0xf8fafc);
  const tvScreenMat = lamberMat(0x1e293b);
  const counterCreamMat = lamberMat(0xe2e8f0);
  const stoveDarkMat = lamberMat(0x334155);
  const dinerRedMat = lamberMat(0xb91c1c);
  const dinerChromeMat = lamberMat(0x94a3b8);
  const acUnitMat = lamberMat(0x64748b);
  const acFanMat = lamberMat(0x1e293b);
  const skylightGlassMat = lamberMat(0x7dd3fc);
  const chimneyCapMat = lamberMat(0x1f2937);
  const doorFrameMat = lamberMat(0x452b18);

  const cityBrickTex = createWindowBandTexture('#8f4c3f', '#1e293b', '#fef08a');
  const cityConcTex = createWindowBandTexture('#7c828a', '#0f172a', '#bae6fd');
  const cityTanTex = createWindowBandTexture('#9c8e78', '#1e293b', '#fde68a');
  const citySlateTex = createWindowBandTexture('#4f6275', '#0f172a', '#fef08a');
  const clockTex = createClockFaceTexture();
  const durrrSignTex = createSignTexture('#ea580c', '#fef08a', 'DURRR BURGER');
  const booksSignTex = createSignTexture('#7f1d1d', '#fef3c7', 'BOOKS');
  const grocerySignTex = createSignTexture('#14532d', '#bbf7d0', 'GROCERY');
  const tackleSignTex = createSignTexture('#1e3a8a', '#bfdbfe', 'TACKLE');
  const anarchySignTex = createSignTexture('#7f1d1d', '#fde68a', 'ANARCHY BARN');
  const lodgeSignTex = createSignTexture('#451a03', '#fef3c7', 'LONELY LODGE');

  const cityBrickMat = lamberMat(0xffffff, cityBrickTex);
  const cityConcMat = lamberMat(0xffffff, cityConcTex);
  const cityTanMat = lamberMat(0xffffff, cityTanTex);
  const citySlateMat = lamberMat(0xffffff, citySlateTex);
  const clockFaceMat = lamberMat(0xffffff, clockTex);
  const durrrSignMat = lamberMat(0xffffff, durrrSignTex);
  const booksSignMat = lamberMat(0xffffff, booksSignTex);
  const grocerySignMat = lamberMat(0xffffff, grocerySignTex);
  const tackleSignMat = lamberMat(0xffffff, tackleSignTex);
  const anarchySignMat = lamberMat(0xffffff, anarchySignTex);
  const lodgeSignMat = lamberMat(0xffffff, lodgeSignTex);

  const roofMatCache = new Map<number, THREE.MeshLambertMaterial>();
  const getRoofMat = (hex: number): THREE.MeshLambertMaterial => {
    let m = roofMatCache.get(hex);
    if (!m) {
      m = lamberMat(hex);
      roofMatCache.set(hex, m);
      disposables.push(m);
    }
    return m;
  };

  // Shared interior prop geometries (lightweight instanced look without extra allocations per room)
  const geoSofaBase = new THREE.BoxGeometry(2.5, 0.48, 1.05);
  const geoSofaBack = new THREE.BoxGeometry(2.5, 0.65, 0.25);
  const geoSofaArm = new THREE.BoxGeometry(0.24, 0.56, 1.05);
  const geoCoffeeTable = new THREE.BoxGeometry(1.5, 0.42, 0.8);
  const geoRug = new THREE.BoxGeometry(3.4, 0.04, 2.4);
  const geoTvStand = new THREE.BoxGeometry(2.0, 0.55, 0.55);
  const geoTvScreen = new THREE.BoxGeometry(1.45, 0.88, 0.12);
  const geoDiningTable = new THREE.BoxGeometry(2.0, 0.78, 1.2);
  const geoChairSeat = new THREE.BoxGeometry(0.55, 0.46, 0.55);
  const geoChairBack = new THREE.BoxGeometry(0.55, 0.52, 0.12);
  const geoBedFrame = new THREE.BoxGeometry(1.65, 0.42, 2.35);
  const geoBedMattress = new THREE.BoxGeometry(1.5, 0.24, 2.15);
  const geoPillow = new THREE.BoxGeometry(0.95, 0.16, 0.45);
  const geoKitchenCounter = new THREE.BoxGeometry(2.6, 0.92, 0.82);
  const geoFridge = new THREE.BoxGeometry(0.88, 2.05, 0.82);
  const geoDesk = new THREE.BoxGeometry(1.9, 0.76, 0.95);
  const geoMonitor = new THREE.BoxGeometry(0.75, 0.48, 0.1);
  const geoAcBox = new THREE.BoxGeometry(1.8, 0.95, 1.5);
  const geoAcFan = new THREE.CylinderGeometry(0.45, 0.45, 0.14, 8);
  const geoVentPipe = new THREE.CylinderGeometry(0.24, 0.24, 1.35, 6);
  const geoVentCap = new THREE.ConeGeometry(0.45, 0.35, 6);
  const geoAntennaPole = new THREE.CylinderGeometry(0.06, 0.09, 3.2, 5);
  const geoDish = new THREE.ConeGeometry(0.75, 0.42, 8);
  const geoWinFrame = new THREE.BoxGeometry(1.65, 1.45, 0.14);
  const geoWinPane = new THREE.BoxGeometry(1.32, 1.15, 0.18);
  const geoWinSill = new THREE.BoxGeometry(1.85, 0.14, 0.28);

  disposables.push(
    roadMat,
    dirtMat,
    concreteMat,
    woodMat,
    darkWoodMat,
    brickMat,
    stoneMat,
    metalMat,
    fenceMetalMat,
    crateMat,
    redWareMat,
    blueWareMat,
    greyWareMat,
    greenWareMat,
    bushMat,
    hedgeMat,
    darkPineMat,
    interiorWallMat,
    oakWoodFloorMat,
    tileFloorMat,
    sofaNavyMat,
    sofaBurgundyMat,
    sofaOliveMat,
    rugBlueMat,
    rugRedMat,
    rugGoldMat,
    bedSheetMat,
    bedRedSheetMat,
    pillowMat,
    tvScreenMat,
    counterCreamMat,
    stoveDarkMat,
    dinerRedMat,
    dinerChromeMat,
    acUnitMat,
    acFanMat,
    skylightGlassMat,
    chimneyCapMat,
    doorFrameMat,
    cityBrickTex,
    cityConcTex,
    cityTanTex,
    citySlateTex,
    clockTex,
    durrrSignTex,
    booksSignTex,
    grocerySignTex,
    tackleSignTex,
    anarchySignTex,
    lodgeSignTex,
    cityBrickMat,
    cityConcMat,
    cityTanMat,
    citySlateMat,
    clockFaceMat,
    durrrSignMat,
    booksSignMat,
    grocerySignMat,
    tackleSignMat,
    anarchySignMat,
    lodgeSignMat,
    geoSofaBase,
    geoSofaBack,
    geoSofaArm,
    geoCoffeeTable,
    geoRug,
    geoTvStand,
    geoTvScreen,
    geoDiningTable,
    geoChairSeat,
    geoChairBack,
    geoBedFrame,
    geoBedMattress,
    geoPillow,
    geoKitchenCounter,
    geoFridge,
    geoDesk,
    geoMonitor,
    geoAcBox,
    geoAcFan,
    geoVentPipe,
    geoVentCap,
    geoAntennaPole,
    geoDish,
    geoWinFrame,
    geoWinPane,
    geoWinSill
  );

  // Furniture placement helpers
  const addCouch = (x: number, y: number, z: number, rotY: number, fabricMat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(geoSofaBase, fabricMat);
    base.position.y = 0.24;
    const back = new THREE.Mesh(geoSofaBack, fabricMat);
    back.position.set(0, 0.58, -0.4);
    const armL = new THREE.Mesh(geoSofaArm, fabricMat);
    armL.position.set(-1.14, 0.42, 0);
    const armR = new THREE.Mesh(geoSofaArm, fabricMat);
    armR.position.set(1.14, 0.42, 0);
    const tbl = new THREE.Mesh(geoCoffeeTable, darkWoodMat);
    tbl.position.set(0, 0.21, 1.2);
    g.add(base, back, armL, armR, tbl);
    group.add(g);
    const alongZ = Math.abs(Math.sin(rotY)) > 0.5;
    addBoxCollider(x, y + 0.45, z, alongZ ? 1.15 : 2.55, 0.9, alongZ ? 2.55 : 1.15);
  };

  const addTvConsole = (x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const stand = new THREE.Mesh(geoTvStand, darkWoodMat);
    stand.position.y = 0.275;
    const tv = new THREE.Mesh(geoTvScreen, tvScreenMat);
    tv.position.set(0, 1.0, 0);
    g.add(stand, tv);
    group.add(g);
  };

  const addDiningSet = (x: number, y: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const tbl = new THREE.Mesh(geoDiningTable, woodMat);
    tbl.position.y = 0.39;
    g.add(tbl);
    for (const [cxOff, czOff, cRot] of [
      [-1.25, 0, Math.PI / 2],
      [1.25, 0, -Math.PI / 2],
      [0, -0.95, 0],
      [0, 0.95, Math.PI],
    ] as const) {
      const seat = new THREE.Mesh(geoChairSeat, darkWoodMat);
      seat.position.set(cxOff, 0.23, czOff);
      const back = new THREE.Mesh(geoChairBack, darkWoodMat);
      back.position.set(cxOff - Math.sin(cRot) * 0.22, 0.65, czOff - Math.cos(cRot) * 0.22);
      back.rotation.y = cRot;
      g.add(seat, back);
    }
    group.add(g);
    addBoxCollider(x, y + 0.4, z, 2.0, 0.8, 1.2);
  };

  const addBed = (x: number, y: number, z: number, rotY: number, sheetMat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const frame = new THREE.Mesh(geoBedFrame, darkWoodMat);
    frame.position.y = 0.21;
    const mat = new THREE.Mesh(geoBedMattress, sheetMat);
    mat.position.y = 0.52;
    const pil = new THREE.Mesh(geoPillow, pillowMat);
    pil.position.set(0, 0.68, -0.78);
    g.add(frame, mat, pil);
    group.add(g);
    const alongX = Math.abs(Math.sin(rotY)) > 0.5;
    addBoxCollider(x, y + 0.35, z, alongX ? 2.35 : 1.65, 0.7, alongX ? 1.65 : 2.35);
  };

  const addKitchenBlock = (x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const cnt = new THREE.Mesh(geoKitchenCounter, counterCreamMat);
    cnt.position.set(-0.4, 0.46, 0);
    const stove = new THREE.Mesh(geoChairSeat, stoveDarkMat);
    stove.scale.set(1.3, 0.45, 1.25);
    stove.position.set(-0.4, 0.96, 0);
    const fridge = new THREE.Mesh(geoFridge, dinerChromeMat);
    fridge.position.set(1.45, 1.025, 0);
    g.add(cnt, stove, fridge);
    group.add(g);
    const alongZ = Math.abs(Math.sin(rotY)) > 0.5;
    addBoxCollider(x, y + 0.5, z, alongZ ? 0.95 : 3.4, 1.0, alongZ ? 3.4 : 0.95);
  };

  const addOfficeDesk = (x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const desk = new THREE.Mesh(geoDesk, darkWoodMat);
    desk.position.y = 0.38;
    const mon = new THREE.Mesh(geoMonitor, tvScreenMat);
    mon.position.set(-0.25, 1.0, -0.15);
    const chair = new THREE.Mesh(geoChairSeat, stoveDarkMat);
    chair.position.set(0.1, 0.25, 0.72);
    g.add(desk, mon, chair);
    group.add(g);
    const alongZ = Math.abs(Math.sin(rotY)) > 0.5;
    addBoxCollider(x, y + 0.42, z, alongZ ? 1.0 : 1.9, 0.84, alongZ ? 1.9 : 1.0);
  };

  const addFireplace = (x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.9, 0.95), stoneMat);
    hearth.position.y = 0.95;
    const flue = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.8, 0.75), stoneMat);
    flue.position.y = 3.2;
    const firebox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.3), chimneyCapMat);
    firebox.position.set(0, 0.52, 0.38);
    g.add(hearth, flue, firebox);
    group.add(g);
  };

  // =========================================================
  // 4. ROAD STRIPS & WOODEN BRIDGES ACROSS 1000m ISLAND
  // =========================================================
  const roadPoints: Array<{ x1: number; z1: number; x2: number; z2: number; w: number; asphalt?: boolean }> = [];

  const addRoadStrip = (x1: number, z1: number, x2: number, z2: number, width: number, mat: THREE.Material, asphalt = false) => {
    roadPoints.push({ x1, z1, x2, z2, w: width, asphalt });
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(len / 14));
    const angle = Math.atan2(dx, dz);

    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const mx = x1 + dx * ((t0 + t1) * 0.5);
      const mz = z1 + dz * ((t0 + t1) * 0.5);
      const h0 = groundHeightAt(x1 + dx * t0, z1 + dz * t0);
      const h1 = groundHeightAt(x1 + dx * t1, z1 + dz * t1);
      if ((h0 + h1) * 0.5 < WATER_LEVEL - 0.15) continue;
      const segLen = len / steps + 0.55;
      const my = (h0 + h1) * 0.5 + 0.1;
      const slope = Math.atan2(h1 - h0, len / steps);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, segLen), mat);
      strip.position.set(mx, my, mz);
      strip.rotation.order = 'YXZ';
      strip.rotation.y = angle;
      strip.rotation.x = -slope;
      group.add(strip);
    }
  };

  // 4 Wooden bridges spanning the longer river
  const bridgeZs = [-38, 120, 235, 345];
  const buildWoodenBridge = (bz: number, minLength = 38, width = 9.0) => {
    const cx = riverCenterXAt(bz);
    // Scan outward from river center to find dry banks on both sides
    let westX = cx - minLength / 2;
    let eastX = cx + minLength / 2;
    for (let dx = 10; dx <= 52; dx += 2) {
      if (groundHeightAt(cx - dx, bz) >= WATER_LEVEL + 0.65) {
        westX = Math.min(westX, cx - dx - 2.5);
        break;
      }
    }
    for (let dx = 10; dx <= 52; dx += 2) {
      if (groundHeightAt(cx + dx, bz) >= WATER_LEVEL + 0.65) {
        eastX = Math.max(eastX, cx + dx + 2.5);
        break;
      }
    }
    const bridgeCx = (westX + eastX) * 0.5;
    const length = Math.max(minLength, eastX - westX);
    const westBankY = Math.max(WATER_LEVEL + 0.4, groundHeightAt(westX - 6.5, bz));
    const eastBankY = Math.max(WATER_LEVEL + 0.4, groundHeightAt(eastX + 6.5, bz));
    const deckY = Math.max(WATER_LEVEL + 2.2, Math.max(westBankY, eastBankY) + 0.45);

    // Main deck slab & plank cross-stripes
    const deck = new THREE.Mesh(new THREE.BoxGeometry(length, 0.48, width), woodMat);
    deck.position.set(bridgeCx, deckY, bz);
    group.add(deck);
    addBoxCollider(bridgeCx, deckY, bz, length, 0.48, width);

    for (let px = westX + 1.2; px <= eastX - 1.2; px += 2.2) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.52, width + 0.14), darkWoodMat);
      plank.position.set(px, deckY - 0.01, bz);
      group.add(plank);
    }

    // Stone abutments anchoring both ends into the riverbanks
    for (const ax of [westX, eastX]) {
      const abutH = Math.max(2.6, deckY - (WATER_LEVEL - 2.5));
      const abut = new THREE.Mesh(new THREE.BoxGeometry(2.8, abutH, width + 0.8), stoneMat);
      abut.position.set(ax, deckY - abutH / 2 - 0.1, bz);
      group.add(abut);
      // Lower river-bank support collider only (kept below ramp slope so actors never hit an invisible wall)
      const supportTop = Math.min(westBankY, eastBankY) - 0.65;
      const supportH = Math.max(1.2, supportTop - (WATER_LEVEL - 2.5));
      addBoxCollider(ax, (WATER_LEVEL - 2.5) + supportH * 0.5, bz, 2.2, supportH, width + 0.4);
    }

    // Full-depth timber pilings & cross beams reaching down into the riverbed
    const pilingCount = Math.max(4, Math.ceil(length / 8));
    for (let i = 0; i <= pilingCount; i++) {
      const px = westX + (i / pilingCount) * length;
      const bedY = Math.min(WATER_LEVEL - 3.2, groundHeightAt(px, bz) - 0.8);
      const railTopY = deckY + 1.15;
      const postH = Math.max(2.0, railTopY - bedY);
      if (i > 0 && i < pilingCount) {
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, width + 0.3), darkWoodMat);
        cross.position.set(px, deckY - 0.45, bz);
        group.add(cross);
      }
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.44, postH, 0.44), darkWoodMat);
        post.position.set(px, bedY + postH * 0.5, bz + side * (width / 2 - 0.25));
        group.add(post);
      }
    }

    // Open top/mid handrails & collisions
    for (const side of [-1, 1]) {
      const railZ = bz + side * (width / 2 - 0.25);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.24, 0.24), darkWoodMat);
      rail.position.set(bridgeCx, deckY + 1.05, railZ);
      group.add(rail);
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.16, 0.18), woodMat);
      midRail.position.set(bridgeCx, deckY + 0.58, railZ);
      group.add(midRail);
      addBoxCollider(bridgeCx, deckY + 0.58, railZ, length, 1.15, 0.35);
    }

    // Walkable approach ramps with dynamic slope direction
    const rampLen = 7.4;
    for (const dir of [-1, 1] as const) {
      const innerX = dir === -1 ? westX : eastX;
      const bankY = dir === -1 ? westBankY : eastBankY;
      const rx = innerX + dir * (rampLen * 0.5);
      const dy = deckY - bankY;
      const rampSlopeLen = Math.hypot(rampLen, dy);
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(rampSlopeLen + 0.5, 0.44, width), woodMat);
      ramp.position.set(rx, (deckY + bankY) * 0.5 - 0.04, bz);
      // dir=-1: innerX is right (+x) at deckY, outer is left (-x) at bankY
      ramp.rotation.z = dir === -1 ? Math.atan2(dy, rampLen) : -Math.atan2(dy, rampLen);
      group.add(ramp);
      const goesUpToPx = dir === -1 ? deckY >= bankY : bankY >= deckY;
      addBoxCollider(rx, (deckY + bankY) * 0.5 - 0.04, bz, rampLen + 0.3, Math.max(0.5, Math.abs(dy) + 0.25), width, {
        isRamp: true,
        rampDir: goesUpToPx ? 'px' : 'nx',
        rampLowY: Math.min(bankY, deckY) - 0.12,
        rampHighY: Math.max(bankY, deckY) + 0.24,
      });
    }
  };

  for (const bz of bridgeZs) {
    buildWoodenBridge(bz, bz === 345 ? 46 : 38, bz === -38 ? 9.8 : 8.5);
  }

  // Road network linking all 10 POIs
  const b0x = riverCenterXAt(-38);
  const b1x = riverCenterXAt(120);
  const b2x = riverCenterXAt(235);
  addRoadStrip(-225, -210, -200, -12, 6.8, roadMat, true); // Pleasant -> Tilted
  addRoadStrip(-225, -210, -105, -285, 6.0, dirtMat); // Pleasant -> North road
  addRoadStrip(-105, -285, 115, -295, 6.0, dirtMat); // North road -> Anarchy Acres
  addRoadStrip(115, -295, 245, -155, 6.0, dirtMat); // Anarchy Acres -> Wailing Woods
  addRoadStrip(-200, -12, b0x - 20, -38, 6.8, roadMat, true); // Tilted -> Bridge 0
  addRoadStrip(b0x + 20, -38, 34, -10, 6.8, dirtMat); // Bridge 0 -> Dusty Depot
  addRoadStrip(34, -10, 245, -155, 6.0, dirtMat); // Dusty -> Wailing Woods
  addRoadStrip(34, -10, 345, 20, 6.0, dirtMat); // Dusty -> Lonely Lodge
  addRoadStrip(34, -10, 210, 195, 6.8, roadMat, true); // Dusty -> Retail Row
  addRoadStrip(210, 195, 345, 20, 5.8, dirtMat); // Retail Row -> Lonely Lodge
  addRoadStrip(-200, -12, -205, 210, 6.8, roadMat, true); // Tilted -> Greasy Grove
  addRoadStrip(-200, -12, -95, 135, 6.4, roadMat, true); // Tilted -> Salty Springs
  addRoadStrip(-95, 135, -205, 210, 6.2, dirtMat); // Salty -> Greasy Grove
  addRoadStrip(-95, 135, b1x - 20, 120, 6.2, roadMat, true); // Salty -> Bridge 1
  addRoadStrip(b1x + 20, 120, 210, 195, 6.2, dirtMat); // Bridge 1 -> Retail Row
  addRoadStrip(-205, 210, b2x - 20, 235, 5.8, dirtMat); // Greasy -> Bridge 2
  addRoadStrip(b2x + 20, 235, 210, 195, 5.8, dirtMat); // Bridge 2 -> Retail Row

  // =========================================================
  // 5. DETAILED ARCHITECTURAL BUILDING & INTERIOR BUILDER
  // =========================================================
  const buildHouse = (
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    wallMat: THREE.Material,
    roofColor: number,
    doorSide: 'n' | 's' | 'e' | 'w' = 's',
    addChest = true,
    flatRoof = false,
    floors = 1,
    style: BuildingStyle = 'house'
  ) => {
    houseSeed += 1;
    const baseY = groundHeightAt(cx, cz);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.28, d + 0.6), concreteMat);
    floor.position.set(cx, baseY + 0.14, cz);
    group.add(floor);
    addBoxCollider(cx, baseY + 0.14, cz, w + 0.6, 0.28, d + 0.6);
    const fy = baseY + 0.28;

    // Warm interior hardwood or commercial tile floor finish inside footprint
    {
      const floorSlabMat = style === 'shop' || style === 'diner' || style === 'office' ? tileFloorMat : oakWoodFloorMat;
      const innerFloor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 0.04, d - 0.5), floorSlabMat);
      innerFloor.position.set(cx, fy + 0.02, cz);
      group.add(innerFloor);
    }

    const wt = 0.36;
    const doorW = 2.6;
    const doorH = Math.min(3.1, h - 0.75);
    const lintelH = Math.max(0.75, h - doorH);
    const roofMat = getRoofMat(roofColor);

    if (doorSide === 'n') {
      const segW = (w - doorW) / 2;
      addWall(cx - (w - segW) / 2, fy, cz - d / 2, segW, h, wt, wallMat);
      addWall(cx + (w - segW) / 2, fy, cz - d / 2, segW, h, wt, wallMat);
      addWall(cx, fy + doorH, cz - d / 2, doorW, lintelH, wt, wallMat);
    } else {
      addWall(cx, fy, cz - d / 2, w, h, wt, wallMat);
    }

    if (doorSide === 's') {
      const segW = (w - doorW) / 2;
      addWall(cx - (w - segW) / 2, fy, cz + d / 2, segW, h, wt, wallMat);
      addWall(cx + (w - segW) / 2, fy, cz + d / 2, segW, h, wt, wallMat);
      addWall(cx, fy + doorH, cz + d / 2, doorW, lintelH, wt, wallMat);
    } else {
      addWall(cx, fy, cz + d / 2, w, h, wt, wallMat);
    }

    if (doorSide === 'w') {
      const segD = (d - doorW) / 2;
      addWall(cx - w / 2, fy, cz - (d - segD) / 2, wt, h, segD, wallMat);
      addWall(cx - w / 2, fy, cz + (d - segD) / 2, wt, h, segD, wallMat);
      addWall(cx - w / 2, fy + doorH, cz, wt, lintelH, doorW, wallMat);
    } else {
      addWall(cx - w / 2, fy, cz, wt, h, d, wallMat);
    }

    if (doorSide === 'e') {
      const segD = (d - doorW) / 2;
      addWall(cx + w / 2, fy, cz - (d - segD) / 2, wt, h, segD, wallMat);
      addWall(cx + w / 2, fy, cz + (d - segD) / 2, wt, h, segD, wallMat);
      addWall(cx + w / 2, fy + doorH, cz, wt, lintelH, doorW, wallMat);
    } else {
      addWall(cx + w / 2, fy, cz, wt, h, d, wallMat);
    }

    // Exterior framed glass windows on houses, shops, diners & cabins (Tilted offices already use baked window wall textures)
    if (style !== 'office') {
      const addExtWindow = (wx: number, wy: number, wz: number, rotY: number) => {
        const frame = new THREE.Mesh(geoWinFrame, doorFrameMat);
        frame.position.set(wx, wy, wz);
        frame.rotation.y = rotY;
        const pane = new THREE.Mesh(geoWinPane, skylightGlassMat);
        pane.position.set(wx, wy, wz);
        pane.rotation.y = rotY;
        const sill = new THREE.Mesh(geoWinSill, concreteMat);
        sill.position.set(wx, wy - 0.72, wz);
        sill.rotation.y = rotY;
        group.add(frame, pane, sill);
      };

      const wy1 = fy + 2.15;
      const wy2 = fy + Math.min(h - 1.5, 5.45);
      const hasSecondRow = floors >= 2 && h >= 6.4;
      const fOffX = Math.max(2.6, w * 0.31);
      const fOffZ = Math.max(2.5, d * 0.3);

      // North & South facades
      for (const side of ['n', 's'] as const) {
        const wz = side === 'n' ? cz - d / 2 - 0.12 : cz + d / 2 + 0.12;
        const ry = side === 'n' ? Math.PI : 0;
        addExtWindow(cx - fOffX, wy1, wz, ry);
        addExtWindow(cx + fOffX, wy1, wz, ry);
        if (hasSecondRow) {
          addExtWindow(cx - fOffX, wy2, wz, ry);
          addExtWindow(cx + fOffX, wy2, wz, ry);
          addExtWindow(cx, wy2, wz, ry);
        } else if (doorSide !== side) {
          addExtWindow(cx, wy1, wz, ry);
        }
      }
      // West & East facades
      for (const side of ['w', 'e'] as const) {
        const wx = side === 'w' ? cx - w / 2 - 0.12 : cx + w / 2 + 0.12;
        const ry = side === 'w' ? -Math.PI / 2 : Math.PI / 2;
        if (doorSide !== side) {
          addExtWindow(wx, wy1, cz, ry);
        } else {
          addExtWindow(wx, wy1, cz - fOffZ, ry);
          addExtWindow(wx, wy1, cz + fOffZ, ry);
        }
        if (hasSecondRow) {
          addExtWindow(wx, wy2, cz - fOffZ * 0.72, ry);
          addExtWindow(wx, wy2, cz + fOffZ * 0.72, ry);
        }
      }
    }

    // Crisp doorframe trim posts + threshold step
    {
      const jambH = doorH;
      const stepW = doorSide === 'n' || doorSide === 's' ? doorW + 0.4 : 0.7;
      const stepD = doorSide === 'n' || doorSide === 's' ? 0.7 : doorW + 0.4;
      const dx = doorSide === 'w' ? -w / 2 : doorSide === 'e' ? w / 2 : 0;
      const dz = doorSide === 'n' ? -d / 2 : doorSide === 's' ? d / 2 : 0;
      const jamb1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, jambH, 0.44), doorFrameMat);
      const jamb2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, jambH, 0.44), doorFrameMat);
      if (doorSide === 'n' || doorSide === 's') {
        jamb1.position.set(cx - doorW / 2 + 0.08, fy + jambH / 2, cz + dz);
        jamb2.position.set(cx + doorW / 2 - 0.08, fy + jambH / 2, cz + dz);
      } else {
        jamb1.rotation.y = Math.PI / 2;
        jamb2.rotation.y = Math.PI / 2;
        jamb1.position.set(cx + dx, fy + jambH / 2, cz - doorW / 2 + 0.08);
        jamb2.position.set(cx + dx, fy + jambH / 2, cz + doorW / 2 - 0.08);
      }
      const step = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.16, stepD), stoneMat);
      step.position.set(cx + dx * 1.06, baseY + 0.1, cz + dz * 1.06);
      group.add(jamb1, jamb2, step);
    }

    // MULTI-STORY WALKABLE UPPER FLOOR & INTERIOR STAIRCASE
    const hasUpperFloor = floors >= 2 && h >= 6.4;
    const upperFloorY = fy + Math.min(3.55, h * 0.48);

    if (hasUpperFloor) {
      const shaftW = 2.9;
      const deckW = w - wt - shaftW;
      const deckCx = cx - shaftW * 0.5;
      const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.24, d - wt), woodMat);
      upperDeck.position.set(deckCx, upperFloorY, cz);
      group.add(upperDeck);
      addBoxCollider(deckCx, upperFloorY, cz, deckW, 0.24, d - wt);

      const rampStartZ = cz + d * 0.22;
      const rampEndZ = cz - d * 0.24;
      const rampLen = Math.max(3.4, rampStartZ - rampEndZ);
      const rampMidZ = (rampStartZ + rampEndZ) * 0.5;
      const stairX = cx + w * 0.5 - shaftW * 0.55;
      const rise = upperFloorY - fy;
      const rampSlopeLen = Math.hypot(rampLen, rise);
      const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(shaftW - 0.45, 0.22, rampSlopeLen), darkWoodMat);
      rampMesh.position.set(stairX, fy + rise * 0.5, rampMidZ);
      rampMesh.rotation.x = Math.atan2(rise, rampLen);
      group.add(rampMesh);
      addBoxCollider(stairX, fy + rise * 0.5, rampMidZ, shaftW - 0.45, Math.max(0.4, rise), rampLen, {
        isRamp: true,
        rampDir: 'nz',
        rampLowY: fy,
        rampHighY: upperFloorY + 0.14,
      });

      const landBackD = Math.max(1.8, (d - wt) * 0.5 - (cz - rampEndZ));
      if (landBackD > 0.6) {
        const landZ = cz - (d - wt) * 0.5 + landBackD * 0.5;
        const landing = new THREE.Mesh(new THREE.BoxGeometry(shaftW, 0.24, landBackD), woodMat);
        landing.position.set(stairX, upperFloorY, landZ);
        group.add(landing);
        addBoxCollider(stairX, upperFloorY, landZ, shaftW, 0.24, landBackD);
      }

      const railLen = Math.max(2.2, d * 0.48);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, railLen), darkWoodMat);
      rail.position.set(stairX - (shaftW - 0.4) * 0.5, upperFloorY + 0.52, rampMidZ);
      group.add(rail);
      addBoxCollider(stairX - (shaftW - 0.4) * 0.5, upperFloorY + 0.52, rampMidZ, 0.18, 0.85, railLen);

      if (style === 'office') {
        addOfficeDesk(cx - w * 0.24, upperFloorY + 0.12, cz - d * 0.22, 0);
        addOfficeDesk(cx - w * 0.24, upperFloorY + 0.12, cz + d * 0.2, Math.PI);
      } else {
        addBed(cx - w * 0.26, upperFloorY + 0.12, cz - d * 0.22, 0, houseSeed % 2 === 0 ? bedSheetMat : bedRedSheetMat);
        const rug2 = new THREE.Mesh(geoRug, houseSeed % 2 === 0 ? rugBlueMat : rugGoldMat);
        rug2.position.set(cx - w * 0.15, upperFloorY + 0.14, cz + d * 0.12);
        group.add(rug2);
        addTvConsole(cx - w * 0.28, upperFloorY + 0.12, cz + d * 0.28, Math.PI);
      }
      lootSpawns.push({ x: cx - w * 0.2, y: upperFloorY + 0.2, z: cz + d * 0.16 });
    }

    // GROUND-FLOOR INTERIOR PARTITION WALLS & FURNITURE
    const backZ = cz - d * 0.5 + 1.35;
    const leftX = cx - w * 0.5 + 1.55;
    const rightX = cx + w * 0.5 - 1.55;

    if (w >= 10.5 && d >= 9.5 && !hasUpperFloor) {
      const partMat = style === 'cabin' ? woodMat : interiorWallMat;
      const partW = w * 0.36;
      const px = doorSide === 'w' ? cx + w * 0.16 : cx - w * 0.16;
      addWall(px, fy, cz - d * 0.06, partW, Math.min(3.3, h - 0.3), 0.24, partMat);
    }

    const fxSafe = doorSide === 'w' ? cx + 0.65 : doorSide === 'e' ? cx - 0.65 : cx;
    const fzSafe = doorSide === 's' ? cz - 0.45 : doorSide === 'n' ? cz + 0.45 : cz;

    if (style === 'house') {
      const rug = new THREE.Mesh(geoRug, houseSeed % 3 === 0 ? rugBlueMat : houseSeed % 3 === 1 ? rugRedMat : rugGoldMat);
      rug.position.set(fxSafe - 0.4, fy + 0.04, fzSafe + 0.15);
      group.add(rug);

      const couchMat = houseSeed % 3 === 0 ? sofaNavyMat : houseSeed % 3 === 1 ? sofaBurgundyMat : sofaOliveMat;
      addCouch(cx - w * 0.22, fy, cz - d * 0.22, 0, couchMat);
      if (doorSide !== 'w') {
        addTvConsole(leftX, fy, cz + (doorSide === 's' ? -0.6 : 0.6), Math.PI / 2);
      } else {
        addTvConsole(cx, fy, backZ, 0);
      }
      if (!hasUpperFloor) {
        addDiningSet(cx + w * 0.2, fy, cz - d * 0.18, 0);
      } else {
        addKitchenBlock(cx - w * 0.22, fy, cz + d * 0.22, Math.PI);
      }
      if (!hasUpperFloor && w >= 10 && doorSide !== 'e') {
        addBed(rightX - 0.35, fy, cz + d * 0.2, Math.PI, houseSeed % 2 === 0 ? bedSheetMat : bedRedSheetMat);
      }
    } else if (style === 'office') {
      const lobbyRug = new THREE.Mesh(geoRug, rugBlueMat);
      lobbyRug.scale.set(1.25, 1, 1.15);
      lobbyRug.position.set(fxSafe - 0.6, fy + 0.04, cz);
      group.add(lobbyRug);
      addOfficeDesk(cx - w * 0.24, fy, cz - d * 0.24, 0);
      addCouch(cx - w * 0.24, fy, cz + d * 0.2, Math.PI, sofaNavyMat);
      const shelf = createShelfRackModel();
      shelf.position.set(leftX - 0.4, fy, cz);
      shelf.rotation.y = Math.PI / 2;
      group.add(shelf);
    } else if (style === 'shop') {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.05, 0.9), counterCreamMat);
      counter.position.set(cx + w * 0.16, fy + 0.525, cz - d * 0.2);
      group.add(counter);
      addBoxCollider(cx + w * 0.16, fy + 0.525, cz - d * 0.2, 4.2, 1.05, 0.9);
      const reg = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.5), stoveDarkMat);
      reg.position.set(cx + w * 0.16, fy + 1.25, cz - d * 0.2);
      group.add(reg);

      for (const sxOff of [-w * 0.28, -w * 0.06]) {
        const rack = createShelfRackModel();
        rack.position.set(cx + sxOff, fy, cz - d * 0.12);
        group.add(rack);
        addBoxCollider(cx + sxOff, fy + 1.7, cz - d * 0.12, 2.4, 3.4, 1.0);
      }
    } else if (style === 'diner') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.05, 1.0), dinerRedMat);
      bar.position.set(cx - w * 0.1, fy + 0.525, cz - d * 0.26);
      const barTop = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.1, 1.15), dinerChromeMat);
      barTop.position.set(cx - w * 0.1, fy + 1.08, cz - d * 0.26);
      group.add(bar, barTop);
      addBoxCollider(cx - w * 0.1, fy + 0.55, cz - d * 0.26, 5.8, 1.1, 1.15);

      for (const bxOff of [-w * 0.28, w * 0.24]) {
        const booth1 = new THREE.Mesh(geoSofaBase, dinerRedMat);
        booth1.scale.set(0.8, 1.2, 0.75);
        booth1.position.set(cx + bxOff, fy + 0.28, cz + d * 0.12);
        const bTable = new THREE.Mesh(geoCoffeeTable, dinerChromeMat);
        bTable.scale.set(1.2, 1.5, 1.0);
        bTable.position.set(cx + bxOff, fy + 0.34, cz + d * 0.24);
        group.add(booth1, bTable);
      }
    } else if (style === 'cabin') {
      const cabinRug = new THREE.Mesh(geoRug, rugRedMat);
      cabinRug.position.set(cx, fy + 0.04, cz + 0.3);
      group.add(cabinRug);
      addFireplace(cx, fy, cz - d * 0.5 + 0.58, 0);
      addBed(leftX + 0.1, fy, cz - d * 0.16, 0, bedRedSheetMat);
      addDiningSet(cx + w * 0.18, fy, cz + d * 0.12, 0);
    }

    // DETAILED ARCHITECTURAL ROOFTOPS (FLAT PARAPETS & GABLED EXTRAS)
    if (flatRoof) {
      const roofY = fy + h;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.45, d + 0.5), roofMat);
      cap.position.set(cx, roofY + 0.22, cz);
      group.add(cap);
      addBoxCollider(cx, roofY + 0.22, cz, w + 0.5, 0.45, d + 0.5);

      const pw = 0.36;
      const ph = 0.88;
      addWall(cx, roofY + 0.45, cz - d / 2, w + 0.5, ph, pw, concreteMat);
      addWall(cx, roofY + 0.45, cz + d / 2, w + 0.5, ph, pw, concreteMat);
      addWall(cx - w / 2, roofY + 0.45, cz, pw, ph, d + 0.5, concreteMat);
      addWall(cx + w / 2, roofY + 0.45, cz, pw, ph, d + 0.5, concreteMat);

      for (const acOff of [
        { x: w * 0.22, z: -d * 0.18 },
        { x: w * 0.22, z: d * 0.16 },
      ]) {
        const ac = new THREE.Mesh(geoAcBox, acUnitMat);
        ac.position.set(cx + acOff.x, roofY + 0.92, cz + acOff.z);
        const fan = new THREE.Mesh(geoAcFan, acFanMat);
        fan.position.set(cx + acOff.x, roofY + 1.42, cz + acOff.z);
        group.add(ac, fan);
        addBoxCollider(cx + acOff.x, roofY + 0.92, cz + acOff.z, 1.8, 0.95, 1.5);
      }

      const skyFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 2.4), metalMat);
      skyFrame.position.set(cx - w * 0.18, roofY + 0.58, cz + d * 0.15);
      const skyGlass = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.32, 1.9), skylightGlassMat);
      skyGlass.position.set(cx - w * 0.18, roofY + 0.6, cz + d * 0.15);
      group.add(skyFrame, skyGlass);

      if (floors >= 3) {
        const phMesh = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 3.2), metalMat);
        phMesh.position.set(cx - w * 0.2, roofY + 1.55, cz - d * 0.22);
        const phCap = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.28, 3.5), roofMat);
        phCap.position.set(cx - w * 0.2, roofY + 2.75, cz - d * 0.22);
        group.add(phMesh, phCap);
        addBoxCollider(cx - w * 0.2, roofY + 1.55, cz - d * 0.22, 3.4, 2.2, 3.2);
        chestSpawns.push({ x: cx + w * 0.02, y: roofY + 0.5, z: cz - d * 0.02, rotY: 0 });
      }

      const ant = new THREE.Mesh(geoAntennaPole, metalMat);
      ant.position.set(cx - w * 0.34, roofY + 2.05, cz - d * 0.34);
      const dish = new THREE.Mesh(geoDish, dinerChromeMat);
      dish.position.set(cx - w * 0.34, roofY + 2.9, cz - d * 0.34);
      dish.rotation.x = 0.7;
      group.add(ant, dish);
    } else {
      const roofH = floors > 1 ? 3.2 : 2.6;
      const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 0.22, d + 1.0), darkWoodMat);
      eave.position.set(cx, fy + h + 0.05, cz);
      group.add(eave);
      // Solid attic floor / ceiling slab collider so players never fall through pitched attics
      addBoxCollider(cx, fy + h + 0.05, cz, w + 1.0, 0.22, d + 1.0);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1, 1, 4),
        roofMat
      );
      roof.rotation.y = Math.PI / 4;
      roof.scale.set((w + 1.05) / Math.SQRT2, roofH, (d + 1.05) / Math.SQRT2);
      roof.position.set(cx, fy + h + roofH * 0.5 + 0.06, cz);
      group.add(roof);
      addPyramidRoofColliders(cx, fy + h + 0.16, cz, w + 1.05, roofH, d + 1.05, 5);

      const chimX = cx + w * 0.28;
      const chimZ = cz - d * 0.24;
      const chim = new THREE.Mesh(new THREE.BoxGeometry(1.05, roofH + 1.4, 1.05), brickMat);
      chim.position.set(chimX, fy + h + roofH * 0.5 + 0.55, chimZ);
      const chimTop = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.22, 1.25), chimneyCapMat);
      chimTop.position.set(chimX, fy + h + roofH + 1.35, chimZ);
      group.add(chim, chimTop);
      addBoxCollider(chimX, fy + h + roofH * 0.5 + 0.55, chimZ, 1.05, roofH + 1.4, 1.05);

      const dormerZ = doorSide === 'n' ? cz - d * 0.26 : cz + d * 0.26;
      const dormerBox = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 1.8), wallMat);
      dormerBox.position.set(cx, fy + h + 1.05, dormerZ);
      const dormerWin = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.85, 0.16), skylightGlassMat);
      dormerWin.position.set(cx, fy + h + 1.08, dormerZ + (doorSide === 'n' ? -0.9 : 0.9));
      const dormerCap = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.95, 4), roofMat);
      dormerCap.rotation.y = Math.PI / 4;
      dormerCap.position.set(cx, fy + h + 2.1, dormerZ);
      group.add(dormerBox, dormerWin, dormerCap);
      addBoxCollider(cx, fy + h + 1.05, dormerZ, 2.1, 1.35, 1.8);
      addPyramidRoofColliders(cx, fy + h + 1.62, dormerZ, 2.2, 0.95, 2.2, 3);

      const ventPipe = new THREE.Mesh(geoVentPipe, metalMat);
      ventPipe.position.set(cx - w * 0.26, fy + h + 1.45, cz - d * 0.16);
      const ventCap = new THREE.Mesh(geoVentCap, metalMat);
      ventCap.position.set(cx - w * 0.26, fy + h + 2.15, cz - d * 0.16);
      group.add(ventPipe, ventCap);
    }

    lootSpawns.push({ x: cx - w * 0.18, y: fy + 0.12, z: cz + d * 0.14 });
    if (addChest) {
      chestSpawns.push({ x: cx + w * 0.22, y: fy + 0.08, z: cz - d * 0.22, rotY: 0 });
    }
  };

  const addCrate = (x: number, baseY: number, z: number, scale = 1.4) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(scale, scale, scale), crateMat);
    mesh.position.set(x, baseY + scale / 2, z);
    group.add(mesh);
    const colId = addBoxCollider(x, baseY + scale / 2, z, scale, scale, scale);
    harvestables.push({
      id: `harv_${++harvCounter}`,
      name: 'Wooden Crate',
      mesh,
      x,
      y: baseY,
      z,
      radius: scale * 0.85,
      height: scale,
      hp: 75,
      maxHp: 75,
      materialType: 'wood',
      yieldPerHit: 12,
      colliderId: colId,
      destroyed: false,
      shakeTimer: 0,
    });
  };

  const addBarrel = (x: number, baseY: number, z: number) => {
    const mesh = createBarrelModel(textures);
    mesh.position.set(x, baseY, z);
    group.add(mesh);
    const colId = addBoxCollider(x, baseY + 0.58, z, 0.9, 1.15, 0.9);
    harvestables.push({
      id: `harv_${++harvCounter}`,
      name: 'Steel Barrel',
      mesh,
      x,
      y: baseY,
      z,
      radius: 0.7,
      height: 1.15,
      hp: 60,
      maxHp: 60,
      materialType: 'metal',
      yieldPerHit: 10,
      colliderId: colId,
      destroyed: false,
      shakeTimer: 0,
    });
  };

  const addHayBale = (x: number, baseY: number, z: number, rotY = 0) => {
    const mesh = createHayBaleModel(textures);
    mesh.position.set(x, baseY, z);
    mesh.rotation.y = rotY;
    group.add(mesh);
    const colId = addBoxCollider(x, baseY + 0.5, z, 1.5, 1.0, 1.2);
    harvestables.push({
      id: `harv_${++harvCounter}`,
      name: 'Hay Bale',
      mesh,
      x,
      y: baseY,
      z,
      radius: 1.0,
      height: 1.0,
      hp: 65,
      maxHp: 65,
      materialType: 'wood',
      yieldPerHit: 11,
      colliderId: colId,
      destroyed: false,
      shakeTimer: 0,
    });
  };

  const addShippingContainer = (x: number, baseY: number, z: number, rotY: number, mat: THREE.Material) => {
    const mesh = createShippingContainerModel(mat);
    mesh.position.set(x, baseY, z);
    mesh.rotation.y = rotY;
    group.add(mesh);
    const alongX = Math.abs(Math.sin(rotY)) > 0.5;
    const w = alongX ? 6.6 : 3.0;
    const d = alongX ? 3.0 : 6.6;
    const colId = addBoxCollider(x, baseY + 1.45, z, w, 2.9, d);
    harvestables.push({
      id: `harv_${++harvCounter}`,
      name: 'Cargo Container',
      mesh,
      x,
      y: baseY,
      z,
      radius: 2.8,
      height: 2.9,
      hp: 260,
      maxHp: 260,
      materialType: 'metal',
      yieldPerHit: 18,
      colliderId: colId,
      destroyed: false,
      shakeTimer: 0,
    });
  };

  const addFence = (x1: number, z1: number, x2: number, z2: number, metal = false) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const my = groundHeightAt(mx, mz);
    const ang = Math.atan2(dx, dz);
    const fMat = metal ? fenceMetalMat : woodMat;
    const fence = new THREE.Group();
    fence.position.set(mx, my, mz);
    fence.rotation.y = ang;
    const rail1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, len), fMat);
    rail1.position.y = metal ? 1.55 : 0.95;
    const rail2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, len), fMat);
    rail2.position.y = metal ? 0.85 : 0.5;
    fence.add(rail1, rail2);
    if (metal) {
      const panelMat = new THREE.MeshBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      });
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.45, len), panelMat);
      panel.position.y = 0.85;
      fence.add(panel);
    }
    const posts = Math.max(2, Math.floor(len / 3.0) + 1);
    for (let i = 0; i < posts; i++) {
      const pz = -len / 2 + (i / (posts - 1)) * len;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, metal ? 1.85 : 1.25, 0.24), fMat);
      post.position.set(0, metal ? 0.92 : 0.625, pz);
      fence.add(post);
    }
    group.add(fence);
    const alongX = Math.abs(Math.sin(ang)) > 0.5;
    addBoxCollider(mx, my + 0.7, mz, alongX ? len : 0.4, metal ? 1.75 : 1.25, alongX ? 0.4 : len);
  };

  const addBush = (x: number, y: number, z: number, scale = 1.0) => {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 * scale, 0), bushMat);
    b.position.set(x, y + 0.55 * scale, z);
    b.scale.set(1.2, 0.85, 1.2);
    group.add(b);
  };

  // =========================================================
  // 6. POI 1: PLEASANT PARK (-225, -210)
  // =========================================================
  {
    const px = -225;
    const pz = -210;
    const py = groundHeightAt(px, pz);

    const pitchW = 26;
    const pitchD = 36;
    const pitchZ = pz + 18;
    const field = new THREE.Mesh(new THREE.BoxGeometry(pitchW, 0.14, pitchD), lamberMat(0x4d8c32));
    field.position.set(px - 2, py + 0.08, pitchZ);
    group.add(field);
    const lineMat = lamberMat(0xf8fafc);
    const bTop = new THREE.Mesh(new THREE.BoxGeometry(pitchW - 1.4, 0.18, 0.35), lineMat);
    bTop.position.set(px - 2, py + 0.1, pitchZ - pitchD / 2 + 1);
    const bBot = new THREE.Mesh(new THREE.BoxGeometry(pitchW - 1.4, 0.18, 0.35), lineMat);
    bBot.position.set(px - 2, py + 0.1, pitchZ + pitchD / 2 - 1);
    const bMid = new THREE.Mesh(new THREE.BoxGeometry(pitchW - 1.4, 0.18, 0.35), lineMat);
    bMid.position.set(px - 2, py + 0.1, pitchZ);
    const bLeft = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, pitchD - 2), lineMat);
    bLeft.position.set(px - 2 - pitchW / 2 + 0.7, py + 0.1, pitchZ);
    const bRight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, pitchD - 2), lineMat);
    bRight.position.set(px - 2 + pitchW / 2 - 0.7, py + 0.1, pitchZ);
    const circle = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.2, 12), lineMat);
    circle.rotation.x = -Math.PI / 2;
    circle.position.set(px - 2, py + 0.18, pitchZ);
    group.add(bTop, bBot, bMid, bLeft, bRight, circle);

    const netMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.4, side: THREE.DoubleSide });
    for (const gz of [-pitchD / 2 + 1, pitchD / 2 - 1]) {
      const sideSign = gz < 0 ? -1 : 1;
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.5, 0.24), lineMat);
      postL.position.set(px - 5.2, py + 1.25, pitchZ + gz);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.5, 0.24), lineMat);
      postR.position.set(px + 1.2, py + 1.25, pitchZ + gz);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.24, 0.24), lineMat);
      bar.position.set(px - 2, py + 2.5, pitchZ + gz);
      const netBack = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.4, 0.08), netMat);
      netBack.position.set(px - 2, py + 1.2, pitchZ + gz + sideSign * 1.1);
      group.add(postL, postR, bar, netBack);
    }

    const gx = px + 21;
    const gz = pz + 4;
    const gazDeck = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 0.45, 6), woodMat);
    gazDeck.position.set(gx, py + 0.22, gz);
    group.add(gazDeck);
    addBoxCollider(gx, py + 0.22, gz, 8.2, 0.45, 8.2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pxPost = gx + Math.cos(a) * 3.6;
      const pzPost = gz + Math.sin(a) * 3.6;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 0.32), woodMat);
      post.position.set(pxPost, py + 1.85, pzPost);
      group.add(post);
      addBoxCollider(pxPost, py + 1.85, pzPost, 0.36, 3.2, 0.36);
    }
    const gazRoof = new THREE.Mesh(new THREE.ConeGeometry(5.0, 2.3, 6), lamberMat(0x5b3b24));
    gazRoof.position.set(gx, py + 4.4, gz);
    group.add(gazRoof);
    addPyramidRoofColliders(gx, py + 3.25, gz, 8.8, 2.3, 8.8, 4);
    chestSpawns.push({ x: gx, y: py + 0.46, z: gz, rotY: 0 });

    buildHouse(px - 32, pz - 24, 11.5, 5.0, 9.5, lamberMat(0xd6c7a9), 0xb91c1c, 's', true, false, 1, 'house');
    buildHouse(px - 7, pz - 26, 12.0, 7.4, 10.5, lamberMat(0xe5e7eb), 0x4b5563, 's', true, false, 2, 'house');
    buildHouse(px + 20, pz - 24, 11.5, 7.2, 10.0, lamberMat(0xdbeafe), 0x1d4ed8, 's', true, false, 2, 'house');
    buildHouse(px + 42, pz - 8, 10.5, 5.0, 9.5, brickMat, 0xb91c1c, 'w', false, false, 1, 'house');
    buildHouse(px - 34, pz + 20, 11.5, 7.0, 10.0, lamberMat(0xf1f5f9), 0x2563eb, 'e', true, false, 2, 'house');
    buildHouse(px + 34, pz + 28, 10.5, 5.0, 9.0, lamberMat(0xd4b483), 0x4b5563, 'w', true, false, 1, 'house');
    buildHouse(px - 8, pz + 44, 11.0, 7.0, 9.5, brickMat, 0x1d4ed8, 'n', true, false, 2, 'house');

    addFence(px - 40, pz - 13, px - 22, pz - 13);
    addFence(px + 12, pz - 13, px + 28, pz - 13);
    const pt = createPicnicTableModel(woodMat);
    pt.position.set(px + 18, py, pz + 18);
    group.add(pt);
    const sl = createStreetlightModel();
    sl.position.set(px - 17, py, pz + 2);
    group.add(sl);
    launchPadSpawns.push({ x: px - 2, y: py + 0.16, z: pitchZ - 6 });
    lootSpawns.push({ x: px - 2, y: py + 0.2, z: pitchZ + 4 });
  }

  // =========================================================
  // 7. POI 2: LOOT LAKE (-12, -180)
  // =========================================================
  {
    const ix = -12;
    const iz = -185;
    const iy = groundHeightAt(ix, iz);

    buildHouse(ix, iz, 12.0, 7.8, 10.5, woodMat, 0x3b4d63, 's', true, false, 2, 'house');
    const porch = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.3, 3.0), woodMat);
    porch.position.set(ix, iy + 0.18, iz + 6.4);
    group.add(porch);
    addCrate(ix - 8.5, iy, iz + 5.5, 1.4);
    addBarrel(ix + 8.0, iy, iz + 3.5);

    const southDock = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.35, 52), woodMat);
    southDock.position.set(ix, WATER_LEVEL + 0.52, iz + 39);
    group.add(southDock);
    addBoxCollider(ix, WATER_LEVEL + 0.52, iz + 39, 4.5, 0.35, 52);

    const westDock = new THREE.Mesh(new THREE.BoxGeometry(44, 0.35, 4.2), woodMat);
    westDock.position.set(ix - 42, WATER_LEVEL + 0.52, iz + 6);
    group.add(westDock);
    addBoxCollider(ix - 42, WATER_LEVEL + 0.52, iz + 6, 44, 0.35, 4.2);

    for (let i = -4; i <= 4; i++) {
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.0, 0.4), darkWoodMat);
      p1.position.set(ix - 1.9, WATER_LEVEL - 0.3, iz + 39 + i * 5.8);
      const p2 = p1.clone();
      p2.position.x = ix + 1.9;
      group.add(p1, p2);
    }

    const boat1 = createRowboatModel(woodMat);
    boat1.position.set(ix + 4.8, WATER_LEVEL + 0.08, iz + 42);
    boat1.rotation.y = 0.35;
    group.add(boat1);
    const boat2 = createRowboatModel(woodMat);
    boat2.position.set(ix - 34, WATER_LEVEL + 0.08, iz + 11);
    boat2.rotation.y = -0.5;
    group.add(boat2);

    launchPadSpawns.push({ x: ix + 9.5, y: iy + 0.08, z: iz });
    lootSpawns.push({ x: ix, y: WATER_LEVEL + 0.78, z: iz + 52 });
    lootSpawns.push({ x: ix - 52, y: WATER_LEVEL + 0.78, z: iz + 6 });

    for (let m = 0; m < 12; m++) {
      const ang = (m / 12) * Math.PI * 2;
      const mx = -12 + Math.cos(ang) * 98;
      const mz = -180 + Math.sin(ang) * 84;
      const my = groundHeightAt(mx, mz);
      if (my > WATER_LEVEL + 0.3) {
        forageSpawns.push({ x: mx, y: my, z: mz, kind: 'mushroom' });
      }
    }
  }

  // =========================================================
  // 8. POI 3: TILTED TOWERS (-200, -12)
  // =========================================================
  {
    const tx = -200;
    const tz = -12;
    const ty = groundHeightAt(tx, tz);

    const plaza = new THREE.Mesh(new THREE.BoxGeometry(106, 0.28, 98), roadMat);
    plaza.position.set(tx, ty + 0.12, tz);
    group.add(plaza);

    const cw1 = new THREE.Mesh(new THREE.BoxGeometry(36, 0.34, 32), concreteMat);
    cw1.position.set(tx - 24, ty + 0.14, tz - 24);
    const cw2 = new THREE.Mesh(new THREE.BoxGeometry(34, 0.34, 32), concreteMat);
    cw2.position.set(tx + 24, ty + 0.14, tz - 24);
    const cw3 = new THREE.Mesh(new THREE.BoxGeometry(36, 0.34, 32), concreteMat);
    cw3.position.set(tx - 24, ty + 0.14, tz + 24);
    const cw4 = new THREE.Mesh(new THREE.BoxGeometry(34, 0.34, 32), concreteMat);
    cw4.position.set(tx + 24, ty + 0.14, tz + 24);
    group.add(cw1, cw2, cw3, cw4);

    buildHouse(tx - 26, tz - 24, 14.5, 16.5, 13.5, cityBrickMat, 0x374151, 's', true, true, 4, 'office');
    buildHouse(tx + 25, tz - 25, 15.0, 20.0, 14.0, cityConcMat, 0x475569, 'w', true, true, 5, 'office');
    buildHouse(tx - 26, tz + 24, 15.0, 14.0, 13.0, cityTanMat, 0x57534e, 'e', true, true, 3, 'office');
    buildHouse(tx + 24, tz + 24, 14.5, 17.5, 13.5, citySlateMat, 0x1e293b, 'n', true, true, 4, 'office');
    buildHouse(tx - 2, tz - 30, 12.5, 14.0, 11.5, cityBrickMat, 0x4b5563, 's', false, true, 3, 'shop');
    buildHouse(tx - 42, tz + 2, 11.5, 12.5, 12.0, cityConcMat, 0x334155, 'e', true, true, 3, 'office');
    buildHouse(tx + 42, tz + 4, 11.5, 13.0, 11.5, cityTanMat, 0x3f3f46, 'w', true, true, 3, 'shop');

    const cx = tx + 2;
    const cz = tz + 2;
    addWall(cx, ty + 0.24, cz - 3.4, 6.8, 25.0, 0.45, cityBrickMat);
    addWall(cx, ty + 0.24, cz + 3.4, 6.8, 25.0, 0.45, cityBrickMat);
    addWall(cx - 3.4, ty + 0.24, cz, 0.45, 25.0, 6.8, cityBrickMat);
    addWall(cx + 3.4, ty + 3.8, cz, 0.45, 21.4, 6.8, cityBrickMat);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(5.1, 6.8, 4), lamberMat(0x1f2937));
    spire.rotation.y = Math.PI / 4;
    spire.position.set(cx, ty + 28.4, cz);
    group.add(spire);
    addBoxCollider(cx, ty + 25.15, cz, 7.2, 0.35, 7.2);
    addPyramidRoofColliders(cx, ty + 25.0, cz, 7.2, 6.8, 7.2, 5);
    for (const [fx, fyOff, fz, ry] of [
      [cx, 21.6, cz + 3.68, 0],
      [cx, 21.6, cz - 3.68, Math.PI],
      [cx + 3.68, 21.6, cz, Math.PI / 2],
      [cx - 3.68, 21.6, cz, -Math.PI / 2],
    ] as const) {
      const face = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.1, 0.16), clockFaceMat);
      face.position.set(fx, ty + fyOff, fz);
      face.rotation.y = ry;
      group.add(face);
    }

    const carA = createCarModel(0xdc2626);
    carA.position.set(tx - 8, ty + 0.16, tz + 22);
    carA.rotation.y = 0.18;
    group.add(carA);
    addBoxCollider(tx - 8, ty + 1.0, tz + 22, 2.4, 1.8, 4.4);

    const carB = createCarModel(0x2563eb);
    carB.position.set(tx + 14, ty + 0.16, tz - 6);
    carB.rotation.y = 1.48;
    group.add(carB);
    addBoxCollider(tx + 14, ty + 1.0, tz - 6, 4.4, 1.8, 2.4);

    for (const [lx, lz] of [[-11, -8], [12, 10], [-11, 12]]) {
      const sl = createStreetlightModel();
      sl.position.set(tx + lx, ty + 0.12, tz + lz);
      group.add(sl);
    }
    addCrate(tx - 8, ty + 0.14, tz - 10, 1.4);
    addBarrel(tx + 10, ty + 0.14, tz + 12);
    launchPadSpawns.push({ x: tx - 8, y: ty + 0.28, z: tz + 6 });
    chestSpawns.push({ x: cx, y: ty + 0.28, z: cz, rotY: 0 });
    lootSpawns.push({ x: tx - 10, y: ty + 0.3, z: tz });
    lootSpawns.push({ x: tx + 12, y: ty + 0.3, z: tz + 18 });
  }

  // =========================================================
  // 9. POI 4: DUSTY DEPOT (34, -10)
  // =========================================================
  {
    const dx = 34;
    const dz = -10;
    const dy = groundHeightAt(dx, dz);

    const yard = new THREE.Mesh(new THREE.BoxGeometry(70, 0.24, 58), dirtMat);
    yard.position.set(dx, dy + 0.08, dz);
    group.add(yard);

    const depots: { offsetX: number; mat: THREE.Material; roofTint: number }[] = [
      { offsetX: -17.5, mat: redWareMat, roofTint: 0x7f1d1d },
      { offsetX: 0, mat: blueWareMat, roofTint: 0x1e3a8a },
      { offsetX: 17.5, mat: greyWareMat, roofTint: 0x475569 },
    ];

    for (const dep of depots) {
      const wx = dx + dep.offsetX;
      const wz = dz - 7;
      const w = 13.5;
      const d = 23.0;
      const h = 7.2;

      const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 0.6, d + 1.0), concreteMat);
      slab.position.set(wx, dy + 0.3, wz);
      group.add(slab);
      addBoxCollider(wx, dy + 0.3, wz, w + 1.0, 0.6, d + 1.0);
      const floorY = dy + 0.6;

      const rampGeo = new THREE.BoxGeometry(5.2, 0.6, 4.0);
      const rampMesh = new THREE.Mesh(rampGeo, concreteMat);
      rampMesh.position.set(wx, dy + 0.28, wz + d / 2 + 2.0);
      rampMesh.rotation.x = 0.14;
      group.add(rampMesh);
      addBoxCollider(wx, dy + 0.3, wz + d / 2 + 2.0, 5.2, 0.6, 4.0, {
        isRamp: true,
        rampDir: 'nz',
        rampLowY: dy,
        rampHighY: floorY,
      });

      addWall(wx - w / 2, floorY, wz, 0.4, h, d, dep.mat);
      addWall(wx + w / 2, floorY, wz, 0.4, h, d, dep.mat);

      for (const zDir of [-1, 1]) {
        const endZ = wz + zDir * (d / 2);
        addWall(wx - 4.5, floorY, endZ, 4.5, h, 0.4, dep.mat);
        addWall(wx + 4.5, floorY, endZ, 4.5, h, 0.4, dep.mat);
        addWall(wx, floorY + 4.8, endZ, 4.5, h - 4.8, 0.4, dep.mat);
      }

      const roofShape = new THREE.Shape();
      roofShape.moveTo(-(w / 2 + 0.55), 0);
      roofShape.lineTo(w / 2 + 0.55, 0);
      roofShape.lineTo(0, 2.5);
      roofShape.closePath();
      const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
        depth: d + 1.0,
        bevelEnabled: false,
      });
      roofGeo.translate(0, 0, -(d + 1.0) / 2);
      const roof = new THREE.Mesh(roofGeo, dep.mat);
      roof.position.set(wx, floorY + h - 0.05, wz);
      group.add(roof);
      addGableRoofColliders(wx, floorY + h - 0.05, wz, w + 1.1, 2.5, d + 1.0, 5);
      disposables.push(roofGeo);

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, d + 1.1), getRoofMat(dep.roofTint));
      ridge.position.set(wx, floorY + h + 2.45, wz);
      group.add(ridge);
      addBoxCollider(wx, floorY + h + 2.45, wz, 0.5, 0.32, d + 1.1);

      for (const szOff of [-6, 6]) {
        const sky = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 2.2), skylightGlassMat);
        sky.position.set(wx - 2.2, floorY + h + 1.3, wz + szOff);
        sky.rotation.z = 0.33;
        group.add(sky);
      }
      const ventPipe = new THREE.Mesh(geoVentPipe, metalMat);
      ventPipe.position.set(wx + 2.4, floorY + h + 1.6, wz + 2.0);
      const ventCap = new THREE.Mesh(geoVentCap, metalMat);
      ventCap.position.set(wx + 2.4, floorY + h + 2.1, wz + 2.0);
      group.add(ventPipe, ventCap);

      const trussMat = getRoofMat(dep.roofTint);
      for (const tz of [-6, 0, 6]) {
        const truss = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.28, 0.28), trussMat);
        truss.position.set(wx, floorY + h - 0.25, wz + tz);
        group.add(truss);
      }

      addOfficeDesk(wx - 3.6, floorY, wz - 8.2, 0);

      const rack1 = createShelfRackModel();
      rack1.position.set(wx - 4.0, floorY, wz - 3.5);
      rack1.rotation.y = Math.PI / 2;
      group.add(rack1);
      addBoxCollider(wx - 4.0, floorY + 1.8, wz - 3.5, 1.0, 3.6, 2.5);

      const rack2 = createShelfRackModel();
      rack2.position.set(wx + 4.0, floorY, wz + 4.2);
      rack2.rotation.y = Math.PI / 2;
      group.add(rack2);
      addBoxCollider(wx + 4.0, floorY + 1.8, wz + 4.2, 1.0, 3.6, 2.5);

      addCrate(wx - 4.0, floorY, wz + 5.5, 1.5);
      addCrate(wx + 4.0, floorY, wz - 5.5, 1.4);
      addBarrel(wx + 4.8, floorY, wz - 1.5);

      chestSpawns.push({ x: wx + 1.8, y: floorY + 0.04, z: wz - 6.0, rotY: 0 });
      lootSpawns.push({ x: wx - 1.8, y: floorY + 0.1, z: wz + 1.5 });
      lootSpawns.push({ x: wx + 1.8, y: floorY + 0.1, z: wz + 6.5 });
    }

    addFence(dx - 34, dz - 27, dx + 34, dz - 27, true);
    addFence(dx + 34, dz - 27, dx + 34, dz + 27, true);
    addFence(dx - 34, dz - 27, dx - 34, dz - 5, true);
    addFence(dx - 34, dz + 11, dx - 34, dz + 27, true);
    addFence(dx - 34, dz + 27, dx - 7, dz + 27, true);
    addFence(dx + 14, dz + 27, dx + 34, dz + 27, true);

    addShippingContainer(dx + 19, dy, dz + 17, Math.PI / 2, redWareMat);
    addShippingContainer(dx - 18, dy, dz + 17, Math.PI / 2, blueWareMat);
    addShippingContainer(dx + 5, dy, dz + 19, 0.15, greenWareMat);
    addCrate(dx - 27, dy, dz + 18, 1.5);
    addCrate(dx - 25.2, dy, dz + 18, 1.4);
    addBarrel(dx + 28, dy, dz + 12);
    addBarrel(dx + 29.2, dy, dz + 13);

    const truck = createCarModel(0x4b5563);
    truck.position.set(dx + 28, dy, dz + 20);
    truck.rotation.y = -0.35;
    group.add(truck);
    addBoxCollider(dx + 28, dy + 0.9, dz + 20, 2.4, 1.8, 4.4);

    const sl1 = createStreetlightModel();
    sl1.position.set(dx - 9, dy, dz + 11);
    group.add(sl1);
    const sl2 = createStreetlightModel();
    sl2.position.set(dx + 9, dy, dz + 11);
    group.add(sl2);

    launchPadSpawns.push({ x: dx - 25, y: dy + 0.08, z: dz + 4 });

    const wtX = dx - 52;
    const wtZ = dz + 58;
    const wtY = groundHeightAt(wtX, wtZ);
    for (const [lx, lz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), darkWoodMat);
      leg.position.set(wtX + lx, wtY + 3.8, wtZ + lz);
      group.add(leg);
    }
    const wtPlat = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.4, 4.8), woodMat);
    wtPlat.position.set(wtX, wtY + 7.5, wtZ);
    group.add(wtPlat);
    const wtRail = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.0, 0.25), darkWoodMat);
    wtRail.position.set(wtX, wtY + 8.2, wtZ + 2.25);
    group.add(wtRail);
    const wtRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 2.2, 4), lamberMat(0x5b3b24));
    wtRoof.rotation.y = Math.PI / 4;
    wtRoof.position.set(wtX, wtY + 11.2, wtZ);
    group.add(wtRoof);
    for (const [lx, lz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.8, 0.28), darkWoodMat);
      post.position.set(wtX + lx, wtY + 8.9, wtZ + lz);
      group.add(post);
    }
    addBoxCollider(wtX, wtY + 4.0, wtZ, 4.0, 8.0, 4.0);
    lootSpawns.push({ x: wtX + 3.2, y: wtY + 0.2, z: wtZ + 1.5 });
  }

  // =========================================================
  // 10. POI 5: WAILING WOODS (245, -155)
  // =========================================================
  {
    const wx = 245;
    const wz = -155;
    const wy = groundHeightAt(wx, wz);

    const mH = 3.4;
    const mT = 1.8;
    const addHedge = (ox: number, oz: number, w: number, d: number) => {
      addWall(wx + ox, wy, wz + oz, w, mH, d, hedgeMat);
    };
    addHedge(-16, -28, 24, mT);
    addHedge(16, -28, 24, mT);
    addHedge(-16, 28, 24, mT);
    addHedge(16, 28, 24, mT);
    addHedge(-28, -16, mT, 24);
    addHedge(-28, 16, mT, 24);
    addHedge(28, -16, mT, 24);
    addHedge(28, 16, mT, 24);

    addHedge(-11, -18, 14, mT);
    addHedge(11, -18, 14, mT);
    addHedge(0, 18, 22, mT);
    addHedge(-18, 6, mT, 20);
    addHedge(18, -6, mT, 20);
    addHedge(18, 14, mT, 10);

    addHedge(-7, -11, 10, mT);
    addHedge(7, 11, 10, mT);
    addHedge(-11, 4, mT, 12);
    addHedge(11, -4, mT, 12);

    buildHouse(wx, wz, 10.5, 4.9, 10.0, woodMat, 0x3e2723, 's', true, false, 1, 'cabin');
    const camp = createCampfireModel();
    camp.position.set(wx + 7.2, wy, wz + 6.5);
    group.add(camp);
    launchPadSpawns.push({ x: wx - 7.2, y: wy + 0.06, z: wz + 6.5 });
    lootSpawns.push({ x: wx + 6.0, y: wy + 0.2, z: wz - 4.5 });

    for (let m = 0; m < 18; m++) {
      const a = (m / 18) * Math.PI * 2;
      const dist = 36 + (m % 3) * 10;
      const mx = wx + Math.cos(a) * dist;
      const mz = wz + Math.sin(a) * dist;
      forageSpawns.push({ x: mx, y: groundHeightAt(mx, mz), z: mz, kind: 'mushroom' });
    }
  }

  // =========================================================
  // 11. POI 6: GREASY GROVE (-205, 210)
  // =========================================================
  {
    const gx = -205;
    const gz = 210;
    const gy = groundHeightAt(gx, gz);

    const lot = new THREE.Mesh(new THREE.BoxGeometry(68, 0.22, 54), roadMat);
    lot.position.set(gx, gy + 0.08, gz);
    group.add(lot);

    buildHouse(gx - 15, gz - 10, 15.5, 5.4, 12.5, lamberMat(0xe5e7eb), 0xea580c, 's', true, true, 1, 'diner');
    const dinerSign = new THREE.Mesh(new THREE.BoxGeometry(9.4, 2.1, 0.35), durrrSignMat);
    dinerSign.position.set(gx - 15, gy + 6.6, gz - 3.4);
    group.add(dinerSign);

    const sx = gx - 2;
    const sz = gz + 6;
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.68, 12.0, 0.68), metalMat);
    pole.position.set(sx, gy + 6.0, sz);
    group.add(pole);
    addBoxCollider(sx, gy + 6.0, sz, 0.9, 12.0, 0.9);
    const burgerGroup = new THREE.Group();
    burgerGroup.position.set(sx, gy + 12.5, sz);
    const bBot = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.9, 0.7, 8), lamberMat(0xd99b52));
    bBot.position.y = -0.7;
    const bPatty = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.55, 8), lamberMat(0x5c2e19));
    bPatty.position.y = -0.15;
    const bCheese = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.2, 3.5), lamberMat(0xfacc15));
    bCheese.position.y = 0.22;
    bCheese.rotation.y = Math.PI / 4;
    const bLettuce = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.25, 7), lamberMat(0x22c55e));
    bLettuce.position.y = 0.44;
    const bTop = new THREE.Mesh(new THREE.SphereGeometry(2.15, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), lamberMat(0xd99b52));
    bTop.position.y = 0.52;
    const bTongue = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.15, 0.22), lamberMat(0xe11d48));
    bTongue.position.set(0.55, -0.35, 2.15);
    bTongue.rotation.x = 0.25;
    const bEyeMat = lamberMat(0xf8fafc);
    const bEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.36, 6, 5), bEyeMat);
    bEyeL.position.set(-0.7, 1.65, 1.75);
    const bEyeR = bEyeL.clone();
    bEyeR.position.x = 0.7;
    burgerGroup.add(bBot, bPatty, bCheese, bLettuce, bTop, bTongue, bEyeL, bEyeR);
    group.add(burgerGroup);

    const gasX = gx + 17;
    const gasZ = gz - 7;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.6, 8.5), lamberMat(0x2563eb));
    canopy.position.set(gasX, gy + 4.4, gasZ);
    group.add(canopy);
    const canopyStripe = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.24, 8.6), lamberMat(0xfacc15));
    canopyStripe.position.set(gasX, gy + 4.4, gasZ);
    group.add(canopyStripe);
    addWall(gasX - 5.2, gy, gasZ - 2.8, 0.5, 4.4, 0.5, metalMat);
    addWall(gasX + 5.2, gy, gasZ - 2.8, 0.5, 4.4, 0.5, metalMat);
    addWall(gasX - 5.2, gy, gasZ + 2.8, 0.5, 4.4, 0.5, metalMat);
    addWall(gasX + 5.2, gy, gasZ + 2.8, 0.5, 4.4, 0.5, metalMat);
    for (const pxOff of [-2.2, 2.2]) {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 0.75), lamberMat(0xdc2626));
      pump.position.set(gasX + pxOff, gy + 0.95, gasZ);
      group.add(pump);
      addBoxCollider(gasX + pxOff, gy + 0.95, gasZ, 1.0, 1.9, 0.85);
    }

    buildHouse(gx + 20, gz + 20, 10.5, 5.0, 9.5, lamberMat(0xd1d5db), 0x374151, 'n', true, false, 1, 'house');
    buildHouse(gx - 22, gz + 22, 10.5, 7.0, 9.5, woodMat, 0x7c2d12, 'e', false, false, 2, 'house');
    buildHouse(gx - 38, gz - 8, 10.5, 5.0, 9.0, brickMat, 0xb91c1c, 'e', true, false, 1, 'house');

    const pt = createPicnicTableModel(woodMat);
    pt.position.set(gx - 13, gy + 0.14, gz + 3.0);
    group.add(pt);
    const car = createCarModel(0xf97316);
    car.position.set(gx + 7, gy + 0.14, gz + 9);
    car.rotation.y = 0.6;
    group.add(car);
    addBoxCollider(gx + 7, gy + 1.0, gz + 9, 2.4, 1.8, 4.2);

    launchPadSpawns.push({ x: gx + 4, y: gy + 0.2, z: gz + 20 });
    lootSpawns.push({ x: gx + 16, y: gy + 0.25, z: gz + 1.5 });
    lootSpawns.push({ x: gx - 14, y: gy + 0.25, z: gz + 8 });
  }

  // =========================================================
  // 12. POI 7: RETAIL ROW (210, 195)
  // =========================================================
  {
    const rx = 210;
    const rz = 195;
    const ry = groundHeightAt(rx, rz);

    const parking = new THREE.Mesh(new THREE.BoxGeometry(56, 0.22, 40), roadMat);
    parking.position.set(rx - 10, ry + 0.08, rz + 8);
    group.add(parking);

    buildHouse(rx - 26, rz - 12, 13.0, 5.6, 11.5, brickMat, 0x334155, 's', true, true, 1, 'shop');
    const bSign = new THREE.Mesh(new THREE.BoxGeometry(9.0, 1.8, 0.35), booksSignMat);
    bSign.position.set(rx - 26, ry + 5.1, rz - 5.9);
    group.add(bSign);

    buildHouse(rx - 10, rz - 12, 14.5, 6.0, 11.5, lamberMat(0x9ca3af), 0x1e293b, 's', true, true, 1, 'shop');
    const gSign = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.8, 0.35), grocerySignMat);
    gSign.position.set(rx - 10, ry + 5.4, rz - 5.9);
    group.add(gSign);

    buildHouse(rx + 8, rz - 12, 13.0, 5.6, 11.5, brickMat, 0x1e3a8a, 's', true, true, 1, 'shop');
    const tSign = new THREE.Mesh(new THREE.BoxGeometry(9.0, 1.8, 0.35), tackleSignMat);
    tSign.position.set(rx + 8, ry + 5.1, rz - 5.9);
    group.add(tSign);

    for (const [lx, lz] of [[-22, 10], [-6, 10], [10, 10]]) {
      const sl = createStreetlightModel();
      sl.position.set(rx + lx, ry + 0.1, rz + lz);
      group.add(sl);
    }
    const rc1 = createCarModel(0xeab308);
    rc1.position.set(rx - 18, ry + 0.14, rz + 17);
    rc1.rotation.y = 0.05;
    group.add(rc1);
    addBoxCollider(rx - 18, ry + 1.0, rz + 17, 2.4, 1.8, 4.2);
    const rc2 = createCarModel(0x16a34a);
    rc2.position.set(rx - 3, ry + 0.14, rz + 17);
    rc2.rotation.y = -0.1;
    group.add(rc2);
    addBoxCollider(rx - 3, ry + 1.0, rz + 17, 2.4, 1.8, 4.2);

    buildHouse(rx + 34, rz - 14, 10.5, 7.0, 9.5, lamberMat(0xf1f5f9), 0x2563eb, 'w', true, false, 2, 'house');
    buildHouse(rx + 36, rz + 10, 11.0, 5.4, 9.5, lamberMat(0xd6c7a9), 0xb91c1c, 'w', true, false, 1, 'house');
    buildHouse(rx + 30, rz + 32, 10.5, 5.0, 9.0, woodMat, 0x4b5563, 'n', false, false, 1, 'house');

    const towerX = rx - 36;
    const towerZ = rz + 30;
    const towerY = groundHeightAt(towerX, towerZ);
    for (const [lx, lz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.42, 11.5, 0.42), metalMat);
      strut.position.set(towerX + lx, towerY + 5.75, towerZ + lz);
      group.add(strut);
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.6, 4.6, 8), lamberMat(0x94a3b8));
    tank.position.set(towerX, towerY + 13.5, towerZ);
    group.add(tank);
    const tankCap = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.6, 8), lamberMat(0x475569));
    tankCap.position.set(towerX, towerY + 17.1, towerZ);
    group.add(tankCap);
    addBoxCollider(towerX, towerY + 6.0, towerZ, 4.4, 12.0, 4.4);

    addShippingContainer(rx - 30, ry + 0.12, rz + 12, 0, blueWareMat);
    addCrate(rx + 8, ry + 0.14, rz + 20, 1.4);
    addBarrel(rx - 12, ry + 0.14, rz + 21);
    launchPadSpawns.push({ x: rx + 18, y: ry + 0.14, z: rz + 6 });
    lootSpawns.push({ x: rx - 10, y: ry + 0.28, z: rz + 2 });
  }

  // =========================================================
  // 13. POI 8: ANARCHY ACRES (115, -295)
  // =========================================================
  {
    const ax = 115;
    const az = -295;
    const ay = groundHeightAt(ax, az);

    buildHouse(ax - 12, az - 8, 14.0, 7.6, 15.0, redWareMat, 0x7f1d1d, 's', true, false, 2, 'cabin');
    const barnSign = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.7, 0.35), anarchySignMat);
    barnSign.position.set(ax - 12, ay + 6.8, az - 0.3);
    group.add(barnSign);

    const siloX = ax - 24;
    const siloZ = az - 14;
    const siloBody = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 12.5, 10), metalMat);
    siloBody.position.set(siloX, ay + 6.25, siloZ);
    const siloDome = new THREE.Mesh(new THREE.SphereGeometry(3.25, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), lamberMat(0x94a3b8));
    siloDome.position.set(siloX, ay + 12.4, siloZ);
    group.add(siloBody, siloDome);
    addBoxCollider(siloX, ay + 6.25, siloZ, 6.4, 12.5, 6.4);

    buildHouse(ax + 18, az - 10, 11.5, 7.2, 10.5, lamberMat(0xf1f5f9), 0x854d0e, 'w', true, false, 2, 'house');
    buildHouse(ax + 14, az + 18, 10.0, 5.0, 9.0, woodMat, 0x451a03, 'n', true, false, 1, 'cabin');

    addFence(ax - 34, az + 4, ax - 4, az + 4);
    addFence(ax - 34, az + 4, ax - 34, az + 26);
    addFence(ax - 34, az + 26, ax - 4, az + 26);
    addFence(ax - 4, az + 4, ax - 4, az + 26);

    for (let h = 0; h < 6; h++) {
      addHayBale(ax - 28 + (h % 3) * 7, ay, az + 10 + Math.floor(h / 3) * 9, h * 0.4);
    }

    const tractor = createCarModel(0x16a34a);
    tractor.position.set(ax + 4, ay + 0.14, az + 8);
    tractor.rotation.y = 0.5;
    group.add(tractor);
    addBoxCollider(ax + 4, ay + 1.0, az + 8, 2.4, 1.8, 4.2);

    launchPadSpawns.push({ x: ax + 4, y: ay + 0.1, z: az - 18 });
    lootSpawns.push({ x: ax - 18, y: ay + 0.2, z: az + 14 });
    for (let a = 0; a < 10; a++) {
      const mx = ax + 24 + (a % 5) * 4.5;
      const mz = az + 10 + Math.floor(a / 5) * 6;
      forageSpawns.push({ x: mx, y: groundHeightAt(mx, mz), z: mz, kind: 'apple' });
    }
  }

  // =========================================================
  // 14. POI 9: SALTY SPRINGS (-95, 135)
  // =========================================================
  {
    const sx = -95;
    const sz = 135;
    const sy = groundHeightAt(sx, sz);

    const culDeSac = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.22, 16), roadMat);
    culDeSac.position.set(sx, sy + 0.08, sz);
    group.add(culDeSac);

    buildHouse(sx - 22, sz - 18, 11.5, 7.2, 10.0, brickMat, 0x1d4ed8, 's', true, false, 2, 'house');
    buildHouse(sx + 18, sz - 20, 11.0, 5.2, 9.5, lamberMat(0xe5e7eb), 0xb91c1c, 's', true, false, 1, 'house');
    buildHouse(sx - 24, sz + 18, 11.5, 7.2, 10.0, lamberMat(0xfef3c7), 0x374151, 'e', true, false, 2, 'house');
    buildHouse(sx + 20, sz + 18, 11.0, 5.2, 9.5, woodMat, 0x15803d, 'w', true, false, 1, 'house');
    buildHouse(sx, sz - 30, 11.0, 5.2, 9.0, brickMat, 0x4b5563, 's', true, false, 1, 'shop');

    const sc = createCarModel(0x2563eb);
    sc.position.set(sx + 2, sy + 0.14, sz + 6);
    sc.rotation.y = 0.8;
    group.add(sc);
    addBoxCollider(sx + 2, sy + 1.0, sz + 6, 2.4, 1.8, 4.2);

    const sl = createStreetlightModel();
    sl.position.set(sx - 8, sy + 0.1, sz - 4);
    group.add(sl);

    launchPadSpawns.push({ x: sx + 8, y: sy + 0.18, z: sz - 2 });
    lootSpawns.push({ x: sx - 4, y: sy + 0.22, z: sz + 8 });
  }

  // =========================================================
  // 15. POI 10: LONELY LODGE (345, 20)
  // =========================================================
  {
    const lx = 345;
    const lz = 20;
    const ly = groundHeightAt(lx, lz);

    buildHouse(lx - 8, lz, 15.0, 7.8, 13.0, woodMat, 0x451a03, 'e', true, false, 2, 'cabin');
    const lodgeSign = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.7, 0.35), lodgeSignMat);
    lodgeSign.position.set(lx - 0.3, ly + 6.8, lz);
    lodgeSign.rotation.y = Math.PI / 2;
    group.add(lodgeSign);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.3, 12.5), woodMat);
    deck.position.set(lx + 1.5, ly + 0.18, lz);
    group.add(deck);

    const twX = lx + 20;
    const twZ = lz - 10;
    const twY = groundHeightAt(twX, twZ);
    for (const [ox, oz] of [[-2.0, -2.0], [2.0, -2.0], [-2.0, 2.0], [2.0, 2.0]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 14.0, 0.5), darkWoodMat);
      leg.position.set(twX + ox, twY + 7.0, twZ + oz);
      group.add(leg);
    }
    const platMid = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 5.6), woodMat);
    platMid.position.set(twX, twY + 7.2, twZ);
    const platTop = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.4, 6.0), woodMat);
    platTop.position.set(twX, twY + 13.8, twZ);
    const cabinTop = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.8, 4), lamberMat(0x5b3b24));
    cabinTop.rotation.y = Math.PI / 4;
    cabinTop.position.set(twX, twY + 18.0, twZ);
    group.add(platMid, platTop, cabinTop);
    addBoxCollider(twX, twY + 7.0, twZ, 4.6, 14.0, 4.6);

    const camp = createCampfireModel();
    camp.position.set(lx + 10, ly, lz + 12);
    group.add(camp);
    const pt = createPicnicTableModel(woodMat);
    pt.position.set(lx + 12, ly, lz + 17);
    group.add(pt);
    addCrate(lx - 18, ly, lz + 10, 1.5);
    launchPadSpawns.push({ x: lx + 12, y: ly + 0.1, z: lz - 18 });
    chestSpawns.push({ x: twX + 4.0, y: twY + 0.08, z: twZ, rotY: 0 });
    lootSpawns.push({ x: lx + 8, y: ly + 0.2, z: lz + 4 });
  }

  // =========================================================
  // 16. HARVESTABLE TREES, ROCKS, BUSHES & LLAMAS
  // =========================================================
  const trunkGeo = new THREE.CylinderGeometry(0.4, 0.58, 4.4, 6);
  trunkGeo.translate(0, 2.2, 0);
  const pineCanopyGeo = new THREE.ConeGeometry(2.8, 6.2, 6);
  pineCanopyGeo.translate(0, 5.8, 0);
  const pineTopGeo = new THREE.ConeGeometry(2.0, 4.4, 6);
  pineTopGeo.translate(0, 8.2, 0);
  const oakCanopyGeo = new THREE.DodecahedronGeometry(2.4, 0);
  oakCanopyGeo.translate(0, 5.2, 0);

  const barkMat = lamberMat(0xffffff, textures.treeBark);
  const leafMat = lamberMat(0xffffff, textures.treeLeaves);
  const rockGeo = new THREE.DodecahedronGeometry(1.6, 0);
  const rockMat = lamberMat(0x7c7f85, textures.stone);
  disposables.push(trunkGeo, pineCanopyGeo, pineTopGeo, oakCanopyGeo, barkMat, leafMat, rockGeo, rockMat);

  const isNearPOIBuilding = (x: number, z: number): boolean => {
    if (x > -20 && x < 82 && z > -46 && z < 44) return true;
    if (x > 210 && x < 280 && z > -190 && z < -120) return true;
    for (const poi of POIS) {
      if (poi.id === 'wailing_woods' || poi.id === 'lonely_lodge') continue;
      if (Math.hypot(x - poi.x, z - poi.z) < poi.radius * 0.85) {
        return true;
      }
    }
    for (const col of colliders) {
      if (x > col.minX - 3.2 && x < col.maxX + 3.2 && z > col.minZ - 3.2 && z < col.maxZ + 3.2) {
        return true;
      }
    }
    return false;
  };

  let seed = 2026;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 250; i++) {
    const inWailing = i < 72;
    const inLonely = i >= 72 && i < 104;
    let x = 0;
    let z = 0;
    if (inWailing) {
      const a = rand() * Math.PI * 2;
      const r = 34 + rand() * 68;
      x = 245 + Math.cos(a) * r;
      z = -155 + Math.sin(a) * r;
    } else if (inLonely) {
      const a = rand() * Math.PI * 2;
      const r = 24 + rand() * 58;
      x = 345 + Math.cos(a) * r;
      z = 20 + Math.sin(a) * r;
    } else {
      x = (rand() - 0.5) * (ISLAND_HALF_SIZE * 1.72);
      z = (rand() - 0.5) * (ISLAND_HALF_SIZE * 1.72);
    }
    const y = groundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.8 || isNearPOIBuilding(x, z)) continue;

    const tree = new THREE.Group();
    const scale = inWailing || inLonely ? 0.95 + rand() * 0.55 : 0.85 + rand() * 0.52;
    tree.position.set(x, y, z);
    tree.scale.setScalar(scale);
    tree.rotation.y = rand() * Math.PI * 2;

    const trunk = new THREE.Mesh(trunkGeo, barkMat);
    if (inWailing || inLonely || i % 3 !== 0) {
      const c1 = new THREE.Mesh(pineCanopyGeo, inWailing || inLonely ? darkPineMat : leafMat);
      const c2 = new THREE.Mesh(pineTopGeo, inWailing || inLonely ? darkPineMat : leafMat);
      tree.add(trunk, c1, c2);
    } else {
      const c1 = new THREE.Mesh(oakCanopyGeo, leafMat);
      tree.add(trunk, c1);
    }
    group.add(tree);

    const colId = addBoxCollider(x, y + 2.8 * scale, z, 1.2 * scale, 5.6 * scale, 1.2 * scale);
    harvestables.push({
      id: `harv_${++harvCounter}`,
      name: inWailing || inLonely || i % 3 !== 0 ? 'Pine Tree' : 'Oak Tree',
      mesh: tree,
      x,
      y,
      z,
      radius: 1.6 * scale,
      height: 7.0 * scale,
      hp: 120,
      maxHp: 120,
      materialType: 'wood',
      yieldPerHit: 15,
      colliderId: colId,
      destroyed: false,
      shakeTimer: 0,
    });
  }

  for (let i = 0; i < 105; i++) {
    const x = (rand() - 0.5) * (ISLAND_HALF_SIZE * 1.72);
    const z = (rand() - 0.5) * (ISLAND_HALF_SIZE * 1.72);
    const y = groundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.6 || isNearPOIBuilding(x, z)) continue;

    const s = 0.85 + rand() * 1.15;
    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.position.set(x, y + 0.72 * s, z);
    rock.scale.set(s * 1.35, s * 0.9, s);
    rock.rotation.set(rand(), rand() * Math.PI, rand());
    group.add(rock);

    const colId = addBoxCollider(x, y + 0.9 * s, z, 2.8 * s, 1.8 * s, 2.4 * s);
    harvestables.push({
      id: `harv_${++harvCounter}`,
      name: 'Boulder',
      mesh: rock,
      x,
      y,
      z,
      radius: 2.0 * s,
      height: 2.2 * s,
      hp: 140,
      maxHp: 140,
      materialType: 'stone',
      yieldPerHit: 16,
      colliderId: colId,
      destroyed: false,
      shakeTimer: 0,
    });
  }

  for (let i = 0; i < 125; i++) {
    const x = (rand() - 0.5) * (ISLAND_HALF_SIZE * 1.68);
    const z = (rand() - 0.5) * (ISLAND_HALF_SIZE * 1.68);
    const y = groundHeightAt(x, z);
    if (y > WATER_LEVEL + 0.5 && !isNearPOIBuilding(x, z)) {
      addBush(x, y, z, 0.85 + rand() * 0.6);
    }
  }

  for (let i = 0; i < 22; i++) {
    const x = (rand() - 0.5) * (ISLAND_HALF_SIZE * 1.55);
    const z = (rand() - 0.5) * (ISLAND_HALF_SIZE * 1.55);
    const y = groundHeightAt(x, z);
    if (y > WATER_LEVEL + 0.8 && !isNearPOIBuilding(x, z)) {
      lootSpawns.push({ x, y: y + 0.1, z });
    }
  }

  const llamaCandidates = [
    { x: -58, z: -78 },
    { x: 110, z: 75 },
    { x: -115, z: -125 },
    { x: 158, z: -32 },
    { x: 18, z: -250 },
    { x: 280, z: 115 },
  ];
  for (const lc of llamaCandidates) {
    const ly = Math.max(WATER_LEVEL + 0.4, groundHeightAt(lc.x, lc.z));
    llamaSpawns.push({ x: lc.x, y: ly, z: lc.z });
  }

  addHayBale(-24, groundHeightAt(-24, 62), 62, 0.2);
  addHayBale(-20, groundHeightAt(-20, 64), 64, -0.35);

  // =========================================================
  // 16B. CLASSIC ISLAND DRIVABLE VEHICLES (PICKUPS & MOTORCYCLES)
  // =========================================================
  const classicVehicleCandidates: { x: number; z: number; rotY: number; kind: 'pickup' | 'motorcycle' }[] = [
    // Dusty Depot yard entrance & north road
    { x: 34, z: 24, rotY: 1.57, kind: 'pickup' },
    { x: 8, z: -26, rotY: 0.45, kind: 'motorcycle' },
    // Pleasant Park south avenue & west lane
    { x: -206, z: -182, rotY: 0.0, kind: 'pickup' },
    { x: -242, z: -195, rotY: 1.57, kind: 'motorcycle' },
    // Tilted Towers wide avenue & south road
    { x: -170, z: 14, rotY: -0.3, kind: 'pickup' },
    { x: -202, z: 42, rotY: 1.57, kind: 'motorcycle' },
    // Retail Row parking apron & west approach
    { x: 184, z: 218, rotY: 1.57, kind: 'pickup' },
    { x: 162, z: 188, rotY: 0.65, kind: 'motorcycle' },
    // Greasy Grove gas station apron
    { x: -184, z: 196, rotY: -0.8, kind: 'pickup' },
    { x: -198, z: 240, rotY: 1.57, kind: 'motorcycle' },
    // Salty Springs & Anarchy Acres crossroads
    { x: -72, z: 112, rotY: 0.5, kind: 'pickup' },
    { x: 132, z: -268, rotY: -0.6, kind: 'motorcycle' },
    // Lonely Lodge & Wailing Woods trailhead
    { x: 318, z: 26, rotY: 2.1, kind: 'pickup' },
    { x: 204, z: -146, rotY: 0.35, kind: 'motorcycle' },
  ];
  for (const vc of classicVehicleCandidates) {
    const vy = groundHeightAt(vc.x, vc.z);
    if (vy > WATER_LEVEL + 0.35) {
      vehicleSpawns.push({ x: vc.x, y: vy, z: vc.z, rotY: vc.rotY, kind: vc.kind });
    }
  }

  // =========================================================
  // 17. BAKE ENHANCED RETRO MINIMAP (256x256)
  // =========================================================
  const mmSize = 256;
  const minimapCanvas = document.createElement('canvas');
  minimapCanvas.width = mmSize;
  minimapCanvas.height = mmSize;
  const mctx = minimapCanvas.getContext('2d')!;
  const toM = (wx: number, wz: number) => ({
    x: ((wx / ISLAND_HALF_SIZE + 1) * 0.5) * mmSize,
    y: ((wz / ISLAND_HALF_SIZE + 1) * 0.5) * mmSize,
  });

  for (let py = 0; py < mmSize; py += 2) {
    for (let px = 0; px < mmSize; px += 2) {
      const wx = ((px / (mmSize - 1)) * 2 - 1) * ISLAND_HALF_SIZE;
      const wz = ((py / (mmSize - 1)) * 2 - 1) * ISLAND_HALF_SIZE;
      const h = groundHeightAt(wx, wz);
      if (h < WATER_LEVEL - 0.6) {
        mctx.fillStyle = '#204e7e';
      } else if (h < WATER_LEVEL) {
        mctx.fillStyle = '#3b82b6';
      } else if (h < 0.85) {
        mctx.fillStyle = '#bfa673';
      } else if (h > 11.8) {
        mctx.fillStyle = '#756f66';
      } else if (wx > 140 && wz < -40) {
        mctx.fillStyle = '#285224';
      } else if (h > 5.8) {
        mctx.fillStyle = '#6b8735';
      } else {
        mctx.fillStyle = '#536e28';
      }
      mctx.fillRect(px, py, 2, 2);
    }
  }

  for (const r of roadPoints) {
    const p1 = toM(r.x1, r.z1);
    const p2 = toM(r.x2, r.z2);
    mctx.strokeStyle = r.asphalt ? '#64748b' : '#9c7c56';
    mctx.lineWidth = r.asphalt ? 2.5 : 2;
    mctx.beginPath();
    mctx.moveTo(p1.x, p1.y);
    mctx.lineTo(p2.x, p2.y);
    mctx.stroke();
  }

  mctx.fillStyle = '#78350f';
  for (const bz of bridgeZs) {
    const bp = toM(riverCenterXAt(bz), bz);
    mctx.fillRect(bp.x - 5, bp.y - 2, 10, 4);
  }

  const drawBlock = (wx: number, wz: number, w: number, h: number, color: string) => {
    const p = toM(wx, wz);
    mctx.fillStyle = color;
    mctx.fillRect(p.x - w / 2, p.y - h / 2, w, h);
  };
  drawBlock(34 - 17.5, -17, 4, 8, '#b91c1c');
  drawBlock(34, -17, 4, 8, '#1d4ed8');
  drawBlock(34 + 17.5, -17, 4, 8, '#94a3b8');
  drawBlock(-200, -12, 14, 14, '#475569');
  drawBlock(-227, -192, 8, 10, '#65a30d');
  mctx.strokeStyle = '#14532d';
  mctx.lineWidth = 2;
  const wp = toM(245, -155);
  mctx.strokeRect(wp.x - 8, wp.y - 8, 16, 16);
  drawBlock(-220, 200, 7, 5, '#ea580c');
  drawBlock(200, 183, 14, 4, '#7f1d1d');
  drawBlock(-12, -185, 4, 4, '#6b7280');
  drawBlock(103, -303, 7, 7, '#b91c1c');
  drawBlock(-95, 135, 9, 9, '#a855f7');
  drawBlock(345, 20, 8, 8, '#84cc16');

  return {
    group,
    colliders,
    harvestables,
    chestSpawns,
    lootSpawns,
    launchPadSpawns,
    forageSpawns,
    llamaSpawns,
    vehicleSpawns,
    waterMesh,
    minimapCanvas,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
