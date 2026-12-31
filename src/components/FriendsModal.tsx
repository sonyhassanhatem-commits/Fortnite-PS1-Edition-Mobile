import { useEffect, useRef, useState } from 'react';
import { netClient, NetSnapshot, RoomMode } from '../game/netClient';
import { IS_MOBILE_ONLY_BUILD } from '../game/platform';
import { SKINS } from '../game/types';

interface FriendsModalProps {
  snap: NetSnapshot;
  onClose: () => void;
  onJoinRoomAndPlay: (roomId: string, mode: RoomMode) => void;
  onHostRoomAndPlay: (mode: RoomMode) => void;
  onHostLobby?: (mode: RoomMode) => void;
  onQuickJoin: (mode: RoomMode) => void;
}

type Tab = 'players' | 'squad';

function statusDotLabel(status: string): string {
  if (status === 'in_1v1') return '1v1 Arena';
  if (status === 'in_duos') return 'Duos';
  if (status === 'in_island') return 'In Match';
  if (status === 'lobby') return 'Lobby';
  return 'Offline';
}

function PlatformTag({ platform }: { platform?: string }) {
  const isMob = platform === 'mobile';
  return (
    <span
      className={`inline-block px-1 py-px rounded text-[8px] font-black uppercase leading-none shrink-0 ${
        isMob
          ? 'bg-[#0ea5e9]/30 text-[#7cecff] border border-[#38e4ff]/50'
          : 'bg-white/15 text-slate-200 border border-white/25'
      }`}
    >
      {isMob ? 'MOB' : 'PC'}
    </span>
  );
}

function SkinAvatar({ skinId, online = true }: { skinId: string; online?: boolean }) {
  const skin = SKINS.find((s) => s.id === skinId) ?? SKINS[0];
  return (
    <div
      className="relative w-9 h-9 shrink-0 rounded-md overflow-hidden border border-white/25 flex items-center justify-center fn-font text-sm font-black text-white"
      style={{
        background: `linear-gradient(135deg, ${skin.torsoColor} 0%, ${skin.accentColor} 100%)`,
      }}
    >
      <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
        {skin.name.slice(0, 1).toUpperCase()}
      </span>
      <span
        className={`absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full border border-[#07183c] ${
          online ? 'bg-[#4ade80]' : 'bg-slate-400'
        }`}
        aria-label={online ? 'Online' : 'Offline'}
      />
    </div>
  );
}

export function FriendsModal({
  snap,
  onClose,
  onJoinRoomAndPlay,
  onHostRoomAndPlay,
  onHostLobby,
  onQuickJoin,
}: FriendsModalProps) {
  const [tab, setTab] = useState<Tab>('players');
  const [nameInput, setNameInput] = useState(snap.profile?.displayName ?? snap.localIdentity.displayName);
  const [editingName, setEditingName] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [serverInput, setServerInput] = useState(snap.serverUrl);
  const [showServerPanel, setShowServerPanel] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const myId = snap.profile?.playerId ?? snap.localIdentity.playerId;
  const shownName = snap.profile?.displayName ?? snap.localIdentity.displayName;
  const shownCode = snap.profile?.friendCode ?? snap.localIdentity.friendCode;
  const isOnline = snap.connectionState === 'connected';
  const isConnecting = snap.connectionState === 'connecting';
  const friendIds = new Set(snap.friends.map((f) => f.playerId));
  const outgoingIds = new Set(snap.outgoingRequests.map((f) => f.playerId));
  const incomingIds = new Set(snap.incomingRequests.map((f) => f.playerId));

  // Keep local name input synced
  useEffect(() => {
    if (!editingName) {
      setNameInput(snap.profile?.displayName ?? snap.localIdentity.displayName);
    }
  }, [snap.profile?.displayName, snap.localIdentity.displayName, editingName]);

  useEffect(() => {
    setServerInput(snap.serverUrl);
  }, [snap.serverUrl]);

  // Live debounced search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    const timer = window.setTimeout(() => {
      netClient.searchPlayers(trimmed);
    }, trimmed ? 120 : 0);
    return () => window.clearTimeout(timer);
  }, [searchQuery, snap.connected]);

  // Escape closes drawer (blurring inputs cleanly)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [snap.chat.length]);

  const handleSaveName = () => {
    const clean = nameInput.trim();
    if (!clean) return;
    netClient.updateProfile({ displayName: clean });
    setEditingName(false);
  };

  const handleCopyCode = async () => {
    const code = shownCode;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSaveServerUrl = () => {
    netClient.setServerUrl(serverInput);
    setShowServerPanel(false);
  };

  const handleJoinRoom = () => {
    const id = roomCodeInput.trim().toUpperCase();
    if (!id) return;
    const found = snap.rooms.find((r) => r.id === id);
    onJoinRoomAndPlay(id, found?.mode ?? 'island');
    setRoomCodeInput('');
  };

  const handleSendChat = () => {
    if (!chatInput.trim()) return;
    netClient.sendChat(chatInput.trim());
    setChatInput('');
  };

  // Deduplicated unified player list: online players first, then offline friends
  const trimmedQuery = searchQuery.trim();
  const unifiedPlayers: {
    playerId: string;
    displayName: string;
    friendCode: string;
    skinId: string;
    platform?: string;
    online: boolean;
    status: string;
    roomId: string | null;
    relation: 'friend' | 'incoming' | 'outgoing' | 'none';
  }[] = trimmedQuery
    ? snap.searchResults
    : (() => {
        const seen = new Set<string>();
        const list: {
          playerId: string;
          displayName: string;
          friendCode: string;
          skinId: string;
          platform?: string;
          online: boolean;
          status: string;
          roomId: string | null;
          relation: 'friend' | 'incoming' | 'outgoing' | 'none';
        }[] = [];

        for (const f of snap.friends) {
          seen.add(f.playerId);
          const onlineEntry = snap.onlinePlayers.find((op) => op.playerId === f.playerId);
          list.push({ ...f, platform: onlineEntry?.platform, relation: 'friend' });
        }
        for (const p of snap.onlinePlayers) {
          if (p.playerId === myId || seen.has(p.playerId)) continue;
          seen.add(p.playerId);
          list.push({
            ...p,
            online: true,
            relation: friendIds.has(p.playerId)
              ? 'friend'
              : incomingIds.has(p.playerId)
                ? 'incoming'
                : outgoingIds.has(p.playerId)
                  ? 'outgoing'
                  : 'none',
          });
        }
        list.sort((a, b) => Number(b.online) - Number(a.online));
        return list;
      })();

  const otherOnlineCount = snap.onlinePlayers.filter((p) => p.playerId !== myId).length;
  const squadMembers = snap.currentRoom?.members ?? [];

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end pointer-events-auto fn-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{ backgroundColor: 'rgba(3, 10, 28, 0.45)' }}
    >
      <aside className="fn-panel fn-drawer-in w-full max-w-[310px] sm:max-w-[340px] h-full flex flex-col text-white border-l border-[#38e4ff]/35">
        {/* Compact Header */}
        <div className="px-3 pt-3 pb-2 border-b border-white/10">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="fn-font text-xl sm:text-2xl font-black uppercase leading-none text-white tracking-wide">
              Friends
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close friends panel"
              className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 text-white font-bold text-sm flex items-center justify-center cursor-pointer"
            >
              ×
            </button>
          </div>

          {/* Compact Profile Row */}
          <div className="flex items-center gap-2.5 p-2 rounded-md bg-[#05122e]/65 border border-white/10">
            <SkinAvatar skinId={snap.profile?.skinId ?? 'ramirez'} online={isOnline} />
            <div className="flex-1 min-w-0">
              {editingName ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    maxLength={18}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveName();
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        setNameInput(shownName);
                        setEditingName(false);
                      }
                    }}
                    className="flex-1 min-w-0 px-2 py-1 rounded bg-[#0c2356] border border-[#38e4ff]/60 text-xs font-bold text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveName}
                    className="px-2 py-1 rounded bg-[#ffe824] text-[#0b1936] text-[11px] font-extrabold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    className="fn-ui-font text-xs font-extrabold text-white hover:text-[#ffe824] truncate block max-w-full cursor-pointer text-left"
                    title="Edit name"
                  >
                    {shownName}
                  </button>
                  <button
                    type="button"
                    data-testid="friends-server-status-btn"
                    onClick={() => setShowServerPanel((v) => !v)}
                    className={`shrink-0 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wide cursor-pointer border ${
                      isOnline
                        ? 'bg-[#14532d]/80 text-[#86efac] border-[#4ade80]/50'
                        : isConnecting
                          ? 'bg-[#713f12]/80 text-[#fde047] border-[#facc15]/50'
                          : 'bg-[#7f1d1d]/80 text-[#fecaca] border-[#f87171]/50'
                    }`}
                    title="Configure cross-play server"
                  >
                    {isOnline ? 'Online' : isConnecting ? 'Connecting' : 'Offline'}
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={handleCopyCode}
                className="fn-ui-font text-[11px] text-sky-300 hover:text-[#ffe824] tabular-nums cursor-pointer"
              >
                {shownCode} {copied ? '· Copied' : '· Copy'}
              </button>
            </div>
          </div>

          {/* Server Connection / Override Panel */}
          {(!isOnline || showServerPanel) && (
            <div
              data-testid="friends-server-panel"
              className="mt-2 p-2.5 rounded-md bg-[#05122e]/85 border border-[#38e4ff]/30 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="fn-ui-font text-[10px] font-black uppercase tracking-wider text-[#7cecff]">
                  Cross-Play Server
                </span>
                {snap.usingCustomServerUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setServerInput('');
                      netClient.setServerUrl('');
                    }}
                    className="fn-ui-font text-[10px] font-bold text-sky-300 hover:text-white cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
              {snap.lastError && (
                <p
                  data-testid="friends-server-error"
                  className="fn-ui-font text-[10.5px] leading-snug text-rose-200"
                >
                  {snap.lastError}
                </p>
              )}
              {!snap.lastError && isConnecting && (
                <p className="fn-ui-font text-[10.5px] leading-snug text-sky-200/80">
                  Connecting to online lobby...
                </p>
              )}
              <div className="flex items-center gap-1.5">
                <input
                  type="url"
                  data-testid="friends-server-url-input"
                  value={serverInput}
                  onChange={(e) => setServerInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveServerUrl();
                  }}
                  placeholder="https://your-server.example.com"
                  className="flex-1 min-w-0 px-2 py-1.5 rounded bg-[#071a45] border border-white/15 focus:border-[#38e4ff] text-[11px] fn-ui-font text-white placeholder:text-sky-200/45 outline-none"
                />
                <button
                  type="button"
                  data-testid="friends-server-connect-btn"
                  onClick={handleSaveServerUrl}
                  className="px-2.5 py-1.5 rounded bg-[#38e4ff] hover:bg-[#7cecff] text-[#041434] text-[11px] font-extrabold cursor-pointer shrink-0"
                >
                  Connect
                </button>
              </div>
              {!isOnline && (
                <button
                  type="button"
                  data-testid="friends-server-retry-btn"
                  onClick={() => netClient.reconnectNow()}
                  className="w-full py-1 rounded bg-white/10 hover:bg-white/20 text-white fn-ui-font text-[10.5px] font-bold cursor-pointer"
                >
                  Retry Connection
                </button>
              )}
            </div>
          )}

          {/* 2 Simple Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 mt-3 rounded-md bg-[#05122e]/75 border border-white/10">
            <button
              type="button"
              data-testid="friends-tab-players"
              onClick={() => setTab('players')}
              className={`py-1.5 rounded fn-ui-font text-xs font-extrabold cursor-pointer transition-colors ${
                tab === 'players' ? 'bg-[#ffe824] text-[#0b1936]' : 'text-sky-100/80 hover:text-white'
              }`}
            >
              Players ({otherOnlineCount + snap.incomingRequests.length})
            </button>
            <button
              type="button"
              data-testid="friends-tab-squad"
              onClick={() => setTab('squad')}
              className={`py-1.5 rounded fn-ui-font text-xs font-extrabold cursor-pointer transition-colors ${
                tab === 'squad' ? 'bg-[#ffe824] text-[#0b1936]' : 'text-sky-100/80 hover:text-white'
              }`}
            >
              Squad ({snap.currentRoom ? `${squadMembers.length}/4` : snap.rooms.length})
            </button>
          </div>
        </div>

        {/* Notice Toast */}
        {snap.notice && (
          <div
            className={`mx-4 mt-2.5 px-3 py-1.5 rounded fn-ui-font text-xs font-bold ${
              snap.notice.level === 'error'
                ? 'bg-rose-600/85 text-white'
                : snap.notice.level === 'success'
                  ? 'bg-emerald-600/85 text-white'
                  : 'bg-sky-600/85 text-white'
            }`}
          >
            {snap.notice.text}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
          {tab === 'players' && (
            <>
              <input
                type="text"
                data-testid="friends-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && trimmedQuery) netClient.searchPlayers(trimmedQuery);
                }}
                placeholder="Search name or code..."
                className="w-full px-3 py-2 rounded-md bg-[#071a45] border border-white/15 focus:border-[#38e4ff] text-xs fn-ui-font text-white placeholder:text-sky-200/45 outline-none"
              />

              {/* Incoming Friend Requests (only shown when non-empty) */}
              {snap.incomingRequests.length > 0 && !trimmedQuery && (
                <div className="space-y-1.5">
                  <div className="fn-ui-font text-[10px] font-black uppercase tracking-wider text-[#ffe824]">
                    Requests ({snap.incomingRequests.length})
                  </div>
                  {snap.incomingRequests.map((req) => (
                    <div
                      key={req.playerId}
                      className="flex items-center justify-between gap-2 p-2 rounded-md bg-[#163d94]/80 border border-[#ffe824]/45"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <SkinAvatar skinId={req.skinId} online={req.online} />
                        <div className="fn-ui-font text-xs font-extrabold text-white truncate">
                          {req.displayName}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => netClient.acceptFriend(req.playerId)}
                          className="px-2.5 py-1 rounded bg-[#22c55e] text-[#052e16] text-xs font-extrabold cursor-pointer"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => netClient.declineFriend(req.playerId)}
                          className="px-2 py-1 rounded bg-white/10 hover:bg-rose-600/80 text-white text-xs font-bold cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Unified Friends & Online List */}
              {unifiedPlayers.length === 0 ? (
                <div className="py-8 px-4 rounded-md bg-[#05122e]/40 border border-white/10 text-center fn-ui-font text-xs text-sky-200/75">
                  {!isOnline
                    ? isConnecting
                      ? 'Connecting to cross-play server...'
                      : 'Connect to a live cross-play server above to see friends and online players.'
                    : trimmedQuery
                      ? `No player found for "${trimmedQuery}".`
                      : IS_MOBILE_ONLY_BUILD
                        ? 'No other players online right now. Share your friend code to team up!'
                        : 'No other players online yet. Open another tab to test Squads & Lobbies.'}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {unifiedPlayers.map((p) => {
                    const room = p.roomId ? snap.rooms.find((r) => r.id === p.roomId) : undefined;
                    return (
                      <div
                        key={p.playerId}
                        className="flex items-center justify-between gap-2 p-2 rounded-md bg-[#0d2c70]/70 hover:bg-[#133b94]/80 border border-white/10"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <SkinAvatar skinId={p.skinId} online={p.online} />
                          <div className="min-w-0">
                            <div className="fn-ui-font text-xs font-extrabold text-white flex items-center gap-1.5 min-w-0">
                              <span className="truncate">{p.displayName}</span>
                              {p.online && <PlatformTag platform={p.platform} />}
                            </div>
                            <div className="fn-ui-font text-[10px] text-sky-200/75 truncate tabular-nums">
                              {p.online ? statusDotLabel(p.status) : 'Offline'}
                              {p.relation === 'friend' ? ' · Friend' : ` · ${p.friendCode}`}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {p.relation === 'none' && (
                            <button
                              type="button"
                              onClick={() => netClient.addFriendById(p.playerId)}
                              className="px-2 py-1 rounded bg-[#27c5ff] text-[#041434] text-[11px] font-extrabold cursor-pointer"
                            >
                              Add
                            </button>
                          )}
                          {p.relation === 'outgoing' && (
                            <button
                              type="button"
                              onClick={() => netClient.cancelFriendRequest(p.playerId)}
                              className="px-2 py-1 rounded bg-white/15 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Sent
                            </button>
                          )}
                          {p.online && p.roomId && (
                            <button
                              type="button"
                              onClick={() => onJoinRoomAndPlay(p.roomId!, room?.mode ?? 'island')}
                              className="px-2.5 py-1 rounded bg-[#22c55e] hover:bg-[#4ade80] text-[#052e16] text-[11px] font-extrabold cursor-pointer"
                            >
                              {room && !room.started ? 'Join Lobby' : 'Join'}
                            </button>
                          )}
                          {p.online && !p.roomId && (
                            <button
                              type="button"
                              onClick={() => netClient.inviteFriend(p.playerId, 'island_duos')}
                              className="px-2.5 py-1 rounded bg-[#ffe824] hover:bg-[#fff266] text-[#0b1936] text-[11px] font-extrabold cursor-pointer"
                              title="Invite to Online Cross-Play Duos"
                            >
                              Duos
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'squad' && (
            <div className="space-y-3">
              {/* Current 4-Slot Squad Card */}
              <div className="p-3 rounded-md bg-[#05122e]/65 border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="fn-ui-font text-xs font-extrabold text-white flex items-center gap-1.5">
                    <span>{snap.currentRoom ? `Party ${snap.currentRoom.id}` : 'Your Lobby'}</span>
                    {snap.currentRoom?.mode === 'island_duos' && (
                      <span className="px-1.5 py-0.5 rounded bg-[#4ade80]/25 border border-[#4ade80]/60 text-[#86efac] text-[9px] font-black uppercase">
                        Duos
                      </span>
                    )}
                  </span>
                  {snap.currentRoom ? (
                    <button
                      type="button"
                      onClick={() => netClient.leaveRoom()}
                      className="text-[11px] font-bold text-rose-300 hover:text-white cursor-pointer"
                    >
                      Leave
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="host-lobby-btn"
                      onClick={() => onHostLobby?.('island_duos')}
                      className="px-2.5 py-1 rounded bg-[#4ade80] text-[#052e16] text-[11px] font-extrabold cursor-pointer"
                    >
                      Duos Lobby
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const rmMember = squadMembers[slotIdx];
                    const m = rmMember ?? (slotIdx === 0 && !snap.currentRoom ? snap.profile : null);
                    const isDuos = snap.currentRoom?.mode === 'island_duos';
                    return (
                      <div
                        key={slotIdx}
                        className={`p-1.5 rounded text-center border ${
                          m ? 'bg-[#0e2d72]/80 border-[#38e4ff]/50' : 'bg-[#040d21]/60 border-white/10'
                        }`}
                      >
                        <div className="fn-ui-font text-[8.5px] font-black text-sky-300 flex items-center justify-center gap-0.5">
                          <span>{isDuos && rmMember?.teamId ? `T${rmMember.teamId}` : `P${slotIdx + 1}`}</span>
                          {rmMember && <PlatformTag platform={rmMember.platform} />}
                        </div>
                        <div className="fn-ui-font text-[10px] font-bold text-white truncate mt-0.5">
                          {m ? m.displayName.split(' ')[0] : 'Open'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Actions */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="quick-join-duos"
                  onClick={() => onQuickJoin('island_duos')}
                  className="py-2 rounded-md bg-[#4ade80] hover:bg-[#86efac] text-[#052e16] font-extrabold text-xs fn-ui-font cursor-pointer"
                >
                  Quick Duos
                </button>
                <button
                  type="button"
                  data-testid="start-duos-room"
                  onClick={() => onHostRoomAndPlay('island_duos')}
                  className="py-2 rounded-md bg-[#0ea5e9] hover:bg-[#38e4ff] text-[#041434] font-extrabold text-xs fn-ui-font cursor-pointer"
                >
                  Start Duos
                </button>
                <button
                  type="button"
                  data-testid="quick-join-1v1"
                  onClick={() => onQuickJoin('arena_1v1')}
                  className="py-2 rounded-md bg-[#22c55e] hover:bg-[#4ade80] text-[#052e16] font-extrabold text-xs fn-ui-font cursor-pointer"
                >
                  Quick 1v1
                </button>
                <button
                  type="button"
                  data-testid="quick-join-island"
                  onClick={() => onQuickJoin('island')}
                  className="py-2 rounded-md bg-[#38e4ff] hover:bg-[#70ecff] text-[#041434] font-extrabold text-xs fn-ui-font cursor-pointer"
                >
                  Quick Island
                </button>
                <button
                  type="button"
                  onClick={() => onHostRoomAndPlay('arena_1v1')}
                  className="py-1.5 rounded-md bg-[#ffe824] hover:bg-[#fff266] text-[#0b1936] font-extrabold text-[11px] fn-ui-font cursor-pointer"
                >
                  Start 1v1 Room
                </button>
                <button
                  type="button"
                  onClick={() => onHostRoomAndPlay('island')}
                  className="py-1.5 rounded-md bg-[#25a4ff] hover:bg-[#4cb7ff] text-[#041434] font-extrabold text-[11px] fn-ui-font cursor-pointer"
                >
                  Start Island
                </button>
              </div>

              {/* Join by Code */}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={6}
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleJoinRoom();
                  }}
                  placeholder="Room code"
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-md bg-[#071a45] border border-white/15 focus:border-[#38e4ff] text-xs fn-ui-font text-white uppercase placeholder:normal-case placeholder:text-sky-200/45 outline-none"
                />
                <button
                  type="button"
                  onClick={handleJoinRoom}
                  className="px-3.5 py-1.5 rounded-md bg-[#22c55e] text-[#052e16] text-xs font-extrabold cursor-pointer"
                >
                  Join
                </button>
              </div>

              {/* Active Lobbies / Rooms */}
              {snap.rooms.length > 0 && (
                <div className="space-y-1.5">
                  <div className="fn-ui-font text-[10px] font-black uppercase tracking-wider text-sky-200/75">
                    Active Lobbies ({snap.rooms.length})
                  </div>
                  {snap.rooms.map((rm) => (
                    <div
                      key={rm.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-md bg-[#0d2c70]/70 border border-white/10"
                    >
                      <div className="min-w-0">
                        <div className="fn-ui-font text-xs font-extrabold text-white truncate">
                          {rm.name}
                        </div>
                        <div className="fn-ui-font text-[10px] text-sky-200/75 tabular-nums flex items-center gap-1">
                          <span>{rm.id}</span>
                          {rm.mode === 'island_duos' && (
                            <span className="px-1 rounded bg-[#4ade80]/25 text-[#86efac] font-black text-[8.5px]">DUOS</span>
                          )}
                          <span>· {rm.started ? 'In Match' : 'Lobby'} · {rm.members.length}/16</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onJoinRoomAndPlay(rm.id, rm.mode)}
                        className="px-2.5 py-1 rounded bg-[#22c55e] hover:bg-[#4ade80] text-[#052e16] text-[11px] font-extrabold cursor-pointer shrink-0"
                      >
                        {snap.currentRoom?.id === rm.id ? 'In Party' : rm.started ? 'Join' : 'Join Lobby'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Minimal Docked Chat */}
        <div className="px-4 py-2.5 border-t border-white/10 bg-[#05122e]/60">
          {snap.chat.length > 0 && (
            <div className="max-h-16 overflow-y-auto space-y-0.5 mb-2 pr-1">
              {snap.chat.slice(-4).map((m) => (
                <div key={m.id} className="fn-ui-font text-[11px] leading-snug">
                  <span className="font-extrabold text-[#ffe824]">{m.fromName}:</span>{' '}
                  <span className="text-sky-50/90">{m.text}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              data-testid="friends-chat-input"
              maxLength={120}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSendChat();
              }}
              placeholder="Chat..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-[#071a45] border border-white/15 focus:border-[#38e4ff] text-xs fn-ui-font text-white placeholder:text-sky-200/45 outline-none"
            />
            <button
              type="button"
              onClick={handleSendChat}
              className="px-3 py-1.5 rounded-md bg-[#25a4ff] text-[#041434] text-xs font-extrabold cursor-pointer"
            >
              Send
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
