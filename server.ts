import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import { fileURLToPath } from 'url';
import { findBlockedWord } from './src/utils/chatModeration.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type OnlineGroupFormat = 'duo' | 'trio' | 'squad' | 'group';

function resolveGroupFormat(raw?: unknown): OnlineGroupFormat {
  if (raw === 'duo' || raw === 'trio' || raw === 'squad' || raw === 'group') return raw;
  return 'group';
}

function getMaxPlayersForFormat(format: OnlineGroupFormat): number {
  switch (format) {
    case 'duo': return 2;
    case 'trio': return 3;
    case 'squad': return 4;
    default: return 16;
  }
}

function resolveMaxPlayers(rawMax: unknown, format: OnlineGroupFormat): number {
  if (typeof rawMax === 'number' && Number.isFinite(rawMax)) {
    return Math.max(2, Math.min(50, Math.round(rawMax)));
  }
  return getMaxPlayersForFormat(format);
}

type ZoneSpeedSetting = 'relaxed' | 'normal' | 'fast' | 'turbo';
type GameSpeedSetting = 'normal' | 'fast' | 'turbo';
type LootDensitySetting = 'normal' | 'rich';

function resolveZoneSpeed(raw?: unknown): ZoneSpeedSetting {
  if (raw === 'relaxed' || raw === 'normal' || raw === 'fast' || raw === 'turbo') return raw;
  return 'normal';
}

function resolveGameSpeed(raw?: unknown): GameSpeedSetting {
  if (raw === 'normal' || raw === 'fast' || raw === 'turbo') return raw;
  return 'normal';
}

function resolveLootDensity(raw?: unknown): LootDensitySetting {
  if (raw === 'normal' || raw === 'rich') return raw;
  return 'normal';
}

function resolveStartingHearts(raw?: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(1, Math.min(3, Math.round(raw)));
  }
  return 1;
}

interface RoomChatMessage {
  id: string;
  senderId: string;
  name: string;
  color: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

interface OnlinePlayer {
  id: string;
  name: string;
  roomCode: string;
  color: string;
  skin: string;
  team?: string;
  x: number;
  y: number;
  angle: number;
  isBoosting: boolean;
  trail: { x: number; y: number }[];
  percentage: number;
  kills: number;
  lives: number;
  isAlive: boolean;
  speed?: number;
  invulnerable?: boolean;
  ping: number;
  ws: WebSocket;
  lastSeen: number;
  lastChatAt: number;
}

interface Room {
  code: string;
  hostId: string;
  mode: string;
  cityId: string;
  botCount: number;
  showCarRoads: boolean;
  region: string;
  groupFormat: OnlineGroupFormat;
  maxPlayers: number;
  customBannedWords: string[];
  chatHistory: RoomChatMessage[];
  started: boolean;
  matchSeed: number;
  matchStartTime: number;
  createdAt: number;
  players: Map<string, OnlinePlayer>;
  teamsZone: boolean;
  zoneTeams: boolean;
  zoneSpeed: ZoneSpeedSetting;
  gameSpeed: GameSpeedSetting;
  startingHearts: number;
  lootDensity: LootDensitySetting;
  onlineContinueAfterDeath: boolean;
}

const rooms = new Map<string, Room>();

function sanitizeWordsList(rawWords: unknown): string[] {
  if (!Array.isArray(rawWords)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const w of rawWords) {
    if (typeof w !== 'string') continue;
    const clean = w.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 30);
    if (clean.length >= 2 && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
      if (out.length >= 60) break;
    }
  }
  return out;
}

function getOrCreateRoom(
  code: string,
  hostId: string,
  mode: string = 'ffa',
  region: string = 'me',
  cityId: string = 'all',
  botCount: number = 50,
  showCarRoads: boolean = false,
  groupFormat: OnlineGroupFormat = 'group',
  initialBannedWords: string[] = [],
  requestedMaxPlayers?: number,
  teamsZone: boolean = false,
  zoneTeams: boolean = false,
  zoneSpeed: ZoneSpeedSetting = 'normal',
  gameSpeed: GameSpeedSetting = 'normal',
  startingHearts: number = 1,
  lootDensity: LootDensitySetting = 'normal',
  onlineContinueAfterDeath: boolean = true
): Room {
  let room = rooms.get(code);
  if (!room) {
    room = {
      code,
      hostId,
      mode,
      cityId,
      botCount,
      showCarRoads,
      region,
      groupFormat,
      maxPlayers: resolveMaxPlayers(requestedMaxPlayers, groupFormat),
      customBannedWords: sanitizeWordsList(initialBannedWords),
      chatHistory: [
        {
          id: 'sys_' + Date.now(),
          senderId: 'system',
          name: 'قوانين المجموعة',
          color: '#F59E0B',
          text: '📜 أهلاً بكم! قوانين المجموعة: ممنوع السب والشتم، واحترام جميع الأصدقاء واجب.',
          timestamp: Date.now(),
          isSystem: true
        }
      ],
      started: false,
      matchSeed: Math.floor(Math.random() * 2147483647) || 1,
      matchStartTime: Date.now(),
      createdAt: Date.now(),
      players: new Map(),
      teamsZone,
      zoneTeams,
      zoneSpeed,
      gameSpeed,
      startingHearts,
      lootDensity,
      onlineContinueAfterDeath
    };
    rooms.set(code, room);
  }
  return room;
}

function serializeRoomState(room: Room) {
  return {
    type: 'room_state',
    roomCode: room.code,
    hostId: room.hostId,
    mode: room.mode,
    cityId: room.cityId,
    botCount: room.botCount,
    showCarRoads: room.showCarRoads,
    region: room.region,
    groupFormat: room.groupFormat,
    maxPlayers: room.maxPlayers,
    customBannedWords: room.customBannedWords,
    chatHistory: room.chatHistory.slice(-50),
    started: room.started,
    teamsZone: room.teamsZone,
    zoneTeams: room.zoneTeams,
    zoneSpeed: room.zoneSpeed,
    gameSpeed: room.gameSpeed,
    startingHearts: room.startingHearts,
    lootDensity: room.lootDensity,
    onlineContinueAfterDeath: room.onlineContinueAfterDeath,
    players: Array.from(room.players.values()).map(p => ({
      id: p.id,
      name: p.name,
      color: p.color,
      skin: p.skin,
      team: p.team,
      isAlive: p.isAlive,
      x: p.x,
      y: p.y,
      angle: p.angle,
      percentage: p.percentage,
      kills: p.kills,
      lives: p.lives,
      speed: p.speed,
      invulnerable: p.invulnerable,
      isHost: p.id === room.hostId
    }))
  };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const server = createServer(app);
  const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });
  server.on('upgrade', (request, socket, head) => {
    if (request.url === '/ws' || request.url?.startsWith('/ws?')) {
      const netSock = socket as unknown as { setNoDelay?: (noDelay?: boolean) => void; setKeepAlive?: (enable?: boolean, initialDelay?: number) => void };
      netSock.setNoDelay?.(true);
      netSock.setKeepAlive?.(true, 10000);
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  // API endpoints
  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/api/online/status', (_req, res) => {
    let activeClients = 0;
    rooms.forEach(r => {
      activeClients += r.players.size;
    });

    res.json({
      onlinePlayers: activeClients,
      regions: [
        { id: 'me', name: 'الشرق الأوسط (Riyadh)', ping: 22, flag: '🇸🇦' },
        { id: 'eu', name: 'أوروبا (Frankfurt)', ping: 68, flag: '🇪🇺' },
        { id: 'na', name: 'أمريكا (Virginia)', ping: 145, flag: '🇺🇸' }
      ],
      activeRoomsCount: rooms.size
    });
  });

  app.get('/api/online/rooms', (_req, res) => {
    const list: {
      code: string;
      playerCount: number;
      maxPlayers: number;
      groupFormat: OnlineGroupFormat;
      mode: string;
      cityId: string;
      region: string;
      started: boolean;
    }[] = [];
    rooms.forEach((r, code) => {
      if (r.players.size > 0) {
        list.push({
          code,
          playerCount: r.players.size,
          maxPlayers: r.maxPlayers,
          groupFormat: r.groupFormat,
          mode: r.mode,
          cityId: r.cityId,
          region: r.region,
          started: r.started
        });
      }
    });
    res.json(list);
  });

  function removePlayerFromCurrentRoom(playerId: string, roomCode: string) {
    if (!roomCode) return;
    const room = rooms.get(roomCode);
    if (!room) return;
    if (!room.players.has(playerId)) return;

    room.players.delete(playerId);
    broadcastToRoom(room, {
      type: 'player_left',
      id: playerId
    });

    if (room.players.size === 0) {
      rooms.delete(roomCode);
      return;
    }

    if (room.hostId === playerId) {
      const nextHost = room.players.keys().next().value;
      if (nextHost) {
        room.hostId = nextHost;
        broadcastToRoom(room, { type: 'host_changed', hostId: room.hostId });
      }
    }
    broadcastToRoom(room, serializeRoomState(room));
  }

  // WebSocket real-time multiplayer connections
  wss.on('connection', (ws, req) => {
    const netSock = req?.socket as unknown as { setNoDelay?: (noDelay?: boolean) => void } | undefined;
    netSock?.setNoDelay?.(true);
    const playerId = 'p_' + Math.random().toString(36).substring(2, 9);
    let currentRoomCode = '';

    ws.on('message', (messageRaw) => {
      try {
        const msg = JSON.parse(messageRaw.toString());

        if (msg.type === 'join_room') {
          const nextCode = String(msg.roomCode || 'SAUDI-1').toUpperCase().trim().slice(0, 20) || 'SAUDI-1';
          if (currentRoomCode && currentRoomCode !== nextCode) {
            removePlayerFromCurrentRoom(playerId, currentRoomCode);
          }

          const requestedFormat = resolveGroupFormat(msg.groupFormat);
          const room = getOrCreateRoom(
            nextCode,
            playerId,
            msg.mode || 'ffa',
            msg.region || 'me',
            msg.cityId || 'all',
            typeof msg.botCount === 'number' ? msg.botCount : 50,
            Boolean(msg.showCarRoads),
            requestedFormat,
            sanitizeWordsList(msg.customBannedWords),
            typeof msg.maxPlayers === 'number' ? msg.maxPlayers : undefined,
            Boolean(msg.teamsZone),
            Boolean(msg.zoneTeams),
            resolveZoneSpeed(msg.zoneSpeed),
            resolveGameSpeed(msg.gameSpeed),
            resolveStartingHearts(msg.startingHearts),
            resolveLootDensity(msg.lootDensity),
            typeof msg.onlineContinueAfterDeath === 'boolean' ? msg.onlineContinueAfterDeath : true
          );

          const wasAlreadyInRoom = room.players.has(playerId);
          if (!wasAlreadyInRoom && room.players.size >= room.maxPlayers) {
            ws.send(JSON.stringify({
              type: 'room_error',
              code: 'ROOM_FULL',
              message: `المجموعة "${nextCode}" مكتملة (${room.players.size}/${room.maxPlayers})!`
            }));
            return;
          }

          currentRoomCode = nextCode;
          const prevPlayer = room.players.get(playerId);
          const newPlayer: OnlinePlayer = {
            id: playerId,
            name: String(msg.name || prevPlayer?.name || 'لاعب أونلاين').replace(/[\u0000-\u001F\u007F]/g, '').slice(0, 18),
            roomCode: currentRoomCode,
            color: msg.color || prevPlayer?.color || '#2563EB',
            skin: msg.skin || prevPlayer?.skin || 'classic',
            team: msg.team ?? prevPlayer?.team,
            x: typeof msg.x === 'number' ? msg.x : (prevPlayer?.x ?? 6000),
            y: typeof msg.y === 'number' ? msg.y : (prevPlayer?.y ?? 6000),
            angle: typeof msg.angle === 'number' ? msg.angle : (prevPlayer?.angle ?? 0),
            isBoosting: false,
            trail: [],
            percentage: 0,
            kills: 0,
            lives: typeof msg.lives === 'number' ? msg.lives : (prevPlayer?.lives ?? 1),
            isAlive: true,
            ping: 24,
            ws,
            lastSeen: Date.now(),
            lastChatAt: prevPlayer?.lastChatAt ?? 0
          };
          room.players.set(playerId, newPlayer);

          // Reply with join confirmation + existing players in room
          ws.send(JSON.stringify({
            type: 'joined_room',
            playerId,
            roomCode: currentRoomCode,
            hostId: room.hostId,
            started: room.started,
            totalInRoom: room.players.size
          }));

          // Broadcast updated full room state to all peers in room
          broadcastToRoom(room, serializeRoomState(room));

          // Broadcast join notification to peers
          broadcastToRoom(room, {
            type: wasAlreadyInRoom ? 'remote_update' : 'player_joined',
            ...(wasAlreadyInRoom
              ? {
                  id: playerId,
                  name: newPlayer.name,
                  color: newPlayer.color,
                  skin: newPlayer.skin,
                  team: newPlayer.team,
                  x: newPlayer.x,
                  y: newPlayer.y,
                  angle: newPlayer.angle,
                  isBoosting: false,
                  trail: [],
                  percentage: 0,
                  kills: 0,
                  lives: newPlayer.lives,
                  isAlive: true
                }
              : {
                  player: {
                    id: playerId,
                    name: newPlayer.name,
                    color: newPlayer.color,
                    skin: newPlayer.skin,
                    team: newPlayer.team,
                    x: newPlayer.x,
                    y: newPlayer.y,
                    angle: newPlayer.angle,
                    lives: newPlayer.lives,
                    isAlive: newPlayer.isAlive
                  }
                })
          }, playerId);

          // Only trigger match_started on join_room for genuine new/late joiners (never re-trigger existing peers)
          if (room.started && !wasAlreadyInRoom) {
            ws.send(JSON.stringify({
              type: 'match_started',
              roomCode: room.code,
              hostId: room.hostId,
              mode: room.mode,
              cityId: room.cityId,
              botCount: room.botCount,
              showCarRoads: room.showCarRoads,
              groupFormat: room.groupFormat,
              teamsZone: room.teamsZone,
              zoneTeams: room.zoneTeams,
              zoneSpeed: room.zoneSpeed,
              gameSpeed: room.gameSpeed,
              startingHearts: room.startingHearts,
              lootDensity: room.lootDensity,
              onlineContinueAfterDeath: room.onlineContinueAfterDeath,
              matchSeed: room.matchSeed,
              matchStartTime: room.matchStartTime,
              serverNow: Date.now(),
              players: serializeRoomState(room).players
            }));
            const hostPlayer = room.players.get(room.hostId);
            if (hostPlayer && hostPlayer.id !== playerId && hostPlayer.ws.readyState === WebSocket.OPEN) {
              hostPlayer.ws.send(JSON.stringify({ type: 'request_full_sync', targetId: playerId }));
            }
          }

        } else if (msg.type === 'leave_room') {
          removePlayerFromCurrentRoom(playerId, currentRoomCode);
          currentRoomCode = '';

        } else if (msg.type === 'update_lobby_player') {
          const room = rooms.get(currentRoomCode);
          const p = room?.players.get(playerId);
          if (room && p) {
            if (typeof msg.name === 'string') p.name = msg.name.slice(0, 18) || p.name;
            if (typeof msg.color === 'string') p.color = msg.color;
            if (typeof msg.skin === 'string') p.skin = msg.skin;
            if (msg.team !== undefined) p.team = msg.team;
            p.lastSeen = Date.now();
            broadcastToRoom(room, serializeRoomState(room));
          }

        } else if (msg.type === 'update_room_settings') {
          const room = rooms.get(currentRoomCode);
          if (room && room.hostId === playerId) {
            if (typeof msg.mode === 'string') room.mode = msg.mode;
            if (typeof msg.cityId === 'string') room.cityId = msg.cityId;
            if (typeof msg.botCount === 'number') room.botCount = Math.max(0, Math.min(1000, msg.botCount));
            if (typeof msg.showCarRoads === 'boolean') room.showCarRoads = msg.showCarRoads;
            if (typeof msg.teamsZone === 'boolean') room.teamsZone = msg.teamsZone;
            if (typeof msg.zoneTeams === 'boolean') room.zoneTeams = msg.zoneTeams;
            if (msg.zoneSpeed !== undefined) room.zoneSpeed = resolveZoneSpeed(msg.zoneSpeed);
            if (msg.gameSpeed !== undefined) room.gameSpeed = resolveGameSpeed(msg.gameSpeed);
            if (msg.startingHearts !== undefined) room.startingHearts = resolveStartingHearts(msg.startingHearts);
            if (msg.lootDensity !== undefined) room.lootDensity = resolveLootDensity(msg.lootDensity);
            if (typeof msg.onlineContinueAfterDeath === 'boolean') room.onlineContinueAfterDeath = msg.onlineContinueAfterDeath;
            if (msg.groupFormat !== undefined || typeof msg.maxPlayers === 'number') {
              const fmt = msg.groupFormat !== undefined ? resolveGroupFormat(msg.groupFormat) : room.groupFormat;
              const targetMax = resolveMaxPlayers(msg.maxPlayers, fmt);
              if (targetMax >= room.players.size) {
                room.groupFormat = fmt;
                room.maxPlayers = targetMax;
              }
            }
            broadcastToRoom(room, serializeRoomState(room));
          }

        } else if (msg.type === 'update_banned_words') {
          const room = rooms.get(currentRoomCode);
          if (room && room.hostId === playerId) {
            room.customBannedWords = sanitizeWordsList(msg.words);
            const sysMsg: RoomChatMessage = {
              id: 'sys_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
              senderId: 'system',
              name: 'قوانين المجموعة',
              color: '#F59E0B',
              text: `🛡️ تم تحديث قائمة الكلمات الممنوعة (${room.customBannedWords.length} كلمة مضافة).`,
              timestamp: Date.now(),
              isSystem: true
            };
            room.chatHistory.push(sysMsg);
            if (room.chatHistory.length > 50) room.chatHistory.shift();
            broadcastToRoom(room, { type: 'chat_message', message: sysMsg });
            broadcastToRoom(room, serializeRoomState(room));
          }

        } else if (msg.type === 'return_to_lobby') {
          // Keep the room and all players preserved after match ends until someone explicitly leaves
          const room = rooms.get(currentRoomCode);
          if (room) {
            const p = room.players.get(playerId);
            if (p) {
              p.isAlive = true;
              p.trail = [];
              p.lastSeen = Date.now();
            }
            if (room.hostId === playerId) {
              room.started = false;
              room.players.forEach(rp => {
                rp.isAlive = true;
                rp.kills = 0;
                rp.percentage = 0;
                rp.trail = [];
              });
            }
            broadcastToRoom(room, serializeRoomState(room));
          }

        } else if (msg.type === 'start_match') {
          const room = rooms.get(currentRoomCode);
          if (room) {
            // Host (or single player) starts the room match for everyone
            if (room.hostId === playerId || room.players.size === 1) {
              if (typeof msg.mode === 'string') room.mode = msg.mode;
              if (typeof msg.cityId === 'string') room.cityId = msg.cityId;
              if (typeof msg.botCount === 'number') room.botCount = Math.max(0, Math.min(1000, msg.botCount));
              if (typeof msg.showCarRoads === 'boolean') room.showCarRoads = msg.showCarRoads;
              if (typeof msg.teamsZone === 'boolean') room.teamsZone = msg.teamsZone;
              if (typeof msg.zoneTeams === 'boolean') room.zoneTeams = msg.zoneTeams;
              if (msg.zoneSpeed !== undefined) room.zoneSpeed = resolveZoneSpeed(msg.zoneSpeed);
              if (msg.gameSpeed !== undefined) room.gameSpeed = resolveGameSpeed(msg.gameSpeed);
              if (msg.startingHearts !== undefined) room.startingHearts = resolveStartingHearts(msg.startingHearts);
              if (msg.lootDensity !== undefined) room.lootDensity = resolveLootDensity(msg.lootDensity);
              if (typeof msg.onlineContinueAfterDeath === 'boolean') room.onlineContinueAfterDeath = msg.onlineContinueAfterDeath;
              if (msg.groupFormat !== undefined || typeof msg.maxPlayers === 'number') {
                const fmt = msg.groupFormat !== undefined ? resolveGroupFormat(msg.groupFormat) : room.groupFormat;
                const targetMax = resolveMaxPlayers(msg.maxPlayers, fmt);
                if (targetMax >= room.players.size) {
                  room.groupFormat = fmt;
                  room.maxPlayers = targetMax;
                }
              }
              room.started = true;
              room.matchSeed = Math.floor(Math.random() * 2147483647) || 1;
              room.matchStartTime = Date.now();
              room.players.forEach(p => {
                p.isAlive = true;
                p.kills = 0;
                p.percentage = 0;
                p.trail = [];
                p.invulnerable = false;
              });
              broadcastToRoom(room, {
                type: 'match_started',
                roomCode: room.code,
                hostId: room.hostId,
                mode: room.mode,
                cityId: room.cityId,
                botCount: room.botCount,
                showCarRoads: room.showCarRoads,
                groupFormat: room.groupFormat,
                teamsZone: room.teamsZone,
                zoneTeams: room.zoneTeams,
                zoneSpeed: room.zoneSpeed,
                gameSpeed: room.gameSpeed,
                startingHearts: room.startingHearts,
                lootDensity: room.lootDensity,
                onlineContinueAfterDeath: room.onlineContinueAfterDeath,
                matchSeed: room.matchSeed,
                matchStartTime: room.matchStartTime,
                serverNow: room.matchStartTime,
                players: serializeRoomState(room).players
              });
            }
          }

        } else if (msg.type === 'client_ready') {
          const room = rooms.get(currentRoomCode);
          if (room && room.started && room.hostId !== playerId) {
            const hostPlayer = room.players.get(room.hostId);
            if (hostPlayer && hostPlayer.ws.readyState === WebSocket.OPEN) {
              hostPlayer.ws.send(JSON.stringify({ type: 'request_full_sync', targetId: playerId }));
            }
          }

        } else if (msg.type === 'full_sync_snapshot') {
          const room = rooms.get(currentRoomCode);
          if (room && room.hostId === playerId) {
            const targetId = String(msg.targetId || '');
            const payload = { ...msg, type: 'full_sync_snapshot', serverNow: Date.now() };
            if (targetId) {
              const target = room.players.get(targetId);
              if (target && target.ws.readyState === WebSocket.OPEN) {
                target.ws.send(JSON.stringify(payload));
              }
            } else {
              broadcastToRoom(room, payload, playerId);
            }
          }

        } else if (msg.type === 'update_pos') {
          const room = rooms.get(currentRoomCode);
          if (room) {
            const p = room.players.get(playerId);
            if (p) {
              p.x = msg.x;
              p.y = msg.y;
              p.angle = msg.angle;
              p.isBoosting = Boolean(msg.isBoosting);
              p.trail = Array.isArray(msg.trail) ? msg.trail : [];
              if (typeof msg.percentage === 'number') p.percentage = msg.percentage;
              if (typeof msg.kills === 'number') p.kills = msg.kills;
              if (typeof msg.lives === 'number') p.lives = msg.lives;
              if (typeof msg.speed === 'number') p.speed = msg.speed;
              if (msg.invulnerable !== undefined) p.invulnerable = Boolean(msg.invulnerable);
              if (msg.isAlive !== undefined) p.isAlive = Boolean(msg.isAlive);
              if (typeof msg.color === 'string') p.color = msg.color;
              if (typeof msg.skin === 'string') p.skin = msg.skin;
              if (typeof msg.name === 'string') p.name = msg.name;
              if (msg.team !== undefined) p.team = msg.team;
              p.lastSeen = Date.now();

              // Broadcast lean delta update to other peers in room
              broadcastToRoom(room, {
                type: 'remote_update',
                id: playerId,
                ...(typeof msg.name === 'string' ? { name: p.name } : {}),
                ...(typeof msg.color === 'string' ? { color: p.color } : {}),
                ...(typeof msg.skin === 'string' ? { skin: p.skin } : {}),
                ...(msg.team !== undefined ? { team: p.team } : {}),
                x: p.x,
                y: p.y,
                angle: p.angle,
                speed: p.speed,
                isBoosting: p.isBoosting,
                invulnerable: p.invulnerable,
                slowed: Boolean(msg.slowed),
                abilityActive: Boolean(msg.abilityActive),
                trail: p.trail,
                percentage: p.percentage,
                kills: p.kills,
                lives: p.lives,
                isAlive: p.isAlive
              }, playerId);
            }
          }

        } else if (msg.type === 'capture_area') {
          const room = rooms.get(currentRoomCode);
          if (room) {
            const p = room.players.get(playerId);
            if (p) p.lastSeen = Date.now();
            broadcastToRoom(room, {
              type: 'remote_capture',
              id: playerId,
              kind: msg.kind,
              cx: msg.cx,
              cy: msg.cy,
              r: msg.r,
              poly: msg.poly,
              color: msg.color,
              team: msg.team
            }, playerId);
          }

        } else if (msg.type === 'bots_sync') {
          const room = rooms.get(currentRoomCode);
          if (room && room.hostId === playerId && Array.isArray(msg.bots)) {
            broadcastToRoom(room, {
              type: 'remote_bots_sync',
              bots: msg.bots,
              tick: msg.tick
            }, playerId);
          }

        } else if (msg.type === 'bot_captures') {
          const room = rooms.get(currentRoomCode);
          if (room && room.hostId === playerId && Array.isArray(msg.captures)) {
            broadcastToRoom(room, {
              type: 'remote_bot_captures',
              captures: msg.captures
            }, playerId);
          }

        } else if (msg.type === 'bot_hit') {
          const room = rooms.get(currentRoomCode);
          const hostPlayer = room?.players.get(room.hostId);
          const attacker = room?.players.get(playerId);
          if (room && hostPlayer && hostPlayer.ws.readyState === WebSocket.OPEN) {
            hostPlayer.ws.send(JSON.stringify({
              type: 'remote_bot_hit',
              botId: msg.botId,
              attackerOnlineId: playerId,
              attackerName: attacker?.name || msg.killerName || 'لاعب',
              attackerColor: attacker?.color || msg.killerColor || '#EF4444'
            }));
          }

        } else if (msg.type === 'bot_eliminated') {
          const room = rooms.get(currentRoomCode);
          if (room && room.hostId === playerId) {
            broadcastToRoom(room, {
              type: 'remote_bot_eliminated',
              botId: msg.botId,
              killerId: msg.killerId,
              killerOnlineId: msg.killerOnlineId,
              killerName: msg.killerName,
              killerColor: msg.killerColor,
              reason: msg.reason || 'cut'
            }, playerId);
          }

        } else if (msg.type === 'bot_respawned') {
          const room = rooms.get(currentRoomCode);
          if (room && room.hostId === playerId && msg.bot) {
            broadcastToRoom(room, {
              type: 'remote_bot_respawned',
              bot: msg.bot
            }, playerId);
          }

        } else if (msg.type === 'pickup_spawn') {
          const room = rooms.get(currentRoomCode);
          if (room && room.hostId === playerId) {
            broadcastToRoom(room, {
              type: 'remote_pickup_spawn',
              kind: msg.kind,
              items: msg.items
            }, playerId);
          }

        } else if (msg.type === 'pickup_collect') {
          const room = rooms.get(currentRoomCode);
          if (room) {
            broadcastToRoom(room, {
              type: 'remote_pickup_collect',
              kind: msg.kind,
              id: msg.id
            }, playerId);
          }

        } else if (msg.type === 'use_ability') {
          const room = rooms.get(currentRoomCode);
          if (room) {
            broadcastToRoom(room, {
              type: 'remote_ability',
              id: playerId,
              abilityKind: msg.abilityKind,
              x: msg.x,
              y: msg.y,
              angle: msg.angle,
              powerMult: msg.powerMult,
              blastMult: msg.blastMult,
              abilityLevel: msg.abilityLevel,
              color: msg.color,
              team: msg.team
            }, playerId);
          }

        } else if (msg.type === 'player_hit') {
          const room = rooms.get(currentRoomCode);
          const target = room?.players.get(String(msg.targetOnlineId || ''));
          if (room && target && target.isAlive && target.ws.readyState === WebSocket.OPEN) {
            const attacker = room.players.get(playerId);
            target.ws.send(JSON.stringify({
              type: 'remote_hit',
              attackerId: msg.isBotKiller ? 'bot' : playerId,
              attackerName: msg.isBotKiller ? (msg.killerName || 'روبوت') : (attacker?.name || msg.killerName || 'لاعب'),
              attackerColor: msg.isBotKiller ? (msg.killerColor || '#EF4444') : (attacker?.color || msg.killerColor || '#EF4444'),
              reason: msg.reason || 'cut'
            }));
          }

        } else if (msg.type === 'player_eliminated') {
          const room = rooms.get(currentRoomCode);
          const p = room?.players.get(playerId);
          if (room && p) {
            p.isAlive = false;
            p.trail = [];
            broadcastToRoom(room, {
              type: 'remote_eliminated',
              id: playerId,
              killerId: msg.killerId,
              killerOnlineId: msg.killerOnlineId,
              killerName: msg.killerName,
              killerColor: msg.killerColor,
              reason: msg.reason || 'cut'
            }, playerId);
          }

        } else if (msg.type === 'bed_broken' && msg.team) {
          const room = rooms.get(currentRoomCode);
          if (room) {
            broadcastToRoom(room, {
              type: 'remote_bed_broken',
              team: msg.team,
              killerId: playerId,
              killerName: msg.killerName || 'منافس',
              killerTeam: msg.killerTeam
            }, playerId);
          }

        } else if (msg.type === 'round_ended') {
          const room = rooms.get(currentRoomCode);
          if (room && room.hostId === playerId) {
            broadcastToRoom(room, {
              type: 'round_ended',
              reason: msg.reason,
              winningTeam: msg.winningTeam,
              winnerName: msg.winnerName,
              winnerOnlineId: msg.winnerOnlineId,
              isZoneTeams: Boolean(msg.isZoneTeams),
              survivalWave: msg.survivalWave,
              allHumansOut: Boolean(msg.allHumansOut)
            }, playerId);
          }

        } else if (msg.type === 'emote') {
          const room = rooms.get(currentRoomCode);
          if (room) {
            broadcastToRoom(room, {
              type: 'remote_emote',
              id: playerId,
              emote: msg.emote,
              x: msg.x,
              y: msg.y
            });
          }

        } else if (msg.type === 'chat') {
          const room = rooms.get(currentRoomCode);
          const sender = room?.players.get(playerId);
          if (room && sender) {
            const now = Date.now();
            sender.lastSeen = now;
            if (now - sender.lastChatAt < 600) {
              ws.send(JSON.stringify({
                type: 'chat_rejected',
                reason: '⏳ الرجاء الانتظار لحظة قبل إرسال رسالة أخرى.'
              }));
              return;
            }
            const cleanText = String(msg.text ?? '')
              .replace(/[\u0000-\u001F\u007F]/g, '')
              .trim()
              .slice(0, 200);
            if (!cleanText) return;

            const blockedWord = findBlockedWord(cleanText, room.customBannedWords);
            if (blockedWord) {
              ws.send(JSON.stringify({
                type: 'chat_rejected',
                reason: '🚫 تم منع الرسالة: ممنوع السب أو استخدام الكلمات الممنوعة! التزم بقوانين المجموعة.'
              }));
              return;
            }

            sender.lastChatAt = now;
            const chatMsg: RoomChatMessage = {
              id: 'msg_' + now + '_' + Math.random().toString(36).slice(2, 7),
              senderId: playerId,
              name: sender.name,
              color: sender.color,
              text: cleanText,
              timestamp: now
            };
            room.chatHistory.push(chatMsg);
            if (room.chatHistory.length > 50) {
              room.chatHistory.shift();
            }
            broadcastToRoom(room, {
              type: 'chat_message',
              message: chatMsg
            });
          }

        } else if (msg.type === 'ping') {
          const room = rooms.get(currentRoomCode);
          const p = room?.players.get(playerId);
          if (p) p.lastSeen = Date.now();
          ws.send(JSON.stringify({ type: 'pong', time: msg.time, srv: Date.now() }));
        }

      } catch {
        // Ignore malformed payloads
      }
    });

    ws.on('close', () => {
      removePlayerFromCurrentRoom(playerId, currentRoomCode);
      currentRoomCode = '';
    });
  });

  function broadcastToRoom(room: Room, data: unknown, excludeId?: string) {
    const raw = JSON.stringify(data);
    room.players.forEach((p, pId) => {
      if (pId !== excludeId && p.ws.readyState === WebSocket.OPEN) {
        p.ws.send(raw);
      }
    });
  }

  // Periodic heartbeat cleanup
  setInterval(() => {
    const now = Date.now();
    rooms.forEach((r, code) => {
      let changed = false;
      r.players.forEach((p, pId) => {
        if (now - p.lastSeen > 120000 || p.ws.readyState !== WebSocket.OPEN) {
          r.players.delete(pId);
          changed = true;
          broadcastToRoom(r, { type: 'player_left', id: pId });
        }
      });
      if (r.players.size === 0) {
        rooms.delete(code);
      } else if (changed) {
        if (!r.players.has(r.hostId)) {
          const nextHost = r.players.keys().next().value;
          if (nextHost) {
            r.hostId = nextHost;
            broadcastToRoom(r, { type: 'host_changed', hostId: r.hostId });
          }
        }
        broadcastToRoom(r, serializeRoomState(r));
      }
    });
  }, 15000);

  // Mount Vite or serve static files
  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const hmrEnabled = process.env.DISABLE_HMR !== 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrEnabled ? { server } : false
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Server running on port ${port}`);
  });
}

startServer();
