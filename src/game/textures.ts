import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isData = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (!isData) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

// Deterministic seeded PRNG for consistent retro textures
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PS1TextureBank {
  grass: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  warehouseRed: THREE.CanvasTexture;
  warehouseBlue: THREE.CanvasTexture;
  warehouseGrey: THREE.CanvasTexture;
  crate: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  brick: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  metal: THREE.CanvasTexture;
  chest: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  treeLeaves: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  storm: THREE.CanvasTexture;
  lobbyGrid: THREE.CanvasTexture;
  lobbyAura: THREE.CanvasTexture;
  rainbowShadow: THREE.CanvasTexture;
  cropField: THREE.CanvasTexture;
  shippingGreen: THREE.CanvasTexture;
  hay: THREE.CanvasTexture;
  barrel: THREE.CanvasTexture;
  dispose: () => void;
}

export function createPS1TextureBank(): PS1TextureBank {
  // 1. Olive-green mottled PS1 grass (matches Screenshots 1 & 2)
  const [grassC, grassCtx] = makeCanvas(32, 32);
  const rng1 = mulberry32(101);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const v = rng1();
      grassCtx.fillStyle = v < 0.25 ? '#465d18' : v < 0.65 ? '#556f1e' : v < 0.9 ? '#627d24' : '#3d5214';
      grassCtx.fillRect(x, y, 1, 1);
    }
  }

  // 2. Dusty brown dirt path (matches Screenshot 1)
  const [dirtC, dirtCtx] = makeCanvas(32, 32);
  const rng2 = mulberry32(202);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const v = rng2();
      dirtCtx.fillStyle = v < 0.3 ? '#866948' : v < 0.75 ? '#967752' : '#a4835c';
      dirtCtx.fillRect(x, y, 1, 1);
    }
  }

  // 3. Asphalt road
  const [aspC, aspCtx] = makeCanvas(32, 32);
  const rng3 = mulberry32(303);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const v = rng3();
      aspCtx.fillStyle = v < 0.4 ? '#353942' : '#40454f';
      aspCtx.fillRect(x, y, 1, 1);
    }
  }
  aspCtx.fillStyle = '#d4b44a';
  aspCtx.fillRect(15, 2, 2, 10);
  aspCtx.fillRect(15, 18, 2, 10);

  // 4. Concrete floor / warehouse slab
  const [conC, conCtx] = makeCanvas(32, 32);
  const rng4 = mulberry32(404);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const v = rng4();
      conCtx.fillStyle = v < 0.3 ? '#7f786f' : v < 0.75 ? '#8f877d' : '#9c9489';
      conCtx.fillRect(x, y, 1, 1);
    }
  }
  conCtx.fillStyle = 'rgba(0,0,0,0.12)';
  conCtx.fillRect(0, 15, 32, 1);
  conCtx.fillRect(15, 0, 1, 32);

  // 5. Corrugated Warehouse Metal (Red, Blue, Grey)
  const makeWarehouse = (base: string, dark: string, light: string) => {
    const [c, ctx] = makeCanvas(32, 32);
    for (let y = 0; y < 32; y++) {
      ctx.fillStyle = y % 4 === 0 ? dark : y % 4 === 2 ? light : base;
      ctx.fillRect(0, y, 32, 1);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 0, 1, 32);
    ctx.fillRect(16, 0, 1, 32);
    return finalizeTexture(c, 2, 2);
  };

  // 6. Orange wooden crate (matches Screenshot 4)
  const [crateC, crateCtx] = makeCanvas(32, 32);
  crateCtx.fillStyle = '#b9692b';
  crateCtx.fillRect(0, 0, 32, 32);
  crateCtx.fillStyle = '#8b4a1b';
  crateCtx.fillRect(0, 0, 32, 4);
  crateCtx.fillRect(0, 28, 32, 4);
  crateCtx.fillRect(0, 0, 4, 32);
  crateCtx.fillRect(28, 0, 4, 32);
  // Diagonal brace
  for (let i = 4; i < 28; i++) {
    crateCtx.fillRect(i, i, 3, 2);
  }
  crateCtx.fillStyle = '#cc7d3b';
  crateCtx.fillRect(5, 11, 22, 1);
  crateCtx.fillRect(5, 20, 22, 1);

  // 7. Wood planks
  const [woodC, woodCtx] = makeCanvas(32, 32);
  const rngW = mulberry32(505);
  woodCtx.fillStyle = '#9e6b3b';
  woodCtx.fillRect(0, 0, 32, 32);
  for (let y = 0; y < 32; y += 8) {
    woodCtx.fillStyle = '#6c4522';
    woodCtx.fillRect(0, y, 32, 1);
    for (let x = 0; x < 32; x++) {
      if (rngW() > 0.7) {
        woodCtx.fillStyle = '#8a5a2f';
        woodCtx.fillRect(x, y + 2 + Math.floor(rngW() * 5), 3, 1);
      }
    }
  }

  // 8. Brick
  const [brickC, brickCtx] = makeCanvas(32, 32);
  brickCtx.fillStyle = '#8f8478';
  brickCtx.fillRect(0, 0, 32, 32);
  for (let row = 0; row < 4; row++) {
    const y = row * 8;
    const offset = (row % 2) * 8;
    for (let col = -1; col < 3; col++) {
      const x = col * 16 + offset;
      brickCtx.fillStyle = (row + col) % 2 === 0 ? '#9e4334' : '#8b372a';
      brickCtx.fillRect(x + 1, y + 1, 14, 6);
    }
  }

  // 9. Stone wall
  const [stoneC, stoneCtx] = makeCanvas(32, 32);
  stoneCtx.fillStyle = '#686a6e';
  stoneCtx.fillRect(0, 0, 32, 32);
  for (let row = 0; row < 4; row++) {
    const y = row * 8;
    const offset = (row % 2) * 6;
    for (let col = -1; col < 3; col++) {
      stoneCtx.fillStyle = (row + col) % 2 === 0 ? '#85888d' : '#777a80';
      stoneCtx.fillRect(col * 16 + offset + 1, y + 1, 14, 6);
    }
  }

  // 10. Riveted Steel Metal
  const [metC, metCtx] = makeCanvas(32, 32);
  metCtx.fillStyle = '#64707d';
  metCtx.fillRect(0, 0, 32, 32);
  metCtx.fillStyle = '#7c8a98';
  metCtx.fillRect(2, 2, 28, 12);
  metCtx.fillRect(2, 18, 28, 12);
  metCtx.fillStyle = '#3b434c';
  metCtx.fillRect(0, 15, 32, 2);
  for (let i = 4; i < 30; i += 6) {
    metCtx.fillRect(i, 4, 1, 1);
    metCtx.fillRect(i, 20, 1, 1);
  }

  // 11. Treasure Chest (Golden horizontal wood planks matching reference image)
  const [chestC, chestCtx] = makeCanvas(64, 64);
  const rngC = mulberry32(909);
  const plankColors = ['#d89726', '#ebb03c', '#cf8d20', '#f0bb4c'];
  for (let p = 0; p < 4; p++) {
    const py = p * 16;
    chestCtx.fillStyle = plankColors[p];
    chestCtx.fillRect(0, py, 64, 16);
    // Subtle lighter top bevel highlight on each plank
    chestCtx.fillStyle = 'rgba(255, 240, 170, 0.35)';
    chestCtx.fillRect(0, py + 1, 64, 2);
    // Subtle wood grain streaks
    for (let g = 0; g < 18; g++) {
      const gx = Math.floor(rngC() * 58);
      const gy = py + 3 + Math.floor(rngC() * 10);
      const gw = 4 + Math.floor(rngC() * 14);
      chestCtx.fillStyle = rngC() < 0.65 ? 'rgba(138, 82, 16, 0.28)' : 'rgba(255, 232, 150, 0.25)';
      chestCtx.fillRect(gx, gy, gw, 1);
    }
    // Small dark wood weathering specks
    for (let s = 0; s < 5; s++) {
      chestCtx.fillStyle = 'rgba(92, 54, 12, 0.35)';
      chestCtx.fillRect(Math.floor(rngC() * 62), py + 2 + Math.floor(rngC() * 12), 2, 2);
    }
    // Dark recessed plank seam
    chestCtx.fillStyle = '#7c4c10';
    chestCtx.fillRect(0, py, 64, 2);
    chestCtx.fillStyle = '#9a6216';
    chestCtx.fillRect(0, py + 14, 64, 2);
  }
  // Vertical end corner trim shadow
  chestCtx.fillStyle = 'rgba(110, 66, 12, 0.32)';
  chestCtx.fillRect(0, 0, 3, 64);
  chestCtx.fillRect(61, 0, 3, 64);

  // 12. Tree Bark & Leaves
  const [barkC, barkCtx] = makeCanvas(16, 32);
  const rngB = mulberry32(606);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 16; x++) {
      barkCtx.fillStyle = rngB() < 0.35 ? '#4c321e' : rngB() < 0.7 ? '#634329' : '#735032';
      barkCtx.fillRect(x, y, 1, 1);
    }
  }
  const [leafC, leafCtx] = makeCanvas(32, 32);
  const rngL = mulberry32(707);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const v = rngL();
      leafCtx.fillStyle = v < 0.3 ? '#244519' : v < 0.7 ? '#335d22' : '#42722c';
      leafCtx.fillRect(x, y, 1, 1);
    }
  }

  // 13. Retro Water
  const [watC, watCtx] = makeCanvas(32, 32);
  watCtx.fillStyle = '#2567a8';
  watCtx.fillRect(0, 0, 32, 32);
  watCtx.fillStyle = '#4088cc';
  for (let y = 0; y < 32; y += 4) {
    watCtx.fillRect((y * 2) % 24, y, 8, 1);
    watCtx.fillRect(((y * 2) + 14) % 26, y + 2, 6, 1);
  }

  // 14. Storm wall diagonal stripes (matches Screenshot 2!)
  const [stormC, stormCtx] = makeCanvas(64, 64);
  stormCtx.fillStyle = 'rgba(55, 65, 220, 0.42)';
  stormCtx.fillRect(0, 0, 64, 64);
  stormCtx.fillStyle = 'rgba(130, 175, 255, 0.52)';
  for (let i = -64; i < 128; i += 16) {
    stormCtx.beginPath();
    stormCtx.moveTo(i, 0);
    stormCtx.lineTo(i + 6, 0);
    stormCtx.lineTo(i + 70, 64);
    stormCtx.lineTo(i + 64, 64);
    stormCtx.closePath();
    stormCtx.fill();
  }

  // 15. Lobby dark blue triangulated grid (matches Screenshot 3!)
  const [lobC, lobCtx] = makeCanvas(128, 128);
  const grad = lobCtx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#092452');
  grad.addColorStop(1, '#114184');
  lobCtx.fillStyle = grad;
  lobCtx.fillRect(0, 0, 128, 128);
  lobCtx.strokeStyle = 'rgba(110, 175, 255, 0.18)';
  lobCtx.lineWidth = 1;
  for (let y = 0; y < 128; y += 32) {
    for (let x = 0; x < 128; x += 32) {
      lobCtx.beginPath();
      lobCtx.moveTo(x, y);
      lobCtx.lineTo(x + 32, y);
      lobCtx.lineTo(x + 32, y + 32);
      lobCtx.closePath();
      lobCtx.stroke();
      lobCtx.beginPath();
      lobCtx.moveTo(x, y);
      lobCtx.lineTo(x, y + 32);
      lobCtx.lineTo(x + 32, y + 32);
      lobCtx.stroke();
    }
  }

  // 16. Clean dark PS1 contact shadow disc (replaces rainbow circle)
  const [shC, shCtx] = makeCanvas(32, 32);
  shCtx.clearRect(0, 0, 32, 32);
  const shGrad = shCtx.createRadialGradient(15.5, 15.5, 2, 15.5, 15.5, 14.5);
  shGrad.addColorStop(0, 'rgba(6, 8, 14, 0.72)');
  shGrad.addColorStop(0.65, 'rgba(8, 10, 16, 0.45)');
  shGrad.addColorStop(1, 'rgba(8, 10, 16, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.beginPath();
  shCtx.arc(15.5, 15.5, 14.5, 0, Math.PI * 2);
  shCtx.fill();

  // 17. Crop field rows
  const [cropC, cropCtx] = makeCanvas(32, 32);
  cropCtx.fillStyle = '#91743a';
  cropCtx.fillRect(0, 0, 32, 32);
  for (let x = 2; x < 32; x += 6) {
    cropCtx.fillStyle = '#bfa142';
    cropCtx.fillRect(x, 0, 3, 32);
  }

  // 18. Lobby Cyan Hologram Vertical Fade Aura (matches all 8 skin screenshots!)
  const [auraC, auraCtx] = makeCanvas(16, 32);
  const auraGrad = auraCtx.createLinearGradient(0, 0, 0, 32);
  auraGrad.addColorStop(0, 'rgba(56, 228, 255, 0)');
  auraGrad.addColorStop(0.45, 'rgba(56, 228, 255, 0.16)');
  auraGrad.addColorStop(1, 'rgba(80, 245, 255, 0.72)');
  auraCtx.fillStyle = auraGrad;
  auraCtx.fillRect(0, 0, 16, 32);

  // 19. Hay bale straw texture
  const [hayC, hayCtx] = makeCanvas(32, 32);
  const rngH = mulberry32(808);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const v = rngH();
      hayCtx.fillStyle = v < 0.3 ? '#a6822c' : v < 0.7 ? '#c8a33e' : '#dfbd58';
      hayCtx.fillRect(x, y, 1, 1);
    }
  }
  hayCtx.fillStyle = '#6b4d1b';
  hayCtx.fillRect(0, 8, 32, 2);
  hayCtx.fillRect(0, 22, 32, 2);

  // 20. Blue Industrial Barrel / Slurp Drum
  const [barC, barCtx] = makeCanvas(32, 32);
  barCtx.fillStyle = '#24589c';
  barCtx.fillRect(0, 0, 32, 32);
  barCtx.fillStyle = '#183c6e';
  barCtx.fillRect(0, 10, 32, 2);
  barCtx.fillRect(0, 20, 32, 2);
  barCtx.fillStyle = '#60a5fa';
  barCtx.fillRect(4, 13, 24, 6);

  const grass = finalizeTexture(grassC, 34, 34);
  const dirt = finalizeTexture(dirtC, 2, 2);
  const asphalt = finalizeTexture(aspC, 1, 6);
  const concrete = finalizeTexture(conC, 3, 3);
  const warehouseRed = makeWarehouse('#a8422b', '#87311e', '#c05239');
  const warehouseBlue = makeWarehouse('#2f5282', '#213c61', '#3e69a1');
  const warehouseGrey = makeWarehouse('#6e7278', '#565a60', '#83888f');
  const shippingGreen = makeWarehouse('#2e6b43', '#1e4d2e', '#3d8757');
  const crate = finalizeTexture(crateC, 1, 1);
  const woodPlank = finalizeTexture(woodC, 2, 2);
  const brick = finalizeTexture(brickC, 2, 2);
  const stone = finalizeTexture(stoneC, 2, 2);
  const metal = finalizeTexture(metC, 2, 2);
  const chest = finalizeTexture(chestC, 1, 1);
  const treeBark = finalizeTexture(barkC, 1, 2);
  const treeLeaves = finalizeTexture(leafC, 2, 2);
  const water = finalizeTexture(watC, 26, 26);
  const storm = finalizeTexture(stormC, 32, 6);
  const lobbyGrid = finalizeTexture(lobC, 3, 2);
  const lobbyAura = finalizeTexture(auraC, 1, 1);
  lobbyAura.wrapS = THREE.ClampToEdgeWrapping;
  lobbyAura.wrapT = THREE.ClampToEdgeWrapping;
  const rainbowShadow = finalizeTexture(shC, 1, 1);
  const cropField = finalizeTexture(cropC, 4, 4);
  const hay = finalizeTexture(hayC, 1, 1);
  const barrel = finalizeTexture(barC, 1, 1);

  const all = [
    grass,
    dirt,
    asphalt,
    concrete,
    warehouseRed,
    warehouseBlue,
    warehouseGrey,
    shippingGreen,
    crate,
    woodPlank,
    brick,
    stone,
    metal,
    chest,
    treeBark,
    treeLeaves,
    water,
    storm,
    lobbyGrid,
    lobbyAura,
    rainbowShadow,
    cropField,
    hay,
    barrel,
  ];

  return {
    grass,
    dirt,
    asphalt,
    concrete,
    warehouseRed,
    warehouseBlue,
    warehouseGrey,
    shippingGreen,
    crate,
    woodPlank,
    brick,
    stone,
    metal,
    chest,
    treeBark,
    treeLeaves,
    water,
    storm,
    lobbyGrid,
    lobbyAura,
    rainbowShadow,
    cropField,
    hay,
    barrel,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
