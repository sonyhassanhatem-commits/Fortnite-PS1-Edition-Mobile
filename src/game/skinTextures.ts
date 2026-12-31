import * as THREE from 'three';
import { SKINS, SkinId } from './types';

export interface SkinTextureSet {
  head: THREE.CanvasTexture;
  torso: THREE.CanvasTexture;
  pelvis: THREE.CanvasTexture;
  upperArm: THREE.CanvasTexture;
  forearm: THREE.CanvasTexture;
  thighR: THREE.CanvasTexture;
  thighL: THREE.CanvasTexture;
  calfR: THREE.CanvasTexture;
  calfL: THREE.CanvasTexture;
}

const skinTexCache = new Map<SkinId, SkinTextureSet>();

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function shiftColor(hex: string, delta: number): string {
  const [r, g, b] = parseHex(hex);
  if (delta >= 0) {
    return toHex(r + (255 - r) * delta, g + (255 - g) * delta, b + (255 - b) * delta);
  }
  const f = 1 + delta;
  return toHex(r * f, g * f, b * f);
}

function mixColor(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

function hash2d(x: number, y: number, seed: number): number {
  let n = x * 374761393 + y * 668265263 + seed * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export function makePixelTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Subtle PS1 4x4 ordered dither & surface grain for authentic late-90s texture depth. */
function applyPs1Dither(ctx: CanvasRenderingContext2D, w: number, h: number, alpha = 0.045, seed = 11): void {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const b = (BAYER_4X4[y & 3][x & 3] / 15 - 0.5) * 2;
      const n = (hash2d(x, y, seed) - 0.5) * 0.65;
      const v = b * 0.55 + n;
      if (v > 0.25) {
        ctx.fillStyle = `rgba(255,255,255,${(alpha * Math.min(1, v)).toFixed(3)})`;
        ctx.fillRect(x, y, 1, 1);
      } else if (v < -0.25) {
        ctx.fillStyle = `rgba(0,0,0,${(alpha * Math.min(1, -v) * 1.15).toFixed(3)})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

/** Cylindrical AO + soft top-down key light baked into wraparound textures. */
function applyCylinderAO(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sideAlpha = 0.24,
  topLightAlpha = 0.14,
  botDarkAlpha = 0.22
): void {
  const gradX = ctx.createLinearGradient(0, 0, w, 0);
  gradX.addColorStop(0, `rgba(0,0,0,${(sideAlpha * 0.9).toFixed(3)})`);
  gradX.addColorStop(0.22, `rgba(0,0,0,${sideAlpha.toFixed(3)})`);
  gradX.addColorStop(0.45, `rgba(255,255,255,${(topLightAlpha * 0.6).toFixed(3)})`);
  gradX.addColorStop(0.55, `rgba(255,255,255,${(topLightAlpha * 0.5).toFixed(3)})`);
  gradX.addColorStop(0.78, `rgba(0,0,0,${sideAlpha.toFixed(3)})`);
  gradX.addColorStop(1, `rgba(0,0,0,${(sideAlpha * 0.9).toFixed(3)})`);
  ctx.fillStyle = gradX;
  ctx.fillRect(0, 0, w, h);

  const gradY = ctx.createLinearGradient(0, 0, 0, h);
  gradY.addColorStop(0, `rgba(255,255,255,${topLightAlpha.toFixed(3)})`);
  gradY.addColorStop(0.32, 'rgba(0,0,0,0)');
  gradY.addColorStop(1, `rgba(0,0,0,${botDarkAlpha.toFixed(3)})`);
  ctx.fillStyle = gradY;
  ctx.fillRect(0, 0, w, h);
}

/** Fabric creases, herringbone/knit ribbing, subtle stitched seams. */
function paintFabricBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
  opts: { rib?: boolean; folds?: number; seed?: number; knit?: boolean; dither?: number } = {}
): void {
  const seed = opts.seed ?? 3;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  if (opts.rib) {
    for (let x = 0; x < w; x += 2) {
      ctx.fillStyle = x % 4 === 0 ? shiftColor(baseHex, 0.08) : shiftColor(baseHex, -0.1);
      ctx.fillRect(x, 0, 1, h);
      if (opts.knit) {
        for (let y = 0; y < h; y += 2) {
          if (((x + y) & 2) === 0) {
            ctx.fillStyle = shiftColor(baseHex, -0.06);
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }
  }

  const folds = opts.folds ?? 5;
  for (let i = 0; i < folds; i++) {
    const fx = Math.floor(hash2d(i, 1, seed) * w);
    const fy = Math.floor(hash2d(i, 2, seed) * (h * 0.55));
    const fh = Math.floor(h * (0.28 + hash2d(i, 3, seed) * 0.42));
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(fx, fy, 1, fh);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect((fx + 1) % w, fy + 1, 1, Math.max(1, fh - 2));
  }

  applyCylinderAO(ctx, w, h, 0.2, 0.1, 0.2);
  applyPs1Dither(ctx, w, h, opts.dither ?? 0.04, seed);
}

/** Brushed armor/polymer panel with bevel highlights and subtle edge wear. */
function paintArmorBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
  seed = 7
): void {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(0, y, w, 1);
  }
  // Micro-scratches
  for (let i = 0; i < Math.floor((w * h) / 140); i++) {
    const sx = Math.floor(hash2d(i, 10, seed) * w);
    const sy = Math.floor(hash2d(i, 11, seed) * h);
    ctx.fillStyle = hash2d(i, 12, seed) > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(sx, sy, 2, 1);
  }
  applyCylinderAO(ctx, w, h, 0.26, 0.16, 0.24);
  applyPs1Dither(ctx, w, h, 0.038, seed);
}

/** Sculpted anatomical muscle shading for bare skin torsos/arms. */
function paintSkinBody(ctx: CanvasRenderingContext2D, w: number, h: number, skinHex: string, muscular = false): void {
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, w, h);
  const dark = shiftColor(skinHex, -0.22);
  const midShadow = shiftColor(skinHex, -0.12);
  const light = shiftColor(skinHex, 0.14);

  if (w >= 48 && h >= 40) {
    // Clavicle & chest planes (torso 64x48)
    ctx.fillStyle = midShadow;
    ctx.fillRect(20, 4, 24, 2);
    ctx.fillRect(31, 6, 2, 28);
    // Pecs
    ctx.fillStyle = light;
    ctx.fillRect(21, 9, 9, 7);
    ctx.fillRect(34, 9, 9, 7);
    ctx.fillStyle = muscular ? dark : midShadow;
    ctx.fillRect(21, 16, 9, 2);
    ctx.fillRect(34, 16, 9, 2);
    if (muscular) {
      // Ab blocks
      for (const ay of [20, 26, 32]) {
        ctx.fillStyle = light;
        ctx.fillRect(25, ay, 5, 4);
        ctx.fillRect(34, ay, 5, 4);
        ctx.fillStyle = dark;
        ctx.fillRect(25, ay + 4, 14, 1);
      }
      // Obliques / shoulder blades
      ctx.fillStyle = midShadow;
      ctx.fillRect(15, 18, 5, 22);
      ctx.fillRect(44, 18, 5, 22);
      ctx.fillRect(6, 12, 3, 18);
      ctx.fillRect(55, 12, 3, 18);
    }
  } else {
    // Deltoid / bicep / forearm subtle highlight strip
    ctx.fillStyle = light;
    ctx.fillRect(Math.floor(w * 0.36), Math.floor(h * 0.14), Math.floor(w * 0.28), Math.floor(h * 0.62));
    if (muscular) {
      ctx.fillStyle = midShadow;
      ctx.fillRect(Math.floor(w * 0.22), Math.floor(h * 0.45), 2, Math.floor(h * 0.4));
      ctx.fillRect(Math.floor(w * 0.72), Math.floor(h * 0.45), 2, Math.floor(h * 0.4));
    }
  }
  applyCylinderAO(ctx, w, h, 0.22, 0.12, 0.18);
  applyPs1Dither(ctx, w, h, 0.032, 23);
}

/** Layered PS1 hair wrap with individual strand shading & specular sheen band. */
function paintHairWrap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hairHex: string,
  opts: { sides?: boolean; crownH?: number; sheen?: boolean; seed?: number } = {}
): void {
  const crownH = opts.crownH ?? 10;
  const sideW = opts.sides === false ? 0 : 18;
  const seed = opts.seed ?? 17;
  const hi = shiftColor(hairHex, 0.22);
  const lo = shiftColor(hairHex, -0.32);

  const paintRegion = (x0: number, y0: number, rw: number, rh: number) => {
    ctx.fillStyle = hairHex;
    ctx.fillRect(x0, y0, rw, rh);
    for (let x = x0; x < x0 + rw; x++) {
      const n = hash2d(x, y0, seed);
      if (n < 0.33) {
        ctx.fillStyle = lo;
        ctx.fillRect(x, y0, 1, rh);
      } else if (n > 0.74) {
        ctx.fillStyle = hi;
        ctx.fillRect(x, y0, 1, Math.min(rh, Math.floor(rh * 0.8)));
      }
    }
    if (opts.sheen !== false) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x0, Math.min(y0 + 3, y0 + rh - 2), rw, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x0, y0 + rh - 2, rw, 2);
  };

  paintRegion(0, 0, w, crownH);
  if (sideW > 0) {
    paintRegion(0, 0, sideW, h);
    paintRegion(w - sideW, 0, sideW, h);
  }
}

interface RealisticFaceOpts {
  skinHex: string;
  hairHex?: string;
  browHex?: string;
  irisHex?: string;
  lipHex?: string;
  blushHex?: string;
  expression?: 'neutral' | 'smirk' | 'smile' | 'fierce' | 'stern';
  eyeliner?: boolean;
  lashes?: boolean;
  makeup?: boolean;
  stubble?: boolean;
  fullBeardHex?: string;
  goateeHex?: string;
  eyeScarRight?: boolean;
  irisRightHex?: string;
  cheekScarLeft?: boolean;
  spartanStripe?: boolean;
  freckles?: boolean;
  wrapSides?: boolean;
  crownH?: number;
}

/**
 * Late-PS1 realistic face painter (64x48 canvas, centered front at x=32).
 * Draws contoured planes, eye sockets, layered iris/pupil/catchlight, nose bridge/nostrils,
 * shaded lips, eyebrows, and optional facial hair/scars/makeup.
 */
function paintRealisticFace(ctx: CanvasRenderingContext2D, o: RealisticFaceOpts): void {
  const skin = o.skinHex;
  const hi = shiftColor(skin, 0.19);
  const hi2 = shiftColor(skin, 0.3);
  const sh = shiftColor(skin, -0.17);
  const deep = shiftColor(skin, -0.34);
  const blush = o.blushHex ?? mixColor(skin, '#c84b4b', 0.28);
  const brow = o.browHex ?? shiftColor(o.hairHex ?? '#2b1d14', -0.2);
  const iris = o.irisHex ?? '#3d2a1c';
  const lip = o.lipHex ?? mixColor(skin, '#8f3f3c', 0.52);

  // Base skin fill
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, 64, 48);

  // Subtle side-temple & jawline ambient occlusion (softened chin seam so necks blend cleanly)
  ctx.fillStyle = sh;
  ctx.fillRect(16, 12, 4, 36);
  ctx.fillRect(44, 12, 4, 36);
  ctx.fillRect(20, 42, 24, 4);
  ctx.fillStyle = deep;
  ctx.fillRect(17, 45, 30, 3);
  ctx.fillRect(27, 42, 10, 1); // subtle under lower lip shadow

  // Forehead & cheekbone highlight planes
  ctx.fillStyle = hi;
  ctx.fillRect(25, 10, 14, 6);
  ctx.fillRect(22, 25, 6, 4);
  ctx.fillRect(36, 25, 6, 4);
  ctx.fillRect(29, 39, 6, 3); // chin highlight

  // Subtle rosy cheeks
  ctx.fillStyle = blush;
  ctx.globalAlpha = o.makeup ? 0.38 : 0.22;
  ctx.fillRect(21, 26, 5, 4);
  ctx.fillRect(38, 26, 5, 4);
  ctx.globalAlpha = 1;

  // Eye socket depressions
  ctx.fillStyle = sh;
  ctx.fillRect(22, 16, 8, 7);
  ctx.fillRect(34, 16, 8, 7);
  ctx.fillStyle = deep;
  ctx.fillRect(23, 16, 6, 2);
  ctx.fillRect(35, 16, 6, 2);

  // Eyelid fold highlight
  ctx.fillStyle = o.makeup ? mixColor(skin, '#6d4c5b', 0.35) : shiftColor(skin, -0.06);
  ctx.fillRect(23, 17, 6, 1);
  ctx.fillRect(35, 17, 6, 1);

  // Expressive sclera + lid shadow + detailed iris + pupil + specular catchlight
  for (const [ex, isLeft] of [[23, true], [35, false]] as const) {
    // Upper lashline
    ctx.fillStyle = o.eyeliner ? '#0f0c0e' : '#1f1614';
    ctx.fillRect(ex, 18, 6, 1);
    if (o.lashes || o.eyeliner) {
      ctx.fillRect(isLeft ? ex - 1 : ex + 6, 18, 1, 1);
    }
    // Crisp bright sclera so eyes read cleanly in PS1 lighting
    ctx.fillStyle = '#f5f7fb';
    ctx.fillRect(ex, 19, 6, 3);
    ctx.fillStyle = '#d4dae4'; // subtle upper lid shadow cast across eyeball
    ctx.fillRect(ex, 19, 6, 1);
    // Lower lash shadow
    ctx.fillStyle = shiftColor(skin, -0.2);
    ctx.fillRect(ex + 1, 22, 4, 1);
    // Iris (3x3 rounded) with optional heterochromia for Midas
    const curIris = isLeft ? (o.irisRightHex ?? iris) : iris;
    const ix = ex + (isLeft ? 2 : 1);
    ctx.fillStyle = shiftColor(curIris, -0.28);
    ctx.fillRect(ix, 19, 3, 3);
    ctx.fillStyle = curIris;
    ctx.fillRect(ix, 20, 3, 2);
    ctx.fillStyle = shiftColor(curIris, 0.25);
    ctx.fillRect(ix + 1, 21, 1, 1);
    // Pupil
    ctx.fillStyle = '#0d0e12';
    ctx.fillRect(ix + 1, 20, 1, 1);
    // Crisp white catchlight glint
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix + 1, 19, 1, 1);
  }

  // Eyebrows (contoured according to expression)
  const fierce = o.expression === 'fierce' || o.expression === 'stern';
  ctx.fillStyle = brow;
  if (fierce) {
    ctx.fillRect(22, 14, 3, 1);
    ctx.fillRect(24, 15, 5, 1);
    ctx.fillRect(39, 14, 3, 1);
    ctx.fillRect(35, 15, 5, 1);
  } else {
    ctx.fillRect(22, 15, 2, 1);
    ctx.fillRect(23, 14, 4, 1);
    ctx.fillRect(27, 15, 2, 1);
    ctx.fillRect(35, 15, 2, 1);
    ctx.fillRect(37, 14, 4, 1);
    ctx.fillRect(40, 15, 2, 1);
  }

  // Sculpted nose bridge, side shadows, tip highlight & nostrils
  ctx.fillStyle = sh;
  ctx.fillRect(30, 18, 1, 10);
  ctx.fillRect(33, 18, 1, 10);
  ctx.fillStyle = hi;
  ctx.fillRect(31, 18, 2, 9);
  ctx.fillStyle = hi2;
  ctx.fillRect(31, 26, 2, 2);
  ctx.fillStyle = deep;
  ctx.fillRect(29, 28, 2, 1);
  ctx.fillRect(33, 28, 2, 1);
  ctx.fillRect(30, 29, 4, 1);

  // Philtrum & subtle nasolabial folds
  ctx.fillStyle = sh;
  ctx.fillRect(31, 30, 2, 2);
  ctx.fillRect(26, 30, 1, 5);
  ctx.fillRect(37, 30, 1, 5);

  // Lips & expression
  if (o.expression === 'smile') {
    ctx.fillStyle = shiftColor(lip, -0.2);
    ctx.fillRect(27, 33, 10, 1);
    ctx.fillRect(26, 32, 1, 1);
    ctx.fillRect(37, 32, 1, 1);
    ctx.fillStyle = lip;
    ctx.fillRect(28, 34, 8, 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(29, 34, 6, 1);
    ctx.fillStyle = shiftColor(lip, 0.16);
    ctx.fillRect(29, 36, 6, 1);
  } else if (o.expression === 'smirk') {
    ctx.fillStyle = shiftColor(lip, -0.18);
    ctx.fillRect(28, 33, 8, 1);
    ctx.fillRect(36, 32, 2, 1);
    ctx.fillStyle = lip;
    ctx.fillRect(29, 34, 7, 2);
    ctx.fillStyle = shiftColor(lip, 0.18);
    ctx.fillRect(30, 35, 4, 1);
  } else if (o.expression === 'fierce' || o.expression === 'stern') {
    ctx.fillStyle = shiftColor(lip, -0.25);
    ctx.fillRect(28, 34, 8, 1);
    ctx.fillStyle = lip;
    ctx.fillRect(29, 33, 6, 1);
    ctx.fillRect(29, 35, 6, 2);
    ctx.fillStyle = shiftColor(lip, 0.12);
    ctx.fillRect(30, 35, 4, 1);
  } else {
    ctx.fillStyle = shiftColor(lip, -0.18);
    ctx.fillRect(28, 33, 8, 1);
    ctx.fillStyle = lip;
    ctx.fillRect(29, 32, 6, 1);
    ctx.fillRect(29, 34, 6, 2);
    ctx.fillStyle = shiftColor(lip, 0.22);
    ctx.fillRect(30, 35, 3, 1);
  }

  // Optional freckles & dirt smudges
  if (o.freckles) {
    ctx.fillStyle = shiftColor(skin, -0.35);
    for (const [fx, fy] of [[24, 26], [26, 27], [28, 26], [36, 26], [38, 27], [40, 26], [31, 25], [33, 25]]) {
      ctx.fillRect(fx, fy, 1, 1);
    }
  }

  // Optional scars / Spartan warpaint
  if (o.spartanStripe) {
    ctx.fillStyle = '#a81c1c';
    ctx.fillRect(35, 0, 5, 29);
    ctx.fillRect(36, 29, 4, 6);
    ctx.fillStyle = '#7f1414';
    ctx.fillRect(36, 19, 3, 2);
  }
  if (o.eyeScarRight) {
    // Cuts vertically across character's right eye (viewer left, x=26) matching Midas reference
    ctx.fillStyle = '#6c727a';
    ctx.fillRect(25, 12, 2, 18);
    ctx.fillStyle = hi2;
    ctx.fillRect(27, 13, 1, 16);
  }
  if (o.cheekScarLeft) {
    ctx.fillStyle = '#9a5449';
    ctx.fillRect(22, 27, 4, 1);
    ctx.fillRect(23, 28, 3, 1);
  }

  // Optional stubble / goatee / full beard
  if (o.stubble) {
    ctx.fillStyle = 'rgba(28,22,18,0.22)';
    for (let y = 30; y < 44; y++) {
      for (let x = 20; x < 44; x++) {
        if ((x + y) % 2 === 0 && hash2d(x, y, 51) > 0.35) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  if (o.goateeHex) {
    ctx.fillStyle = o.goateeHex;
    ctx.fillRect(25, 30, 14, 3);
    ctx.fillRect(26, 36, 12, 8);
    ctx.fillStyle = shiftColor(o.goateeHex, 0.14);
    ctx.fillRect(28, 37, 8, 4);
  }
  if (o.fullBeardHex) {
    const bHex = o.fullBeardHex;
    const bLo = shiftColor(bHex, -0.35);
    const bHi = shiftColor(bHex, 0.18);
    ctx.fillStyle = bHex;
    ctx.fillRect(18, 28, 28, 20);
    ctx.fillStyle = skin; // leave mouth peeking cleanly
    ctx.fillRect(27, 32, 10, 4);
    ctx.fillStyle = shiftColor(lip, -0.1);
    ctx.fillRect(28, 33, 8, 2);
    for (let x = 18; x < 46; x++) {
      ctx.fillStyle = hash2d(x, 38, 77) > 0.55 ? bHi : bLo;
      ctx.fillRect(x, 36, 1, 12);
    }
  }

  // Ears on sides
  ctx.fillStyle = sh;
  ctx.fillRect(17, 20, 3, 8);
  ctx.fillRect(44, 20, 3, 8);
  ctx.fillStyle = deep;
  ctx.fillRect(18, 22, 1, 4);
  ctx.fillRect(45, 22, 1, 4);

  // Wrap hair around sides & top if requested
  if (o.hairHex && o.wrapSides !== false) {
    paintHairWrap(ctx, 64, 48, o.hairHex, { sides: true, crownH: o.crownH ?? 10 });
  }

  // Subtle PS1 dither pass for authentic 15-bit texture warmth
  applyPs1Dither(ctx, 64, 48, 0.028, 91);
}

/** Paint crisp anatomical skeleton bone over dark charcoal fabric. */
function paintBoneSegment(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  horizontal = false
): void {
  ctx.fillStyle = '#adb4be'; // AO border
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#eaedf2'; // bone ivory
  ctx.fillRect(x + (horizontal ? 0 : 1), y + (horizontal ? 1 : 0), Math.max(1, w - (horizontal ? 0 : 2)), Math.max(1, h - (horizontal ? 2 : 0)));
  ctx.fillStyle = '#ffffff'; // highlight ridge
  ctx.fillRect(x + (horizontal ? 1 : 1), y + (horizontal ? 1 : 1), Math.max(1, w - 3), Math.max(1, Math.floor((horizontal ? h : h) * (horizontal ? 0.35 : 0.85))));
}

/** Paint Skull Trooper textures faithfully matching reference image_3061d783.png. */
function buildSkullTrooperTextures(): SkinTextureSet {
  const suitBase = '#41454d';
  const suitDark = '#292c33';
  const boneWhite = '#e9edf2';
  const boneShade = '#b4bcc8';
  const cyanGlow = '#38bdf8';
  const cyanCore = '#e0f2fe';

  const head = makePixelTex(64, 48, (ctx) => {
    // Crisp white balaclava hood wrapping head
    paintFabricBase(ctx, 64, 48, '#e8ecf1', { folds: 6, seed: 101, dither: 0.03 });
    // Dark charcoal neck scarf/cowl shadow tucked strictly along very bottom rim so white jaw stays solid
    ctx.fillStyle = suitDark;
    ctx.fillRect(0, 44, 64, 4);
    ctx.fillStyle = '#1b1d22';
    ctx.fillRect(0, 46, 64, 2);

    // Subtle sculpted skull contours around cheeks/temples on white hood
    ctx.fillStyle = '#c8cfd9';
    ctx.fillRect(20, 24, 5, 11);
    ctx.fillRect(39, 24, 5, 11);
    ctx.fillRect(23, 14, 18, 2);
    ctx.fillRect(25, 32, 14, 2);

    // Deep dark eye sockets
    ctx.fillStyle = '#0e1116';
    ctx.fillRect(21, 16, 9, 9);
    ctx.fillRect(34, 16, 9, 9);
    ctx.fillStyle = '#1f242e';
    ctx.fillRect(22, 15, 7, 1);
    ctx.fillRect(35, 15, 7, 1);

    // Glowing cyan eyes inside dark sockets (signature reference look!)
    for (const ex of [23, 36]) {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(ex - 1, 18, 6, 5);
      ctx.fillStyle = cyanGlow;
      ctx.fillRect(ex, 19, 4, 3);
      ctx.fillStyle = cyanCore;
      ctx.fillRect(ex + 1, 19, 2, 2);
    }

    // Hollow triangular skull nasal cavity
    ctx.fillStyle = '#11141a';
    ctx.fillRect(30, 26, 4, 3);
    ctx.fillRect(29, 28, 2, 2);
    ctx.fillRect(33, 28, 2, 2);
    ctx.fillStyle = '#475569';
    ctx.fillRect(31, 27, 1, 2);

    // Painted cheekbone sweep lines (matches reference image)
    ctx.fillStyle = '#252a33';
    ctx.fillRect(19, 26, 3, 6);
    ctx.fillRect(42, 26, 3, 6);
    ctx.fillRect(22, 31, 3, 3);
    ctx.fillRect(39, 31, 3, 3);

    // Clenched skeleton teeth & jaw recess
    ctx.fillStyle = '#14171d';
    ctx.fillRect(24, 34, 16, 6);
    ctx.fillStyle = '#f8fafc';
    for (let tx = 25; tx <= 37; tx += 2) {
      ctx.fillRect(tx, 34, 1, 3);
      ctx.fillRect(tx, 38, 1, 2);
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(25, 37, 14, 1);
  });

  const torso = makePixelTex(64, 48, (ctx) => {
    paintFabricBase(ctx, 64, 48, suitBase, { folds: 8, seed: 102, dither: 0.045 });
    // Darker neck cowl wrapping upper chest
    ctx.fillStyle = suitDark;
    ctx.fillRect(0, 0, 64, 9);
    ctx.fillStyle = '#1f232a';
    ctx.fillRect(18, 6, 28, 4);

    // Subtle chest diagonal strap across torso
    ctx.fillStyle = '#252830';
    for (let i = 0; i < 24; i++) {
      ctx.fillRect(20 + i, 5 + Math.floor(i * 1.1), 4, 3);
    }

    // Anatomical clavicles
    paintBoneSegment(ctx, 18, 9, 11, 3, true);
    paintBoneSegment(ctx, 35, 9, 11, 3, true);
    // Sternum column
    paintBoneSegment(ctx, 30, 9, 4, 24, false);
    // Curved front ribcage (4 bold anatomical ribs wrapping around sides!)
    for (const [ri, ry] of [13, 19, 25, 31].entries()) {
      const span = 12 - ri * 1;
      paintBoneSegment(ctx, 30 - span, ry, span - 1, 3, true);
      paintBoneSegment(ctx, 35, ry, span - 1, 3, true);
      // Slight downward curve tips
      ctx.fillStyle = boneWhite;
      ctx.fillRect(30 - span - 1, ry + 1, 2, 2);
      ctx.fillRect(35 + span - 2, ry + 1, 2, 2);
    }
    // Lower spine vertebrae
    for (const sy of [34, 38]) {
      paintBoneSegment(ctx, 29, sy, 6, 3, true);
    }

    // Back spine & ribs (around x=0..11 and x=53..63)
    paintBoneSegment(ctx, 0, 9, 3, 32, false);
    paintBoneSegment(ctx, 61, 9, 3, 32, false);
    for (const ry of [13, 19, 25, 31]) {
      paintBoneSegment(ctx, 2, ry, 10, 3, true);
      paintBoneSegment(ctx, 52, ry, 10, 3, true);
    }

    // Tactical grey belt & metal buckle at bottom hem
    ctx.fillStyle = '#20232a';
    ctx.fillRect(0, 42, 64, 6);
    ctx.fillStyle = '#525965';
    ctx.fillRect(28, 42, 8, 6);
    ctx.fillStyle = '#181a20';
    ctx.fillRect(30, 43, 4, 4);
  });

  const pelvis = makePixelTex(64, 24, (ctx) => {
    paintFabricBase(ctx, 64, 24, suitBase, { folds: 6, seed: 103 });
    ctx.fillStyle = '#1e2128';
    ctx.fillRect(0, 0, 64, 5);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(28, 0, 8, 5);
    // White painted pelvis ilium wings & pubis crest (matches reference image!)
    ctx.fillStyle = boneShade;
    ctx.fillRect(19, 7, 10, 11);
    ctx.fillRect(35, 7, 10, 11);
    ctx.fillStyle = boneWhite;
    ctx.fillRect(20, 7, 8, 9);
    ctx.fillRect(36, 7, 8, 9);
    // Cut-out hollow pelvis holes for authentic skeleton detail
    ctx.fillStyle = suitBase;
    ctx.fillRect(22, 11, 4, 3);
    ctx.fillRect(38, 11, 4, 3);
    // Center pubis diamond
    ctx.fillStyle = boneWhite;
    ctx.fillRect(28, 15, 8, 5);
    // Back sacrum bone
    ctx.fillRect(0, 7, 5, 11);
    ctx.fillRect(59, 7, 5, 11);
  });

  const upperArm = makePixelTex(32, 32, (ctx) => {
    paintFabricBase(ctx, 32, 32, suitBase, { folds: 5, seed: 104 });
    // Deltoid band strap
    ctx.fillStyle = suitDark;
    ctx.fillRect(0, 10, 32, 4);
    // Crisp white humerus bone + rounded ball joint at top
    ctx.fillStyle = boneWhite;
    ctx.fillRect(11, 2, 10, 6);
    paintBoneSegment(ctx, 13, 6, 6, 22, false);
    ctx.fillRect(11, 26, 10, 4);
  });

  const forearm = makePixelTex(32, 32, (ctx) => {
    paintFabricBase(ctx, 32, 32, suitBase, { folds: 4, seed: 105 });
    // Twin radius/ulna white bones
    paintBoneSegment(ctx, 9, 2, 5, 18, false);
    paintBoneSegment(ctx, 18, 2, 5, 18, false);
    // Dark tactical wrist cuff + glowing cyan comm screen hint
    ctx.fillStyle = '#1f232a';
    ctx.fillRect(0, 21, 32, 11);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(11, 22, 10, 5);
    ctx.fillStyle = cyanGlow;
    ctx.fillRect(12, 23, 8, 3);
    ctx.fillStyle = '#e5e7eb'; // glove knuckle bone stripes
    for (let kx = 8; kx <= 22; kx += 4) ctx.fillRect(kx, 29, 2, 3);
  });

  const makeThigh = (isLeft: boolean) =>
    makePixelTex(32, 32, (ctx) => {
      paintFabricBase(ctx, 32, 32, suitBase, { folds: 6, seed: isLeft ? 106 : 107 });
      // White painted femur bone down outer thigh
      ctx.fillStyle = boneWhite;
      ctx.fillRect(11, 2, 10, 5);
      paintBoneSegment(ctx, 13, 5, 6, 22, false);
      ctx.fillRect(11, 25, 10, 5);
      if (isLeft) {
        // Stitched repair patch on left thigh (matches reference image!)
        ctx.fillStyle = '#31353c';
        ctx.fillRect(4, 15, 7, 8);
        ctx.fillStyle = '#1c1f24';
        ctx.fillRect(4, 15, 7, 1);
        ctx.fillRect(4, 22, 7, 1);
        ctx.fillRect(4, 15, 1, 8);
        ctx.fillRect(10, 15, 1, 8);
      } else {
        // Tactical thigh strap on right leg
        ctx.fillStyle = '#20242c';
        ctx.fillRect(0, 10, 32, 4);
      }
    });

  const makeCalf = () =>
    makePixelTex(32, 32, (ctx) => {
      paintFabricBase(ctx, 32, 32, suitBase, { folds: 4, seed: 108 });
      // Armored dark shin guard panel with crisp white tibia bone
      ctx.fillStyle = '#232833';
      ctx.fillRect(6, 0, 20, 22);
      ctx.fillStyle = boneWhite;
      ctx.fillRect(11, 1, 10, 4);
      paintBoneSegment(ctx, 13, 4, 6, 17, false);
      // Heavy dark tactical boots + grey buckle strap + tread
      ctx.fillStyle = '#181b22';
      ctx.fillRect(0, 21, 32, 11);
      ctx.fillStyle = '#475569';
      ctx.fillRect(6, 22, 20, 3);
      ctx.fillStyle = '#0c0e12';
      ctx.fillRect(0, 29, 32, 3);
    });

  return {
    head,
    torso,
    pelvis,
    upperArm,
    forearm,
    thighR: makeThigh(false),
    thighL: makeThigh(true),
    calfR: makeCalf(),
    calfL: makeCalf(),
  };
}

/** Paint The Brat (Hotdog mascot) textures matching image_e6156411.png. */
function buildTheBratTextures(): SkinTextureSet {
  const red = '#c94333';
  const jeans = '#464a52';
  const head = makePixelTex(64, 48, (ctx) => {
    paintSkinBody(ctx, 64, 48, red, false);
    ctx.fillStyle = '#e06753';
    ctx.fillRect(24, 6, 16, 20);
    // Happy wide cartoon open smile under sunglasses
    ctx.fillStyle = '#181111';
    ctx.fillRect(26, 29, 12, 6);
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(28, 33, 8, 2);
    // Subtle dark cap rim shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(0, 0, 64, 9);
  });
  const torso = makePixelTex(64, 48, (ctx) => {
    paintSkinBody(ctx, 64, 48, red, false);
    ctx.fillStyle = '#de614e';
    ctx.fillRect(26, 4, 12, 38);
    // Mustard shine shadow backing
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(22, 10, 20, 30);
    ctx.fillStyle = '#c94333';
    ctx.fillRect(23, 10, 18, 28);
    // Dark waist belt shadow
    ctx.fillStyle = '#1b1d22';
    ctx.fillRect(0, 44, 64, 4);
  });
  const pelvis = makePixelTex(64, 24, (ctx) => {
    paintFabricBase(ctx, 64, 24, jeans, { folds: 6, seed: 201 });
    ctx.fillStyle = '#181b20';
    ctx.fillRect(0, 0, 64, 5);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(29, 1, 6, 4);
    // Jean pockets & contrast stitching
    ctx.fillStyle = '#2d3138';
    ctx.fillRect(19, 8, 8, 1);
    ctx.fillRect(37, 8, 8, 1);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(31, 6, 2, 16);
  });
  const upperArm = makePixelTex(32, 32, (ctx) => {
    paintSkinBody(ctx, 32, 32, red, true);
    // Slight sausage casing highlight
    ctx.fillStyle = 'rgba(255,220,200,0.22)';
    ctx.fillRect(13, 2, 4, 28);
  });
  const forearm = makePixelTex(32, 32, (ctx) => {
    paintSkinBody(ctx, 32, 32, red, false);
    // Matte black wristwatch on forearm
    ctx.fillStyle = '#17191d';
    ctx.fillRect(0, 20, 32, 6);
    ctx.fillStyle = '#475569';
    ctx.fillRect(12, 20, 8, 6);
  });
  const thigh = makePixelTex(32, 32, (ctx) => {
    paintFabricBase(ctx, 32, 32, jeans, { folds: 7, seed: 202 });
    // Worn denim highlight down front thigh
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(11, 4, 10, 24);
  });
  const calf = makePixelTex(32, 32, (ctx) => {
    paintFabricBase(ctx, 32, 32, jeans, { folds: 5, seed: 203 });
    // Rolled denim cuff + black & white high-top sneakers
    ctx.fillStyle = '#5c616b';
    ctx.fillRect(0, 18, 32, 3);
    ctx.fillStyle = '#1a1c22';
    ctx.fillRect(0, 21, 32, 8);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 29, 32, 3);
  });
  return { head, torso, pelvis, upperArm, forearm, thighR: thigh, thighL: thigh, calfR: calf, calfL: calf };
}

/** Paint Chun-Li textures faithfully matching image_05fafb9e.png. */
function buildChunLiTextures(): SkinTextureSet {
  const blue = '#1250a8';
  const blueDark = '#0b3473';
  const gold = '#e5bd4b';
  const goldHi = '#fef08a';
  const skin = '#e9baa0';

  const head = makePixelTex(64, 48, (ctx) => {
    paintRealisticFace(ctx, {
      skinHex: skin,
      hairHex: '#3e2618',
      browHex: '#2a160c',
      irisHex: '#4b2d1b',
      lipHex: '#b95a50',
      blushHex: '#d98476',
      expression: 'neutral',
      eyeliner: true,
      lashes: true,
      makeup: true,
      crownH: 10,
      wrapSides: true,
    });
    // Soft wispy dark-brown bangs framing forehead
    ctx.fillStyle = '#2d1910';
    for (const bx of [20, 23, 27, 34, 38, 42]) {
      ctx.fillRect(bx, 9, 2, 4 + ((bx * 3) % 2));
    }
  });

  const torso = makePixelTex(64, 48, (ctx) => {
    paintFabricBase(ctx, 64, 48, blue, { folds: 5, seed: 301, dither: 0.025 });
    // Bare athletic shoulders/back upper cut
    ctx.fillStyle = skin;
    ctx.fillRect(10, 0, 11, 14);
    ctx.fillRect(43, 0, 11, 14);
    ctx.fillRect(0, 0, 6, 9);
    ctx.fillRect(58, 0, 6, 9);
    // Crisp high Mandarin collar with white inner trim + gold edge
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(23, 0, 18, 2);
    ctx.fillStyle = blue;
    ctx.fillRect(24, 2, 16, 5);
    ctx.fillStyle = gold;
    ctx.fillRect(22, 1, 20, 1);
    ctx.fillRect(21, 2, 2, 14);
    ctx.fillRect(41, 2, 2, 14);
    // Center royal blue chest bodice + iconic swirling gold embroidery arc
    ctx.fillStyle = gold;
    ctx.fillRect(31, 6, 2, 28);
    // Bold sweeping gold curved crest arcs on chest (matches image_f0b6c28d.png!)
    ctx.fillRect(25, 10, 4, 2);
    ctx.fillRect(22, 12, 3, 9);
    ctx.fillRect(25, 21, 5, 2);
    ctx.fillRect(35, 10, 4, 2);
    ctx.fillRect(39, 12, 3, 9);
    ctx.fillRect(34, 21, 5, 2);
    ctx.fillStyle = goldHi;
    ctx.fillRect(22, 13, 1, 7);
    ctx.fillRect(41, 13, 1, 7);
    // Gold qipao cropped hem & dark navy fitted bodysuit waist below
    ctx.fillStyle = blueDark;
    ctx.fillRect(0, 32, 64, 16);
    ctx.fillStyle = gold;
    ctx.fillRect(16, 31, 32, 3);
    ctx.fillStyle = goldHi;
    ctx.fillRect(16, 31, 32, 1);
    // Twin outer racing stripes starting along waist into hips
    ctx.fillRect(13, 34, 2, 14);
    ctx.fillRect(16, 34, 2, 14);
    ctx.fillRect(46, 34, 2, 14);
    ctx.fillRect(49, 34, 2, 14);
  });

  const pelvis = makePixelTex(64, 24, (ctx) => {
    paintFabricBase(ctx, 64, 24, blueDark, { folds: 5, seed: 302 });
    ctx.fillStyle = gold;
    // Bold twin gold athletic stripes down outer hips
    ctx.fillRect(14, 0, 2, 24);
    ctx.fillRect(17, 0, 2, 24);
    ctx.fillRect(45, 0, 2, 24);
    ctx.fillRect(48, 0, 2, 24);
    ctx.fillRect(0, 0, 64, 2);
  });

  const upperArm = makePixelTex(32, 32, (ctx) => paintSkinBody(ctx, 32, 32, skin, true));
  const forearm = makePixelTex(32, 32, (ctx) => {
    paintSkinBody(ctx, 32, 32, skin, false);
    // Black leather spiked bracelet cuff at wrist
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 20, 32, 9);
    ctx.fillStyle = '#cbd5e1';
    for (const sx of [4, 12, 20, 28]) ctx.fillRect(sx, 23, 3, 3);
  });

  const makeThigh = (isLeft: boolean) =>
    makePixelTex(32, 32, (ctx) => {
      paintFabricBase(ctx, 32, 32, blueDark, { folds: 5, seed: isLeft ? 303 : 304 });
      // Twin crisp metallic gold stripes running down outer thigh
      const sx = isLeft ? 21 : 6;
      ctx.fillStyle = gold;
      ctx.fillRect(sx, 0, 2, 32);
      ctx.fillRect(sx + 4, 0, 2, 32);
      ctx.fillStyle = goldHi;
      ctx.fillRect(sx, 0, 1, 32);
    });

  const makeCalf = (isLeft: boolean) =>
    makePixelTex(32, 32, (ctx) => {
      paintFabricBase(ctx, 32, 32, blueDark, { folds: 4, seed: isLeft ? 305 : 306 });
      const sx = isLeft ? 21 : 6;
      ctx.fillStyle = gold;
      ctx.fillRect(sx, 0, 2, 20);
      ctx.fillRect(sx + 4, 0, 2, 20);
      // Iconic blue & gold athletic martial-arts sneakers!
      ctx.fillStyle = '#1e66bd';
      ctx.fillRect(0, 19, 32, 13);
      ctx.fillStyle = gold;
      ctx.fillRect(0, 19, 32, 2);
      ctx.fillRect(0, 28, 32, 4);
      ctx.fillRect(10, 21, 2, 7);
      ctx.fillRect(20, 21, 2, 7);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(13, 21, 6, 4);
    });

  return {
    head,
    torso,
    pelvis,
    upperArm,
    forearm,
    thighR: makeThigh(false),
    thighL: makeThigh(true),
    calfR: makeCalf(false),
    calfL: makeCalf(true),
  };
}

/** Paint Blue Team Leader textures faithfully matching image_41c9edf6.png. */
function buildBlueTeamLeaderTextures(): SkinTextureSet {
  const skin = '#b97a54';
  const whiteTank = '#f4f6fa';
  const royalBlue = '#2563eb';
  const pants = '#2b3440';

  const head = makePixelTex(64, 48, (ctx) => {
    paintRealisticFace(ctx, {
      skinHex: skin,
      hairHex: '#1c1816',
      browHex: '#1a1512',
      irisHex: '#462b1b',
      lipHex: '#8d4c3b',
      blushHex: '#c8725d',
      expression: 'smile',
      eyeliner: true,
      lashes: true,
      crownH: 9,
      wrapSides: true,
    });
    // Royal-blue ribbed knit beanie crown preview on texture top
    paintFabricBase(ctx, 64, 12, royalBlue, { rib: true, knit: true, seed: 401 });
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 9, 64, 3);
    // Dark side-swept bangs framing outer temples (clear of both eyes!)
    ctx.fillStyle = '#1b1714';
    ctx.fillRect(40, 10, 4, 6);
    ctx.fillRect(42, 15, 3, 6);
    ctx.fillRect(19, 10, 4, 6);
  });

  const torso = makePixelTex(64, 48, (ctx) => {
    // Crisp ribbed white knit tank top!
    paintFabricBase(ctx, 64, 48, whiteTank, { rib: true, knit: true, folds: 6, seed: 402, dither: 0.03 });
    // Bare tan shoulders, upper neck scoop & arm holes
    ctx.fillStyle = skin;
    ctx.fillRect(11, 0, 9, 14);
    ctx.fillRect(44, 0, 9, 14);
    ctx.fillRect(24, 0, 16, 6);
    ctx.fillRect(0, 0, 5, 8);
    ctx.fillRect(59, 0, 5, 8);
    // Tank top grey/white ribbed neckline trim
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(23, 5, 18, 2);
    // Signature royal-blue diagonal racing stripe along left torso side!
    ctx.fillStyle = royalBlue;
    for (let y = 2; y < 44; y++) {
      const sx = 41 + Math.floor((y - 2) * 0.08);
      ctx.fillRect(sx, y, 5, 1);
    }
    ctx.fillStyle = '#60a5fa';
    for (let y = 2; y < 44; y++) {
      const sx = 41 + Math.floor((y - 2) * 0.08);
      ctx.fillRect(sx, y, 1, 1);
    }
    // Camo backpack straps + bright yellow buckles
    ctx.fillStyle = '#383d2e';
    ctx.fillRect(19, 2, 4, 24);
    ctx.fillRect(41, 2, 4, 24);
    ctx.fillStyle = '#585c42';
    ctx.fillRect(20, 6, 2, 4);
    ctx.fillRect(42, 10, 2, 4);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(19, 15, 4, 3);
    ctx.fillRect(41, 15, 4, 3);
    // Dark tactical belt at waist hem
    ctx.fillStyle = '#1f232a';
    ctx.fillRect(0, 42, 64, 6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(29, 43, 6, 4);
  });

  const pelvis = makePixelTex(64, 24, (ctx) => {
    paintFabricBase(ctx, 64, 24, pants, { folds: 6, seed: 403 });
    ctx.fillStyle = '#1b1e24';
    ctx.fillRect(0, 0, 64, 4);
    ctx.fillStyle = royalBlue;
    ctx.fillRect(14, 6, 3, 18);
    ctx.fillRect(47, 6, 3, 18);
  });

  const upperArm = makePixelTex(32, 32, (ctx) => {
    paintSkinBody(ctx, 32, 32, skin, true);
    // Dark arm tattoo silhouette on right shoulder (matches reference image!)
    ctx.fillStyle = '#1f2937';
    ctx.globalAlpha = 0.72;
    ctx.fillRect(13, 8, 5, 2);
    ctx.fillRect(12, 10, 7, 3);
    ctx.fillRect(14, 13, 3, 5);
    ctx.globalAlpha = 1;
  });

  const forearm = makePixelTex(32, 32, (ctx) => {
    paintSkinBody(ctx, 32, 32, skin, false);
    ctx.fillStyle = '#1e242c';
    ctx.fillRect(0, 20, 32, 12);
    ctx.fillStyle = royalBlue;
    ctx.fillRect(0, 20, 32, 2);
  });

  const thigh = makePixelTex(32, 32, (ctx) => {
    paintFabricBase(ctx, 32, 32, pants, { folds: 6, seed: 404 });
    ctx.fillStyle = '#1c2026';
    ctx.fillRect(0, 12, 32, 3);
  });

  const calf = makePixelTex(32, 32, (ctx) => {
    paintFabricBase(ctx, 32, 32, pants, { folds: 4, seed: 405 });
    ctx.fillStyle = '#1f2329';
    ctx.fillRect(0, 19, 32, 13);
    ctx.fillStyle = royalBlue;
    ctx.fillRect(0, 19, 32, 3);
    ctx.fillStyle = '#475569';
    ctx.fillRect(12, 23, 8, 2);
    ctx.fillRect(12, 27, 8, 2);
  });

  return { head, torso, pelvis, upperArm, forearm, thighR: thigh, thighL: thigh, calfR: calf, calfL: calf };
}

/** Paint Renegade Raider textures. */
function buildRenegadeRaiderTextures(): SkinTextureSet {
  const skin = '#c99371';
  const leather = '#6d5740';
  const pants = '#4b5142';
  const head = makePixelTex(64, 48, (ctx) => {
    paintRealisticFace(ctx, {
      skinHex: skin,
      hairHex: '#38251a',
      browHex: '#2b1b12',
      irisHex: '#3b4a34',
      lipHex: '#945349',
      expression: 'smirk',
      freckles: true,
      cheekScarLeft: true,
      crownH: 10,
      wrapSides: true,
    });
    // Leather pilot cap edge & goggle strap shadow
    ctx.fillStyle = '#473322';
    ctx.fillRect(0, 0, 64, 11);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(18, 8, 28, 3);
  });
  const torso = makePixelTex(64, 48, (ctx) => {
    paintFabricBase(ctx, 64, 48, leather, { folds: 8, seed: 501 });
    // Desert olive neck scarf
    ctx.fillStyle = '#5c664a';
    ctx.fillRect(18, 0, 28, 11);
    ctx.fillStyle = '#3f4732';
    ctx.fillRect(22, 6, 20, 4);
    // Scavenger stitched harness & metal buckles
    ctx.fillStyle = '#2d231b';
    ctx.fillRect(19, 8, 4, 34);
    ctx.fillRect(41, 8, 4, 34);
    ctx.fillRect(20, 28, 24, 5);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(20, 18, 3, 3);
    ctx.fillRect(41, 18, 3, 3);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(29, 29, 6, 3);
    // Checkered shirt cuff peek
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 42, 64, 6);
  });
  const pelvis = makePixelTex(64, 24, (ctx) => {
    paintFabricBase(ctx, 64, 24, pants, { folds: 6, seed: 502 });
    ctx.fillStyle = '#2d2219';
    ctx.fillRect(0, 0, 64, 5);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(29, 1, 6, 4);
  });
  const upperArm = makePixelTex(32, 32, (ctx) => {
    paintSkinBody(ctx, 32, 32, skin, false);
    // Wrapped leather armlet & red bandana strip
    ctx.fillStyle = '#8b2929';
    ctx.fillRect(0, 8, 32, 5);
    ctx.fillStyle = '#5c412c';
    ctx.fillRect(0, 16, 32, 4);
  });
  const forearm = makePixelTex(32, 32, (ctx) => {
    paintSkinBody(ctx, 32, 32, skin, false);
    ctx.fillStyle = '#3b2b1e';
    ctx.fillRect(0, 18, 32, 14);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(0, 19, 32, 2);
  });
  const thigh = makePixelTex(32, 32, (ctx) => {
    paintFabricBase(ctx, 32, 32, pants, { folds: 7, seed: 503 });
    ctx.fillStyle = '#383e32';
    ctx.fillRect(4, 10, 12, 10); // cargo pocket
    ctx.fillStyle = '#2b2017';
    ctx.fillRect(0, 19, 32, 3);
  });
  const calf = makePixelTex(32, 32, (ctx) => {
    paintFabricBase(ctx, 32, 32, pants, { folds: 4, seed: 504 });
    ctx.fillStyle = '#2a221c';
    ctx.fillRect(0, 18, 32, 14);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(0, 19, 32, 2);
  });
  return { head, torso, pelvis, upperArm, forearm, thighR: thigh, thighL: thigh, calfR: calf, calfL: calf };
}

/** Paint Midas (Golden Touch) textures. */
function buildMidasTextures(): SkinTextureSet {
  const skin = '#e5ddd5'; // Pale alabaster porcelain skin matching image_72d69b7c.png
  const vest = '#22252c';
  const shirt = '#f1f5f9';
  const gold = '#e8c13b';
  const goldHi = '#fef08a';
  const goldDark = '#9a6e14';

  const head = makePixelTex(64, 48, (ctx) => {
    paintRealisticFace(ctx, {
      skinHex: skin,
      hairHex: '#241e1a',
      browHex: '#1f1814',
      irisHex: '#f5c518', // Glowing golden LEFT eye
      irisRightHex: '#7f94a3', // Pale grey-blue scarred RIGHT eye
      lipHex: '#a3807c',
      expression: 'smirk',
      eyeScarRight: true,
      crownH: 10,
      wrapSides: true,
    });
    // Neck tattoo band sneaking up chin seam
    ctx.fillStyle = '#3e3934';
    for (let tx = 20; tx < 44; tx += 3) {
      ctx.fillRect(tx, 43, 2, 4);
    }
    // Swept dark hair shine
    ctx.fillStyle = '#473c33';
    ctx.fillRect(25, 2, 14, 2);
  });
  const torso = makePixelTex(64, 48, (ctx) => {
    // Crisp white dress shirt underneath charcoal fitted waistcoat vest
    paintFabricBase(ctx, 64, 48, vest, { folds: 5, seed: 601, dither: 0.028 });
    // White collared shirt V & rolled short shoulder openings
    ctx.fillStyle = shirt;
    ctx.fillRect(23, 0, 18, 22);
    ctx.fillRect(10, 0, 10, 16);
    ctx.fillRect(44, 0, 10, 16);
    ctx.fillRect(0, 0, 6, 12);
    ctx.fillRect(58, 0, 6, 12);
    // Tattooed pale neck collar opening
    ctx.fillStyle = skin;
    ctx.fillRect(27, 0, 10, 6);
    ctx.fillStyle = '#3e3934';
    ctx.fillRect(28, 2, 2, 4);
    ctx.fillRect(32, 1, 2, 4);
    ctx.fillRect(35, 3, 2, 3);
    // Slim black necktie + silver tie bar
    ctx.fillStyle = '#121418';
    ctx.fillRect(30, 5, 4, 18);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(30, 13, 4, 2);
    // Tailored waistcoat V lapels & buttons
    ctx.fillStyle = '#16181e';
    ctx.fillRect(21, 0, 4, 23);
    ctx.fillRect(39, 0, 4, 23);
    ctx.fillStyle = '#475569';
    for (const by of [25, 31, 37]) {
      ctx.fillRect(31, by, 2, 2);
    }
    // Black leather double shoulder-holster straps holding gold pistols under arms
    ctx.fillStyle = '#14161a';
    ctx.fillRect(16, 4, 4, 28);
    ctx.fillRect(44, 4, 4, 28);
    ctx.fillStyle = gold;
    ctx.fillRect(13, 18, 6, 4); // Gold pistol grips peeking under arms!
    ctx.fillRect(45, 18, 6, 4);
    // Tailored pointed vest hem & grey-silver waist chain
    ctx.fillStyle = '#181a20';
    ctx.fillRect(0, 43, 64, 5);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(36, 42, 10, 2);
  });
  const pelvis = makePixelTex(64, 24, (ctx) => {
    paintFabricBase(ctx, 64, 24, '#181a20', { folds: 4, seed: 602 });
    ctx.fillStyle = '#101216';
    ctx.fillRect(0, 0, 64, 4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(29, 0, 6, 4);
  });
  const upperArm = makePixelTex(32, 32, (ctx) => {
    // Crisp white rolled short-sleeve dress shirt on top, pale tattooed arm below!
    paintFabricBase(ctx, 32, 32, shirt, { folds: 3, seed: 603 });
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 14, 32, 3);
    ctx.save();
    ctx.translate(0, 17);
    paintSkinBody(ctx, 32, 15, skin, false);
    // Black/gold tattoo silhouettes on pale upper arm
    ctx.fillStyle = '#2d2926';
    ctx.fillRect(10, 2, 5, 6);
    ctx.fillRect(19, 4, 4, 7);
    ctx.fillStyle = gold;
    ctx.fillRect(14, 8, 4, 4);
    ctx.restore();
  });
  const forearm = makePixelTex(32, 32, (ctx) => {
    // Pale tattooed forearm transitioning into gleaming GOLD touch wrist & hands
    paintSkinBody(ctx, 32, 32, skin, false);
    ctx.fillStyle = '#312c28';
    ctx.fillRect(6, 2, 8, 8);
    ctx.fillRect(18, 4, 7, 9);
    ctx.fillStyle = gold;
    ctx.fillRect(8, 12, 6, 4);
    ctx.fillRect(18, 13, 6, 5);
    ctx.save();
    ctx.translate(0, 18);
    paintArmorBase(ctx, 32, 14, gold, 605);
    ctx.fillStyle = goldHi;
    ctx.fillRect(10, 1, 7, 12);
    ctx.fillStyle = goldDark;
    ctx.fillRect(22, 0, 5, 14);
    ctx.restore();
  });
  const thigh = makePixelTex(32, 32, (ctx) => {
    paintFabricBase(ctx, 32, 32, '#181a20', { folds: 5, seed: 606 });
    ctx.fillStyle = '#272a33';
    ctx.fillRect(14, 0, 2, 32); // crisp pressed dress-pant crease
  });
  const calf = makePixelTex(32, 32, (ctx) => {
    paintFabricBase(ctx, 32, 32, '#181a20', { folds: 4, seed: 607 });
    ctx.fillStyle = '#0f1014';
    ctx.fillRect(0, 20, 32, 12);
    ctx.fillStyle = '#475569';
    ctx.fillRect(12, 22, 8, 2);
  });
  return { head, torso, pelvis, upperArm, forearm, thighR: thigh, thighL: thigh, calfR: calf, calfL: calf };
}

/** Paint Meowscles (Massively Buff Calico Cat) textures with clear emerald eyes. */
function buildMeowsclesTextures(): SkinTextureSet {
  const white = '#f4f0e8';
  const ginger = '#d97724';
  const charcoal = '#2a2622';
  const jeans = '#2f3d4f';

  const head = makePixelTex(64, 48, (ctx) => {
    paintSkinBody(ctx, 64, 48, white, false);
    // Clean calico tabby patches strictly on outer back/sides & high crown — leaving face 100% pure white!
    ctx.fillStyle = charcoal;
    ctx.fillRect(0, 0, 17, 15);
    ctx.fillRect(0, 12, 12, 14);
    ctx.fillStyle = ginger;
    ctx.fillRect(47, 0, 17, 15);
    ctx.fillRect(52, 12, 12, 14);
    // Expressive bright emerald-green cat eyes
    for (const ex of [21, 35]) {
      ctx.fillStyle = '#141210';
      ctx.fillRect(ex - 1, 16, 10, 7);
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(ex, 17, 8, 5);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ex + 2, 17, 4, 5);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(ex + 3, 17, 2, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex + 2, 17, 1, 2);
    }
    // Pink triangle nose + crisp cat smile & whiskers
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(29, 26, 6, 4);
    ctx.fillStyle = '#261e1a';
    ctx.fillRect(31, 30, 2, 3);
    ctx.fillRect(26, 33, 5, 1);
    ctx.fillRect(33, 33, 5, 1);
    ctx.fillRect(18, 28, 6, 1);
    ctx.fillRect(18, 30, 5, 1);
    ctx.fillRect(40, 28, 6, 1);
    ctx.fillRect(41, 30, 5, 1);
    applyPs1Dither(ctx, 64, 48, 0.025, 701);
  });
  const torso = makePixelTex(64, 48, (ctx) => {
    paintSkinBody(ctx, 64, 48, white, true);
    // Bold calico fur patches on buff pecs & back
    ctx.fillStyle = ginger;
    ctx.fillRect(8, 2, 14, 16);
    ctx.fillRect(46, 20, 14, 16);
    ctx.fillStyle = charcoal;
    ctx.fillRect(40, 0, 16, 14);
    ctx.fillRect(4, 22, 13, 16);
    // Shredded 6-pack ab definition shadows
    ctx.fillStyle = '#c9c0b2';
    ctx.fillRect(24, 17, 16, 2);
    ctx.fillRect(31, 18, 2, 22);
    ctx.fillRect(25, 24, 14, 2);
    ctx.fillRect(25, 31, 14, 2);
    // Red collar strap with shiny gold buckle
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(14, 0, 36, 5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(30, 1, 4, 5);
    // Blue jean waistband
    ctx.fillStyle = jeans;
    ctx.fillRect(0, 42, 64, 6);
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, 41, 64, 3);
  });
  const pelvis = makePixelTex(64, 24, (ctx) => {
    paintFabricBase(ctx, 64, 24, jeans, { folds: 6, seed: 702 });
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, 0, 64, 4);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(29, 0, 6, 4);
  });
  const upperArm = makePixelTex(32, 32, (ctx) => {
    paintSkinBody(ctx, 32, 32, white, true);
    ctx.fillStyle = ginger;
    ctx.fillRect(0, 0, 16, 14);
    ctx.fillStyle = charcoal;
    ctx.fillRect(18, 12, 14, 12);
  });
  const forearm = makePixelTex(32, 32, (ctx) => {
    paintSkinBody(ctx, 32, 32, white, true);
    ctx.fillStyle = '#272420';
    ctx.fillRect(0, 20, 32, 8);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 22, 32, 2);
  });
  const thigh = makePixelTex(32, 32, (ctx) => {
    paintFabricBase(ctx, 32, 32, jeans, { folds: 7, seed: 703 });
  });
  const calf = makePixelTex(32, 32, (ctx) => {
    paintFabricBase(ctx, 32, 32, jeans, { folds: 4, seed: 704 });
    ctx.fillStyle = '#1d2026';
    ctx.fillRect(0, 19, 32, 13);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, 22, 32, 2);
  });
  return { head, torso, pelvis, upperArm, forearm, thighR: thigh, thighL: thigh, calfR: calf, calfL: calf };
}

/**
 * Generates or retrieves cached 2x-density late-PS1 realistic procedural textures for all 32 skins.
 */
export function getSkinTextures(skinId: SkinId): SkinTextureSet {
  const cached = skinTexCache.get(skinId);
  if (cached) return cached;

  let texSet: SkinTextureSet;
  if (skinId === 'skull') {
    texSet = buildSkullTrooperTextures();
  } else if (skinId === 'the_brat') {
    texSet = buildTheBratTextures();
  } else if (skinId === 'chun_li') {
    texSet = buildChunLiTextures();
  } else if (skinId === 'blue_team_leader') {
    texSet = buildBlueTeamLeaderTextures();
  } else if (skinId === 'renegade_raider') {
    texSet = buildRenegadeRaiderTextures();
  } else if (skinId === 'midas') {
    texSet = buildMidasTextures();
  } else if (skinId === 'meowscles') {
    texSet = buildMeowsclesTextures();
  } else {
    texSet = buildClassicRevampedTextures(skinId);
  }

  skinTexCache.set(skinId, texSet);
  return texSet;
}

/** Complete 64x48 / 64x24 / 32x32 late-PS1 realistic overhaul for all 25 other existing skins. */
function buildClassicRevampedTextures(skinId: SkinId): SkinTextureSet {
  const skin = SKINS.find((s) => s.id === skinId) ?? SKINS[0];

  const head = makePixelTex(64, 48, (ctx) => {
    if (skinId === 'raven') {
      paintFabricBase(ctx, 64, 48, '#0c0d14', { folds: 6, seed: 12 });
      ctx.fillStyle = '#252636';
      ctx.fillRect(0, 0, 64, 10);
      ctx.fillRect(0, 0, 17, 48);
      ctx.fillRect(47, 0, 17, 48);
      // Glowing magenta Nevermore eyes inside cowl shadow
      for (const ex of [23, 35]) {
        ctx.fillStyle = '#a21caf';
        ctx.fillRect(ex - 1, 17, 8, 5);
        ctx.fillStyle = '#f0abfc';
        ctx.fillRect(ex + 1, 18, 4, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ex + 2, 19, 2, 1);
      }
      return;
    }

    if (skinId === 'cuddle') {
      paintFabricBase(ctx, 64, 48, '#db4b7c', { folds: 5, seed: 13 });
      ctx.fillStyle = '#be3463';
      ctx.fillRect(0, 0, 15, 48);
      ctx.fillRect(49, 0, 15, 48);
      // Plush stitching & realistic shiny glass mascot eyes
      ctx.fillStyle = '#4c0519';
      ctx.fillRect(22, 13, 8, 2);
      ctx.fillRect(34, 13, 8, 2);
      for (const ex of [23, 35]) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ex, 16, 6, 5);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(ex + 1, 16, 4, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ex + 2, 17, 1, 1);
      }
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(24, 24, 16, 16);
      ctx.fillStyle = '#111827';
      ctx.fillRect(30, 26, 4, 4);
      ctx.fillRect(28, 34, 8, 2);
      return;
    }

    if (skinId === 'black_knight') {
      paintArmorBase(ctx, 64, 48, '#1b1e26', 14);
      ctx.fillStyle = '#333946';
      ctx.fillRect(0, 10, 64, 4);
      // T-visor slit + glowing crimson eyes
      ctx.fillStyle = '#07080b';
      ctx.fillRect(20, 16, 24, 6);
      ctx.fillRect(30, 16, 4, 20);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(23, 18, 5, 3);
      ctx.fillRect(36, 18, 5, 3);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(24, 19, 2, 1);
      ctx.fillRect(37, 19, 2, 1);
      // Breather vents
      ctx.fillStyle = '#090a0d';
      for (const vx of [22, 26, 36, 40]) ctx.fillRect(vx, 31, 2, 8);
      return;
    }

    if (skinId === 'omega') {
      paintArmorBase(ctx, 64, 48, '#101218', 15);
      ctx.fillStyle = '#242936';
      ctx.fillRect(0, 0, 64, 10);
      ctx.fillRect(0, 36, 64, 12);
      // Glowing neon orange visor
      ctx.fillStyle = '#c2410c';
      ctx.fillRect(18, 17, 28, 6);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(20, 18, 24, 4);
      ctx.fillStyle = '#ffedd5';
      ctx.fillRect(25, 19, 14, 2);
      return;
    }

    if (skinId === 'tomatohead') {
      paintSkinBody(ctx, 64, 48, '#e03e1a', false);
      ctx.fillStyle = '#b92b10';
      for (const lx of [6, 20, 40, 54]) ctx.fillRect(lx, 0, 4, 48);
      ctx.fillStyle = '#ff7b4a';
      ctx.fillRect(24, 6, 16, 8);
      applyPs1Dither(ctx, 64, 48, 0.03, 16);
      return;
    }

    if (skinId === 'drift') {
      paintArmorBase(ctx, 64, 48, '#f1f5f9', 17);
      // Golden hair edge peeking at crown
      paintHairWrap(ctx, 64, 48, '#facc15', { sides: true, crownH: 7 });
      // Gold forehead diamond crest
      ctx.fillStyle = '#d97706';
      ctx.fillRect(30, 7, 4, 6);
      ctx.fillRect(28, 9, 8, 2);
      // Slanted fox mask eyes + amber glow
      for (const ex of [21, 35]) {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(ex, 16, 8, 4);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(ex + 3, 17, 2, 2);
      }
      // Sweeping magenta cheek markings
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(14, 23, 9, 3);
      ctx.fillRect(41, 23, 9, 3);
      ctx.fillRect(18, 28, 7, 2);
      ctx.fillRect(39, 28, 7, 2);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(30, 32, 4, 4);
      return;
    }

    if (skinId === 'fishstick') {
      paintSkinBody(ctx, 64, 48, '#eb5e1e', false);
      ctx.fillStyle = '#ff9c42';
      ctx.fillRect(22, 12, 20, 14);
      ctx.fillStyle = '#c84214';
      ctx.fillRect(0, 36, 64, 12);
      return;
    }

    if (skinId === 'peely') {
      ctx.fillStyle = '#f5cd1e';
      ctx.fillRect(0, 0, 64, 48);
      applyPs1Dither(ctx, 64, 48, 0.03, 18);
      return;
    }

    if (skinId === 'beef_boss') {
      ctx.fillStyle = '#d99245';
      ctx.fillRect(0, 0, 64, 48);
      ctx.fillStyle = '#fef3c7';
      for (const [sx, sy] of [[12, 8], [28, 6], [44, 10], [20, 14], [40, 16]]) ctx.fillRect(sx, sy, 4, 2);
      applyPs1Dither(ctx, 64, 48, 0.035, 19);
      return;
    }

    if (skinId === 'marshmello') {
      paintArmorBase(ctx, 64, 48, '#f8fafc', 20);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(22, 14, 6, 8);
      ctx.fillRect(36, 14, 6, 8);
      ctx.fillRect(24, 30, 16, 4);
      return;
    }

    if (skinId === 'master_chief') {
      paintArmorBase(ctx, 64, 48, '#4d5e3c', 21);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(20, 14, 24, 12);
      ctx.fillStyle = '#1f2428';
      ctx.fillRect(24, 32, 16, 10);
      return;
    }

    if (skinId === 'peter_griffin') {
      paintRealisticFace(ctx, {
        skinHex: '#f5c1a3',
        hairHex: '#7c3a1a',
        browHex: '#5c280e',
        irisHex: '#18181b',
        lipHex: '#c77d63',
        expression: 'smirk',
        crownH: 11,
        wrapSides: true,
      });
      return;
    }

    if (skinId === 'quagmire') {
      paintRealisticFace(ctx, {
        skinHex: '#f6c7a8',
        hairHex: '#111827',
        browHex: '#111827',
        irisHex: '#111827',
        lipHex: '#b45a46',
        expression: 'smile',
        crownH: 11,
        wrapSides: true,
      });
      return;
    }

    if (skinId === 'kratos') {
      paintRealisticFace(ctx, {
        skinHex: '#d8d5d0',
        browHex: '#1c1917',
        irisHex: '#3f2e1e',
        lipHex: '#947872',
        expression: 'fierce',
        spartanStripe: true,
        fullBeardHex: '#1c1917',
        wrapSides: false,
      });
      return;
    }

    if (skinId === 'reaper') {
      paintRealisticFace(ctx, {
        skinHex: '#d8a583',
        hairHex: '#141418',
        browHex: '#141110',
        irisHex: '#2e3748',
        lipHex: '#8d5347',
        expression: 'stern',
        fullBeardHex: '#221814',
        eyeScarRight: false,
        crownH: 10,
      });
      return;
    }

    if (skinId === 'assault_trooper') {
      paintRealisticFace(ctx, {
        skinHex: '#784e36',
        hairHex: '#1c1917',
        browHex: '#181512',
        irisHex: '#2c1e16',
        lipHex: '#5a3228',
        expression: 'fierce',
        goateeHex: '#1c1917',
        stubble: true,
        wrapSides: false,
      });
      // Olive combat helmet + racing stripe baked cleanly
      paintArmorBase(ctx, 64, 16, '#3a442a', 22);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(28, 0, 8, 16);
      return;
    }

    if (skinId === 'brite_bomber') {
      paintRealisticFace(ctx, {
        skinHex: '#d69e78',
        hairHex: '#ec4899',
        browHex: '#831843',
        irisHex: '#1e3a8a',
        lipHex: '#be185d',
        blushHex: '#ec4899',
        expression: 'smile',
        eyeliner: true,
        lashes: true,
        makeup: true,
        crownH: 13,
      });
      return;
    }

    if (skinId === 'bunny') {
      paintRealisticFace(ctx, {
        skinHex: '#b97b56',
        browHex: '#2b1b12',
        irisHex: '#2f1e14',
        lipHex: '#7c3f34',
        expression: 'smirk',
        eyeliner: true,
        lashes: true,
        wrapSides: false,
      });
      // Soft white bunny hood framing face
      paintFabricBase(ctx, 64, 10, '#eceff4', { folds: 3, seed: 24 });
      ctx.fillStyle = '#eceff4';
      ctx.fillRect(0, 0, 18, 48);
      ctx.fillRect(46, 0, 18, 48);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(18, 9, 28, 2);
      ctx.fillRect(18, 10, 2, 28);
      ctx.fillRect(44, 10, 2, 28);
      return;
    }

    if (skinId === 'ramirez' || skinId === 'brawler') {
      paintRealisticFace(ctx, {
        skinHex: skin.skinColor,
        hairHex: skin.hairColor,
        browHex: '#25170e',
        irisHex: '#3c2416',
        lipHex: '#8a483a',
        expression: 'stern',
        eyeliner: true,
        lashes: true,
        crownH: 10,
      });
      return;
    }

    if (skinId === 'jonesy') {
      paintRealisticFace(ctx, {
        skinHex: skin.skinColor,
        hairHex: '#e3c04d',
        browHex: '#9d7622',
        irisHex: '#2563eb',
        lipHex: '#a56754',
        expression: 'stern',
        stubble: false,
        crownH: 10,
      });
      return;
    }

    if (skinId === 'tomb_raider') {
      paintRealisticFace(ctx, {
        skinHex: skin.skinColor,
        hairHex: '#4e3322',
        browHex: '#2d1c12',
        irisHex: '#593d24',
        lipHex: '#9f5750',
        expression: 'stern',
        eyeliner: true,
        lashes: true,
        makeup: false,
        freckles: false,
        crownH: 10,
      });
      return;
    }

    if (skinId === 'leon_kennedy') {
      paintRealisticFace(ctx, {
        skinHex: skin.skinColor,
        hairHex: '#c9b078',
        browHex: '#846b3e',
        irisHex: '#3b6a96',
        lipHex: '#a66b5e',
        expression: 'stern',
        stubble: false,
        crownH: 10,
      });
      return;
    }

    if (skinId === 'claire_redfield') {
      paintRealisticFace(ctx, {
        skinHex: skin.skinColor,
        hairHex: '#6f321e',
        browHex: '#472012',
        irisHex: '#3b6e8c',
        lipHex: '#b44a4c',
        expression: 'stern',
        eyeliner: true,
        lashes: true,
        makeup: true,
        crownH: 10,
      });
      return;
    }

    // Jill Valentine RE3 Remake
    paintRealisticFace(ctx, {
      skinHex: skin.skinColor,
      hairHex: skin.hairColor,
      browHex: '#26140c',
      irisHex: '#2563eb',
      lipHex: '#b91c1c',
      expression: 'fierce',
      eyeliner: true,
      lashes: true,
      makeup: true,
      crownH: 10,
    });
  });

  const torso = makePixelTex(64, 48, (ctx) => {
    const isArmor = skinId === 'black_knight' || skinId === 'omega' || skinId === 'master_chief';
    if (isArmor) {
      paintArmorBase(ctx, 64, 48, skin.torsoColor, 31);
    } else if (skinId === 'kratos') {
      paintSkinBody(ctx, 64, 48, '#d8d5d0', true);
    } else if (skinId === 'peely') {
      ctx.fillStyle = '#f5cd1e';
      ctx.fillRect(0, 0, 64, 48);
      applyPs1Dither(ctx, 64, 48, 0.03, 32);
      return;
    } else {
      paintFabricBase(ctx, 64, 48, skin.torsoColor, {
        folds: 7,
        seed: 33,
        rib: skinId === 'ramirez' || skinId === 'brawler',
        knit: skinId === 'ramirez',
      });
    }

    if (skinId === 'ramirez' || skinId === 'brawler') {
      ctx.fillStyle = skin.skinColor;
      ctx.fillRect(12, 0, 8, 14);
      ctx.fillRect(44, 0, 8, 14);
      ctx.fillRect(26, 0, 12, 8);
      ctx.fillRect(0, 0, 6, 8);
      ctx.fillRect(58, 0, 6, 8);
      // Ribbed seam details & belt
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.fillRect(28, 12, 8, 28);
      ctx.fillStyle = skin.accentColor;
      ctx.fillRect(0, 42, 64, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(29, 43, 6, 4);
    } else if (skinId === 'assault_trooper') {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(20, 0, 24, 10);
      ctx.fillRect(24, 8, 16, 6);
      ctx.fillRect(28, 12, 8, 5);
      ctx.fillStyle = '#1f241d';
      ctx.fillRect(18, 12, 6, 30);
      ctx.fillRect(40, 12, 6, 30);
      ctx.fillRect(20, 28, 24, 6);
      ctx.fillStyle = '#0c0e11';
      ctx.fillRect(14, 6, 6, 10);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(0, 42, 64, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(28, 42, 8, 6);
    } else if (skinId === 'jonesy') {
      // Dark olive tactical vest + bare shoulders + cream neck scarf + dual belts
      ctx.fillStyle = skin.skinColor;
      ctx.fillRect(10, 0, 8, 12);
      ctx.fillRect(46, 0, 8, 12);
      ctx.fillStyle = '#d8ceb0';
      ctx.fillRect(20, 0, 24, 12);
      ctx.fillRect(24, 12, 16, 4);
      // Darker diagonal strap & vest pouches
      ctx.fillStyle = '#252e1c';
      for (let i = 0; i < 22; i++) {
        ctx.fillRect(20 + i, 8 + Math.floor(i * 1.15), 4, 3);
      }
      ctx.fillStyle = '#2e3820';
      ctx.fillRect(20, 22, 8, 11);
      ctx.fillRect(36, 22, 8, 11);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(22, 22, 4, 2);
      ctx.fillRect(38, 22, 4, 2);
      // Dual belts at waist
      ctx.fillStyle = '#403425';
      ctx.fillRect(0, 40, 64, 4);
      ctx.fillStyle = '#2a331d';
      ctx.fillRect(0, 44, 64, 4);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(28, 40, 8, 4);
      ctx.fillRect(29, 44, 6, 4);
    } else if (skinId === 'bunny') {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(14, 0, 4, 48);
      ctx.fillRect(46, 0, 4, 48);
      ctx.fillStyle = '#7c3aed';
      ctx.fillRect(0, 0, 64, 4);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(30, 4, 4, 42);
      ctx.fillStyle = '#7c3aed';
      ctx.fillRect(28, 10, 8, 4);
    } else if (skinId === 'cuddle') {
      ctx.fillStyle = '#1f2026';
      ctx.fillRect(20, 0, 4, 48);
      ctx.fillRect(40, 0, 4, 48);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(24, 8, 16, 36);
      ctx.fillRect(22, 12, 20, 26);
      // Crisp broken/classic heart emblem
      ctx.fillStyle = '#18181b';
      ctx.fillRect(26, 16, 4, 4);
      ctx.fillRect(34, 16, 4, 4);
      ctx.fillRect(26, 20, 12, 4);
      ctx.fillRect(28, 24, 8, 4);
      ctx.fillRect(30, 28, 4, 4);
    } else if (skinId === 'raven') {
      ctx.fillStyle = '#6d448f';
      ctx.fillRect(0, 0, 64, 12);
      ctx.fillStyle = '#8b5cf6';
      ctx.fillRect(20, 2, 24, 8);
      ctx.fillStyle = '#121319';
      ctx.fillRect(20, 14, 24, 28);
      ctx.fillStyle = '#4c1d95';
      ctx.fillRect(28, 16, 8, 24);
      ctx.fillRect(0, 40, 64, 8);
    } else if (skinId === 'reaper') {
      ctx.fillStyle = '#eef2f6';
      ctx.fillRect(26, 0, 12, 22);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(30, 2, 4, 24);
      ctx.fillStyle = '#27272a';
      ctx.fillRect(22, 0, 6, 48);
      ctx.fillRect(36, 0, 6, 48);
      ctx.fillStyle = '#111216';
      ctx.fillRect(30, 26, 4, 22);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(24, 14, 2, 4);
    } else if (skinId === 'black_knight') {
      ctx.fillStyle = '#2d313d';
      ctx.fillRect(20, 4, 24, 16);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(30, 0, 4, 44);
      ctx.fillRect(24, 10, 16, 4);
      ctx.fillRect(26, 18, 12, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, 40, 64, 6);
    } else if (skinId === 'tomatohead') {
      ctx.fillStyle = '#0f9b78';
      ctx.fillRect(0, 0, 64, 4);
      ctx.fillStyle = '#f1f5f9';
      for (const sx of [10, 22, 36, 48]) ctx.fillRect(sx, 4, 4, 38);
      ctx.fillStyle = '#a82f14';
      ctx.fillRect(30, 6, 2, 36);
      ctx.fillStyle = '#6b3e1f';
      ctx.fillRect(0, 40, 64, 8);
      ctx.fillStyle = '#0f9b78';
      ctx.fillRect(0, 42, 64, 2);
      ctx.fillStyle = '#6d28d9';
      ctx.fillRect(28, 40, 8, 8);
    } else if (skinId === 'brite_bomber') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(20, 8, 24, 28);
      ctx.fillRect(22, 6, 20, 32);
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(22, 10, 20, 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(22, 14, 20, 4);
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(22, 18, 20, 4);
      ctx.fillRect(28, 20, 8, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(30, 20, 4, 8);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(28, 28, 4, 4);
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(0, 42, 64, 6);
    } else if (skinId === 'drift') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(26, 0, 12, 12);
      ctx.fillRect(22, 40, 20, 8);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(30, 10, 4, 32);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(18, 0, 8, 4);
      ctx.fillRect(38, 0, 8, 4);
    } else if (skinId === 'omega') {
      ctx.fillStyle = '#222734';
      ctx.fillRect(20, 6, 24, 32);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(28, 12, 8, 10);
      ctx.fillRect(22, 26, 8, 4);
      ctx.fillRect(34, 26, 8, 4);
      ctx.fillRect(30, 32, 4, 12);
      ctx.fillRect(2, 14, 6, 20);
      ctx.fillRect(56, 14, 6, 20);
    } else if (skinId === 'fishstick') {
      ctx.fillStyle = '#4db0be';
      ctx.fillRect(20, 4, 24, 16);
      ctx.fillStyle = '#2d7682';
      ctx.fillRect(0, 34, 64, 6);
      ctx.fillRect(30, 2, 2, 38);
      ctx.fillStyle = '#d4b45c';
      for (const by of [12, 20, 28, 36]) {
        ctx.fillRect(24, by, 3, 3);
        ctx.fillRect(38, by, 3, 3);
      }
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(0, 40, 64, 8);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(28, 40, 8, 8);
    } else if (skinId === 'beef_boss') {
      ctx.fillStyle = '#4338ca';
      ctx.fillRect(0, 0, 32, 48);
      ctx.fillStyle = '#df762d';
      ctx.fillRect(0, 0, 10, 48);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(26, 0, 12, 6);
      ctx.fillStyle = '#fde68a';
      for (const [sx, sy] of [[38, 8], [44, 12], [40, 18], [48, 22], [38, 26], [44, 32]]) ctx.fillRect(sx, sy, 2, 2);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(30, 6, 4, 42);
      ctx.fillStyle = '#f8fafc';
      for (const by of [12, 18, 24, 30, 36]) ctx.fillRect(30, by, 2, 2);
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(0, 42, 64, 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(28, 42, 8, 6);
    } else if (skinId === 'marshmello') {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(20, 28, 24, 14);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(16, 0, 4, 48);
      ctx.fillRect(44, 0, 4, 48);
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(28, 12, 8, 8);
    } else if (skinId === 'tomb_raider') {
      // Survivor Lara heather slate-grey ribbed tank top + jade pendant + single diagonal strap (image_1deb02f1.png)
      paintFabricBase(ctx, 64, 48, '#73787e', { rib: true, knit: true, folds: 5, seed: 39 });
      ctx.fillStyle = skin.skinColor;
      ctx.fillRect(10, 0, 10, 17);
      ctx.fillRect(44, 0, 10, 17);
      ctx.fillRect(24, 0, 16, 10);
      ctx.fillRect(0, 0, 6, 10);
      ctx.fillRect(58, 0, 6, 10);
      // Light grey tank neckline trim
      ctx.fillStyle = '#a1a7ae';
      ctx.fillRect(22, 9, 20, 2);
      // Single diagonal dark leather chest strap with silver buckle
      ctx.fillStyle = '#2d2520';
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(20 + i, 2 + Math.floor(i * 1.1), 4, 3);
      }
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(29, 14, 4, 4);
      // Jade-green pendant necklace
      ctx.fillStyle = '#1f1b18';
      ctx.fillRect(27, 2, 1, 7);
      ctx.fillRect(36, 2, 1, 7);
      ctx.fillRect(28, 9, 8, 1);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(30, 10, 4, 5);
      // Dark brown leather belt
      ctx.fillStyle = '#3a2b20';
      ctx.fillRect(0, 42, 64, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(29, 43, 6, 4);
    } else if (skinId === 'kratos') {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(34, 0, 10, 14);
      ctx.fillRect(30, 12, 10, 14);
      ctx.fillRect(26, 24, 10, 18);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(18, 4, 6, 38);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(26, 16, 12, 6);
      ctx.fillRect(0, 40, 64, 8);
    } else if (skinId === 'master_chief') {
      paintArmorBase(ctx, 64, 48, '#1f2428', 36);
      ctx.fillStyle = '#4d5e3c';
      ctx.fillRect(16, 4, 32, 34);
      ctx.fillStyle = '#36422a';
      ctx.fillRect(28, 4, 8, 34);
      ctx.fillStyle = '#62764d';
      ctx.fillRect(20, 8, 8, 16);
      ctx.fillRect(36, 8, 8, 16);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(28, 40, 8, 4);
    } else if (skinId === 'peter_griffin') {
      ctx.fillStyle = '#f5c1a3';
      ctx.fillRect(24, 0, 16, 8);
      ctx.fillRect(26, 8, 12, 8);
      ctx.fillRect(28, 16, 8, 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(30, 22, 4, 20);
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 42, 64, 6);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(28, 42, 8, 6);
    } else if (skinId === 'quagmire') {
      ctx.fillStyle = skin.skinColor;
      ctx.fillRect(28, 0, 8, 8);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(30, 8, 2, 38);
      ctx.fillStyle = '#fde047';
      for (const [fx, fy] of [[20, 12], [42, 24], [22, 32], [8, 22], [54, 16], [52, 36]]) {
        ctx.fillRect(fx - 2, fy, 6, 2);
        ctx.fillRect(fx, fy - 2, 2, 6);
      }
    } else if (skinId === 'leon_kennedy') {
      // RE4 fitted dark navy-charcoal short-sleeve tactical shirt + brown knife sheath harness (image_87a35ca3.png)
      paintFabricBase(ctx, 64, 48, '#252b36', { folds: 5, seed: 58 });
      ctx.fillStyle = skin.skinColor;
      ctx.fillRect(26, 0, 12, 6);
      // Dark olive shoulder holster harness straps
      ctx.fillStyle = '#3b3f36';
      ctx.fillRect(18, 2, 4, 34);
      ctx.fillRect(42, 2, 4, 34);
      // Brown diagonal leather knife chest strap
      ctx.fillStyle = '#5c422c';
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(20 + i, 4 + Math.floor(i * 1.1), 4, 3);
      }
      // Strapped combat knife hilt peeking on left chest
      ctx.fillStyle = '#181a1f';
      ctx.fillRect(36, 12, 5, 16);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(37, 10, 3, 4);
      // Tactical waist belt
      ctx.fillStyle = '#17191e';
      ctx.fillRect(0, 42, 64, 6);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(29, 43, 6, 4);
    } else if (skinId === 'claire_redfield') {
      // Bright crimson-red biker zip jacket over charcoal inner top (image_87a35ca3.png)
      paintFabricBase(ctx, 64, 48, '#c92a2a', { folds: 5, seed: 59 });
      ctx.fillStyle = '#25262b';
      ctx.fillRect(27, 0, 10, 42);
      ctx.fillStyle = skin.skinColor;
      ctx.fillRect(28, 0, 8, 8);
      // Silver zipper trims
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(26, 8, 1, 34);
      ctx.fillRect(37, 8, 1, 34);
      // Jacket collar & dark waist belt
      ctx.fillStyle = '#1c1d22';
      ctx.fillRect(22, 0, 4, 14);
      ctx.fillRect(38, 0, 4, 14);
      ctx.fillRect(0, 42, 64, 6);
    } else if (skinId === 'jill_valentine') {
      // RE3 Remake cerulean blue sleeveless tank layered over white racerback under-tank (image_87a35ca3.png)
      paintFabricBase(ctx, 64, 48, '#3b82b6', { folds: 5, seed: 60 });
      ctx.fillStyle = skin.skinColor;
      ctx.fillRect(10, 0, 10, 16);
      ctx.fillRect(44, 0, 10, 16);
      ctx.fillRect(24, 0, 16, 8);
      ctx.fillRect(0, 0, 6, 9);
      ctx.fillRect(58, 0, 6, 9);
      // White under-tank trim layered cleanly at neck & straps
      ctx.fillStyle = '#e8edf2';
      ctx.fillRect(20, 0, 4, 14);
      ctx.fillRect(40, 0, 4, 14);
      ctx.fillRect(22, 7, 20, 3);
      // Brown leather diagonal strap & silver buckle
      ctx.fillStyle = '#583f2e';
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(42 - i, 4 + Math.floor(i * 1.1), 4, 3);
      }
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(30, 16, 4, 4);
      // Dark navy utility belt at bottom hem
      ctx.fillStyle = '#1e2430';
      ctx.fillRect(0, 41, 64, 7);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(29, 42, 6, 4);
    }
  });

  const pelvis = makePixelTex(64, 24, (ctx) => {
    paintFabricBase(ctx, 64, 24, skin.pantsColor, { folds: 5, seed: 41 });
    if (skinId === 'cuddle') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(26, 8, 12, 16);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 2, 64, 4);
    } else if (skinId === 'black_knight') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(28, 4, 8, 20);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, 2, 64, 4);
    } else if (skinId === 'tomatohead') {
      ctx.fillStyle = '#0f9b78';
      ctx.fillRect(0, 0, 64, 24);
      ctx.fillStyle = '#6b3e1f';
      ctx.fillRect(0, 0, 64, 8);
      ctx.fillStyle = '#6d28d9';
      ctx.fillRect(28, 0, 8, 8);
    } else if (skinId === 'omega') {
      ctx.fillStyle = '#f97316';
      ctx.fillRect(26, 2, 12, 6);
      ctx.fillRect(14, 4, 4, 12);
      ctx.fillRect(46, 4, 4, 12);
    } else if (skinId === 'kratos') {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, 0, 64, 24);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(0, 0, 64, 6);
      ctx.fillRect(28, 4, 8, 20);
    } else if (skinId === 'peter_griffin') {
      ctx.fillStyle = '#166534';
      ctx.fillRect(0, 0, 64, 24);
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, 64, 6);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(28, 0, 8, 6);
    } else if (skinId !== 'bunny' && skinId !== 'reaper' && skinId !== 'peely') {
      ctx.fillStyle = skin.accentColor;
      ctx.fillRect(0, 2, 64, 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(28, 2, 8, 6);
    }
  });

  const upperArm = makePixelTex(32, 32, (ctx) => {
    if (['bunny', 'cuddle', 'raven', 'reaper', 'black_knight', 'tomatohead', 'brite_bomber', 'omega', 'beef_boss', 'marshmello', 'master_chief', 'claire_redfield'].includes(skinId)) {
      const col =
        skinId === 'raven' ? '#475569'
        : skinId === 'tomatohead' ? '#0f9b78'
        : skinId === 'beef_boss' ? '#4338ca'
        : skinId === 'master_chief' ? '#1f2428'
        : skin.torsoColor;
      paintFabricBase(ctx, 32, 32, col, { folds: 5, seed: 42 });
      if (skinId === 'master_chief') {
        paintArmorBase(ctx, 32, 20, '#4d5e3c', 43);
      } else if (skinId === 'black_knight') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, 4, 32, 4);
      } else if (skinId === 'omega') {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(12, 4, 8, 24);
      } else if (skinId === 'marshmello') {
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(0, 12, 32, 4);
      } else if (skinId === 'brite_bomber') {
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(0, 8, 32, 4);
        ctx.fillStyle = '#06b6d4';
        ctx.fillRect(0, 12, 32, 4);
      }
    } else if (skinId === 'leon_kennedy') {
      // Short tight navy tactical shirt sleeve on upper half, bare muscular arm below (RE4)
      paintFabricBase(ctx, 32, 32, '#252b36', { folds: 4, seed: 44 });
      ctx.save();
      ctx.translate(0, 14);
      paintSkinBody(ctx, 32, 18, skin.skinColor, true);
      ctx.restore();
    } else if (skinId === 'peter_griffin') {
      paintFabricBase(ctx, 32, 32, '#f8fafc', { folds: 3, seed: 44 });
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 14, 32, 4);
      ctx.save();
      ctx.translate(0, 16);
      paintSkinBody(ctx, 32, 16, skin.skinColor, true);
      ctx.restore();
    } else if (skinId === 'quagmire') {
      paintFabricBase(ctx, 32, 18, '#dc2626', { folds: 3, seed: 45 });
      ctx.fillStyle = '#fde047';
      ctx.fillRect(12, 6, 6, 2);
      ctx.fillRect(14, 4, 2, 6);
      ctx.fillStyle = skin.skinColor;
      ctx.fillRect(0, 18, 32, 14);
    } else {
      paintSkinBody(ctx, 32, 32, skin.skinColor, skinId === 'kratos' || skinId === 'drift' || skinId === 'assault_trooper' || skinId === 'jonesy');
      if (skinId === 'brawler') {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 12, 32, 6);
      } else if (skinId === 'assault_trooper') {
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(0, 12, 32, 6);
      } else if (skinId === 'jonesy') {
        // Skull + crossed rifles tattoo + crimson red bicep bandana!
        ctx.fillStyle = '#2a221d';
        ctx.globalAlpha = 0.78;
        ctx.fillRect(13, 5, 6, 5);
        ctx.fillRect(11, 8, 10, 2);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 18, 32, 5);
      } else if (skinId === 'jill_valentine') {
        ctx.fillStyle = '#1e2430';
        ctx.fillRect(0, 15, 32, 5);
      } else if (skinId === 'kratos') {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(8, 6, 16, 6);
      }
    }
  });

  const forearm = makePixelTex(32, 32, (ctx) => {
    if (skinId === 'kratos') {
      paintSkinBody(ctx, 32, 32, '#d8d5d0', true);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, 10, 32, 14);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(0, 16, 32, 6);
    } else if (skinId === 'tomb_raider') {
      // Survivor Lara cloth hand/wrist wraps (image_1deb02f1.png)
      paintSkinBody(ctx, 32, 32, skin.skinColor, false);
      ctx.fillStyle = '#d6d2c9';
      ctx.fillRect(0, 18, 32, 14);
      ctx.fillStyle = '#a8a298';
      ctx.fillRect(0, 21, 32, 2);
      ctx.fillRect(0, 26, 32, 2);
    } else if (skinId === 'drift') {
      paintSkinBody(ctx, 32, 32, '#f1f5f9', false);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 14, 32, 18);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(6, 28, 20, 4);
    } else if (skinId === 'reaper') {
      paintFabricBase(ctx, 32, 20, '#18191e', { folds: 3, seed: 46 });
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 20, 32, 6);
      ctx.fillStyle = skin.skinColor;
      ctx.fillRect(0, 26, 32, 6);
    } else if (skinId === 'omega') {
      paintArmorBase(ctx, 32, 32, '#14171f', 47);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(10, 4, 12, 18);
    } else if (skinId === 'black_knight') {
      paintArmorBase(ctx, 32, 32, '#1a1c22', 48);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 18, 32, 4);
    } else if (skinId === 'peely') {
      ctx.fillStyle = '#f5cd1e';
      ctx.fillRect(0, 0, 32, 32);
    } else if (skinId === 'fishstick') {
      paintSkinBody(ctx, 32, 32, '#e89535', false);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 26, 32, 6);
    } else if (skinId === 'peter_griffin' || skinId === 'quagmire') {
      paintSkinBody(ctx, 32, 32, skin.skinColor, skinId === 'peter_griffin');
    } else {
      paintSkinBody(ctx, 32, 20, skin.skinColor, skinId === 'jonesy' || skinId === 'leon_kennedy');
      if (skinId === 'jonesy') {
        ctx.fillStyle = '#2d3720';
        ctx.fillRect(0, 12, 32, 10);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(10, 14, 12, 6);
      }
      ctx.fillStyle = skin.bootColor;
      ctx.fillRect(0, 20, 32, 12);
    }
  });

  const makeThigh = (isLeft: boolean) =>
    makePixelTex(32, 32, (ctx) => {
      paintFabricBase(ctx, 32, 32, skin.pantsColor, { folds: 6, seed: isLeft ? 51 : 52 });
      if (skinId === 'tomb_raider') {
        // Rugged brown cargo pants with pale thigh bandage on LEFT leg (image_1deb02f1.png)
        if (isLeft) {
          ctx.fillStyle = '#d6d2c9';
          ctx.fillRect(0, 10, 32, 6);
          ctx.fillStyle = '#9ca3af';
          ctx.fillRect(0, 12, 32, 1);
        } else {
          ctx.fillStyle = '#3a2b20';
          ctx.fillRect(0, 11, 32, 3);
        }
      } else if (skinId === 'jonesy') {
        // Authentic desert camo blotches + light stitched square patch on left thigh!
        ctx.fillStyle = '#c4a672';
        ctx.fillRect(2, 3, 12, 8);
        ctx.fillRect(18, 16, 12, 10);
        ctx.fillStyle = '#6f5330';
        ctx.fillRect(14, 5, 11, 7);
        ctx.fillRect(3, 18, 11, 9);
        if (isLeft) {
          ctx.fillStyle = '#dcd2b4';
          ctx.fillRect(11, 13, 10, 9);
          ctx.fillStyle = '#473d2f';
          ctx.fillRect(11, 13, 10, 1);
          ctx.fillRect(11, 21, 10, 1);
        } else {
          ctx.fillStyle = '#1f1c19';
          ctx.fillRect(0, 10, 32, 4);
          ctx.fillRect(0, 20, 32, 4);
        }
      } else if (skinId === 'kratos') {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 0, 32, 10);
      } else if (skinId === 'master_chief') {
        paintArmorBase(ctx, 32, 32, '#1f2428', 53);
        ctx.fillStyle = '#4d5e3c';
        ctx.fillRect(4, 4, 24, 24);
        ctx.fillStyle = '#62764d';
        ctx.fillRect(8, 6, 16, 10);
      } else if (skinId === 'beef_boss') {
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(8, 6, 2, 2);
        ctx.fillRect(22, 10, 2, 2);
        if (!isLeft) {
          ctx.fillStyle = '#eab308';
          ctx.fillRect(10, 12, 12, 6);
          ctx.fillStyle = '#65a30d';
          ctx.fillRect(12, 14, 8, 2);
        } else {
          ctx.fillStyle = '#a5b4fc';
          ctx.fillRect(12, 14, 10, 10);
        }
      } else if (skinId === 'omega') {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(12, 4, 8, 24);
      }
      if (
        !isLeft &&
        ['ramirez', 'brawler', 'cuddle', 'raven', 'black_knight', 'brite_bomber', 'drift', 'assault_trooper', 'claire_redfield', 'leon_kennedy'].includes(skinId)
      ) {
        ctx.fillStyle = '#1f1c19';
        ctx.fillRect(0, 10, 32, 4);
        ctx.fillRect(0, 20, 32, 4);
      }
    });

  const makeCalf = (isLeft: boolean) =>
    makePixelTex(32, 32, (ctx) => {
      paintFabricBase(ctx, 32, 32, skin.pantsColor, { folds: 4, seed: isLeft ? 55 : 56 });
      if (skinId === 'tomb_raider') {
        // Rugged brown cargo cuff + pale ankle wraps + lace-up brown combat boots!
        ctx.fillStyle = '#b9ad99';
        ctx.fillRect(0, 8, 32, 6);
        ctx.fillStyle = '#4b3626';
        ctx.fillRect(0, 14, 32, 18);
        ctx.fillStyle = '#2e2016';
        ctx.fillRect(12, 16, 8, 12);
      } else if (skinId === 'drift') {
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 0, 32, 16);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 16, 32, 12);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 20, 32, 4);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 28, 32, 4);
      } else if (skinId === 'fishstick') {
        ctx.fillStyle = '#e87d2e';
        ctx.fillRect(0, 0, 32, 22);
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 22, 32, 10);
      } else if (skinId === 'peely') {
        ctx.fillStyle = '#f5cd1e';
        ctx.fillRect(0, 0, 32, 28);
        ctx.fillStyle = '#5c3518';
        ctx.fillRect(0, 28, 32, 4);
      } else if (skinId === 'tomatohead') {
        ctx.fillStyle = '#0f9b78';
        ctx.fillRect(0, 0, 32, 8);
        ctx.fillStyle = '#dc4a24';
        ctx.fillRect(0, 6, 32, 14);
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(0, 20, 32, 12);
      } else if (skinId === 'beef_boss') {
        ctx.fillStyle = '#df762d';
        ctx.fillRect(0, 0, 32, 6);
        ctx.fillStyle = '#6b4423';
        ctx.fillRect(0, 6, 32, 4);
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 10, 32, 18);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(12, 12, 8, 2);
        ctx.fillRect(12, 18, 8, 2);
        ctx.fillRect(12, 24, 8, 2);
        ctx.fillStyle = '#6b4423';
        ctx.fillRect(0, 28, 32, 4);
      } else if (skinId === 'omega') {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(12, 2, 8, 18);
        ctx.fillStyle = '#0b0c10';
        ctx.fillRect(0, 20, 32, 12);
      } else if (skinId === 'black_knight') {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(10, 0, 12, 6);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, 16, 32, 4);
        ctx.fillStyle = '#111217';
        ctx.fillRect(0, 20, 32, 12);
      } else {
        ctx.fillStyle = skin.bootColor;
        ctx.fillRect(0, 18, 32, 14);
        // Subtle boot laces & sole tread line
        ctx.fillStyle = shiftColor(skin.bootColor, 0.25);
        ctx.fillRect(12, 20, 8, 2);
        ctx.fillRect(12, 24, 8, 2);
        ctx.fillStyle = '#0c0e12';
        ctx.fillRect(0, 29, 32, 3);
        if (skinId === 'brawler') {
          ctx.fillStyle = '#eab308';
          ctx.fillRect(0, 26, 32, 6);
        } else if (skinId === 'assault_trooper') {
          ctx.fillStyle = '#ea580c';
          ctx.fillRect(0, 16, 32, 4);
        } else if (skinId === 'marshmello') {
          ctx.fillStyle = '#22d3ee';
          ctx.fillRect(0, 28, 32, 4);
        } else if (skinId === 'bunny') {
          ctx.fillStyle = '#7c3aed';
          ctx.fillRect(0, 12, 32, 4);
        } else if (skinId === 'brite_bomber') {
          ctx.fillStyle = '#ec4899';
          ctx.fillRect(0, 28, 32, 4);
        } else if (skinId === 'cuddle') {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(0, 28, 32, 4);
        }
      }
    });

  return {
    head,
    torso,
    pelvis,
    upperArm,
    forearm,
    thighR: makeThigh(false),
    thighL: makeThigh(true),
    calfR: makeCalf(false),
    calfL: makeCalf(true),
  };
}
