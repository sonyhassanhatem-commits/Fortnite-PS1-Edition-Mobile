import * as THREE from 'three';
import { ARENA_FLOOR_Y, ARENA_HALF_SIZE, ARENA_WEAPON_WALL_ENTRIES, ArenaWallEntry } from './rules';
import { getItemSpriteTexture, getRarityGlowTexture } from './sprites';
import { RARITY_COLORS } from './types';
import { WorldCollider } from './world';

export interface BuiltArena {
  group: THREE.Group;
  colliders: WorldCollider[];
  wallHitMeshes: THREE.Mesh[];
  resetButtonMesh: THREE.Mesh;
  resetButtonPos: { x: number; y: number; z: number };
  minimapCanvas: HTMLCanvasElement;
  dispose: () => void;
}

function makeFloorGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);

  const cell = 32;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#16233d' : '#1b2b4a';
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  ctx.strokeStyle = 'rgba(56, 228, 255, 0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    const p = i * cell;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

function makeBannerTexture(text: string, subText: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#07142e';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = '#38e4ff';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 1014, 182);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#facc15';
  ctx.font = '900 88px monospace';
  ctx.fillText(text, 512, 76);

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 42px monospace';
  ctx.fillText(subText, 512, 140);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

function makeTileLabelTexture(label: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 56;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(4, 12, 30, 0.96)';
  ctx.fillRect(0, 0, 256, 56);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, 252, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 29);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

function makeArenaMinimap(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#071226';
  ctx.fillRect(0, 0, 256, 256);

  // Outer arena border
  ctx.fillStyle = '#16233d';
  ctx.fillRect(28, 28, 200, 200);
  ctx.strokeStyle = '#38e4ff';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 200, 200);

  // Grid lines
  ctx.strokeStyle = 'rgba(56, 228, 255, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    const p = 28 + i * 25;
    ctx.beginPath();
    ctx.moveTo(p, 28);
    ctx.lineTo(p, 228);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(28, p);
    ctx.lineTo(228, p);
    ctx.stroke();
  }

  // Weapon wall stripe (North side)
  ctx.fillStyle = '#facc15';
  ctx.fillRect(58, 52, 140, 12);

  // Center 1v1 ramp pads
  ctx.fillStyle = '#38e4ff';
  ctx.fillRect(114, 114, 28, 28);

  return c;
}

export function buildArena1v1(): BuiltArena {
  const group = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const wallHitMeshes: THREE.Mesh[] = [];
  const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];

  const track = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const size = ARENA_HALF_SIZE * 2;

  // 1. Main Floating Combat Deck (80m x 80m)
  const floorTex = track(makeFloorGridTexture());
  const floorGeo = track(new THREE.BoxGeometry(size, 2.0, size));
  const floorMat = track(new THREE.MeshLambertMaterial({ map: floorTex }));
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, ARENA_FLOOR_Y - 1.0, 0);
  group.add(floorMesh);

  // Glowing cyan/gold deck border trim
  const trimMat = track(new THREE.MeshBasicMaterial({ color: 0x38e4ff }));
  const goldMat = track(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  const railGeoNS = track(new THREE.BoxGeometry(size + 1.0, 0.45, 0.55));
  const railGeoEW = track(new THREE.BoxGeometry(0.55, 0.45, size + 1.0));
  const railN = new THREE.Mesh(railGeoNS, trimMat);
  railN.position.set(0, ARENA_FLOOR_Y + 0.22, -ARENA_HALF_SIZE);
  const railS = new THREE.Mesh(railGeoNS, trimMat);
  railS.position.set(0, ARENA_FLOOR_Y + 0.22, ARENA_HALF_SIZE);
  const railW = new THREE.Mesh(railGeoEW, trimMat);
  railW.position.set(-ARENA_HALF_SIZE, ARENA_FLOOR_Y + 0.22, 0);
  const railE = new THREE.Mesh(railGeoEW, trimMat);
  railE.position.set(ARENA_HALF_SIZE, ARENA_FLOOR_Y + 0.22, 0);
  group.add(railN, railS, railW, railE);

  // Perimeter Barrier Colliders so players never fall off the floating deck
  const wallH = 12;
  colliders.push(
    { id: 'arena_b_n', minX: -ARENA_HALF_SIZE - 1, maxX: ARENA_HALF_SIZE + 1, minY: -2, maxY: wallH, minZ: -ARENA_HALF_SIZE - 1.5, maxZ: -ARENA_HALF_SIZE + 0.2 },
    { id: 'arena_b_s', minX: -ARENA_HALF_SIZE - 1, maxX: ARENA_HALF_SIZE + 1, minY: -2, maxY: wallH, minZ: ARENA_HALF_SIZE - 0.2, maxZ: ARENA_HALF_SIZE + 1.5 },
    { id: 'arena_b_w', minX: -ARENA_HALF_SIZE - 1.5, maxX: -ARENA_HALF_SIZE + 0.2, minY: -2, maxY: wallH, minZ: -ARENA_HALF_SIZE - 1, maxZ: ARENA_HALF_SIZE + 1 },
    { id: 'arena_b_e', minX: ARENA_HALF_SIZE - 0.2, maxX: ARENA_HALF_SIZE + 1.5, minY: -2, maxY: wallH, minZ: -ARENA_HALF_SIZE - 1, maxZ: ARENA_HALF_SIZE + 1 }
  );

  // Tall corner neon beacon pillars
  const pillarGeo = track(new THREE.BoxGeometry(1.8, 12, 1.8));
  const pillarMat = track(new THREE.MeshLambertMaterial({ color: 0x1e293b }));
  const capGeo = track(new THREE.BoxGeometry(2.1, 0.7, 2.1));
  const corners = [
    [-ARENA_HALF_SIZE + 1, -ARENA_HALF_SIZE + 1],
    [ARENA_HALF_SIZE - 1, -ARENA_HALF_SIZE + 1],
    [-ARENA_HALF_SIZE + 1, ARENA_HALF_SIZE - 1],
    [ARENA_HALF_SIZE - 1, ARENA_HALF_SIZE - 1],
  ];
  for (const [cx, cz] of corners) {
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.position.set(cx, ARENA_FLOOR_Y + 6, cz);
    const cap = new THREE.Mesh(capGeo, goldMat);
    cap.position.set(cx, ARENA_FLOOR_Y + 12.2, cz);
    group.add(p, cap);
  }

  // 2. Classic Center 1v1 Build-Fight Duel Ramp Pedestal
  const padMatP1 = track(new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }));
  const padMatP2 = track(new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  const startStripGeo = track(new THREE.BoxGeometry(10, 0.14, 0.45));
  const startStrip = new THREE.Mesh(startStripGeo, goldMat);
  startStrip.position.set(0, ARENA_FLOOR_Y + 0.08, 0);
  group.add(startStrip);

  // Side spawn indicator pads (both facing the Weapon Wall at z=-24)
  const spawnPadGeo = track(new THREE.BoxGeometry(3.2, 0.12, 3.2));
  const padP1 = new THREE.Mesh(spawnPadGeo, padMatP1);
  padP1.position.set(-4.5, ARENA_FLOOR_Y + 0.06, 12);
  const padP2 = new THREE.Mesh(spawnPadGeo, padMatP2);
  padP2.position.set(4.5, ARENA_FLOOR_Y + 0.06, 12);
  group.add(padP1, padP2);

  // Two opposing classic wooden 1v1 duel ramps facing each other along X (low, clean silhouette)
  const rampMat = track(new THREE.MeshLambertMaterial({ color: 0xb07237 }));
  const rampRun = 4.2;
  const rampRise = 2.4;
  const rampLen = Math.hypot(rampRun, rampRise);
  // Orient box length along X so rotation.z tilts the ramp cleanly toward center without Euler twist
  const rampGeo = track(new THREE.BoxGeometry(rampLen, 0.24, 3.8));
  const rampSlope = Math.atan2(rampRise, rampRun);

  const rampW = new THREE.Mesh(rampGeo, rampMat);
  rampW.rotation.z = rampSlope; // +X rises toward +Y
  rampW.position.set(-2.3, ARENA_FLOOR_Y + rampRise / 2, 1.5);
  group.add(rampW);
  colliders.push({
    id: 'arena_ramp_w',
    minX: -4.4,
    maxX: -0.2,
    minY: ARENA_FLOOR_Y,
    maxY: ARENA_FLOOR_Y + rampRise,
    minZ: -0.4,
    maxZ: 3.4,
    isRamp: true,
    rampDir: 'px',
    rampLowY: ARENA_FLOOR_Y,
    rampHighY: ARENA_FLOOR_Y + rampRise,
  });

  const rampE = new THREE.Mesh(rampGeo, rampMat);
  rampE.rotation.z = -rampSlope; // -X rises toward +Y
  rampE.position.set(2.3, ARENA_FLOOR_Y + rampRise / 2, 1.5);
  group.add(rampE);
  colliders.push({
    id: 'arena_ramp_e',
    minX: 0.2,
    maxX: 4.4,
    minY: ARENA_FLOOR_Y,
    maxY: ARENA_FLOOR_Y + rampRise,
    minZ: -0.4,
    maxZ: 3.4,
    isRamp: true,
    rampDir: 'nx',
    rampLowY: ARENA_FLOOR_Y,
    rampHighY: ARENA_FLOOR_Y + rampRise,
  });

  // Top landing platform bridging the two ramps at center
  const deckGeo = track(new THREE.BoxGeometry(1.1, 0.24, 3.8));
  const deckMesh = new THREE.Mesh(deckGeo, track(new THREE.MeshLambertMaterial({ color: 0x855125 })));
  deckMesh.position.set(0, ARENA_FLOOR_Y + rampRise - 0.12, 1.5);
  group.add(deckMesh);
  colliders.push({
    id: 'arena_ramp_top',
    minX: -0.55,
    maxX: 0.55,
    minY: ARENA_FLOOR_Y + rampRise - 0.3,
    maxY: ARENA_FLOOR_Y + rampRise,
    minZ: -0.4,
    maxZ: 3.4,
  });

  // Low tactical cover walls flanking the duel area
  const coverGeo = track(new THREE.BoxGeometry(8, 2.2, 0.6));
  const coverMat = track(new THREE.MeshLambertMaterial({ color: 0x334155 }));
  const coverL = new THREE.Mesh(coverGeo, coverMat);
  coverL.position.set(-18, ARENA_FLOOR_Y + 1.1, 4);
  const coverR = new THREE.Mesh(coverGeo, coverMat);
  coverR.position.set(18, ARENA_FLOOR_Y + 1.1, 4);
  group.add(coverL, coverR);
  colliders.push(
    { id: 'arena_cover_l', minX: -22, maxX: -14, minY: ARENA_FLOOR_Y, maxY: ARENA_FLOOR_Y + 2.2, minZ: 3.7, maxZ: 4.3 },
    { id: 'arena_cover_r', minX: 14, maxX: 22, minY: ARENA_FLOOR_Y, maxY: ARENA_FLOOR_Y + 2.2, minZ: 3.7, maxZ: 4.3 }
  );

  // 3. GIANT ALL-WEAPONS WALL (3x12 grid = 36 slots including Mythics & Exotics!)
  const wallZ = -22;
  const wallBaseY = ARENA_FLOOR_Y + 2.8;
  const cols = 12;
  const rows = 3;
  const cellW = 3.65;
  const cellH = 3.9;
  const wallW = cols * cellW + 2.0; // 45.8m
  const wallHeight = rows * cellH + 2.0; // 13.7m

  // Sleek dark-blue plinth base supporting the wall
  const plinthMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(wallW, wallBaseY, 1.3)),
    track(new THREE.MeshLambertMaterial({ color: 0x071226 }))
  );
  plinthMesh.position.set(0, wallBaseY / 2, wallZ - 0.6);
  group.add(plinthMesh);

  const backdropGeo = track(new THREE.BoxGeometry(wallW, wallHeight, 1.2));
  const backdropMat = track(new THREE.MeshLambertMaterial({ color: 0x0b1730 }));
  const backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
  backdropMesh.position.set(0, wallBaseY + wallHeight / 2, wallZ - 0.6);
  group.add(backdropMesh);

  // Solid collider for the giant wall + plinth
  colliders.push({
    id: 'arena_weapon_wall',
    minX: -wallW / 2,
    maxX: wallW / 2,
    minY: ARENA_FLOOR_Y,
    maxY: wallBaseY + wallHeight,
    minZ: wallZ - 1.2,
    maxZ: wallZ + 0.15,
  });

  // Glowing frame border around the Weapon Wall
  const topTrim = new THREE.Mesh(track(new THREE.BoxGeometry(wallW + 0.6, 0.45, 1.45)), trimMat);
  topTrim.position.set(0, wallBaseY + wallHeight + 0.15, wallZ - 0.55);
  const botTrim = new THREE.Mesh(track(new THREE.BoxGeometry(wallW + 0.6, 0.35, 1.45)), trimMat);
  botTrim.position.set(0, wallBaseY + 0.05, wallZ - 0.55);
  const sideTrimGeo = track(new THREE.BoxGeometry(0.45, wallHeight + 0.6, 1.45));
  const leftTrim = new THREE.Mesh(sideTrimGeo, trimMat);
  leftTrim.position.set(-wallW / 2 - 0.15, wallBaseY + wallHeight / 2, wallZ - 0.55);
  const rightTrim = new THREE.Mesh(sideTrimGeo, trimMat);
  rightTrim.position.set(wallW / 2 + 0.15, wallBaseY + wallHeight / 2, wallZ - 0.55);
  group.add(topTrim, botTrim, leftTrim, rightTrim);

  // Giant Header Sign above the Weapon Wall
  const bannerTex = track(makeBannerTexture('ALL WEAPONS', 'CLICK TO EQUIP'));
  const bannerMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(24, 3.8)),
    track(new THREE.MeshBasicMaterial({ map: bannerTex }))
  );
  bannerMesh.position.set(0, wallBaseY + wallHeight + 2.65, wallZ + 0.35);
  group.add(bannerMesh);

  // Shared slot geometries
  const tileBackGeo = track(new THREE.PlaneGeometry(3.32, 3.45));
  const hitBoxGeo = track(new THREE.BoxGeometry(3.55, 3.7, 0.9));
  const hitMat = track(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  const labelGeo = track(new THREE.PlaneGeometry(3.1, 0.62));

  const startX = -((cols - 1) * cellW) / 2;
  const topRowY = wallBaseY + (rows - 1) * cellH + 2.95;

  ARENA_WEAPON_WALL_ENTRIES.forEach((entry: ArenaWallEntry, idx: number) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const tx = startX + col * cellW;
    const ty = topRowY - row * cellH;
    const rarityHex = RARITY_COLORS[entry.rarity];

    // Rarity-tinted frame plate
    const frameMesh = new THREE.Mesh(
      tileBackGeo,
      track(new THREE.MeshBasicMaterial({ color: rarityHex, transparent: true, opacity: 0.24 }))
    );
    frameMesh.position.set(tx, ty, wallZ + 0.06);
    group.add(frameMesh);

    // Bright rarity outline border
    const borderTop = new THREE.Mesh(
      track(new THREE.PlaneGeometry(3.32, 0.12)),
      track(new THREE.MeshBasicMaterial({ color: rarityHex }))
    );
    borderTop.position.set(tx, ty + 1.66, wallZ + 0.08);
    const borderBot = new THREE.Mesh(
      track(new THREE.PlaneGeometry(3.32, 0.12)),
      track(new THREE.MeshBasicMaterial({ color: rarityHex }))
    );
    borderBot.position.set(tx, ty - 1.66, wallZ + 0.08);
    group.add(borderTop, borderBot);

    // 4-point glow burst behind item
    const glow = new THREE.Sprite(
      track(
        new THREE.SpriteMaterial({
          map: getRarityGlowTexture(rarityHex),
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      )
    );
    glow.scale.set(3.2, 3.2, 1);
    glow.position.set(tx, ty + 0.28, wallZ + 0.22);
    group.add(glow);

    // Big crisp pixel-art weapon/consumable sprite
    const spriteTex = getItemSpriteTexture(entry.kind, entry.id, entry.rarity);
    const sprite = new THREE.Mesh(
      track(new THREE.PlaneGeometry(2.45, 2.45)),
      track(new THREE.MeshBasicMaterial({ map: spriteTex, transparent: true, side: THREE.DoubleSide }))
    );
    sprite.position.set(tx, ty + 0.3, wallZ + 0.32);
    group.add(sprite);

    // Sharp nameplate below sprite
    const labelTex = track(makeTileLabelTexture(entry.label, rarityHex));
    const labelMesh = new THREE.Mesh(
      labelGeo,
      track(new THREE.MeshBasicMaterial({ map: labelTex, transparent: true }))
    );
    labelMesh.position.set(tx, ty - 1.25, wallZ + 0.14);
    group.add(labelMesh);

    // Generous raycast hitbox for instant click-to-equip
    const hitMesh = new THREE.Mesh(hitBoxGeo, hitMat);
    hitMesh.position.set(tx, ty, wallZ + 0.3);
    hitMesh.userData.wallEntry = entry;
    group.add(hitMesh);
    wallHitMeshes.push(hitMesh);
  });

  // 4. Physical RESET BUILDS Pedestal Button (shoot it or press E next to it!)
  const resetPos = { x: 0, y: ARENA_FLOOR_Y + 1.25, z: 16.5 };
  const pedBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.2, 0.9, 1.3)),
    track(new THREE.MeshLambertMaterial({ color: 0x0f172a }))
  );
  pedBase.position.set(resetPos.x, ARENA_FLOOR_Y + 0.45, resetPos.z);
  group.add(pedBase);
  const resetButtonMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.7, 0.65, 0.9)),
    track(new THREE.MeshBasicMaterial({ color: 0xef4444 }))
  );
  resetButtonMesh.position.set(resetPos.x, resetPos.y, resetPos.z);
  resetButtonMesh.userData.isResetButton = true;
  group.add(resetButtonMesh);
  const resetSignTex = track(makeTileLabelTexture('RESET BUILDS', '#ef4444'));
  const resetSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(2.8, 0.62)),
    track(new THREE.MeshBasicMaterial({ map: resetSignTex, transparent: true, side: THREE.DoubleSide }))
  );
  resetSign.position.set(resetPos.x, resetPos.y + 0.85, resetPos.z);
  group.add(resetSign);

  // 5. Elevated Neon Sniper Perches on West & East flanks
  const perchMat = track(new THREE.MeshLambertMaterial({ color: 0x1e293b }));
  const perchGeo = track(new THREE.BoxGeometry(6, 0.5, 6));
  const perchPostGeo = track(new THREE.BoxGeometry(0.6, 5.2, 0.6));
  for (const side of [-1, 1]) {
    const px = side * 26;
    const pz = -4;
    const deck = new THREE.Mesh(perchGeo, perchMat);
    deck.position.set(px, ARENA_FLOOR_Y + 5.2, pz);
    group.add(deck);
    const post = new THREE.Mesh(perchPostGeo, trimMat);
    post.position.set(px, ARENA_FLOOR_Y + 2.6, pz);
    group.add(post);
    colliders.push({
      id: `arena_perch_${side}`,
      minX: px - 3,
      maxX: px + 3,
      minY: ARENA_FLOOR_Y + 4.9,
      maxY: ARENA_FLOOR_Y + 5.45,
      minZ: pz - 3,
      maxZ: pz + 3,
    });
  }

  const minimapCanvas = makeArenaMinimap();

  return {
    group,
    colliders,
    wallHitMeshes,
    resetButtonMesh,
    resetButtonPos: resetPos,
    minimapCanvas,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
