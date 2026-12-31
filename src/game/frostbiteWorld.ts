import * as THREE from 'three';
import {
  createBarrelModel,
  createCampfireModel,
  createCarModel,
  createPicnicTableModel,
  createStreetlightModel,
} from './models';
import { applyPs1MaterialEffect } from './ps1Shader';
import {
  frostbiteEastBranchZ,
  frostbiteGroundHeightAt,
  frostbiteMainRiverCenterX,
  frostbiteRiverDist,
  isOnFrozenLakeIce,
  WATER_LEVEL,
} from './rules';
import { PS1TextureBank } from './textures';
import { FROSTBITE_POIS, ISLAND_HALF_SIZE } from './types';
import {
  BuiltWorld,
  ChestSpawnPoint,
  ForageSpawnPoint,
  HarvestableObject,
  LootSpawnPoint,
  VehicleSpawnPoint,
  WorldCollider,
} from './world';

function frostMat(color: number, map?: THREE.Texture, doubleSide = false): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: map ? 0xffffff : color,
    map: map ?? null,
    flatShading: true,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
  return applyPs1MaterialEffect(mat, { affine: !!map });
}

function createSnowTerrainTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#f5f9ff';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(186, 214, 240, 0.25)' : 'rgba(255, 255, 255, 0.4)';
    ctx.fillRect(0, y, 64, 3);
  }
  for (let i = 0; i < 160; i++) {
    const px = (i * 31 + (i % 7) * 3) % 64;
    const py = (i * 47 + (i % 5) * 4) % 64;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(175, 208, 238, 0.22)' : 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(px, py, i % 4 === 0 ? 2 : 1, 1);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStoneCastleTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#738091';
  ctx.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 4; row++) {
    const y = row * 16;
    const off = row % 2 === 0 ? 0 : 12;
    for (let col = -1; col < 4; col++) {
      const x = col * 24 + off;
      const shade = ((row * 5 + col * 3 + 12) % 3) * 10;
      ctx.fillStyle = `rgb(${112 + shade}, ${124 + shade}, ${142 + shade})`;
      ctx.fillRect(x + 1, y + 1, 22, 14);
      ctx.strokeStyle = '#4e5968';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, 23, 15);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLogCabinTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#6f4b2d';
  ctx.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 8; row++) {
    const y = row * 8;
    const warm = row % 2 === 0 ? '#8c613b' : '#7a5232';
    ctx.fillStyle = warm;
    ctx.fillRect(0, y + 1, 64, 6);
    ctx.fillStyle = '#a2744a';
    ctx.fillRect(0, y + 1, 64, 2);
    ctx.fillStyle = '#4d321c';
    ctx.fillRect(0, y, 64, 1);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterRippleTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#2587c9';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 42; i++) {
    const px = (i * 41) % 128;
    const py = (i * 29) % 128;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(130, 212, 255, 0.34)' : 'rgba(20, 95, 160, 0.28)';
    ctx.fillRect(px, py, 14 + (i % 10), 4 + (i % 4));
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSnowRoadMask(x: number, z: number): boolean {
  // Smooth plowed snow lanes connecting central crossroads to all 4 POIs
  const segDist = (ax: number, az: number, bx: number, bz: number) => {
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
  };
  const lanes: [number, number, number, number, number][] = [
    [-20, 20, -40, -172, 10.5], // Center -> Frosty Peaks Ski Lodge
    [-20, 20, 86, -110, 9.5], // Center -> Ski Run Bottom
    [-20, 20, -158, -12, 10.0], // Center -> Glacier Fort gate
    [-158, -12, -230, -12, 10.0], // Bridge -> Glacier Fort courtyard
    [-20, 20, 178, -15, 10.0], // Center -> Timber Pines mill
    [-20, 20, -12, 212, 10.5], // Center -> Frozen Harbor
    [-108, 138, -28, 178, 8.5], // SW village -> Harbor
    [76, -98, 185, -36, 8.5], // Ski run -> Timber Pines
    [-95, -135, -182, -55, 8.0], // Lodge -> Fort NW path
  ];
  for (const [ax, az, bx, bz, w] of lanes) {
    if (segDist(ax, az, bx, bz) < w) return true;
  }
  return false;
}

function createFrostbiteMinimapCanvas(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;
  const half = ISLAND_HALF_SIZE;
  const toPx = (wx: number) => ((wx + half) / (half * 2)) * 512;

  ctx.fillStyle = '#2587c9';
  ctx.fillRect(0, 0, 512, 512);

  // Sample terrain colors
  const img = ctx.createImageData(512, 512);
  for (let py = 0; py < 512; py += 2) {
    const wz = (py / 512) * half * 2 - half;
    for (let px = 0; px < 512; px += 2) {
      const wx = (px / 512) * half * 2 - half;
      const h = frostbiteGroundHeightAt(wx, wz);
      let r = 34;
      let g = 132;
      let b = 200;
      if (h < WATER_LEVEL - 0.1) {
        if (frostbiteRiverDist(wx, wz) < 16 && Math.hypot(wx, wz) < 350) {
          r = 104;
          g = 198;
          b = 242;
        } else if (isOnFrozenLakeIce(wx, wz)) {
          r = 192;
          g = 236;
          b = 255;
        } else if (h > WATER_LEVEL - 2.6) {
          r = 58;
          g = 158;
          b = 222;
        }
      } else if (h > 26) {
        r = 132;
        g = 148;
        b = 166;
        if (h > 38) {
          r = 245;
          g = 250;
          b = 255;
        }
      } else if (createSnowRoadMask(wx, wz)) {
        r = 226;
        g = 236;
        b = 248;
      } else {
        const shade = Math.max(-14, Math.min(18, (h - 4.6) * 2.2));
        r = Math.min(255, Math.max(0, 232 + shade));
        g = Math.min(255, Math.max(0, 242 + shade));
        b = Math.min(255, Math.max(0, 253 + shade * 0.5));
      }
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const i = ((py + dy) * 512 + (px + dx)) * 4;
          img.data[i] = r;
          img.data[i + 1] = g;
          img.data[i + 2] = b;
          img.data[i + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // Glacier Fort stone footprint
  ctx.fillStyle = '#6c7a8d';
  ctx.strokeStyle = '#d8ecff';
  ctx.lineWidth = 2;
  ctx.fillRect(toPx(-266), toPx(-46), 34, 34);
  ctx.strokeRect(toPx(-266), toPx(-46), 34, 34);

  // Timber Pines yard footprint
  ctx.fillStyle = '#2d5a42';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(toPx(225 + Math.cos(a) * 68), toPx(-15 + Math.sin(a) * 62), 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#9a6234';
  ctx.fillRect(toPx(206), toPx(-28), 18, 12);

  // Wooden harbor docks
  ctx.fillStyle = '#8d5b34';
  ctx.fillRect(toPx(-34), toPx(246), 12, 26);
  ctx.fillRect(toPx(20), toPx(246), 12, 26);
  ctx.fillRect(toPx(-42), toPx(240), 82, 8);

  // 4 Wooden river bridges
  ctx.fillStyle = '#a06a3f';
  const bridges: [number, number][] = [
    [-116, -110],
    [-108, -12],
    [-142, 132],
    [16, -68],
  ];
  for (const [bx, bz] of bridges) {
    ctx.fillRect(toPx(bx) - 5, toPx(bz) - 3, 10, 6);
  }

  // POI labels
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const poi of FROSTBITE_POIS) {
    const px = toPx(poi.x);
    const py = toPx(poi.z);
    ctx.strokeStyle = 'rgba(12, 32, 58, 0.92)';
    ctx.lineWidth = 4;
    ctx.strokeText(poi.name.toUpperCase(), px, py);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(poi.name.toUpperCase(), px, py);
  }

  return cv;
}

export function buildFrostbiteIslandWorld(textures: PS1TextureBank): BuiltWorld {
  const group = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const harvestables: HarvestableObject[] = [];
  const chestSpawns: ChestSpawnPoint[] = [];
  const lootSpawns: LootSpawnPoint[] = [];
  const launchPadSpawns: { x: number; y: number; z: number }[] = [];
  const forageSpawns: ForageSpawnPoint[] = [];
  const llamaSpawns: { x: number; y: number; z: number }[] = [];
  const vehicleSpawns: VehicleSpawnPoint[] = [];
  const disposables: { dispose: () => void }[] = [];
  const swingingChairs: { pivot: THREE.Group; phase: number }[] = [];
  const boats: { group: THREE.Group; baseY: number; phase: number }[] = [];
  const clouds: { mesh: THREE.Group; baseX: number; baseY: number; baseZ: number; speed: number }[] = [];
  const smokePuffs: { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number }[] = [];
  let colliderSeq = 0;

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const addCol = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => {
    colliders.push({
      id: `fb_col_${++colliderSeq}`,
      minX: cx - sx / 2,
      maxX: cx + sx / 2,
      minY: cy - sy / 2,
      maxY: cy + sy / 2,
      minZ: cz - sz / 2,
      maxZ: cz + sz / 2,
    });
  };

  // Shared PS1 textures & materials
  const snowTex = createSnowTerrainTexture();
  const stoneTex = createStoneCastleTexture();
  const logTex = createLogCabinTexture();
  const waterTex = createWaterRippleTexture();
  disposables.push(snowTex, stoneTex, logTex, waterTex);

  const matSnow = trackMat(frostMat(0xf4f9ff));
  const matSnowTrim = trackMat(frostMat(0xffffff));
  const matCliff = trackMat(frostMat(0x7c8a9b));
  const matStone = trackMat(frostMat(0x7a8899, stoneTex));
  const matStoneDark = trackMat(frostMat(0x4b5665));
  const matIce = trackMat(frostMat(0x9be2ff));
  const matIceTranslucent = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.85,
      flatShading: true,
    })
  );
  const matWood = trackMat(frostMat(0x7a5131, logTex));
  const matWoodLight = trackMat(frostMat(0xa57449));
  const matWoodDark = trackMat(frostMat(0x4f331d));
  const matBarnRed = trackMat(frostMat(0xb53c32));
  const matPineGreen = trackMat(frostMat(0x285f47));
  const matPineMid = trackMat(frostMat(0x357557));
  const matSteel = trackMat(frostMat(0x526173));
  const matCable = trackMat(new THREE.LineBasicMaterial({ color: 0x2a3441 }));
  const matGlowWin = trackMat(new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  const matRedFlag = trackMat(frostMat(0xe53935));
  const matBlueFlag = trackMat(frostMat(0x1e88e5));
  const matYellowChair = trackMat(frostMat(0xf4c430));
  const matBoatWhite = trackMat(frostMat(0xf1f5f9));
  const matBoatRed = trackMat(frostMat(0xc93a32));
  const matTentCanvas = trackMat(frostMat(0xd6be96));
  const matCloud = trackMat(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }));
  const matSmoke = trackMat(new THREE.MeshBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.65 }));

  // 1. Bright Snowy Rounded-Diamond Terrain with Slope-Based Rocky Cliff Vertex Colors
  const segs = 128;
  const terrGeo = trackGeo(new THREE.PlaneGeometry(ISLAND_HALF_SIZE * 2, ISLAND_HALF_SIZE * 2, segs, segs));
  terrGeo.rotateX(-Math.PI / 2);
  const posAttr = terrGeo.getAttribute('position') as THREE.BufferAttribute;
  const colArr = new Float32Array(posAttr.count * 3);

  const cSnow = new THREE.Color(0xf6faff);
  const cRoad = new THREE.Color(0xdde9f6);
  const cRock = new THREE.Color(0x707e90);
  const cPeakSnow = new THREE.Color(0xffffff);
  const cShoreIce = new THREE.Color(0xa6dcf7);
  const cSand = new THREE.Color(0x5893be);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = frostbiteGroundHeightAt(x, z);
    posAttr.setY(i, h);
  }
  terrGeo.computeVertexNormals();
  const normAttr = terrGeo.getAttribute('normal') as THREE.BufferAttribute;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = posAttr.getY(i);
    const ny = normAttr.getY(i);

    if (h < WATER_LEVEL - 0.15) {
      tmpCol.copy(frostbiteRiverDist(x, z) < 18 ? cShoreIce : cSand);
    } else if (ny < 0.78 && h > 1.2) {
      tmpCol.copy(cRock).lerp(cSnow, Math.max(0, (ny - 0.56) * 1.4));
    } else if (h > 40) {
      tmpCol.copy(cPeakSnow);
    } else if (h > 25 && ny < 0.89) {
      tmpCol.copy(cRock);
    } else if (createSnowRoadMask(x, z)) {
      tmpCol.copy(cRoad);
    } else {
      tmpCol.copy(cSnow);
    }
    colArr[i * 3] = tmpCol.r;
    colArr[i * 3 + 1] = tmpCol.g;
    colArr[i * 3 + 2] = tmpCol.b;
  }
  terrGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  const terrMat = trackMat(
    applyPs1MaterialEffect(
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        map: snowTex,
        flatShading: true,
      }),
      { affine: false }
    )
  );
  const terrainMesh = new THREE.Mesh(terrGeo, terrMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Crisp Bright Blue Ocean & River Water Plane
  const waterGeo = trackGeo(new THREE.PlaneGeometry(ISLAND_HALF_SIZE * 2.8, ISLAND_HALF_SIZE * 2.8, 18, 18));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: waterTex,
      transparent: true,
      opacity: 0.9,
      flatShading: true,
    })
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  group.add(waterMesh);

  // Bright icy sheen strips inside the river channels for vibrant sky-blue river contrast
  const riverIceMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x79cdf5, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  for (let z = -195; z <= 330; z += 18) {
    const cx = frostbiteMainRiverCenterX(z);
    const patch = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 22)), riverIceMat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(cx, WATER_LEVEL + 0.05, z);
    group.add(patch);
  }
  for (let x = -64; x <= 190; x += 18) {
    const cz = frostbiteEastBranchZ(x);
    const patch = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(22, 20)), riverIceMat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(x, WATER_LEVEL + 0.05, cz);
    group.add(patch);
  }

  // 3. Fluffy Low-Poly White Clouds floating in the bright blue winter sky
  const buildCloud = (cx: number, cy: number, cz: number, scale: number, speed: number) => {
    const cg = new THREE.Group();
    const puffs: [number, number, number, number][] = [
      [0, 0, 0, 12],
      [-11, -2, 2, 9],
      [11, -2, -1, 9.5],
      [-5, 5, -2, 8],
      [6, 4, 2, 7.5],
    ];
    for (const [px, py, pz, r] of puffs) {
      const m = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(r, 1)), matCloud);
      m.position.set(px, py, pz);
      m.scale.set(1.2, 0.78, 1.0);
      cg.add(m);
    }
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(scale);
    group.add(cg);
    clouds.push({ mesh: cg, baseX: cx, baseY: cy, baseZ: cz, speed });
  };
  buildCloud(-260, 148, -320, 1.8, 1.2);
  buildCloud(180, 162, -350, 2.2, 0.9);
  buildCloud(340, 138, -80, 1.6, 1.4);
  buildCloud(-360, 144, 110, 1.7, 1.0);
  buildCloud(260, 152, 260, 1.9, 1.1);
  buildCloud(-120, 168, 340, 1.5, 0.85);

  // Helpers: Snow Pine, Boulder, Cabin, Tent, Log Pile, Wooden Bridge
  const buildSnowPine = (x: number, z: number, scale = 1.0) => {
    const y = frostbiteGroundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.9) return;
    const tg = new THREE.Group();
    const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32 * scale, 0.48 * scale, 3.2 * scale, 6)), matWoodDark);
    trunk.position.y = 1.6 * scale;
    tg.add(trunk);

    const tiers = [
      { r: 3.1, h: 3.8, y: 3.8, mat: matPineGreen },
      { r: 2.35, h: 3.4, y: 6.1, mat: matPineMid },
      { r: 1.55, h: 2.8, y: 8.2, mat: matPineGreen },
    ];
    for (const t of tiers) {
      const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(t.r * scale, t.h * scale, 7)), t.mat);
      cone.position.y = t.y * scale;
      tg.add(cone);
      const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(t.r * 0.72 * scale, t.h * 0.42 * scale, 7)), matSnowTrim);
      cap.position.y = (t.y + t.h * 0.34) * scale;
      tg.add(cap);
    }
    tg.position.set(x, y, z);
    group.add(tg);
    const cid = `fb_col_${++colliderSeq}`;
    colliders.push({
      id: cid,
      minX: x - 0.55 * scale,
      maxX: x + 0.55 * scale,
      minY: y,
      maxY: y + 4.0 * scale,
      minZ: z - 0.55 * scale,
      maxZ: z + 0.55 * scale,
    });
    harvestables.push({
      id: `fb_tree_${harvestables.length}`,
      name: 'Snow Pine',
      mesh: tg,
      x,
      y,
      z,
      radius: 1.6 * scale,
      height: 8.5 * scale,
      colliderId: cid,
      materialType: 'wood',
      hp: 100,
      maxHp: 100,
      destroyed: false,
      yieldPerHit: 14,
      shakeTimer: 0,
    });
  };

  const buildIceBoulder = (x: number, z: number, scale = 1.0) => {
    const y = frostbiteGroundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.5) return;
    const bg = new THREE.Group();
    const rock = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(1.7 * scale, 0)), matCliff);
    rock.scale.set(1.2, 0.78, 1.0);
    rock.position.y = 0.9 * scale;
    bg.add(rock);
    const cap = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(1.2 * scale, 0)), matSnowTrim);
    cap.scale.set(1.15, 0.35, 0.95);
    cap.position.y = 1.68 * scale;
    bg.add(cap);
    bg.position.set(x, y, z);
    bg.rotation.y = (x * 0.7 + z * 0.3) % (Math.PI * 2);
    group.add(bg);
    const cid = `fb_col_${++colliderSeq}`;
    colliders.push({
      id: cid,
      minX: x - 1.5 * scale,
      maxX: x + 1.5 * scale,
      minY: y,
      maxY: y + 1.9 * scale,
      minZ: z - 1.4 * scale,
      maxZ: z + 1.4 * scale,
    });
    harvestables.push({
      id: `fb_rock_${harvestables.length}`,
      name: 'Glacier Boulder',
      mesh: bg,
      x,
      y,
      z,
      radius: 1.7 * scale,
      height: 2.0 * scale,
      colliderId: cid,
      materialType: 'stone',
      hp: 120,
      maxHp: 120,
      destroyed: false,
      yieldPerHit: 16,
      shakeTimer: 0,
    });
  };

  const buildCabin = (x: number, z: number, w: number, d: number, h: number, rotY = 0, wallMat = matWood, withChimney = false) => {
    const y = frostbiteGroundHeightAt(x, z);
    const g = new THREE.Group();
    // Foundation plinth so cabins never float on gentle snow slopes
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.6, 2.4, d + 0.6)), matStoneDark);
    plinth.position.y = -0.8;
    g.add(plinth);
    // Log walls
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), wallMat);
    body.position.y = h / 2;
    g.add(body);
    // Symmetrical pitched snowy gable roof (never twists when w !== d)
    const roofH = Math.max(2.6, Math.min(w, d) * 0.56);
    const roofShape = new THREE.Shape();
    const halfD = d * 0.5 + 0.65;
    roofShape.moveTo(-halfD, 0);
    roofShape.lineTo(0, roofH);
    roofShape.lineTo(halfD, 0);
    roofShape.closePath();
    const roofGeo = trackGeo(new THREE.ExtrudeGeometry(roofShape, { depth: w + 1.2, bevelEnabled: false }));
    roofGeo.translate(0, 0, -(w + 1.2) / 2);
    roofGeo.rotateY(Math.PI / 2);
    const roof = new THREE.Mesh(roofGeo, matSnowTrim);
    roof.position.y = h - 0.1;
    g.add(roof);
    // Door + glowing amber windows
    const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 2.3, 0.25)), matWoodDark);
    door.position.set(0, 1.15, d / 2 + 0.08);
    g.add(door);
    for (const sx of [-1, 1]) {
      if (w >= 6.5) {
        const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 1.1, 0.2)), matGlowWin);
        win.position.set(sx * (w * 0.3), h * 0.56, d / 2 + 0.08);
        g.add(win);
        const winB = win.clone();
        winB.position.z = -d / 2 - 0.08;
        g.add(winB);
      }
    }
    if (withChimney) {
      const chim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, roofH + 2.2, 1.15)), matStone);
      chim.position.set(w * 0.28, h + roofH * 0.45, -d * 0.22);
      g.add(chim);
      for (let i = 0; i < 3; i++) {
        const puff = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.65, 0)), matSmoke);
        group.add(puff);
        smokePuffs.push({
          mesh: puff,
          baseX: x + w * 0.24 * Math.cos(rotY),
          baseY: y + h + roofH + 0.8,
          baseZ: z - d * 0.22 * Math.cos(rotY),
          phase: i * 0.33 + Math.abs(x * 0.01),
        });
      }
    }
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    group.add(g);
    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    addCol(x, y + h / 2, z, w * cos + d * sin, h + 1.0, d * cos + w * sin);
    chestSpawns.push({ x: x + Math.sin(rotY) * (d * 0.5 + 2.0), y: y + 0.1, z: z + Math.cos(rotY) * (d * 0.5 + 2.0), rotY });
  };

  const buildWoodenBridge = (x: number, z: number, len: number, width: number, rotY: number) => {
    const bg = new THREE.Group();
    const deckY = WATER_LEVEL + 1.55;
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 0.55, width)), matWoodLight);
    bg.add(deck);
    // Side railings + vertical posts
    for (const sz of [-width / 2 + 0.28, width / 2 - 0.28]) {
      const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 0.28, 0.28)), matWoodDark);
      rail.position.set(0, 1.05, sz);
      bg.add(rail);
      for (let px = -len / 2 + 1.2; px <= len / 2 - 1.2; px += 4.2) {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 1.35, 0.36)), matWoodDark);
        post.position.set(px, 0.55, sz);
        bg.add(post);
      }
    }
    // Bridge support piers into river bed
    for (const px of [-len * 0.28, len * 0.28]) {
      for (const sz of [-width * 0.38, width * 0.38]) {
        const pier = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.52, 4.6, 6)), matWoodDark);
        pier.position.set(px, -2.3, sz);
        bg.add(pier);
      }
    }
    bg.position.set(x, deckY, z);
    bg.rotation.y = rotY;
    group.add(bg);
    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    addCol(x, deckY, z, len * cos + width * sin, 0.55, width * cos + len * sin);
  };

  // ==========================================================
  // 4. NORTH: FROSTY PEAKS (Mountain + Ski Lodge + 2 Chairlifts)
  // ==========================================================
  // Iconic jagged alpine peak cap accents towering over the Ski Lodge
  {
    const peakY = frostbiteGroundHeightAt(0, -292);
    const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(34, 48, 6)), matCliff);
    spire.position.set(0, peakY - 10, -294);
    group.add(spire);
    const snowCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(19, 25, 6)), matSnowTrim);
    snowCap.position.set(0, peakY + 4, -294);
    group.add(snowCap);
  }

  // Grand Timber Ski Lodge at (-44, -206)
  {
    const lx = -44;
    const lz = -206;
    const ly = frostbiteGroundHeightAt(lx, lz);
    const lg = new THREE.Group();
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(34, 3.2, 24)), matWoodDark);
    deck.position.y = -0.6;
    lg.add(deck);
    const mainHall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 10.5, 18)), matWood);
    mainHall.position.y = 6.2;
    lg.add(mainHall);
    const lodgeRoofShape = new THREE.Shape();
    lodgeRoofShape.moveTo(-11.2, 0);
    lodgeRoofShape.lineTo(0, 9.2);
    lodgeRoofShape.lineTo(11.2, 0);
    lodgeRoofShape.closePath();
    const lodgeRoofGeo = trackGeo(new THREE.ExtrudeGeometry(lodgeRoofShape, { depth: 31, bevelEnabled: false }));
    lodgeRoofGeo.translate(0, 0, -15.5);
    lodgeRoofGeo.rotateY(Math.PI / 2);
    const roof = new THREE.Mesh(lodgeRoofGeo, matSnowTrim);
    roof.position.y = 11.3;
    lg.add(roof);
    // Timber balcony rail & glowing lodge windows
    for (let wx = -9.5; wx <= 9.5; wx += 4.75) {
      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 2.2, 0.28)), matGlowWin);
      win.position.set(wx, 7.6, 9.1);
      lg.add(win);
      const win2 = win.clone();
      win2.position.y = 3.6;
      lg.add(win2);
    }
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(33, 0.9, 0.4)), matWoodLight);
    rail.position.set(0, 1.5, 11.6);
    lg.add(rail);
    const chim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 14, 2.8)), matStone);
    chim.position.set(11, 13.5, -5);
    lg.add(chim);
    lg.position.set(lx, ly, lz);
    lg.rotation.y = 0.22;
    group.add(lg);
    addCol(lx, ly + 5.2, lz, 28, 12, 18);
    chestSpawns.push({ x: lx + 4, y: ly + 1.0, z: lz + 13, rotY: 0.22 });
    chestSpawns.push({ x: lx - 8, y: ly + 1.0, z: lz + 12, rotY: 0.22 });
    lootSpawns.push({ x: lx, y: ly + 1.2, z: lz + 13.5 });
    launchPadSpawns.push({ x: lx + 24, y: ly + 0.1, z: lz + 8 });
  }

  // Two Ski Chairlift Lines (Steel pylons + cables + swinging chair seats!)
  const buildChairlift = (ax: number, az: number, bx: number, bz: number, pylons: number, chairCount: number) => {
    const startY = frostbiteGroundHeightAt(ax, az);
    const endY = frostbiteGroundHeightAt(bx, bz);
    // Terminal houses
    for (const [tx, tz, ty] of [
      [ax, az, startY],
      [bx, bz, endY],
    ]) {
      const hut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 4.2, 5.5)), matSteel);
      hut.position.set(tx, ty + 2.1, tz);
      group.add(hut);
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.8, 6.8)), matSnowTrim);
      roof.position.set(tx, ty + 4.4, tz);
      group.add(roof);
      addCol(tx, ty + 2.1, tz, 5.5, 4.4, 5.5);
    }

    const dx = bx - ax;
    const dz = bz - az;
    const rotY = Math.atan2(dx, dz);
    const perpX = Math.cos(rotY) * 1.85;
    const perpZ = -Math.sin(rotY) * 1.85;

    const cableLeft: THREE.Vector3[] = [];
    const cableRight: THREE.Vector3[] = [];

    for (let i = 0; i <= pylons; i++) {
      const t = i / pylons;
      const px = ax + dx * t;
      const pz = az + dz * t;
      const py = frostbiteGroundHeightAt(px, pz);
      const topY = Math.max(py, startY + (endY - startY) * t) + 10.5;
      if (i > 0 && i < pylons) {
        const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.65, topY - py + 1.5, 6)), matSteel);
        pole.position.set(px, (topY + py) / 2, pz);
        group.add(pole);
        const cross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.0, 0.55, 0.55)), matSteel);
        cross.position.set(px, topY, pz);
        cross.rotation.y = rotY;
        group.add(cross);
      }
      cableLeft.push(new THREE.Vector3(px - perpX, topY - 0.1, pz - perpZ));
      cableRight.push(new THREE.Vector3(px + perpX, topY - 0.1, pz + perpZ));
    }
    group.add(new THREE.Line(trackGeo(new THREE.BufferGeometry().setFromPoints(cableLeft)), matCable));
    group.add(new THREE.Line(trackGeo(new THREE.BufferGeometry().setFromPoints(cableRight)), matCable));

    for (let c = 1; c <= chairCount; c++) {
      const t = c / (chairCount + 1);
      const side = c % 2 === 0 ? 1 : -1;
      const cx = ax + dx * t + perpX * side;
      const cz = az + dz * t + perpZ * side;
      const cy = Math.max(frostbiteGroundHeightAt(cx, cz), startY + (endY - startY) * t) + 10.2;
      const pivot = new THREE.Group();
      pivot.position.set(cx, cy, cz);
      pivot.rotation.y = rotY;
      const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 4)), matSteel);
      bar.position.y = -1.1;
      pivot.add(bar);
      const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.3, 0.9)), c % 3 === 0 ? matRedFlag : matYellowChair);
      seat.position.set(0, -2.1, 0);
      pivot.add(seat);
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 1.0, 0.2)), c % 3 === 0 ? matBlueFlag : matYellowChair);
      back.position.set(0, -1.65, -0.38);
      pivot.add(back);
      group.add(pivot);
      swingingChairs.push({ pivot, phase: c * 1.17 });
    }
  };
  // East chairlift sweeping up the ski run
  buildChairlift(38, -238, 108, -118, 5, 7);
  // West chairlift connecting the Ski Lodge down toward the central slope
  buildChairlift(-28, -190, 26, -112, 4, 5);

  // Slalom flags down the ski run
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const fx = 28 + t * 52 + (i % 2 === 0 ? -9 : 9);
    const fz = -228 + t * 102;
    const fy = frostbiteGroundHeightAt(fx, fz);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 2.8, 4)), matSteel);
    pole.position.set(fx, fy + 1.4, fz);
    group.add(pole);
    const flag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.7, 0.08)), i % 2 === 0 ? matRedFlag : matBlueFlag);
    flag.position.set(fx + 0.55, fy + 2.35, fz);
    group.add(flag);
  }
  // Ski village hillside cabins
  buildCabin(-88, -162, 10, 8, 5.2, 0.3, matWood, true);
  buildCabin(-46, -152, 9.5, 7.5, 4.8, -0.15, matWood, false);
  buildCabin(128, -148, 10, 8, 5.0, 0.4, matWood, true);
  buildCabin(146, -116, 9, 7.5, 4.8, -0.25, matWood, false);

  // ==========================================================
  // 5. WEST: GLACIER FORT (-235, -15) — Medieval Stone Castle
  // ==========================================================
  {
    const fx = -235;
    const fz = -15;
    const fy = frostbiteGroundHeightAt(fx, fz);
    const fg = new THREE.Group();
    const halfW = 34;

    // 4 Corner crenellated watchtowers with hanging cyan icicles
    const corners: [number, number][] = [
      [-halfW, -halfW],
      [halfW, -halfW],
      [-halfW, halfW],
      [halfW, halfW],
    ];
    for (const [cx, cz] of corners) {
      const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13, 21, 13)), matStone);
      tower.position.set(cx, 10.5, cz);
      fg.add(tower);
      const topSnow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.2, 1.2, 14.2)), matSnowTrim);
      topSnow.position.set(cx, 21.3, cz);
      fg.add(topSnow);
      // Battlement merlons
      for (let m = -5.2; m <= 5.2; m += 3.45) {
        for (const edge of [-6.0, 6.0]) {
          const mer1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 2.2, 1.5)), matStone);
          mer1.position.set(cx + m, 22.8, cz + edge);
          fg.add(mer1);
          const mer2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 2.2, 1.7)), matStone);
          mer2.position.set(cx + edge, 22.8, cz + m);
          fg.add(mer2);
        }
      }
      // Hanging icicle spikes around parapet
      for (let k = -4.5; k <= 4.5; k += 3.0) {
        const icLen = 3.2 + ((Math.abs(k * 13 + cx)) % 3) * 1.1;
        const ic = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.65, icLen, 5)), matIceTranslucent);
        ic.rotation.x = Math.PI;
        ic.position.set(cx + k, 19.6 - icLen / 2, cz + 6.9);
        fg.add(ic);
        const ic2 = ic.clone();
        ic2.position.set(cx + 6.9, 19.6 - icLen / 2, cz + k);
        fg.add(ic2);
      }
      addCol(fx + cx, fy + 10.5, fz + cz, 13, 21, 13);
    }

    // Curtain walls (North, South, West solid; East has wide iron gatehouse opening!)
    const wallSpecs: { x: number; z: number; sx: number; sz: number }[] = [
      { x: 0, z: -halfW, sx: 55, sz: 4.5 }, // North
      { x: 0, z: halfW, sx: 55, sz: 4.5 }, // South
      { x: -halfW, z: 0, sx: 4.5, sz: 55 }, // West
      { x: halfW, z: -18, sx: 4.5, sz: 20 }, // East N wing
      { x: halfW, z: 18, sx: 4.5, sz: 20 }, // East S wing
    ];
    for (const w of wallSpecs) {
      const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w.sx, 14.5, w.sz)), matStone);
      mesh.position.set(w.x, 7.25, w.z);
      fg.add(mesh);
      const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w.sx + 0.6, 0.9, w.sz + 0.6)), matSnowTrim);
      cap.position.set(w.x, 14.8, w.z);
      fg.add(cap);
      addCol(fx + w.x, fy + 7.25, fz + w.z, w.sx, 14.5, w.sz);
    }
    // East Gatehouse arch overhead bridge + iron portcullis teeth
    const gateBridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.5, 6.5, 16.5)), matStone);
    gateBridge.position.set(halfW, 13.8, 0);
    fg.add(gateBridge);
    const gateSnow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 1.0, 17.2)), matSnowTrim);
    gateSnow.position.set(halfW, 17.4, 0);
    fg.add(gateSnow);
    for (let gz = -5.5; gz <= 5.5; gz += 2.2) {
      const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 3.0, 0.45)), matStoneDark);
      bar.position.set(halfW + 1.8, 9.2, gz);
      fg.add(bar);
    }
    // Central castle keep behind the courtyard (leaves room for boss & vault!)
    const keep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 22, 16)), matStone);
    keep.position.set(-22, 11, -18);
    fg.add(keep);
    const keepTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17.5, 1.2, 17.5)), matSnowTrim);
    keepTop.position.set(-22, 22.3, -18);
    fg.add(keepTop);
    const keepIcicle = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.2, 6.5, 5)), matIceTranslucent);
    keepIcicle.rotation.x = Math.PI;
    keepIcicle.position.set(-13.6, 17.5, -18);
    fg.add(keepIcicle);
    addCol(fx - 22, fy + 11, fz - 18, 16, 22, 16);

    fg.position.set(fx, fy, fz);
    group.add(fg);

    // Fort loot + chests
    chestSpawns.push({ x: fx + 8, y: fy + 0.1, z: fz + 18, rotY: Math.PI });
    chestSpawns.push({ x: fx + 8, y: fy + 0.1, z: fz - 18, rotY: 0 });
    lootSpawns.push({ x: fx + 12, y: fy + 0.2, z: fz });
    launchPadSpawns.push({ x: fx - 2, y: fy + 0.1, z: fz + 20 });
  }

  // ==========================================================
  // 6. EAST: TIMBER PINES (225, -15) — Sawmill & Log Piles
  // ==========================================================
  {
    const tx = 225;
    const tz = -15;
    // Main red sawmill barn + smaller timber sheds
    buildCabin(tx - 8, tz - 18, 20, 12, 7.6, 0.08, matBarnRed, true);
    buildCabin(tx + 24, tz - 4, 15, 10, 6.4, -0.35, matWood, false);
    buildCabin(tx - 24, tz + 18, 13, 9, 5.6, 0.25, matWood, false);
    buildCabin(tx + 12, tz + 30, 12, 8, 5.2, -0.1, matBarnRed, false);

    // Neatly stacked brown log piles across the lumber yard
    const buildLogPile = (lx: number, lz: number, rotY: number) => {
      const ly = frostbiteGroundHeightAt(lx, lz);
      const pg = new THREE.Group();
      for (let row = 0; row < 3; row++) {
        const count = 4 - row;
        for (let c = 0; c < count; c++) {
          const log = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 10.5, 6)), matWoodLight);
          log.rotation.z = Math.PI / 2;
          log.position.set(0, 0.58 + row * 1.0, (c - (count - 1) / 2) * 1.25);
          pg.add(log);
        }
      }
      pg.position.set(lx, ly, lz);
      pg.rotation.y = rotY;
      group.add(pg);
      const cos = Math.abs(Math.cos(rotY));
      const sin = Math.abs(Math.sin(rotY));
      const cid = `fb_col_${++colliderSeq}`;
      colliders.push({
        id: cid,
        minX: lx - (10.5 * cos + 4.8 * sin) / 2,
        maxX: lx + (10.5 * cos + 4.8 * sin) / 2,
        minY: ly,
        maxY: ly + 3.2,
        minZ: lz - (4.8 * cos + 10.5 * sin) / 2,
        maxZ: lz + (4.8 * cos + 10.5 * sin) / 2,
      });
      harvestables.push({
        id: `fb_logs_${harvestables.length}`,
        name: 'Stacked Logs',
        mesh: pg,
        x: lx,
        y: ly,
        z: lz,
        radius: 3.4,
        height: 3.2,
        colliderId: cid,
        materialType: 'wood',
        hp: 140,
        maxHp: 140,
        destroyed: false,
        yieldPerHit: 22,
        shakeTimer: 0,
      });
    };
    buildLogPile(tx - 16, tz + 2, 0.12);
    buildLogPile(tx + 8, tz + 8, -0.18);
    buildLogPile(tx - 4, tz + 24, 0.3);
    buildLogPile(tx + 32, tz + 20, -0.4);
    buildLogPile(tx - 32, tz - 2, 1.48);

    // Flatbed truck parked near sawmill yard
    const truckY = frostbiteGroundHeightAt(tx + 18, tz - 22);
    const truck = createCarModel(0xd97706);
    truck.position.set(tx + 18, truckY, tz - 22);
    truck.rotation.y = -0.8;
    group.add(truck);
    vehicleSpawns.push({ x: tx + 10, y: frostbiteGroundHeightAt(tx + 10, tz + 16), z: tz + 16, rotY: 0.4, kind: 'pickup' });

    // Dense snowy evergreen ring framing Timber Pines
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2;
      if (a > 2.65 && a < 3.55) continue; // open western road entry from river bridge
      const rad = 58 + (i % 3) * 14;
      buildSnowPine(tx + Math.cos(a) * rad, tz + Math.sin(a) * rad, 0.95 + (i % 4) * 0.16);
    }
    chestSpawns.push({ x: tx + 2, y: frostbiteGroundHeightAt(tx + 2, tz - 6) + 0.1, z: tz - 6, rotY: 0 });
    launchPadSpawns.push({ x: tx - 42, y: frostbiteGroundHeightAt(tx - 42, tz - 22) + 0.1, z: tz - 22 });
  }

  // ==========================================================
  // 7. SOUTH: FROZEN HARBOR (0, 235) — Docks, Boats & Ice Floes
  // ==========================================================
  {
    const hx = 0;
    const hz = 235;
    // Coastal harbor warehouses & crates
    buildCabin(hx - 48, hz - 12, 16, 10, 6.2, 0.18, matWood, false);
    buildCabin(hx + 46, hz - 8, 17, 11, 6.6, -0.22, matBarnRed, false);
    buildCabin(hx - 78, hz + 12, 12, 8.5, 5.4, 0.35, matWood, true);
    buildCabin(hx + 76, hz + 20, 12, 8.5, 5.4, -0.35, matWood, false);

    // Long wooden T-shaped docks/piers jutting into the U-shaped harbor bay
    const pierY = WATER_LEVEL + 1.05;
    const buildPier = (px: number, pz: number, w: number, l: number) => {
      const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.55, l)), matWoodLight);
      deck.position.set(px, pierY, pz);
      group.add(deck);
      for (const sx of [-w / 2 + 0.4, w / 2 - 0.4]) {
        for (let sz = -l / 2 + 2; sz <= l / 2 - 2; sz += 6.5) {
          const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 3.8, 6)), matWoodDark);
          post.position.set(px + sx, pierY - 1.4, pz + sz);
          group.add(post);
        }
      }
      addCol(px, pierY, pz, w, 0.55, l);
    };
    buildPier(0, 240, 74, 8.5); // Main boardwalk along shoreline
    buildPier(-32, 272, 9.5, 56); // West pier
    buildPier(32, 272, 9.5, 56); // East pier
    buildPier(-44, 296, 26, 8.5); // West T-tip
    buildPier(44, 296, 26, 8.5); // East T-tip

    // Harbor cargo props
    for (const [bx, bz] of [
      [-18, 240],
      [18, 240],
      [-32, 266],
      [32, 278],
    ]) {
      const bar = createBarrelModel(textures);
      bar.position.set(bx, pierY + 0.25, bz);
      group.add(bar);
    }

    // Moored white & red fishing trawlers/boats bobbing gently in the icy bay
    const buildFishingBoat = (bx: number, bz: number, rotY: number, phase: number) => {
      const bg = new THREE.Group();
      const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 2.2, 13.5)), matBoatWhite);
      hull.position.y = 0.6;
      bg.add(hull);
      const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.9, 0.55, 13.7)), matBoatRed);
      stripe.position.y = 1.1;
      bg.add(stripe);
      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 3.0, 4.6)), matBoatWhite);
      cabin.position.set(0, 3.1, -1.6);
      bg.add(cabin);
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.4, 5.2)), matBoatRed);
      roof.position.set(0, 4.7, -1.6);
      bg.add(roof);
      const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 5.2, 5)), matSteel);
      mast.position.set(0, 6.2, 2.2);
      bg.add(mast);
      bg.position.set(bx, WATER_LEVEL + 0.1, bz);
      bg.rotation.y = rotY;
      group.add(bg);
      boats.push({ group: bg, baseY: WATER_LEVEL + 0.1, phase });
    };
    buildFishingBoat(-14, 278, 0.18, 0.0);
    buildFishingBoat(16, 294, -0.25, 1.9);
    buildFishingBoat(4, 336, 0.55, 3.4);

    // Floating white polygonal ice floes around the harbor bay & river mouths
    const floeCoords: [number, number, number][] = [
      [-18, 316, 7.5],
      [22, 326, 6.2],
      [-58, 310, 8.2],
      [58, 304, 7.0],
      [-192, 312, 9.5],
      [-236, 334, 8.0],
      [158, -182, 8.4],
      [-152, -188, 7.2],
    ];
    for (const [ix, iz, ir] of floeCoords) {
      const floe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(ir, ir * 1.08, 0.75, 6)), matIce);
      floe.position.set(ix, WATER_LEVEL + 0.18, iz);
      floe.rotation.y = ix * 0.2;
      group.add(floe);
    }
    chestSpawns.push({ x: -32, y: pierY + 0.3, z: 288, rotY: 0 });
    chestSpawns.push({ x: 32, y: pierY + 0.3, z: 288, rotY: Math.PI });
    vehicleSpawns.push({ x: -24, y: frostbiteGroundHeightAt(-24, 208), z: 208, rotY: Math.PI * 0.5, kind: 'pickup' });
  }

  // ==========================================================
  // 8. 4 RUSTIC WOODEN BRIDGES CROSSING THE WINDING RIVER
  // ==========================================================
  buildWoodenBridge(frostbiteMainRiverCenterX(-110), -110, 34, 9.5, 0.22);
  buildWoodenBridge(frostbiteMainRiverCenterX(-12), -12, 36, 10.5, 0.08);
  buildWoodenBridge(frostbiteMainRiverCenterX(132), 132, 34, 9.5, -0.32);
  buildWoodenBridge(26, frostbiteEastBranchZ(26), 34, 9.5, 1.38);

  // ==========================================================
  // 9. CENTRAL SNOWY VILLAGE, TENTS, CAMPFIRES & STREETLAMPS
  // ==========================================================
  buildCabin(-48, 38, 10, 8, 5.2, 0.25, matWood, true);
  buildCabin(32, 48, 11, 8.5, 5.4, -0.2, matWood, true);
  buildCabin(-136, -68, 9.5, 7.5, 4.8, 0.45, matWood, false);
  buildCabin(62, -6, 10, 8, 5.0, -0.3, matWood, false);

  // Campsite tents + crackling campfires in the center clearing
  const buildTent = (tx: number, tz: number, rotY: number) => {
    const ty = frostbiteGroundHeightAt(tx, tz);
    const tent = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.8, 3.2, 4)), matTentCanvas);
    tent.position.set(tx, ty + 1.5, tz);
    tent.rotation.y = rotY;
    tent.scale.set(1.0, 1.0, 1.35);
    group.add(tent);
  };
  const campsites: [number, number][] = [
    [-12, -26],
    [48, 104],
  ];
  for (const [cx, cz] of campsites) {
    const cy = frostbiteGroundHeightAt(cx, cz);
    const cf = createCampfireModel();
    cf.position.set(cx, cy, cz);
    group.add(cf);
    buildTent(cx - 5.5, cz - 2.5, 0.5);
    buildTent(cx + 5.5, cz - 1.5, -0.6);
    const bench = createPicnicTableModel(matWoodLight);
    bench.position.set(cx, cy, cz + 5.5);
    group.add(bench);
  }
  const lamp = createStreetlightModel();
  lamp.position.set(-12, frostbiteGroundHeightAt(-12, 22), 22);
  group.add(lamp);

  // 10. Scatter Snow Pines & Glacier Rocks across outer island hills
  for (let i = 0; i < 120; i++) {
    const a = i * 2.39996;
    const r = 62 + ((i * 67) % 275);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const gy = frostbiteGroundHeightAt(x, z);
    if (gy < WATER_LEVEL + 1.3 || gy > 27) continue;
    if (frostbiteRiverDist(x, z) < 22) continue;
    if (createSnowRoadMask(x, z)) continue;
    if (Math.hypot(x + 235, z + 15) < 58) continue; // Keep Glacier Fort clear
    if (Math.hypot(x - 225, z + 15) < 55) continue; // Keep Timber Pines yard clear
    if (Math.hypot(x, z - 245) < 88) continue; // Keep Frozen Harbor clear
    if (Math.hypot(x + 44, z + 206) < 38) continue; // Keep Ski Lodge clear
    if (Math.hypot(x - 18, z - 26) < 28) continue; // Keep center showcase clear
    buildSnowPine(x, z, 0.78 + ((i * 19) % 45) / 100);
  }

  for (let i = 0; i < 36; i++) {
    const a = i * 1.618 * Math.PI * 2;
    const r = 55 + ((i * 83) % 290);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.hypot(x + 235, z + 15) < 54) continue;
    if (Math.hypot(x - 225, z + 15) < 54) continue;
    if (Math.hypot(x, z - 260) < 80) continue;
    if (frostbiteRiverDist(x, z) < 20) continue;
    buildIceBoulder(x, z, 0.8 + ((i * 13) % 60) / 100);
  }

  // Forageables & Llama spawns & POI floor loot
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 88 + (i % 3) * 62;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    const fy = frostbiteGroundHeightAt(fx, fz);
    if (fy > WATER_LEVEL + 1.0 && !isOnFrozenLakeIce(fx, fz) && frostbiteRiverDist(fx, fz) > 20) {
      forageSpawns.push({ x: fx, y: fy, z: fz, kind: i % 2 === 0 ? 'mushroom' : 'apple' });
    }
  }
  llamaSpawns.push(
    { x: -12, y: frostbiteGroundHeightAt(-12, -162) + 0.1, z: -162 },
    { x: 162, y: frostbiteGroundHeightAt(162, 68) + 0.1, z: 68 }
  );
  for (const poi of FROSTBITE_POIS) {
    const lx = poi.x + 8;
    const lz = poi.z + 8;
    lootSpawns.push({
      x: lx,
      y: Math.max(WATER_LEVEL + 0.6, frostbiteGroundHeightAt(lx, lz)) + 0.1,
      z: lz,
    });
  }

  const minimapCanvas = createFrostbiteMinimapCanvas();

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
    update: (_dt: number, elapsed: number) => {
      // Gently swing ski chairlift seats in the crisp winter breeze
      for (const ch of swingingChairs) {
        ch.pivot.rotation.z = Math.sin(elapsed * 1.45 + ch.phase) * 0.08;
      }
      // Gently bob moored harbor fishing boats
      for (const b of boats) {
        b.group.position.y = b.baseY + Math.sin(elapsed * 1.5 + b.phase) * 0.2;
        b.group.rotation.z = Math.sin(elapsed * 1.1 + b.phase) * 0.04;
      }
      // Drift fluffy white low-poly clouds
      for (const cl of clouds) {
        cl.mesh.position.x = cl.baseX + Math.sin(elapsed * 0.03 * cl.speed) * 32;
      }
      // Rise gentle chimney smoke puffs
      for (const p of smokePuffs) {
        const cycle = (elapsed * 0.22 + p.phase) % 1;
        p.mesh.position.set(p.baseX + cycle * 4.5, p.baseY + cycle * 9.5, p.baseZ - cycle * 2.5);
        p.mesh.scale.setScalar(0.65 + cycle * 1.1);
      }
      // Gentle water shimmer scroll
      waterTex.offset.x = (elapsed * 0.008) % 1;
      waterTex.offset.y = (elapsed * 0.005) % 1;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
