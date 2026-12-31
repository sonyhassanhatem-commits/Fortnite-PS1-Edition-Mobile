import * as THREE from 'three';
import { MaterialType, Rarity } from './types';

export type SpriteItemKind = 'weapon' | 'consumable' | 'ammo' | 'material';

const spriteTexCache = new Map<string, THREE.CanvasTexture>();
const spriteDataUrlCache = new Map<string, string>();
const glowTexCache = new Map<string, THREE.CanvasTexture>();

function makeSpriteCanvas(draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 32, 32);
  draw(ctx);
  return c;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function addOutline(c: HTMLCanvasElement): void {
  const ctx = c.getContext('2d')!;
  const img = ctx.getImageData(0, 0, 32, 32);
  const src = new Uint8ClampedArray(img.data);
  const out = img.data;
  const isOpaque = (x: number, y: number) => {
    if (x < 0 || x >= 32 || y < 0 || y >= 32) return false;
    return src[(y * 32 + x) * 4 + 3] > 20;
  };
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const idx = (y * 32 + x) * 4;
      if (src[idx + 3] > 20) continue;
      if (isOpaque(x - 1, y) || isOpaque(x + 1, y) || isOpaque(x, y - 1) || isOpaque(x, y + 1)) {
        out[idx] = 12;
        out[idx + 1] = 14;
        out[idx + 2] = 20;
        out[idx + 3] = 235;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

function drawItemSprite(kind: SpriteItemKind, id: string, rarity: Rarity = 'common'): HTMLCanvasElement {
  return makeSpriteCanvas((ctx) => {
    if (kind === 'weapon') {
      if (id === 'pickaxe') {
        // Diagonal classic pickaxe (bottom-left handle to top-right steel head)
        for (let i = 0; i < 16; i++) {
          px(ctx, 6 + i, 24 - i, 2, 2, i < 4 ? '#3f3f46' : '#854d0e');
        }
        px(ctx, 20, 7, 4, 4, '#64748b');
        px(ctx, 14, 4, 7, 3, '#cbd5e1');
        px(ctx, 13, 3, 4, 2, '#f1f5f9');
        px(ctx, 23, 10, 3, 7, '#94a3b8');
        px(ctx, 24, 15, 2, 3, '#64748b');
      } else if (id === 'assault_rifle') {
        const isScar = rarity === 'epic' || rarity === 'legendary';
        const body = isScar ? '#d6b26f' : '#4b5563';
        const dark = isScar ? '#855f2a' : '#1f2937';
        const hi = isScar ? '#f3ddb1' : '#9ca3af';
        // Stock
        px(ctx, 3, 14, 6, 4, body);
        px(ctx, 3, 18, 3, 3, dark);
        // Receiver & barrel
        px(ctx, 9, 13, 12, 4, body);
        px(ctx, 10, 13, 10, 1, hi);
        px(ctx, 21, 14, 8, 2, dark);
        // Top sight / carry handle
        px(ctx, 11, 11, 7, 2, dark);
        px(ctx, 13, 10, 3, 1, hi);
        // Grip & curved magazine
        px(ctx, 10, 17, 3, 5, dark);
        px(ctx, 16, 17, 3, 6, dark);
        px(ctx, 17, 22, 3, 2, dark);
      } else if (id === 'burst_ar') {
        // Bullpup FAMAS silhouette
        px(ctx, 4, 14, 17, 4, '#6b7280');
        px(ctx, 4, 18, 4, 3, '#374151');
        px(ctx, 7, 10, 12, 2, '#374151');
        px(ctx, 9, 12, 2, 2, '#374151');
        px(ctx, 16, 12, 2, 2, '#374151');
        px(ctx, 21, 15, 8, 2, '#1f2937');
        px(ctx, 13, 18, 3, 4, '#1f2937');
        px(ctx, 6, 18, 3, 6, '#374151');
      } else if (id === 'pump_shotgun') {
        // Diagonal pump shotgun
        px(ctx, 3, 20, 6, 4, '#78350f');
        px(ctx, 8, 17, 5, 4, '#3f3f46');
        px(ctx, 12, 14, 12, 3, '#52525b');
        px(ctx, 22, 11, 7, 2, '#3f3f46');
        px(ctx, 14, 17, 7, 2, '#92400e');
        px(ctx, 12, 14, 9, 1, '#a1a1aa');
      } else if (id === 'tactical_shotgun') {
        // Red tactical shotgun
        px(ctx, 3, 15, 6, 4, '#374151');
        px(ctx, 9, 13, 11, 5, '#dc2626');
        px(ctx, 10, 13, 9, 1, '#f87171');
        px(ctx, 20, 14, 8, 2, '#374151');
        px(ctx, 20, 16, 6, 2, '#1f2937');
        px(ctx, 10, 18, 3, 4, '#1f2937');
        px(ctx, 15, 18, 4, 2, '#cbd5e1');
      } else if (id === 'heavy_shotgun') {
        // Long black & red Heavy Shotgun with drum mag
        px(ctx, 3, 15, 6, 4, '#dc2626');
        px(ctx, 9, 13, 11, 4, '#1f2937');
        px(ctx, 10, 13, 9, 1, '#64748b');
        px(ctx, 20, 13, 9, 3, '#334155');
        px(ctx, 10, 17, 3, 4, '#111827');
        px(ctx, 14, 17, 5, 5, '#b91c1c');
        px(ctx, 15, 18, 3, 2, '#f87171');
      } else if (id === 'smg') {
        // Compact SMG
        px(ctx, 5, 14, 5, 3, '#374151');
        px(ctx, 10, 13, 11, 4, '#475569');
        px(ctx, 11, 13, 9, 1, '#94a3b8');
        px(ctx, 21, 14, 6, 2, '#1e293b');
        px(ctx, 11, 17, 3, 4, '#1e293b');
        px(ctx, 16, 17, 3, 7, '#0f172a');
        px(ctx, 13, 11, 4, 2, '#1e293b');
      } else if (id === 'suppressed_smg') {
        // Sleek black MP5SD suppressed SMG
        px(ctx, 3, 14, 5, 4, '#1e293b');
        px(ctx, 8, 13, 11, 4, '#334155');
        px(ctx, 19, 13, 10, 4, '#0f172a');
        px(ctx, 20, 13, 8, 1, '#475569');
        px(ctx, 9, 17, 3, 5, '#0f172a');
        px(ctx, 14, 17, 3, 6, '#1e293b');
      } else if (id === 'minigun') {
        // Underslung rotary Minigun
        px(ctx, 4, 11, 6, 3, '#475569');
        px(ctx, 6, 14, 9, 6, '#1e293b');
        px(ctx, 10, 19, 6, 5, '#3f6212');
        px(ctx, 15, 14, 13, 2, '#94a3b8');
        px(ctx, 15, 17, 13, 2, '#64748b');
        px(ctx, 23, 13, 2, 7, '#cbd5e1');
      } else if (id === 'hunting_rifle') {
        // Long wood stock + slim barrel
        px(ctx, 3, 15, 15, 3, '#92400e');
        px(ctx, 3, 18, 5, 3, '#78350f');
        px(ctx, 12, 13, 17, 2, '#64748b');
        px(ctx, 12, 13, 15, 1, '#cbd5e1');
        px(ctx, 11, 18, 2, 3, '#451a03');
      } else if (id === 'bolt_sniper') {
        // Scoped green sniper
        px(ctx, 3, 15, 6, 4, '#3f6212');
        px(ctx, 9, 14, 11, 3, '#4d7c0f');
        px(ctx, 20, 14, 9, 2, '#1f2937');
        px(ctx, 10, 10, 9, 3, '#111827');
        px(ctx, 18, 10, 2, 3, '#38bdf8');
        px(ctx, 10, 17, 3, 4, '#1f2937');
        px(ctx, 15, 17, 3, 4, '#1f2937');
        px(ctx, 22, 16, 2, 4, '#374151');
      } else if (id === 'rocket_launcher') {
        // Olive RPG with red warhead protruding front
        px(ctx, 4, 13, 18, 5, '#4d7c0f');
        px(ctx, 5, 13, 16, 1, '#84cc16');
        px(ctx, 3, 12, 2, 7, '#1f2937');
        px(ctx, 11, 18, 3, 5, '#78350f');
        px(ctx, 17, 18, 2, 4, '#78350f');
        px(ctx, 22, 12, 4, 7, '#dc2626');
        px(ctx, 26, 13, 3, 5, '#ef4444');
        px(ctx, 29, 14, 2, 3, '#facc15');
      } else if (id === 'grenade_launcher') {
        // Revolving drum Grenade Launcher
        px(ctx, 4, 15, 6, 4, '#334155');
        px(ctx, 10, 12, 9, 7, '#475569');
        px(ctx, 11, 13, 7, 2, '#94a3b8');
        px(ctx, 19, 13, 9, 4, '#1e293b');
        px(ctx, 25, 11, 2, 2, '#facc15');
        px(ctx, 11, 19, 3, 4, '#1f2937');
      } else if (id === 'revolver') {
        // Classic six-shooter Revolver
        px(ctx, 7, 12, 19, 3, '#cbd5e1');
        px(ctx, 8, 12, 17, 1, '#f8fafc');
        px(ctx, 10, 15, 6, 4, '#475569');
        px(ctx, 7, 16, 4, 8, '#92400e');
        px(ctx, 16, 15, 4, 2, '#64748b');
      } else if (id === 'boogie_bomb') {
        // Sparkling blue/silver disco Boogie Bomb
        px(ctx, 14, 5, 4, 3, '#94a3b8');
        px(ctx, 15, 3, 2, 2, '#facc15');
        px(ctx, 9, 8, 14, 15, '#38bdf8');
        px(ctx, 7, 10, 18, 11, '#0284c7');
        px(ctx, 9, 10, 14, 11, '#7dd3fc');
        px(ctx, 10, 11, 3, 3, '#ffffff');
        px(ctx, 15, 11, 3, 3, '#e0f2fe');
        px(ctx, 12, 15, 3, 3, '#ffffff');
        px(ctx, 17, 15, 3, 3, '#c084fc');
        px(ctx, 10, 18, 4, 2, '#e0f2fe');
      } else if (id === 'flint_knock') {
        // Pirate Flint-Knock Pistol (wooden curved grip + brass plate + flared muzzle)
        px(ctx, 5, 16, 5, 7, '#78350f');
        px(ctx, 8, 14, 8, 4, '#92400e');
        px(ctx, 12, 12, 12, 3, '#64748b');
        px(ctx, 13, 12, 10, 1, '#cbd5e1');
        px(ctx, 24, 11, 4, 5, '#475569');
        px(ctx, 11, 15, 5, 3, '#facc15');
      } else if (id === 'heavy_sniper') {
        // Massive .50 cal Heavy Sniper with rectangular muzzle brake & scope
        px(ctx, 2, 15, 6, 4, '#3f6212');
        px(ctx, 8, 14, 11, 4, '#4d7c0f');
        px(ctx, 19, 14, 8, 2, '#1f2937');
        px(ctx, 27, 13, 3, 4, '#0f172a');
        px(ctx, 9, 9, 10, 3, '#111827');
        px(ctx, 17, 9, 2, 3, '#38bdf8');
        px(ctx, 10, 18, 3, 4, '#1f2937');
        px(ctx, 21, 16, 2, 5, '#475569');
      } else if (id === 'drum_gun') {
        // Classic Tommy Gun with wooden grips & circular drum mag
        px(ctx, 3, 14, 6, 4, '#92400e');
        px(ctx, 9, 13, 12, 4, '#334155');
        px(ctx, 10, 13, 10, 1, '#94a3b8');
        px(ctx, 21, 14, 8, 2, '#1e293b');
        px(ctx, 9, 17, 3, 5, '#78350f');
        px(ctx, 14, 16, 6, 7, '#1f2937');
        px(ctx, 15, 17, 4, 4, '#475569');
        px(ctx, 21, 16, 3, 4, '#92400e');
      } else if (id === 'double_barrel') {
        // Wide sawed-off wooden double-barrel shotgun
        px(ctx, 3, 16, 7, 5, '#78350f');
        px(ctx, 4, 16, 5, 2, '#b45309');
        px(ctx, 10, 13, 18, 3, '#475569');
        px(ctx, 10, 16, 18, 3, '#1e293b');
        px(ctx, 11, 13, 16, 1, '#cbd5e1');
        px(ctx, 26, 12, 2, 2, '#facc15');
        px(ctx, 12, 19, 6, 2, '#92400e');
      } else if (id === 'thermal_ar') {
        // Sleek dark scoped rifle with glowing thermal cyan lens
        px(ctx, 3, 15, 6, 4, '#334155');
        px(ctx, 9, 13, 13, 4, '#1e293b');
        px(ctx, 22, 14, 8, 2, '#0f172a');
        px(ctx, 10, 9, 9, 4, '#0f172a');
        px(ctx, 17, 10, 3, 2, '#38e4ff');
        px(ctx, 12, 10, 3, 2, '#f97316');
        px(ctx, 11, 17, 3, 5, '#334155');
        px(ctx, 16, 17, 3, 5, '#0f172a');
      } else if (id === 'shockwave_hammer') {
        // Purple/Cyan/Gold Mythic Shockwave Hammer
        px(ctx, 13, 14, 4, 15, '#581c87');
        px(ctx, 14, 14, 2, 14, '#7e22ce');
        px(ctx, 11, 13, 8, 3, '#fde047');
        px(ctx, 5, 5, 20, 9, '#7e22ce');
        px(ctx, 6, 4, 18, 2, '#fde047');
        px(ctx, 3, 6, 3, 7, '#00e5ff');
        px(ctx, 24, 6, 3, 7, '#00e5ff');
        px(ctx, 9, 7, 12, 5, '#00e5ff');
        px(ctx, 11, 8, 8, 3, '#e0f2fe');
      } else if (id === 'infinity_blade') {
        // Glowing icy Mythic Infinity Blade
        px(ctx, 5, 23, 5, 4, '#334155');
        px(ctx, 9, 17, 6, 7, '#fde047');
        px(ctx, 12, 13, 10, 5, '#7dd3fc');
        px(ctx, 16, 9, 10, 5, '#bae6fd');
        px(ctx, 20, 5, 8, 5, '#e0f2fe');
        px(ctx, 14, 14, 12, 2, '#ffffff');
      } else if (id === 'midas_drum_gun') {
        // Solid-gold Midas Drum Gun
        px(ctx, 3, 14, 6, 4, '#1f2937');
        px(ctx, 9, 13, 12, 4, '#f59e0b');
        px(ctx, 10, 12, 10, 2, '#fde047');
        px(ctx, 21, 14, 8, 2, '#fde047');
        px(ctx, 9, 17, 3, 5, '#1f2937');
        px(ctx, 14, 16, 6, 7, '#f59e0b');
        px(ctx, 15, 17, 4, 4, '#fde047');
      } else if (id === 'sky_scar') {
        // Golden Mythic Skye's AR
        px(ctx, 3, 15, 6, 4, '#ca8a04');
        px(ctx, 9, 13, 13, 4, '#facc15');
        px(ctx, 10, 12, 10, 1, '#fef08a');
        px(ctx, 22, 14, 8, 2, '#334155');
        px(ctx, 11, 17, 3, 6, '#fde047');
      } else if (id === 'ocean_burst_ar') {
        // Aqua/Gold Mythic Ocean Burst AR with scope
        px(ctx, 3, 15, 6, 4, '#0369a1');
        px(ctx, 9, 13, 13, 4, '#0284c7');
        px(ctx, 10, 9, 9, 3, '#0f172a');
        px(ctx, 17, 9, 3, 3, '#00e5ff');
        px(ctx, 22, 14, 8, 2, '#00e5ff');
        px(ctx, 11, 17, 3, 6, '#fde047');
      } else if (id === 'kit_charge_shotgun') {
        // Heavy yellow-tank Charge Shotgun
        px(ctx, 3, 15, 6, 4, '#1f2937');
        px(ctx, 9, 13, 13, 5, '#374151');
        px(ctx, 12, 10, 7, 3, '#fde047');
        px(ctx, 22, 14, 8, 3, '#f59e0b');
        px(ctx, 10, 18, 3, 4, '#f59e0b');
      } else if (id === 'boom_sniper') {
        // Cyan/Orange Exotic Boom Sniper
        px(ctx, 2, 15, 6, 4, '#0369a1');
        px(ctx, 8, 14, 12, 4, '#0284c7');
        px(ctx, 9, 9, 10, 3, '#00e5ff');
        px(ctx, 20, 14, 7, 2, '#1e293b');
        px(ctx, 27, 13, 3, 4, '#f97316');
      } else if (id === 'the_dub') {
        // Exotic Cyan Sawed-Off Double Barrel
        px(ctx, 3, 16, 7, 5, '#0369a1');
        px(ctx, 10, 13, 18, 3, '#00e5ff');
        px(ctx, 10, 16, 18, 3, '#0284c7');
        px(ctx, 11, 13, 16, 1, '#e0f2fe');
      } else if (id === 'shadow_tracker') {
        // Stealth Exotic Suppressed Pistol
        px(ctx, 6, 13, 11, 4, '#0f172a');
        px(ctx, 6, 17, 4, 7, '#1e293b');
        px(ctx, 17, 14, 10, 2, '#00e5ff');
        px(ctx, 12, 11, 3, 2, '#00e5ff');
      } else if (id === 'hop_rock_dualies') {
        // Twin Exotic purple/cyan pistols
        px(ctx, 5, 10, 12, 4, '#6b21a8');
        px(ctx, 5, 14, 3, 5, '#1e293b');
        px(ctx, 6, 10, 10, 1, '#00e5ff');
        px(ctx, 14, 16, 12, 4, '#6b21a8');
        px(ctx, 14, 20, 3, 5, '#1e293b');
        px(ctx, 15, 16, 10, 1, '#00e5ff');
      } else if (id === 'chug_cannon') {
        // Chunky Exotic Chug Cannon with glowing cyan tank
        px(ctx, 4, 13, 18, 7, '#0284c7');
        px(ctx, 7, 10, 11, 4, '#00e5ff');
        px(ctx, 9, 11, 7, 2, '#e0f2fe');
        px(ctx, 22, 12, 5, 9, '#fde047');
        px(ctx, 8, 20, 4, 5, '#1e293b');
      } else if (id === 'icy_grappler') {
        // Infinite-use Exotic Icy Grappler
        px(ctx, 7, 13, 12, 5, '#0284c7');
        px(ctx, 8, 13, 10, 2, '#bae6fd');
        px(ctx, 7, 18, 4, 6, '#1e293b');
        px(ctx, 19, 15, 5, 2, '#e0f2fe');
        px(ctx, 24, 12, 4, 8, '#00e5ff');
      } else if (id === 'grappler') {
        // Chunky suction-cup grapple pistol with red plunger
        px(ctx, 7, 13, 12, 5, '#475569');
        px(ctx, 8, 13, 10, 2, '#94a3b8');
        px(ctx, 7, 18, 4, 6, '#1e293b');
        px(ctx, 19, 15, 5, 2, '#78350f');
        px(ctx, 24, 12, 4, 8, '#dc2626');
        px(ctx, 25, 13, 2, 5, '#f87171');
      } else {
        // Compact Pistol
        px(ctx, 8, 11, 15, 4, '#94a3b8');
        px(ctx, 9, 11, 13, 1, '#e2e8f0');
        px(ctx, 9, 15, 10, 2, '#334155');
        px(ctx, 9, 17, 5, 7, '#1e293b');
        px(ctx, 14, 17, 3, 3, '#475569');
      }
    } else if (kind === 'consumable') {
      if (id === 'small_shield') {
        // Tilted cyan mini shield bottle
        px(ctx, 13, 5, 6, 3, '#a16207');
        px(ctx, 14, 8, 4, 3, '#bae6fd');
        px(ctx, 10, 11, 12, 13, '#0284c7');
        px(ctx, 9, 13, 14, 9, '#38bdf8');
        px(ctx, 11, 14, 4, 7, '#bae6fd');
        px(ctx, 12, 15, 2, 3, '#ffffff');
      } else if (id === 'big_shield') {
        // Round glowing shield potion jar
        px(ctx, 12, 4, 8, 3, '#92400e');
        px(ctx, 11, 7, 10, 3, '#7dd3fc');
        px(ctx, 7, 10, 18, 16, '#0284c7');
        px(ctx, 6, 12, 20, 12, '#0ea5e9');
        px(ctx, 8, 14, 16, 9, '#38bdf8');
        px(ctx, 9, 13, 4, 8, '#e0f2fe');
        px(ctx, 10, 14, 2, 4, '#ffffff');
      } else if (id === 'chug_jug') {
        // Chunky blue Chug Jug barrel
        px(ctx, 11, 3, 10, 3, '#1e3a8a');
        px(ctx, 7, 6, 18, 21, '#0284c7');
        px(ctx, 8, 7, 4, 18, '#38bdf8');
        px(ctx, 7, 12, 18, 7, '#e0f2fe');
        px(ctx, 14, 13, 4, 5, '#0284c7');
        px(ctx, 9, 8, 2, 4, '#ffffff');
      } else if (id === 'slurp_juice') {
        // Glowing blue-green Slurp Juice bottle
        px(ctx, 12, 4, 8, 3, '#713f12');
        px(ctx, 11, 7, 10, 4, '#a7f3d0');
        px(ctx, 8, 11, 16, 14, '#0891b2');
        px(ctx, 9, 16, 14, 8, '#22c55e');
        px(ctx, 10, 12, 4, 10, '#67e8f9');
        px(ctx, 11, 13, 2, 4, '#ffffff');
      } else if (id === 'flopper') {
        // Bright orange cheerful Flopper fish
        px(ctx, 5, 13, 4, 6, '#f97316');
        px(ctx, 9, 10, 14, 12, '#fb923c');
        px(ctx, 11, 12, 10, 8, '#fdba74');
        px(ctx, 14, 7, 5, 3, '#f97316');
        px(ctx, 19, 13, 3, 3, '#ffffff');
        px(ctx, 20, 14, 2, 2, '#0f172a');
        px(ctx, 23, 14, 3, 4, '#ea580c');
      } else if (id === 'medkit') {
        // Classic white medkit with red cross & black handle
        px(ctx, 12, 6, 8, 3, '#1f2937');
        px(ctx, 5, 9, 22, 16, '#f8fafc');
        px(ctx, 5, 22, 22, 3, '#cbd5e1');
        px(ctx, 14, 12, 4, 10, '#dc2626');
        px(ctx, 11, 15, 10, 4, '#dc2626');
      } else {
        // Bandages roll
        px(ctx, 6, 11, 20, 10, '#f1f5f9');
        px(ctx, 7, 12, 18, 3, '#ffffff');
        px(ctx, 12, 11, 2, 10, '#94a3b8');
        px(ctx, 19, 11, 2, 10, '#cbd5e1');
        px(ctx, 8, 15, 3, 3, '#ef4444');
      }
    } else if (kind === 'ammo') {
      // Brass ammo carton + bullet tips
      px(ctx, 7, 11, 18, 13, '#b45309');
      px(ctx, 8, 13, 16, 4, '#facc15');
      px(ctx, 10, 7, 3, 5, '#fde047');
      px(ctx, 15, 7, 3, 5, '#fde047');
      px(ctx, 20, 7, 3, 5, '#fde047');
    } else {
      // Materials
      const matId = id as MaterialType;
      if (matId === 'stone') {
        px(ctx, 5, 17, 10, 6, '#a8a29e');
        px(ctx, 17, 17, 10, 6, '#78716c');
        px(ctx, 11, 11, 10, 6, '#d6d3d1');
      } else if (matId === 'metal') {
        px(ctx, 6, 10, 20, 4, '#cbd5e1');
        px(ctx, 12, 14, 8, 6, '#64748b');
        px(ctx, 6, 20, 20, 4, '#94a3b8');
      } else {
        px(ctx, 5, 11, 22, 4, '#b45309');
        px(ctx, 5, 16, 22, 4, '#92400e');
        px(ctx, 5, 21, 22, 4, '#78350f');
        px(ctx, 10, 10, 2, 16, '#451a03');
        px(ctx, 20, 10, 2, 16, '#451a03');
      }
    }
  });
}

export function getItemSpriteTexture(kind: SpriteItemKind, id: string, rarity: Rarity = 'common'): THREE.CanvasTexture {
  const key = `${kind}:${id}:${kind === 'weapon' && id === 'assault_rifle' && (rarity === 'epic' || rarity === 'legendary') ? 'scar' : 'std'}`;
  const cached = spriteTexCache.get(key);
  if (cached) return cached;

  const c = drawItemSprite(kind, id, rarity);
  addOutline(c);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spriteTexCache.set(key, tex);
  return tex;
}

export function getItemSpriteDataUrl(kind: SpriteItemKind, id: string, rarity: Rarity = 'common'): string {
  const key = `${kind}:${id}:${kind === 'weapon' && id === 'assault_rifle' && (rarity === 'epic' || rarity === 'legendary') ? 'scar' : 'std'}`;
  const cached = spriteDataUrlCache.get(key);
  if (cached) return cached;

  const c = drawItemSprite(kind, id, rarity);
  addOutline(c);
  const url = c.toDataURL();
  spriteDataUrlCache.set(key, url);
  return url;
}

export function getRarityGlowTexture(colorHex: string): THREE.CanvasTexture {
  const cached = glowTexCache.get(colorHex);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.25, colorHex);
  grad.addColorStop(0.65, `${colorHex}88`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  // Classic PS1 4-point starburst rays matching Screenshots 2 & 4
  ctx.fillStyle = colorHex;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.moveTo(32, 2);
  ctx.lineTo(35, 29);
  ctx.lineTo(62, 32);
  ctx.lineTo(35, 35);
  ctx.lineTo(32, 62);
  ctx.lineTo(29, 35);
  ctx.lineTo(2, 32);
  ctx.lineTo(29, 29);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  glowTexCache.set(colorHex, tex);
  return tex;
}
