import type { BuildPlacement } from './rules';
import {
  IS_MOBILE_ONLY_BUILD,
  getActiveServerUrl,
  getStoredServerUrl,
  isLocalAppShellHost,
  isPrivatePreviewHost,
  resolveHttpApiUrl,
  resolveWebSocketUrl,
  setStoredServerUrl,
} from './platform';
import type {
  BuildEditState,
  CharacterAnimState,
  EmoteId,
  GliderStyleId,
  MaterialType,
  PickaxeStyleId,
  Rarity,
  SkinId,
  WeaponId,
} from './types';

export type OnlineStatus = 'lobby' | 'in_1v1' | 'in_island' | 'in_duos' | 'offline';
export type RoomMode = 'arena_1v1' | 'island' | 'island_duos';
export type ClientPlatform = 'mobile' | 'desktop';

export interface NetProfile {
  playerId: string;
  friendCode: string;
  displayName: string;
  skinId: SkinId;
}

export interface OnlinePlayerSummary {
  playerId: string;
  friendCode: string;
  displayName: string;
  skinId: string;
  platform?: ClientPlatform;
  status: OnlineStatus;
  roomId: string | null;
}

export interface FriendEntry {
  playerId: string;
  friendCode: string;
  displayName: string;
  skinId: string;
  online: boolean;
  status: OnlineStatus;
  roomId: string | null;
}

export interface RoomMember {
  playerId: string;
  displayName: string;
  friendCode: string;
  skinId: string;
  platform?: ClientPlatform;
  teamId?: number;
  online: boolean;
}

export interface RoomSummary {
  id: string;
  name: string;
  mode: RoomMode;
  hostId: string;
  started: boolean;
  members: RoomMember[];
}

export interface FriendInvite {
  fromId: string;
  fromName: string;
  fromSkin: string;
  roomId: string;
  mode: RoomMode;
}

export interface ChatMessage {
  id: string;
  fromId: string;
  fromName: string;
  text: string;
  roomId: string | null;
  ts: number;
}

export interface NetNotice {
  level: 'info' | 'success' | 'error';
  text: string;
}

export interface SyncedPlayerState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  animState: CharacterAnimState;
  health: number;
  shield: number;
  alive: boolean;
  weaponId: WeaponId | null;
  rarity: Rarity;
  skinId: SkinId;
  pickaxeStyle?: PickaxeStyleId;
  gliderStyle?: GliderStyleId;
  emoteId: EmoteId | null;
  teamId?: number;
  platform?: ClientPlatform;
  downed?: boolean;
  bleedOut?: number;
  reviveProgress?: number;
  rebootCardActive?: boolean;
}

export interface SyncedBuildRecord {
  key: string;
  place: BuildPlacement;
  material: MaterialType;
  editState: BuildEditState;
  ownerId: string;
}

export interface SyncedFireEvent {
  originX: number;
  originY: number;
  originZ: number;
  endX: number;
  endY: number;
  endZ: number;
  weaponId: WeaponId;
}

export interface PlayerSearchResult {
  playerId: string;
  friendCode: string;
  displayName: string;
  skinId: string;
  online: boolean;
  status: OnlineStatus;
  roomId: string | null;
  relation: 'friend' | 'incoming' | 'outgoing' | 'none';
}

export type NetConnectionState = 'connecting' | 'connected' | 'offline';

export interface NetSnapshot {
  connected: boolean;
  connectionState: NetConnectionState;
  serverUrl: string;
  usingCustomServerUrl: boolean;
  lastError: string | null;
  localIdentity: {
    playerId: string;
    friendCode: string;
    displayName: string;
  };
  profile: NetProfile | null;
  onlinePlayers: OnlinePlayerSummary[];
  friends: FriendEntry[];
  incomingRequests: FriendEntry[];
  outgoingRequests: FriendEntry[];
  rooms: RoomSummary[];
  currentRoom: RoomSummary | null;
  activeInvite: FriendInvite | null;
  notice: NetNotice | null;
  chat: ChatMessage[];
  searchResults: PlayerSearchResult[];
  searching: boolean;
}

const TAB_IDENTITY_KEY = 'fortnite_ps1_net_tab_v2';
const MOBILE_IDENTITY_KEY = 'fortnite_ps1_net_mobile_v1';
const LEGACY_NAME_KEY = 'fortnite_ps1_last_name_v1';

function getIdentityStorage(): Storage | null {
  try {
    // On the native mobile APK, persist identity in localStorage so friends and
    // friend codes survive closing the app. On desktop web, keep sessionStorage
    // per tab so opening a second tab creates a distinct test player.
    return IS_MOBILE_ONLY_BUILD ? localStorage : sessionStorage;
  } catch {
    return null;
  }
}

function getIdentityKey(): string {
  return IS_MOBILE_ONLY_BUILD ? MOBILE_IDENTITY_KEY : TAB_IDENTITY_KEY;
}

function loadOrCreateIdentity(): { playerId: string; friendCode: string; displayName: string } {
  const storage = getIdentityStorage();
  const key = getIdentityKey();
  try {
    const raw = storage?.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.playerId === 'string' && parsed.playerId.length >= 6) {
        return {
          playerId: parsed.playerId,
          friendCode: typeof parsed.friendCode === 'string' ? parsed.friendCode : '',
          displayName: typeof parsed.displayName === 'string' ? parsed.displayName : '',
        };
      }
    }
  } catch {
    // fallback
  }
  const num = 1000 + Math.floor(Math.random() * 9000);
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const id = {
    playerId: `p_${rand}_${num}`,
    friendCode: `PS1-${num}`,
    displayName: `Player ${num}`,
  };
  try {
    storage?.setItem(key, JSON.stringify(id));
  } catch {
    // ignore
  }
  return id;
}

function saveIdentity(profile: NetProfile): void {
  const storage = getIdentityStorage();
  const key = getIdentityKey();
  try {
    storage?.setItem(
      key,
      JSON.stringify({
        playerId: profile.playerId,
        friendCode: profile.friendCode,
        displayName: profile.displayName,
      })
    );
    localStorage.setItem(LEGACY_NAME_KEY, profile.displayName);
  } catch {
    // ignore
  }
}

export class NetClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private connectTimeoutTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private disposed = false;
  private noticeTimer: number | null = null;
  private skinId: SkinId = 'ramirez';
  private platform: ClientPlatform = 'desktop';
  private status: OnlineStatus = 'lobby';
  private identity = loadOrCreateIdentity();
  private activeServerUrl = getActiveServerUrl();
  private retryAttempt = 0;

  private state: NetSnapshot = {
    connected: false,
    connectionState: 'connecting',
    serverUrl: this.activeServerUrl,
    usingCustomServerUrl: Boolean(getStoredServerUrl()),
    lastError: null,
    localIdentity: { ...this.identity },
    profile: null,
    onlinePlayers: [],
    friends: [],
    incomingRequests: [],
    outgoingRequests: [],
    rooms: [],
    currentRoom: null,
    activeInvite: null,
    notice: null,
    chat: [],
    searchResults: [],
    searching: false,
  };

  private listeners = new Set<(snap: NetSnapshot) => void>();

  // Direct high-frequency engine callbacks (avoid React re-renders per tick!)
  public onPeerState?: (playerId: string, displayName: string, state: SyncedPlayerState) => void;
  public onPeerFire?: (playerId: string, payload: SyncedFireEvent) => void;
  public onPeerHit?: (fromId: string, fromName: string, damage: number, weaponName: string, isHeadshot: boolean) => void;
  public onPeerRevive?: (fromId: string, fromName: string, progress: number, completed: boolean) => void;
  public onPeerReboot?: (fromId: string, fromName: string, x: number, y: number, z: number) => void;
  public onPeerBuild?: (playerId: string, place: BuildPlacement, material: MaterialType, editState?: BuildEditState) => void;
  public onPeerBuildEdit?: (playerId: string, key: string, editState: BuildEditState) => void;
  public onPeerBuildDestroy?: (playerId: string, key: string) => void;
  public onBuildsSnapshot?: (builds: SyncedBuildRecord[]) => void;
  public onBuildsReset?: (byId: string) => void;
  public onPeerKill?: (killer: string, victim: string, weapon: string) => void;
  public onPeerLeft?: (playerId: string) => void;
  public onRoomStart?: (room: RoomSummary) => void;
  public onRoomJoined?: (room: RoomSummary) => void;

  public connect(initialSkin: SkinId = 'ramirez', platform: ClientPlatform = 'desktop'): void {
    this.skinId = initialSkin;
    this.platform = platform;
    this.disposed = false;
    this.activeServerUrl = getActiveServerUrl();
    this.state.serverUrl = this.activeServerUrl;
    this.state.usingCustomServerUrl = Boolean(getStoredServerUrl());
    this.openSocket();
  }

  public setServerUrl(rawUrl: string): void {
    setStoredServerUrl(rawUrl);
    this.activeServerUrl = getActiveServerUrl();
    this.state.serverUrl = this.activeServerUrl;
    this.state.usingCustomServerUrl = Boolean(getStoredServerUrl());
    this.state.lastError = null;
    this.retryAttempt = 0;
    this.reconnectNow();
  }

  public reconnectNow(): void {
    this.disposed = false;
    this.clearTimers();
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      try {
        old.close();
      } catch {
        // ignore
      }
    }
    this.retryAttempt = 0;
    this.state.connected = false;
    this.state.connectionState = 'connecting';
    this.state.lastError = null;
    this.emit();
    this.openSocket();
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.connectTimeoutTimer !== null) {
      window.clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  public getMyTeamId(): number {
    const room = this.state.currentRoom;
    if (!room || room.mode !== 'island_duos') return 0;
    const myId = this.state.profile?.playerId ?? this.identity.playerId;
    return room.members.find((m) => m.playerId === myId)?.teamId ?? 0;
  }

  public isTeammate(playerId: string): boolean {
    const room = this.state.currentRoom;
    if (!room || room.mode !== 'island_duos') return false;
    const myTeam = this.getMyTeamId();
    if (myTeam <= 0) return false;
    const other = room.members.find((m) => m.playerId === playerId);
    return !!other && other.teamId === myTeam;
  }

  public dispose(): void {
    this.disposed = true;
    this.clearTimers();
    if (this.noticeTimer !== null) {
      window.clearTimeout(this.noticeTimer);
      this.noticeTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }

  public subscribe(fn: (snap: NetSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => {
      this.listeners.delete(fn);
    };
  }

  public getSnapshot(): NetSnapshot {
    return this.state;
  }

  private emit(): void {
    const snap = { ...this.state };
    for (const fn of this.listeners) fn(snap);
  }

  private showNotice(notice: NetNotice): void {
    this.state.notice = notice;
    this.emit();
    if (this.noticeTimer !== null) window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => {
      this.state.notice = null;
      this.emit();
    }, 3600);
  }

  private send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private hasUsableTarget(): boolean {
    if (this.activeServerUrl) return true;
    if (IS_MOBILE_ONLY_BUILD) return false;
    // In Capacitor WebView without a server URL, window.location.host is localhost with no backend
    const isCapacitorNative =
      typeof window !== 'undefined' &&
      Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
    if (isCapacitorNative && isLocalAppShellHost(window.location.hostname)) return false;
    return true;
  }

  private async diagnoseServerFailure(): Promise<void> {
    if (!this.activeServerUrl) return;
    if (isPrivatePreviewHost(this.activeServerUrl)) {
      this.state.lastError = 'This preview URL requires sign-in. Publish the app or enter a public server URL.';
      this.emit();
      return;
    }
    const healthUrl = resolveHttpApiUrl(
      this.activeServerUrl,
      '/api/online/health',
      window.location.origin
    );
    try {
      const resp = await fetch(healthUrl, { method: 'GET', redirect: 'manual', cache: 'no-store' });
      if (resp.type === 'opaqueredirect' || (resp.status >= 300 && resp.status < 400)) {
        this.state.lastError = 'Server URL redirected to sign-in. Use a public server URL without login.';
      } else if (resp.status === 404) {
        this.state.lastError = 'Server URL returned 404. Publish the app or check the server URL.';
      } else if (!resp.ok) {
        this.state.lastError = `Server returned HTTP ${resp.status}.`;
      } else {
        this.state.lastError = 'WebSocket connection was blocked or closed by the server.';
      }
    } catch {
      this.state.lastError = 'Could not reach the cross-play server. Check your URL or internet connection.';
    }
    this.emit();
  }

  private openSocket(): void {
    if (this.disposed) return;
    if (!this.hasUsableTarget()) {
      this.state.connected = false;
      this.state.connectionState = 'offline';
      this.state.lastError = 'No cross-play server URL is set. Paste your published server URL below to connect.';
      this.emit();
      return;
    }
    if (isPrivatePreviewHost(this.activeServerUrl)) {
      this.state.connected = false;
      this.state.connectionState = 'offline';
      this.state.lastError = 'This preview URL requires sign-in. Publish the app or paste a public server URL below.';
      this.emit();
      return;
    }

    const url = resolveWebSocketUrl(
      this.activeServerUrl,
      window.location.protocol,
      window.location.host
    );
    this.state.connectionState = 'connecting';
    this.emit();

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.state.connected = false;
      this.state.connectionState = 'offline';
      this.state.lastError = 'Invalid server URL. Enter a valid https:// server address.';
      this.emit();
      return;
    }
    this.ws = ws;

    if (this.connectTimeoutTimer !== null) window.clearTimeout(this.connectTimeoutTimer);
    this.connectTimeoutTimer = window.setTimeout(() => {
      this.connectTimeoutTimer = null;
      if (this.ws === ws && ws.readyState === WebSocket.CONNECTING) {
        this.state.connected = false;
        this.state.connectionState = 'offline';
        this.state.lastError = 'Timed out connecting to cross-play server.';
        this.emit();
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    }, 6000);

    ws.addEventListener('open', () => {
      if (this.connectTimeoutTimer !== null) {
        window.clearTimeout(this.connectTimeoutTimer);
        this.connectTimeoutTimer = null;
      }
      this.retryAttempt = 0;
      this.state.connected = true;
      this.state.connectionState = 'connected';
      this.state.lastError = null;
      this.send({
        type: 'profile:hello',
        playerId: this.identity.playerId,
        friendCode: this.identity.friendCode,
        displayName: this.identity.displayName,
        skinId: this.skinId,
        platform: this.platform,
        status: this.status,
      });
      if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = window.setInterval(() => {
        this.send({ type: 'ping' });
      }, 15000);
      this.emit();
    });

    ws.addEventListener('message', (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      const type = String(msg.type || '');

      if (type === 'profile:welcome') {
        const prof = msg.profile as NetProfile;
        this.identity = {
          playerId: prof.playerId,
          friendCode: prof.friendCode,
          displayName: prof.displayName,
        };
        saveIdentity(prof);
        this.state.localIdentity = { ...this.identity };
        this.state.profile = prof;
        const fr = msg.friends as {
          friends: FriendEntry[];
          incomingRequests: FriendEntry[];
          outgoingRequests: FriendEntry[];
        };
        this.state.friends = fr.friends;
        this.state.incomingRequests = fr.incomingRequests;
        this.state.outgoingRequests = fr.outgoingRequests;
        this.state.onlinePlayers = (msg.online as OnlinePlayerSummary[]) ?? [];
        this.state.rooms = (msg.rooms as RoomSummary[]) ?? [];
        this.emit();
      } else if (type === 'online:list') {
        this.state.onlinePlayers = (msg.players as OnlinePlayerSummary[]) ?? [];
        this.emit();
      } else if (type === 'rooms:list') {
        this.state.rooms = (msg.rooms as RoomSummary[]) ?? [];
        if (this.state.currentRoom) {
          const updated = this.state.rooms.find((r) => r.id === this.state.currentRoom?.id);
          if (updated) this.state.currentRoom = updated;
        }
        this.emit();
      } else if (type === 'friends:state') {
        this.state.friends = (msg.friends as FriendEntry[]) ?? [];
        this.state.incomingRequests = (msg.incomingRequests as FriendEntry[]) ?? [];
        this.state.outgoingRequests = (msg.outgoingRequests as FriendEntry[]) ?? [];
        // Keep search result relation badges immediately in sync!
        if (this.state.searchResults.length > 0) {
          const fSet = new Set(this.state.friends.map((f) => f.playerId));
          const inSet = new Set(this.state.incomingRequests.map((f) => f.playerId));
          const outSet = new Set(this.state.outgoingRequests.map((f) => f.playerId));
          this.state.searchResults = this.state.searchResults.map((p) => ({
            ...p,
            relation: fSet.has(p.playerId)
              ? 'friend'
              : inSet.has(p.playerId)
                ? 'incoming'
                : outSet.has(p.playerId)
                  ? 'outgoing'
                  : 'none',
          }));
        }
        this.emit();
      } else if (type === 'players:search:results') {
        this.state.searchResults = (msg.players as PlayerSearchResult[]) ?? [];
        this.state.searching = false;
        this.emit();
      } else if (type === 'room:joined') {
        const room = msg.room as RoomSummary;
        this.state.currentRoom = room;
        this.emit();
        this.onRoomJoined?.(room);
      } else if (type === 'room:updated') {
        this.state.currentRoom = msg.room as RoomSummary;
        this.emit();
      } else if (type === 'room:left') {
        this.state.currentRoom = null;
        this.emit();
      } else if (type === 'room:start') {
        const room = msg.room as RoomSummary;
        this.state.currentRoom = room;
        this.emit();
        this.onRoomStart?.(room);
      } else if (type === 'friend:invite') {
        this.state.activeInvite = msg.invite as FriendInvite;
        this.emit();
      } else if (type === 'notice') {
        this.showNotice({
          level: (msg.level as NetNotice['level']) || 'info',
          text: String(msg.text || ''),
        });
      } else if (type === 'chat:message') {
        const cm = msg as unknown as ChatMessage;
        this.state.chat = [...this.state.chat.slice(-24), cm];
        this.emit();
      } else if (type === 'peer:state') {
        this.onPeerState?.(String(msg.playerId), String(msg.displayName || 'Player'), msg.state as SyncedPlayerState);
      } else if (type === 'peer:fire') {
        this.onPeerFire?.(String(msg.playerId), msg.payload as SyncedFireEvent);
      } else if (type === 'peer:hit') {
        this.onPeerHit?.(
          String(msg.fromId),
          String(msg.fromName || 'Player'),
          Number(msg.damage) || 0,
          String(msg.weaponName || 'Weapon'),
          !!msg.isHeadshot
        );
      } else if (type === 'peer:revive') {
        this.onPeerRevive?.(
          String(msg.fromId),
          String(msg.fromName || 'Teammate'),
          Number(msg.progress) || 0,
          !!msg.completed
        );
      } else if (type === 'peer:reboot') {
        this.onPeerReboot?.(
          String(msg.fromId),
          String(msg.fromName || 'Teammate'),
          Number(msg.x) || 0,
          Number(msg.y) || 0,
          Number(msg.z) || 0
        );
      } else if (type === 'peer:build') {
        this.onPeerBuild?.(
          String(msg.playerId),
          msg.place as BuildPlacement,
          msg.material as MaterialType,
          (msg.editState as BuildEditState) || 'solid'
        );
      } else if (type === 'peer:build_edit') {
        this.onPeerBuildEdit?.(String(msg.playerId), String(msg.key || ''), (msg.editState as BuildEditState) || 'solid');
      } else if (type === 'peer:build_destroy') {
        this.onPeerBuildDestroy?.(String(msg.playerId), String(msg.key || ''));
      } else if (type === 'builds:snapshot') {
        this.onBuildsSnapshot?.((msg.builds as SyncedBuildRecord[]) ?? []);
      } else if (type === 'builds:reset') {
        this.onBuildsReset?.(String(msg.byId || ''));
      } else if (type === 'peer:kill') {
        this.onPeerKill?.(String(msg.killer || 'Player'), String(msg.victim || 'Player'), String(msg.weapon || 'Weapon'));
      } else if (type === 'peer:left') {
        this.onPeerLeft?.(String(msg.playerId));
      }
    });

    ws.addEventListener('close', () => {
      if (this.connectTimeoutTimer !== null) {
        window.clearTimeout(this.connectTimeoutTimer);
        this.connectTimeoutTimer = null;
      }
      if (this.ws === ws) this.ws = null;
      const wasConnected = this.state.connected;
      this.state.connected = false;
      this.state.connectionState = 'offline';
      if (!wasConnected && !this.state.lastError) {
        if (this.activeServerUrl) {
          void this.diagnoseServerFailure();
        } else {
          this.state.lastError = 'Could not reach the cross-play server.';
        }
      }
      this.emit();
      this.scheduleReconnect();
    });

    ws.addEventListener('error', () => {
      // Close handler reports diagnostics and schedules backoff reconnect
    });
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.reconnectTimer !== null) return;
    const delayMs = Math.min(15000, 2000 * Math.pow(1.5, Math.min(this.retryAttempt, 5)));
    this.retryAttempt++;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delayMs);
  }

  // Profile & Friends
  public updateProfile(opts: { displayName?: string; skinId?: SkinId; status?: OnlineStatus; platform?: ClientPlatform }): void {
    if (opts.skinId) this.skinId = opts.skinId;
    if (opts.status) this.status = opts.status;
    if (opts.platform) this.platform = opts.platform;
    if (opts.displayName) {
      this.identity.displayName = opts.displayName;
      this.state.localIdentity = { ...this.identity };
      if (this.state.profile) {
        this.state.profile = { ...this.state.profile, displayName: opts.displayName };
        saveIdentity(this.state.profile);
      } else {
        saveIdentity({
          ...this.identity,
          skinId: this.skinId,
        });
      }
      this.emit();
    }
    this.send({ type: 'profile:update', ...opts });
  }

  public searchPlayers(query: string): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.state.searching = true;
      this.emit();
      this.send({ type: 'players:search', query });
      return;
    }
    if (!this.hasUsableTarget() || isPrivatePreviewHost(this.activeServerUrl)) {
      this.state.searching = false;
      this.state.searchResults = [];
      this.emit();
      return;
    }
    this.state.searching = true;
    this.emit();
    const pid = encodeURIComponent(this.identity.playerId);
    const q = encodeURIComponent(query);
    const apiUrl = resolveHttpApiUrl(
      this.activeServerUrl,
      `/api/online/players?q=${q}&playerId=${pid}`,
      window.location.origin
    );
    fetch(apiUrl, { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: { players?: PlayerSearchResult[] }) => {
        this.state.searchResults = data.players ?? [];
        this.state.searching = false;
        this.emit();
      })
      .catch(() => {
        this.state.searching = false;
        this.emit();
      });
  }

  public addFriendByCode(friendCode: string): void {
    this.send({ type: 'friend:add', friendCode });
  }

  public addFriendById(targetPlayerId: string): void {
    this.send({ type: 'friend:add', targetPlayerId });
  }

  public cancelFriendRequest(targetPlayerId: string): void {
    this.send({ type: 'friend:cancel', targetPlayerId });
  }

  public acceptFriend(targetPlayerId: string): void {
    this.send({ type: 'friend:accept', targetPlayerId });
  }

  public declineFriend(targetPlayerId: string): void {
    this.send({ type: 'friend:decline', targetPlayerId });
  }

  public removeFriend(targetPlayerId: string): void {
    this.send({ type: 'friend:remove', targetPlayerId });
  }

  public inviteFriend(targetPlayerId: string, mode: RoomMode): void {
    this.send({ type: 'friend:invite', targetPlayerId, mode });
  }

  public dismissInvite(): void {
    this.state.activeInvite = null;
    this.emit();
  }

  // Rooms
  public createRoom(mode: RoomMode, autoStart = false): void {
    this.send({ type: 'room:create', mode, autoStart });
  }

  public quickJoin(mode: RoomMode): void {
    this.send({ type: 'room:quick_join', mode });
  }

  public joinRoom(roomId: string): void {
    this.state.activeInvite = null;
    this.emit();
    this.send({ type: 'room:join', roomId });
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
  }

  public startRoomMatch(): void {
    this.send({ type: 'room:start' });
  }

  public sendChat(text: string): void {
    this.send({ type: 'player:chat', text });
  }

  // High-frequency in-match sync
  public sendPlayerState(state: SyncedPlayerState): void {
    if (!this.state.currentRoom) return;
    this.send({ type: 'player:state', state });
  }

  public sendFireEvent(payload: SyncedFireEvent): void {
    if (!this.state.currentRoom) return;
    this.send({ type: 'player:fire', payload });
  }

  public sendHit(targetPlayerId: string, damage: number, weaponName: string, isHeadshot: boolean): void {
    if (!this.state.currentRoom) return;
    this.send({ type: 'player:hit', targetPlayerId, damage, weaponName, isHeadshot });
  }

  public sendBuild(place: BuildPlacement, material: MaterialType, editState: BuildEditState = 'solid'): void {
    if (!this.state.currentRoom) return;
    this.send({ type: 'player:build', place, material, editState });
  }

  public sendBuildEdit(key: string, editState: BuildEditState): void {
    if (!this.state.currentRoom) return;
    this.send({ type: 'player:build_edit', key, editState });
  }

  public sendBuildDestroy(key: string): void {
    if (!this.state.currentRoom) return;
    this.send({ type: 'player:build_destroy', key });
  }

  public sendResetBuilds(): void {
    if (!this.state.currentRoom) return;
    this.send({ type: 'builds:reset' });
  }

  public sendKillEvent(killer: string, victim: string, weapon: string): void {
    if (!this.state.currentRoom) return;
    this.send({ type: 'player:kill', killer, victim, weapon });
  }

  public sendReviveEvent(targetPlayerId: string, progress: number, completed: boolean): void {
    if (!this.state.currentRoom) return;
    this.send({ type: 'player:revive', targetPlayerId, progress, completed });
  }

  public sendRebootEvent(targetPlayerId: string, x: number, y: number, z: number): void {
    if (!this.state.currentRoom) return;
    this.send({ type: 'player:reboot', targetPlayerId, x, y, z });
  }
}

export const netClient = new NetClient();
