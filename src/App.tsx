import { useEffect, useRef, useState } from 'react';
import { EmoteWheel } from './components/EmoteWheel';
import { FriendsModal } from './components/FriendsModal';
import { GameHUD } from './components/GameHUD';
import { MainMenu } from './components/MainMenu';
import { TouchControls } from './components/TouchControls';
import { GameEngine } from './game/engine';
import { netClient, NetSnapshot, RoomMode } from './game/netClient';
import { IS_MOBILE_ONLY_BUILD } from './game/platform';
import { isTypingTarget, resolveTouchControlsActive } from './game/rules';
import { DEFAULT_KEYBINDS, DEFAULT_SETTINGS, GameMode, GameSettings, HUDState, IslandMapId, SKINS, SkinId, TouchControlsMode, TouchInputState } from './game/types';

const SETTINGS_KEY = 'fortnite_ps1_settings_v1';

function normalizeSkinId(rawSkin: unknown, fallback: SkinId = DEFAULT_SETTINGS.selectedSkin): SkinId {
  if (rawSkin === 'knight') return 'reaper';
  if (rawSkin === 'trooper') return 'skull';
  if (typeof rawSkin === 'string' && SKINS.some((s) => s.id === rawSkin)) {
    return rawSkin as SkinId;
  }
  return fallback;
}

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const rawKeybinds = parsed.keybinds as Partial<Record<string, string>> | undefined;
    const isLegacyPreFortniteDefaults = Boolean(
      rawKeybinds &&
        rawKeybinds.drop === 'KeyG' &&
        rawKeybinds.edit === 'KeyV' &&
        rawKeybinds.crouch === 'KeyC'
    );
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      selectedSkin: normalizeSkinId(parsed.selectedSkin, DEFAULT_SETTINGS.selectedSkin),
      p2Skin: normalizeSkinId(parsed.p2Skin, DEFAULT_SETTINGS.p2Skin ?? 'jonesy'),
      p3Skin: normalizeSkinId(parsed.p3Skin, DEFAULT_SETTINGS.p3Skin ?? 'brite_bomber'),
      p4Skin: normalizeSkinId(parsed.p4Skin, DEFAULT_SETTINGS.p4Skin ?? 'drift'),
      p1Controller: Boolean(parsed.p1Controller ?? DEFAULT_SETTINGS.p1Controller ?? false),
      keybinds: isLegacyPreFortniteDefaults
        ? { ...DEFAULT_KEYBINDS }
        : { ...DEFAULT_KEYBINDS, ...(parsed.keybinds ?? {}) },
      twoPlayerMode: false,
      splitPlayerCount: 1,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const INITIAL_HUD: HUDState = {
  screen: 'title',
  health: 100,
  maxHealth: 100,
  shield: 0,
  maxShield: 100,
  playersAlive: 19,
  totalPlayers: 19,
  eliminations: 0,
  matchTime: 0,
  yawDeg: 0,
  playerX: 0,
  playerZ: 0,
  slots: [null, null, null, null, null, null],
  activeSlot: 0,
  ammo: { light: 0, medium: 0, shells: 0, heavy: 0, rockets: 0 },
  materials: { wood: 0, stone: 0, metal: 0 },
  buildMode: false,
  selectedBuildPiece: 'wall',
  selectedMaterial: 'wood',
  canPlaceBuild: false,
  isReloading: false,
  reloadProgress: 0,
  isUsingConsumable: false,
  consumableProgress: 0,
  consumableName: '',
  isAiming: false,
  isScoped: false,
  inStorm: false,
  stormPhase: 1,
  stormShrinking: false,
  stormTimer: 165,
  stormX: 0,
  stormZ: 0,
  stormRadius: 540,
  stormTargetX: 0,
  stormTargetZ: 0,
  stormTargetRadius: 330,
  supplyDrops: [],
  llamas: [],
  eventBannerText: null,
  interactPrompt: null,
  currentPOI: 'Dusty Depot',
  busCanJump: false,
  busProgress: 0,
  isGliding: false,
  isSkydiving: false,
  gliderUnlockIn: 0,
  altitude: 0,
  hitmarkerTimer: 0,
  hitmarkerHeadshot: false,
  hitmarkerShieldBreak: false,
  damageFlashTimer: 0,
  editPrompt: null,
  autoMatNotice: null,
  killBannerText: null,
  killFeed: [],
  damageNumbers: [],
  placement: 1,
  victory: false,
  deathBeamingOut: false,
  eliminatedBy: '',
  damageDealt: 0,
  accuracyPct: 0,
  headshots: 0,
  structuresBuilt: 0,
  chestsOpened: 0,
  materialsGathered: 0,
  xpEarned: 0,
  rankGrade: 'C',
  pointerLocked: false,
  weakPointActive: false,
  weakPointScreenX: 50,
  weakPointScreenY: 50,
  targetDurability: null,
  emoteWheelOpen: false,
  activeEmote: null,
  activeEmoteName: null,
  fps: 60,
  gameMode: 'island',
  mapId: 'classic',
  duosMode: false,
  p1Downed: false,
  p1BleedOut: 0,
  p1ReviveProgress: 0,
  twoPlayer: false,
  splitPlayerCount: 1,
  connectedControllers: 0,
  p1GamepadConnected: false,
  touchAutoShooting: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [hasTouchDevice, setHasTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      'ontouchstart' in window ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
      Boolean(window.matchMedia?.('(pointer: coarse)')?.matches)
    );
  });
  const [hud, setHud] = useState<HUDState>(INITIAL_HUD);
  const [minimapBase, setMinimapBase] = useState<HTMLCanvasElement | null>(null);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [netSnap, setNetSnap] = useState<NetSnapshot>(() => netClient.getSnapshot());

  const touchControlsActive = IS_MOBILE_ONLY_BUILD
    ? true
    : resolveTouchControlsActive(settings.touchControls, hasTouchDevice);
  const isMobilePort = IS_MOBILE_ONLY_BUILD || hasTouchDevice || touchControlsActive;
  const autoShootEnabled = touchControlsActive && settings.mobileAutoShoot !== false;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: coarse)');
    const onChange = () => {
      setHasTouchDevice(
        'ontouchstart' in window ||
          (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
          mq.matches
      );
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const splitParam = params.get('splitscreen') === '1';
    const playersRaw = Number(params.get('players'));
    const splitCountParam: (1 | 2 | 3 | 4) | null =
      playersRaw === 4 ? 4 : playersRaw === 3 ? 3 : playersRaw === 2 || splitParam ? 2 : null;
    const modeRaw = params.get('mode');
    const modeParam: GameMode | null =
      modeRaw === '1v1' || modeRaw === 'arena_1v1'
        ? 'arena_1v1'
        : modeRaw === 'zone_wars' || modeRaw === 'team_rumble' || modeRaw === 'gun_game' || modeRaw === 'sandbox'
          ? modeRaw
          : null;
    const rawMap = params.get('map');
    const mapParam: IslandMapId | null =
      rawMap === 'frostbite' || rawMap === 'canyon' || rawMap === 'classic' ? rawMap : null;
    const touchRaw = params.get('touch');
    const touchParam: TouchControlsMode | null =
      touchRaw === '1' || touchRaw === 'on'
        ? 'on'
        : touchRaw === '0' || touchRaw === 'off'
          ? 'off'
          : touchRaw === 'auto'
            ? 'auto'
            : null;
    const bootTouchMode = IS_MOBILE_ONLY_BUILD ? 'on' : (touchParam ?? settings.touchControls);
    const bootTouchActive = IS_MOBILE_ONLY_BUILD
      ? true
      : resolveTouchControlsActive(bootTouchMode, hasTouchDevice);
    const bootMobilePort = IS_MOBILE_ONLY_BUILD || hasTouchDevice || bootTouchActive;
    const effectiveSplitParam = bootMobilePort ? null : splitCountParam;

    const bootSettings: GameSettings = {
      ...settings,
      ...(bootMobilePort
        ? { splitPlayerCount: 1, twoPlayerMode: false }
        : effectiveSplitParam
          ? { splitPlayerCount: effectiveSplitParam, twoPlayerMode: effectiveSplitParam >= 2 }
          : {}),
      ...(modeParam ? { gameMode: modeParam } : {}),
      ...(mapParam ? { selectedMap: mapParam } : {}),
      ...(touchParam ? { touchControls: touchParam } : {}),
    };
    if (
      (bootMobilePort && ((settings.splitPlayerCount ?? 1) !== 1 || settings.twoPlayerMode)) ||
      (effectiveSplitParam && settings.splitPlayerCount !== effectiveSplitParam) ||
      (modeParam && settings.gameMode !== modeParam) ||
      (mapParam && settings.selectedMap !== mapParam) ||
      (touchParam && settings.touchControls !== touchParam)
    ) {
      setSettings(bootSettings);
    }

    const engine = new GameEngine(
      container,
      bootSettings,
      (nextHud) => setHud(nextHud),
      (canvas) => setMinimapBase(canvas)
    );
    engineRef.current = engine;
    engine.setTouchActive(bootTouchActive, bootMobilePort);
    engine.init(autostart);

    const unsubscribeNet = netClient.subscribe((snap) => setNetSnap(snap));
    const roomModeToGameMode = (mode: RoomMode) => (mode === 'arena_1v1' ? 'arena_1v1' : 'island');
    netClient.onRoomStart = (room) => {
      setFriendsOpen(false);
      engineRef.current?.startNewMatch(false, roomModeToGameMode(room.mode));
    };
    netClient.onRoomJoined = (room) => {
      setFriendsOpen(false);
      if (room.started) {
        engineRef.current?.startNewMatch(false, roomModeToGameMode(room.mode));
      } else {
        // Stay in the 3D squad lobby so joining players appear in P2 / P3 / P4!
        engineRef.current?.enterTitle();
      }
    };
    netClient.connect(bootSettings.selectedSkin, bootMobilePort ? 'mobile' : 'desktop');

    return () => {
      unsubscribeNet();
      netClient.onRoomStart = undefined;
      netClient.onRoomJoined = undefined;
      netClient.dispose();
      engine.dispose();
      engineRef.current = null;
    };
    // Mount WebGL canvas once; settings updates flow via engine.updateSettings()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep engine touch-control state and mobile split-screen lock synced cleanly
  useEffect(() => {
    engineRef.current?.setTouchActive(touchControlsActive, isMobilePort);
    netClient.updateProfile({ platform: isMobilePort ? 'mobile' : 'desktop' });
    if (isMobilePort && ((settings.splitPlayerCount ?? 1) > 1 || settings.twoPlayerMode)) {
      setSettings((prev) => {
        const next: GameSettings = { ...prev, splitPlayerCount: 1, twoPlayerMode: false };
        try {
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota issues
        }
        engineRef.current?.updateSettings(next);
        return next;
      });
    }
  }, [touchControlsActive, isMobilePort, settings.splitPlayerCount, settings.twoPlayerMode]);

  // Keep 3D 4-slot lobby pedestals synced with online party state & player profile
  useEffect(() => {
    engineRef.current?.setLobbyPartyState({
      myPlayerId: netSnap.profile?.playerId ?? '',
      myDisplayName: netSnap.profile?.displayName ?? 'You',
      hostId: netSnap.currentRoom?.hostId ?? null,
      members: (netSnap.currentRoom?.members ?? []).map((m) => ({
        playerId: m.playerId,
        displayName: m.displayName,
        skinId: m.skinId,
      })),
    });
  }, [netSnap.profile?.playerId, netSnap.profile?.displayName, netSnap.currentRoom]);

  // Enter/Space starts from Title screen (never intercept typing or P2 Enter fire when ?autostart=1)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (IS_MOBILE_ONLY_BUILD) return;
      if (isTypingTarget(e.target) || isTypingTarget(document.activeElement)) return;
      if (friendsOpen) return;
      if (
        hud.screen === 'title' &&
        !window.location.search.includes('autostart=1') &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        // If inside another player's lobby waiting for host, don't force-launch solo
        if (netSnap.currentRoom && netSnap.currentRoom.hostId !== netSnap.profile?.playerId && !netSnap.currentRoom.started) {
          return;
        }
        e.preventDefault();
        if (netSnap.currentRoom && netSnap.currentRoom.hostId === netSnap.profile?.playerId && !netSnap.currentRoom.started) {
          netClient.startRoomMatch();
        } else {
          engineRef.current?.startNewMatch();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [friendsOpen, hud.screen, netSnap.currentRoom, netSnap.profile?.playerId]);

  const handleUpdateSettings = (next: GameSettings) => {
    const nextMobilePort = hasTouchDevice || resolveTouchControlsActive(next.touchControls, hasTouchDevice);
    const sanitizedNext: GameSettings = nextMobilePort
      ? { ...next, splitPlayerCount: 1, twoPlayerMode: false }
      : next;
    setSettings(sanitizedNext);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(sanitizedNext));
    } catch {
      // Ignore storage quota issues
    }
    engineRef.current?.updateSettings(sanitizedNext);
    if (sanitizedNext.selectedSkin !== settings.selectedSkin) {
      netClient.updateProfile({ skinId: sanitizedNext.selectedSkin });
    }
  };

  const handleToggleTouchpad = () => {
    if (IS_MOBILE_ONLY_BUILD) return;
    const nextMode: TouchControlsMode = touchControlsActive ? 'off' : 'on';
    handleUpdateSettings({ ...settings, touchControls: nextMode });
  };

  const handleToggleAutoShoot = () => {
    if (!touchControlsActive) return;
    handleUpdateSettings({ ...settings, mobileAutoShoot: settings.mobileAutoShoot === false });
  };

  const roomToGame = (mode: RoomMode) => (mode === 'arena_1v1' ? 'arena_1v1' : 'island');

  const handleHostRoomAndPlay = (mode: RoomMode) => {
    setFriendsOpen(false);
    if (netClient.getSnapshot().connected) {
      netClient.createRoom(mode, true);
    } else {
      engineRef.current?.startNewMatch(false, roomToGame(mode));
    }
  };

  const handleHostLobby = (mode: RoomMode) => {
    if (netClient.getSnapshot().connected) {
      netClient.createRoom(mode, false);
    }
  };

  const handleJoinRoomAndPlay = (roomId: string, mode: RoomMode) => {
    setFriendsOpen(false);
    if (netClient.getSnapshot().connected) {
      netClient.joinRoom(roomId);
    } else {
      engineRef.current?.startNewMatch(false, roomToGame(mode));
    }
  };

  const handleQuickJoin = (mode: RoomMode) => {
    setFriendsOpen(false);
    if (netClient.getSnapshot().connected) {
      netClient.quickJoin(mode);
    } else {
      engineRef.current?.startNewMatch(false, roomToGame(mode));
    }
  };

  return (
    <main className="relative w-full h-full bg-black overflow-hidden">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Optional Retro CRT Scanline Overlay */}
      {settings.scanlines && (
        <div className="fixed inset-0 z-15 pointer-events-none ps1-scanlines" />
      )}

      {/* Title / Lobby Screen */}
      {hud.screen === 'title' && (
        <MainMenu
          settings={settings}
          activeEmoteName={hud.activeEmoteName}
          onlineCount={netSnap.onlinePlayers.length}
          pendingRequests={netSnap.incomingRequests.length}
          partyRoom={netSnap.currentRoom}
          myPlayerId={netSnap.profile?.playerId ?? ''}
          myDisplayName={netSnap.profile?.displayName ?? 'You'}
          touchControlsActive={touchControlsActive}
          isMobilePort={isMobilePort}
          autoShootEnabled={autoShootEnabled}
          onToggleAutoShoot={handleToggleAutoShoot}
          onUpdateSettings={handleUpdateSettings}
          onLockerPreview={(tab) => engineRef.current?.setLobbyPreviewMode(tab)}
          onPlay={() => {
            if (netSnap.currentRoom && !netSnap.currentRoom.started) {
              if (netSnap.currentRoom.hostId === netSnap.profile?.playerId) {
                netClient.startRoomMatch();
              }
              return;
            }
            engineRef.current?.startNewMatch();
          }}
          onLeaveParty={() => netClient.leaveRoom()}
          onOpenEmotes={() => engineRef.current?.toggleEmoteWheel()}
          onOpenFriends={() => setFriendsOpen(true)}
          onMenuClickSound={() => {
            engineRef.current?.audio.unlock();
            engineRef.current?.audio.playMenuClick();
          }}
        />
      )}

      {/* Gameplay HUD & Modals */}
      {hud.screen !== 'title' && (
        <GameHUD
          hud={hud}
          minimapBase={minimapBase}
          touchControlsActive={touchControlsActive}
          isMobilePort={isMobilePort}
          autoShootEnabled={autoShootEnabled}
          onToggleTouchpad={handleToggleTouchpad}
          onToggleAutoShoot={handleToggleAutoShoot}
          onSelectSlot={(idx) => engineRef.current?.selectSlot(idx)}
          onSelectBuildPiece={(piece) => engineRef.current?.selectBuildPiece(piece)}
          onCycleMaterial={() => engineRef.current?.cycleMaterial()}
          onDropItem={() => engineRef.current?.dropActiveItem()}
          onResetBuilds={() => engineRef.current?.resetArenaBuilds()}
          onOpenEmotes={() => engineRef.current?.toggleEmoteWheel()}
          onStopEmote={() => engineRef.current?.stopEmote()}
          onLaunchBus={() => engineRef.current?.launchBattleBus()}
          onJumpBus={() => engineRef.current?.jumpFromBus()}
          onResume={() => engineRef.current?.resumeMatch()}
          onPlayAgain={() => engineRef.current?.startNewMatch()}
          onReturnMenu={() => engineRef.current?.enterTitle()}
          onExitSpectate={() => engineRef.current?.exitSpectateToSummary()}
          onSpawnSandboxBot={() => engineRef.current?.spawnSandboxBot()}
        />
      )}

      {/* Cross-Play Multi-Touch Controls Overlay (1P Mobile / Touchpad Mode) */}
      {hud.screen !== 'title' &&
        hud.screen !== 'gameover' &&
        hud.screen !== 'paused' &&
        touchControlsActive &&
        !hud.emoteWheelOpen &&
        !friendsOpen &&
        (hud.splitPlayerCount ?? 1) === 1 && (
          <TouchControls
            hud={hud}
            autoShootEnabled={autoShootEnabled}
            onToggleAutoShoot={handleToggleAutoShoot}
            onPatchInput={(patch: Partial<TouchInputState>) => engineRef.current?.setTouchInput(patch)}
            onLookDelta={(dx, dy) => engineRef.current?.applyTouchLookDelta(dx, dy)}
            onToggleAim={() => engineRef.current?.toggleTouchAim()}
            onToggleBuild={() => engineRef.current?.toggleBuildMode()}
            onSelectBuildPiece={(piece) => engineRef.current?.selectBuildPiece(piece)}
            onCycleMaterial={() => engineRef.current?.cycleMaterial()}
            onEditBuild={() => engineRef.current?.tryEditStructureAtCrosshair()}
            onReload={() => engineRef.current?.triggerTouchReload()}
            onDropItem={() => engineRef.current?.dropActiveItem()}
            onOpenEmotes={() => engineRef.current?.toggleEmoteWheel()}
            onPause={() => engineRef.current?.togglePause()}
            onLaunchBus={() => engineRef.current?.launchBattleBus()}
            onJumpBus={() => engineRef.current?.jumpFromBus()}
          />
        )}

      {/* Active Online Room Badge (in-match) */}
      {hud.screen !== 'title' && netSnap.currentRoom && (
        <div
          className={`fixed z-20 flex items-center gap-2 pointer-events-auto ${
            touchControlsActive ? 'top-[134px] left-[6px]' : 'top-2.5 left-2.5'
          }`}
        >
          <button
            type="button"
            onClick={() => setFriendsOpen(true)}
            className="fn-skew px-2.5 py-1 rounded-sm bg-[#0b2663]/90 hover:bg-[#1642a6] border border-[#56c3ff]/55 text-white fn-ui-font text-[11px] font-extrabold cursor-pointer transition-colors shadow-md"
          >
            <span className="fn-unskew inline-flex items-center gap-1">
              <span className="text-[#56c3ff]">Party</span>
              <span className="tabular-nums">{netSnap.currentRoom.id}</span>
              <span className="text-white/50">·</span>
              <span className="text-[#ffe824] tabular-nums">{netSnap.currentRoom.members.length}</span>
            </span>
          </button>
        </div>
      )}

      {/* Live Friend Invite Toast (Lobby & In-Match) */}
      {netSnap.activeInvite && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 fn-panel fn-fade-in rounded-lg px-3.5 py-2.5 text-white flex items-center gap-3 pointer-events-auto border border-[#ffe824]/70 max-w-[92vw]">
          <div className="min-w-0">
            <div className="fn-font text-base sm:text-lg font-black uppercase text-[#ffe824] leading-none truncate">
              {netSnap.activeInvite.fromName} invited you
            </div>
            <div className="fn-ui-font text-[10px] sm:text-xs text-sky-200 mt-0.5 tabular-nums truncate">
              {netSnap.activeInvite.mode === 'arena_1v1' ? '1v1 Arena' : 'Island Battle'} · Room{' '}
              {netSnap.activeInvite.roomId}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleJoinRoomAndPlay(netSnap.activeInvite!.roomId, netSnap.activeInvite!.mode)}
              className="px-3 py-1.5 rounded-md bg-[#22c55e] hover:bg-[#4ade80] text-[#052e16] fn-ui-font text-[11px] font-extrabold cursor-pointer"
            >
              Join
            </button>
            <button
              type="button"
              onClick={() => netClient.dismissInvite()}
              className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white fn-ui-font text-[11px] font-bold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Friends & Local Online Modal */}
      {friendsOpen && (
        <FriendsModal
          snap={netSnap}
          onClose={() => setFriendsOpen(false)}
          onJoinRoomAndPlay={handleJoinRoomAndPlay}
          onHostRoomAndPlay={handleHostRoomAndPlay}
          onHostLobby={handleHostLobby}
          onQuickJoin={handleQuickJoin}
        />
      )}

      {/* Radial Emote Wheel (works in Lobby & In-Match) */}
      {hud.emoteWheelOpen && (
        <EmoteWheel
          activeEmote={hud.activeEmote}
          onSelectEmote={(id) => engineRef.current?.triggerEmote(id)}
          onStopEmote={() => engineRef.current?.stopEmote()}
          onClose={() => engineRef.current?.toggleEmoteWheel(false)}
        />
      )}
    </main>
  );
}
