import type { BuildPlacement } from './rules';
import { CONFIGURED_SERVER_URL, resolveWebSocketUrl } from './platform';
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

export interface NetSnapshot {
  connected: boolean;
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
const LEGACY_NAME_KEY = 'fortnite_ps1_last_name_v1';

function loadOrCreateIdentity(): { playerId: string; friendCode: string; displayName: string } {
  try {
    // Use sessionStorage per tab so opening a second tab in the same browser
    // creates a distinct player instead of kicking out the first tab!
    const raw = sessionStorage.getItem(TAB_IDENTITY_KEY);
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
    sessionStorage.setItem(TAB_IDENTITY_KEY, JSON.stringify(id));
  } catch {
    // ignore
  }
  return id;
}

function saveIdentity(profile: NetProfile): void {
  try {
    sessionStorage.setItem(
      TAB_IDENTITY_KEY,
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
  private heartbeatTimer: number | null = null;
  private disposed = false;
  private noticeTimer: number | null = null;
  private skinId: SkinId = 'ramirez';
  private platform: ClientPlatform = 'desktop';
  private status: OnlineStatus = 'lobby';
  private identity = loadOrCreateIdentity();

  private state: NetSnapshot = {
    connected: false,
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
    this.openSocket();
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
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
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

  private openSocket(): void {
    if (this.disposed) return;
    const url = resolveWebSocketUrl(
      CONFIGURED_SERVER_URL,
      window.location.protocol,
      window.location.host
    );
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.addEventListener('open', () => {
      this.state.connected = true;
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
      if (this.ws === ws) this.ws = null;
      this.state.connected = false;
      this.emit();
      this.scheduleReconnect();
    });

    ws.addEventListener('error', () => {
      // Close handler will reconnect cleanly
    });
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, 2000);
  }

  // Profile & Friends
  public updateProfile(opts: { displayName?: string; skinId?: SkinId; status?: OnlineStatus; platform?: ClientPlatform }): void {
    if (opts.skinId) this.skinId = opts.skinId;
    if (opts.status) this.status = opts.status;
    if (opts.platform) this.platform = opts.platform;
    if (opts.displayName && this.state.profile) {
      this.identity.displayName = opts.displayName;
      this.state.profile = { ...this.state.profile, displayName: opts.displayName };
      saveIdentity(this.state.profile);
      this.emit();
    }
    this.send({ type: 'profile:update', ...opts });
  }

  public searchPlayers(query: string): void {
    this.state.searching = true;
    this.emit();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({ type: 'players:search', query });
      return;
    }
    const pid = encodeURIComponent(this.identity.playerId);
    const q = encodeURIComponent(query);
    fetch(`/api/online/players?q=${q}&playerId=${pid}`)
      .then((r) => r.json())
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
