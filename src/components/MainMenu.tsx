import { useCallback, useEffect, useState } from 'react';
import { assignControllersToPlayers, getConnectedControllerCount } from '../game/gamepad';
import {
  BATTLE_PASS_TIERS,
  ProgressionState,
  claimQuestReward,
  getBattlePassStatus,
  loadProgression,
  saveProgression,
} from '../game/progression';
import { BOT_DIFFICULTY_PROFILES, GAME_MODE_LIST, computeLobbySquadSlots, formatKeyCodeLabel, isTypingTarget } from '../game/rules';
import { RoomSummary } from '../game/netClient';
import { IS_MOBILE_ONLY_BUILD } from '../game/platform';
import { downloadGameZip, fetchGameZipSizeLabel } from '../game/zipDownload';
import {
  BotDifficulty,
  DEFAULT_KEYBINDS,
  GLIDER_STYLES,
  GameMode,
  GameSettings,
  GliderStyleId,
  GraphicsQuality,
  ISLAND_MAPS,
  IslandMapId,
  KeybindAction,
  LOBBY_POSES,
  LobbyPoseId,
  PICKAXE_STYLES,
  PickaxeStyleId,
  RARITY_COLORS,
  SKINS,
  SkinId,
  TouchControlsMode,
} from '../game/types';

const KEYBIND_LABELS: { action: KeybindAction; label: string }[] = [
  { action: 'jump', label: 'Jump / Glider' },
  { action: 'sprint', label: 'Sprint' },
  { action: 'crouch', label: 'Crouch / Slide' },
  { action: 'interact', label: 'Interact / Loot' },
  { action: 'reload', label: 'Reload' },
  { action: 'pickaxe', label: 'Harvesting Tool' },
  { action: 'build', label: 'Toggle Build Mode' },
  { action: 'wall', label: 'Build Wall' },
  { action: 'floor', label: 'Build Floor' },
  { action: 'ramp', label: 'Build Stair' },
  { action: 'roof', label: 'Build Roof' },
  { action: 'edit', label: 'Edit Build' },
  { action: 'emote', label: 'Emotes' },
  { action: 'drop', label: 'Drop Item' },
];

interface MainMenuProps {
  settings: GameSettings;
  activeEmoteName: string | null;
  onlineCount?: number;
  pendingRequests?: number;
  partyRoom?: RoomSummary | null;
  myPlayerId?: string;
  myDisplayName?: string;
  touchControlsActive?: boolean;
  isMobilePort?: boolean;
  autoShootEnabled?: boolean;
  onToggleAutoShoot?: () => void;
  onUpdateSettings: (next: GameSettings) => void;
  onLockerPreview?: (mode: 'skin' | 'pickaxe' | 'glider' | 'pose') => void;
  onPlay: () => void;
  onLeaveParty?: () => void;
  onOpenEmotes: () => void;
  onOpenFriends: () => void;
  onMenuClickSound: () => void;
}

type MenuPanel = 'lobby' | 'pass' | 'locker' | 'settings' | 'credits';
type LockerTab = 'skin' | 'pickaxe' | 'glider' | 'pose';

export function MainMenu({
  settings,
  activeEmoteName,
  onlineCount = 0,
  pendingRequests = 0,
  partyRoom = null,
  myPlayerId = '',
  myDisplayName = 'You',
  touchControlsActive = false,
  isMobilePort = false,
  autoShootEnabled = true,
  onToggleAutoShoot,
  onUpdateSettings,
  onLockerPreview,
  onPlay,
  onLeaveParty,
  onOpenEmotes,
  onOpenFriends,
  onMenuClickSound,
}: MainMenuProps) {
  const [panel, setPanel] = useState<MenuPanel>('lobby');
  const [lockerTab, setLockerTab] = useState<LockerTab>('skin');
  const [rebindingAction, setRebindingAction] = useState<KeybindAction | null>(null);
  const [modePickerOpen, setModePickerOpen] = useState(false);
  const [progression, setProgression] = useState<ProgressionState>(() => loadProgression());
  const [connectedControllers, setConnectedControllers] = useState<number>(() => getConnectedControllerCount());
  const [zipSizeLabel, setZipSizeLabel] = useState<string>('1.8 MB');
  const [zipDownloading, setZipDownloading] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);

  const activeKeybinds = { ...DEFAULT_KEYBINDS, ...(settings.keybinds ?? {}) };
  const effectiveMobilePort = Boolean(isMobilePort || touchControlsActive);
  const splitCount: 1 | 2 | 3 | 4 = effectiveMobilePort ? 1 : (settings.splitPlayerCount ?? (settings.twoPlayerMode ? 2 : 1));
  const controllerAssignments = assignControllersToPlayers(
    connectedControllers,
    splitCount,
    !!settings.p1Controller
  );
  const passStatus = getBattlePassStatus(progression.xp);

  useEffect(() => {
    const syncControllers = () => setConnectedControllers(getConnectedControllerCount());
    syncControllers();
    window.addEventListener('gamepadconnected', syncControllers);
    window.addEventListener('gamepaddisconnected', syncControllers);
    const timer = window.setInterval(syncControllers, 600);
    return () => {
      window.removeEventListener('gamepadconnected', syncControllers);
      window.removeEventListener('gamepaddisconnected', syncControllers);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (panel !== 'credits' && panel !== 'settings') return;
    let cancelled = false;
    fetchGameZipSizeLabel().then((label) => {
      if (!cancelled && label) setZipSizeLabel(label);
    });
    return () => {
      cancelled = true;
    };
  }, [panel]);

  const handleDownloadZip = async () => {
    if (zipDownloading) return;
    onMenuClickSound();
    setZipError(null);
    setZipDownloading(true);
    try {
      const res = await downloadGameZip('fortnite-ps1-complete-game.zip');
      if (!res.ok) {
        setZipError(res.error ?? 'Download failed. Try Open Standalone HTML.');
      }
    } finally {
      setZipDownloading(false);
    }
  };

  useEffect(() => {
    if (!rebindingAction) return;
    const onCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setRebindingAction(null);
        return;
      }
      onMenuClickSound();
      onUpdateSettings({
        ...settings,
        keybinds: {
          ...activeKeybinds,
          [rebindingAction]: e.code,
        },
      });
      setRebindingAction(null);
    };
    window.addEventListener('keydown', onCapture, true);
    return () => window.removeEventListener('keydown', onCapture, true);
  }, [activeKeybinds, onMenuClickSound, onUpdateSettings, rebindingAction, settings]);

  const openPanel = (next: MenuPanel) => {
    onMenuClickSound();
    setRebindingAction(null);
    setModePickerOpen(false);
    setPanel(next);
    if (next === 'pass' || next === 'lobby') {
      setProgression(loadProgression());
    }
    if (next === 'locker') {
      onLockerPreview?.(lockerTab);
    } else {
      onLockerPreview?.('skin');
    }
  };

  const handleClaimQuest = (questId: string) => {
    const res = claimQuestReward(progression, questId);
    if (res.awardedXp > 0) {
      onMenuClickSound();
      saveProgression(res.state);
      setProgression(res.state);
    }
  };

  const switchLockerTab = (nextTab: LockerTab) => {
    onMenuClickSound();
    setLockerTab(nextTab);
    onLockerPreview?.(nextTab);
  };

  const setQuality = (quality: GraphicsQuality) => {
    onMenuClickSound();
    onUpdateSettings({ ...settings, quality });
  };

  const setSkin = useCallback(
    (selectedSkin: SkinId) => {
      onMenuClickSound();
      onUpdateSettings({ ...settings, selectedSkin });
    },
    [onMenuClickSound, onUpdateSettings, settings]
  );

  const setPickaxe = useCallback(
    (selectedPickaxe: PickaxeStyleId) => {
      onMenuClickSound();
      onUpdateSettings({ ...settings, selectedPickaxe });
    },
    [onMenuClickSound, onUpdateSettings, settings]
  );

  const setGlider = useCallback(
    (selectedGlider: GliderStyleId) => {
      onMenuClickSound();
      onUpdateSettings({ ...settings, selectedGlider });
    },
    [onMenuClickSound, onUpdateSettings, settings]
  );

  const setLobbyPose = useCallback(
    (selectedLobbyPose: LobbyPoseId) => {
      onMenuClickSound();
      onUpdateSettings({ ...settings, selectedLobbyPose });
    },
    [onMenuClickSound, onUpdateSettings, settings]
  );

  const setSelectedMap = useCallback(
    (selectedMap: IslandMapId) => {
      onMenuClickSound();
      onUpdateSettings({ ...settings, selectedMap });
    },
    [onMenuClickSound, onUpdateSettings, settings]
  );

  const cycleSkin = useCallback(
    (delta: -1 | 1) => {
      const idx = SKINS.findIndex((s) => s.id === settings.selectedSkin);
      const safeIdx = idx === -1 ? 0 : idx;
      const nextIdx = (safeIdx + delta + SKINS.length) % SKINS.length;
      setSkin(SKINS[nextIdx].id);
    },
    [setSkin, settings.selectedSkin]
  );

  const setSplitCount = useCallback(
    (nextCount: 1 | 2 | 3 | 4) => {
      onMenuClickSound();
      onUpdateSettings({
        ...settings,
        splitPlayerCount: nextCount,
        twoPlayerMode: nextCount >= 2,
      });
    },
    [onMenuClickSound, onUpdateSettings, settings]
  );

  const cycleExtraSkin = useCallback(
    (slot: 2 | 3 | 4, delta: -1 | 1) => {
      onMenuClickSound();
      const field = slot === 2 ? 'p2Skin' : slot === 3 ? 'p3Skin' : 'p4Skin';
      const fallback = slot === 2 ? 'jonesy' : slot === 3 ? 'brite_bomber' : 'drift';
      const current = settings[field] ?? fallback;
      const idx = SKINS.findIndex((s) => s.id === current);
      const safeIdx = idx === -1 ? 0 : idx;
      const nextIdx = (safeIdx + delta + SKINS.length) % SKINS.length;
      onUpdateSettings({ ...settings, [field]: SKINS[nextIdx].id });
    },
    [onMenuClickSound, onUpdateSettings, settings]
  );

  const setGameMode = useCallback(
    (gameMode: GameMode) => {
      onMenuClickSound();
      onUpdateSettings({ ...settings, gameMode });
      setModePickerOpen(false);
    },
    [onMenuClickSound, onUpdateSettings, settings]
  );

  const setBotDifficulty = useCallback(
    (botDifficulty: BotDifficulty) => {
      onMenuClickSound();
      onUpdateSettings({ ...settings, botDifficulty });
    },
    [onMenuClickSound, onUpdateSettings, settings]
  );

  const setTouchControlsMode = useCallback(
    (touchControls: TouchControlsMode) => {
      onMenuClickSound();
      onUpdateSettings({ ...settings, touchControls });
    },
    [onMenuClickSound, onUpdateSettings, settings]
  );

  const cycleTouchControlsMode = useCallback(() => {
    const cur: TouchControlsMode = settings.touchControls ?? 'auto';
    const next: TouchControlsMode = cur === 'auto' ? 'on' : cur === 'on' ? 'off' : 'auto';
    setTouchControlsMode(next);
  }, [setTouchControlsMode, settings.touchControls]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (panel !== 'lobby' && panel !== 'locker') return;
      if (rebindingAction) return;
      if (isTypingTarget(e.target) || isTypingTarget(document.activeElement)) return;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        e.preventDefault();
        cycleSkin(-1);
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        cycleSkin(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cycleSkin, panel, rebindingAction]);

  const currentSkinIndex = Math.max(0, SKINS.findIndex((s) => s.id === settings.selectedSkin));
  const currentSkin = SKINS[currentSkinIndex] ?? SKINS[0];
  const p2Skin = SKINS[Math.max(0, SKINS.findIndex((s) => s.id === (settings.p2Skin ?? 'jonesy')))] ?? SKINS[0];
  const p3Skin = SKINS[Math.max(0, SKINS.findIndex((s) => s.id === (settings.p3Skin ?? 'brite_bomber')))] ?? SKINS[0];
  const p4Skin = SKINS[Math.max(0, SKINS.findIndex((s) => s.id === (settings.p4Skin ?? 'drift')))] ?? SKINS[0];
  const activeModeMeta =
    GAME_MODE_LIST.find((m) => m.id === (settings.gameMode ?? 'island')) ?? GAME_MODE_LIST[0];
  const activeDifficulty: BotDifficulty = settings.botDifficulty ?? 'sweat';
  const activeDiffProfile = BOT_DIFFICULTY_PROFILES[activeDifficulty];
  const claimableCount = progression.quests.filter((q) => !q.claimed && q.progress >= q.goal).length;

  const touchMode: TouchControlsMode = settings.touchControls ?? 'auto';

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Fortnite-Style Compact Top Navigation Bar */}
      <header className="w-full px-2 sm:px-6 md:px-8 py-1.5 sm:py-3 flex items-center justify-between gap-1.5 sm:gap-5 pointer-events-auto bg-gradient-to-b from-[#06183d]/85 via-[#06183d]/45 to-transparent">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="fn-font text-base sm:text-3xl font-black uppercase text-white tracking-wide sm:tracking-wider drop-shadow-[0_2px_0_rgba(0,0,0,0.65)] whitespace-nowrap">
            FORTNITE
          </div>
          <button
            type="button"
            onClick={() => openPanel('pass')}
            className="hidden md:flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#0b2663]/90 hover:bg-[#163d94] border border-[#ffe824]/60 text-[10px] fn-ui-font font-black text-[#ffe824] cursor-pointer whitespace-nowrap"
            title="Open Battle Pass & Daily Quests"
          >
            <span>TIER {passStatus.tier}</span>
            <span className="text-sky-200/80 tabular-nums">{passStatus.progressPct}%</span>
          </button>
        </div>

        {/* Zone 2: Clean Uppercase Lobby Nav Tabs */}
        <nav className="flex items-center gap-1.5 sm:gap-4 md:gap-6 min-w-0 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'lobby', label: 'PLAY' },
              { id: 'pass', label: 'PASS' },
              { id: 'locker', label: 'LOCKER' },
              { id: 'settings', label: 'SETTINGS' },
              { id: 'credits', label: 'CREDITS' },
            ] as const
          ).map((item) => {
            const active = panel === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`tab-${item.id}`}
                onClick={() => openPanel(item.id)}
                className={`relative py-1 fn-font text-[11px] sm:text-xl md:text-2xl font-extrabold uppercase tracking-wide sm:tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active ? 'text-white' : 'text-white/65 hover:text-white'
                }`}
              >
                {item.label}
                {item.id === 'pass' && claimableCount > 0 && (
                  <span className="absolute -top-0.5 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#ffe824] text-[#0b1936] text-[8px] font-black fn-ui-font flex items-center justify-center shadow">
                    {claimableCount}
                  </span>
                )}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 sm:h-1 bg-[#ffe824] rounded-full shadow-[0_0_8px_rgba(255,232,36,0.65)]" />
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              onMenuClickSound();
              onOpenEmotes();
            }}
            className={`relative py-1 fn-font text-[11px] sm:text-xl md:text-2xl font-extrabold uppercase tracking-wide sm:tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeEmoteName ? 'text-[#ffe824]' : 'text-white/65 hover:text-white'
            }`}
          >
            {activeEmoteName ? activeEmoteName : 'EMOTES'}
          </button>
        </nav>

        {/* Zone 3: Friends / Social Drawer Button */}
        <button
          type="button"
          data-testid="open-friends-btn"
          onClick={() => {
            onMenuClickSound();
            onOpenFriends();
          }}
          className="relative flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-1 sm:py-1.5 rounded-md bg-[#0b2663]/85 hover:bg-[#143d96] border border-[#56c3ff]/45 text-white fn-ui-font text-[10px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#56c3ff]" fill="currentColor" aria-hidden="true">
            <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
          </svg>
          <span className="hidden sm:inline">FRIENDS</span>
          <span className="text-[#ffe824] tabular-nums">{onlineCount}</span>
          {pendingRequests > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#ffe824] text-[#0b1936] text-[9px] font-black flex items-center justify-center shadow">
              {pendingRequests}
            </span>
          )}
        </button>
      </header>

      {/* Center Lobby Area */}
      {panel === 'lobby' && (() => {
        const squadSlots = computeLobbySquadSlots({
          myPlayerId,
          myDisplayName,
          mySkinId: settings.selectedSkin,
          hostId: partyRoom?.hostId ?? null,
          roomMembers: (partyRoom?.members ?? []).map((m) => ({
            playerId: m.playerId,
            displayName: m.displayName,
            skinId: m.skinId,
          })),
          twoPlayerMode: splitCount >= 2,
          splitPlayerCount: splitCount,
          p2SkinId: settings.p2Skin ?? 'jonesy',
          p3SkinId: settings.p3Skin ?? 'brite_bomber',
          p4SkinId: settings.p4Skin ?? 'drift',
        });
        // Visual left-to-right order matching 3D V-formation: P3 (-2.35), P1 (-0.78), P2 (0.86), P4 (2.42)
        const displayOrder = [2, 0, 1, 3] as const;
        const inUnstartedLobby = Boolean(partyRoom && !partyRoom.started);
        const amHost = !partyRoom || partyRoom.hostId === myPlayerId;
        const occupiedCount = squadSlots.filter((s) => s.occupied).length;
        const squadSizeLabel =
          occupiedCount >= 4 ? 'Squad' : occupiedCount === 3 ? 'Trio' : occupiedCount === 2 ? 'Duo' : 'Solo';
        const extraSkinBySlot = { 1: p2Skin, 2: p3Skin, 3: p4Skin } as const;

        return (
        <div className="flex-1 relative flex items-end justify-between px-2.5 sm:px-8 pb-3 sm:pb-6 gap-2">
          {/* 4-Slot Squad Pedestal Labels Floating Above Characters */}
          <div className="fixed top-14 sm:top-20 left-1/2 -translate-x-1/2 w-[98vw] max-w-[920px] grid grid-cols-4 gap-1 sm:gap-2.5 items-start text-center pointer-events-auto">
            {displayOrder.map((slotIdx) => {
              const slot = squadSlots[slotIdx];
              const isWing = slotIdx === 2 || slotIdx === 3;
              const slotNum = (slotIdx + 1) as 1 | 2 | 3 | 4;
              const assignedPad = !partyRoom ? controllerAssignments[slotNum] : slotNum === 1 ? controllerAssignments[1] : null;
              if (slot.isLocalPlayer) {
                return (
                  <div key={slotIdx} className={`flex flex-col items-center min-w-0 ${isWing ? 'mt-2 sm:mt-3' : ''}`}>
                    <div className="flex items-center gap-0.5 sm:gap-1.5 max-w-full">
                      <button
                        type="button"
                        onClick={() => cycleSkin(-1)}
                        aria-label="Previous character"
                        className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 rounded bg-[#071d4e]/85 hover:bg-[#194cb5] text-white font-bold text-[10px] sm:text-xs border border-white/20 cursor-pointer flex items-center justify-center transition-colors"
                      >
                        ‹
                      </button>
                      <div className="min-w-0 sm:min-w-[96px] md:min-w-[120px]">
                        <div className="fn-font text-xs sm:text-base md:text-lg font-black uppercase text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.85)] leading-none truncate">
                          {currentSkin.name}
                        </div>
                        <div className="fn-ui-font text-[8.5px] sm:text-[10px] font-bold text-[#38e4ff] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] mt-0.5 tabular-nums flex items-center justify-center gap-1 truncate">
                          <span className="truncate">{partyRoom ? `P${slotIdx + 1} · You` : `P1 · ${currentSkinIndex + 1}/${SKINS.length}`}</span>
                          {assignedPad !== null && (
                            <span className="px-1 rounded bg-[#22c55e] text-[#052e16] text-[8px] font-black uppercase shrink-0">
                              PAD {assignedPad + 1}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => cycleSkin(1)}
                        aria-label="Next character"
                        className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 rounded bg-[#071d4e]/85 hover:bg-[#194cb5] text-white font-bold text-[10px] sm:text-xs border border-white/20 cursor-pointer flex items-center justify-center transition-colors"
                      >
                        ›
                      </button>
                    </div>
                  </div>
                );
              }
              if (slot.isLocalSplitP2) {
                const extraNum = (slotIdx + 1) as 2 | 3 | 4;
                const extraSkin = extraSkinBySlot[slotIdx as 1 | 2 | 3];
                return (
                  <div key={slotIdx} className={`flex flex-col items-center gap-0.5 min-w-0 ${isWing ? 'mt-2 sm:mt-3' : ''}`}>
                    <div className="flex items-center gap-1 max-w-full">
                      <button
                        type="button"
                        onClick={() => setSplitCount((extraNum - 1) as 1 | 2 | 3)}
                        title={`Remove Player ${extraNum}`}
                        className="px-1.5 sm:px-2 py-0.5 rounded-sm bg-[#22c55e] hover:bg-[#4ade80] text-[#052e16] fn-ui-font text-[8.5px] sm:text-[10px] font-black uppercase cursor-pointer shadow flex items-center gap-1 truncate"
                      >
                        <span>P{extraNum}</span>
                        {assignedPad !== null && (
                          <span className="px-0.5 rounded bg-[#052e16] text-[#4ade80] text-[8px]">
                            PAD {assignedPad + 1}
                          </span>
                        )}
                        <span className="opacity-70">×</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-0.5 max-w-full">
                      <button
                        type="button"
                        onClick={() => cycleExtraSkin(extraNum, -1)}
                        aria-label={`Previous Player ${extraNum} character`}
                        className="w-4 h-4 shrink-0 rounded bg-[#071d4e]/85 hover:bg-[#194cb5] text-[#ffe824] font-bold text-[10px] border border-white/20 cursor-pointer flex items-center justify-center"
                      >
                        ‹
                      </button>
                      <span className="fn-font text-[11px] sm:text-sm font-black uppercase text-[#ffe824] drop-shadow-[0_2px_0_rgba(0,0,0,0.85)] truncate max-w-[68px] sm:max-w-[92px]">
                        {extraSkin.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => cycleExtraSkin(extraNum, 1)}
                        aria-label={`Next Player ${extraNum} character`}
                        className="w-4 h-4 shrink-0 rounded bg-[#071d4e]/85 hover:bg-[#194cb5] text-[#ffe824] font-bold text-[10px] border border-white/20 cursor-pointer flex items-center justify-center"
                      >
                        ›
                      </button>
                    </div>
                  </div>
                );
              }
              if (slot.occupied) {
                return (
                  <div key={slotIdx} className={`flex flex-col items-center min-w-0 ${isWing ? 'mt-2 sm:mt-3' : ''}`}>
                    <div className="fn-font text-xs sm:text-base font-black uppercase text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.85)] leading-none truncate max-w-full">
                      {slot.displayName}
                    </div>
                    <div className="fn-ui-font text-[9px] sm:text-[10px] font-bold text-[#4ade80] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] mt-0.5 truncate">
                      P{slotIdx + 1}{slot.isHost ? ' · Host' : ' · Ready'}
                    </div>
                  </div>
                );
              }
              // Empty pedestal slot -> allow adding local split-screen P2/P3/P4 on desktop, or invite Friends in party
              if (!partyRoom) {
                if (effectiveMobilePort) {
                  return <div key={slotIdx} className="min-w-0" />;
                }
                const targetCount = (slotIdx + 1) as 2 | 3 | 4;
                return (
                  <div key={slotIdx} className={`flex flex-col items-center gap-1 min-w-0 ${isWing ? 'mt-2 sm:mt-3' : ''}`}>
                    <button
                      type="button"
                      data-testid={`lobby-split-slot-${targetCount}`}
                      onClick={() => setSplitCount(targetCount)}
                      className="px-1.5 sm:px-2 py-0.5 rounded-sm bg-[#071d4e]/85 hover:bg-[#194cb5] text-white border border-white/25 fn-ui-font text-[9px] sm:text-[10px] font-extrabold uppercase cursor-pointer transition-colors truncate max-w-full"
                    >
                      + {targetCount}P
                    </button>
                  </div>
                );
              }
              return (
                <div key={slotIdx} className={`flex flex-col items-center min-w-0 ${isWing ? 'mt-2 sm:mt-3' : ''}`}>
                  <button
                    type="button"
                    data-testid={`lobby-invite-slot-${slotIdx + 1}`}
                    onClick={() => {
                      onMenuClickSound();
                      onOpenFriends();
                    }}
                    className="px-1.5 sm:px-2 py-0.5 rounded-sm bg-[#071d4e]/65 hover:bg-[#194cb5]/85 text-sky-200/85 hover:text-white border border-white/15 fn-ui-font text-[9px] sm:text-[10px] font-extrabold uppercase cursor-pointer transition-colors truncate max-w-full"
                  >
                    + P{slotIdx + 1}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Left Quick Split-Screen (Desktop Only), Controllers & Cross-Play Touchpad Bar */}
          <div className="pointer-events-auto flex flex-col items-start gap-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-1">
              {!partyRoom && !effectiveMobilePort && (
                <div className="flex items-center gap-0.5 sm:gap-1 bg-[#06183d]/85 border border-[#56c3ff]/35 rounded-md p-0.5 sm:p-1 shadow-md">
                  <span className="hidden sm:inline px-1 fn-ui-font text-[9px] font-extrabold uppercase text-sky-200">
                    Split
                  </span>
                  {([1, 2, 3, 4] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      data-testid={`lobby-split-${n}`}
                      onClick={() => setSplitCount(n)}
                      className={`px-1.5 sm:px-2 py-0.5 sm:py-1 rounded fn-ui-font text-[10px] font-black cursor-pointer transition-colors ${
                        splitCount === n
                          ? 'bg-[#ffe824] text-[#0b1936]'
                          : 'bg-white/5 hover:bg-white/15 text-white/85'
                      }`}
                    >
                      {n}P
                    </button>
                  ))}
                  <span
                    data-testid="lobby-controllers-badge"
                    className={`hidden sm:inline-block ml-0.5 px-1.5 py-0.5 rounded fn-ui-font text-[9px] font-black uppercase tabular-nums ${
                      connectedControllers > 0
                        ? 'bg-[#22c55e]/20 text-[#4ade80] border border-[#22c55e]/50'
                        : 'bg-black/30 text-sky-200/75 border border-white/10'
                    }`}
                  >
                    Pads: {connectedControllers}/4
                  </span>
                </div>
              )}

              {!IS_MOBILE_ONLY_BUILD && (
                <button
                  type="button"
                  data-testid="lobby-touch-toggle"
                  onClick={cycleTouchControlsMode}
                  title="Toggle Cross-Play Mobile Touchpad Controls (Auto / On / Off)"
                  className={`px-2 py-1 sm:py-1.5 rounded-md border fn-ui-font text-[9.5px] sm:text-[10px] font-black uppercase tracking-wide cursor-pointer shadow-md transition-colors whitespace-nowrap ${
                    touchControlsActive
                      ? 'bg-[#0ea5e9]/30 border-[#38e4ff] text-[#7cecff]'
                      : 'bg-[#06183d]/85 border-white/20 text-white/75 hover:text-white'
                  }`}
                >
                  Touch: {touchControlsActive ? 'ON' : 'OFF'} ({touchMode === 'auto' ? 'Auto' : touchMode === 'on' ? 'On' : 'Off'})
                </button>
              )}

              {touchControlsActive && onToggleAutoShoot && (
                <button
                  type="button"
                  data-testid="lobby-autoshoot-toggle"
                  onClick={() => {
                    onMenuClickSound();
                    onToggleAutoShoot();
                  }}
                  title="Automatically fire when crosshair locks onto an enemy (Mobile Only)"
                  className={`px-2 py-1 sm:py-1.5 rounded-md border fn-ui-font text-[9.5px] sm:text-[10px] font-black uppercase tracking-wide cursor-pointer shadow-md transition-colors whitespace-nowrap ${
                    autoShootEnabled
                      ? 'bg-[#22c55e]/25 border-[#4ade80] text-[#86efac]'
                      : 'bg-[#06183d]/85 border-white/20 text-white/75 hover:text-white'
                  }`}
                >
                  Auto-Shoot: {autoShootEnabled ? 'ON' : 'OFF'}
                </button>
              )}
            </div>

            <div className="fn-ui-font text-[11px] font-semibold text-white/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] hidden md:flex items-center gap-2">
              <span>{partyRoom?.mode === 'island_duos' ? 'Cross-Play Duos' : squadSizeLabel} ({occupiedCount}/4)</span>
              <span aria-hidden="true">·</span>
              <span>{activeModeMeta.shortName}</span>
              <span aria-hidden="true">·</span>
              <span>Bots: {activeDiffProfile.label}</span>
            </div>
          </div>

          {/* Right Iconic Fortnite Mode Selector + Slanted Yellow PLAY Button */}
          <div className="ml-auto flex flex-col items-stretch gap-1.5 sm:gap-2 w-40 sm:w-56 md:w-60 pointer-events-auto shrink-0">
            <button
              type="button"
              data-testid="mode-picker-btn"
              onClick={() => {
                onMenuClickSound();
                setModePickerOpen(true);
              }}
              className="fn-skew rounded-md p-2 sm:p-2.5 text-left transition-all cursor-pointer bg-gradient-to-r from-[#0e3485]/92 to-[#092259]/92 hover:from-[#1647ad]/95 hover:to-[#0d2d73]/95 border border-[#56c3ff]/45 shadow-lg"
            >
              <div className="fn-unskew flex items-center justify-between gap-1.5">
                <div className="min-w-0">
                  <div className="fn-ui-font text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-widest flex items-center gap-1 truncate" style={{ color: activeModeMeta.accent }}>
                    <span>{activeModeMeta.badge}</span>
                    <span className="text-sky-200/70 hidden sm:inline">· {activeDiffProfile.label}</span>
                  </div>
                  <div className="fn-font text-base sm:text-xl font-black uppercase text-white leading-tight truncate">
                    {activeModeMeta.name}
                  </div>
                  <div className="hidden sm:block fn-ui-font text-[10px] text-sky-100/80 truncate">
                    {activeModeMeta.description}
                  </div>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-white/15 fn-ui-font text-[9px] font-extrabold uppercase text-[#ffe824] whitespace-nowrap shrink-0">
                  Change
                </span>
              </div>
            </button>

            <button
              type="button"
              data-start="true"
              onClick={onPlay}
              disabled={inUnstartedLobby && !amHost}
              className="fn-play-btn fn-skew py-2.5 sm:py-3.5 px-4 sm:px-6 rounded-md cursor-pointer disabled:opacity-75 disabled:cursor-default"
            >
              <span className="fn-unskew fn-font text-2xl sm:text-3xl font-black uppercase tracking-wider block leading-none">
                {inUnstartedLobby
                  ? amHost
                    ? 'Start Squad!'
                    : 'Waiting...'
                  : 'Play!'}
              </span>
            </button>
            {inUnstartedLobby && onLeaveParty && (
              <button
                type="button"
                onClick={onLeaveParty}
                className="text-center fn-ui-font text-[11px] font-bold text-rose-300 hover:text-white cursor-pointer"
              >
                Leave Party ({partyRoom?.id})
              </button>
            )}
          </div>
        </div>
        );
      })()}

      {/* 6-Mode Picker + Bot Difficulty Modal */}
      {modePickerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 flex items-center justify-center p-2.5 sm:p-4 pointer-events-auto"
          onClick={() => setModePickerOpen(false)}
        >
          <div
            data-testid="mode-picker-modal"
            className="w-full max-w-xl fn-panel rounded-xl p-3.5 sm:p-4 text-white border border-[#56c3ff]/40 shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-2.5 mb-3">
              <div>
                <h2 className="fn-font text-2xl font-black uppercase leading-none">Select Game Mode</h2>
                <div className="fn-ui-font text-[11px] text-sky-200 mt-0.5">Choose a mode, island, and bot difficulty</div>
              </div>
              <button
                type="button"
                onClick={() => setModePickerOpen(false)}
                className="px-3 py-1 rounded-md bg-white/10 hover:bg-white/20 text-xs font-extrabold fn-ui-font cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 mb-3">
              {GAME_MODE_LIST.map((m) => {
                const selected = (settings.gameMode ?? 'island') === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`mode-card-${m.id}`}
                    onClick={() => setGameMode(m.id)}
                    className={`p-2.5 rounded-lg text-left transition-all cursor-pointer border ${
                      selected
                        ? 'bg-[#1a52c4] border-[#ffe824] shadow-[0_0_14px_rgba(255,232,36,0.22)]'
                        : 'bg-[#071a45]/85 border-white/15 hover:bg-[#103075]'
                    }`}
                  >
                    <div
                      className="fn-ui-font text-[9px] font-black uppercase tracking-widest mb-0.5"
                      style={{ color: m.accent }}
                    >
                      {m.badge}
                    </div>
                    <div className="fn-font text-base sm:text-lg font-black uppercase leading-tight text-white">
                      {m.name}
                    </div>
                    <div className="fn-ui-font text-[10px] text-sky-100/80 mt-0.5 leading-snug">
                      {m.description}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-white/15">
              <div className="fn-ui-font text-xs font-extrabold uppercase tracking-wider text-sky-200 mb-2">
                Island Map
              </div>
              <div className="grid grid-cols-3 gap-2 mb-3">
                {ISLAND_MAPS.map((m) => {
                  const active = (settings.selectedMap ?? 'classic') === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`map-${m.id}`}
                      onClick={() => setSelectedMap(m.id)}
                      className={`py-2 px-3 rounded-md text-left cursor-pointer border transition-colors ${
                        active
                          ? 'bg-[#38e4ff] text-[#0b1936] border-[#38e4ff]'
                          : 'bg-[#071a45]/85 text-white border-white/15 hover:bg-[#103075]'
                      }`}
                    >
                      <div className="fn-ui-font text-xs font-black uppercase">{m.shortName}</div>
                      <div className={`fn-ui-font text-[10px] leading-tight mt-0.5 ${active ? 'text-[#0b1936]/80' : 'text-sky-200/75'}`}>
                        {m.description.split(' · ')[0]}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="fn-ui-font text-xs font-extrabold uppercase tracking-wider text-sky-200 mb-2">
                Bot Difficulty
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['casual', 'sweat', 'pro'] as BotDifficulty[]).map((diff) => {
                  const prof = BOT_DIFFICULTY_PROFILES[diff];
                  const active = activeDifficulty === diff;
                  return (
                    <button
                      key={diff}
                      type="button"
                      data-testid={`diff-${diff}`}
                      onClick={() => setBotDifficulty(diff)}
                      className={`py-2 px-3 rounded-md text-left cursor-pointer border transition-colors ${
                        active
                          ? 'bg-[#ffe824] text-[#0b1936] border-[#ffe824]'
                          : 'bg-[#071a45]/85 text-white border-white/15 hover:bg-[#103075]'
                      }`}
                    >
                      <div className="fn-ui-font text-xs font-black uppercase">{prof.label}</div>
                      <div className={`fn-ui-font text-[10px] leading-tight mt-0.5 ${active ? 'text-[#0b1936]/80' : 'text-sky-200/75'}`}>
                        {prof.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Battle Pass & Daily Quests Panel */}
      {panel === 'pass' && (
        <div
          data-testid="pass-panel"
          className="pointer-events-auto self-center mx-auto my-auto w-[95vw] max-w-3xl fn-panel rounded-xl p-3.5 sm:p-4 text-white max-h-[82dvh] overflow-y-auto"
        >
          <div className="flex items-center justify-between border-b border-white/15 pb-2.5 mb-3">
            <div>
              <div className="fn-ui-font text-[9.5px] font-black uppercase tracking-widest text-[#ffe824]">
                Season 1 · PlayStation 1 Classic
              </div>
              <h2 className="fn-font text-xl sm:text-2xl font-black uppercase text-white leading-none">
                Battle Pass &amp; Daily Quests
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openPanel('lobby')}
              className="px-3.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-xs font-extrabold fn-ui-font cursor-pointer"
            >
              Back
            </button>
          </div>

          {/* Tier & XP Progress Bar */}
          <div className="bg-[#071a45]/85 border border-[#ffe824]/45 rounded-lg p-3.5 mb-4">
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <div className="flex items-baseline gap-2.5">
                <span className="fn-font text-3xl font-black text-[#ffe824] leading-none">
                  TIER {passStatus.tier}
                </span>
                <span className="fn-ui-font text-xs font-bold text-sky-200">
                  / {passStatus.maxTier} · {passStatus.nextReward.title} ({passStatus.nextReward.rewardLabel})
                </span>
              </div>
              <span className="fn-ui-font text-xs font-black text-white tabular-nums">
                {passStatus.xpIntoTier} / {passStatus.xpNeeded} XP
              </span>
            </div>
            <div className="w-full h-3 bg-[#040d21] rounded-sm overflow-hidden border border-white/15">
              <div
                className="h-full bg-gradient-to-r from-[#38bdf8] via-[#ffe824] to-[#facc15] transition-all duration-300"
                style={{ width: `${passStatus.progressPct}%` }}
              />
            </div>
          </div>

          {/* Daily Quests */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="fn-font text-xl font-black uppercase text-white">Daily Quests</h3>
              <span className="fn-ui-font text-[10px] font-bold text-sky-200/80 uppercase">
                Resets Daily · {progression.dateKey}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {progression.quests.map((q) => {
                const done = q.progress >= q.goal;
                const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.goal)) * 100));
                return (
                  <div
                    key={q.id}
                    className={`rounded-lg p-3 border flex flex-col justify-between gap-2 ${
                      q.claimed
                        ? 'bg-[#05122e]/60 border-white/10 opacity-70'
                        : done
                          ? 'bg-[#123d7a]/90 border-[#ffe824]'
                          : 'bg-[#071a45]/80 border-white/15'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="fn-ui-font text-xs font-extrabold text-white leading-snug">
                          {q.label}
                        </div>
                        <span className="fn-ui-font text-[10px] font-black text-[#ffe824] whitespace-nowrap shrink-0">
                          +{q.xpReward} XP
                        </span>
                      </div>
                      <div className="mt-2 w-full h-2 bg-[#040d21] rounded-sm overflow-hidden">
                        <div
                          className={`h-full ${done ? 'bg-[#4ade80]' : 'bg-[#38bdf8]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-1 flex justify-between fn-ui-font text-[10px] font-bold text-sky-200/80 tabular-nums">
                        <span>{q.progress} / {q.goal}</span>
                        <span>{pct}%</span>
                      </div>
                    </div>
                    {q.claimed ? (
                      <div className="py-1.5 text-center rounded bg-white/10 text-[10px] fn-ui-font font-black uppercase text-[#4ade80]">
                        Claimed
                      </div>
                    ) : done ? (
                      <button
                        type="button"
                        data-testid={`claim-quest-${q.id}`}
                        onClick={() => handleClaimQuest(q.id)}
                        className="py-1.5 rounded bg-[#ffe824] hover:bg-[#fff066] text-[#0b1936] text-[10px] fn-ui-font font-black uppercase cursor-pointer"
                      >
                        Claim Reward
                      </button>
                    ) : (
                      <div className="py-1.5 text-center rounded bg-[#05122e]/60 text-[10px] fn-ui-font font-bold uppercase text-sky-200/65">
                        In Progress
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 15-Tier Scrollable Reward Track */}
          <div className="mb-4">
            <h3 className="fn-font text-xl font-black uppercase text-white mb-2">Reward Track (15 Tiers)</h3>
            <div className="flex gap-2 overflow-x-auto pb-2">
              {BATTLE_PASS_TIERS.map((t) => {
                const unlocked = passStatus.tier >= t.tier;
                const current = passStatus.tier === t.tier;
                return (
                  <div
                    key={t.tier}
                    className={`min-w-[116px] shrink-0 rounded-lg p-2.5 border text-left ${
                      current
                        ? 'bg-[#1a52c4] border-[#ffe824]'
                        : unlocked
                          ? 'bg-[#0e3275]/85 border-[#4ade80]/60'
                          : 'bg-[#05122e]/80 border-white/10 opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] fn-ui-font font-black mb-1">
                      <span style={{ color: t.accent }}>T{t.tier}</span>
                      <span className={unlocked ? 'text-[#4ade80]' : 'text-slate-400'}>
                        {unlocked ? '✓' : 'LOCK'}
                      </span>
                    </div>
                    <div className="fn-font text-sm font-black uppercase leading-tight text-white">
                      {t.title}
                    </div>
                    <div className="fn-ui-font text-[10px] text-sky-200/80 mt-0.5 truncate">
                      {t.rewardLabel}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Career Totals */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 tabular-nums">
            {[
              { label: 'Matches', value: progression.totalMatches },
              { label: 'Wins', value: progression.totalWins },
              { label: 'Elims', value: progression.totalElims },
              { label: 'Damage', value: progression.totalDamage },
              { label: 'Builds', value: progression.totalBuilds },
              { label: 'Reboots', value: progression.totalReboots },
            ].map((s) => (
              <div key={s.label} className="bg-[#071a45]/75 border border-white/10 rounded-md px-2.5 py-2 text-center">
                <div className="fn-ui-font text-[9px] font-bold uppercase text-sky-200/75">{s.label}</div>
                <div className="fn-font text-xl font-black text-white leading-tight">{s.value}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Locker Panel */}
      {panel === 'locker' && (
        <div className="pointer-events-auto self-start mx-auto md:mx-0 md:ml-4 my-auto w-[94vw] max-w-[360px] fn-panel rounded-xl p-3.5 text-white max-h-[82dvh] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-white/15 pb-2.5 mb-2.5">
            <div>
              <h2 className="fn-font text-2xl font-black uppercase text-white leading-none">Locker</h2>
              <div className="text-[11px] fn-ui-font text-sky-200 mt-0.5">
                {lockerTab === 'skin'
                  ? `${SKINS.length} outfits · Drag preview to rotate`
                  : lockerTab === 'pickaxe'
                    ? `${PICKAXE_STYLES.length} tools · Drag preview to rotate`
                    : lockerTab === 'glider'
                      ? `${GLIDER_STYLES.length} gliders · Drag preview to rotate`
                      : `${LOBBY_POSES.length} lobby poses · Live preview`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => openPanel('lobby')}
              className="px-3 py-1 rounded-md bg-white/10 hover:bg-white/20 text-xs font-extrabold fn-ui-font cursor-pointer"
            >
              Back
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#05122e]/75 border border-white/10 mb-3">
            {(
              [
                { id: 'skin', label: 'OUTFITS' },
                { id: 'pickaxe', label: 'PICKAXES' },
                { id: 'glider', label: 'GLIDERS' },
                { id: 'pose', label: 'POSES' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`locker-tab-${t.id}`}
                onClick={() => switchLockerTab(t.id)}
                className={`py-2 px-1.5 rounded-md fn-ui-font text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  lockerTab === t.id
                    ? 'bg-[#ffe824] text-[#0b1936]'
                    : 'text-sky-100/80 hover:text-white hover:bg-white/10'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {lockerTab === 'skin' && (
            <div className="grid grid-cols-2 gap-2.5 max-h-[52vh] overflow-y-auto pr-1">
              {SKINS.map((skin) => {
                const active = settings.selectedSkin === skin.id;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => setSkin(skin.id)}
                    className={`p-3 rounded-lg text-left transition-all cursor-pointer border ${
                      active
                        ? 'bg-[#1a52c4] border-[#ffe824] shadow-[0_0_16px_rgba(255,232,36,0.22)]'
                        : 'bg-[#071a45]/75 border-white/10 hover:bg-[#103075]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 mb-1">
                      <span
                        className="inline-flex w-7 h-7 rounded border border-white/30 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${skin.torsoColor} 0%, ${skin.accentColor} 100%)`,
                        }}
                      />
                      <span className="fn-ui-font text-xs font-extrabold leading-tight truncate">{skin.name}</span>
                    </div>
                    <div className="text-[11px] text-sky-200/75 fn-ui-font truncate">{skin.role}</div>
                  </button>
                );
              })}
            </div>
          )}

          {lockerTab === 'pickaxe' && (
            <div className="grid grid-cols-2 gap-2.5 max-h-[52vh] overflow-y-auto pr-1">
              {PICKAXE_STYLES.map((style) => {
                const active = (settings.selectedPickaxe ?? 'default') === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setPickaxe(style.id)}
                    className={`p-3 rounded-lg text-left transition-all cursor-pointer border ${
                      active
                        ? 'bg-[#1a52c4] border-[#ffe824] shadow-[0_0_16px_rgba(255,232,36,0.22)]'
                        : 'bg-[#071a45]/75 border-white/10 hover:bg-[#103075]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 mb-1">
                      <span
                        className="inline-flex w-7 h-7 rounded border border-white/30 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${style.headColor} 0%, ${style.accentColor} 60%, ${style.shaftColor} 100%)`,
                        }}
                      />
                      <span className="fn-ui-font text-xs font-extrabold leading-tight truncate">{style.name}</span>
                    </div>
                    <div
                      className="text-[10px] font-bold uppercase fn-ui-font tracking-wider"
                      style={{ color: RARITY_COLORS[style.rarity] }}
                    >
                      {style.rarity}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {lockerTab === 'glider' && (
            <div className="grid grid-cols-2 gap-2.5 max-h-[52vh] overflow-y-auto pr-1">
              {GLIDER_STYLES.map((style) => {
                const active = (settings.selectedGlider ?? 'default') === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setGlider(style.id)}
                    className={`p-3 rounded-lg text-left transition-all cursor-pointer border ${
                      active
                        ? 'bg-[#1a52c4] border-[#ffe824] shadow-[0_0_16px_rgba(255,232,36,0.22)]'
                        : 'bg-[#071a45]/75 border-white/10 hover:bg-[#103075]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 mb-1">
                      <span
                        className="inline-flex w-7 h-7 rounded border border-white/30 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${style.wingColor} 0%, ${style.trimColor} 65%, ${style.frameColor} 100%)`,
                        }}
                      />
                      <span className="fn-ui-font text-xs font-extrabold leading-tight truncate">{style.name}</span>
                    </div>
                    <div
                      className="text-[10px] font-bold uppercase fn-ui-font tracking-wider"
                      style={{ color: RARITY_COLORS[style.rarity] }}
                    >
                      {style.subtitle
                        ? `${style.rarity} · ${style.subtitle}`
                        : style.isUmbrella
                          ? `${style.rarity} · Umbrella`
                          : style.rarity}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
          {lockerTab === 'pose' && (
            <div className="grid grid-cols-2 gap-2.5 max-h-[52vh] overflow-y-auto pr-1">
              {LOBBY_POSES.map((pose) => {
                const active = (settings.selectedLobbyPose ?? 'heroic') === pose.id;
                return (
                  <button
                    key={pose.id}
                    type="button"
                    data-testid={`pose-card-${pose.id}`}
                    onClick={() => setLobbyPose(pose.id)}
                    className={`p-3 rounded-lg text-left transition-all cursor-pointer border ${
                      active
                        ? 'bg-[#1a52c4] border-[#ffe824] shadow-[0_0_16px_rgba(255,232,36,0.22)]'
                        : 'bg-[#071a45]/75 border-white/10 hover:bg-[#103075]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 mb-1">
                      <span
                        className="inline-flex w-7 h-7 rounded border border-white/30 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${pose.accentColor} 0%, #0b1f44 100%)`,
                        }}
                      />
                      <span className="fn-ui-font text-xs font-extrabold leading-tight truncate">{pose.name}</span>
                    </div>
                    <div className="text-[11px] text-sky-200/75 fn-ui-font truncate">{pose.subtitle}</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Settings Panel */}
      {panel === 'settings' && (
        <div className="pointer-events-auto self-start mx-auto md:mx-0 md:ml-6 my-auto w-[94vw] max-w-md fn-panel rounded-xl p-3.5 text-white max-h-[82dvh] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-white/15 pb-2 mb-3">
            <h2 className="fn-font text-2xl font-black uppercase text-white leading-none">Settings</h2>
            <button
              type="button"
              onClick={() => openPanel('lobby')}
              className="px-3 py-1 rounded-md bg-white/10 hover:bg-white/20 text-xs font-extrabold fn-ui-font cursor-pointer"
            >
              Back
            </button>
          </div>

          <div className="space-y-2.5 text-xs fn-ui-font">
            {/* Mobile Controls & Auto-Shoot */}
            <div className="bg-[#071a45]/75 border border-[#38e4ff]/35 rounded-lg p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-[#7cecff] uppercase tracking-wider">
                  {IS_MOBILE_ONLY_BUILD ? 'Mobile Controls' : 'Touchpad & Mobile Cross-Play'}
                </span>
                <span className="text-[10px] font-black text-white/80">
                  {IS_MOBILE_ONLY_BUILD ? 'Mobile Edition' : touchControlsActive ? 'Active in Match' : 'Inactive'}
                </span>
              </div>
              {!IS_MOBILE_ONLY_BUILD && (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'on', label: 'Always On' },
                        { id: 'off', label: 'Off' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`touch-mode-${opt.id}`}
                        onClick={() => setTouchControlsMode(opt.id)}
                        className={`py-1.5 px-2 rounded-md font-extrabold text-[11px] cursor-pointer transition-colors ${
                          touchMode === opt.id
                            ? 'bg-[#38e4ff] text-[#05233a]'
                            : 'bg-[#041232] text-white border border-white/15 hover:bg-[#103075]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-sky-200/75 mt-1.5 leading-snug">
                    Auto turns on the floating thumbstick, smoothed aim pad, and build/fire buttons on phones &amp; tablets. Choose Always On to use Touchpad on any device.
                  </p>
                </>
              )}
              {touchControlsActive && onToggleAutoShoot && (
                <label className={`${IS_MOBILE_ONLY_BUILD ? '' : 'mt-2 '}flex items-center justify-between gap-2 bg-[#041232] border border-[#4ade80]/35 rounded-md px-2.5 py-2 cursor-pointer`}>
                  <div>
                    <div className="font-bold text-[#86efac]">Mobile Auto-Shoot</div>
                    <div className="text-[10px] text-sky-200/75">
                      Automatically fires when your crosshair aligns with an enemy in line-of-sight
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    data-testid="settings-autoshoot-toggle"
                    checked={Boolean(autoShootEnabled)}
                    onChange={() => {
                      onMenuClickSound();
                      onToggleAutoShoot();
                    }}
                  />
                </label>
              )}
            </div>
            <div>
              <div className="font-bold text-sky-200 mb-2">Internal resolution</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'low', label: 'Low 320×240' },
                    { id: 'medium', label: 'Med 480×360' },
                    { id: 'high', label: 'High 640×480' },
                  ] as const
                ).map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setQuality(q.id)}
                    className={`py-2.5 px-2 rounded-md font-extrabold cursor-pointer transition-colors ${
                      settings.quality === q.id
                        ? 'bg-[#ffe824] text-[#0b1936]'
                        : 'bg-[#071a45] text-white border border-white/15 hover:bg-[#103075]'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="flex items-center justify-between bg-[#071a45]/75 p-2.5 rounded-md border border-white/10 cursor-pointer">
                <span className="font-semibold">PS1 jitter</span>
                <input
                  type="checkbox"
                  checked={settings.ps1Jitter}
                  onChange={(e) => onUpdateSettings({ ...settings, ps1Jitter: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between bg-[#071a45]/75 p-2.5 rounded-md border border-white/10 cursor-pointer">
                <span className="font-semibold">CRT scanlines</span>
                <input
                  type="checkbox"
                  checked={settings.scanlines}
                  onChange={(e) => onUpdateSettings({ ...settings, scanlines: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between bg-[#071a45]/75 p-2.5 rounded-md border border-white/10 cursor-pointer">
                <span className="font-semibold">Aim assist</span>
                <input
                  type="checkbox"
                  checked={settings.aimAssist ?? true}
                  onChange={(e) => onUpdateSettings({ ...settings, aimAssist: e.target.checked })}
                />
              </label>
            </div>

            <div className="space-y-3 pt-1">
              <label className="block">
                <div className="flex justify-between mb-1">
                  <span className="font-semibold">
                    {IS_MOBILE_ONLY_BUILD ? 'Touch look sensitivity' : 'Mouse sensitivity'}
                  </span>
                  <span className="tabular-nums text-sky-200">{settings.sensitivity.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={2.5}
                  step={0.05}
                  value={settings.sensitivity}
                  onChange={(e) => onUpdateSettings({ ...settings, sensitivity: Number(e.target.value) })}
                  className="w-full accent-[#ffe824]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between mb-1">
                  <span className="font-semibold">Master volume</span>
                  <span className="tabular-nums text-sky-200">{Math.round(settings.masterVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) => onUpdateSettings({ ...settings, masterVolume: Number(e.target.value) })}
                  className="w-full accent-[#ffe824]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between mb-1">
                  <span className="font-semibold">Music volume</span>
                  <span className="tabular-nums text-sky-200">{Math.round(settings.musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.musicVolume}
                  onChange={(e) => onUpdateSettings({ ...settings, musicVolume: Number(e.target.value) })}
                  className="w-full accent-[#ffe824]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between mb-1">
                  <span className="font-semibold">Effects volume</span>
                  <span className="tabular-nums text-sky-200">{Math.round(settings.sfxVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })}
                  className="w-full accent-[#ffe824]"
                />
              </label>
            </div>

            {/* Split-Screen & Controller Setup (Desktop Only — Disabled on Mobile Port) */}
            {!IS_MOBILE_ONLY_BUILD && !effectiveMobilePort && (
              <div className="pt-3 border-t border-white/15 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sky-200 uppercase tracking-wider">Split-Screen &amp; Controllers</span>
                  <span className="px-2 py-0.5 rounded bg-[#071a45] border border-white/15 text-[10px] font-extrabold text-[#4ade80] tabular-nums">
                    {connectedControllers}/4 Controllers Detected
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {([1, 2, 3, 4] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      data-testid={`split-count-${n}`}
                      onClick={() => setSplitCount(n)}
                      className={`py-2 rounded-md font-extrabold cursor-pointer transition-colors ${
                        splitCount === n
                          ? 'bg-[#ffe824] text-[#0b1936]'
                          : 'bg-[#071a45] text-white border border-white/15 hover:bg-[#103075]'
                      }`}
                    >
                      {n === 1 ? '1P Solo' : `${n}P Split`}
                    </button>
                  ))}
                </div>
                <label className="flex items-center justify-between bg-[#071a45]/75 p-2.5 rounded-md border border-white/10 cursor-pointer">
                  <div>
                    <div className="font-semibold text-white">Player 1 Uses Controller #1</div>
                    <div className="text-[10px] text-sky-200/75">
                      When off in 2P/3P, Pad 1 controls P2 automatically (with 4 pads, everyone gets a pad)
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    data-testid="p1-controller-toggle"
                    checked={Boolean(settings.p1Controller)}
                    onChange={(e) => {
                      onMenuClickSound();
                      onUpdateSettings({ ...settings, p1Controller: e.target.checked });
                    }}
                  />
                </label>
                {splitCount > 1 && (
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                    {([1, 2, 3, 4] as const)
                      .slice(0, splitCount)
                      .map((slotNum) => {
                        const pad = controllerAssignments[slotNum];
                        return (
                          <div
                            key={slotNum}
                            className="bg-[#071a45]/70 border border-white/10 rounded py-1 px-1.5"
                          >
                            <div className="font-black text-white">P{slotNum}</div>
                            <div className={pad !== null ? 'text-[#4ade80] font-bold' : 'text-sky-200/75'}>
                              {pad !== null
                                ? `PAD #${pad + 1}`
                                : slotNum === 1
                                  ? 'KB + Mouse'
                                  : slotNum === 2
                                    ? 'Arrows/IJKL'
                                    : 'Needs Pad'}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}

            {/* Custom Player 1 Keybinds (Desktop Only) */}
            {!IS_MOBILE_ONLY_BUILD && (
              <div className="pt-3 border-t border-white/15">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-sky-200 uppercase tracking-wider">Player 1 Keybinds (Fortnite)</span>
                  <button
                    type="button"
                    data-testid="reset-keybinds-btn"
                    onClick={() => {
                      onMenuClickSound();
                      setRebindingAction(null);
                      onUpdateSettings({ ...settings, keybinds: { ...DEFAULT_KEYBINDS } });
                    }}
                    className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-extrabold uppercase text-sky-100 cursor-pointer"
                  >
                    Reset Defaults
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {KEYBIND_LABELS.map(({ action, label }) => {
                    const waiting = rebindingAction === action;
                    return (
                      <button
                        key={action}
                        type="button"
                        data-testid={`keybind-${action}`}
                        onClick={() => {
                          onMenuClickSound();
                          setRebindingAction(waiting ? null : action);
                        }}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded border text-[11px] cursor-pointer transition-colors ${
                          waiting
                            ? 'bg-[#ffe824] text-[#0b1936] border-[#ffe824] font-black'
                            : 'bg-[#071a45]/80 text-white border-white/15 hover:bg-[#103075]'
                        }`}
                      >
                        <span className="truncate pr-1.5">{label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-black tabular-nums ${
                            waiting ? 'bg-[#0b1936] text-[#ffe824]' : 'bg-black/40 text-[#ffe824]'
                          }`}
                        >
                          {waiting ? 'Press key...' : formatKeyCodeLabel(activeKeybinds[action])}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Download Compressed 1-File Game Section (Web Only) */}
            {!IS_MOBILE_ONLY_BUILD && (
              <div className="pt-3 border-t border-white/15">
                <div className="font-bold text-[#ffe824] mb-1.5 flex items-center justify-between">
                  <span>DOWNLOAD ALL GAME FILES</span>
                  <span className="text-[10px] text-sky-200 uppercase bg-[#071a45] px-2 py-0.5 rounded border border-white/10 font-bold">
                    Compressed · 1 File
                  </span>
                </div>
                <p className="text-[11px] text-sky-100/80 mb-2.5 leading-normal">
                  All game files, 3D models, textures, audio synthesizer, server, and source code compressed into 1 single archive file.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    data-testid="settings-download-zip-btn"
                    disabled={zipDownloading}
                    onClick={handleDownloadZip}
                    className="flex-1 py-2.5 px-3 rounded-md bg-[#ffe824] hover:bg-[#ffef5c] disabled:opacity-60 text-[#0b1936] font-black fn-font text-sm uppercase tracking-wider text-center flex items-center justify-center gap-2 transition-transform hover:scale-[1.02] shadow-[0_2px_8px_rgba(255,232,36,0.35)] cursor-pointer"
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
                      <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" />
                    </svg>
                    <span>{zipDownloading ? 'Preparing ZIP...' : `Download .ZIP (${zipSizeLabel})`}</span>
                  </button>
                  <a
                    href="/standalone-game.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-md bg-[#071a45] hover:bg-[#123680] text-sky-200 hover:text-white font-extrabold text-xs uppercase tracking-wider text-center border border-sky-400/30 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>Open Standalone HTML</span>
                  </a>
                </div>
                {zipError && (
                  <p className="text-[11px] text-red-300 font-semibold mt-2">{zipError}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Credits Panel */}
      {panel === 'credits' && (
        <div className="pointer-events-auto self-start mx-auto md:mx-0 md:ml-6 my-auto w-[94vw] max-w-md fn-panel rounded-xl p-4 text-white max-h-[82dvh] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-white/15 pb-2.5 mb-3">
            <h2 className="fn-font text-2xl font-black uppercase text-white leading-none">Controls &amp; Credits</h2>
            <button
              type="button"
              onClick={() => openPanel('lobby')}
              className="px-3 py-1 rounded-md bg-white/10 hover:bg-white/20 text-xs font-extrabold fn-ui-font cursor-pointer"
            >
              Back
            </button>
          </div>
          <div className="space-y-2.5 text-[11px] fn-ui-font leading-relaxed text-sky-100/90">
            <p className="text-[#ffe824] font-extrabold">FORTNITE: PlayStation 1 Edition</p>
            {!IS_MOBILE_ONLY_BUILD && (
              <p>
                <strong className="text-white">Player 1 (Fortnite PC):</strong> WASD Move · Shift Sprint · Ctrl Crouch ·
                Space Jump · F Pickaxe · 1–5 Weapons · Q Build · Z/X/C/V Wall/Floor/Stair/Roof · G Edit · E Interact/Loot ·
                R Reload · B Emote · H Drop
              </p>
            )}
            <p>
              <strong className="text-[#38e4ff]">Touchpad &amp; Mobile Cross-Play:</strong> Floating Left Thumbstick + Auto-Sprint ·
              Smoothed Right Aim Pad · Optional Mobile Auto-Shoot on target lock · Fire/Build, Aim Toggle, Slide, Jump/Glide, Interact Hold, Reload, and Emotes.
            </p>
            {!IS_MOBILE_ONLY_BUILD && !effectiveMobilePort && (
              <>
                <p>
                  <strong className="text-[#4ade80]">Controllers (1P–4P Builder Pro):</strong> L-Stick Move/Steer ·
                  R-Stick Aim · RT Fire/Place/Gas · LT ADS/Brake · A Jump/Glider · B Build · X Interact/Reload · Y Pickaxe ·
                  LB/RB Slot · L3 Sprint/Boost · R3 Crouch · D-Pad Piece/Mat/Edit/Emote · Start Pause
                </p>
                <p>
                  <strong className="text-[#ffe824]">Player 2 Keyboard Fallback:</strong> Arrows Move/Turn · IJKL Look · [ ]
                  Slot · Enter Fire · RShift Jump · . Loot/Vehicle · &apos; Build
                </p>
                <p className="text-sky-200/75">
                  Connect up to 4 USB or Bluetooth controllers for full 4-Player local split-screen or play cross-platform online with Friends.
                </p>
              </>
            )}
            {!IS_MOBILE_ONLY_BUILD && (
              <>
                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                  <span className="text-white font-bold">Single-File Archive:</span>
                  <button
                    type="button"
                    data-testid="credits-download-zip-btn"
                    disabled={zipDownloading}
                    onClick={handleDownloadZip}
                    className="text-[#ffe824] hover:text-[#fff176] disabled:opacity-60 font-bold underline cursor-pointer bg-transparent border-0 p-0"
                  >
                    {zipDownloading ? 'Preparing ZIP...' : `Download .ZIP (${zipSizeLabel})`}
                  </button>
                </div>
                {zipError && (
                  <p className="text-[11px] text-red-300 font-semibold">{zipError}</p>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Quiet bottom spacing when in sub-panels */}
      {panel !== 'lobby' && <div className="h-4" />}
    </div>
  );
}
