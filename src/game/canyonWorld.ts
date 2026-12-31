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
import { canyonGroundHeightAt, canyonRiverCenterXAt, WATER_LEVEL } from './rules';
import { PS1TextureBank } from './textures';
import { CANYON_POIS, ISLAND_HALF_SIZE } from './types';
import {
  BuiltWorld,
  ChestSpawnPoint,
  ForageSpawnPoint,
  HarvestableObject,
  LootSpawnPoint,
  VehicleSpawnPoint,
  WorldCollider,
} from './world';

function canyonMat(color: number, map?: THREE.Texture, doubleSide = false): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: map ? 0xffffff : color,
    map: map ?? null,
    flatShading: true,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
  return applyPs1MaterialEffect(mat, { affine: !!map });
}

function createSaltFlatsTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#f5efe2';
  ctx.fillRect(0, 0, 128, 128);
  // Subtle cream variation
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(222,208,182,0.35)' : 'rgba(255,253,246,0.45)';
    ctx.fillRect((i * 37) % 128, (i * 53) % 128, 8, 6);
  }
  // Polygonal salt crust cracks
  ctx.strokeStyle = 'rgba(182, 164, 134, 0.55)';
  ctx.lineWidth = 1.4;
  const pts: [number, number][] = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      pts.push([
        (c * 26 + ((r % 2) * 12) + ((r * 13 + c * 7) % 9)) % 128,
        (r * 26 + ((c * 11 + r * 5) % 9)) % 128,
      ]);
    }
  }
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d < 36) {
        ctx.beginPath();
        ctx.moveTo(pts[i][0], pts[i][1]);
        ctx.lineTo(pts[j][0], pts[j][1]);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDesertTerrainTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#ece8e0';
  ctx.fillRect(0, 0, 64, 64);
  // Subtle wind-blown sand ripples
  for (let y = 0; y < 64; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(205, 194, 174, 0.35)' : 'rgba(255, 252, 245, 0.25)';
    ctx.fillRect(0, y, 64, 2);
  }
  // Fine PS1 sandstone pebbles & grit speckles
  for (let i = 0; i < 280; i++) {
    const px = (i * 29 + (i % 7) * 5) % 64;
    const py = (i * 43 + (i % 5) * 3) % 64;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(130, 108, 84, 0.32)' : 'rgba(255, 248, 232, 0.28)';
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

function createCanyonMinimapCanvas(): HTMLCanvasElement {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const worldSpan = ISLAND_HALF_SIZE * 2;
  const toM = (x: number, z: number): [number, number] => [
    ((x + ISLAND_HALF_SIZE) / worldSpan) * size,
    ((z + ISLAND_HALF_SIZE) / worldSpan) * size,
  ];

  // Pixel-sampled terrain & coastal colors matching reference image
  const img = ctx.createImageData(size, size);
  for (let py = 0; py < size; py++) {
    const wz = (py / size) * worldSpan - ISLAND_HALF_SIZE;
    for (let px = 0; px < size; px++) {
      const wx = (px / size) * worldSpan - ISLAND_HALF_SIZE;
      const h = canyonGroundHeightAt(wx, wz);
      const hx = canyonGroundHeightAt(wx + 6, wz);
      const hz = canyonGroundHeightAt(wx, wz + 6);
      const slope = Math.hypot(hx - h, hz - h);
      const shade = Math.max(-18, Math.min(20, (hx - h) * -1.4 + (hz - h) * -1.0));

      let r = 24;
      let g = 88;
      let b = 104;
      if (h < WATER_LEVEL - 0.1) {
        // Mirage Oasis turquoise vs deep ocean teal
        const isOasis = Math.hypot(wx + 185, wz - 25) < 72;
        const isRiver = Math.abs(wx - canyonRiverCenterXAt(wz)) < 32 && wz > -100 && wz < 380;
        if (isOasis || isRiver) {
          r = 46; g = 166; b = 178;
        } else if (h > -1.8) {
          r = 66; g = 152; b = 158;
        } else {
          r = 21; g = 74; b = 90;
        }
      } else if (Math.hypot((wx - 205) * 0.9, (wz - 185) * 1.08) < 82) {
        // Bright white Salt Flats basin
        r = 238; g = 230; b = 214;
      } else if (Math.hypot((wx - 275) * 0.88, (wz + 190) * 1.08) < 62 && h > 10.2) {
        // Green Pine Ridge plateau
        r = 104; g = 132; b = 68;
      } else if (h < 1.8) {
        // Sandy coastal beach
        r = 228; g = 198; b = 148;
      } else if (Math.hypot(wx, wz + 205) < 74 && h > 11) {
        // Golden Sunburst Spire mesa
        r = slope > 3.2 ? 182 : 218;
        g = slope > 3.2 ? 122 : 168;
        b = slope > 3.2 ? 68 : 96;
      } else if (slope > 3.0 || h > 12.2) {
        // Steep red-orange canyon cliffs & Redrock Mesa
        r = 186; g = 96; b = 62;
      } else {
        // Warm golden-ochre desert ground
        r = 214; g = 164; b = 108;
      }

      const idx = (py * size + px) * 4;
      img.data[idx] = Math.max(0, Math.min(255, Math.round(r + shade)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g + shade)));
      img.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b + shade)));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Curved roads
  ctx.strokeStyle = '#9a8368';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  const drawRoad = (pts: [number, number][]) => {
    ctx.beginPath();
    pts.forEach(([x, z], i) => {
      const [mx, my] = toM(x, z);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.stroke();
  };
  drawRoad([[-215, -175], [-100, -145], [0, -125], [140, -110], [205, -45]]);
  drawRoad([[205, -45], [248, -125], [270, -175]]);
  drawRoad([[-215, -175], [-265, -70], [-258, 70], [-195, 165], [-65, 195], [75, 165], [150, 120]]);
  drawRoad([[-100, -145], [-65, -60], [25, 5], [125, -20], [205, -45]]);
  drawRoad([[25, 5], [95, 85], [160, 145]]);
  drawRoad([[-125, 78], [-82, 118], [-20, 62], [25, 5]]);

  // 4 Wooden bridges on minimap
  ctx.fillStyle = '#784824';
  for (const bz of [-60, 108, 200, 310]) {
    const [bx, by] = toM(canyonRiverCenterXAt(bz), bz);
    ctx.fillRect(bx - 5, by - 2.5, 10, 5);
  }

  // Cinder Yard warehouses
  const [cyx, cyy] = toM(25, 5);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(cyx - 9, cyy - 8, 6, 8);
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(cyx - 2, cyy - 8, 6, 8);
  ctx.fillStyle = '#475569';
  ctx.fillRect(cyx + 5, cyy - 8, 6, 8);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(cyx - 2, cyy + 2, 10, 5);

  // POI labels
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const poi of CANYON_POIS) {
    const [px, py] = toM(poi.x, poi.z);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillText(poi.name.toUpperCase(), px + 1, py + 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(poi.name.toUpperCase(), px, py);
  }

  return cv;
}

export function buildCanyonIslandWorld(textures: PS1TextureBank): BuiltWorld {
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

  const addBoxCollider = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    extra?: Partial<WorldCollider>
  ): string => {
    const id = `ccol_${++colCounter}`;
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

  const addGableRoofColliders = (cx: number, baseY: number, cz: number, w: number, h: number, d: number, steps = 5) => {
    const stepH = h / steps;
    for (let i = 0; i < steps; i++) {
      const frac = 1 - (i + 0.5) / steps;
      addBoxCollider(cx, baseY + (i + 0.5) * stepH, cz, Math.max(0.9, w * frac), stepH, d);
    }
  };

  const addPyramidRoofColliders = (cx: number, baseY: number, cz: number, w: number, h: number, d: number, steps = 4) => {
    const stepH = h / steps;
    for (let i = 0; i < steps; i++) {
      const frac = 1 - (i + 0.5) / steps;
      addBoxCollider(cx, baseY + (i + 0.5) * stepH, cz, Math.max(0.8, w * frac), stepH, Math.max(0.8, d * frac));
    }
  };

  // Materials matching the reference warm desert palette
  const dirtMat = canyonMat(0x9f7e58, textures.dirt);
  const concreteMat = canyonMat(0x8d8882, textures.concrete);
  const woodMat = canyonMat(0x9e6b3b, textures.woodPlank);
  const darkWoodMat = canyonMat(0x5c3c22);
  const adobeMat = canyonMat(0xdcb486);
  const adobeWarmMat = canyonMat(0xc99666);
  const adobeLightMat = canyonMat(0xe6c79c);
  const redMesaMat = canyonMat(0xb85232);
  const ochreRockMat = canyonMat(0xc98b49);
  const sandstoneMat = canyonMat(0xd9b378);
  const sandstoneDarkMat = canyonMat(0xb68a4d);
  const brickMat = canyonMat(0x9d4433, textures.brick);
  const metalMat = canyonMat(0x6c7782, textures.metal);
  const redWareMat = canyonMat(0x9e3a28, textures.warehouseRed);
  const blueWareMat = canyonMat(0x2d5386, textures.warehouseBlue);
  const greyWareMat = canyonMat(0x59626c, textures.warehouseGrey);
  const slateWareMat = canyonMat(0x3f4c5c);
  const crateMat = canyonMat(0xb9692b, textures.crate);
  const tentMat = canyonMat(0xe8d9b8);
  const pineLeafMat = canyonMat(0x2d5a2e);
  const pineDarkMat = canyonMat(0x1f4222);
  const palmLeafMat = canyonMat(0x4c8a32);
  const cactusMat = canyonMat(0x4e7a35);
  const coalMat = canyonMat(0x4a4340);
  const yellowCraneMat = canyonMat(0xd9a126);
  const saltTex = createSaltFlatsTexture();
  disposables.push(saltTex);
  const saltMat = canyonMat(0xffffff, saltTex);

  // =========================================================
  // 1. CANYON ISLAND TERRAIN (Matching reference colors & mesas)
  // =========================================================
  const terrainSize = ISLAND_HALF_SIZE * 2 + 180;
  const segs = 148;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = canyonGroundHeightAt(x, z);
    pos.setY(i, y);

    const hX = canyonGroundHeightAt(x + 4, z);
    const hZ = canyonGroundHeightAt(x, z + 4);
    const slope = Math.hypot(hX - y, hZ - y);
    const grain = ((Math.sin(x * 0.14 + z * 0.09) * 0.5 + 0.5) - 0.5) * 0.05;

    const inSalt = Math.hypot((x - 205) * 0.9, (z - 185) * 1.08) < 82;
    const onPineRidge = Math.hypot((x - 275) * 0.88, (z + 190) * 1.08) < 62 && y > 10.2;
    const onSpire = Math.hypot(x, z + 205) < 76 && y > 9.5;
    const inRedrock = Math.hypot(x + 245, z + 235) < 115 && (slope > 1.8 || y > 9.0);

    if (y < WATER_LEVEL - 0.4) {
      c.setHex(0x8a7554); // sandy ocean/river bed
    } else if (inSalt) {
      c.setHex(0xf2eadc);
    } else if (onPineRidge) {
      c.setHex(slope > 2.2 ? 0xb5623a : 0x5c7f34);
    } else if (y < 1.8) {
      c.setHex(0xdcb97e); // sandy beach apron
    } else if (onSpire) {
      c.setHex(slope > 2.5 ? 0xb9713b : 0xd5a45f);
    } else if (inRedrock || slope > 2.35) {
      c.setHex(slope > 3.5 ? 0x994227 : 0xc05e37); // red-orange stratified cliffs
    } else if (y > 11.5) {
      c.setHex(0xc46b3d);
    } else {
      c.setHex(0xd39f63); // warm golden-ochre desert flats
    }
    c.offsetHSL(0, grain * 0.4, grain);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const desertGrainTex = createDesertTerrainTexture();
  disposables.push(desertGrainTex);
  const terrainMat = applyPs1MaterialEffect(
    new THREE.MeshLambertMaterial({ vertexColors: true, map: desertGrainTex, flatShading: true })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  group.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // Bright turquoise ocean / river / oasis water plane matching Canyon reference
  const oasisWatCv = document.createElement('canvas');
  oasisWatCv.width = 32;
  oasisWatCv.height = 32;
  const owCtx = oasisWatCv.getContext('2d')!;
  owCtx.fillStyle = '#33b5c4';
  owCtx.fillRect(0, 0, 32, 32);
  owCtx.fillStyle = '#62dce6';
  for (let y = 0; y < 32; y += 4) {
    owCtx.fillRect((y * 2) % 24, y, 8, 1);
    owCtx.fillRect(((y * 2) + 14) % 26, y + 2, 6, 1);
  }
  const canyonWaterTex = new THREE.CanvasTexture(oasisWatCv);
  canyonWaterTex.magFilter = THREE.NearestFilter;
  canyonWaterTex.minFilter = THREE.NearestFilter;
  canyonWaterTex.wrapS = THREE.RepeatWrapping;
  canyonWaterTex.wrapT = THREE.RepeatWrapping;
  canyonWaterTex.repeat.set(28, 28);
  canyonWaterTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(canyonWaterTex);

  const waterGeo = new THREE.PlaneGeometry(ISLAND_HALF_SIZE * 3.8, ISLAND_HALF_SIZE * 3.8, 12, 12);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = applyPs1MaterialEffect(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: canyonWaterTex,
      transparent: true,
      opacity: 0.9,
    })
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  group.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // Textured cracked Salt Flats floor decal patch
  const saltDiscGeo = new THREE.CircleGeometry(78, 18);
  saltDiscGeo.rotateX(-Math.PI / 2);
  const saltDisc = new THREE.Mesh(saltDiscGeo, saltMat);
  saltDisc.position.set(205, canyonGroundHeightAt(205, 185) + 0.08, 185);
  saltDisc.scale.set(1.08, 1, 0.9);
  group.add(saltDisc);
  disposables.push(saltDiscGeo);

  // =========================================================
  // HELPERS: Roads, Bridges, Adobe Houses, Tents, Cacti, Trees, Rocks
  // =========================================================
  const roadSegments: Array<{ x1: number; z1: number; x2: number; z2: number; halfW: number }> = [];
  const isOnRoad = (x: number, z: number, pad = 2.5): boolean => {
    for (const r of roadSegments) {
      const dx = r.x2 - r.x1;
      const dz = r.z2 - r.z1;
      const lenSq = dx * dx + dz * dz;
      const t = lenSq > 0.001 ? Math.max(0, Math.min(1, ((x - r.x1) * dx + (z - r.z1) * dz) / lenSq)) : 0;
      const px = r.x1 + dx * t;
      const pz = r.z1 + dz * t;
      if (Math.hypot(x - px, z - pz) < r.halfW + pad) return true;
    }
    return false;
  };

  const addRoadStrip = (x1: number, z1: number, x2: number, z2: number, width = 5.5) => {
    roadSegments.push({ x1, z1, x2, z2, halfW: width * 0.5 });
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(2, Math.ceil(dist / 10));
    const yaw = Math.atan2(dx, dz);
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const mx = x1 + dx * (t0 + t1) * 0.5;
      const mz = z1 + dz * (t0 + t1) * 0.5;
      const h0 = canyonGroundHeightAt(x1 + dx * t0, z1 + dz * t0);
      const h1 = canyonGroundHeightAt(x1 + dx * t1, z1 + dz * t1);
      if ((h0 + h1) * 0.5 < WATER_LEVEL - 0.1) continue;
      const segLen = dist / steps;
      const segY = Math.max(WATER_LEVEL + 0.3, (h0 + h1) * 0.5 + 0.12);
      const pitch = Math.atan2(h1 - h0, segLen);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, Math.hypot(segLen, h1 - h0) + 0.7), dirtMat);
      seg.position.set(mx, segY, mz);
      // YXZ order ensures diagonal roads pitch forward along their travel axis instead of rolling sideways!
      seg.rotation.order = 'YXZ';
      seg.rotation.y = yaw;
      seg.rotation.x = -pitch;
      group.add(seg);
    }
  };

  const addWoodenBridge = (bz: number, minLength = 34, width = 6.8): { westEndX: number; eastEndX: number; deckY: number } => {
    const cx = canyonRiverCenterXAt(bz);
    // Scan outward from river center to find true dry canyon banks on both sides
    let westX = cx - minLength * 0.5;
    let eastX = cx + minLength * 0.5;
    for (let dx = 8; dx <= 52; dx += 2) {
      if (canyonGroundHeightAt(cx - dx, bz) >= WATER_LEVEL + 0.85) {
        westX = Math.min(westX, cx - dx - 2.5);
        break;
      }
    }
    for (let dx = 8; dx <= 52; dx += 2) {
      if (canyonGroundHeightAt(cx + dx, bz) >= WATER_LEVEL + 0.85) {
        eastX = Math.max(eastX, cx + dx + 2.5);
        break;
      }
    }
    const bridgeCx = (westX + eastX) * 0.5;
    const length = Math.max(minLength, eastX - westX);
    const rampLen = 7.6;
    const westBankY = Math.max(WATER_LEVEL + 0.5, canyonGroundHeightAt(westX - rampLen, bz));
    const eastBankY = Math.max(WATER_LEVEL + 0.5, canyonGroundHeightAt(eastX + rampLen, bz));
    const deckY = Math.max(WATER_LEVEL + 2.8, Math.max(westBankY, eastBankY) + 0.45);

    // Main timber deck + plank striping
    const deck = new THREE.Mesh(new THREE.BoxGeometry(length, 0.52, width), woodMat);
    deck.position.set(bridgeCx, deckY, bz);
    group.add(deck);
    addBoxCollider(bridgeCx, deckY, bz, length, 0.52, width);
    for (let px = westX + 1.2; px <= eastX - 1.2; px += 2.0) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.56, width + 0.16), darkWoodMat);
      plank.position.set(px, deckY - 0.01, bz);
      group.add(plank);
    }

    // Sandstone abutments firmly embedded into both canyon banks (collider kept strictly below ramp slope!)
    for (const ax of [westX, eastX]) {
      const abutH = Math.max(3.6, deckY - (WATER_LEVEL - 3.2));
      const abut = new THREE.Mesh(new THREE.BoxGeometry(3.4, abutH, width + 1.1), sandstoneDarkMat);
      abut.position.set(ax, deckY - abutH * 0.5 - 0.12, bz);
      group.add(abut);
      const supportTop = Math.min(westBankY, eastBankY) - 0.65;
      const supportH = Math.max(1.2, supportTop - (WATER_LEVEL - 3.2));
      addBoxCollider(ax, (WATER_LEVEL - 3.2) + supportH * 0.5, bz, 2.4, supportH, width + 0.6);
    }

    // Full-depth trestle pilings + crossbeams + diagonal X-bracing down into riverbed
    const pilingCount = Math.max(5, Math.ceil(length / 7.0));
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    for (let i = 0; i <= pilingCount; i++) {
      const px = westX + (i / pilingCount) * length;
      const bedY = Math.min(WATER_LEVEL - 3.4, canyonGroundHeightAt(px, bz) - 1.2);
      const topPostY = deckY + (i === 0 || i === pilingCount ? 2.4 : 1.18);
      const postH = Math.max(2.6, topPostY - bedY);
      if (i > 0 && i < pilingCount) {
        const capBeam = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, width + 0.4), darkWoodMat);
        capBeam.position.set(px, deckY - 0.45, bz);
        group.add(capBeam);
        const lowBeamY = Math.max(WATER_LEVEL + 0.4, bedY + 1.6);
        const lowBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, width - 0.4), darkWoodMat);
        lowBeam.position.set(px, lowBeamY, bz);
        group.add(lowBeam);
      }
      for (const side of [-1, 1]) {
        const pz = bz + side * (width * 0.5 + (i === 0 || i === pilingCount ? 0.08 : -0.22));
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.44, postH, 0.44), darkWoodMat);
        post.position.set(px, bedY + postH * 0.5, pz);
        group.add(post);
        // Warm glowing corner lanterns anchoring each bridge entry
        if (i === 0 || i === pilingCount) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.16, 0.66), darkWoodMat);
          cap.position.set(px, topPostY + 0.08, pz);
          group.add(cap);
          const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.34), lanternMat);
          lantern.position.set(px, topPostY - 0.25, pz);
          group.add(lantern);
        }
      }
    }

    // Open top and mid wooden guard rails
    for (const side of [-1, 1]) {
      const rz = bz + side * (width * 0.5 - 0.18);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.24, 0.24), darkWoodMat);
      topRail.position.set(bridgeCx, deckY + 1.05, rz);
      group.add(topRail);
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.16, 0.18), woodMat);
      midRail.position.set(bridgeCx, deckY + 0.58, rz);
      group.add(midRail);
      addBoxCollider(bridgeCx, deckY + 0.58, rz, length, 1.15, 0.3);
    }

    // Walkable & drivable end approach ramps with flush top surface matching deckY + 0.26
    for (const dir of [-1, 1] as const) {
      const innerX = dir === -1 ? westX : eastX;
      const bankY = dir === -1 ? westBankY : eastBankY;
      const rx = innerX + dir * (rampLen * 0.5);
      const dy = deckY - bankY;
      const slopeLen = Math.hypot(rampLen, dy);
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.8, 0.44, width), woodMat);
      ramp.position.set(rx, (deckY + bankY) * 0.5 + 0.04, bz);
      ramp.rotation.z = dir === -1 ? Math.atan2(dy, rampLen) : -Math.atan2(dy, rampLen);
      group.add(ramp);
      const goesUpToPx = dir === -1 ? deckY >= bankY : bankY >= deckY;
      addBoxCollider(rx, (deckY + bankY) * 0.5 + 0.04, bz, rampLen + 0.6, Math.max(0.55, Math.abs(dy) + 0.28), width, {
        isRamp: true,
        rampDir: goesUpToPx ? 'px' : 'nx',
        rampLowY: Math.min(bankY, deckY) - 0.12,
        rampHighY: Math.max(bankY, deckY) + 0.26,
      });
    }
    return { westEndX: westX - rampLen, eastEndX: eastX + rampLen, deckY };
  };

  const addAdobeHouse = (
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    doorSide: 'n' | 's' | 'e' | 'w',
    mat: THREE.Material,
    withChest = true
  ) => {
    const baseY = canyonGroundHeightAt(cx, cz);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.3, d + 0.5), sandstoneDarkMat);
    slab.position.set(cx, baseY + 0.15, cz);
    group.add(slab);
    addBoxCollider(cx, baseY + 0.15, cz, w + 0.5, 0.3, d + 0.5);
    const fy = baseY + 0.3;

    const wt = 0.38;
    const doorW = 2.4;
    const doorH = Math.min(2.8, h - 0.8);
    const lintelH = Math.max(0.6, h - doorH);
    const buildSide = (side: 'n' | 's' | 'e' | 'w') => {
      const hasDoor = doorSide === side;
      if (side === 'n' || side === 's') {
        const z = side === 'n' ? cz - d / 2 : cz + d / 2;
        if (hasDoor) {
          const segW = (w - doorW) / 2;
          addWall(cx - (w - segW) / 2, fy, z, segW, h, wt, mat);
          addWall(cx + (w - segW) / 2, fy, z, segW, h, wt, mat);
          addWall(cx, fy + doorH, z, doorW, lintelH, wt, mat);
        } else {
          addWall(cx, fy, z, w, h, wt, mat);
        }
      } else {
        const x = side === 'w' ? cx - w / 2 : cx + w / 2;
        if (hasDoor) {
          const segD = (d - doorW) / 2;
          addWall(x, fy, cz - (d - segD) / 2, wt, h, segD, mat);
          addWall(x, fy, cz + (d - segD) / 2, wt, h, segD, mat);
          addWall(x, fy + doorH, cz, wt, lintelH, doorW, mat);
        } else {
          addWall(x, fy, cz, wt, h, d, mat);
        }
      }
    };
    buildSide('n');
    buildSide('s');
    buildSide('e');
    buildSide('w');

    // Flat pueblo roof slab + parapet + wooden vigas (jutting roof beams)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.35, d + 0.5), adobeLightMat);
    roof.position.set(cx, fy + h + 0.17, cz);
    group.add(roof);
    addBoxCollider(cx, fy + h + 0.17, cz, w + 0.5, 0.35, d + 0.5);
    addWall(cx, fy + h + 0.35, cz - d / 2, w + 0.4, 0.65, 0.32, mat);
    addWall(cx, fy + h + 0.35, cz + d / 2, w + 0.4, 0.65, 0.32, mat);
    addWall(cx - w / 2, fy + h + 0.35, cz, 0.32, 0.65, d + 0.4, mat);
    addWall(cx + w / 2, fy + h + 0.35, cz, 0.32, 0.65, d + 0.4, mat);
    for (let bx = -w * 0.35; bx <= w * 0.35; bx += 2.1) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, d + 1.15), darkWoodMat);
      beam.position.set(cx + bx, fy + h - 0.15, cz);
      group.add(beam);
    }

    // Small interior wooden crate & loot
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), crateMat);
    crate.position.set(cx - w * 0.25, fy + 0.58, cz - d * 0.22);
    group.add(crate);
    addBoxCollider(cx - w * 0.25, fy + 0.58, cz - d * 0.22, 1.15, 1.15, 1.15);
    lootSpawns.push({ x: cx, y: fy + 0.15, z: cz });
    if (withChest) {
      chestSpawns.push({ x: cx + w * 0.22, y: fy + 0.08, z: cz - d * 0.22, rotY: 0 });
    }
  };

  const addTent = (cx: number, cz: number, rotY = 0) => {
    const by = canyonGroundHeightAt(cx, cz);
    const tg = new THREE.Group();
    tg.position.set(cx, by, cz);
    tg.rotation.y = rotY;
    const tentGeo = new THREE.ConeGeometry(2.8, 3.0, 4);
    tentGeo.rotateY(Math.PI / 4);
    const tent = new THREE.Mesh(tentGeo, tentMat);
    tent.position.y = 1.5;
    tent.scale.set(1.0, 1.0, 1.25);
    tg.add(tent);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.25, 6), darkWoodMat);
    pole.position.y = 1.62;
    tg.add(pole);
    group.add(tg);
    addBoxCollider(cx, by + 1.1, cz, 3.2, 2.2, 3.4);
    lootSpawns.push({ x: cx, y: by + 0.18, z: cz + 2.9 });
  };

  const addPalmTree = (x: number, z: number, scale = 1.0) => {
    const y = canyonGroundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.2) return;
    const tg = new THREE.Group();
    tg.position.set(x, y, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.42 * scale, 6.4 * scale, 6), darkWoodMat);
    trunk.position.y = 3.2 * scale;
    trunk.rotation.z = ((x + z) % 2 === 0 ? 1 : -1) * 0.09;
    tg.add(trunk);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.55 * scale, 0.14 * scale, 3.4 * scale), palmLeafMat);
      frond.position.set(Math.sin(a) * 1.45 * scale, 6.3 * scale, Math.cos(a) * 1.45 * scale);
      frond.rotation.y = a;
      frond.rotation.x = 0.42;
      tg.add(frond);
    }
    group.add(tg);
    const colId = addBoxCollider(x, y + 3.0 * scale, z, 0.9 * scale, 6.0 * scale, 0.9 * scale);
    harvestables.push({
      id: `charv_${++harvCounter}`,
      name: 'Palm Tree',
      mesh: tg,
      x,
      y,
      z,
      radius: 1.0 * scale,
      height: 6.4 * scale,
      hp: 150,
      maxHp: 150,
      materialType: 'wood',
      yieldPerHit: 16,
      colliderId: colId,
      destroyed: false,
      shakeTimer: 0,
    });
  };

  const addPineTree = (x: number, z: number, scale = 1.0) => {
    const y = canyonGroundHeightAt(x, z);
    const tg = new THREE.Group();
    tg.position.set(x, y, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.42 * scale, 3.2 * scale, 6), darkWoodMat);
    trunk.position.y = 1.6 * scale;
    tg.add(trunk);
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry((2.4 - i * 0.55) * scale, (3.6 - i * 0.35) * scale, 6),
        i % 2 === 0 ? pineLeafMat : pineDarkMat
      );
      cone.position.y = (3.4 + i * 2.0) * scale;
      tg.add(cone);
    }
    group.add(tg);
    const colId = addBoxCollider(x, y + 2.2 * scale, z, 1.0 * scale, 4.4 * scale, 1.0 * scale);
    harvestables.push({
      id: `charv_${++harvCounter}`,
      name: 'Pine Tree',
      mesh: tg,
      x,
      y,
      z,
      radius: 1.15 * scale,
      height: 8.5 * scale,
      hp: 180,
      maxHp: 180,
      materialType: 'wood',
      yieldPerHit: 18,
      colliderId: colId,
      destroyed: false,
      shakeTimer: 0,
    });
  };

  const addCactus = (x: number, z: number, scale = 1.0) => {
    const y = canyonGroundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.5) return;
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.55 * scale, 3.4 * scale, 0.55 * scale), cactusMat);
    stem.position.y = 1.7 * scale;
    cg.add(stem);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.85 * scale, 0.42 * scale, 0.42 * scale), cactusMat);
    armL.position.set(-0.55 * scale, 2.0 * scale, 0);
    const armLUp = new THREE.Mesh(new THREE.BoxGeometry(0.42 * scale, 1.15 * scale, 0.42 * scale), cactusMat);
    armLUp.position.set(-0.85 * scale, 2.55 * scale, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.8 * scale, 0.42 * scale, 0.42 * scale), cactusMat);
    armR.position.set(0.52 * scale, 1.65 * scale, 0);
    const armRUp = new THREE.Mesh(new THREE.BoxGeometry(0.42 * scale, 0.95 * scale, 0.42 * scale), cactusMat);
    armRUp.position.set(0.8 * scale, 2.1 * scale, 0);
    cg.add(armL, armLUp, armR, armRUp);
    group.add(cg);
    const colId = addBoxCollider(x, y + 1.6 * scale, z, 0.8 * scale, 3.2 * scale, 0.8 * scale);
    harvestables.push({
      id: `charv_${++harvCounter}`,
      name: 'Saguaro Cactus',
      mesh: cg,
      x,
      y,
      z,
      radius: 0.7 * scale,
      height: 3.4 * scale,
      hp: 80,
      maxHp: 80,
      materialType: 'wood',
      yieldPerHit: 10,
      colliderId: colId,
      destroyed: false,
      shakeTimer: 0,
    });
  };

  const addBoulder = (x: number, z: number, scale = 1.6, red = false) => {
    const y = canyonGroundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.4) return;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(scale, 0), red ? redMesaMat : ochreRockMat);
    rock.position.set(x, y + scale * 0.55, z);
    rock.scale.set(1.25, 0.82, 1.05);
    rock.rotation.set(x * 0.1, z * 0.2, 0.1);
    group.add(rock);
    const colId = addBoxCollider(x, y + scale * 0.55, z, scale * 1.9, scale * 1.4, scale * 1.7);
    harvestables.push({
      id: `charv_${++harvCounter}`,
      name: 'Canyon Boulder',
      mesh: rock,
      x,
      y,
      z,
      radius: scale * 1.1,
      height: scale * 1.4,
      hp: 160,
      maxHp: 160,
      materialType: 'stone',
      yieldPerHit: 18,
      colliderId: colId,
      destroyed: false,
      shakeTimer: 0,
    });
  };

  const addCrate = (x: number, baseY: number, z: number, scale = 1.4) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(scale, scale, scale), crateMat);
    mesh.position.set(x, baseY + scale / 2, z);
    group.add(mesh);
    const colId = addBoxCollider(x, baseY + scale / 2, z, scale, scale, scale);
    harvestables.push({
      id: `charv_${++harvCounter}`,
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
      id: `charv_${++harvCounter}`,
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
      yieldPerHit: 12,
      colliderId: colId,
      destroyed: false,
      shakeTimer: 0,
    });
  };

  const addWarehouse = (
    wx: number,
    wz: number,
    w: number,
    d: number,
    h: number,
    wallMat: THREE.Material,
    roofTint: number
  ) => {
    const dy = canyonGroundHeightAt(wx, wz);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.55, d + 0.8), concreteMat);
    slab.position.set(wx, dy + 0.275, wz);
    group.add(slab);
    addBoxCollider(wx, dy + 0.275, wz, w + 0.8, 0.55, d + 0.8);
    const fy = dy + 0.55;

    addWall(wx - w / 2, fy, wz, 0.38, h, d, wallMat);
    addWall(wx + w / 2, fy, wz, 0.38, h, d, wallMat);
    for (const zDir of [-1, 1]) {
      const endZ = wz + zDir * (d / 2);
      const segW = (w - 4.4) / 2;
      addWall(wx - (w - segW) / 2, fy, endZ, segW, h, 0.38, wallMat);
      addWall(wx + (w - segW) / 2, fy, endZ, segW, h, 0.38, wallMat);
      addWall(wx, fy + 4.4, endZ, 4.4, Math.max(0.6, h - 4.4), 0.38, wallMat);
    }

    // Extruded pitched gable roof + solid stepped colliders
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-(w / 2 + 0.5), 0);
    roofShape.lineTo(w / 2 + 0.5, 0);
    roofShape.lineTo(0, 2.3);
    roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: d + 0.9, bevelEnabled: false });
    roofGeo.translate(0, 0, -(d + 0.9) / 2);
    const roof = new THREE.Mesh(roofGeo, canyonMat(roofTint));
    roof.position.set(wx, fy + h - 0.04, wz);
    group.add(roof);
    addGableRoofColliders(wx, fy + h - 0.04, wz, w + 1.0, 2.3, d + 0.9, 5);
    disposables.push(roofGeo);

    addCrate(wx - w * 0.28, fy, wz - d * 0.24, 1.4);
    addCrate(wx + w * 0.28, fy, wz + d * 0.22, 1.3);
    addBarrel(wx + w * 0.25, fy, wz - d * 0.25);
    chestSpawns.push({ x: wx, y: fy + 0.08, z: wz - d * 0.32, rotY: 0 });
    lootSpawns.push({ x: wx, y: fy + 0.14, z: wz + d * 0.18 });
  };

  // =========================================================
  // 2. ROADS & 4 WOODEN ARCH BRIDGES
  // =========================================================
  // 4 Wooden trestle bridges built first so roads align directly onto their entry ramps
  const brNorth = addWoodenBridge(-60, 36, 7.8);
  const brMid = addWoodenBridge(108, 36, 7.6);
  const brSouth = addWoodenBridge(200, 38, 7.6);
  const brMouth = addWoodenBridge(310, 46, 7.8);

  addRoadStrip(-215, -175, -100, -145, 5.8);
  addRoadStrip(-100, -145, 0, -125, 5.8);
  addRoadStrip(0, -125, 140, -110, 5.8);
  addRoadStrip(140, -110, 205, -45, 5.8);
  addRoadStrip(205, -45, 248, -125, 5.5);
  addRoadStrip(248, -125, 270, -175, 5.5);

  addRoadStrip(-215, -175, -265, -70, 5.8);
  addRoadStrip(-265, -70, -258, 70, 5.8);
  addRoadStrip(-258, 70, -195, 165, 5.8);
  addRoadStrip(-195, 165, brSouth.westEndX, 200, 5.8);
  addRoadStrip(brSouth.eastEndX, 200, 75, 165, 5.8);
  addRoadStrip(75, 165, 150, 120, 5.8);

  // Center roads aimed directly into the 4 bridge ramps
  addRoadStrip(-100, -145, brNorth.westEndX, -60, 5.8);
  addRoadStrip(brNorth.eastEndX, -60, 25, 5, 6.2);
  addRoadStrip(25, 5, 125, -20, 5.8);
  addRoadStrip(125, -20, 205, -45, 5.8);
  addRoadStrip(25, 5, 95, 85, 5.8);
  addRoadStrip(95, 85, 160, 145, 5.8);
  addRoadStrip(-125, 78, brMid.westEndX, 108, 5.6);
  addRoadStrip(brMid.eastEndX, 108, 25, 5, 5.6);
  // Coastal road leading across the south river mouth bridge
  addRoadStrip(-115, 260, brMouth.westEndX, 310, 5.4);
  addRoadStrip(brMouth.eastEndX, 310, 110, 265, 5.4);

  // =========================================================
  // 3. SUNBURST SPIRE (North-Center: 0, -205) — Ancient Temple Mesa
  // =========================================================
  {
    const sx = 0;
    const sz = -205;
    const plateauY = canyonGroundHeightAt(sx, sz + 34);
    const peakY = canyonGroundHeightAt(sx, sz);

    // Sculpted sandstone spire rock monolith crowning the mesa
    const spireRock = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 14.5, 22, 7), sandstoneMat);
    spireRock.position.set(sx, peakY + 8, sz - 6);
    group.add(spireRock);
    addBoxCollider(sx, peakY + 8, sz - 6, 18, 22, 18);

    // Solid deep sandstone temple foundation descending cleanly into mesa slope (zero floating edges)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(36, 9.0, 22), sandstoneDarkMat);
    deck.position.set(sx, plateauY - 3.7, sz + 32);
    group.add(deck);
    addBoxCollider(sx, plateauY - 3.7, sz + 32, 36, 9.0, 22);
    const deckRim = new THREE.Mesh(new THREE.BoxGeometry(37.2, 0.85, 23.2), sandstoneMat);
    deckRim.position.set(sx, plateauY + 0.45, sz + 32);
    group.add(deckRim);
    addBoxCollider(sx, plateauY + 0.45, sz + 32, 37.2, 0.85, 23.2);

    // Ancient colonnade pillars & broken archways
    for (const pxOff of [-14, -8, -2, 4, 10, 14]) {
      const pH = pxOff % 8 === 0 ? 7.4 : 6.2;
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.7, pH, 1.7), sandstoneMat);
      pil.position.set(sx + pxOff, plateauY + 0.8 + pH / 2, sz + 24);
      group.add(pil);
      addBoxCollider(sx + pxOff, plateauY + 0.8 + pH / 2, sz + 24, 1.7, pH, 1.7);
    }
    const lintelL = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, 2.2), sandstoneMat);
    lintelL.position.set(sx - 8, plateauY + 7.6, sz + 24);
    group.add(lintelL);
    addBoxCollider(sx - 8, plateauY + 7.6, sz + 24, 16, 1.2, 2.2);

    const lintelR = new THREE.Mesh(new THREE.BoxGeometry(11, 1.1, 2.2), sandstoneMat);
    lintelR.position.set(sx + 9.5, plateauY + 7.1, sz + 24);
    group.add(lintelR);
    addBoxCollider(sx + 9.5, plateauY + 7.1, sz + 24, 11, 1.1, 2.2);

    // Side wing broken walls
    addWall(sx - 16.5, plateauY + 0.8, sz + 34, 1.6, 4.8, 12, sandstoneMat);
    addWall(sx + 16.5, plateauY + 0.8, sz + 34, 1.6, 3.8, 10, sandstoneMat);

    // Winding wooden staircase ascending west/SW flank from desert floor to temple plateau
    const stairStartX = -46;
    const stairStartZ = -142;
    const stairBaseY = canyonGroundHeightAt(stairStartX, stairStartZ);
    const stairTopX = sx - 17;
    const stairTopZ = sz + 34;
    const rise = plateauY + 0.6 - stairBaseY;
    const run = Math.hypot(stairTopX - stairStartX, stairTopZ - stairStartZ);
    const stairMesh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.5, Math.hypot(run, rise)), darkWoodMat);
    stairMesh.position.set((stairStartX + stairTopX) / 2, (stairBaseY + plateauY) / 2, (stairStartZ + stairTopZ) / 2);
    stairMesh.rotation.y = Math.atan2(stairTopX - stairStartX, stairTopZ - stairStartZ);
    stairMesh.rotation.x = -Math.atan2(rise, run);
    group.add(stairMesh);
    addBoxCollider((stairStartX + stairTopX) / 2, (stairBaseY + plateauY) / 2, (stairStartZ + stairTopZ) / 2, 16, Math.max(0.8, rise), 14, {
      isRamp: true,
      rampDir: 'nz',
      rampLowY: stairBaseY,
      rampHighY: plateauY + 0.8,
    });

    chestSpawns.push({ x: sx, y: plateauY + 0.9, z: sz + 30, rotY: 0 });
    chestSpawns.push({ x: sx - 11, y: plateauY + 0.9, z: sz + 36, rotY: Math.PI / 2 });
    launchPadSpawns.push({ x: sx + 8, y: plateauY + 0.92, z: sz + 36 });
  }

  // =========================================================
  // 4. REDROCK MESA (Northwest: -235, -215) — Buttes + Adobe Village
  // =========================================================
  {
    // Stepped flat-topped red-orange sandstone cap blocks on top of butte peaks
    for (const [bx, bz, r, h] of [
      [-288, -262, 24, 14],
      [-188, -272, 19, 12],
      [-298, -170, 14, 9],
    ]) {
      const by = canyonGroundHeightAt(bx, bz);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, h, 7), redMesaMat);
      cap.position.set(bx, by + h * 0.25, bz);
      group.add(cap);
      addBoxCollider(bx, by + h * 0.25, bz, r * 1.5, h, r * 1.5);
    }

    // Adobe pueblo village houses south-east of the mesas
    addAdobeHouse(-226, -182, 9.5, 4.4, 8.2, 's', adobeMat, true);
    addAdobeHouse(-205, -186, 10.5, 5.2, 8.8, 's', adobeWarmMat, true);
    addAdobeHouse(-214, -158, 9.0, 4.2, 7.6, 'n', adobeLightMat, false);
    addAdobeHouse(-248, -162, 8.8, 4.0, 7.8, 'e', adobeMat, true);
    addTent(-235, -144, 0.3);
    addCrate(-200, canyonGroundHeightAt(-200, -170), -170, 1.3);
    lootSpawns.push({ x: -214, y: canyonGroundHeightAt(-214, -172) + 0.16, z: -172 });
  }

  // =========================================================
  // 5. MIRAGE OASIS (West-Center: -185, 25) + SW Desert Town
  // =========================================================
  {
    const ox = -185;
    const oz = 25;
    // Swaying palm tree ring around the turquoise oasis pond
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2;
      const rx = ox + Math.cos(a) * (48 + (i % 3) * 8);
      const rz = oz + Math.sin(a) * (40 + (i % 2) * 8);
      addPalmTree(rx, rz, 0.9 + (i % 3) * 0.15);
    }

    // Desert canvas tents along north and south edges
    addTent(ox - 18, oz - 48, 0.4);
    addTent(ox + 18, oz - 44, -0.5);
    addTent(ox - 10, oz + 54, 0.15);
    addTent(ox + 28, oz + 48, -0.35);

    const camp = createCampfireModel();
    camp.position.set(ox + 8, canyonGroundHeightAt(ox + 8, oz + 52), oz + 52);
    group.add(camp);

    // Adobe village buildings north-east and west/south-west of Oasis
    addAdobeHouse(-128, -16, 10.2, 5.2, 8.8, 's', adobeMat, true);
    addAdobeHouse(-112, -28, 8.8, 4.4, 8.0, 'w', adobeWarmMat, false);
    addAdobeHouse(-246, 56, 10.0, 5.2, 8.8, 'e', adobeLightMat, true);
    addAdobeHouse(-232, 74, 8.4, 4.2, 7.6, 'n', adobeMat, false);

    // SW desert town row (south of oasis, below rocky bluff)
    addAdobeHouse(-170, 152, 10.5, 4.4, 8.6, 'e', adobeMat, true);
    addAdobeHouse(-142, 174, 11.2, 4.8, 8.8, 'n', adobeLightMat, true);
    addAdobeHouse(-120, 166, 9.6, 4.2, 8.4, 'w', adobeWarmMat, false);
    const car = createCarModel(0xd97706);
    car.position.set(-158, canyonGroundHeightAt(-158, 168), 168);
    car.rotation.y = 0.6;
    group.add(car);
    addBoxCollider(-158, canyonGroundHeightAt(-158, 168) + 0.9, 168, 2.4, 1.8, 4.4);

    // SW rocky canyon mesa cap
    const swBy = canyonGroundHeightAt(-235, 220);
    const swCap = new THREE.Mesh(new THREE.CylinderGeometry(20, 26, 12, 7), redMesaMat);
    swCap.position.set(-235, swBy + 3, 220);
    group.add(swCap);
    addBoxCollider(-235, swBy + 3, 220, 38, 12, 38);

    chestSpawns.push({ x: ox - 18, y: canyonGroundHeightAt(ox - 18, oz - 44) + 0.08, z: oz - 44, rotY: 0 });
    forageSpawns.push({ x: ox + 36, y: canyonGroundHeightAt(ox + 36, oz + 28), z: oz + 28, kind: 'apple' });
  }

  // =========================================================
  // 6. CINDER YARD (Center: 25, 5) — 4 Warehouses + Containers + Fence
  // =========================================================
  {
    const cx = 25;
    const cz = 5;
    const cy = canyonGroundHeightAt(cx, cz);

    const yard = new THREE.Mesh(new THREE.BoxGeometry(74, 0.2, 62), concreteMat);
    yard.position.set(cx, cy + 0.1, cz);
    group.add(yard);

    // 4 Warehouses matching reference cluster (brightened roof shades for crisp readability)
    addWarehouse(cx - 18, cz - 14, 12.0, 18.0, 6.6, redWareMat, 0xb84a39);
    addWarehouse(cx + 0, cz - 14, 12.0, 18.0, 6.6, blueWareMat, 0x3b6ca8);
    addWarehouse(cx + 18, cz - 14, 12.0, 18.0, 6.6, slateWareMat, 0x5c6d82);
    addWarehouse(cx + 10, cz + 15, 22.0, 12.0, 6.4, greyWareMat, 0x7b8794);

    // Shipping containers in blue & orange
    const orangeContainerMat = canyonMat(0xc2410c);
    const cBlue = createShippingContainerModel(blueWareMat);
    cBlue.position.set(cx - 18, cy + 0.18, cz + 14);
    cBlue.rotation.y = Math.PI / 2;
    group.add(cBlue);
    addBoxCollider(cx - 18, cy + 1.6, cz + 14, 3.0, 2.8, 7.2);

    const cOrange = createShippingContainerModel(orangeContainerMat);
    cOrange.position.set(cx - 12, cy + 0.18, cz + 14);
    cOrange.rotation.y = Math.PI / 2;
    group.add(cOrange);
    addBoxCollider(cx - 12, cy + 1.6, cz + 14, 3.0, 2.8, 7.2);

    const cTop = createShippingContainerModel(blueWareMat);
    cTop.position.set(cx - 15, cy + 3.0, cz + 14);
    cTop.rotation.y = Math.PI / 2;
    group.add(cTop);
    addBoxCollider(cx - 15, cy + 4.4, cz + 14, 3.0, 2.8, 7.2);

    // Perimeter industrial fence segments (with open gate gaps aligned to roads)
    const addFenceSeg = (fx: number, fz: number, fw: number, fd: number) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(fw, 2.2, fd), metalMat);
      f.position.set(fx, cy + 1.1, fz);
      group.add(f);
      addBoxCollider(fx, cy + 1.1, fz, fw, 2.2, fd);
    };
    addFenceSeg(cx - 24, cz - 30, 22, 0.35);
    addFenceSeg(cx + 22, cz - 30, 24, 0.35);
    addFenceSeg(cx - 24, cz + 30, 22, 0.35);
    addFenceSeg(cx + 24, cz + 30, 22, 0.35);
    addFenceSeg(cx - 36, cz - 14, 0.35, 22);
    addFenceSeg(cx - 36, cz + 18, 0.35, 20);
    addFenceSeg(cx + 36, cz - 14, 0.35, 22);
    addFenceSeg(cx + 36, cz + 18, 0.35, 20);

    addCrate(cx - 26, cy + 0.2, cz + 2, 1.5);
    addCrate(cx - 26, cy + 0.2, cz + 4, 1.4);
    addBarrel(cx - 2, cy + 0.2, cz + 12);
    addBarrel(cx + 28, cy + 0.2, cz + 4);
    launchPadSpawns.push({ x: cx - 22, y: cy + 0.26, z: cz + 2 });
  }

  // =========================================================
  // 7. IRONWORKS (East-Center: 205, -45) — Dual Smokestacks + Tank + Foundry
  // =========================================================
  {
    const ix = 205;
    const iz = -45;
    const iy = canyonGroundHeightAt(ix, iz);

    // Main brick & steel foundry building
    addWarehouse(ix - 8, iz - 6, 20, 14, 8.2, brickMat, 0x475569);
    // Secondary corrugated steel shed
    addWarehouse(ix + 18, iz + 14, 12, 11, 5.8, greyWareMat, 0x3f4752);

    // Twin tall brick smokestacks emitting smoke puffs
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0x9ca3af, transparent: true, opacity: 0.48 });
    for (const [sxOff, h] of [
      [-12, 22],
      [-5, 20],
    ]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.75, h, 8), brickMat);
      stack.position.set(ix + sxOff, iy + h / 2, iz - 10);
      group.add(stack);
      addBoxCollider(ix + sxOff, iy + h / 2, iz - 10, 3.0, h, 3.0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.2, 0.9, 8), metalMat);
      cap.position.set(ix + sxOff, iy + h + 0.45, iz - 10);
      group.add(cap);
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + p * 0.7, 0), smokeMat);
        puff.position.set(ix + sxOff + p * 1.4, iy + h + 2.4 + p * 2.2, iz - 10 - p * 0.8);
        group.add(puff);
      }
    }

    // Large riveted vertical steel storage tank
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 12, 12), metalMat);
    tank.position.set(ix + 10, iy + 6, iz - 6);
    group.add(tank);
    addBoxCollider(ix + 10, iy + 6, iz - 6, 9.2, 12, 9.2);

    // Coal & slag mounds
    for (const [mx, mz, mr] of [
      [ix + 6, iz + 16, 4.8],
      [ix - 18, iz + 14, 4.0],
    ]) {
      const mound = new THREE.Mesh(new THREE.ConeGeometry(mr, 3.2, 7), coalMat);
      mound.position.set(mx, iy + 1.4, mz);
      group.add(mound);
      addBoxCollider(mx, iy + 1.2, mz, mr * 1.4, 2.4, mr * 1.4);
    }

    addBarrel(ix + 16, iy, iz + 4);
    addCrate(ix - 2, iy, iz + 8, 1.5);
    chestSpawns.push({ x: ix + 10, y: iy + 12.05, z: iz - 6, rotY: 0 });
    chestSpawns.push({ x: ix - 14, y: iy + 0.1, z: iz + 6, rotY: 0 });
  }

  // =========================================================
  // 8. PINE RIDGE (Northeast: 270, -185) — Green Plateau + 2 Watchtowers
  // =========================================================
  {
    const px = 270;
    const pz = -185;

    const addWatchtower = (tx: number, tz: number) => {
      const ty = canyonGroundHeightAt(tx, tz);
      const deckY = ty + 8.5;
      for (const sx of [-2.2, 2.2]) {
        for (const sz of [-2.2, 2.2]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 8.8, 0.45), darkWoodMat);
          leg.position.set(tx + sx, ty + 4.4, tz + sz);
          group.add(leg);
          addBoxCollider(tx + sx, ty + 4.4, tz + sz, 0.5, 8.8, 0.5);
        }
      }
      // Deck slab collider
      const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 5.6), woodMat);
      deck.position.set(tx, deckY, tz);
      group.add(deck);
      addBoxCollider(tx, deckY, tz, 5.6, 0.35, 5.6);

      // Railings
      for (const side of [-1, 1]) {
        addWall(tx, deckY + 0.18, tz + side * 2.6, 5.4, 1.0, 0.25, woodMat);
        addWall(tx + side * 2.6, deckY + 0.18, tz, 0.25, 1.0, 5.4, woodMat);
      }
      // Pitched watchtower roof
      const rGeo = new THREE.ConeGeometry(4.4, 2.6, 4);
      rGeo.rotateY(Math.PI / 4);
      const roof = new THREE.Mesh(rGeo, darkWoodMat);
      roof.position.set(tx, deckY + 4.3, tz);
      group.add(roof);
      addPyramidRoofColliders(tx, deckY + 3.0, tz, 6.2, 2.6, 6.2, 3);

      // Walkable ramp up from south
      const rLen = 10.5;
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, Math.hypot(rLen, 8.5)), woodMat);
      ramp.position.set(tx, ty + 4.25, tz + 7.5);
      ramp.rotation.x = Math.atan2(8.5, rLen);
      group.add(ramp);
      addBoxCollider(tx, ty + 4.25, tz + 7.5, 2.2, 8.5, rLen, {
        isRamp: true,
        rampDir: 'nz',
        rampLowY: ty,
        rampHighY: deckY + 0.18,
      });

      chestSpawns.push({ x: tx, y: deckY + 0.22, z: tz, rotY: 0 });
    };

    addWatchtower(px - 18, pz - 12);
    addWatchtower(px + 22, pz + 16);

    // Dense pine trees across the green plateau
    const pineOffsets: [number, number][] = [
      [-42, -32], [-28, -42], [-6, -38], [14, -44], [34, -36], [48, -22],
      [-48, -8], [-34, 14], [-18, 28], [4, 26], [36, -6], [48, 8],
      [-36, -24], [8, -20], [28, -24], [-4, 12], [18, 36], [40, 28],
    ];
    for (const [ox, oz] of pineOffsets) {
      addPineTree(px + ox, pz + oz, 0.9 + ((Math.abs(ox + oz) % 4) * 0.12));
    }
    forageSpawns.push({ x: px + 4, y: canyonGroundHeightAt(px + 4, pz - 8), z: pz - 8, kind: 'mushroom' });
  }

  // =========================================================
  // 9. SALT FLATS (Southeast: 205, 185) — Shack + Crane + Tents
  // =========================================================
  {
    const sx = 205;
    const sz = 185;
    const sy = canyonGroundHeightAt(sx, sz);

    // Weathered wooden shack / barn on east side
    addWarehouse(sx + 38, sz - 24, 11.5, 13.5, 5.4, woodMat, 0x5c3c22);

    // Yellow excavation crane / rig on SE edge
    const cx = sx + 26;
    const cz = sz + 36;
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.2, 6.2), darkWoodMat);
    base.position.set(cx, sy + 0.6, cz);
    group.add(base);
    addBoxCollider(cx, sy + 0.6, cz, 4.4, 1.2, 6.2);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 3.6), yellowCraneMat);
    cab.position.set(cx, sy + 2.5, cz);
    group.add(cab);
    addBoxCollider(cx, sy + 2.5, cz, 3.2, 2.6, 3.6);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 13.5), yellowCraneMat);
    boom.position.set(cx - 2.2, sy + 6.4, cz - 4.0);
    boom.rotation.x = -0.68;
    boom.rotation.y = 0.45;
    group.add(boom);

    addTent(sx + 8, sz + 42, -0.4);
    addTent(sx + 46, sz + 30, 0.5);
    addCrate(sx + 28, sy, sz - 12, 1.4);
    addBarrel(sx + 32, sy, sz + 18);
    chestSpawns.push({ x: sx + 14, y: sy + 0.08, z: sz + 34, rotY: 0 });
    launchPadSpawns.push({ x: sx - 24, y: sy + 0.14, z: sz - 6 });
  }

  // =========================================================
  // 10. RICH POI DRESSING & DESERT WILDERNESS DECORATIONS
  // =========================================================
  const scrubMat = canyonMat(0x6b7c3e);
  const sageMat = canyonMat(0x7c8a56);
  const dryGrassMat = canyonMat(0xb8964c);
  const reedMat = canyonMat(0x4b7f36);
  const tarpRedMat = canyonMat(0xb93829, undefined, true);
  const tarpBlueMat = canyonMat(0x285c94, undefined, true);
  const tarpGoldMat = canyonMat(0xd49635, undefined, true);
  const tireMat = canyonMat(0x2c2f33);
  const sandbagMat = canyonMat(0xb99d73);
  const clayPotMat = canyonMat(0xa85532);
  const amberGlowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const bannerRedMat = canyonMat(0x9b2c2c, undefined, true);
  const hazardMat = canyonMat(0xd99b26);

  const addScrubBush = (x: number, z: number, scale = 1.0) => {
    const y = canyonGroundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.35) return;
    const bg = new THREE.Group();
    bg.position.set(x, y, z);
    const mat = (Math.abs(Math.floor(x + z)) % 2 === 0) ? scrubMat : sageMat;
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry((0.55 + (i % 2) * 0.25) * scale, 0), mat);
      puff.position.set((i - 1) * 0.42 * scale, 0.35 * scale, ((i % 2) - 0.5) * 0.35 * scale);
      puff.scale.set(1.15, 0.72, 1.0);
      bg.add(puff);
    }
    group.add(bg);
  };

  const addGrassTuft = (x: number, z: number, scale = 1.0, oasis = false) => {
    const y = canyonGroundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.15) return;
    const gg = new THREE.Group();
    gg.position.set(x, y, z);
    const mat = oasis ? reedMat : dryGrassMat;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + (x * 0.07);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, (oasis ? 1.55 : 0.85) * scale, 0.65 * scale), mat);
      blade.position.y = (oasis ? 0.65 : 0.36) * scale;
      blade.rotation.y = a;
      blade.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.16;
      gg.add(blade);
    }
    group.add(gg);
  };

  const addMarketCanopy = (x: number, z: number, rotY: number, mat: THREE.Material, w = 5.4, d = 3.8) => {
    const y = canyonGroundHeightAt(x, z);
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    cg.rotation.y = rotY;
    for (const sx of [-w / 2 + 0.2, w / 2 - 0.2]) {
      for (const sz of [-d / 2 + 0.2, d / 2 - 0.2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.9, 0.18), darkWoodMat);
        post.position.set(sx, 1.45, sz);
        cg.add(post);
      }
    }
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.14, d + 0.3), mat);
    cloth.position.y = 2.95;
    cloth.rotation.x = 0.12;
    cg.add(cloth);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.95, 1.0), woodMat);
    counter.position.set(0, 0.48, -d * 0.18);
    cg.add(counter);
    group.add(cg);
    addBoxCollider(x, y + 0.5, z, w * 0.68, 1.0, 1.1);
  };

  const addSandbagWall = (x: number, y: number, z: number, rotY: number, length = 3.8) => {
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    sg.rotation.y = rotY;
    const rows = 2;
    const cols = Math.max(2, Math.round(length / 0.9));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bag = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.46, 0.62), sandbagMat);
        bag.position.set((c - (cols - 1) * 0.5) * 0.9 + (r % 2) * 0.18, 0.23 + r * 0.44, 0);
        sg.add(bag);
      }
    }
    group.add(sg);
    addBoxCollider(
      x,
      y + 0.46,
      z,
      Math.abs(Math.cos(rotY)) > 0.7 ? length : 0.75,
      0.92,
      Math.abs(Math.sin(rotY)) > 0.7 ? length : 0.75
    );
  };

  const addTireStack = (x: number, y: number, z: number) => {
    const tg = new THREE.Group();
    tg.position.set(x, y, z);
    for (let i = 0; i < 3; i++) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.34, 8), tireMat);
      tire.position.set((i === 2 ? 0.12 : 0), 0.17 + i * 0.32, (i === 1 ? -0.08 : 0));
      tg.add(tire);
    }
    group.add(tg);
    addBoxCollider(x, y + 0.5, z, 1.15, 1.0, 1.15);
  };

  const addLanternPost = (x: number, z: number, height = 3.8) => {
    const y = canyonGroundHeightAt(x, z);
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.22, height, 0.22), darkWoodMat);
    pole.position.y = height * 0.5;
    lg.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.85), darkWoodMat);
    arm.position.set(0, height - 0.12, 0.35);
    lg.add(arm);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.32), amberGlowMat);
    lamp.position.set(0, height - 0.42, 0.65);
    lg.add(lamp);
    group.add(lg);
  };

  const addDesertBanner = (x: number, y: number, z: number, rotY = 0, mat: THREE.Material = bannerRedMat) => {
    const bg = new THREE.Group();
    bg.position.set(x, y, z);
    bg.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.2, 6), darkWoodMat);
    pole.position.y = 2.6;
    bg.add(pole);
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.14), darkWoodMat);
    crossbar.position.set(0, 4.75, 0);
    bg.add(crossbar);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.8, 0.08), mat);
    cloth.position.set(0, 3.28, 0.08);
    bg.add(cloth);
    group.add(bg);
  };

  const addUtilityPole = (x: number, z: number, rotY = 0) => {
    const y = canyonGroundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.5) return;
    const pg = new THREE.Group();
    pg.position.set(x, y, z);
    pg.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 7.6, 6), darkWoodMat);
    pole.position.y = 3.8;
    pg.add(pole);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.18), darkWoodMat);
    cross.position.set(0, 6.75, 0);
    pg.add(cross);
    group.add(pg);
  };

  const addRockOutcrop = (x: number, z: number, scale = 1.0, red = true) => {
    const y = canyonGroundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.4) return;
    const mat = red ? redMesaMat : ochreRockMat;
    const rg = new THREE.Group();
    rg.position.set(x, y, z);
    const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2 * scale, 0), mat);
    r1.position.set(0, 0.5 * scale, 0);
    r1.scale.set(1.5, 0.72, 1.1);
    r1.rotation.y = x * 0.2;
    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 * scale, 0), mat);
    r2.position.set(1.1 * scale, 0.35 * scale, 0.6 * scale);
    r2.scale.set(1.2, 0.65, 1.0);
    rg.add(r1, r2);
    group.add(rg);
    if (scale >= 1.35) {
      addBoxCollider(x, y + 0.65 * scale, z, 2.2 * scale, 1.2 * scale, 1.7 * scale);
    }
  };

  const addWoodenFenceRun = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    const segs = Math.max(2, Math.floor(dist / 3.8));
    const yaw = Math.atan2(dx, dz);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const fx = x1 + dx * t;
      const fz = z1 + dz * t;
      const fy = canyonGroundHeightAt(fx, fz);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.45, 0.24), darkWoodMat);
      post.position.set(fx, fy + 0.72, fz);
      group.add(post);
      if (i < segs) {
        const nx = x1 + dx * ((i + 1) / segs);
        const nz = z1 + dz * ((i + 1) / segs);
        const ny = canyonGroundHeightAt(nx, nz);
        const segLen = Math.hypot(nx - fx, nz - fz);
        for (const hOff of [0.55, 1.05]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, segLen), woodMat);
          rail.position.set((fx + nx) * 0.5, (fy + ny) * 0.5 + hOff, (fz + nz) * 0.5);
          rail.rotation.y = yaw;
          group.add(rail);
        }
      }
    }
  };

  const addRustedTruck = (x: number, z: number, rotY: number, colorHex: number) => {
    const y = canyonGroundHeightAt(x, z);
    const car = createCarModel(colorHex);
    car.position.set(x, y, z);
    car.rotation.y = rotY;
    group.add(car);
    addBoxCollider(
      x,
      y + 0.9,
      z,
      Math.abs(Math.cos(rotY)) > 0.7 ? 2.4 : 4.4,
      1.8,
      Math.abs(Math.cos(rotY)) > 0.7 ? 4.4 : 2.4
    );
  };

  // --- CINDER YARD EXTRA TACTICAL PROPS ---
  {
    const cx = 25;
    const cz = 5;
    const cy = canyonGroundHeightAt(cx, cz);
    // Rooftop HVAC vents on the 4 warehouses
    for (const [hx, hz, hh] of [
      [cx - 18, cz - 14, 9.1],
      [cx, cz - 14, 9.1],
      [cx + 18, cz - 14, 9.1],
      [cx + 10, cz + 15, 8.9],
    ]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 2.2), metalMat);
      vent.position.set(hx, cy + hh, hz);
      group.add(vent);
    }
    // Front & side tactical cover: sandbags, tire stacks, crates, barrels, pallets, streetlights & trucks
    addSandbagWall(cx - 26, cy + 0.16, cz + 22, 0.25, 4.2);
    addSandbagWall(cx + 26, cy + 0.16, cz + 22, -0.35, 4.2);
    addSandbagWall(cx - 8, cy + 0.16, cz + 2, 0, 3.8);
    addSandbagWall(cx + 10, cy + 0.16, cz + 2, 0, 3.8);
    addTireStack(cx - 28, cy + 0.18, cz + 10);
    addTireStack(cx + 28, cy + 0.18, cz - 4);
    addTireStack(cx + 24, cy + 0.18, cz + 24);
    addCrate(cx + 26, cy + 0.18, cz + 12, 1.5);
    addCrate(cx + 27.6, cy + 0.18, cz + 12, 1.3);
    addCrate(cx + 26.8, cy + 1.65, cz + 12, 1.15);
    addCrate(cx - 28, cy + 0.18, cz - 24, 1.45);
    addBarrel(cx - 22, cy + 0.18, cz + 24);
    addBarrel(cx - 20.8, cy + 0.18, cz + 24);
    addBarrel(cx + 28, cy + 0.18, cz - 18);
    addBarrel(cx + 29.1, cy + 0.18, cz - 18);
    addRustedTruck(cx - 26, cz - 10, 0.2, 0xd97706);
    addRustedTruck(cx + 30, cz + 24, -0.9, 0x3b82f6);

    const lightCoords: [number, number][] = [
      [cx - 33, cz - 26], [cx + 33, cz - 26], [cx - 33, cz + 26], [cx + 33, cz + 26],
    ];
    for (const [lx, lz] of lightCoords) {
      const lamp = createStreetlightModel();
      lamp.position.set(lx, cy + 0.15, lz);
      group.add(lamp);
    }
    // Yellow safety bollards flanking the main yard gates
    for (const [bx, bz] of [
      [cx - 8, cz - 30], [cx + 6, cz - 30], [cx - 8, cz + 30], [cx + 8, cz + 30],
    ]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.05, 6), hazardMat);
      b.position.set(bx, cy + 0.65, bz);
      group.add(b);
    }
    // Extra storage shelves along the yard wall
    const shelf = createShelfRackModel();
    shelf.position.set(cx - 31, cy + 0.18, cz + 6);
    group.add(shelf);
    // Hay bales & canopies just outside Cinder Yard south/west approach so spawning feels rich immediately
    const hb1 = createHayBaleModel(textures);
    hb1.position.set(cx - 10, cy, cz + 42);
    hb1.rotation.y = 0.4;
    group.add(hb1);
    const hb2 = createHayBaleModel(textures);
    hb2.position.set(cx + 12, cy, cz + 44);
    hb2.rotation.y = -0.3;
    group.add(hb2);
    addMarketCanopy(cx - 16, cz + 46, 0.15, tarpRedMat, 5.2, 3.6);
    addMarketCanopy(cx + 18, cz + 42, -0.25, tarpBlueMat, 5.0, 3.4);
    addCrate(cx - 8, cy, cz + 36, 1.35);
    addBarrel(cx - 6.4, cy, cz + 36);
    addTireStack(cx + 12, cy, cz + 35);
    addScrubBush(cx - 14, cz + 38, 1.0);
    addScrubBush(cx + 15, cz + 37, 0.9);
    addGrassTuft(cx - 12, cz + 36, 1.0, false);
    addGrassTuft(cx + 11, cz + 38, 0.95, false);
    addWoodenFenceRun(cx - 46, cz + 32, cx - 36, cz + 38);
    addWoodenFenceRun(cx + 36, cz + 32, cx + 52, cz + 36);
  }

  // --- SUNBURST SPIRE EXTRA TEMPLE RUINS & BANNERS ---
  {
    const sx = 0;
    const sz = -205;
    const plateauY = canyonGroundHeightAt(sx, sz + 34);
    // Tall desert banners flanking the temple entrance
    addDesertBanner(sx - 13, plateauY + 0.85, sz + 42, 0, bannerRedMat);
    addDesertBanner(sx + 13, plateauY + 0.85, sz + 42, 0, tarpGoldMat);
    addDesertBanner(sx - 5, plateauY + 0.85, sz + 26, 0, bannerRedMat);
    addDesertBanner(sx + 5, plateauY + 0.85, sz + 26, 0, bannerRedMat);
    // Sandstone fire braziers
    for (const bxOff of [-10, 10]) {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.4, 1.3), sandstoneDarkMat);
      ped.position.set(sx + bxOff, plateauY + 1.55, sz + 39);
      group.add(ped);
      const fire = createCampfireModel();
      fire.position.set(sx + bxOff, plateauY + 2.25, sz + 39);
      group.add(fire);
    }
    // Fallen broken column rubble on the hillside & altar slab
    for (const [rx, rz, rot] of [
      [-26, -150, 0.5], [22, -158, -0.8], [-12, -142, 1.1], [28, -148, 0.2],
    ]) {
      const ry = canyonGroundHeightAt(rx, rz);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 4.4, 7), sandstoneMat);
      col.position.set(rx, ry + 0.55, rz);
      col.rotation.z = Math.PI / 2;
      col.rotation.y = rot;
      group.add(col);
    }
    // Temple obelisks flanking the foot of the spire
    for (const [ox, oz] of [[-26, -135], [26, -135]]) {
      const oy = canyonGroundHeightAt(ox, oz);
      const ob = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.2, 1.6), sandstoneMat);
      ob.position.set(ox, oy + 2.5, oz);
      group.add(ob);
      addBoxCollider(ox, oy + 2.5, oz, 1.6, 5.2, 1.6);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.5, 4), sandstoneDarkMat);
      tip.rotation.y = Math.PI / 4;
      tip.position.set(ox, oy + 5.8, oz);
      group.add(tip);
    }
  }

  // --- MIRAGE OASIS DOCK, ROWBOATS, MARKET STALLS, REEDS & PICNIC TABLES ---
  {
    const ox = -185;
    const oz = 25;
    // Wooden fishing pier anchored solidly from dry east shore into turquoise oasis pond
    const pierX = ox + 40;
    const pierZ = oz + 2;
    const pierY = WATER_LEVEL + 0.65;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 3.8), woodMat);
    pier.position.set(pierX, pierY, pierZ);
    group.add(pier);
    addBoxCollider(pierX, pierY, pierZ, 16, 0.3, 3.8);
    for (const pxOff of [-6.5, -2, 2.5, 6.5]) {
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.2, 6), darkWoodMat);
        post.position.set(pierX + pxOff, WATER_LEVEL - 0.1, pierZ + side * 1.65);
        group.add(post);
      }
    }
    const boat1 = createRowboatModel(woodMat);
    boat1.position.set(ox + 26, WATER_LEVEL + 0.08, oz + 8);
    boat1.rotation.y = 0.7;
    group.add(boat1);
    const boat2 = createRowboatModel(darkWoodMat);
    boat2.position.set(ox - 16, WATER_LEVEL + 0.08, oz - 10);
    boat2.rotation.y = -0.5;
    group.add(boat2);

    // Colorful desert market canopies & picnic tables around the camp
    addMarketCanopy(ox + 47, oz - 39, -0.4, tarpRedMat, 5.2, 3.6);
    addMarketCanopy(ox - 24, oz + 44, 0.5, tarpGoldMat, 5.0, 3.4);
    const pt1 = createPicnicTableModel(woodMat);
    pt1.position.set(ox + 16, canyonGroundHeightAt(ox + 16, oz + 46), oz + 46);
    pt1.rotation.y = 0.3;
    group.add(pt1);
    const pt2 = createPicnicTableModel(woodMat);
    pt2.position.set(ox - 6, canyonGroundHeightAt(ox - 6, oz - 42), oz - 42);
    group.add(pt2);
    addLanternPost(ox + 42, oz + 2);
    addLanternPost(ox - 10, oz + 48);
    // Lush oasis grass & cattail reeds ringing the shoreline
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      addGrassTuft(ox + Math.cos(a) * 44, oz + Math.sin(a) * 38, 1.0 + (i % 3) * 0.25, true);
    }
    // Clay water pots outside adobe houses
    for (const [px, pz] of [[-126, -10], [-131, -11], [-240, 56], [-164, 152]]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.85, 6), clayPotMat);
      pot.position.set(px, canyonGroundHeightAt(px, pz) + 0.42, pz);
      group.add(pot);
    }
  }

  // --- REDROCK MESA, IRONWORKS, PINE RIDGE & SALT FLATS DRESSING ---
  {
    // Redrock Mesa camp market & timber fences
    addMarketCanopy(-222, -142, 0.2, tarpBlueMat, 4.8, 3.2);
    addWoodenFenceRun(-255, -150, -238, -140);
    addWoodenFenceRun(-208, -148, -192, -142);
    addLanternPost(-216, -168);
    addLanternPost(-236, -172);
    const rCamp = createCampfireModel();
    rCamp.position.set(-224, canyonGroundHeightAt(-224, -150), -150);
    group.add(rCamp);
    const rhb = createHayBaleModel(textures);
    rhb.position.set(-200, canyonGroundHeightAt(-200, -162), -162);
    group.add(rhb);

    // Ironworks pipe gantry, rusted pickup, bollards & tire stacks
    const ix = 205;
    const iz = -45;
    const iy = canyonGroundHeightAt(ix, iz);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 15, 7), metalMat);
    pipe.position.set(ix + 1, iy + 6.5, iz - 6);
    pipe.rotation.z = Math.PI / 2;
    group.add(pipe);
    addRustedTruck(ix + 22, iz - 6, 0.45, 0x991b1b);
    addTireStack(ix - 12, iy, iz + 16);
    addSandbagWall(ix + 4, iy, iz + 22, 0.1, 4.4);
    const ilamp = createStreetlightModel();
    ilamp.position.set(ix + 24, iy, iz + 2);
    group.add(ilamp);
    const ilamp2 = createStreetlightModel();
    ilamp2.position.set(ix - 20, iy, iz + 4);
    group.add(ilamp2);

    // Pine Ridge ranger camp (campfire, tent, picnic table, woodpiles, ferns)
    const pCamp = createCampfireModel();
    pCamp.position.set(272, canyonGroundHeightAt(272, -182), -182);
    group.add(pCamp);
    addTent(264, -174, 0.6);
    const pTable = createPicnicTableModel(woodMat);
    pTable.position.set(280, canyonGroundHeightAt(280, -176), -176);
    group.add(pTable);
    addCrate(270, canyonGroundHeightAt(270, -176), -176, 1.35);
    addWoodenFenceRun(248, -196, 266, -206);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      addGrassTuft(270 + Math.cos(a) * (24 + (i % 3) * 10), -185 + Math.sin(a) * (20 + (i % 2) * 12), 1.15, true);
    }

    // Salt Flats wooden derrick frame, marker flags, expedition truck & canopy
    const sfX = 205;
    const sfZ = 185;
    const sfY = canyonGroundHeightAt(sfX, sfZ);
    addRustedTruck(sfX + 18, sfZ - 14, -0.5, 0xfacc15);
    addMarketCanopy(sfX + 26, sfZ + 12, -0.35, tarpGoldMat, 5.2, 3.6);
    const sfTable = createPicnicTableModel(woodMat);
    sfTable.position.set(sfX + 20, sfY, sfZ + 18);
    group.add(sfTable);
    // White salt crystal mounds
    for (const [mx, mz, mr] of [[sfX - 24, sfZ + 22, 3.2], [sfX - 10, sfZ - 26, 2.8], [sfX + 32, sfZ + 4, 2.4]]) {
      const mound = new THREE.Mesh(new THREE.ConeGeometry(mr, 2.1, 6), saltMat);
      mound.position.set(mx, sfY + 0.9, mz);
      group.add(mound);
    }
    // Red route marker stakes across the Salt Flats
    for (let i = -2; i <= 2; i++) {
      addDesertBanner(sfX + i * 24, sfY, sfZ - 32 + Math.abs(i) * 8, 0.2, bannerRedMat);
    }
  }

  // --- UTILITY POLES & SIGNPOSTS LINING MAJOR ROADS ---
  for (const [px, pz, ry] of [
    [-68, -68, 0.2], [-34, -34, 0.3], [4, -18, 0.35],
    [76, -12, 0.1], [122, -26, 0.2], [164, -38, 0.2],
    [60, 44, -0.5], [104, 88, -0.5], [142, 128, -0.5],
    [-168, -148, 0.1], [-150, -138, 0.1], [-72, -130, 0.1],
    [68, -118, 0.1], [118, -108, 0.1], [-115, 168, 0.3],
    [-18, 188, 0.2], [44, 174, 0.2], [96, 152, 0.3],
  ]) {
    addUtilityPole(px, pz, ry);
  }

  // --- VEHICLE SPAWN CLEARANCE TABLE (shared with prop/flora scatter so nothing clips into vehicles) ---
  const vDefs: Array<[number, number, number, 'pickup' | 'motorcycle']> = [
    // Right beside Cinder Yard south gate so both GLB models shine on frame 1!
    [18.5, 42.0, -0.35, 'pickup'],
    [31.5, 42.0, 0.35, 'motorcycle'],
    // Roadside Gas Station (flat west plain beside main road)
    [-107.0, -14.0, Math.PI / 2, 'pickup'],
    // Mirage Oasis south-east flat shore & SW Desert Town
    [-136.0, 62.0, 0.75, 'motorcycle'],
    [-156.0, 160.0, 0.6, 'pickup'],
    // Redrock Mesa
    [-202.0, -148.0, 1.15, 'pickup'],
    // Sunburst Spire stair base
    [-46.0, -134.0, 0.3, 'motorcycle'],
    // Ironworks
    [228.0, -32.0, -0.5, 'pickup'],
    // Pine Ridge overlook
    [252.0, -162.0, -1.2, 'motorcycle'],
    // Salt Flats speedway
    [188.0, 178.0, 0.85, 'motorcycle'],
  ];
  const isNearVehicle = (x: number, z: number, pad = 6.5): boolean => {
    for (const [vx, vz] of vDefs) {
      if (Math.hypot(x - vx, z - vz) < pad) return true;
    }
    return false;
  };
  const isClearDesertProp = (x: number, z: number): boolean => {
    const wy = canyonGroundHeightAt(x, z);
    if (wy < WATER_LEVEL + 0.55) return false;
    if (x > -20 && x < 70 && z > -34 && z < 46) return false; // Cinder Yard + south gate drive
    if (Math.hypot(x + 185, z - 25) < 46) return false; // Mirage Oasis pond
    if (Math.hypot((x - 205) * 0.9, (z - 185) * 1.08) < 68) return false; // Salt Flats center
    if (Math.abs(x) < 28 && z > -222 && z < -152) return false; // Sunburst Spire platform
    if (Math.hypot(x + 115, z + 18) < 15) return false; // Gas station concrete pad
    if (Math.hypot(x - 176, z - 198) < 11 || Math.hypot(x + 22, z - 54) < 10) return false; // Stunt ramps
    if (Math.abs(x - canyonRiverCenterXAt(z)) < 22) return false; // River gorge
    if (isOnRoad(x, z, 3.8)) return false; // Never spawn bushes/rocks/cacti in roads!
    if (isNearVehicle(x, z, 6.2)) return false; // Never clip into parked vehicles!
    return true;
  };

  // --- SCATTERED CACTI, BOULDERS, SCRUB, GRASS & ROCK OUTCROPS ---
  const cactiCoords: [number, number][] = [
    [-110, -190], [-145, -135], [-85, -110], [-45, -90], [65, -120], [115, -155],
    [155, -210], [88, -260], [-78, -270], [-305, -55], [-290, 45], [-285, 135],
    [-85, 255], [18, 286], [65, 255], [110, 290], [145, 70], [265, 45],
    [295, 125], [320, 15], [305, -60], [-160, 245], [-120, 285], [18, 125],
    [122, -98], [168, -118], [-152, -72], [-72, 22], [115, 225], [42, 225],
    [-18, 66], [48, 72], [86, 36], [108, -12], [68, -68], [18, -74],
    [-32, -88], [-118, -32], [-108, 52], [-102, 138], [-148, 108], [-222, 124],
    [-256, -24], [-182, -108], [-162, -198], [-64, -182], [72, -185], [146, -185],
    [168, 22], [228, 32], [262, -92], [282, 82], [164, 248], [88, 212],
    [8, 186], [-18, 148], [58, 132], [96, 62], [-14, 40], [2, 86],
  ];
  cactiCoords.forEach(([x, z], i) => {
    if (isClearDesertProp(x, z)) addCactus(x, z, 0.85 + (i % 4) * 0.18);
  });

  const boulderCoords: [number, number, number, boolean][] = [
    [-178, -240, 3.2, true], [-95, -255, 2.8, true], [92, -235, 3.0, false],
    [165, -165, 3.4, true], [135, -35, 2.2, false], [-128, -28, 2.4, true],
    [-255, -115, 2.8, true], [-275, 110, 3.0, true], [-185, 235, 2.8, true],
    [78, 110, 2.2, false], [115, 28, 2.0, false], [295, 205, 3.1, false],
    [-12, 74, 1.9, false], [48, 56, 2.1, true], [-108, 18, 1.8, false],
    [74, -44, 2.3, true], [146, 14, 2.5, false], [-146, -104, 2.4, true],
    [18, -96, 2.2, true], [108, -124, 2.0, false], [132, 68, 2.3, true],
    [-92, 198, 2.6, true], [48, 218, 2.4, false], [248, 72, 2.7, true],
  ];
  boulderCoords.forEach(([x, z, s, red]) => {
    if (isClearDesertProp(x, z)) addBoulder(x, z, s, red);
  });

  // Deterministic wilderness scatter pass filling barren dunes with scrub, dry grass & outcrops
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 230; i++) {
    const wx = (rand() * 2 - 1) * 320;
    const wz = (rand() * 2 - 1) * 320;
    if (!isClearDesertProp(wx, wz)) continue;

    const roll = rand();
    if (roll < 0.42) {
      addScrubBush(wx, wz, 0.8 + rand() * 0.75);
    } else if (roll < 0.76) {
      addGrassTuft(wx, wz, 0.85 + rand() * 0.55, false);
    } else {
      addRockOutcrop(wx, wz, 0.75 + rand() * 1.15, rand() < 0.55);
    }
  }

  // --- DRAMATIC CANYON ARCHES, HOODOOS, ROADSIDE GAS STATION & STUNT RAMPS ---
  {
    const addRockArch = (ax: number, az: number, rotY: number, scale = 1.0) => {
      const ay = canyonGroundHeightAt(ax, az);
      const ag = new THREE.Group();
      ag.position.set(ax, ay, az);
      ag.rotation.y = rotY;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(3.8 * scale, 12.5 * scale, 4.2 * scale), redMesaMat);
      pL.position.set(-7.5 * scale, 5.8 * scale, 0);
      const pR = new THREE.Mesh(new THREE.BoxGeometry(3.8 * scale, 12.5 * scale, 4.2 * scale), redMesaMat);
      pR.position.set(7.5 * scale, 5.8 * scale, 0);
      const span = new THREE.Mesh(new THREE.BoxGeometry(19.6 * scale, 3.2 * scale, 4.6 * scale), ochreRockMat);
      span.position.set(0, 12.2 * scale, 0);
      ag.add(pL, pR, span);
      group.add(ag);
      const dx = Math.cos(rotY) * 7.5 * scale;
      const dz = -Math.sin(rotY) * 7.5 * scale;
      addBoxCollider(ax - dx, ay + 5.8 * scale, az - dz, 4.2 * scale, 12 * scale, 4.2 * scale);
      addBoxCollider(ax + dx, ay + 5.8 * scale, az + dz, 4.2 * scale, 12 * scale, 4.2 * scale);
    };
    addRockArch(-142, -96, 0.4, 1.05);
    addRockArch(118, -78, -0.5, 1.1);
    addRockArch(108, 122, 0.65, 1.0);
    addRockArch(38, 226, 0.15, 0.95);

    const addHoodoo = (hx: number, hz: number, h: number, r: number) => {
      const hy = canyonGroundHeightAt(hx, hz);
      const hg = new THREE.Group();
      hg.position.set(hx, hy, hz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 1.18, h * 0.55, 6), redMesaMat);
      base.position.y = h * 0.25;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.46, r * 0.58, h * 0.28, 6), ochreRockMat);
      neck.position.y = h * 0.65;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.05, r * 0.85, h * 0.22, 7), redMesaMat);
      cap.position.y = h * 0.88;
      hg.add(base, neck, cap);
      group.add(hg);
      addBoxCollider(hx, hy + h * 0.42, hz, r * 1.8, h * 0.84, r * 1.8);
    };
    for (const [hx, hz, hh, hr] of [
      [-105, -210, 18, 4.2], [96, -182, 16, 3.8], [156, -124, 15, 3.6],
      [256, 28, 19, 4.4], [282, 108, 17, 4.0], [-284, -8, 18, 4.2],
      [-268, 148, 16, 3.8], [-146, 248, 17, 4.0], [36, 256, 15, 3.5],
      [138, 254, 16, 3.8], [108, -252, 20, 4.5], [6, 148, 13, 3.1],
      [82, 28, 14, 3.2], [-24, -108, 14, 3.0],
    ]) {
      addHoodoo(hx, hz, hh, hr);
    }

    // Roadside Desert Gas Station / Service Stop safely placed on flat west plain beside main road
    const gx = -115;
    const gz = -18;
    const gy = canyonGroundHeightAt(gx, gz);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(16, 0.24, 13), concreteMat);
    pad.position.set(gx, gy + 0.12, gz);
    group.add(pad);
    addBoxCollider(gx, gy + 0.12, gz, 16, 0.24, 13);
    const canopyTop = new THREE.Mesh(new THREE.BoxGeometry(14, 0.55, 8.5), canyonMat(0xdc2626));
    canopyTop.position.set(gx, gy + 4.8, gz);
    group.add(canopyTop);
    for (const sx of [-5.5, 5.5]) {
      for (const sz of [-2.8, 2.8]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.7, 0.42), metalMat);
        pil.position.set(gx + sx, gy + 2.4, gz + sz);
        group.add(pil);
        addBoxCollider(gx + sx, gy + 2.4, gz + sz, 0.5, 4.7, 0.5);
      }
    }
    for (const pxOff of [-2.2, 2.2]) {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.75, 0.65), canyonMat(0xf59e0b));
      pump.position.set(gx + pxOff, gy + 1.0, gz);
      group.add(pump);
      addBoxCollider(gx + pxOff, gy + 1.0, gz, 1.0, 1.75, 0.7);
    }
    const gLight = createStreetlightModel();
    gLight.position.set(gx + 7, gy + 0.18, gz + 5);
    group.add(gLight);
    addCrate(gx - 6.5, gy + 0.2, gz - 4.5, 1.3);
    addBarrel(gx + 6.5, gy + 0.2, gz - 4.5);

    // 2 Drivable Wooden Stunt Jump Ramps (Salt Flats & Cinder Yard west field)
    const addStuntRamp = (rx: number, rz: number, w: number, h: number, len: number, dir: 'px' | 'nx' | 'pz' | 'nz') => {
      const ry = canyonGroundHeightAt(rx, rz);
      const slopeLen = Math.hypot(len, h);
      const isX = dir === 'px' || dir === 'nx';
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(isX ? slopeLen : w, 0.4, isX ? w : slopeLen), woodMat);
      mesh.position.set(rx, ry + h * 0.5, rz);
      if (dir === 'px') mesh.rotation.z = Math.atan2(h, len);
      else if (dir === 'nx') mesh.rotation.z = -Math.atan2(h, len);
      else if (dir === 'pz') mesh.rotation.x = -Math.atan2(h, len);
      else mesh.rotation.x = Math.atan2(h, len);
      group.add(mesh);
      // Striped hazard edge board
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(isX ? 0.35 : w + 0.1, 0.5, isX ? w + 0.1 : 0.35), hazardMat);
      stripe.position.set(
        rx + (dir === 'px' ? len * 0.5 : dir === 'nx' ? -len * 0.5 : 0),
        ry + h,
        rz + (dir === 'pz' ? len * 0.5 : dir === 'nz' ? -len * 0.5 : 0)
      );
      group.add(stripe);
      addBoxCollider(rx, ry + h * 0.5, rz, isX ? len : w, Math.max(0.6, h), isX ? w : len, {
        isRamp: true,
        rampDir: dir,
        rampLowY: ry,
        rampHighY: ry + h + 0.2,
      });
    };
    addStuntRamp(176, 198, 7.2, 4.4, 12.0, 'px');
    addStuntRamp(-22, 54, 6.4, 3.8, 10.5, 'nz');

    // Directional road signposts at key junctions
    const addRoadSign = (sx: number, sz: number, rotY: number) => {
      const sy = canyonGroundHeightAt(sx, sz);
      const sg = new THREE.Group();
      sg.position.set(sx, sy, sz);
      sg.rotation.y = rotY;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.24), darkWoodMat);
      post.position.y = 1.6;
      const board1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.44, 0.12), woodMat);
      board1.position.set(0.55, 2.65, 0.14);
      const board2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.44, 0.12), adobeLightMat);
      board2.position.set(-0.45, 2.1, -0.14);
      sg.add(post, board1, board2);
      group.add(sg);
    };
    addRoadSign(13.8, 46.8, 0.35);
    addRoadSign(-86, -54, 0.8);
    addRoadSign(118, -16, -0.3);
    addRoadSign(108, 92, 0.5);
    addRoadSign(-138, 64, 1.1);
    addRoadSign(-102, -138, 0.2);

    // Overhead wooden entry arch framing Cinder Yard south gate
    const cy = canyonGroundHeightAt(25, 36);
    for (const ax of [16.5, 33.5]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.2, 0.5), darkWoodMat);
      p.position.set(ax, cy + 3.1, 35.5);
      group.add(p);
      addBoxCollider(ax, cy + 3.1, 35.5, 0.55, 6.2, 0.55);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.75, 0.65), hazardMat);
    header.position.set(25, cy + 6.1, 35.5);
    group.add(header);
  }

  // --- HIGH-DENSITY INSTANCED DESERT FLORA & ROCKS (4 DRAW CALLS TOTAL) ---
  {
    const dummy = new THREE.Object3D();
    const isClearForProp = (x: number, z: number): boolean => isClearDesertProp(x, z);

    const bushCount = 380;
    const bushGeo = new THREE.DodecahedronGeometry(0.75, 0);
    const bushInst = new THREE.InstancedMesh(bushGeo, scrubMat, bushCount);
    let bi = 0;
    for (let t = 0; t < 900 && bi < bushCount; t++) {
      const x = (rand() * 2 - 1) * 340;
      const z = (rand() * 2 - 1) * 340;
      if (!isClearForProp(x, z)) continue;
      const s = 0.75 + rand() * 1.15;
      dummy.position.set(x, canyonGroundHeightAt(x, z) + 0.32 * s, z);
      dummy.rotation.set(rand() * 0.3, rand() * Math.PI * 2, rand() * 0.3);
      dummy.scale.set(s * 1.25, s * 0.72, s * 1.05);
      dummy.updateMatrix();
      bushInst.setMatrixAt(bi++, dummy.matrix);
    }
    bushInst.count = bi;
    bushInst.instanceMatrix.needsUpdate = true;
    group.add(bushInst);
    disposables.push(bushGeo);

    const grassCount = 340;
    const grassGeo = new THREE.ConeGeometry(0.35, 1.15, 4);
    const grassInst = new THREE.InstancedMesh(grassGeo, dryGrassMat, grassCount);
    let gi = 0;
    for (let t = 0; t < 800 && gi < grassCount; t++) {
      const x = (rand() * 2 - 1) * 340;
      const z = (rand() * 2 - 1) * 340;
      if (!isClearForProp(x, z)) continue;
      const s = 0.8 + rand() * 0.9;
      dummy.position.set(x, canyonGroundHeightAt(x, z) + 0.42 * s, z);
      dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
      dummy.scale.set(s, s, s * 0.6);
      dummy.updateMatrix();
      grassInst.setMatrixAt(gi++, dummy.matrix);
    }
    grassInst.count = gi;
    grassInst.instanceMatrix.needsUpdate = true;
    group.add(grassInst);
    disposables.push(grassGeo);

    const rockCount = 240;
    const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
    const rockInst = new THREE.InstancedMesh(rockGeo, ochreRockMat, rockCount);
    let ri = 0;
    for (let t = 0; t < 700 && ri < rockCount; t++) {
      const x = (rand() * 2 - 1) * 340;
      const z = (rand() * 2 - 1) * 340;
      if (!isClearForProp(x, z)) continue;
      const s = 0.55 + rand() * 1.45;
      dummy.position.set(x, canyonGroundHeightAt(x, z) + 0.25 * s, z);
      dummy.rotation.set(rand(), rand() * Math.PI * 2, rand());
      dummy.scale.set(s * 1.3, s * 0.65, s * 1.0);
      dummy.updateMatrix();
      rockInst.setMatrixAt(ri++, dummy.matrix);
    }
    rockInst.count = ri;
    rockInst.instanceMatrix.needsUpdate = true;
    group.add(rockInst);
    disposables.push(rockGeo);

    const instCactusCount = 85;
    const cStemGeo = new THREE.CylinderGeometry(0.26, 0.32, 3.2, 5);
    const cInst = new THREE.InstancedMesh(cStemGeo, cactusMat, instCactusCount);
    let ci = 0;
    for (let t = 0; t < 400 && ci < instCactusCount; t++) {
      const x = (rand() * 2 - 1) * 330;
      const z = (rand() * 2 - 1) * 330;
      if (!isClearForProp(x, z)) continue;
      const s = 0.75 + rand() * 0.8;
      dummy.position.set(x, canyonGroundHeightAt(x, z) + 1.4 * s, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.08);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      cInst.setMatrixAt(ci++, dummy.matrix);
    }
    cInst.count = ci;
    cInst.instanceMatrix.needsUpdate = true;
    group.add(cInst);
    disposables.push(cStemGeo);
  }

  // --- 10 DRIVABLE GLB VEHICLES (CANYON ISLAND EXCLUSIVE) ---
  // Uses /psxlow_poly_pickup.glb and /ps2_styled_old_motorcycle.glb (coordinates from vDefs above)
  for (const [vx, vz, rotY, kind] of vDefs) {
    vehicleSpawns.push({
      x: vx,
      y: Math.max(WATER_LEVEL + 0.3, canyonGroundHeightAt(vx, vz)),
      z: vz,
      rotY,
      kind,
    });
  }

  // Loot Llamas tucked around Canyon Island
  for (const [lx, lz] of [
    [-162, -160],
    [155, 88],
    [235, -165],
    [12, 68],
  ]) {
    llamaSpawns.push({ x: lx, y: Math.max(WATER_LEVEL + 0.4, canyonGroundHeightAt(lx, lz)), z: lz });
  }

  // Minimap painted top-down
  const minimapCanvas = createCanyonMinimapCanvas();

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
