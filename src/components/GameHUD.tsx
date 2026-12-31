import { useEffect, useState } from 'react';
import { IS_MOBILE_ONLY_BUILD } from '../game/platform';
import { canDropSlotItem } from '../game/rules';
import { getItemSpriteDataUrl } from '../game/sprites';
import {
  BuildPieceType,
  HUDState,
  RARITY_COLORS,
  Rarity,
  WEAPON_DEFS,
  WeaponId,
} from '../game/types';
import { Crosshair } from './Crosshair';
import { MinimapCanvas } from './MinimapCanvas';

interface GameHUDProps {
  hud: HUDState;
  minimapBase: HTMLCanvasElement | null;
  touchControlsActive?: boolean;
  isMobilePort?: boolean;
  autoShootEnabled?: boolean;
  onToggleTouchpad?: () => void;
  onToggleAutoShoot?: () => void;
  onSelectSlot: (slot: number) => void;
  onSelectBuildPiece: (piece: BuildPieceType) => void;
  onCycleMaterial: () => void;
  onDropItem?: () => void;
  onResetBuilds?: () => void;
  onOpenEmotes: () => void;
  onStopEmote: () => void;
  onLaunchBus: () => void;
  onJumpBus: () => void;
  onResume: () => void;
  onPlayAgain: () => void;
  onReturnMenu: () => void;
  onExitSpectate?: () => void;
  onSpawnSandboxBot?: () => void;
}

function formatTime(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function getCompassLabel(deg: number): { left: string; center: string; right: string } {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(deg / 45) % 8;
  return {
    left: dirs[(idx + 7) % 8],
    center: dirs[idx],
    right: dirs[(idx + 1) % 8],
  };
}

function renderItemIcon(kind: 'weapon' | 'consumable', id: string, rarity: Rarity = 'common', compact = false) {
  return (
    <img
      src={getItemSpriteDataUrl(kind, id, rarity)}
      alt={id}
      className={`${compact ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-7 h-7 sm:w-8 sm:h-8'} ps1-pixelated pointer-events-none select-none drop-shadow-[1px_1px_0_rgba(0,0,0,0.85)]`}
      draggable={false}
    />
  );
}

function renderBuildIcon(piece: BuildPieceType) {
  if (piece === 'wall') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6">
        <rect x="4" y="4" width="16" height="16" fill="#38bdf8" fillOpacity="0.45" stroke="#e0f2fe" strokeWidth="1.5" />
        <line x1="4" y1="12" x2="20" y2="12" stroke="#e0f2fe" strokeWidth="1" />
        <line x1="12" y1="4" x2="12" y2="20" stroke="#e0f2fe" strokeWidth="1" />
      </svg>
    );
  }
  if (piece === 'floor') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6">
        <polygon points="3,15 12,10 21,15 12,20" fill="#38bdf8" fillOpacity="0.45" stroke="#e0f2fe" strokeWidth="1.5" />
      </svg>
    );
  }
  if (piece === 'ramp') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6">
        <polygon points="4,18 18,6 20,18" fill="#38bdf8" fillOpacity="0.45" stroke="#e0f2fe" strokeWidth="1.5" />
        <line x1="8" y1="15" x2="16" y2="15" stroke="#e0f2fe" strokeWidth="1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6">
      <polygon points="12,4 21,18 3,18" fill="#38bdf8" fillOpacity="0.45" stroke="#e0f2fe" strokeWidth="1.5" />
    </svg>
  );
}

function PixelVictoryCrest() {
  return (
    <svg viewBox="0 0 64 48" className="w-16 h-12 sm:w-20 sm:h-15 mx-auto drop-shadow-[3px_3px_0_#000]" shapeRendering="crispEdges" aria-hidden="true">
      {/* Left Pixel Laurel */}
      <rect x="6" y="28" width="4" height="8" fill="#3bc63e" />
      <rect x="10" y="34" width="6" height="4" fill="#3bc63e" />
      <rect x="14" y="38" width="8" height="4" fill="#22c55e" />
      <rect x="4" y="20" width="4" height="8" fill="#4ade80" />
      <rect x="8" y="14" width="4" height="6" fill="#4ade80" />
      {/* Right Pixel Laurel */}
      <rect x="54" y="28" width="4" height="8" fill="#3bc63e" />
      <rect x="48" y="34" width="6" height="4" fill="#3bc63e" />
      <rect x="42" y="38" width="8" height="4" fill="#22c55e" />
      <rect x="56" y="20" width="4" height="8" fill="#4ade80" />
      <rect x="52" y="14" width="4" height="6" fill="#4ade80" />
      {/* Crown Outer Silhouette */}
      <rect x="16" y="14" width="32" height="20" fill="#b45309" />
      <rect x="18" y="12" width="28" height="20" fill="#facc15" />
      {/* Crown Spires */}
      <rect x="16" y="6" width="6" height="10" fill="#facc15" />
      <rect x="29" y="3" width="6" height="13" fill="#fde047" />
      <rect x="42" y="6" width="6" height="10" fill="#facc15" />
      {/* Crown Band & Gems */}
      <rect x="18" y="26" width="28" height="6" fill="#ea580c" />
      <rect x="22" y="27" width="4" height="4" fill="#38e4ff" />
      <rect x="30" y="27" width="4" height="4" fill="#ef4444" />
      <rect x="38" y="27" width="4" height="4" fill="#38e4ff" />
      {/* Bold Pixel Star Emblem */}
      <rect x="30" y="14" width="4" height="10" fill="#0b1f44" />
      <rect x="27" y="17" width="10" height="4" fill="#0b1f44" />
      <rect x="31" y="15" width="2" height="8" fill="#ffffff" />
      <rect x="28" y="18" width="8" height="2" fill="#ffffff" />
    </svg>
  );
}

interface QuadPlayerView {
  tag: 'P1' | 'P2' | 'P3' | 'P4';
  accent: string;
  boxClass: string;
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  alive: boolean;
  downed?: boolean;
  bleedOut?: number;
  reviveProgress?: number;
  gamepadConnected?: boolean;
  controllerLabel?: string | null;
  yawDeg: number;
  currentPOI: string;
  eliminations: number;
  slots: HUDState['slots'];
  activeSlot: number;
  ammo: HUDState['ammo'];
  materials: HUDState['materials'];
  buildMode: boolean;
  selectedBuildPiece: BuildPieceType;
  selectedMaterial: HUDState['selectedMaterial'];
  isReloading: boolean;
  reloadProgress: number;
  isUsingConsumable: boolean;
  consumableProgress: number;
  consumableName: string;
  isScoped: boolean;
  inStorm: boolean;
  isGliding: boolean;
  isSkydiving: boolean;
  altitude: number;
  hitmarkerTimer: number;
  hitmarkerHeadshot: boolean;
  damageFlashTimer: number;
  interactPrompt: string | null;
  interactHoldProgress?: number;
  interactHoldDuration?: number;
  interactHoldLabel?: string | null;
  vehicle?: HUDState['vehicle'];
  boogieTimer: number;
  activeEmoteName?: string | null;
  onBus?: boolean;
}

function SplitPlayerQuadrant({
  p,
  screen,
  duosMode,
}: {
  p: QuadPlayerView;
  screen: HUDState['screen'];
  duosMode?: boolean;
}) {
  const compass = getCompassLabel(p.yawDeg);
  const activeItem = p.slots[p.activeSlot];
  const activeWeaponDef =
    activeItem && activeItem.kind === 'weapon' ? WEAPON_DEFS[activeItem.id as WeaponId] : null;
  const activeAmmoReserve =
    activeWeaponDef && activeWeaponDef.ammoType !== 'none' ? p.ammo[activeWeaponDef.ammoType] : 0;

  return (
    <div
      data-testid={`quad-hud-${p.tag.toLowerCase()}`}
      className={`fixed ${p.boxClass} overflow-hidden pointer-events-none select-none`}
    >
      {/* Storm / Damage Vignette */}
      {p.alive && (p.damageFlashTimer > 0 || p.inStorm) && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow:
              p.damageFlashTimer > 0
                ? 'inset 0 0 55px rgba(220, 38, 38, 0.72)'
                : 'inset 0 0 65px rgba(124, 58, 237, 0.65)',
          }}
        />
      )}

      {/* Scope Overlay Clipped Inside Quadrant */}
      {p.isScoped && screen === 'playing' && (
        <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
          <div
            className="w-56 h-56 rounded-full border-4 border-black relative flex items-center justify-center"
            style={{
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.96)',
              background:
                activeWeaponDef?.id === 'thermal_ar'
                  ? 'radial-gradient(circle, rgba(251,146,60,0.16) 0%, rgba(14,116,144,0.34) 72%, rgba(2,6,23,0.75) 100%)'
                  : undefined,
            }}
          >
            <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-black/90" />
            <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-black/90" />
            <div className="w-1.5 h-1.5 rounded-full bg-red-500/80 relative z-10" />
          </div>
        </div>
      )}

      {/* Top Compass + Player Badge */}
      <div className="absolute top-1.5 left-1/2 -translate-x-1/2 flex flex-col items-center">
        <div
          className="flex items-center gap-3 ps1-font text-sm font-bold ps1-shadow tracking-wider"
          style={{ color: p.accent }}
        >
          <span className="opacity-70 text-xs">{compass.left}</span>
          <span>|</span>
          <span className="text-base">{compass.center}</span>
          <span>|</span>
          <span className="opacity-70 text-xs">{compass.right}</span>
        </div>
        <div className="ps1-ui-font text-[10px] font-bold text-amber-100 ps1-shadow -mt-0.5 whitespace-nowrap flex items-center gap-1.5">
          <span style={{ color: p.accent }}>{p.tag}</span>
          <span>· {p.currentPOI}</span>
          <span className="text-white/80">· {p.eliminations}K</span>
          {p.gamepadConnected ? (
            <span className="px-1.5 py-0.5 rounded-sm bg-[#22c55e] text-[#052e16] text-[9px] font-black uppercase leading-none [text-shadow:none]">
              {p.controllerLabel || 'PAD'}
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded-sm bg-black/65 text-sky-200/90 text-[8px] font-bold uppercase leading-none [text-shadow:none]">
              {p.tag === 'P1' ? 'KB+M' : p.tag === 'P2' ? 'ARROWS/PAD' : 'CONNECT PAD'}
            </span>
          )}
        </div>
      </div>

      {/* Crosshair */}
      {screen === 'playing' && p.alive && !p.isScoped && !p.isSkydiving && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none scale-90">
          <Crosshair
            testId={`${p.tag.toLowerCase()}-crosshair`}
            weaponId={activeWeaponDef ? activeWeaponDef.id : null}
            buildMode={p.buildMode}
            hasConsumable={activeItem?.kind === 'consumable'}
            isAiming={false}
            hitmarkerTimer={p.hitmarkerTimer}
            hitmarkerHeadshot={p.hitmarkerHeadshot}
            tint={p.tag === 'P1' ? undefined : p.accent}
          />
        </div>
      )}

      {/* Bus / Skydive / Eliminated Prompts */}
      {screen === 'bus' && p.onBus && (
        <div className="absolute left-1/2 bottom-16 -translate-x-1/2 bg-[#0b1f44]/92 border border-[#ffe824]/70 px-2.5 py-1 ps1-font text-xs text-[#ffe824] whitespace-nowrap">
          {p.tag}: {p.gamepadConnected ? '[A] JUMP OUT' : p.tag === 'P1' ? '[SPACE] JUMP' : '[RSHIFT] JUMP'}
        </div>
      )}

      {(p.isSkydiving || p.isGliding) && (
        <div className="absolute left-1/2 top-14 -translate-x-1/2 bg-[#0b1f44]/85 border border-white/30 px-2.5 py-0.5 ps1-font text-[11px] whitespace-nowrap" style={{ color: p.accent }}>
          {p.isGliding ? `${p.tag} GLIDING · ${p.altitude}m` : `${p.tag} SKYDIVING · ${p.altitude}m`}
        </div>
      )}

      {!p.alive && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#4a1c24]/90 border border-[#ef4444] px-3 py-1 ps1-font text-xs text-white whitespace-nowrap">
          {p.tag} ELIMINATED
        </div>
      )}

      {/* Downed / Revive / Reload / Interact */}
      {duosMode && p.downed && screen === 'playing' && (
        <div className="absolute left-1/2 top-[26%] -translate-x-1/2 bg-[#7f1d1d]/92 border border-[#f87171] px-2.5 py-1 rounded text-center whitespace-nowrap">
          <div className="fn-ui-font text-[10px] font-black text-white">
            {p.tag} DOWNED ({Math.ceil(p.bleedOut ?? 0)}s)
          </div>
        </div>
      )}

      {(p.reviveProgress ?? 0) > 0 && screen === 'playing' && (
        <div className="absolute left-1/2 top-[38%] -translate-x-1/2 bg-[#0b1936]/92 border border-[#4ade80] px-2.5 py-1 rounded text-[10px] fn-ui-font font-black text-[#4ade80]">
          REVIVING {Math.round((p.reviveProgress ?? 0) * 100)}%
        </div>
      )}

      {p.interactPrompt && !(p.interactHoldProgress && p.interactHoldProgress > 0) && (
        <div className="absolute left-1/2 top-[60%] -translate-x-1/2 bg-black/75 border border-white/35 px-2 py-0.5 text-[10px] ps1-ui-font font-bold text-[#facc15] whitespace-nowrap">
          {p.interactPrompt}
        </div>
      )}

      {p.interactHoldProgress !== undefined && p.interactHoldProgress > 0 && p.interactHoldLabel && (
        <div className="absolute left-1/2 top-[60%] -translate-x-1/2 bg-[#0b1936]/92 border border-[#facc15] px-2.5 py-1 rounded min-w-[120px]">
          <div className="flex justify-between text-[9px] fn-ui-font font-black text-[#ffe824]">
            <span>{p.interactHoldLabel}</span>
            <span>{Math.max(0, (p.interactHoldDuration ?? 1.5) - p.interactHoldProgress).toFixed(1)}s</span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 mt-0.5">
            <div
              className="h-full bg-[#fde047]"
              style={{ width: `${Math.min(100, (p.interactHoldProgress / (p.interactHoldDuration ?? 1.5)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {p.isReloading && (
        <div className="absolute left-1/2 top-[68%] -translate-x-1/2 bg-black/75 px-2 py-0.5 border border-white/30">
          <div className="text-[9px] ps1-ui-font font-bold text-white text-center">RELOAD</div>
          <div className="w-20 h-1 bg-slate-700 mt-0.5">
            <div className="h-full bg-[#facc15]" style={{ width: `${p.reloadProgress * 100}%` }} />
          </div>
        </div>
      )}

      {p.isUsingConsumable && (
        <div className="absolute left-1/2 top-[68%] -translate-x-1/2 bg-black/75 px-2 py-0.5 border border-sky-400">
          <div className="text-[9px] ps1-ui-font font-bold text-sky-300 text-center">
            {p.consumableName.toUpperCase()}
          </div>
          <div className="w-20 h-1 bg-slate-700 mt-0.5">
            <div className="h-full bg-sky-400" style={{ width: `${p.consumableProgress * 100}%` }} />
          </div>
        </div>
      )}

      {p.boogieTimer > 0 && screen === 'playing' && (
        <div className="absolute left-1/2 top-[30%] -translate-x-1/2 bg-[#701a75]/90 border border-[#f0abfc] px-2 py-0.5 ps1-font text-xs text-white">
          ♪ BOOGIE {Math.ceil(p.boogieTimer)}s
        </div>
      )}

      {p.activeEmoteName && screen === 'playing' && (
        <div className="absolute left-1/2 bottom-16 -translate-x-1/2 bg-[#0b1f44]/85 border border-[#ffe824]/70 px-2 py-0.5 text-[9px] fn-ui-font font-bold text-[#ffe824] whitespace-nowrap">
          ♪ {p.activeEmoteName}
        </div>
      )}

      {/* Bottom Left: Vehicle + Vitals */}
      <div className="absolute bottom-2 left-2 w-36 flex flex-col gap-1">
        {p.vehicle?.active && (
          <div className="bg-[#0b1936]/90 border border-[#38e4ff]/70 px-2 py-0.5 rounded text-[10px] fn-ui-font font-black text-[#ffe824] flex items-center justify-between">
            <span className="truncate">{p.vehicle.name}</span>
            <span className="tabular-nums">{p.vehicle.speedKmh}</span>
          </div>
        )}

        {p.buildMode ? (
          <div className="ps1-font text-sm font-black text-white ps1-shadow leading-none tabular-nums">
            {p.materials[p.selectedMaterial]} <span className="text-[10px] uppercase text-[#56c3ff]">{p.selectedMaterial}</span>
          </div>
        ) : activeWeaponDef && activeWeaponDef.ammoType !== 'none' && activeItem ? (
          <div className="ps1-font text-sm font-black text-white ps1-shadow leading-none tabular-nums">
            {activeItem.ammoInMag} <span className="text-slate-300 text-xs">/ {activeAmmoReserve}</span>
          </div>
        ) : null}

        <div className="relative h-3.5 bg-[#06142f]/85 border border-black/80 flex items-center px-1.5">
          <div
            className="absolute inset-y-0 left-0 bg-[#2795f2] transition-all duration-100"
            style={{ width: `${(p.shield / p.maxShield) * 100}%` }}
          />
          <span className="relative z-10 ps1-ui-font text-[9px] font-black text-white ps1-shadow tabular-nums">
            SHD {p.shield}
          </span>
        </div>

        <div className="relative h-4 bg-[#06142f]/85 border border-black/80 flex items-center px-1.5">
          <div
            className="absolute inset-y-0 left-0 bg-[#3bc63e] transition-all duration-100"
            style={{ width: `${(p.health / p.maxHealth) * 100}%` }}
          />
          <span className="relative z-10 ps1-ui-font text-[10px] font-black text-white ps1-shadow tabular-nums">
            + {p.health}
          </span>
        </div>
      </div>

      {/* Bottom Right: Mats + 6-Slot Hotbar */}
      <div className="absolute bottom-2 right-2 flex flex-col items-end gap-0.5">
        <div className="flex items-center gap-1.5 bg-black/55 px-1.5 py-0.5 text-[9px] ps1-ui-font font-bold text-sky-200">
          <span>W:{p.materials.wood}</span>
          <span>S:{p.materials.stone}</span>
          <span>M:{p.materials.metal}</span>
          {p.buildMode && (
            <span className="text-[#38e4ff] uppercase font-black">· {p.selectedBuildPiece}</span>
          )}
        </div>
        <div className="flex items-center gap-0.5">
          {p.slots.map((item, idx) => {
            const selected = !p.buildMode && p.activeSlot === idx;
            const bgRarity = item ? RARITY_COLORS[item.rarity] : 'transparent';
            const isMythic = item?.rarity === 'mythic';
            const isExotic = item?.rarity === 'exotic';
            return (
              <div
                key={idx}
                className={`w-8 h-8 relative flex items-center justify-center ${
                  selected ? 'border-2' : 'border border-white/30 opacity-90'
                }`}
                style={{
                  borderColor: selected ? p.accent : isMythic ? '#fde047' : isExotic ? '#00e5ff' : undefined,
                  backgroundColor: item ? `${bgRarity}99` : 'rgba(8, 22, 51, 0.62)',
                  boxShadow: isMythic
                    ? '0 0 8px rgba(253,224,71,0.7)'
                    : isExotic
                      ? '0 0 8px rgba(0,229,255,0.65)'
                      : undefined,
                }}
              >
                {item && (
                  <img
                    src={getItemSpriteDataUrl(item.kind, item.id, item.rarity)}
                    alt={item.id}
                    className="w-6 h-6 ps1-pixelated pointer-events-none select-none"
                    draggable={false}
                  />
                )}
                {item && item.kind === 'weapon' && WEAPON_DEFS[item.id as WeaponId].infiniteUses ? (
                  <span className="absolute bottom-0 right-0.5 text-[9px] font-black text-white ps1-shadow">∞</span>
                ) : item && item.kind === 'weapon' && WEAPON_DEFS[item.id as WeaponId].magSize > 0 ? (
                  <span className="absolute bottom-0 right-0.5 text-[8px] font-black text-white ps1-shadow tabular-nums">
                    {item.ammoInMag}
                  </span>
                ) : null}
                {item && item.kind === 'consumable' && (
                  <span className="absolute bottom-0 right-0.5 text-[8px] font-black text-white ps1-shadow tabular-nums">
                    ×{item.count}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function GameHUD({
  hud,
  minimapBase,
  touchControlsActive = false,
  isMobilePort = false,
  autoShootEnabled = true,
  onToggleTouchpad,
  onToggleAutoShoot,
  onSelectSlot,
  onSelectBuildPiece,
  onCycleMaterial,
  onDropItem,
  onResetBuilds,
  onOpenEmotes,
  onStopEmote,
  onLaunchBus,
  onJumpBus,
  onResume,
  onPlayAgain,
  onReturnMenu,
  onExitSpectate,
  onSpawnSandboxBot,
}: GameHUDProps) {
  const compass = getCompassLabel(hud.yawDeg);
  const effectiveMobilePort = IS_MOBILE_ONLY_BUILD ? true : Boolean(isMobilePort || touchControlsActive);
  const splitCount: 1 | 2 | 3 | 4 = effectiveMobilePort ? 1 : (hud.splitPlayerCount ?? (hud.twoPlayer && hud.p2 ? 2 : 1));
  const isSplit2P = IS_MOBILE_ONLY_BUILD ? false : Boolean(splitCount === 2 && hud.p2 && hud.screen !== 'gameover');
  const isQuadSplit = IS_MOBILE_ONLY_BUILD ? false : Boolean(splitCount >= 3 && hud.p2 && hud.p3 && hud.screen !== 'gameover');
  const isSplit = IS_MOBILE_ONLY_BUILD ? false : (isSplit2P || isQuadSplit);
  const touchActive = IS_MOBILE_ONLY_BUILD ? true : Boolean(touchControlsActive && !isSplit);
  const [vp, setVp] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));
  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const touchLandscape = touchActive && vp.w > vp.h && vp.h <= 560;
  const touchBossVisible = Boolean(
    touchActive &&
      hud.bossInfo?.alive &&
      Math.hypot(hud.bossInfo.x - hud.playerX, hud.bossInfo.z - hud.playerZ) <= 85
  );
  const p2 = hud.p2;
  const p3 = hud.p3;
  const p4 = hud.p4;
  const p2Compass = p2 ? getCompassLabel(p2.yawDeg) : compass;
  const p1CenterLeft = isSplit2P ? 'left-1/4' : 'left-1/2';

  const activeItem = hud.slots[hud.activeSlot];
  const activeWeaponDef =
    activeItem && activeItem.kind === 'weapon' ? WEAPON_DEFS[activeItem.id as WeaponId] : null;
  const activeAmmoReserve =
    activeWeaponDef && activeWeaponDef.ammoType !== 'none' ? hud.ammo[activeWeaponDef.ammoType] : 0;

  const p2ActiveItem = p2 ? p2.slots[p2.activeSlot] : null;
  const p2ActiveWeaponDef =
    p2ActiveItem && p2ActiveItem.kind === 'weapon' ? WEAPON_DEFS[p2ActiveItem.id as WeaponId] : null;
  const p2AmmoReserve =
    p2 && p2ActiveWeaponDef && p2ActiveWeaponDef.ammoType !== 'none' ? p2.ammo[p2ActiveWeaponDef.ammoType] : 0;

  const allLocalOnBus = Boolean(
    hud.screen === 'bus' &&
      hud.busCanJump &&
      (!p2 || (!p2.isSkydiving && !p2.isGliding)) &&
      (!p3 || (!p3.isSkydiving && !p3.isGliding)) &&
      (!p4 || (!p4.isSkydiving && !p4.isGliding))
  );

  const totalLocalElims =
    hud.eliminations + (p2?.eliminations ?? 0) + (p3?.eliminations ?? 0) + (p4?.eliminations ?? 0);

  if (isQuadSplit && p2 && p3) {
    const p1Quad: QuadPlayerView = {
      tag: 'P1',
      accent: '#38e4ff',
      boxClass: 'top-0 left-0 w-1/2 h-1/2',
      health: hud.health,
      maxHealth: hud.maxHealth,
      shield: hud.shield,
      maxShield: hud.maxShield,
      alive: hud.health > 0,
      downed: hud.p1Downed,
      bleedOut: hud.p1BleedOut,
      reviveProgress: hud.p1ReviveProgress,
      gamepadConnected: hud.p1GamepadConnected,
      controllerLabel: hud.p1ControllerLabel,
      yawDeg: hud.yawDeg,
      currentPOI: hud.currentPOI,
      eliminations: hud.eliminations,
      slots: hud.slots,
      activeSlot: hud.activeSlot,
      ammo: hud.ammo,
      materials: hud.materials,
      buildMode: hud.buildMode,
      selectedBuildPiece: hud.selectedBuildPiece,
      selectedMaterial: hud.selectedMaterial,
      isReloading: hud.isReloading,
      reloadProgress: hud.reloadProgress,
      isUsingConsumable: hud.isUsingConsumable,
      consumableProgress: hud.consumableProgress,
      consumableName: hud.consumableName,
      isScoped: hud.isScoped,
      inStorm: hud.inStorm,
      isGliding: hud.isGliding,
      isSkydiving: Boolean(hud.isSkydiving),
      altitude: hud.altitude ?? 0,
      hitmarkerTimer: hud.hitmarkerTimer,
      hitmarkerHeadshot: hud.hitmarkerHeadshot,
      damageFlashTimer: hud.damageFlashTimer,
      interactPrompt: hud.interactPrompt,
      interactHoldProgress: hud.interactHoldProgress,
      interactHoldDuration: hud.interactHoldDuration,
      interactHoldLabel: hud.interactHoldLabel,
      vehicle: hud.vehicle,
      boogieTimer: hud.boogieTimer ?? 0,
      activeEmoteName: hud.activeEmoteName,
      onBus: hud.busCanJump,
    };

    const p2Quad: QuadPlayerView = {
      ...p2,
      tag: 'P2',
      accent: '#facc15',
      boxClass: 'top-0 left-1/2 w-1/2 h-1/2',
      onBus: !p2.isSkydiving && !p2.isGliding && p2.altitude > 100,
    };

    const p3Quad: QuadPlayerView = {
      ...p3,
      tag: 'P3',
      accent: '#4ade80',
      boxClass: splitCount === 3 ? 'top-1/2 left-0 w-full h-1/2' : 'top-1/2 left-0 w-1/2 h-1/2',
      onBus: !p3.isSkydiving && !p3.isGliding && p3.altitude > 100,
    };

    const p4Quad: QuadPlayerView | null = p4
      ? {
          ...p4,
          tag: 'P4',
          accent: '#f472b6',
          boxClass: 'top-1/2 left-1/2 w-1/2 h-1/2',
          onBus: !p4.isSkydiving && !p4.isGliding && p4.altitude > 100,
        }
      : null;

    return (
      <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
        {/* Screen Grid Dividers */}
        {!allLocalOnBus && (
          <>
            <div className="fixed inset-x-0 top-1/2 -translate-y-1/2 h-[4px] bg-[#040914] border-y border-[#38e4ff]/55 shadow-[0_0_8px_rgba(0,0,0,0.9)] pointer-events-none z-20" />
            <div className="fixed top-0 h-1/2 left-1/2 -translate-x-1/2 w-[4px] bg-[#040914] border-x border-[#facc15]/55 shadow-[0_0_8px_rgba(0,0,0,0.9)] pointer-events-none z-20" />
            {splitCount === 4 && (
              <div className="fixed top-1/2 h-1/2 left-1/2 -translate-x-1/2 w-[4px] bg-[#040914] border-x border-[#f472b6]/55 shadow-[0_0_8px_rgba(0,0,0,0.9)] pointer-events-none z-20" />
            )}
          </>
        )}

        <SplitPlayerQuadrant p={p1Quad} screen={hud.screen} duosMode={hud.duosMode} />
        <SplitPlayerQuadrant p={p2Quad} screen={hud.screen} duosMode={hud.duosMode} />
        <SplitPlayerQuadrant p={p3Quad} screen={hud.screen} duosMode={hud.duosMode} />
        {splitCount === 4 && p4Quad && (
          <SplitPlayerQuadrant p={p4Quad} screen={hud.screen} duosMode={hud.duosMode} />
        )}

        {/* Shared Compact Top-Left Kill Feed */}
        {hud.killFeed.length > 0 && (
          <div className="fixed top-2 left-2 space-y-0.5 max-w-[190px] z-25">
            {hud.killFeed.slice(0, 2).map((k) => (
              <div
                key={k.id}
                className={`px-1.5 py-0.5 text-[10px] ps1-ui-font font-bold truncate ${
                  k.isPlayerInvolved ? 'bg-black/70 text-[#facc15]' : 'bg-black/45 text-slate-200'
                }`}
              >
                {k.killer} [{k.weapon}] {k.victim}
              </div>
            ))}
          </div>
        )}

        {/* Shared Compact Top-Right Minimap & Match Bar */}
        <div className="fixed top-2 right-2 flex flex-col items-end gap-1 scale-[0.68] origin-top-right z-25">
          <MinimapCanvas baseCanvas={minimapBase} hud={hud} />
          <div className="flex items-center gap-2.5 bg-[#071940]/92 border border-white/25 px-2.5 py-1 rounded-sm text-white fn-ui-font text-xs font-extrabold tabular-nums">
            <span className={hud.inStorm ? 'text-purple-300' : 'text-[#56c3ff]'}>
              {hud.gameMode === 'arena_1v1'
                ? '1v1'
                : hud.gameMode === 'sandbox'
                  ? 'Sandbox'
                  : `${hud.stormShrinking ? 'Storm' : `Ph${hud.stormPhase}`} ${formatTime(hud.stormTimer)}`}
            </span>
            <span>ALIVE {hud.playersAlive}</span>
            <span>ELIMS {totalLocalElims}</span>
          </div>
          {hud.hasVaultKeycard && (
            <div
              data-testid="keycard-badge"
              className="px-2 py-0.5 bg-[#713f12]/95 border border-[#facc15] text-[#fde047] fn-ui-font text-[10px] font-black uppercase tracking-wider"
            >
              KEYCARD
            </div>
          )}
        </div>

        {/* Shared Waiting / Event / Team Rumble / Pause Overlays */}
        {hud.eventBannerText && (
          <div className="fixed left-1/2 top-12 -translate-x-1/2 bg-[#0b1f44]/90 border-2 border-[#38e4ff] px-3 py-0.5 ps1-font text-xs text-[#38e4ff] whitespace-nowrap z-25">
            {hud.eventBannerText}
          </div>
        )}

        {hud.screen === 'waiting' && (
          <div className="fixed left-1/2 top-20 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-auto z-25">
            <div className="bg-[#0b1f44]/90 ps1-bevel px-4 py-2 text-center">
              <div className="ps1-font text-base text-[#facc15]">
                {splitCount}P SPLIT-SCREEN · BATTLE BUS INBOUND
              </div>
              <button
                type="button"
                onClick={onLaunchBus}
                className="mt-1.5 px-4 py-1 bg-[#f2d024] text-black ps1-font text-xs font-black ps1-bevel cursor-pointer"
              >
                [SPACE / A] BOARD BUS NOW
              </button>
            </div>
          </div>
        )}

        {hud.screen === 'paused' && (
          <div className="fixed inset-0 bg-black/65 flex items-center justify-center pointer-events-auto z-30">
            <div className="w-full max-w-sm bg-[#0b1f44] ps1-bevel p-5 text-white text-center space-y-3">
              <h2 className="ps1-font text-3xl text-[#facc15] ps1-shadow">PAUSED</h2>
              <p className="ps1-ui-font text-xs text-slate-300">
                {splitCount}P Split · Alive: {hud.playersAlive} · Squad Elims: {totalLocalElims}
              </p>
              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={onResume}
                  className="py-2.5 bg-[#f2d024] hover:bg-[#ffe147] text-black ps1-font text-lg font-black ps1-bevel cursor-pointer"
                >
                  RESUME MATCH
                </button>
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="py-2 bg-[#163a78] hover:bg-[#1e4c9c] text-white ps1-ui-font text-sm font-bold ps1-bevel cursor-pointer"
                >
                  RESTART MATCH
                </button>
                <button
                  type="button"
                  onClick={onReturnMenu}
                  className="py-2 bg-[#4a1c24] hover:bg-[#6b2632] text-white ps1-ui-font text-sm font-bold ps1-bevel cursor-pointer"
                >
                  RETURN TO LOBBY
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Split-Screen Center Divider */}
      {isSplit && !allLocalOnBus && (
        <div className="fixed inset-y-0 left-1/2 -translate-x-1/2 w-[4px] bg-[#040914] border-x border-[#38e4ff]/55 shadow-[0_0_8px_rgba(0,0,0,0.9)] pointer-events-none z-20" />
      )}

      {/* P1 Damage / Storm screen vignette */}
      {(hud.damageFlashTimer > 0 || hud.inStorm) && (
        <div
          className={`fixed inset-y-0 left-0 pointer-events-none ${isSplit ? 'right-1/2' : 'right-0'}`}
          style={{
            boxShadow: hud.damageFlashTimer > 0
              ? 'inset 0 0 70px rgba(220, 38, 38, 0.72)'
              : 'inset 0 0 85px rgba(124, 58, 237, 0.65)',
          }}
        />
      )}

      {/* P2 Damage / Storm screen vignette */}
      {isSplit && p2 && p2.alive && (p2.damageFlashTimer > 0 || p2.inStorm) && (
        <div
          className="fixed inset-y-0 left-1/2 right-0 pointer-events-none"
          style={{
            boxShadow: p2.damageFlashTimer > 0
              ? 'inset 0 0 70px rgba(220, 38, 38, 0.72)'
              : 'inset 0 0 85px rgba(124, 58, 237, 0.65)',
          }}
        />
      )}

      {/* Sniper & Thermal AR Scope Overlay */}
      {hud.isScoped && hud.screen === 'playing' && (
        <div
          className={`fixed inset-y-0 left-0 flex items-center justify-center pointer-events-none overflow-hidden ${
            isSplit ? 'right-1/2' : 'right-0'
          }`}
        >
          <div
            className="w-[74vmin] h-[74vmin] rounded-full border-4 border-black relative flex items-center justify-center"
            style={{
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.96)',
              background:
                activeWeaponDef?.id === 'thermal_ar'
                  ? 'radial-gradient(circle, rgba(251,146,60,0.16) 0%, rgba(14,116,144,0.34) 72%, rgba(2,6,23,0.75) 100%)'
                  : undefined,
            }}
          >
            <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-black/90" />
            <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-black/90" />
            {activeWeaponDef?.id === 'thermal_ar' && (
              <div className="absolute top-5 fn-ui-font text-[10px] font-black tracking-widest text-[#38e4ff] uppercase">
                THERMAL OPTIC
              </div>
            )}
            <div className="w-1.5 h-1.5 rounded-full bg-red-500/80 relative z-10" />
          </div>
        </div>
      )}

      {/* P2 Sniper & Thermal AR Scope Overlay */}
      {isSplit && p2 && p2.isScoped && hud.screen === 'playing' && (
        <div className="fixed inset-y-0 left-1/2 right-0 flex items-center justify-center pointer-events-none overflow-hidden">
          <div
            className="w-[62vmin] h-[62vmin] rounded-full border-4 border-black relative flex items-center justify-center"
            style={{
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.96)',
              background:
                p2ActiveWeaponDef?.id === 'thermal_ar'
                  ? 'radial-gradient(circle, rgba(251,146,60,0.16) 0%, rgba(14,116,144,0.34) 72%, rgba(2,6,23,0.75) 100%)'
                  : undefined,
            }}
          >
            <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-black/90" />
            <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-black/90" />
            {p2ActiveWeaponDef?.id === 'thermal_ar' && (
              <div className="absolute top-4 fn-ui-font text-[10px] font-black tracking-widest text-[#38e4ff] uppercase">
                THERMAL OPTIC
              </div>
            )}
            <div className="w-1.5 h-1.5 rounded-full bg-red-500/80 relative z-10" />
          </div>
        </div>
      )}

      {/* TOP CENTER (or Left Half in 2P): Compact Retro Compass + POI Name */}
      {hud.screen !== 'gameover' && (
        <div className={`fixed ${touchActive ? 'top-1 sm:top-1.5' : 'top-1.5 sm:top-2'} ${p1CenterLeft} -translate-x-1/2 flex flex-col items-center`}>
          <div
            className={`flex items-center ps1-font font-bold text-white ps1-shadow tracking-wider ${
              touchActive
                ? 'gap-2 sm:gap-4 text-xs sm:text-base'
                : 'gap-3 sm:gap-5 text-sm sm:text-base md:text-lg'
            }`}
          >
            <span className="opacity-70 text-[10px] sm:text-xs">{compass.left}</span>
            <span>|</span>
            <span className={`text-white ${touchActive ? 'text-sm sm:text-lg' : 'text-base sm:text-lg md:text-xl'}`}>
              {compass.center}
            </span>
            <span>|</span>
            <span className="opacity-70 text-[10px] sm:text-xs">{compass.right}</span>
          </div>
          <div className="ps1-ui-font text-[9px] sm:text-[10px] font-bold text-amber-200 ps1-shadow -mt-0.5 whitespace-nowrap flex items-center gap-1.5">
            <span>{isSplit ? `P1 · ${hud.currentPOI}` : hud.currentPOI}</span>
            {hud.p1GamepadConnected && (
              <span className="px-1.5 py-0.5 rounded-sm bg-[#22c55e] text-[#052e16] text-[9px] font-black uppercase tracking-wider leading-none [text-shadow:none]">
                {hud.p1ControllerLabel || 'PAD'}
              </span>
            )}
          </div>
          {/* Online Cross-Play Duo Partner Compact Status Pill (desktop or touch landscape below compass) */}
          {hud.onlineDuos?.active && !touchActive && (
            <div
              data-testid="online-duo-partner-hud"
              className={`mt-1 px-2 py-1 rounded border shadow-md min-w-[148px] sm:min-w-[175px] ${
                hud.onlineDuos.partnerDowned
                  ? 'bg-[#7f1d1d]/92 border-[#f87171]'
                  : !hud.onlineDuos.partnerAlive
                    ? 'bg-[#1e1b4b]/90 border-[#a78bfa]'
                    : 'bg-[#06281e]/90 border-[#4ade80]/75'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 text-[9px] fn-ui-font font-black uppercase leading-none">
                <span className="text-[#86efac] truncate max-w-[96px]">{hud.onlineDuos.partnerName}</span>
                <span className="flex items-center gap-1 shrink-0">
                  <span className="px-1 rounded bg-white/15 text-white text-[7.5px]">
                    {hud.onlineDuos.partnerPlatform === 'mobile' ? 'MOB' : 'PC'}
                  </span>
                  <span className="text-sky-200 tabular-nums">{hud.onlineDuos.partnerDistanceM}m</span>
                </span>
              </div>
              {hud.onlineDuos.partnerDowned ? (
                <div className="text-[8.5px] font-black text-red-200 mt-0.5 tabular-nums">
                  DOWNED · {Math.ceil(hud.onlineDuos.partnerBleedOut)}s
                </div>
              ) : !hud.onlineDuos.partnerAlive ? (
                <div className="text-[8.5px] font-black text-purple-200 mt-0.5">
                  {hud.onlineDuos.partnerRebootCardActive ? 'REBOOT AT VAN' : 'ELIMINATED'}
                </div>
              ) : (
                <div className="mt-1 space-y-0.5">
                  <div className="w-full h-1 bg-black/50 overflow-hidden">
                    <div
                      className="h-full bg-[#38bdf8]"
                      style={{ width: `${Math.min(100, Math.max(0, hud.onlineDuos.partnerShield))}%` }}
                    />
                  </div>
                  <div className="w-full h-1.5 bg-black/50 overflow-hidden">
                    <div
                      className="h-full bg-[#4ade80]"
                      style={{ width: `${Math.min(100, Math.max(0, hud.onlineDuos.partnerHp))}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
          {/* Nearby Mythic Boss Health & Shield Bar (desktop inline under compass) */}
          {!touchActive &&
            hud.bossInfo?.alive &&
            Math.hypot(hud.bossInfo.x - hud.playerX, hud.bossInfo.z - hud.playerZ) <= 85 && (
              <div
                data-testid="boss-bar"
                className="mt-1 bg-[#120b1f]/88 border border-[#facc15]/85 px-2.5 py-0.5 rounded-sm min-w-[165px] sm:min-w-[200px] shadow-lg"
              >
                <div className="flex items-center justify-between gap-2 text-[9px] fn-ui-font font-black uppercase tracking-wider text-[#fde047]">
                  <span>{hud.bossInfo.name}</span>
                  <span className="text-white tabular-nums">
                    {Math.round(hud.bossInfo.shield + hud.bossInfo.hp)} / {hud.bossInfo.maxShield + hud.bossInfo.maxHp}
                  </span>
                </div>
                <div className="w-full h-1 bg-slate-900 mt-0.5 overflow-hidden">
                  <div
                    className="h-full bg-[#38e4ff]"
                    style={{ width: `${Math.max(0, Math.min(100, (hud.bossInfo.shield / Math.max(1, hud.bossInfo.maxShield)) * 100))}%` }}
                  />
                </div>
                <div className="w-full h-1.5 bg-slate-900 mt-[1px] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#dc2626] to-[#facc15]"
                    style={{ width: `${Math.max(0, Math.min(100, (hud.bossInfo.hp / Math.max(1, hud.bossInfo.maxHp)) * 100))}%` }}
                  />
                </div>
              </div>
            )}
        </div>
      )}

      {/* Touch-only repositioned Online Duo Partner HUD (clear of vitals/EMOTE/compass) */}
      {hud.screen !== 'gameover' && touchActive && hud.onlineDuos?.active && (
        <div
          data-testid="online-duo-partner-hud"
          className={`fixed left-1/2 -translate-x-1/2 px-2 py-1 rounded border shadow-md w-[150px] z-20 ${
            hud.onlineDuos.partnerDowned
              ? 'bg-[#7f1d1d]/92 border-[#f87171]'
              : !hud.onlineDuos.partnerAlive
                ? 'bg-[#1e1b4b]/90 border-[#a78bfa]'
                : 'bg-[#06281e]/90 border-[#4ade80]/75'
          }`}
          style={{ top: touchLandscape ? '44px' : '118px' }}
        >
          <div className="flex items-center justify-between gap-1 text-[8.5px] fn-ui-font font-black uppercase leading-none">
            <span className="text-[#86efac] truncate max-w-[82px]">{hud.onlineDuos.partnerName}</span>
            <span className="flex items-center gap-1 shrink-0">
              <span className="px-1 rounded bg-white/15 text-white text-[7px]">
                {hud.onlineDuos.partnerPlatform === 'mobile' ? 'MOB' : 'PC'}
              </span>
              <span className="text-sky-200 tabular-nums">{hud.onlineDuos.partnerDistanceM}m</span>
            </span>
          </div>
          {hud.onlineDuos.partnerDowned ? (
            <div className="text-[8px] font-black text-red-200 mt-0.5 tabular-nums">
              DOWNED · {Math.ceil(hud.onlineDuos.partnerBleedOut)}s
            </div>
          ) : !hud.onlineDuos.partnerAlive ? (
            <div className="text-[8px] font-black text-purple-200 mt-0.5">
              {hud.onlineDuos.partnerRebootCardActive ? 'REBOOT AT VAN' : 'ELIMINATED'}
            </div>
          ) : (
            <div className="mt-0.5 space-y-0.5">
              <div className="w-full h-1 bg-black/50 overflow-hidden">
                <div
                  className="h-full bg-[#38bdf8]"
                  style={{ width: `${Math.min(100, Math.max(0, hud.onlineDuos.partnerShield))}%` }}
                />
              </div>
              <div className="w-full h-1 bg-black/50 overflow-hidden">
                <div
                  className="h-full bg-[#4ade80]"
                  style={{ width: `${Math.min(100, Math.max(0, hud.onlineDuos.partnerHp))}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Touch-only repositioned Mythic Boss Bar (never overlaps compass, vitals, timer, or beginner hint) */}
      {hud.screen !== 'gameover' && touchBossVisible && hud.bossInfo && (
        <div
          data-testid="boss-bar"
          className="fixed left-1/2 -translate-x-1/2 bg-[#120b1f]/90 border border-[#facc15]/85 px-2.5 py-0.5 rounded-sm w-[166px] shadow-lg z-20"
          style={{ top: touchLandscape ? '44px' : '116px' }}
        >
          <div className="flex items-center justify-between gap-1.5 text-[8.5px] fn-ui-font font-black uppercase tracking-wider text-[#fde047]">
            <span className="truncate">{hud.bossInfo.name}</span>
            <span className="text-white tabular-nums shrink-0">
              {Math.round(hud.bossInfo.shield + hud.bossInfo.hp)} / {hud.bossInfo.maxShield + hud.bossInfo.maxHp}
            </span>
          </div>
          <div className="w-full h-1 bg-slate-900 mt-0.5 overflow-hidden">
            <div
              className="h-full bg-[#38e4ff]"
              style={{ width: `${Math.max(0, Math.min(100, (hud.bossInfo.shield / Math.max(1, hud.bossInfo.maxShield)) * 100))}%` }}
            />
          </div>
          <div className="w-full h-1.5 bg-slate-900 mt-[1px] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#dc2626] to-[#facc15]"
              style={{ width: `${Math.max(0, Math.min(100, (hud.bossInfo.hp / Math.max(1, hud.bossInfo.maxHp)) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {/* P2 TOP COMPASS + POI (Right Half in 2P) */}
      {isSplit && p2 && (
        <div className="fixed top-2.5 left-[75%] -translate-x-1/2 flex flex-col items-center">
          <div className="flex items-center gap-5 md:gap-7 ps1-font text-base md:text-xl font-bold text-[#facc15] ps1-shadow tracking-wider">
            <span className="opacity-70 text-sm">{p2Compass.left}</span>
            <span>|</span>
            <span className="text-[#facc15] text-xl md:text-2xl">{p2Compass.center}</span>
            <span>|</span>
            <span className="opacity-70 text-sm">{p2Compass.right}</span>
          </div>
          <div className="ps1-ui-font text-[11px] font-bold text-amber-200 ps1-shadow -mt-0.5 whitespace-nowrap flex items-center gap-1.5">
            <span>P2 · {p2.currentPOI}</span>
            {p2.gamepadConnected && (
              <span className="px-1.5 py-0.5 rounded-sm bg-[#22c55e] text-[#052e16] text-[9px] font-black uppercase tracking-wider leading-none [text-shadow:none]">
                {p2.controllerLabel || 'PAD'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* TOP LEFT: Kill Feed (tucked clear on small touchscreens) */}
      {hud.screen !== 'gameover' && (
        <div
          className={`fixed left-2.5 space-y-0.5 max-w-[170px] sm:max-w-[210px] ${
            touchActive ? 'hidden sm:block top-28' : 'top-2.5'
          }`}
        >
          {hud.killFeed.map((k) => (
            <div
              key={k.id}
              className={`px-1.5 py-0.5 text-[10px] ps1-ui-font font-bold ps1-shadow truncate ${
                k.isPlayerInvolved ? 'bg-black/65 text-[#facc15]' : 'bg-black/45 text-slate-200'
              }`}
            >
              {k.killer} [{k.weapon}] {k.victim}
            </div>
          ))}
        </div>
      )}

      {/* TOP RIGHT: Minimap + Storm Timer / Players Alive / Eliminations + Materials */}
      {hud.screen !== 'gameover' && (
        <div
          className={`fixed top-1.5 right-1.5 flex flex-col items-end gap-1 ${
            touchActive
              ? touchLandscape
                ? 'scale-[0.74] origin-top-right'
                : 'scale-[0.82] origin-top-right'
              : 'sm:top-2 sm:right-2'
          }`}
        >
          <MinimapCanvas baseCanvas={minimapBase} hud={hud} />

          <div className="flex items-center gap-2 fn-skew bg-[#071940]/85 border border-white/15 px-2 sm:px-2.5 py-1 rounded-sm text-white fn-ui-font text-[10px] sm:text-[11px] font-extrabold tabular-nums shadow-md">
            <div className="fn-unskew flex items-center gap-2 sm:gap-2.5">
              {hud.gameMode === 'arena_1v1' ? (
                <span className="text-[#ffe824] font-black">1v1</span>
              ) : hud.gameMode === 'sandbox' ? (
                <span className="text-[#4ade80] font-black">Sandbox</span>
              ) : (
                <span className={hud.inStorm ? 'text-purple-300' : 'text-[#56c3ff]'}>
                  {hud.stormShrinking ? 'Storm' : `Ph${hud.stormPhase}`} {formatTime(hud.stormTimer)}
                </span>
              )}
              <span aria-label="Players alive" className="flex items-center gap-0.5">
                <span className="text-sky-200/75 text-[9px]">ALV</span>
                <span>{hud.playersAlive}</span>
              </span>
              <span aria-label="Eliminations" className="flex items-center gap-0.5">
                <span className="text-sky-200/75 text-[9px]">ELM</span>
                <span>{hud.eliminations + (p2 ? p2.eliminations : 0)}</span>
              </span>
            </div>
          </div>

          {hud.hasVaultKeycard && (
            <div
              data-testid="keycard-badge"
              className="px-2 py-0.5 bg-[#713f12]/95 border border-[#facc15] text-[#fde047] fn-ui-font text-[9px] font-black uppercase tracking-wider shadow"
            >
              Vault Keycard
            </div>
          )}

          {!isSplit && (
            <div className="flex items-center gap-1 mt-0.5">
              {(
                [
                  { id: 'wood', label: 'W', count: hud.materials.wood },
                  { id: 'stone', label: 'S', count: hud.materials.stone },
                  { id: 'metal', label: 'M', count: hud.materials.metal },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={onCycleMaterial}
                  aria-label={`${m.label} ${m.count}`}
                  className={`pointer-events-auto cursor-pointer flex flex-col items-center px-1 py-0.5 bg-black/50 border ${
                    hud.selectedMaterial === m.id && hud.buildMode ? 'border-white' : 'border-white/25'
                  }`}
                  title={`Material: ${m.id}`}
                >
                  <img
                    src={getItemSpriteDataUrl('material', m.id)}
                    alt={m.id}
                    className="w-4 h-4 sm:w-5 sm:h-5 ps1-pixelated pointer-events-none"
                    draggable={false}
                  />
                  <span className="ps1-ui-font text-[10px] font-bold text-white tabular-nums ps1-shadow -mt-0.5">
                    {m.count}
                  </span>
                </button>
              ))}
            </div>
          )}

          {(hud.gameMode === 'arena_1v1' || hud.gameMode === 'sandbox') && hud.screen === 'playing' && (
            <div
              className={`flex ${
                touchActive ? 'flex-row items-center gap-1' : 'flex-col items-end gap-1'
              } mt-0.5 pointer-events-auto`}
            >
              {hud.gameMode === 'sandbox' && (
                <div
                  data-testid="sandbox-bar"
                  className="fn-skew px-2 py-0.5 rounded-sm bg-[#0b2663]/90 border border-[#4ade80]/70 text-[#4ade80] fn-ui-font text-[9.5px] font-black uppercase shadow-md whitespace-nowrap"
                >
                  <span className="fn-unskew flex items-center gap-1">
                    <span>BOTS: {hud.sandboxBotCount ?? 0}</span>
                    {onSpawnSandboxBot && (
                      <button
                        type="button"
                        data-testid="spawn-sandbox-bot-btn"
                        onClick={onSpawnSandboxBot}
                        className="px-1.5 py-0.5 rounded-sm bg-[#4ade80] hover:bg-[#86efac] text-[#052e16] cursor-pointer text-[9px] font-black"
                      >
                        {touchActive ? '+BOT' : '[N] SPAWN'}
                      </button>
                    )}
                  </span>
                </div>
              )}
              {onResetBuilds && (
                <button
                  type="button"
                  data-testid="reset-builds-btn"
                  onClick={onResetBuilds}
                  className="fn-skew px-2 py-0.5 rounded-sm bg-[#0b2663]/90 hover:bg-[#194cb5] border border-[#38e4ff]/70 text-[#38e4ff] hover:text-white fn-ui-font text-[9.5px] font-black uppercase cursor-pointer shadow-md transition-colors whitespace-nowrap"
                  title="Clear all player builds [K]"
                >
                  <span className="fn-unskew block">
                    {touchActive ? 'RESET' : isSplit ? 'RESET BUILDS' : '[K] RESET BUILDS'}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Team Rumble Scoreboard */}
      {hud.teamScore && hud.screen === 'playing' && (
        <div
          data-testid="team-rumble-board"
          className={`fixed ${p1CenterLeft} top-14 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none z-20`}
        >
          <div className="fn-skew flex items-center bg-[#071940]/92 border border-white/25 rounded-sm shadow-lg overflow-hidden">
            <div className="fn-unskew flex items-center gap-2 px-3 py-1 bg-[#1d4ed8]/85 text-white fn-ui-font text-xs font-black tabular-nums">
              <span className="text-[10px] text-sky-200">BLUE</span>
              <span className="text-base">{hud.teamScore.blue}</span>
            </div>
            <div className="fn-unskew px-2.5 py-1 text-[10px] fn-ui-font font-black text-[#ffe824] tracking-wider">
              TO {hud.teamScore.goal}
            </div>
            <div className="fn-unskew flex items-center gap-2 px-3 py-1 bg-[#b91c1c]/85 text-white fn-ui-font text-xs font-black tabular-nums">
              <span className="text-base">{hud.teamScore.red}</span>
              <span className="text-[10px] text-red-200">RED</span>
            </div>
          </div>
          {(hud.teamScore.respawnIn ?? 0) > 0 && (
            <div className="bg-[#071940]/90 border border-[#38e4ff] px-3 py-0.5 text-[11px] fn-ui-font font-black text-[#38e4ff] tabular-nums">
              RESPAWNING IN {Math.ceil(hud.teamScore.respawnIn ?? 0)}s...
            </div>
          )}
        </div>
      )}

      {/* Gun Game Tier Bar */}
      {hud.gunGame && hud.screen === 'playing' && (
        <div
          data-testid="gun-game-bar"
          className={`fixed ${p1CenterLeft} top-14 -translate-x-1/2 pointer-events-none z-20`}
        >
          <div className="fn-skew bg-[#071940]/92 border border-[#fb923c]/75 px-3.5 py-1 rounded-sm shadow-lg">
            <div className="fn-unskew flex items-center gap-3 text-[11px] fn-ui-font font-black whitespace-nowrap">
              <span className="text-[#fb923c] tabular-nums">
                TIER {hud.gunGame.level}/{hud.gunGame.maxLevel}
              </span>
              <span className="text-white">{hud.gunGame.currentWeaponName}</span>
              {hud.gunGame.nextWeaponName && (
                <span className="text-sky-200/80 text-[10px]">
                  NEXT: {hud.gunGame.nextWeaponName}
                </span>
              )}
              <span className="text-[#ffe824] text-[10px] tabular-nums border-l border-white/20 pl-2">
                LEAD {hud.gunGame.leaderLevel}/{hud.gunGame.maxLevel}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Spectator Mode Banner */}
      {hud.spectating?.active && (
        <div
          data-testid="spectator-banner"
          className="fixed left-1/2 bottom-16 sm:bottom-20 -translate-x-1/2 bg-[#071940]/94 border-2 border-[#38e4ff] px-3.5 py-2 rounded-md shadow-2xl flex items-center gap-3 pointer-events-auto z-30 max-w-[92vw]"
        >
          <div className="min-w-0">
            <div className="fn-ui-font text-[9.5px] font-black uppercase tracking-widest text-[#38e4ff]">
              Spectating ({hud.spectating.targetIndex + 1}/{hud.spectating.targetCount}) · [A/D] Switch
            </div>
            <div className="fn-font text-lg font-black text-white leading-tight truncate">
              {hud.spectating.targetName}{' '}
              <span className="fn-ui-font text-[11px] font-extrabold text-[#4ade80] tabular-nums ml-1">
                {hud.spectating.targetHp} HP
              </span>
              <span className="fn-ui-font text-[11px] font-extrabold text-[#38bdf8] tabular-nums ml-1">
                {hud.spectating.targetShield} SHD
              </span>
            </div>
          </div>
          {onExitSpectate && (
            <button
              type="button"
              data-testid="leave-spectate-btn"
              onClick={onExitSpectate}
              className="px-3 py-1.5 rounded-sm bg-[#ffe824] hover:bg-[#fff066] text-[#0b1936] fn-ui-font text-[11px] font-black uppercase cursor-pointer whitespace-nowrap shrink-0"
            >
              View Summary
            </button>
          )}
        </div>
      )}

      {/* P1 Damage Direction Arcs */}
      {hud.screen === 'playing' && hud.damageDirections && hud.damageDirections.length > 0 && (
        <div
          data-testid="damage-direction-arcs"
          className={`fixed ${p1CenterLeft} top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 pointer-events-none z-15`}
        >
          {hud.damageDirections.map((arc) => {
            const opacity = Math.min(1, Math.max(0, arc.timer / Math.max(0.01, arc.maxTimer)));
            const deg = (arc.angleRad * 180) / Math.PI;
            return (
              <div
                key={arc.id}
                className="absolute inset-0 flex items-start justify-center"
                style={{
                  transform: `rotate(${deg}deg)`,
                  opacity,
                }}
              >
                <div
                  className="w-16 h-3 rounded-b-full bg-gradient-to-b from-[#ef4444] via-[#dc2626] to-transparent"
                  style={{
                    boxShadow: '0 0 12px rgba(239, 68, 68, 0.9)',
                  }}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* P1 CENTER: Weapon-Specific Crosshair, Hitmarker, Mobile Auto-Fire Cue */}
      {hud.screen === 'playing' && !hud.isScoped && (
        <div className={`fixed ${p1CenterLeft} top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none`}>
          <Crosshair
            testId="p1-crosshair"
            weaponId={activeWeaponDef ? activeWeaponDef.id : null}
            buildMode={hud.buildMode}
            hasConsumable={activeItem?.kind === 'consumable'}
            isAiming={hud.isAiming}
            hitmarkerTimer={hud.hitmarkerTimer}
            hitmarkerHeadshot={hud.hitmarkerHeadshot}
            hitmarkerShieldBreak={hud.hitmarkerShieldBreak}
            hitmarkerElim={hud.hitmarkerElim}
          />
          {touchActive && hud.touchAutoShooting && (
            <div
              data-testid="hud-autofire-active"
              className="mt-2 px-1.5 py-0.5 rounded-sm bg-[#22c55e]/90 border border-[#86efac] text-[#052e16] fn-ui-font text-[8px] font-black uppercase tracking-wider text-center whitespace-nowrap shadow"
            >
              AUTO FIRE
            </div>
          )}
        </div>
      )}

      {/* P2 CENTER: Weapon-Specific Crosshair, Hitmarker (Right Half in 2P) */}
      {isSplit && p2 && p2.alive && hud.screen === 'playing' && !p2.isSkydiving && (
        <div className="fixed left-[75%] top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <Crosshair
            testId="p2-crosshair"
            weaponId={p2ActiveWeaponDef ? p2ActiveWeaponDef.id : null}
            buildMode={p2.buildMode}
            hasConsumable={p2ActiveItem?.kind === 'consumable'}
            isAiming={false}
            hitmarkerTimer={p2.hitmarkerTimer}
            hitmarkerHeadshot={p2.hitmarkerHeadshot}
            tint="#facc15"
          />
        </div>
      )}

      {/* Harvesting Weak-Point Ring */}
      {hud.weakPointActive && hud.screen === 'playing' && (
        <div
          className="fixed -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{ left: `${isSplit ? hud.weakPointScreenX * 0.5 : hud.weakPointScreenX}%`, top: `${hud.weakPointScreenY}%` }}
        >
          <div className="w-7 h-7 rounded-full border-2 border-[#38e4ff] bg-[#38bdf8]/25 flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-white" />
          </div>
        </div>
      )}

      {/* Target Durability Bar */}
      {hud.targetDurability && hud.screen === 'playing' && (
        <div className={`fixed ${p1CenterLeft} top-[38%] -translate-x-1/2 bg-black/70 px-3 py-1 border border-white/30`}>
          <div className="text-[11px] ps1-ui-font font-bold text-white text-center mb-0.5">
            {hud.targetDurability.name} ({hud.targetDurability.hp}/{hud.targetDurability.maxHp})
          </div>
          <div className="w-36 h-2 bg-slate-800">
            <div
              className="h-full bg-amber-400"
              style={{ width: `${(hud.targetDurability.hp / hud.targetDurability.maxHp) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Floating Damage Numbers */}
      {hud.damageNumbers.map((dn) => (
        <div
          key={dn.id}
          className={`fixed fn-dmg-pop fn-font font-black pointer-events-none flex items-center gap-1 whitespace-nowrap ${
            dn.isHeadshot
              ? 'text-3xl text-[#facc15]'
              : dn.shieldBreak
                ? 'text-2xl text-[#38e4ff]'
                : dn.isShield
                  ? 'text-2xl text-[#38bdf8]'
                  : 'text-2xl text-white'
          }`}
          style={{
            left: `${isSplit ? dn.x * 0.5 : dn.x}%`,
            top: `${dn.y}%`,
          }}
        >
          <span>{dn.amount}</span>
          {dn.shieldBreak && (
            <span className="text-[10px] fn-ui-font font-black uppercase bg-[#0ea5e9] text-white px-1 py-0.5 rounded-sm">
              CRACK
            </span>
          )}
        </div>
      ))}

      {/* P1 Interaction / Hold-to-Open Chest / Build Edit / Auto-Mat / Reload / Healing Banners */}
      {hud.interactPrompt && !(hud.interactHoldProgress && hud.interactHoldProgress > 0) && (
        <div className={`fixed ${p1CenterLeft} top-[59%] -translate-x-1/2 bg-black/75 border border-white/40 px-3 py-1 text-xs md:text-sm ps1-ui-font font-bold text-[#facc15] ps1-shadow whitespace-nowrap`}>
          {hud.interactPrompt}
        </div>
      )}

      {hud.interactHoldProgress !== undefined && hud.interactHoldProgress > 0 && hud.interactHoldLabel && (
        <div
          data-testid="chest-hold-progress"
          className={`fixed ${p1CenterLeft} top-[58%] -translate-x-1/2 bg-[#0b1936]/92 border-2 border-[#facc15] px-4 py-2 rounded-md shadow-lg min-w-[176px]`}
        >
          <div className="flex items-center justify-between gap-3 text-[11px] fn-ui-font font-black text-[#ffe824] uppercase tracking-wider">
            <span>{hud.interactHoldLabel}</span>
            <span className="tabular-nums text-white">
              {Math.max(0, (hud.interactHoldDuration ?? 1.5) - hud.interactHoldProgress).toFixed(1)}s
            </span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-sm overflow-hidden mt-1.5">
            <div
              className="h-full bg-gradient-to-r from-[#f59e0b] to-[#fde047]"
              style={{ width: `${Math.min(100, (hud.interactHoldProgress / (hud.interactHoldDuration ?? 1.5)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Canyon / Island P1 Vehicle Speedometer HUD */}
      {hud.vehicle?.active && (
        <div
          data-testid="vehicle-hud"
          className={`fixed ${p1CenterLeft} ${touchActive ? 'bottom-16 sm:bottom-20' : 'bottom-24'} -translate-x-1/2 bg-[#0b1936]/92 border-2 ${
            hud.vehicle.boosting ? 'border-[#fde047]' : 'border-[#38e4ff]/70'
          } px-3.5 py-1.5 rounded-md shadow-xl flex flex-col items-center min-w-[175px] sm:min-w-[210px]`}
        >
          <div className="flex items-baseline gap-2">
            <span className="fn-ui-font text-[9.5px] font-black tracking-widest uppercase text-[#38e4ff]">
              {hud.vehicle.name}
            </span>
            <span className="fn-font text-2xl font-black tabular-nums leading-none text-[#ffe824]">
              {hud.vehicle.speedKmh}
            </span>
            <span className="fn-ui-font text-[9.5px] font-extrabold text-white/80">KM/H</span>
          </div>
          {!touchActive && (
            <div className="fn-ui-font text-[9.5px] font-bold text-sky-100/85 mt-0.5 whitespace-nowrap">
              {hud.p1GamepadConnected
                ? 'L-Stick Steer · RT/LT Gas/Brake · L3 Boost · X Exit'
                : 'W/S Drive · A/D Steer · Shift Boost · [E] Exit'}
            </div>
          )}
        </div>
      )}

      {/* P2 Vehicle Speedometer HUD */}
      {isSplit && p2?.vehicle?.active && (
        <div
          data-testid="p2-vehicle-hud"
          className={`fixed left-[75%] bottom-28 -translate-x-1/2 bg-[#0b1936]/92 border-2 ${
            p2.vehicle.boosting ? 'border-[#fde047]' : 'border-[#facc15]/75'
          } px-4 py-1.5 rounded-md shadow-xl flex flex-col items-center min-w-[205px]`}
        >
          <div className="flex items-baseline gap-2">
            <span className="fn-ui-font text-[10px] font-black tracking-widest uppercase text-[#facc15]">
              P2 · {p2.vehicle.name}
            </span>
            <span className="fn-font text-2xl font-black tabular-nums leading-none text-white">
              {p2.vehicle.speedKmh}
            </span>
            <span className="fn-ui-font text-[10px] font-extrabold text-white/80">KM/H</span>
          </div>
          <div className="fn-ui-font text-[9px] font-bold text-amber-100/90 mt-0.5 whitespace-nowrap">
            {p2.gamepadConnected ? 'L-Stick/RT Drive · L3 Boost · X Exit' : 'Arrows Drive · Shift Boost · [.] Exit'}
          </div>
        </div>
      )}

      {/* Duos Downed (DBNO) & Revive Progress HUD — P1 */}
      {hud.duosMode && hud.screen === 'playing' && hud.p1Downed && (
        <div
          data-testid="p1-downed-banner"
          className={`fixed ${p1CenterLeft} top-[30%] -translate-x-1/2 bg-[#7f1d1d]/95 border-2 border-[#f87171] px-4 py-2 rounded-md shadow-xl min-w-[215px] text-center`}
        >
          <div className="fn-font text-xl font-black uppercase text-white tracking-wider leading-none">
            DOWNED!
          </div>
          <div className="fn-ui-font text-[10px] font-bold text-red-100 mt-1 tabular-nums">
            Bleed out in {Math.ceil(hud.p1BleedOut ?? 0)}s ·{' '}
            {hud.onlineDuos?.active
              ? `${hud.onlineDuos.partnerName} hold [E] to revive`
              : 'P2 hold [.] / X to revive'}
          </div>
          <div className="w-full h-2 bg-black/50 rounded-sm overflow-hidden mt-1.5">
            <div
              className="h-full bg-[#ef4444]"
              style={{ width: `${Math.min(100, Math.max(0, ((hud.p1BleedOut ?? 0) / 30) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {hud.duosMode && hud.screen === 'playing' && (hud.p1ReviveProgress ?? 0) > 0 && (
        <div
          data-testid="p1-revive-bar"
          className={`fixed ${p1CenterLeft} top-[44%] -translate-x-1/2 bg-[#0b1936]/95 border-2 border-[#4ade80] px-4 py-1.5 rounded-md shadow-lg min-w-[180px]`}
        >
          <div className="flex items-center justify-between text-[11px] fn-ui-font font-black text-[#4ade80] uppercase">
            <span>
              {hud.p1Downed
                ? 'BEING REVIVED'
                : hud.onlineDuos?.active
                  ? `REVIVING ${hud.onlineDuos.partnerName.toUpperCase()}`
                  : 'REVIVING P2'}
            </span>
            <span className="tabular-nums text-white">{Math.round((hud.p1ReviveProgress ?? 0) * 100)}%</span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-sm overflow-hidden mt-1">
            <div
              className="h-full bg-[#4ade80]"
              style={{ width: `${Math.min(100, (hud.p1ReviveProgress ?? 0) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Duos Downed (DBNO) & Revive Progress HUD — P2 */}
      {isSplit && p2 && hud.duosMode && hud.screen === 'playing' && p2.downed && (
        <div
          data-testid="p2-downed-banner"
          className="fixed left-[75%] top-[30%] -translate-x-1/2 bg-[#7f1d1d]/95 border-2 border-[#f87171] px-4 py-2 rounded-md shadow-xl min-w-[205px] text-center"
        >
          <div className="fn-font text-xl font-black uppercase text-[#facc15] tracking-wider leading-none">
            P2 DOWNED!
          </div>
          <div className="fn-ui-font text-[10px] font-bold text-red-100 mt-1 tabular-nums">
            Bleed out in {Math.ceil(p2.bleedOut ?? 0)}s · P1 hold [E] to revive
          </div>
          <div className="w-full h-2 bg-black/50 rounded-sm overflow-hidden mt-1.5">
            <div
              className="h-full bg-[#ef4444]"
              style={{ width: `${Math.min(100, Math.max(0, ((p2.bleedOut ?? 0) / 30) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {isSplit && p2 && hud.duosMode && hud.screen === 'playing' && (p2.reviveProgress ?? 0) > 0 && (
        <div
          data-testid="p2-revive-bar"
          className="fixed left-[75%] top-[44%] -translate-x-1/2 bg-[#0b1936]/95 border-2 border-[#4ade80] px-4 py-1.5 rounded-md shadow-lg min-w-[175px]"
        >
          <div className="flex items-center justify-between text-[11px] fn-ui-font font-black text-[#4ade80] uppercase">
            <span>{p2.downed ? 'BEING REVIVED' : 'REVIVING P1'}</span>
            <span className="tabular-nums text-white">{Math.round((p2.reviveProgress ?? 0) * 100)}%</span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-sm overflow-hidden mt-1">
            <div
              className="h-full bg-[#4ade80]"
              style={{ width: `${Math.min(100, (p2.reviveProgress ?? 0) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {hud.editPrompt && !hud.interactPrompt && hud.screen === 'playing' && (
        <div className={`fixed ${p1CenterLeft} top-[54%] -translate-x-1/2 bg-[#071940]/85 border border-[#38e4ff]/70 px-2.5 py-0.5 text-[11px] fn-ui-font font-extrabold text-[#38e4ff] whitespace-nowrap rounded-sm shadow`}>
          {hud.editPrompt}
        </div>
      )}

      {hud.autoMatNotice && hud.screen === 'playing' && (
        <div className={`fixed ${p1CenterLeft} top-[48%] -translate-x-1/2 bg-[#0b2663]/90 border border-[#ffe824]/70 px-3 py-0.5 text-[11px] fn-ui-font font-black text-[#ffe824] whitespace-nowrap rounded-sm shadow`}>
          {hud.autoMatNotice}
        </div>
      )}

      {p2?.interactPrompt && isSplit && !(p2.interactHoldProgress && p2.interactHoldProgress > 0) && (
        <div className="fixed left-[75%] top-[59%] -translate-x-1/2 bg-black/75 border border-[#facc15]/60 px-3 py-1 text-xs ps1-ui-font font-bold text-[#facc15] ps1-shadow whitespace-nowrap">
          {p2.interactPrompt}
        </div>
      )}

      {p2 && isSplit && p2.interactHoldProgress !== undefined && p2.interactHoldProgress > 0 && p2.interactHoldLabel && (
        <div className="fixed left-[75%] top-[58%] -translate-x-1/2 bg-[#0b1936]/92 border-2 border-[#facc15] px-4 py-2 rounded-md shadow-lg min-w-[164px]">
          <div className="flex items-center justify-between gap-2 text-[11px] fn-ui-font font-black text-[#ffe824] uppercase">
            <span>{p2.interactHoldLabel}</span>
            <span className="tabular-nums text-white">
              {Math.max(0, (p2.interactHoldDuration ?? 1.5) - p2.interactHoldProgress).toFixed(1)}s
            </span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-sm overflow-hidden mt-1.5">
            <div
              className="h-full bg-gradient-to-r from-[#f59e0b] to-[#fde047]"
              style={{ width: `${Math.min(100, (p2.interactHoldProgress / (p2.interactHoldDuration ?? 1.5)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {hud.isReloading && (
        <div className={`fixed ${p1CenterLeft} top-[65%] -translate-x-1/2 bg-black/75 px-3 py-1 border border-white/30`}>
          <div className="text-[11px] ps1-ui-font font-bold text-white text-center">RELOADING...</div>
          <div className="w-28 h-1.5 bg-slate-700 mt-1">
            <div className="h-full bg-[#facc15]" style={{ width: `${hud.reloadProgress * 100}%` }} />
          </div>
        </div>
      )}

      {isSplit && p2 && p2.isReloading && (
        <div className="fixed left-[75%] top-[65%] -translate-x-1/2 bg-black/75 px-3 py-1 border border-white/30">
          <div className="text-[11px] ps1-ui-font font-bold text-[#facc15] text-center">RELOADING...</div>
          <div className="w-28 h-1.5 bg-slate-700 mt-1">
            <div className="h-full bg-[#facc15]" style={{ width: `${p2.reloadProgress * 100}%` }} />
          </div>
        </div>
      )}

      {hud.isUsingConsumable && (
        <div className={`fixed ${p1CenterLeft} top-[65%] -translate-x-1/2 bg-black/75 px-3 py-1 border border-sky-400`}>
          <div className="text-[11px] ps1-ui-font font-bold text-sky-300 text-center">
            USING {hud.consumableName.toUpperCase()}
          </div>
          <div className="w-32 h-1.5 bg-slate-700 mt-1">
            <div className="h-full bg-sky-400" style={{ width: `${hud.consumableProgress * 100}%` }} />
          </div>
        </div>
      )}

      {isSplit && p2 && p2.isUsingConsumable && (
        <div className="fixed left-[75%] top-[65%] -translate-x-1/2 bg-black/75 px-3 py-1 border border-sky-400">
          <div className="text-[11px] ps1-ui-font font-bold text-sky-300 text-center">
            USING {p2.consumableName.toUpperCase()}
          </div>
          <div className="w-32 h-1.5 bg-slate-700 mt-1">
            <div className="h-full bg-sky-400" style={{ width: `${p2.consumableProgress * 100}%` }} />
          </div>
        </div>
      )}

      {(hud.boogieTimer ?? 0) > 0 && hud.screen === 'playing' && (
        <div className={`fixed ${p1CenterLeft} top-[34%] -translate-x-1/2 bg-[#701a75]/90 border-2 border-[#f0abfc] px-3 py-1 ps1-font text-sm text-[#fdf4ff] ps1-shadow whitespace-nowrap`}>
          ♪ BOOGIE BOMB! {Math.ceil(hud.boogieTimer ?? 0)}s
        </div>
      )}

      {isSplit && p2 && p2.boogieTimer > 0 && hud.screen === 'playing' && (
        <div className="fixed left-[75%] top-[34%] -translate-x-1/2 bg-[#701a75]/90 border-2 border-[#f0abfc] px-3 py-1 ps1-font text-sm text-[#fdf4ff] ps1-shadow whitespace-nowrap">
          ♪ BOOGIE BOMB! {Math.ceil(p2.boogieTimer)}s
        </div>
      )}

      {hud.eventBannerText && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 bg-[#0b1f44]/90 border-2 border-[#38e4ff] px-2.5 sm:px-4 py-0.5 ps1-font text-[10px] sm:text-sm md:text-base text-[#38e4ff] ps1-shadow tracking-wider whitespace-nowrap max-w-[92vw] truncate z-20 ${
            hud.teamScore || hud.gunGame ? 'top-26' : touchActive ? '' : 'top-16'
          }`}
          style={
            touchActive && !(hud.teamScore || hud.gunGame)
              ? { top: touchLandscape ? (touchBossVisible ? '82px' : '46px') : touchBossVisible ? '156px' : '122px' }
              : undefined
          }
        >
          {touchActive && hud.eventBannerText.startsWith('SANDBOX')
            ? 'SANDBOX MODE'
            : hud.eventBannerText}
        </div>
      )}

      {hud.killBannerText && (
        <div className={`fixed ${p1CenterLeft} top-26 -translate-x-1/2 bg-[#7f1d1d]/90 border-2 border-[#facc15] px-4 py-1.5 ps1-font text-lg text-white ps1-shadow whitespace-nowrap`}>
          {hud.killBannerText}
        </div>
      )}

      {/* Pre-Match Waiting / Battle Bus / Dropping Banners */}
      {hud.screen === 'waiting' && (
        <div className="fixed left-1/2 top-16 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-auto z-25">
          <div className="bg-[#0b1f44]/90 ps1-bevel px-3 sm:px-4 py-1.5 sm:py-2 text-center">
            <div className="ps1-font text-xs sm:text-base text-[#facc15] whitespace-nowrap">
              STARTING ISLAND · BUS INBOUND
            </div>
            {!touchActive && (
              <button
                type="button"
                onClick={onLaunchBus}
                className="mt-1.5 px-3.5 py-1 bg-[#f2d024] text-black ps1-font text-xs font-black ps1-bevel cursor-pointer"
              >
                [SPACE] BOARD BUS NOW
              </button>
            )}
          </div>
        </div>
      )}

      {hud.screen === 'bus' && hud.busCanJump && !touchActive && (
        <div className={`fixed ${p1CenterLeft} bottom-16 sm:bottom-20 -translate-x-1/2 flex items-center gap-2.5 bg-[#0b1f44]/92 ps1-bevel px-3 py-1.5 pointer-events-auto`}>
          <div className="ps1-font text-xs sm:text-sm text-white ps1-shadow whitespace-nowrap">
            {isSplit ? 'P1 BUS IN FLIGHT' : 'BATTLE BUS IN FLIGHT'}
          </div>
          <button
            type="button"
            onClick={onJumpBus}
            className="px-3 py-1 bg-[#f2d024] hover:bg-[#ffe147] text-black ps1-font text-xs font-black ps1-bevel cursor-pointer whitespace-nowrap"
          >
            [SPACE] JUMP OUT
          </button>
        </div>
      )}

      {isSplit && p2 && hud.screen === 'bus' && !p2.isSkydiving && !p2.isGliding && p2.altitude > 100 && (
        <div className="fixed left-[75%] bottom-20 -translate-x-1/2 flex items-center gap-3 bg-[#0b1f44]/92 ps1-bevel px-3.5 py-2 pointer-events-none">
          <div className="ps1-font text-sm text-[#facc15] ps1-shadow whitespace-nowrap">
            P2: [RSHIFT] JUMP OUT
          </div>
        </div>
      )}

      {(hud.screen === 'dropping' || (hud.screen === 'bus' && !hud.busCanJump)) && (
        <div className={`fixed ${p1CenterLeft} top-16 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none`}>
          <div className="bg-[#0b1f44]/85 border-2 border-[#38e4ff] px-2.5 py-0.5 ps1-font text-[11px] sm:text-xs text-white ps1-shadow tracking-wide whitespace-nowrap">
            {hud.isGliding
              ? `GLIDING · ALT ${hud.altitude ?? 0}m${touchActive ? '' : ' · [SPACE] DIVE'}`
              : (hud.gliderUnlockIn ?? 0) > 0
                ? `SKYDIVING · ALT ${hud.altitude ?? 0}m · GLIDER IN ${Math.ceil(hud.gliderUnlockIn ?? 0)}s`
                : `SKYDIVING · ALT ${hud.altitude ?? 0}m${touchActive ? '' : ' · [SPACE] DEPLOY GLIDER'}`}
          </div>
          {!touchActive && (
            <div className="bg-black/65 px-2 py-0.5 text-[9.5px] ps1-ui-font font-bold text-amber-200 ps1-shadow whitespace-nowrap">
              {isSplit ? 'WASD STEER · HOLD W FAST DIVE' : 'WASD STEER · ←/→ LOOK · HOLD W FAST DIVE'}
            </div>
          )}
        </div>
      )}

      {isSplit && p2 && (p2.isSkydiving || p2.isGliding) && (
        <div className="fixed left-[75%] top-20 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-none">
          <div className="bg-[#0b1f44]/85 border-2 border-[#facc15] px-3 py-1 ps1-font text-xs md:text-sm text-[#facc15] ps1-shadow tracking-wide whitespace-nowrap">
            {p2.isGliding
              ? `P2 GLIDING · ALT ${p2.altitude}m`
              : `P2 SKYDIVING · ALT ${p2.altitude}m · [RSHIFT] GLIDE`}
          </div>
          <div className="bg-black/65 px-2.5 py-0.5 text-[10px] ps1-ui-font font-bold text-amber-200 ps1-shadow whitespace-nowrap">
            ARROWS STEER · UP FAST DIVE
          </div>
        </div>
      )}

      {isSplit && p2 && !p2.alive && (
        <div className="fixed left-[75%] top-28 -translate-x-1/2 bg-[#4a1c24]/90 border-2 border-[#ef4444] px-4 py-1.5 ps1-font text-sm text-white ps1-shadow whitespace-nowrap">
          PLAYER 2 ELIMINATED · WATCHING P1
        </div>
      )}

      {/* P1 VITALS: Top-Left below utility pills when Touchpad active, Bottom-Left on desktop */}
      {hud.screen !== 'gameover' && (
        <div
          className={`fixed ${
            touchActive
              ? 'top-[36px] left-[6px] w-[116px]'
              : isSplit
                ? 'bottom-3 left-3 w-40 md:w-48'
                : 'bottom-3 left-3 w-44 sm:w-56'
          }`}
        >
          {hud.buildMode ? (
            <div className={`fn-font ${touchActive ? 'text-[15px] leading-tight' : 'text-xl sm:text-2xl'} font-black text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.85)] mb-0.5 tabular-nums`}>
              {hud.materials[hud.selectedMaterial]}{' '}
              <span className={`${touchActive ? 'text-[10px]' : 'text-xs'} uppercase text-[#56c3ff]`}>{hud.selectedMaterial}</span>
            </div>
          ) : activeWeaponDef && activeWeaponDef.ammoType !== 'none' && activeItem ? (
            <div className={`fn-font ${touchActive ? 'text-[15px] leading-tight' : 'text-xl sm:text-2xl'} font-black text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.85)] mb-0.5 tabular-nums`}>
              {activeItem.ammoInMag}{' '}
              <span className={`text-white/70 ${touchActive ? 'text-xs' : 'text-sm sm:text-base'}`}>/ {activeAmmoReserve}</span>
            </div>
          ) : null}

          <div className={`fn-skew relative ${touchActive ? 'h-3.5' : 'h-4 sm:h-5'} rounded-sm bg-[#06142f]/80 border border-black/70 overflow-hidden mb-1 flex items-center px-1.5 shadow-md`}>
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#0ea5e9] to-[#38bdf8] transition-all duration-150"
              style={{ width: `${(hud.shield / hud.maxShield) * 100}%` }}
            />
            <div className={`fn-unskew relative z-10 w-full flex items-center justify-between fn-ui-font ${touchActive ? 'text-[9px]' : 'text-[9.5px] sm:text-[10.5px]'} font-extrabold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] tabular-nums`}>
              <span className="flex items-center gap-1">
                <svg viewBox="0 0 24 24" className="w-2.5 h-2.5" fill="currentColor" aria-hidden="true">
                  <path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3z" />
                </svg>
                <span>{hud.shield}</span>
              </span>
              <span className="opacity-80">{hud.maxShield}</span>
            </div>
          </div>

          <div className={`fn-skew relative ${touchActive ? 'h-4' : 'h-5 sm:h-6'} rounded-sm bg-[#06142f]/80 border border-black/70 overflow-hidden flex items-center px-1.5 shadow-md`}>
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#22c55e] to-[#65e846] transition-all duration-150"
              style={{ width: `${(hud.health / Math.max(1, hud.maxHealth)) * 100}%` }}
            />
            <div className={`fn-unskew relative z-10 w-full flex items-center justify-between fn-ui-font ${touchActive ? 'text-[9.5px]' : 'text-[10px] sm:text-[11px]'} font-extrabold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] tabular-nums`}>
              <span className="flex items-center gap-1">
                <svg viewBox="0 0 24 24" className="w-2.5 h-2.5" fill="currentColor" aria-hidden="true">
                  <path d="M19 11h-6V5h-2v6H5v2h6v6h2v-6h6z" />
                </svg>
                <span>{hud.health}</span>
              </span>
              <span className="opacity-80">{hud.maxHealth}</span>
            </div>
          </div>
        </div>
      )}

      {/* P1 HOTBAR: Bottom-Center compact row when Touchpad active, Bottom-Right on desktop */}
      {hud.screen !== 'gameover' && (
        <div
          className={`fixed flex flex-col gap-1 ${
            touchActive
              ? 'bottom-1.5 left-1/2 -translate-x-1/2 items-center'
              : isSplit
                ? 'bottom-2.5 right-[calc(50%+10px)] items-end'
                : 'bottom-2.5 right-2.5 items-end gap-1.5'
          }`}
          style={touchActive ? { paddingBottom: 'env(safe-area-inset-bottom, 0px)' } : undefined}
        >
          {!touchActive && (
            <div className="flex items-center gap-1 pointer-events-auto">
              {!hud.buildMode && canDropSlotItem(activeItem) && onDropItem && (
                <button
                  type="button"
                  onClick={onDropItem}
                  aria-label="Drop active item"
                  title="Drop active item [H]"
                  className={`${isSplit ? 'h-7 px-1.5 text-[9px]' : 'h-8 px-2 text-[9.5px]'} flex items-center justify-center bg-[#7f1d1d]/90 hover:bg-[#991b1b] border border-[#fca5a5]/70 text-white ps1-ui-font font-black cursor-pointer whitespace-nowrap`}
                >
                  [H] DROP
                </button>
              )}
              {!isSplit && (
                <button
                  type="button"
                  onClick={onOpenEmotes}
                  aria-label="Open emote wheel"
                  title="Emotes [B]"
                  className={`w-8 h-8 flex flex-col items-center justify-center cursor-pointer relative ${
                    hud.activeEmote ? 'bg-[#a855f7]/90 border-2 border-white' : 'bg-[#0b1f44]/85 border border-[#facc15]/80 hover:bg-[#1e3a6e]'
                  }`}
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#facc15]" aria-hidden="true">
                    <circle cx="12" cy="4.5" r="2.2" fill="currentColor" />
                    <path d="M9 9.5l3-1.2 3 1.2 3.2-2.2 1.2 1.6-3.7 2.8L14 14l2.8 5.2-2 .9-2.8-4.7-2.6 4.7-2-.9L10.1 14l-1.8-2.3-3.6-1.8.9-1.8L9 9.5z" fill="currentColor" />
                  </svg>
                  <span className="absolute top-0 left-0.5 text-[8px] text-[#facc15] font-bold">B</span>
                </button>
              )}
              {(['wall', 'floor', 'ramp', 'roof'] as BuildPieceType[]).map((piece, idx) => {
                const active = hud.buildMode && hud.selectedBuildPiece === piece;
                return (
                  <button
                    key={piece}
                    type="button"
                    onClick={() => onSelectBuildPiece(piece)}
                    className={`${isSplit ? 'w-7 h-7' : 'w-8 h-8'} flex flex-col items-center justify-center cursor-pointer relative ${
                      active ? 'bg-[#1d6fd6] border-2 border-white' : 'bg-[#144787]/85 border border-[#60a5fa]/60 hover:bg-[#1e5cb0]'
                    }`}
                    title={`Build ${piece} ([${['Z', 'X', 'C', 'V'][idx]}])`}
                  >
                    {renderBuildIcon(piece)}
                    <span className="absolute top-0 left-0.5 text-[7.5px] text-white/80 font-bold">{['Z', 'X', 'C', 'V'][idx]}</span>
                  </button>
                );
              })}
            </div>
          )}

          {isSplit && (
            <div className="flex items-center gap-1.5 bg-black/55 px-2 py-0.5 text-[10px] ps1-ui-font font-bold text-sky-300 ps1-shadow">
              <span>W:{hud.materials.wood}</span>
              <span>S:{hud.materials.stone}</span>
              <span>M:{hud.materials.metal}</span>
              <span className="text-slate-200">
                {hud.p1GamepadConnected
                  ? '| L/R STICKS · RT/LT · A/B/X/Y · LB/RB'
                  : '| WASD·MOUSE·Q·Z/X/C/V·F·E'}
              </span>
            </div>
          )}
          <div className="flex items-end gap-1 sm:gap-1.5 pointer-events-auto">
            {hud.slots.map((item, idx) => {
              const selected = !hud.buildMode && hud.activeSlot === idx;
              const bgRarity = item ? RARITY_COLORS[item.rarity] : 'transparent';
              const isMythic = item?.rarity === 'mythic';
              const isExotic = item?.rarity === 'exotic';
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectSlot(idx)}
                  className={`${
                    touchActive
                      ? 'w-8 h-8 sm:w-9 sm:h-9'
                      : isSplit
                        ? 'w-9 h-9'
                        : 'w-10 h-10 sm:w-11 sm:h-11'
                  } relative rounded-sm flex flex-col items-center justify-center cursor-pointer transition-all duration-100 ${
                    selected
                      ? 'border-2 border-white -translate-y-0.5 shadow-[0_4px_10px_rgba(0,0,0,0.45)]'
                      : 'border border-white/25 opacity-90 hover:opacity-100'
                  }`}
                  style={{
                    borderColor: selected ? undefined : isMythic ? '#fde047' : isExotic ? '#00e5ff' : undefined,
                    boxShadow: isMythic
                      ? '0 0 10px rgba(253,224,71,0.75)'
                      : isExotic
                        ? '0 0 10px rgba(0,229,255,0.7)'
                        : undefined,
                    background: item
                      ? `linear-gradient(180deg, ${bgRarity}dd 0%, ${bgRarity}77 100%)`
                      : 'rgba(8, 22, 51, 0.62)',
                  }}
                  aria-label={item ? `Slot ${idx}: ${item.id}` : `Empty Slot ${idx}`}
                >
                  {!touchActive && (
                    <span className="absolute -top-1.5 left-0.5 px-1 rounded-sm bg-[#06142f]/90 text-[8px] font-extrabold text-white fn-ui-font leading-tight">
                      {idx === 0 ? 'F' : idx}
                    </span>
                  )}
                  {item && renderItemIcon(item.kind, item.id, item.rarity, touchActive)}
                  {item && item.kind === 'weapon' && WEAPON_DEFS[item.id as WeaponId].infiniteUses ? (
                    <span className="absolute bottom-0 right-0.5 text-[10px] font-black text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] fn-ui-font leading-none">
                      ∞
                    </span>
                  ) : item && item.kind === 'weapon' && WEAPON_DEFS[item.id as WeaponId].magSize > 0 ? (
                    <span className="absolute bottom-0 right-0.5 text-[9px] font-black text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] fn-ui-font tabular-nums">
                      {item.ammoInMag}
                    </span>
                  ) : null}
                  {item && item.kind === 'consumable' && (
                    <span className="absolute bottom-0 right-0.5 text-[9px] font-black text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] fn-ui-font tabular-nums">
                      ×{item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* P2 BOTTOM VITALS + HOTBAR (Right Half in 2P Split-Screen) */}
      {isSplit && p2 && (
        <>
          <div className="fixed bottom-3 left-[calc(50%+12px)] w-40 md:w-48">
            {p2.buildMode ? (
              <div className="ps1-font text-xl font-black text-[#facc15] ps1-shadow mb-1 tabular-nums">
                {p2.materials[p2.selectedMaterial]} <span className="text-xs uppercase text-sky-300">{p2.selectedMaterial}</span>
              </div>
            ) : p2ActiveWeaponDef && p2ActiveWeaponDef.ammoType !== 'none' && p2ActiveItem ? (
              <div className="ps1-font text-xl font-black text-[#facc15] ps1-shadow mb-1 tabular-nums">
                {p2ActiveItem.ammoInMag} <span className="text-slate-300 text-base">| {p2AmmoReserve}</span>
              </div>
            ) : null}

            <div className="relative h-4 bg-black/65 border border-black/80 mb-1 flex items-center px-1.5">
              <div
                className="absolute inset-y-0 left-0 bg-[#2795f2] transition-all duration-100"
                style={{ width: `${(p2.shield / p2.maxShield) * 100}%` }}
              />
              <span className="relative z-10 ps1-ui-font text-[11px] font-black text-white ps1-shadow tabular-nums">
                P2 SHD {p2.shield}|{p2.maxShield}
              </span>
            </div>

            <div className="relative h-5 bg-black/65 border border-black/80 flex items-center px-1.5">
              <div
                className="absolute inset-y-0 left-0 bg-[#3bc63e] transition-all duration-100"
                style={{ width: `${(p2.health / p2.maxHealth) * 100}%` }}
              />
              <span className="relative z-10 ps1-ui-font text-[11px] font-black text-white ps1-shadow tabular-nums">
                + {p2.health}|{p2.maxHealth}
              </span>
            </div>
          </div>

          <div className="fixed bottom-3 right-3 flex flex-col items-end gap-1">
            <div className="flex items-center gap-1.5 bg-black/55 px-2 py-0.5 text-[10px] ps1-ui-font font-bold text-[#facc15] ps1-shadow">
              <span>W:{p2.materials.wood}</span>
              <span>S:{p2.materials.stone}</span>
              <span>M:{p2.materials.metal}</span>
              <span className="text-slate-200">
                {p2.gamepadConnected
                  ? '| L/R STICKS · RT/LT · A/B/X/Y · LB/RB'
                  : "| ↑↓ MOVE · ←→/IJKL LOOK · [] SLOT · . LOOT/DRIVE · ' BUILD"}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {p2.slots.map((item, idx) => {
                const selected = !p2.buildMode && p2.activeSlot === idx;
                const bgRarity = item ? RARITY_COLORS[item.rarity] : 'transparent';
                const isMythic = item?.rarity === 'mythic';
                const isExotic = item?.rarity === 'exotic';
                return (
                  <div
                    key={idx}
                    className={`w-10 h-10 relative flex flex-col items-center justify-center ${
                      selected ? 'border-2 border-[#facc15] scale-105' : 'border border-white/40 opacity-90'
                    }`}
                    style={{
                      borderColor: selected ? undefined : isMythic ? '#fde047' : isExotic ? '#00e5ff' : undefined,
                      boxShadow: isMythic
                        ? '0 0 10px rgba(253,224,71,0.7)'
                        : isExotic
                          ? '0 0 10px rgba(0,229,255,0.65)'
                          : undefined,
                      backgroundColor: item ? `${bgRarity}99` : 'rgba(15, 23, 42, 0.55)',
                    }}
                  >
                    {item && renderItemIcon(item.kind, item.id, item.rarity)}
                    {item && item.kind === 'weapon' && WEAPON_DEFS[item.id as WeaponId].infiniteUses ? (
                      <span className="absolute bottom-0 right-0.5 text-[11px] font-black text-white ps1-shadow leading-none">
                        ∞
                      </span>
                    ) : item && item.kind === 'weapon' && WEAPON_DEFS[item.id as WeaponId].magSize > 0 ? (
                      <span className="absolute bottom-0 right-0.5 text-[9px] font-black text-white ps1-shadow tabular-nums">
                        {item.ammoInMag}
                      </span>
                    ) : null}
                    {item && item.kind === 'consumable' && (
                      <span className="absolute bottom-0 right-0.5 text-[9px] font-black text-white ps1-shadow tabular-nums">
                        x{item.count}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* PAUSE MODAL */}
      {hud.screen === 'paused' && (
        <div className="fixed inset-0 bg-black/65 flex items-center justify-center p-3 pointer-events-auto z-30">
          <div className="w-full max-w-xs bg-[#0b1f44] ps1-bevel p-4 text-white text-center space-y-2.5 max-h-[90dvh] overflow-y-auto">
            <h2 className="ps1-font text-2xl sm:text-3xl text-[#facc15] ps1-shadow">PAUSED</h2>
            <p className="ps1-ui-font text-[11px] text-slate-300">
              Location: {hud.currentPOI} · Alive: {hud.playersAlive} · Kills: {hud.eliminations}
            </p>
            <div className="flex flex-col gap-1.5 pt-1">
              <button
                type="button"
                onClick={onResume}
                className="py-2 bg-[#f2d024] hover:bg-[#ffe147] text-black ps1-font text-base font-black ps1-bevel cursor-pointer"
              >
                RESUME MATCH
              </button>
              {!IS_MOBILE_ONLY_BUILD && onToggleTouchpad && (
                <button
                  type="button"
                  data-testid="pause-touch-toggle"
                  onClick={onToggleTouchpad}
                  className="py-1.5 bg-[#0f2d68] hover:bg-[#164296] text-[#7cecff] ps1-ui-font text-xs font-bold ps1-bevel cursor-pointer border border-[#38e4ff]/40"
                >
                  TOUCHPAD CONTROLS: {touchControlsActive ? 'ON' : 'OFF'}
                </button>
              )}
              {touchActive && onToggleAutoShoot && (
                <button
                  type="button"
                  data-testid="pause-autoshoot-toggle"
                  onClick={onToggleAutoShoot}
                  className={`py-1.5 ps1-ui-font text-xs font-bold ps1-bevel cursor-pointer border ${
                    autoShootEnabled
                      ? 'bg-[#14532d] hover:bg-[#166534] text-[#86efac] border-[#4ade80]/50'
                      : 'bg-[#0f2d68] hover:bg-[#164296] text-white/80 border-white/20'
                  }`}
                >
                  AUTO-SHOOT (MOBILE): {autoShootEnabled ? 'ON' : 'OFF'}
                </button>
              )}
              <button
                type="button"
                onClick={onPlayAgain}
                className="py-1.5 bg-[#163a78] hover:bg-[#1e4c9c] text-white ps1-ui-font text-xs font-bold ps1-bevel cursor-pointer"
              >
                RESTART MATCH
              </button>
              <button
                type="button"
                onClick={onReturnMenu}
                className="py-1.5 bg-[#4a1c24] hover:bg-[#6b2632] text-white ps1-ui-font text-xs font-bold ps1-bevel cursor-pointer"
              >
                RETURN TO LOBBY
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UNOBSTRUCTED DEATH DRONE TELEPORT SEQUENCE */}
      {hud.screen === 'gameover' && hud.deathBeamingOut && (
        <div className="fixed inset-0 pointer-events-none z-30 ps1-beam-vignette flex flex-col justify-between items-center py-5 px-4">
          <div className="bg-[#071530]/92 border-2 border-[#38e4ff] px-4 py-1.5 text-center ps1-pop-in">
            <div className="ps1-font text-xl sm:text-2xl text-[#ef4444] ps1-shadow tracking-wider">
              ELIMINATED!
            </div>
            <div className="ps1-ui-font text-[11px] font-bold text-[#38e4ff] tracking-wide">
              {hud.eliminatedBy ? `ELIMINATED BY ${hud.eliminatedBy.toUpperCase()}` : 'ELIMINATED IN ACTION'} · DRONE TELEPORT INBOUND
            </div>
          </div>

          <div className="bg-[#071530]/88 border border-[#38e4ff]/75 px-3.5 py-1 ps1-ui-font text-[11px] font-bold text-sky-200 tracking-widest">
            TRANSPORTING TO LOBBY...
          </div>
        </div>
      )}

      {/* 1999 PS1 VICTORY ROYALE CELEBRATION OR DEFEAT DEBRIEF */}
      {hud.screen === 'gameover' && !hud.deathBeamingOut && (
        <div
          className={`fixed inset-0 flex items-center pointer-events-auto z-30 p-2.5 sm:p-5 overflow-hidden ${
            hud.victory
              ? 'bg-black/35 justify-center md:justify-end md:pr-8'
              : 'bg-black/55 justify-center'
          }`}
        >
          {hud.victory && (
            <div
              className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[140vmax] h-[140vmax] ps1-sunburst opacity-80"
              aria-hidden="true"
            />
          )}

          <div
            className={`relative w-full max-w-md max-h-[92dvh] overflow-y-auto ps1-bevel ps1-dither-panel text-white text-center ps1-pop-in ${
              hud.victory
                ? 'bg-[#0b1f44]/95 ring-4 ring-[#facc15]/85'
                : 'bg-[#0a1836]/96 ring-2 ring-[#ef4444]/70'
            }`}
          >
            {/* Top 1999 PS1 Celebration Ribbon Header */}
            <div
              className={`px-4 pt-3 pb-2.5 border-b-2 ${
                hud.victory
                  ? 'bg-gradient-to-b from-[#1e40af] via-[#0f2961] to-[#071530] border-[#facc15]'
                  : 'bg-gradient-to-b from-[#7f1d1d]/85 via-[#3f111c] to-[#071530] border-[#ef4444]'
              }`}
            >
              {hud.victory ? (
                <div className="relative">
                  <span className="ps1-twinkle absolute left-3 top-1 ps1-font text-base text-[#fde047]" aria-hidden="true">★</span>
                  <span className="ps1-twinkle absolute right-3 top-1 ps1-font text-base text-[#38e4ff]" aria-hidden="true">★</span>

                  <div className="inline-block bg-[#facc15] text-[#071530] px-2 py-0.5 ps1-ui-font text-[9px] font-black tracking-widest mb-1 border border-black">
                    PLAYSTATION 1 EDITION · 1999 CHAMPION
                  </div>

                  <PixelVictoryCrest />

                  <h2 className="ps1-font text-2xl sm:text-3xl font-black tracking-wider text-[#facc15] ps1-shadow mt-0.5 leading-none whitespace-nowrap">
                    #1 VICTORY ROYALE!
                  </h2>
                  <p className="ps1-ui-font text-[10px] font-bold text-[#38e4ff] tracking-widest mt-1">
                    LAST SURVIVOR ON BATTLE ISLAND
                  </p>
                </div>
              ) : (
                <div>
                  <div className="inline-block bg-[#ef4444] text-white px-2 py-0.5 ps1-ui-font text-[9px] font-black tracking-widest mb-1 border border-black">
                    MATCH DEBRIEF · DRONE TELEPORT COMPLETE
                  </div>
                  <h2 className="ps1-font text-2xl sm:text-3xl font-black tracking-wider text-[#ef4444] ps1-shadow leading-none">
                    ELIMINATED
                  </h2>
                  <p className="ps1-ui-font text-[11px] font-bold text-slate-200 mt-1">
                    {hud.eliminatedBy ? `TAKEN OUT BY ${hud.eliminatedBy.toUpperCase()}` : 'ELIMINATED IN COMBAT'}
                  </p>
                </div>
              )}
            </div>

            {/* Body: Hero 4-Column Banner + Rank Stamp + 6 Detailed Memory-Card Metrics */}
            <div className="p-3 sm:p-4 space-y-2.5">
              {/* Primary Match Result Strip */}
              <div className="grid grid-cols-4 gap-1.5 bg-[#071530] p-2 ps1-bevel-inset tabular-nums items-center">
                <div>
                  <div className="ps1-ui-font text-[9px] font-bold text-slate-400">PLACE</div>
                  <div className={`ps1-font text-xl ${hud.victory ? 'text-[#facc15]' : 'text-[#38e4ff]'} ps1-shadow`}>
                    #{hud.placement}
                    <span className="text-[10px] text-slate-400">/{hud.totalPlayers}</span>
                  </div>
                </div>
                <div>
                  <div className="ps1-ui-font text-[9px] font-bold text-slate-400">ELIMS</div>
                  <div className="ps1-font text-xl text-white ps1-shadow">{hud.eliminations}</div>
                </div>
                <div>
                  <div className="ps1-ui-font text-[9px] font-bold text-slate-400">TIME</div>
                  <div className="ps1-font text-xl text-white ps1-shadow">{formatTime(hud.matchTime)}</div>
                </div>
                <div className="flex flex-col items-center justify-center border-l border-[#25457d] pl-1.5">
                  <div className="ps1-ui-font text-[9px] font-bold text-slate-400">RANK</div>
                  <div
                    className={`ps1-font text-xl px-1.5 leading-tight border ${
                      hud.rankGrade === 'S+' || hud.rankGrade === 'S'
                        ? 'bg-[#facc15] text-[#071530] border-white'
                        : hud.rankGrade === 'A'
                          ? 'bg-[#38e4ff] text-[#071530] border-white'
                          : 'bg-[#1e3a6e] text-white border-slate-400'
                    }`}
                  >
                    {hud.rankGrade ?? 'C'}
                  </div>
                </div>
              </div>

              {/* Full Combat & Gathering Stats Summary Grid */}
              <div className="grid grid-cols-3 gap-1.5 text-left tabular-nums">
                <div className="bg-[#071530]/90 border border-[#25457d] px-2 py-1.5">
                  <div className="ps1-ui-font text-[9px] text-slate-400">DAMAGE</div>
                  <div className="ps1-font text-base text-[#fb923c]">{hud.damageDealt ?? 0}</div>
                </div>
                <div className="bg-[#071530]/90 border border-[#25457d] px-2 py-1.5">
                  <div className="ps1-ui-font text-[9px] text-slate-400">ACCURACY</div>
                  <div className="ps1-font text-base text-[#38e4ff]">{hud.accuracyPct ?? 0}%</div>
                </div>
                <div className="bg-[#071530]/90 border border-[#25457d] px-2 py-1.5">
                  <div className="ps1-ui-font text-[9px] text-slate-400">HEADSHOTS</div>
                  <div className="ps1-font text-base text-[#fde047]">{hud.headshots ?? 0}</div>
                </div>
                <div className="bg-[#071530]/90 border border-[#25457d] px-2 py-1.5">
                  <div className="ps1-ui-font text-[9px] text-slate-400">CHESTS</div>
                  <div className="ps1-font text-base text-white">{hud.chestsOpened ?? 0}</div>
                </div>
                <div className="bg-[#071530]/90 border border-[#25457d] px-2 py-1.5">
                  <div className="ps1-ui-font text-[9px] text-slate-400">BUILDS</div>
                  <div className="ps1-font text-base text-[#60a5fa]">{hud.structuresBuilt ?? 0}</div>
                </div>
                <div className="bg-[#071530]/90 border border-[#25457d] px-2 py-1.5">
                  <div className="ps1-ui-font text-[9px] text-slate-400">MATS</div>
                  <div className="ps1-font text-base text-[#4ade80]">{hud.materialsGathered ?? 0}</div>
                </div>
              </div>

              {/* XP Award Bar + Battle Pass Tier Summary */}
              <div className="flex items-center justify-between bg-[#071530] border border-[#25457d] px-2.5 py-1 tabular-nums">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="ps1-ui-font text-[10px] font-bold text-slate-300">XP</span>
                  {hud.battlePassSummary && (
                    <span className="px-1.5 py-0.5 rounded-sm bg-[#1e3a6e] text-[#38e4ff] ps1-ui-font text-[9px] font-black">
                      TIER {hud.battlePassSummary.tierBefore} → {hud.battlePassSummary.tierAfter}
                    </span>
                  )}
                  {hud.battlePassSummary?.leveledUp && (
                    <span className="px-1.5 py-0.5 rounded-sm bg-[#facc15] text-[#071530] ps1-ui-font text-[9px] font-black uppercase">
                      LEVEL UP!
                    </span>
                  )}
                </div>
                <span className="ps1-font text-base text-[#facc15] ps1-shadow shrink-0">
                  +{hud.battlePassSummary?.xpAdded ?? hud.xpEarned ?? 0} XP
                </span>
              </div>

              {/* Primary & Secondary Actions */}
              <div className="flex flex-col sm:flex-row gap-2 pt-0.5">
                <button
                  type="button"
                  data-start="true"
                  onClick={onPlayAgain}
                  className="flex-1 py-2 bg-[#f2d024] hover:bg-[#ffe147] text-black ps1-font text-base font-black ps1-bevel cursor-pointer"
                >
                  PLAY AGAIN
                </button>
                <button
                  type="button"
                  onClick={onReturnMenu}
                  className="flex-1 py-2 bg-[#163a78] hover:bg-[#1e4c9c] text-white ps1-font text-base font-bold ps1-bevel cursor-pointer"
                >
                  MAIN MENU
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Emote Indicator */}
      {hud.activeEmoteName && (hud.screen === 'playing' || hud.screen === 'waiting') && (
        <div
          className={`fixed ${
            touchActive ? 'bottom-16 sm:bottom-16' : isSplit ? 'bottom-26' : 'bottom-18'
          } ${p1CenterLeft} -translate-x-1/2 bg-[#0b1f44]/90 border-2 border-[#facc15] px-2.5 py-0.5 flex items-center gap-2 pointer-events-auto`}
        >
          <span className="ps1-ui-font text-[11px] font-bold text-[#facc15] ps1-shadow">
            ♪ {hud.activeEmoteName}
          </span>
          <button
            type="button"
            onClick={onStopEmote}
            className="px-1.5 py-0.5 bg-[#7f1d1d] hover:bg-[#991b1b] text-white ps1-ui-font text-[9px] font-bold border border-white/40 cursor-pointer"
          >
            STOP
          </button>
        </div>
      )}

      {/* P2 Active Emote Indicator */}
      {isSplit && p2?.activeEmoteName && hud.screen === 'playing' && (
        <div className="fixed bottom-32 left-[75%] -translate-x-1/2 bg-[#0b1f44]/90 border-2 border-[#facc15] px-3 py-1 flex items-center gap-2 pointer-events-none whitespace-nowrap">
          <span className="ps1-ui-font text-xs font-bold text-[#facc15] ps1-shadow">
            ♪ P2 {p2.activeEmoteName} [/]
          </span>
        </div>
      )}

      {/* Subtle click-to-aim reminder only when unlocked during active desktop gameplay */}
      {!touchActive && hud.screen === 'playing' && !hud.pointerLocked && !hud.emoteWheelOpen && !hud.activeEmoteName && (
        <div className={`fixed ${isSplit ? 'bottom-32' : 'bottom-16'} ${p1CenterLeft} -translate-x-1/2 bg-black/60 px-2.5 py-0.5 text-[10px] ps1-ui-font text-slate-200 pointer-events-none whitespace-nowrap`}>
          {isSplit
            ? 'Click viewport to lock mouse aim · [B] Emotes · Esc / P Pause'
            : 'Click viewport or ←/→ Look · [B] Emotes · Esc / P Pause'}
        </div>
      )}
    </div>
  );
}
