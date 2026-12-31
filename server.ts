import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';
const DATA_FILE = path.join(__dirname, '.local-online-data.json');

type PlayerStatus = 'lobby' | 'in_1v1' | 'in_island' | 'in_duos';
type RoomMode = 'arena_1v1' | 'island' | 'island_duos';
type ClientPlatform = 'mobile' | 'desktop';

interface StoredProfile {
  playerId: string;
  friendCode: string;
  displayName: string;
  skinId: string;
  friends: string[]; // array of friend playerIds
  incomingRequests: string[]; // sender playerIds
  outgoingRequests: string[]; // target playerIds
}

interface PersistedData {
  profiles: Record<string, StoredProfile>;
}

interface ConnectedClient {
  ws: WebSocket;
  playerId: string;
  friendCode: string;
  displayName: string;
  skinId: string;
  platform: ClientPlatform;
  status: PlayerStatus;
  roomId: string | null;
  lastSeen: number;
}

interface SyncedBuildRecord {
  key: string;
  place: unknown;
  material: string;
  editState: string;
  ownerId: string;
}

interface RoomState {
  id: string;
  name: string;
  mode: RoomMode;
  hostId: string;
  memberIds: string[];
  started: boolean;
  createdAt: number;
  teams: Record<string, number>;
  builds: Record<string, SyncedBuildRecord>;
}

function normalizeRoomMode(raw: unknown): RoomMode {
  if (raw === 'island_duos') return 'island_duos';
  if (raw === 'island') return 'island';
  return 'arena_1v1';
}

function normalizePlatform(raw: unknown): ClientPlatform {
  return raw === 'mobile' ? 'mobile' : 'desktop';
}

function roomStatusForMode(mode: RoomMode): PlayerStatus {
  if (mode === 'arena_1v1') return 'in_1v1';
  if (mode === 'island_duos') return 'in_duos';
  return 'in_island';
}

function roomLabelForMode(mode: RoomMode): string {
  if (mode === 'arena_1v1') return '1v1 Arena';
  if (mode === 'island_duos') return 'Duos Island';
  return 'Island';
}

function syncRoomTeams(room: RoomState): void {
  if (room.mode !== 'island_duos') {
    room.teams = {};
    return;
  }
  const ordered: string[] = [];
  if (room.memberIds.includes(room.hostId)) ordered.push(room.hostId);
  for (const id of room.memberIds) {
    if (!ordered.includes(id)) ordered.push(id);
  }
  const next: Record<string, number> = {};
  ordered.forEach((id, idx) => {
    next[id] = Math.floor(idx / 2) + 1;
  });
  room.teams = next;
}

function loadData(): PersistedData {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')) as PersistedData;
      if (raw && typeof raw.profiles === 'object' && raw.profiles !== null) {
        return raw;
      }
    }
  } catch {
    // Start fresh if corrupt
  }
  return { profiles: {} };
}

const persisted = loadData();
let saveTimer: NodeJS.Timeout | null = null;
function scheduleSave(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(persisted, null, 2), 'utf-8');
    } catch {
      // Ignore read-only filesystem errors
    }
  }, 400);
}

const clients = new Map<string, ConnectedClient>();
const rooms = new Map<string, RoomState>();

function randomCode(len: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function makeFriendCode(): string {
  const num = 1000 + Math.floor(Math.random() * 9000);
  return `PS1-${num}`;
}

function ensureProfile(playerId: string, rawCode?: string, displayName?: string, skinId?: string): StoredProfile {
  let prof = persisted.profiles[playerId];
  if (!prof) {
    let code = (rawCode || '').trim().toUpperCase();
    const taken = Object.values(persisted.profiles).some((p) => p.friendCode === code);
    if (!code || !/^PS1-[A-Z0-9]{4}$/.test(code) || taken) {
      let tries = 0;
      do {
        code = makeFriendCode();
        tries++;
      } while (Object.values(persisted.profiles).some((p) => p.friendCode === code) && tries < 40);
    }
    prof = {
      playerId,
      friendCode: code,
      displayName: sanitizeName(displayName) || `Player ${code.slice(-4)}`,
      skinId: typeof skinId === 'string' && skinId ? skinId : 'ramirez',
      friends: [],
      incomingRequests: [],
      outgoingRequests: [],
    };
    persisted.profiles[playerId] = prof;
    scheduleSave();
  } else {
    const clean = sanitizeName(displayName);
    if (clean) prof.displayName = clean;
    if (typeof skinId === 'string' && skinId) prof.skinId = skinId;
    scheduleSave();
  }
  return prof;
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^\w\s-]/g, '').trim().slice(0, 18);
}

function safeSend(ws: WebSocket | undefined, payload: unknown): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function findProfileByCode(code: string): StoredProfile | undefined {
  const normRaw = code.trim().toUpperCase();
  const normCompact = normalizeCode(code);
  const profiles = Object.values(persisted.profiles);
  // 1. Exact friend code match (PS1-1234)
  const exact = profiles.find((p) => p.friendCode.toUpperCase() === normRaw);
  if (exact) return exact;
  // 2. Compact code match (PS11234 or just 1234)
  const compact = profiles.find((p) => {
    const pc = normalizeCode(p.friendCode);
    return pc === normCompact || (normCompact.length >= 4 && pc.endsWith(normCompact));
  });
  if (compact) return compact;
  // 3. Exact display name match (case-insensitive)
  const exactName = profiles.find((p) => p.displayName.toUpperCase() === normRaw);
  if (exactName) return exactName;
  // 4. Partial display name match (online players prioritized)
  const onlineMatches = Array.from(clients.values()).filter((c) =>
    c.displayName.toUpperCase().includes(normRaw)
  );
  if (onlineMatches.length > 0) return persisted.profiles[onlineMatches[0].playerId];
  return profiles.find((p) => p.displayName.toUpperCase().includes(normRaw));
}

function searchProfilesFor(query: string, requesterId: string) {
  const qRaw = query.trim().toUpperCase();
  const qCompact = normalizeCode(query);
  const me = persisted.profiles[requesterId];
  const friendSet = new Set(me?.friends ?? []);
  const incomingSet = new Set(me?.incomingRequests ?? []);
  const outgoingSet = new Set(me?.outgoingRequests ?? []);

  const results = Object.values(persisted.profiles)
    .filter((p) => p.playerId !== requesterId)
    .filter((p) => {
      if (!qRaw) return true;
      const codeNorm = normalizeCode(p.friendCode);
      return (
        p.displayName.toUpperCase().includes(qRaw) ||
        p.friendCode.toUpperCase().includes(qRaw) ||
        (qCompact.length >= 2 && codeNorm.includes(qCompact))
      );
    })
    .map((p) => {
      const c = clients.get(p.playerId);
      const relation = friendSet.has(p.playerId)
        ? 'friend'
        : incomingSet.has(p.playerId)
          ? 'incoming'
          : outgoingSet.has(p.playerId)
            ? 'outgoing'
            : 'none';
      return {
        playerId: p.playerId,
        friendCode: p.friendCode,
        displayName: c?.displayName ?? p.displayName,
        skinId: c?.skinId ?? p.skinId,
        online: !!c,
        status: c?.status ?? 'offline',
        roomId: c?.roomId ?? null,
        relation,
      };
    });

  // Sort: online first, then exact prefix match, then alphabetical
  results.sort((a, b) => {
    if (a.online !== b.online) return a.online ? -1 : 1;
    if (qRaw) {
      const aStarts = a.displayName.toUpperCase().startsWith(qRaw) || a.friendCode.toUpperCase().startsWith(qRaw);
      const bStarts = b.displayName.toUpperCase().startsWith(qRaw) || b.friendCode.toUpperCase().startsWith(qRaw);
      if (aStarts !== bStarts) return aStarts ? -1 : 1;
    }
    return a.displayName.localeCompare(b.displayName);
  });

  return results.slice(0, 20);
}

function serializeOnlineList() {
  return Array.from(clients.values()).map((c) => ({
    playerId: c.playerId,
    friendCode: c.friendCode,
    displayName: c.displayName,
    skinId: c.skinId,
    platform: c.platform,
    status: c.status,
    roomId: c.roomId,
  }));
}

function serializeRoom(room: RoomState) {
  if (room.mode === 'island_duos') syncRoomTeams(room);
  return {
    id: room.id,
    name: room.name,
    mode: room.mode,
    hostId: room.hostId,
    started: room.started,
    members: room.memberIds.map((id) => {
      const c = clients.get(id);
      const p = persisted.profiles[id];
      return {
        playerId: id,
        displayName: c?.displayName ?? p?.displayName ?? 'Player',
        friendCode: c?.friendCode ?? p?.friendCode ?? 'PS1-0000',
        skinId: c?.skinId ?? p?.skinId ?? 'ramirez',
        platform: c?.platform ?? 'desktop',
        teamId: room.mode === 'island_duos' ? (room.teams[id] ?? 1) : undefined,
        online: !!c,
      };
    }),
  };
}

function serializeFriendsFor(playerId: string) {
  const prof = persisted.profiles[playerId];
  if (!prof) return { friends: [], incomingRequests: [], outgoingRequests: [] };
  const mapEntry = (id: string) => {
    const p = persisted.profiles[id];
    const c = clients.get(id);
    if (!p) return null;
    return {
      playerId: p.playerId,
      friendCode: p.friendCode,
      displayName: c?.displayName ?? p.displayName,
      skinId: c?.skinId ?? p.skinId,
      online: !!c,
      status: c?.status ?? 'offline',
      roomId: c?.roomId ?? null,
    };
  };
  return {
    friends: prof.friends.map(mapEntry).filter(Boolean),
    incomingRequests: prof.incomingRequests.map(mapEntry).filter(Boolean),
    outgoingRequests: prof.outgoingRequests.map(mapEntry).filter(Boolean),
  };
}

function broadcastAll(payload: unknown): void {
  const str = JSON.stringify(payload);
  for (const c of clients.values()) {
    if (c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(str);
    }
  }
}

function broadcastRoom(roomId: string, payload: unknown, excludePlayerId?: string): void {
  const room = rooms.get(roomId);
  if (!room) return;
  const str = JSON.stringify(payload);
  for (const id of room.memberIds) {
    if (id === excludePlayerId) continue;
    const c = clients.get(id);
    if (c && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(str);
    }
  }
}

function pushFriendsState(playerId: string): void {
  const c = clients.get(playerId);
  if (!c) return;
  safeSend(c.ws, { type: 'friends:state', ...serializeFriendsFor(playerId) });
}

function broadcastPresenceAndRooms(): void {
  broadcastAll({ type: 'online:list', players: serializeOnlineList() });
  broadcastAll({ type: 'rooms:list', rooms: Array.from(rooms.values()).map(serializeRoom) });
  for (const id of clients.keys()) {
    pushFriendsState(id);
  }
}

function leaveCurrentRoom(playerId: string): void {
  const client = clients.get(playerId);
  if (!client || !client.roomId) return;
  const roomId = client.roomId;
  const room = rooms.get(roomId);
  client.roomId = null;
  client.status = 'lobby';
  if (!room) return;

  room.memberIds = room.memberIds.filter((id) => id !== playerId);
  broadcastRoom(roomId, { type: 'peer:left', playerId, roomId });
  if (room.memberIds.length === 0) {
    rooms.delete(roomId);
  } else {
    if (room.hostId === playerId) {
      room.hostId = room.memberIds[0];
    }
    syncRoomTeams(room);
    broadcastRoom(roomId, { type: 'room:updated', room: serializeRoom(room) });
  }
}

function joinRoom(playerId: string, roomId: string): RoomState | null {
  const client = clients.get(playerId);
  const room = rooms.get(roomId.toUpperCase());
  if (!client || !room) return null;
  if (client.roomId === room.id) return room;
  leaveCurrentRoom(playerId);
  if (!room.memberIds.includes(playerId)) {
    room.memberIds.push(playerId);
  }
  syncRoomTeams(room);
  client.roomId = room.id;
  client.status = room.started ? roomStatusForMode(room.mode) : 'lobby';
  safeSend(client.ws, { type: 'room:joined', room: serializeRoom(room) });
  const existingBuilds = Object.values(room.builds);
  if (room.started && existingBuilds.length > 0) {
    safeSend(client.ws, { type: 'builds:snapshot', builds: existingBuilds });
  }
  broadcastRoom(room.id, { type: 'room:updated', room: serializeRoom(room) }, playerId);
  broadcastPresenceAndRooms();
  for (const id of room.memberIds) pushFriendsState(id);
  return room;
}

async function start(): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Direct download routes for compressed 1-file game archive (registered before express.static so headers apply)
  const publicDir = path.join(__dirname, 'public');
  const distDir = path.join(__dirname, 'dist');
  const sendGameZip = (_req: express.Request, res: express.Response) => {
    const candidates = [
      path.join(publicDir, 'fortnite-ps1-game.zip'),
      path.join(distDir, 'fortnite-ps1-game.zip'),
      path.join(__dirname, 'fortnite-ps1-game.zip'),
    ];
    const zipPath = candidates.find((p) => fs.existsSync(p));
    if (zipPath) {
      const stat = fs.statSync(zipPath);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="fortnite-ps1-complete-game.zip"');
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(zipPath);
    } else {
      res.status(404).type('text/plain').send('Archive not found. Run npm run pack first.');
    }
  };

  app.get('/fortnite-ps1-game.zip', sendGameZip);
  app.get('/api/download/game-zip', sendGameZip);

  // Static files in public directory (including models & standalone HTML)
  app.use(express.static(publicDir));

  app.get('/api/online/health', (_req, res) => {
    res.json({
      ok: true,
      onlineCount: clients.size,
      roomCount: rooms.size,
    });
  });

  app.get('/api/online/players', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const requesterId = typeof req.query.playerId === 'string' ? req.query.playerId : '';
    res.json({
      players: searchProfilesFor(q, requesterId),
      onlineCount: clients.size,
    });
  });

  if (isProd) {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    let activePlayerId: string | null = null;

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString());
      } catch {
        return;
      }
      const type = String(msg.type || '');

      if (type === 'ping') {
        safeSend(ws, { type: 'pong', ts: Date.now() });
        return;
      }

      if (type === 'profile:hello') {
        const pid = typeof msg.playerId === 'string' && msg.playerId.length >= 6
          ? msg.playerId.slice(0, 48)
          : `p_${randomCode(10)}`;
        const prof = ensureProfile(
          pid,
          typeof msg.friendCode === 'string' ? msg.friendCode : undefined,
          typeof msg.displayName === 'string' ? msg.displayName : undefined,
          typeof msg.skinId === 'string' ? msg.skinId : undefined
        );
        activePlayerId = prof.playerId;

        const existing = clients.get(prof.playerId);
        if (existing && existing.ws !== ws) {
          try {
            existing.ws.close();
          } catch {
            // ignore
          }
        }
        const status: PlayerStatus =
          msg.status === 'in_1v1' || msg.status === 'in_island' || msg.status === 'in_duos'
            ? msg.status
            : existing?.status ?? 'lobby';
        const platform = normalizePlatform(msg.platform ?? existing?.platform);
        clients.set(prof.playerId, {
          ws,
          playerId: prof.playerId,
          friendCode: prof.friendCode,
          displayName: prof.displayName,
          skinId: prof.skinId,
          platform,
          status,
          roomId: existing?.roomId ?? null,
          lastSeen: Date.now(),
        });

        safeSend(ws, {
          type: 'profile:welcome',
          profile: {
            playerId: prof.playerId,
            friendCode: prof.friendCode,
            displayName: prof.displayName,
            skinId: prof.skinId,
          },
          friends: serializeFriendsFor(prof.playerId),
          online: serializeOnlineList(),
          rooms: Array.from(rooms.values()).map(serializeRoom),
        });
        broadcastPresenceAndRooms();
        for (const fid of prof.friends) pushFriendsState(fid);
        return;
      }

      if (!activePlayerId) return;
      const client = clients.get(activePlayerId);
      const prof = persisted.profiles[activePlayerId];
      if (!client || !prof) return;
      client.lastSeen = Date.now();

      if (type === 'profile:update') {
        const clean = sanitizeName(msg.displayName);
        if (clean) {
          client.displayName = clean;
          prof.displayName = clean;
        }
        if (typeof msg.skinId === 'string' && msg.skinId) {
          client.skinId = msg.skinId;
          prof.skinId = msg.skinId;
        }
        if (msg.platform === 'mobile' || msg.platform === 'desktop') {
          client.platform = msg.platform;
        }
        if (msg.status === 'lobby' || msg.status === 'in_1v1' || msg.status === 'in_island' || msg.status === 'in_duos') {
          client.status = msg.status;
        }
        scheduleSave();
        if (client.roomId) {
          const rm = rooms.get(client.roomId);
          if (rm) {
            broadcastRoom(rm.id, { type: 'room:updated', room: serializeRoom(rm) });
          }
        }
        broadcastPresenceAndRooms();
        for (const fid of prof.friends) pushFriendsState(fid);
        return;
      }

      if (type === 'players:search') {
        const q = typeof msg.query === 'string' ? msg.query : '';
        safeSend(ws, {
          type: 'players:search:results',
          query: q,
          players: searchProfilesFor(q, activePlayerId),
        });
        return;
      }

      if (type === 'friend:cancel') {
        const targetId = String(msg.targetPlayerId || '');
        const target = persisted.profiles[targetId];
        prof.outgoingRequests = prof.outgoingRequests.filter((id) => id !== targetId);
        if (target) {
          target.incomingRequests = target.incomingRequests.filter((id) => id !== prof.playerId);
        }
        scheduleSave();
        pushFriendsState(prof.playerId);
        if (target) pushFriendsState(targetId);
        return;
      }

      if (type === 'friend:add') {
        let target: StoredProfile | undefined;
        if (typeof msg.targetPlayerId === 'string') {
          target = persisted.profiles[msg.targetPlayerId];
        } else if (typeof msg.friendCode === 'string') {
          target = findProfileByCode(msg.friendCode);
        }
        if (!target || target.playerId === prof.playerId) {
          safeSend(ws, { type: 'notice', level: 'error', text: 'No player found matching that name or code.' });
          return;
        }
        if (prof.friends.includes(target.playerId)) {
          safeSend(ws, { type: 'notice', level: 'info', text: `${target.displayName} is already your friend.` });
          return;
        }
        // Mutual request automatically accepts!
        if (prof.incomingRequests.includes(target.playerId)) {
          prof.incomingRequests = prof.incomingRequests.filter((id) => id !== target!.playerId);
          target.outgoingRequests = target.outgoingRequests.filter((id) => id !== prof.playerId);
          if (!prof.friends.includes(target.playerId)) prof.friends.push(target.playerId);
          if (!target.friends.includes(prof.playerId)) target.friends.push(prof.playerId);
          scheduleSave();
          pushFriendsState(prof.playerId);
          pushFriendsState(target.playerId);
          safeSend(ws, { type: 'notice', level: 'success', text: `You and ${target.displayName} are now friends!` });
          safeSend(clients.get(target.playerId)?.ws, {
            type: 'notice',
            level: 'success',
            text: `${prof.displayName} accepted your friend request!`,
          });
          return;
        }
        if (!prof.outgoingRequests.includes(target.playerId)) prof.outgoingRequests.push(target.playerId);
        if (!target.incomingRequests.includes(prof.playerId)) target.incomingRequests.push(prof.playerId);
        scheduleSave();
        pushFriendsState(prof.playerId);
        pushFriendsState(target.playerId);
        safeSend(ws, { type: 'notice', level: 'success', text: `Friend request sent to ${target.displayName}!` });
        safeSend(clients.get(target.playerId)?.ws, {
          type: 'notice',
          level: 'info',
          text: `${prof.displayName} sent you a friend request!`,
        });
        return;
      }

      if (type === 'friend:accept') {
        const senderId = String(msg.targetPlayerId || '');
        const sender = persisted.profiles[senderId];
        if (!sender) return;
        prof.incomingRequests = prof.incomingRequests.filter((id) => id !== senderId);
        sender.outgoingRequests = sender.outgoingRequests.filter((id) => id !== prof.playerId);
        if (!prof.friends.includes(senderId)) prof.friends.push(senderId);
        if (!sender.friends.includes(prof.playerId)) sender.friends.push(prof.playerId);
        scheduleSave();
        pushFriendsState(prof.playerId);
        pushFriendsState(senderId);
        safeSend(ws, { type: 'notice', level: 'success', text: `${sender.displayName} added to friends!` });
        safeSend(clients.get(senderId)?.ws, {
          type: 'notice',
          level: 'success',
          text: `${prof.displayName} accepted your friend request!`,
        });
        return;
      }

      if (type === 'friend:decline') {
        const senderId = String(msg.targetPlayerId || '');
        const sender = persisted.profiles[senderId];
        prof.incomingRequests = prof.incomingRequests.filter((id) => id !== senderId);
        if (sender) {
          sender.outgoingRequests = sender.outgoingRequests.filter((id) => id !== prof.playerId);
        }
        scheduleSave();
        pushFriendsState(prof.playerId);
        if (sender) pushFriendsState(senderId);
        return;
      }

      if (type === 'friend:remove') {
        const fid = String(msg.targetPlayerId || '');
        const friend = persisted.profiles[fid];
        prof.friends = prof.friends.filter((id) => id !== fid);
        if (friend) {
          friend.friends = friend.friends.filter((id) => id !== prof.playerId);
        }
        scheduleSave();
        pushFriendsState(prof.playerId);
        if (friend) pushFriendsState(fid);
        return;
      }

      if (type === 'room:create') {
        leaveCurrentRoom(activePlayerId);
        const mode = normalizeRoomMode(msg.mode);
        let id = randomCode(4);
        while (rooms.has(id)) id = randomCode(4);
        const room: RoomState = {
          id,
          name: `${client.displayName}'s ${roomLabelForMode(mode)}`,
          mode,
          hostId: activePlayerId,
          memberIds: [activePlayerId],
          started: !!msg.autoStart,
          createdAt: Date.now(),
          teams: {},
          builds: {},
        };
        syncRoomTeams(room);
        rooms.set(id, room);
        client.roomId = id;
        client.status = room.started ? roomStatusForMode(mode) : 'lobby';
        safeSend(ws, { type: 'room:joined', room: serializeRoom(room) });
        broadcastPresenceAndRooms();
        for (const fid of prof.friends) pushFriendsState(fid);
        return;
      }

      if (type === 'room:quick_join') {
        const pid = activePlayerId;
        const mode = normalizeRoomMode(msg.mode);
        const candidates = [...rooms.values()]
          .filter((r) => r.mode === mode && r.memberIds.length < 16 && !r.memberIds.includes(pid))
          .sort((a, b) => b.memberIds.length - a.memberIds.length);
        if (candidates.length > 0) {
          joinRoom(pid, candidates[0].id);
          return;
        }
        leaveCurrentRoom(activePlayerId);
        let id = randomCode(4);
        while (rooms.has(id)) id = randomCode(4);
        const room: RoomState = {
          id,
          name: `${client.displayName}'s ${roomLabelForMode(mode)}`,
          mode,
          hostId: activePlayerId,
          memberIds: [activePlayerId],
          started: true,
          createdAt: Date.now(),
          teams: {},
          builds: {},
        };
        syncRoomTeams(room);
        rooms.set(id, room);
        client.roomId = id;
        client.status = roomStatusForMode(mode);
        safeSend(ws, { type: 'room:joined', room: serializeRoom(room) });
        broadcastPresenceAndRooms();
        for (const fid of prof.friends) pushFriendsState(fid);
        return;
      }

      if (type === 'room:join') {
        const roomId = String(msg.roomId || '').trim().toUpperCase();
        const joined = joinRoom(activePlayerId, roomId);
        if (!joined) {
          safeSend(ws, { type: 'notice', level: 'error', text: `Room ${roomId} not found.` });
        }
        return;
      }

      if (type === 'room:leave') {
        leaveCurrentRoom(activePlayerId);
        safeSend(ws, { type: 'room:left' });
        broadcastPresenceAndRooms();
        for (const fid of prof.friends) pushFriendsState(fid);
        return;
      }

      if (type === 'room:start') {
        if (!client.roomId) return;
        const room = rooms.get(client.roomId);
        if (!room || room.hostId !== activePlayerId) return;
        room.started = true;
        broadcastRoom(room.id, { type: 'room:start', room: serializeRoom(room) });
        broadcastPresenceAndRooms();
        return;
      }

      if (type === 'friend:invite') {
        const targetId = String(msg.targetPlayerId || '');
        const targetClient = clients.get(targetId);
        if (!targetClient) {
          safeSend(ws, { type: 'notice', level: 'error', text: 'Friend is offline.' });
          return;
        }
        const mode = normalizeRoomMode(msg.mode);
        let room = client.roomId ? rooms.get(client.roomId) : undefined;
        if (!room || room.mode !== mode) {
          leaveCurrentRoom(activePlayerId);
          let id = randomCode(4);
          while (rooms.has(id)) id = randomCode(4);
          room = {
            id,
            name: `${client.displayName}'s ${mode === 'island_duos' ? 'Duos' : 'Squad'}`,
            mode,
            hostId: activePlayerId,
            memberIds: [activePlayerId],
            started: client.status !== 'lobby',
            createdAt: Date.now(),
            teams: {},
            builds: {},
          };
          syncRoomTeams(room);
          rooms.set(id, room);
          client.roomId = id;
          safeSend(ws, { type: 'room:joined', room: serializeRoom(room) });
          broadcastPresenceAndRooms();
        }
        safeSend(targetClient.ws, {
          type: 'friend:invite',
          invite: {
            fromId: client.playerId,
            fromName: client.displayName,
            fromSkin: client.skinId,
            roomId: room.id,
            mode: room.mode,
          },
        });
        safeSend(ws, { type: 'notice', level: 'success', text: `Invite sent to ${targetClient.displayName}!` });
        return;
      }

      // In-room realtime gameplay relays
      if (type === 'player:state' && client.roomId) {
        broadcastRoom(
          client.roomId,
          {
            type: 'peer:state',
            playerId: activePlayerId,
            displayName: client.displayName,
            state: msg.state,
          },
          activePlayerId
        );
        return;
      }

      if (type === 'player:fire' && client.roomId) {
        broadcastRoom(
          client.roomId,
          {
            type: 'peer:fire',
            playerId: activePlayerId,
            payload: msg.payload,
          },
          activePlayerId
        );
        return;
      }

      if (type === 'player:hit' && client.roomId) {
        const room = rooms.get(client.roomId);
        const targetId = String(msg.targetPlayerId || '');
        const dmg = Math.max(0, Math.min(250, Number(msg.damage) || 0));
        const targetClient = clients.get(targetId);
        // Server-authoritative friendly-fire block for online cross-play Duos
        if (
          room &&
          room.mode === 'island_duos' &&
          room.teams[activePlayerId] &&
          room.teams[activePlayerId] === room.teams[targetId]
        ) {
          return;
        }
        if (targetClient && targetClient.roomId === client.roomId && dmg > 0) {
          safeSend(targetClient.ws, {
            type: 'peer:hit',
            fromId: activePlayerId,
            fromName: client.displayName,
            damage: dmg,
            weaponName: String(msg.weaponName || 'Weapon').slice(0, 28),
            isHeadshot: !!msg.isHeadshot,
          });
        }
        return;
      }

      if (type === 'player:revive' && client.roomId) {
        const room = rooms.get(client.roomId);
        const targetId = String(msg.targetPlayerId || '');
        const targetClient = clients.get(targetId);
        if (
          room &&
          room.mode === 'island_duos' &&
          targetClient &&
          targetClient.roomId === client.roomId &&
          room.teams[activePlayerId] &&
          room.teams[activePlayerId] === room.teams[targetId]
        ) {
          safeSend(targetClient.ws, {
            type: 'peer:revive',
            fromId: activePlayerId,
            fromName: client.displayName,
            progress: Math.max(0, Math.min(1, Number(msg.progress) || 0)),
            completed: !!msg.completed,
          });
        }
        return;
      }

      if (type === 'player:reboot' && client.roomId) {
        const room = rooms.get(client.roomId);
        const targetId = String(msg.targetPlayerId || '');
        const targetClient = clients.get(targetId);
        if (
          room &&
          room.mode === 'island_duos' &&
          targetClient &&
          targetClient.roomId === client.roomId &&
          room.teams[activePlayerId] &&
          room.teams[activePlayerId] === room.teams[targetId]
        ) {
          safeSend(targetClient.ws, {
            type: 'peer:reboot',
            fromId: activePlayerId,
            fromName: client.displayName,
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            z: Number(msg.z) || 0,
          });
        }
        return;
      }

      if (type === 'player:build' && client.roomId) {
        const room = rooms.get(client.roomId);
        const placeObj = msg.place as { key?: string } | undefined;
        const bKey = typeof placeObj?.key === 'string' ? placeObj.key : '';
        const editState = typeof msg.editState === 'string' ? msg.editState : 'solid';
        if (room && bKey && Object.keys(room.builds).length < 600) {
          room.builds[bKey] = {
            key: bKey,
            place: msg.place,
            material: String(msg.material || 'wood'),
            editState,
            ownerId: activePlayerId,
          };
        }
        broadcastRoom(
          client.roomId,
          {
            type: 'peer:build',
            playerId: activePlayerId,
            place: msg.place,
            material: msg.material,
            editState,
          },
          activePlayerId
        );
        return;
      }

      if (type === 'player:build_edit' && client.roomId) {
        const bKey = String(msg.key || '');
        const editState = String(msg.editState || 'solid');
        const room = rooms.get(client.roomId);
        if (room && bKey && room.builds[bKey]) {
          room.builds[bKey].editState = editState;
        }
        broadcastRoom(
          client.roomId,
          {
            type: 'peer:build_edit',
            playerId: activePlayerId,
            key: bKey,
            editState,
          },
          activePlayerId
        );
        return;
      }

      if (type === 'player:build_destroy' && client.roomId) {
        const bKey = String(msg.key || '');
        const room = rooms.get(client.roomId);
        if (room && bKey && room.builds[bKey]) {
          delete room.builds[bKey];
        }
        broadcastRoom(
          client.roomId,
          {
            type: 'peer:build_destroy',
            playerId: activePlayerId,
            key: bKey,
          },
          activePlayerId
        );
        return;
      }

      if (type === 'builds:reset' && client.roomId) {
        const room = rooms.get(client.roomId);
        if (room) {
          room.builds = {};
        }
        broadcastRoom(client.roomId, { type: 'builds:reset', byId: activePlayerId }, activePlayerId);
        return;
      }

      if (type === 'player:kill' && client.roomId) {
        broadcastRoom(
          client.roomId,
          {
            type: 'peer:kill',
            killer: String(msg.killer || client.displayName).slice(0, 28),
            victim: String(msg.victim || 'Player').slice(0, 28),
            weapon: String(msg.weapon || 'Weapon').slice(0, 28),
          },
          activePlayerId
        );
        return;
      }

      if (type === 'player:chat') {
        const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 120) : '';
        if (!text) return;
        const payload = {
          type: 'chat:message',
          id: `m_${Date.now()}_${randomCode(4)}`,
          fromId: activePlayerId,
          fromName: client.displayName,
          text,
          roomId: client.roomId,
          ts: Date.now(),
        };
        if (client.roomId) {
          broadcastRoom(client.roomId, payload);
        } else {
          broadcastAll(payload);
        }
      }
    });

    ws.on('close', () => {
      if (!activePlayerId) return;
      const c = clients.get(activePlayerId);
      if (c && c.ws === ws) {
        const prof = persisted.profiles[activePlayerId];
        leaveCurrentRoom(activePlayerId);
        clients.delete(activePlayerId);
        broadcastPresenceAndRooms();
        if (prof) {
          for (const fid of prof.friends) pushFriendsState(fid);
        }
      }
    });
  });

  // Keep presence clean by reaping dead sockets every 30s
  const reaper = setInterval(() => {
    const now = Date.now();
    for (const [pid, c] of clients.entries()) {
      if (c.ws.readyState !== WebSocket.OPEN || now - c.lastSeen > 65000) {
        try {
          c.ws.terminate();
        } catch {
          // ignore
        }
        leaveCurrentRoom(pid);
        clients.delete(pid);
      }
    }
  }, 30000);
  reaper.unref?.();

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`PS1 Local Online Server listening on http://localhost:${PORT} (WS /ws)`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
