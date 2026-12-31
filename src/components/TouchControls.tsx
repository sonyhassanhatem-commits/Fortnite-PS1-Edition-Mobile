import React, { useEffect, useRef, useState } from 'react';
import { computeVirtualStickVector } from '../game/rules';
import { BuildPieceType, HUDState, TouchInputState } from '../game/types';

interface TouchControlsProps {
  hud: HUDState;
  autoShootEnabled: boolean;
  onToggleAutoShoot: () => void;
  onPatchInput: (patch: Partial<TouchInputState>) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onToggleAim: () => void;
  onToggleBuild: () => void;
  onSelectBuildPiece: (piece: BuildPieceType) => void;
  onCycleMaterial: () => void;
  onEditBuild: () => void;
  onReload: () => void;
  onDropItem: () => void;
  onOpenEmotes: () => void;
  onPause: () => void;
  onLaunchBus: () => void;
  onJumpBus: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  hud,
  autoShootEnabled,
  onToggleAutoShoot,
  onPatchInput,
  onLookDelta,
  onToggleAim,
  onToggleBuild,
  onSelectBuildPiece,
  onCycleMaterial,
  onEditBuild,
  onReload,
  onDropItem,
  onOpenEmotes,
  onPause,
  onLaunchBus,
  onJumpBus,
}) => {
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const stickOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lookLastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [vp, setVp] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));
  const [floatingCenter, setFloatingCenter] = useState<{ x: number; y: number } | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [sprintingNow, setSprintingNow] = useState(false);
  const [sprintLocked, setSprintLocked] = useState(true);
  const [firingActive, setFiringActive] = useState(false);
  const [interactingActive, setInteractingActive] = useState(false);
  const [crouchHeld, setCrouchHeld] = useState(false);
  const [jumpHeld, setJumpHeld] = useState(false);
  const [hintVisible, setHintVisible] = useState(true);
  const onPatchInputRef = useRef(onPatchInput);
  onPatchInputRef.current = onPatchInput;

  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isLandscape = vp.w > vp.h && vp.h <= 560;
  const isNarrow = vp.w < 430;
  const stickSize = isLandscape ? 92 : 96;
  const stickHalf = stickSize / 2;
  const stickRestLeft = isLandscape ? 18 : 12;
  const stickRestBottom = isLandscape ? 20 : 62;
  const maxRadius = Math.round(stickSize * 0.42);

  const padRight = isLandscape ? 16 : 10;
  const padBottom = isLandscape ? 16 : 60;

  useEffect(() => {
    const timer = window.setTimeout(() => setHintVisible(false), 5500);
    return () => window.clearTimeout(timer);
  }, []);

  // Release any held touch inputs if the match pauses/ends or transitions
  useEffect(() => {
    if (hud.screen === 'paused' || hud.screen === 'gameover' || hud.screen === 'title') {
      stickPointerId.current = null;
      lookPointerId.current = null;
      setFloatingCenter(null);
      setKnobOffset({ x: 0, y: 0 });
      setSprintingNow(false);
      setFiringActive(false);
      setInteractingActive(false);
      setCrouchHeld(false);
      setJumpHeld(false);
      onPatchInputRef.current({
        moveRight: 0,
        moveForward: 0,
        sprintHeld: false,
        fireHeld: false,
        jumpHeld: false,
        crouchHeld: false,
        interactHeld: false,
        boostHeld: false,
      });
    }
  }, [hud.screen]);

  const updateStickFromCoords = (clientX: number, clientY: number) => {
    const dx = clientX - stickOrigin.current.x;
    const dy = clientY - stickOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(maxRadius, dist);
    const kx = dist > 0.01 ? (dx / dist) * clampedDist : 0;
    const ky = dist > 0.01 ? (dy / dist) * clampedDist : 0;
    setKnobOffset({ x: kx, y: ky });

    const vec = computeVirtualStickVector(dx, dy, maxRadius, 0.12);
    const wantsSprint = vec.sprint || (sprintLocked && vec.forward > 0.52);
    setSprintingNow(wantsSprint);
    onPatchInput({
      moveRight: vec.right,
      moveForward: vec.forward,
      sprintHeld: wantsSprint,
      boostHeld: wantsSprint,
    });
  };

  const handleStickZoneDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (stickPointerId.current !== null) return;
    setHintVisible(false);

    const vw = typeof window !== 'undefined' ? window.innerWidth : 400;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 700;
    const rect = stickBaseRef.current?.getBoundingClientRect();
    const touchedRestingStick =
      rect &&
      e.clientX >= rect.left - 12 &&
      e.clientX <= rect.right + 12 &&
      e.clientY >= rect.top - 12 &&
      e.clientY <= rect.bottom + 12;

    if (touchedRestingStick && rect) {
      stickOrigin.current = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
      setFloatingCenter(null);
    } else {
      const bottomPad = isLandscape ? stickHalf + 18 : stickHalf + 60;
      const cx = Math.max(stickHalf + 8, Math.min(vw * 0.36, e.clientX));
      const cy = Math.max(vh * 0.44, Math.min(vh - bottomPad, e.clientY));
      stickOrigin.current = { x: cx, y: cy };
      setFloatingCenter({ x: cx, y: cy });
    }

    stickPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStickFromCoords(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateStickFromCoords(e.clientX, e.clientY);
  };

  const handleStickEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.preventDefault();
    stickPointerId.current = null;
    setFloatingCenter(null);
    setKnobOffset({ x: 0, y: 0 });
    setSprintingNow(false);
    onPatchInput({
      moveRight: 0,
      moveForward: 0,
      sprintHeld: false,
      boostHeld: false,
    });
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    setHintVisible(false);
    lookPointerId.current = e.pointerId;
    lookLastPos.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    e.preventDefault();
    const dx = e.clientX - lookLastPos.current.x;
    const dy = e.clientY - lookLastPos.current.y;
    lookLastPos.current = { x: e.clientX, y: e.clientY };
    if (Math.hypot(dx, dy) > 125) return;
    if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
      onLookDelta(dx, dy);
    }
  };

  const handleLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const bindHoldButton = (
    patchKey: 'fireHeld' | 'interactHeld' | 'crouchHeld' | 'jumpHeld',
    setVisual: React.Dispatch<React.SetStateAction<boolean>>
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setHintVisible(false);
      e.currentTarget.setPointerCapture(e.pointerId);
      setVisual(true);
      onPatchInput({ [patchKey]: true });
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setVisual(false);
      onPatchInput({ [patchKey]: false });
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setVisual(false);
      onPatchInput({ [patchKey]: false });
    },
  });

  const activeItem = hud.slots[hud.activeSlot];
  const isPlaying = hud.screen === 'playing';
  const isDropping = hud.screen === 'dropping';
  const isBus = hud.screen === 'bus';
  const isWaiting = hud.screen === 'waiting';

  const canReload =
    isPlaying &&
    !hud.buildMode &&
    activeItem &&
    activeItem.kind === 'weapon' &&
    activeItem.id !== 'pickaxe' &&
    activeItem.id !== 'shockwave_hammer' &&
    activeItem.id !== 'infinity_blade';

  const hasInteractPrompt = Boolean(hud.interactPrompt);
  const inVehicle = Boolean(hud.vehicle?.active);
  const bossBarVisible = Boolean(
    hud.bossInfo?.alive &&
      Math.hypot(hud.bossInfo.x - hud.playerX, hud.bossInfo.z - hud.playerZ) <= 85
  );

  const safeTapStyle: React.CSSProperties = {
    WebkitTapHighlightColor: 'transparent',
    WebkitUserSelect: 'none',
    touchAction: 'none',
  };

  return (
    <div
      className="fixed inset-0 pointer-events-none select-none touch-none"
      data-testid="touch-controls-overlay"
      style={safeTapStyle}
    >
      {/* Right-Side Smooth Look Drag Surface (transparent, bounded clear of top bar & bottom hotbar) */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
        data-testid="touch-look-pad"
        className="fixed right-0 left-[46%] top-[54px] bottom-[58px] z-10 pointer-events-auto bg-transparent outline-none"
        style={safeTapStyle}
      />

      {/* Left-Half Beginner Floating Movement Zone (transparent, clear of top vitals & bottom hotbar) */}
      {!isBus && (
        <div
          onPointerDown={handleStickZoneDown}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickEnd}
          onPointerCancel={handleStickEnd}
          data-testid="touch-move-zone"
          className="fixed left-0 top-[44%] bottom-[58px] w-[44%] z-10 pointer-events-auto bg-transparent outline-none"
          style={safeTapStyle}
        />
      )}

      {/* Top-Left Compact Utility Pills: Pause + Auto-Fire Toggle */}
      <div className="fixed top-[6px] left-[6px] z-30 flex items-center gap-1 pointer-events-auto">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPause();
          }}
          aria-label="Pause Game"
          data-testid="touch-pause-btn"
          className="w-7 h-7 rounded-md bg-black/75 active:bg-white/25 border border-white/30 text-white fn-ui-font text-[10px] font-extrabold flex items-center justify-center cursor-pointer shadow"
          style={safeTapStyle}
        >
          II
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleAutoShoot();
          }}
          aria-label="Toggle Mobile Auto-Shoot"
          data-testid="touch-autoshoot-toggle"
          className={`h-7 px-2 rounded-md border fn-ui-font text-[9px] font-black uppercase tracking-wide flex items-center gap-1 cursor-pointer transition-colors shadow whitespace-nowrap ${
            autoShootEnabled
              ? hud.touchAutoShooting
                ? 'bg-[#ef4444] border-[#ffe824] text-white'
                : 'bg-[#0c3b2e]/92 border-[#4ade80] text-[#4ade80]'
              : 'bg-black/75 border-white/25 text-white/75'
          }`}
          style={safeTapStyle}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              autoShootEnabled ? 'bg-[#4ade80]' : 'bg-white/35'
            }`}
          />
          <span>
            {isNarrow
              ? autoShootEnabled
                ? 'AUTO'
                : 'MANUAL'
              : autoShootEnabled
                ? 'AUTO: ON'
                : 'AUTO: OFF'}
          </span>
        </button>
      </div>

      {/* Compact Secondary Quick Utility Pills: Emote + Drop (tucked neatly beneath HP/Shield) */}
      {(isPlaying || isWaiting) && (
        <div
          className="fixed left-[6px] z-30 flex items-center gap-1 pointer-events-auto"
          style={{ top: '104px' }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenEmotes();
            }}
            aria-label="Open Emotes"
            data-testid="touch-emote-btn"
            className="h-6 px-2 rounded bg-[#112e6e]/88 active:bg-[#2563eb] border border-[#56c3ff]/50 text-[#ffe824] fn-ui-font text-[9px] font-extrabold tracking-wide cursor-pointer shadow"
            style={safeTapStyle}
          >
            EMOTE
          </button>
          {isPlaying && activeItem && activeItem.id !== 'pickaxe' && !hud.buildMode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDropItem();
              }}
              aria-label="Drop Active Item"
              className="h-6 px-2 rounded bg-black/72 active:bg-rose-600/80 border border-white/25 text-white/90 fn-ui-font text-[9px] font-bold cursor-pointer shadow"
              style={safeTapStyle}
            >
              DROP
            </button>
          )}
        </div>
      )}

      {/* Brief Beginner Guidance Line on Spawn (suppressed when any banner or boss bar is visible) */}
      {hintVisible && isPlaying && !hud.eventBannerText && !bossBarVisible && (
        <div
          data-testid="touch-beginner-hint"
          className="fixed left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded bg-[#06183d]/90 border border-[#38e4ff]/50 text-[#bae6fd] fn-ui-font text-[9px] font-bold whitespace-nowrap pointer-events-none z-25 max-w-[82vw] truncate shadow"
          style={{ top: isLandscape ? '48px' : '96px' }}
        >
          Left: Move · Right drag: Aim · {autoShootEnabled ? 'Auto-Fire ON' : 'Tap FIRE'}
        </div>
      )}

      {/* Waiting Island Launch / Bus Jump Quick Touch Action */}
      {isWaiting && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-30 pointer-events-auto"
          style={{ bottom: isLandscape ? '62px' : '168px' }}
        >
          <button
            type="button"
            onClick={onLaunchBus}
            className="px-4 py-2 rounded-full bg-[#ffe824] active:scale-95 text-[#081a44] fn-font text-base font-black uppercase tracking-wider shadow-lg border-2 border-white/75 whitespace-nowrap cursor-pointer"
            style={safeTapStyle}
          >
            LAUNCH BUS
          </button>
        </div>
      )}
      {isBus && hud.busCanJump && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-30 pointer-events-auto"
          style={{ bottom: isLandscape ? '62px' : '74px' }}
        >
          <button
            type="button"
            onClick={onJumpBus}
            className="px-5 py-2 rounded-full bg-[#ffe824] active:scale-95 text-[#081a44] fn-font text-base font-black uppercase tracking-wider shadow-lg border-2 border-white/75 whitespace-nowrap cursor-pointer"
            style={safeTapStyle}
          >
            JUMP FROM BUS
          </button>
        </div>
      )}

      {/* Sprint Lock Pill (anchored directly above resting stick; hides while dragging floating stick) */}
      {!isBus && !floatingCenter && (
        <div
          className="fixed z-30 pointer-events-auto"
          style={{
            left: `${stickRestLeft + 6}px`,
            bottom: `${stickRestBottom + stickSize + 6}px`,
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSprintLocked((v) => !v);
            }}
            className={`px-2 py-0.5 rounded text-[8.5px] fn-ui-font font-extrabold uppercase tracking-wider border shadow transition-colors cursor-pointer whitespace-nowrap ${
              sprintLocked
                ? 'bg-[#06183d]/90 border-[#38e4ff] text-[#7cecff]'
                : 'bg-black/75 border-white/30 text-white/75'
            }`}
            style={safeTapStyle}
          >
            {sprintLocked ? 'AUTO RUN' : 'WALK'}
          </button>
        </div>
      )}

      {/* Dynamic Left-Thumb Movement Stick (explicit coordinates prevent ever jumping to 0,0!) */}
      {!isBus && (
        <div
          ref={stickBaseRef}
          onPointerDown={handleStickZoneDown}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickEnd}
          onPointerCancel={handleStickEnd}
          data-testid="touch-joystick"
          className={`fixed z-30 rounded-full border-2 flex items-center justify-center shadow-lg pointer-events-auto transition-colors ${
            sprintingNow
              ? 'bg-[#062e26]/55 border-[#4ade80]/85'
              : floatingCenter
                ? 'bg-[#081f4d]/55 border-[#38e4ff]/80'
                : 'bg-black/45 border-white/35'
          }`}
          style={{
            ...safeTapStyle,
            width: `${stickSize}px`,
            height: `${stickSize}px`,
            ...(floatingCenter
              ? {
                  left: `${floatingCenter.x - stickHalf}px`,
                  top: `${floatingCenter.y - stickHalf}px`,
                }
              : {
                  left: `${stickRestLeft}px`,
                  bottom: `${stickRestBottom}px`,
                }),
          }}
        >
          <div className="w-10 h-10 rounded-full border border-white/20 pointer-events-none" />
          <div
            className={`absolute w-9 h-9 rounded-full border-2 shadow-md pointer-events-none ${
              sprintingNow ? 'bg-[#4ade80] border-white' : 'bg-white/90 border-[#38e4ff]'
            }`}
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          />
        </div>
      )}

      {/* Build Mode Quick Piece Strip (centered neatly above hotbar in landscape, above controls in portrait) */}
      {isPlaying && hud.buildMode && (
        <div
          data-testid="touch-build-strip"
          className="fixed left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 pointer-events-auto bg-[#06142f]/75 p-1 rounded-md border border-white/15 shadow-lg"
          style={{
            bottom: isLandscape ? '56px' : '246px',
            maxWidth: '96vw',
          }}
        >
          {(['wall', 'floor', 'ramp', 'roof'] as BuildPieceType[]).map((piece) => {
            const active = hud.selectedBuildPiece === piece;
            return (
              <button
                key={piece}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectBuildPiece(piece);
                }}
                className={`h-7 px-2 rounded border fn-ui-font text-[9px] font-black uppercase cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#38e4ff] text-[#05233a] border-white'
                    : 'bg-black/70 text-white border-white/25'
                }`}
                style={safeTapStyle}
              >
                {piece}
              </button>
            );
          })}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCycleMaterial();
            }}
            className="h-7 px-2 rounded border border-amber-300/60 bg-black/70 text-[#ffe824] fn-ui-font text-[9px] font-black uppercase cursor-pointer whitespace-nowrap"
            style={safeTapStyle}
          >
            {hud.selectedMaterial === 'wood' ? 'WOOD' : hud.selectedMaterial === 'stone' ? 'STN' : 'MTL'}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEditBuild();
            }}
            className="h-7 px-2 rounded border border-white/30 bg-black/70 text-white fn-ui-font text-[9px] font-black uppercase cursor-pointer whitespace-nowrap"
            style={safeTapStyle}
          >
            EDIT
          </button>
        </div>
      )}

      {/* Right-Thumb Ergonomic Shooter Arc (explicit coordinates = guaranteed zero overlap) */}
      {!isBus && (
        <div
          className="fixed z-30 pointer-events-none"
          style={{
            right: `${padRight}px`,
            bottom: `${padBottom}px`,
            width: '184px',
            height: '176px',
          }}
        >
          {/* Reload (upper-right) */}
          {canReload && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReload();
              }}
              aria-label="Reload"
              data-testid="touch-reload-btn"
              className="pointer-events-auto absolute rounded-full bg-black/75 active:bg-white/25 border border-white/35 text-white fn-ui-font text-[8.5px] font-extrabold uppercase flex items-center justify-center cursor-pointer shadow"
              style={{ ...safeTapStyle, right: '11px', bottom: '132px', width: '38px', height: '38px' }}
            >
              RLD
            </button>
          )}

          {/* Interact / Loot / Exit Vehicle (upper-mid arc, highlights bright yellow near loot) */}
          {(isPlaying || hasInteractPrompt) && (
            <button
              type="button"
              {...bindHoldButton('interactHeld', setInteractingActive)}
              aria-label="Interact or Loot"
              data-testid="touch-interact-btn"
              className={`pointer-events-auto absolute rounded-full border-2 fn-ui-font text-[8.5px] font-black uppercase flex items-center justify-center cursor-pointer shadow-lg transition-transform ${
                interactingActive || hasInteractPrompt
                  ? 'bg-[#ffe824] border-white text-[#081a44] scale-105'
                  : 'bg-black/72 border-white/35 text-white/90'
              }`}
              style={{ ...safeTapStyle, right: '64px', bottom: '120px', width: '44px', height: '44px' }}
            >
              {inVehicle ? 'EXIT' : hud.interactHoldProgress ? '...' : 'LOOT'}
            </button>
          )}

          {/* Build / Gun Toggle (above Fire) */}
          {isPlaying && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleBuild();
              }}
              aria-label="Toggle Build Mode"
              data-testid="touch-build-btn"
              className={`pointer-events-auto absolute rounded-full border-2 fn-ui-font text-[9.5px] font-black uppercase flex items-center justify-center cursor-pointer shadow-lg ${
                hud.buildMode
                  ? 'bg-[#38e4ff] border-white text-[#05233a]'
                  : 'bg-[#0f2c70]/92 border-[#56c3ff]/70 text-white'
              }`}
              style={{ ...safeTapStyle, right: '6px', bottom: '74px', width: '48px', height: '48px' }}
            >
              {hud.buildMode ? 'GUN' : 'BLD'}
            </button>
          )}

          {/* Aim Down Sights (inner arc) */}
          {isPlaying && !hud.buildMode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleAim();
              }}
              aria-label="Toggle Aim Down Sights"
              data-testid="touch-aim-btn"
              className={`pointer-events-auto absolute rounded-full border-2 fn-ui-font text-[9px] font-black uppercase flex items-center justify-center cursor-pointer shadow-lg ${
                hud.isAiming
                  ? 'bg-[#ffe824] border-white text-[#081a44]'
                  : 'bg-black/72 border-white/35 text-white'
              }`}
              style={{ ...safeTapStyle, right: '68px', bottom: '66px', width: '44px', height: '44px' }}
            >
              AIM
            </button>
          )}

          {/* Slide / Crouch (outer lower-left) */}
          {isPlaying && (
            <button
              type="button"
              {...bindHoldButton('crouchHeld', setCrouchHeld)}
              aria-label="Slide or Crouch"
              data-testid="touch-crouch-btn"
              className={`pointer-events-auto absolute rounded-full border-2 fn-ui-font text-[8.5px] font-black uppercase flex items-center justify-center cursor-pointer shadow-lg ${
                crouchHeld
                  ? 'bg-amber-400 border-white text-black scale-95'
                  : 'bg-black/72 border-white/35 text-white'
              }`}
              style={{ ...safeTapStyle, right: '132px', bottom: '12px', width: '42px', height: '42px' }}
            >
              SLIDE
            </button>
          )}

          {/* Jump / Glide (left of Fire) */}
          <button
            type="button"
            {...bindHoldButton('jumpHeld', setJumpHeld)}
            aria-label={isDropping ? 'Toggle Glider' : 'Jump'}
            data-testid="touch-jump-btn"
            className={`pointer-events-auto absolute rounded-full border-2 fn-ui-font text-[9.5px] font-black uppercase flex items-center justify-center cursor-pointer shadow-lg ${
              jumpHeld
                ? 'bg-[#38e4ff] border-white text-[#05233a] scale-95'
                : 'bg-[#10327e]/92 border-[#56c3ff]/70 text-white'
            }`}
            style={{ ...safeTapStyle, right: '72px', bottom: '6px', width: '50px', height: '50px' }}
          >
            {isDropping ? (hud.isGliding ? 'DIVE' : 'GLIDE') : 'JUMP'}
          </button>

          {/* Primary Fire / Place Build Button (bottom-right thumb anchor) */}
          {isPlaying && (
            <button
              type="button"
              {...bindHoldButton('fireHeld', setFiringActive)}
              aria-label={hud.buildMode ? 'Place Build' : 'Fire Weapon'}
              data-testid="touch-fire-btn"
              className={`pointer-events-auto absolute rounded-full border-2 fn-font text-[15px] font-black uppercase tracking-wider flex flex-col items-center justify-center cursor-pointer shadow-xl transition-transform leading-none ${
                firingActive || hud.touchAutoShooting
                  ? hud.buildMode
                    ? 'bg-[#38e4ff] border-white text-[#05233a] scale-95'
                    : 'bg-[#ff4b4b] border-white text-white scale-95'
                  : hud.buildMode
                    ? 'bg-[#0ea5e9]/92 border-[#bae6fd] text-white'
                    : 'bg-[#e11d48]/92 border-[#ffe824] text-white'
              }`}
              style={{ ...safeTapStyle, right: '0px', bottom: '0px', width: '64px', height: '64px' }}
            >
              <span>{hud.buildMode ? 'BUILD' : 'FIRE'}</span>
              {hud.touchAutoShooting && !hud.buildMode && (
                <span className="text-[7.5px] fn-ui-font font-black text-[#ffe824] tracking-widest mt-0.5">
                  AUTO
                </span>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
