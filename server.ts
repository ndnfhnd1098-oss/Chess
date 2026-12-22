import 'dotenv/config';
import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { Chess } from 'chess.js';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// --- Gemini AI Client (Server-Side Only) ---
const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// --- Persistent JSON Database ---
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

interface StoredPlayer {
  id: string;
  name: string;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  country: string;
  isBotMaster?: boolean;
  updatedAt: number;
}

interface StoredTournament {
  id: string;
  name: string;
  nameAr: string;
  timeControlId: string;
  maxPlayers: number;
  status: 'upcoming' | 'live' | 'completed';
  joinedPlayerIds: string[];
  startsInLabel: string;
  startsInLabelAr: string;
}

interface StoredSharedGame {
  id: string;
  game: Record<string, unknown>;
  createdAt: number;
}

interface DbShape {
  players: Record<string, StoredPlayer>;
  friends: Record<string, string[]>;
  tournaments: StoredTournament[];
  sharedGames: Record<string, StoredSharedGame>;
}

const DEFAULT_DB: DbShape = {
  players: {
    'gm-amira': { id: 'gm-amira', name: 'Amira Hassan', elo: 2485, wins: 194, losses: 41, draws: 38, country: 'EG', isBotMaster: true, updatedAt: Date.now() },
    'gm-lukas': { id: 'gm-lukas', name: 'Lukas Berg', elo: 2390, wins: 162, losses: 48, draws: 29, country: 'DE', isBotMaster: true, updatedAt: Date.now() },
    'gm-omar': { id: 'gm-omar', name: 'Omar Al-Mansoor', elo: 2275, wins: 148, losses: 53, draws: 24, country: 'SA', isBotMaster: true, updatedAt: Date.now() },
    'gm-hana': { id: 'gm-hana', name: 'Hana Sato', elo: 2140, wins: 121, losses: 49, draws: 22, country: 'JP', isBotMaster: true, updatedAt: Date.now() },
    'gm-mateo': { id: 'gm-mateo', name: 'Mateo Silva', elo: 1980, wins: 95, losses: 54, draws: 19, country: 'BR', isBotMaster: true, updatedAt: Date.now() },
    'gm-youssef': { id: 'gm-youssef', name: 'Youssef Karim', elo: 1840, wins: 82, losses: 47, draws: 16, country: 'MA', isBotMaster: true, updatedAt: Date.now() },
    'gm-claire': { id: 'gm-claire', name: 'Claire Dubois', elo: 1690, wins: 67, losses: 45, draws: 12, country: 'FR', isBotMaster: true, updatedAt: Date.now() },
    'gm-samir': { id: 'gm-samir', name: 'Samir Nabil', elo: 1520, wins: 54, losses: 42, draws: 11, country: 'JO', isBotMaster: true, updatedAt: Date.now() },
  },
  friends: {},
  tournaments: [
    {
      id: 't-blitz-arena',
      name: 'Friday Night Blitz Arena',
      nameAr: 'بطولة الخاطف الأسبوعية',
      timeControlId: 'blitz-3-2',
      maxPlayers: 32,
      status: 'live',
      joinedPlayerIds: ['gm-amira', 'gm-omar', 'gm-hana', 'gm-mateo'],
      startsInLabel: 'Live now · 1h 40m left',
      startsInLabelAr: 'مباشر الآن · متبقي 1 س 40 د',
    },
    {
      id: 't-rapid-open',
      name: 'Open Rapid Cup',
      nameAr: 'كأس الشطرنج السريع المفتوح',
      timeControlId: 'rapid-10-0',
      maxPlayers: 64,
      status: 'upcoming',
      joinedPlayerIds: ['gm-lukas', 'gm-youssef', 'gm-claire'],
      startsInLabel: 'Starts in 45 min',
      startsInLabelAr: 'تبدأ خلال 45 دقيقة',
    },
    {
      id: 't-bullet-sprint',
      name: 'Midnight Bullet Sprint',
      nameAr: 'سباق البوليت السريع',
      timeControlId: 'bullet-1-0',
      maxPlayers: 24,
      status: 'upcoming',
      joinedPlayerIds: ['gm-samir', 'gm-omar'],
      startsInLabel: 'Starts in 3 hours',
      startsInLabelAr: 'تبدأ خلال 3 ساعات',
    },
  ],
  sharedGames: {},
};

function loadDb(): DbShape {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) as DbShape;
      return {
        players: { ...DEFAULT_DB.players, ...(parsed.players ?? {}) },
        friends: parsed.friends ?? {},
        tournaments: Array.isArray(parsed.tournaments) && parsed.tournaments.length > 0 ? parsed.tournaments : DEFAULT_DB.tournaments,
        sharedGames: parsed.sharedGames ?? {},
      };
    }
  } catch {
    // start clean if corrupted
  }
  return JSON.parse(JSON.stringify(DEFAULT_DB)) as DbShape;
}

const db: DbShape = loadDb();

function persistDb() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmp, DB_PATH);
  } catch (err) {
    console.error('Failed to persist db.json:', err);
  }
}

function sanitizeStr(val: unknown, maxLen = 80): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

// --- Time Control Map ---
const TIME_MAP: Record<string, { initialMs: number; incrementMs: number }> = {
  'bullet-1-0': { initialMs: 60_000, incrementMs: 0 },
  'bullet-2-1': { initialMs: 120_000, incrementMs: 1_000 },
  'blitz-3-0': { initialMs: 180_000, incrementMs: 0 },
  'blitz-3-2': { initialMs: 180_000, incrementMs: 2_000 },
  'blitz-5-0': { initialMs: 300_000, incrementMs: 0 },
  'rapid-10-0': { initialMs: 600_000, incrementMs: 0 },
  'rapid-15-10': { initialMs: 900_000, incrementMs: 10_000 },
  'classical-30-0': { initialMs: 1_800_000, incrementMs: 0 },
  unlimited: { initialMs: 0, incrementMs: 0 },
};

// --- Express App ---
const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, playersOnline: clients.size, coachAvailable: Boolean(ai) });
});

// Sync Player Profile to server leaderboard/search
app.post('/api/profile/sync', (req, res) => {
  const id = sanitizeStr(req.body?.id, 64);
  const name = sanitizeStr(req.body?.name, 40) || 'Player';
  const elo = Math.max(200, Math.min(3200, Number(req.body?.elo) || 1200));
  const wins = Math.max(0, Math.floor(Number(req.body?.wins) || 0));
  const losses = Math.max(0, Math.floor(Number(req.body?.losses) || 0));
  const draws = Math.max(0, Math.floor(Number(req.body?.draws) || 0));
  const country = sanitizeStr(req.body?.country, 4) || 'GL';

  if (!id || id.length < 2) {
    res.status(400).json({ error: 'Invalid player id' });
    return;
  }

  db.players[id] = {
    id,
    name,
    elo,
    wins,
    losses,
    draws,
    country,
    updatedAt: Date.now(),
  };
  persistDb();
  res.json({ ok: true, player: db.players[id] });
});

// Leaderboard
app.get('/api/leaderboard', (_req, res) => {
  const list = Object.values(db.players)
    .sort((a, b) => b.elo - a.elo)
    .slice(0, 50)
    .map((p) => ({
      ...p,
      online: isPlayerOnline(p.id),
    }));
  res.json({ players: list });
});

// Search players
app.get('/api/players/search', (req, res) => {
  const q = sanitizeStr(req.query.q, 40).toLowerCase();
  const list = Object.values(db.players)
    .filter((p) => !q || p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q))
    .sort((a, b) => b.elo - a.elo)
    .slice(0, 25)
    .map((p) => ({
      ...p,
      online: isPlayerOnline(p.id),
    }));
  res.json({ players: list });
});

// Friends
app.get('/api/friends/:playerId', (req, res) => {
  const playerId = sanitizeStr(req.params.playerId, 64);
  const friendIds = db.friends[playerId] ?? [];
  const friends = friendIds
    .map((fid) => db.players[fid])
    .filter(Boolean)
    .map((p) => ({ ...p, online: isPlayerOnline(p.id) }));
  res.json({ friends });
});

app.post('/api/friends', (req, res) => {
  const playerId = sanitizeStr(req.body?.playerId, 64);
  const friendId = sanitizeStr(req.body?.friendId, 64);
  if (!playerId || !friendId || playerId === friendId || !db.players[friendId]) {
    res.status(400).json({ error: 'Invalid friend request' });
    return;
  }
  const current = new Set(db.friends[playerId] ?? []);
  current.add(friendId);
  db.friends[playerId] = Array.from(current);
  persistDb();
  const friends = db.friends[playerId].map((id) => db.players[id]).filter(Boolean).map((p) => ({ ...p, online: isPlayerOnline(p.id) }));
  res.json({ ok: true, friends });
});

// Tournaments
app.get('/api/tournaments', (_req, res) => {
  res.json({
    tournaments: db.tournaments.map((t) => ({
      ...t,
      playersCount: t.joinedPlayerIds.length,
    })),
  });
});

app.post('/api/tournaments/:id/join', (req, res) => {
  const tournament = db.tournaments.find((t) => t.id === req.params.id);
  const playerId = sanitizeStr(req.body?.playerId, 64);
  if (!tournament || !playerId) {
    res.status(404).json({ error: 'Tournament or player not found' });
    return;
  }
  if (!tournament.joinedPlayerIds.includes(playerId) && tournament.joinedPlayerIds.length < tournament.maxPlayers) {
    tournament.joinedPlayerIds.push(playerId);
    persistDb();
  }
  res.json({
    ok: true,
    tournament: { ...tournament, playersCount: tournament.joinedPlayerIds.length },
  });
});

// Shared Games
app.post('/api/games/share', (req, res) => {
  const game = req.body?.game;
  if (!game || typeof game !== 'object') {
    res.status(400).json({ error: 'Missing game payload' });
    return;
  }
  const shareId = `g-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  db.sharedGames[shareId] = {
    id: shareId,
    game: game as Record<string, unknown>,
    createdAt: Date.now(),
  };
  persistDb();
  res.json({ ok: true, shareId });
});

app.get('/api/games/:id', (req, res) => {
  const entry = db.sharedGames[sanitizeStr(req.params.id, 32)];
  if (!entry) {
    res.status(404).json({ error: 'Shared game not found' });
    return;
  }
  res.json({ game: entry.game, id: entry.id, createdAt: entry.createdAt });
});

// --- Real Gemini AI Chess Coach Endpoint ---
app.post('/api/coach', async (req, res) => {
  if (!ai) {
    res.status(503).json({
      error: 'AI Coach requires GEMINI_API_KEY to be configured in Settings > Secrets.',
    });
    return;
  }

  const question = sanitizeStr(req.body?.question, 500);
  const language = req.body?.language === 'ar' ? 'ar' : 'en';
  const summary = req.body?.analysisSummary;
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];

  if (!question) {
    res.status(400).json({ error: 'Question is required' });
    return;
  }
  if (!summary || typeof summary !== 'object') {
    res.status(400).json({ error: 'Game analysis summary is required' });
    return;
  }

  const systemInstruction =
    language === 'ar'
      ? `أنت مدرب شطرنج محترف بمستوى أستاذ كبير (Grandmaster). قدّم تحليلاً عملياً ومباشراً ومشجعاً باللغة العربية الفصحى الواضحة استناداً حصراً إلى بيانات تحليل محرك ستوكفيش 19 الحقيقية المرفقة. اذكر النقلات الدقيقة بصيغة الشطرنج (مثل Bxf7+ و Rd8) وأعطِ خطة واضحة من 2 إلى 3 نصائح ملموسة. لا تختلق نقلات غير موجودة في المباراة.`
      : `You are an insightful, calm chess Grandmaster coach. Give clear, concise, personalized advice grounded strictly in the real Stockfish 19 analysis provided. Cite exact moves in algebraic notation (e.g., Qxf7+, Rd8) and give 2-3 actionable training takeaways. Never invent moves that did not occur in the game. Keep responses concise (under 180 words) and well-structured without markdown clutter.`;

  const contextBlock = JSON.stringify(summary, null, 0).slice(0, 7000);
  const historyText = history
    .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'Student' : 'Coach'}: ${sanitizeStr(h.text, 400)}`)
    .join('\n');

  const prompt = `Game Stockfish 19 Analysis JSON:\n${contextBlock}\n\n${historyText ? `Recent conversation:\n${historyText}\n\n` : ''}Student Question: ${question}`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'low' },
    });
    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Empty response from AI Coach' });
      return;
    }
    res.json({ reply: text });
  } catch (err) {
    console.error('AI Coach error:', err);
    res.status(502).json({ error: 'Could not reach AI Coach right now. Please try again.' });
  }
});

// --- AI Personal Chess Tutor Endpoint (General Q&A + Personalized Lessons) ---
app.post('/api/tutor', async (req, res) => {
  if (!ai) {
    res.status(503).json({
      error: 'AI_KEY_MISSING',
    });
    return;
  }

  const question = sanitizeStr(req.body?.question, 500);
  const language = req.body?.language === 'ar' ? 'ar' : 'en';
  const profileContext = req.body?.profileContext && typeof req.body.profileContext === 'object'
    ? JSON.stringify(req.body.profileContext).slice(0, 1800)
    : '{}';
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];

  if (!question) {
    res.status(400).json({ error: 'Question is required' });
    return;
  }

  const systemInstruction =
    language === 'ar'
      ? `أنت معلم شطرنج شخصي ذكي بمستوى أستاذ كبير. كيّف أسلوب الشرح وفق تصنيف اللاعب وبياناته المرفقة. اشرح الأفكار الاستراتيجية والنقلات بوضوح (بدون تنسيق معقد) واختم دائماً بتمرين أو خطوة عملية واحدة تالية. لا تخترع إحصائيات غير حقيقية.`
      : `You are an adaptive personal chess Grandmaster tutor. Tailor explanations to the player's rating and progress context. Explain strategic ideas and algebraic moves clearly (concise, under 180 words, plain readable prose) and end with one concrete next study step. Never fabricate game statistics.`;

  const historyText = history
    .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'Student' : 'Tutor'}: ${sanitizeStr(h.text, 400)}`)
    .join('\n');

  const prompt = `Student Profile Context:\n${profileContext}\n\n${historyText ? `Conversation:\n${historyText}\n\n` : ''}Question: ${question}`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      generation_config: { thinking_level: 'low' },
    });
    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Empty response from AI Tutor' });
      return;
    }
    res.json({ reply: text });
  } catch (err) {
    console.error('AI Tutor error:', err);
    res.status(502).json({ error: 'Could not reach AI Tutor right now.' });
  }
});

// --- HTTP + WebSocket Server for Real Online Multiplayer ---
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface ClientSession {
  ws: WebSocket;
  playerId: string;
  name: string;
  elo: number;
  roomId: string | null;
}

interface RoomState {
  id: string;
  isPrivate: boolean;
  timeControlId: string;
  initialMs: number;
  incrementMs: number;
  chess: Chess;
  white: ClientSession | null;
  black: ClientSession | null;
  whiteMs: number;
  blackMs: number;
  lastTurnAt: number;
  status: 'waiting' | 'playing' | 'finished';
  result?: '1-0' | '0-1' | '1/2-1/2';
  termination?: string;
  drawOfferBy?: 'w' | 'b' | null;
  movesSan: string[];
  movesUci: string[];
}

const clients = new Map<WebSocket, ClientSession>();
const matchmakingQueue = new Map<string, ClientSession[]>();
const rooms = new Map<string, RoomState>();

function isPlayerOnline(playerId: string): boolean {
  for (const s of clients.values()) {
    if (s.playerId === playerId) return true;
  }
  return false;
}

function sendJson(ws: WebSocket | null | undefined, payload: unknown) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? makeRoomCode() : code;
}

function serializeRoom(room: RoomState) {
  // Compute real live remaining clock before broadcasting
  let whiteMs = room.whiteMs;
  let blackMs = room.blackMs;
  if (room.status === 'playing' && room.initialMs > 0) {
    const elapsed = Math.max(0, Date.now() - room.lastTurnAt);
    if (room.chess.turn() === 'w') whiteMs = Math.max(0, whiteMs - elapsed);
    else blackMs = Math.max(0, blackMs - elapsed);
  }
  return {
    id: room.id,
    isPrivate: room.isPrivate,
    timeControlId: room.timeControlId,
    fen: room.chess.fen(),
    pgn: room.chess.pgn(),
    turn: room.chess.turn(),
    movesSan: room.movesSan,
    movesUci: room.movesUci,
    white: room.white ? { id: room.white.playerId, name: room.white.name, elo: room.white.elo } : null,
    black: room.black ? { id: room.black.playerId, name: room.black.name, elo: room.black.elo } : null,
    whiteMs,
    blackMs,
    status: room.status,
    result: room.result,
    termination: room.termination,
    drawOfferBy: room.drawOfferBy ?? null,
    serverNow: Date.now(),
  };
}

function broadcastRoom(room: RoomState) {
  const payload = { type: 'room_state', room: serializeRoom(room) };
  sendJson(room.white?.ws, payload);
  sendJson(room.black?.ws, payload);
}

function createRoom(timeControlId: string, isPrivate: boolean, creator: ClientSession): RoomState {
  const tc = TIME_MAP[timeControlId] ?? TIME_MAP['rapid-10-0'];
  const id = makeRoomCode();
  const room: RoomState = {
    id,
    isPrivate,
    timeControlId,
    initialMs: tc.initialMs,
    incrementMs: tc.incrementMs,
    chess: new Chess(),
    white: creator,
    black: null,
    whiteMs: tc.initialMs,
    blackMs: tc.initialMs,
    lastTurnAt: Date.now(),
    status: 'waiting',
    drawOfferBy: null,
    movesSan: [],
    movesUci: [],
  };
  creator.roomId = id;
  rooms.set(id, room);
  return room;
}

function removeFromQueues(session: ClientSession) {
  for (const [tc, q] of matchmakingQueue.entries()) {
    const idx = q.indexOf(session);
    if (idx !== -1) q.splice(idx, 1);
    if (q.length === 0) matchmakingQueue.delete(tc);
  }
}

function finishRoom(room: RoomState, result: '1-0' | '0-1' | '1/2-1/2', termination: string) {
  if (room.status === 'finished') return;
  room.status = 'finished';
  room.result = result;
  room.termination = termination;
  room.drawOfferBy = null;
  broadcastRoom(room);
}

wss.on('connection', (ws) => {
  const session: ClientSession = {
    ws,
    playerId: `anon_${Math.random().toString(36).slice(2, 8)}`,
    name: 'Guest',
    elo: 1200,
    roomId: null,
  };
  clients.set(ws, session);
  sendJson(ws, { type: 'welcome', onlineCount: clients.size });

  ws.on('message', (raw) => {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw.toString()) as Record<string, unknown>;
    } catch {
      return;
    }

    switch (msg.type) {
      case 'auth': {
        session.playerId = sanitizeStr(msg.playerId, 64) || session.playerId;
        session.name = sanitizeStr(msg.name, 40) || 'Player';
        session.elo = Math.max(200, Math.min(3200, Number(msg.elo) || 1200));
        sendJson(ws, { type: 'auth_ok', playerId: session.playerId, onlineCount: clients.size });
        break;
      }
      case 'create_room': {
        removeFromQueues(session);
        const tcId = sanitizeStr(msg.timeControlId, 32) || 'rapid-10-0';
        const room = createRoom(tcId, true, session);
        sendJson(ws, { type: 'room_created', room: serializeRoom(room), color: 'w' });
        break;
      }
      case 'join_room': {
        const code = sanitizeStr(msg.roomId, 16).toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error', message: 'Room not found.' });
          return;
        }
        // Reconnection support
        if (room.white?.playerId === session.playerId) {
          room.white = session;
          session.roomId = room.id;
          sendJson(ws, { type: 'room_joined', room: serializeRoom(room), color: 'w' });
          broadcastRoom(room);
          return;
        }
        if (room.black?.playerId === session.playerId) {
          room.black = session;
          session.roomId = room.id;
          sendJson(ws, { type: 'room_joined', room: serializeRoom(room), color: 'b' });
          broadcastRoom(room);
          return;
        }
        if (room.status !== 'waiting' || room.black) {
          sendJson(ws, { type: 'error', message: 'Room is already full.' });
          return;
        }
        room.black = session;
        room.status = 'playing';
        room.lastTurnAt = Date.now();
        session.roomId = room.id;
        sendJson(room.white?.ws, { type: 'room_joined', room: serializeRoom(room), color: 'w' });
        sendJson(room.black.ws, { type: 'room_joined', room: serializeRoom(room), color: 'b' });
        broadcastRoom(room);
        break;
      }
      case 'find_match': {
        removeFromQueues(session);
        const tcId = sanitizeStr(msg.timeControlId, 32) || 'rapid-10-0';
        const queue = matchmakingQueue.get(tcId) ?? [];
        const opponent = queue.find((c) => c.playerId !== session.playerId && c.ws.readyState === WebSocket.OPEN);
        if (opponent) {
          queue.splice(queue.indexOf(opponent), 1);
          if (queue.length === 0) matchmakingQueue.delete(tcId);
          const room = createRoom(tcId, false, opponent);
          room.black = session;
          room.status = 'playing';
          room.lastTurnAt = Date.now();
          session.roomId = room.id;
          sendJson(room.white?.ws, { type: 'match_found', room: serializeRoom(room), color: 'w' });
          sendJson(room.black.ws, { type: 'match_found', room: serializeRoom(room), color: 'b' });
          broadcastRoom(room);
        } else {
          queue.push(session);
          matchmakingQueue.set(tcId, queue);
          sendJson(ws, { type: 'searching', timeControlId: tcId });
        }
        break;
      }
      case 'cancel_match': {
        removeFromQueues(session);
        sendJson(ws, { type: 'search_cancelled' });
        break;
      }
      case 'move': {
        const room = session.roomId ? rooms.get(session.roomId) : undefined;
        if (!room || room.status !== 'playing') return;
        const playerColor = room.white?.playerId === session.playerId ? 'w' : room.black?.playerId === session.playerId ? 'b' : null;
        if (!playerColor || room.chess.turn() !== playerColor) return;

        // Deduct clock time
        const now = Date.now();
        if (room.initialMs > 0) {
          const elapsed = Math.max(0, now - room.lastTurnAt);
          if (playerColor === 'w') {
            room.whiteMs = Math.max(0, room.whiteMs - elapsed);
            if (room.whiteMs === 0) {
              finishRoom(room, '0-1', 'Timeout');
              return;
            }
          } else {
            room.blackMs = Math.max(0, room.blackMs - elapsed);
            if (room.blackMs === 0) {
              finishRoom(room, '1-0', 'Timeout');
              return;
            }
          }
        }

        const from = sanitizeStr(msg.from, 2);
        const to = sanitizeStr(msg.to, 2);
        const promotion = sanitizeStr(msg.promotion, 1) || undefined;
        let mv;
        try {
          mv = room.chess.move({ from, to, promotion: promotion as 'q' | 'r' | 'b' | 'n' | undefined });
        } catch {
          sendJson(ws, { type: 'error', message: 'Illegal move' });
          return;
        }
        if (!mv) {
          sendJson(ws, { type: 'error', message: 'Illegal move' });
          return;
        }

        // Apply increment
        if (room.initialMs > 0 && room.incrementMs > 0) {
          if (playerColor === 'w') room.whiteMs += room.incrementMs;
          else room.blackMs += room.incrementMs;
        }
        room.lastTurnAt = now;
        room.drawOfferBy = null;
        room.movesSan.push(mv.san);
        room.movesUci.push(`${mv.from}${mv.to}${mv.promotion ?? ''}`);

        if (room.chess.isCheckmate()) {
          finishRoom(room, playerColor === 'w' ? '1-0' : '0-1', 'Checkmate');
        } else if (room.chess.isStalemate()) {
          finishRoom(room, '1/2-1/2', 'Stalemate');
        } else if (room.chess.isDraw()) {
          finishRoom(room, '1/2-1/2', 'Draw');
        } else {
          broadcastRoom(room);
        }
        break;
      }
      case 'resign': {
        const room = session.roomId ? rooms.get(session.roomId) : undefined;
        if (!room || room.status !== 'playing') return;
        const playerColor = room.white?.playerId === session.playerId ? 'w' : 'b';
        finishRoom(room, playerColor === 'w' ? '0-1' : '1-0', 'Resignation');
        break;
      }
      case 'offer_draw': {
        const room = session.roomId ? rooms.get(session.roomId) : undefined;
        if (!room || room.status !== 'playing') return;
        room.drawOfferBy = room.white?.playerId === session.playerId ? 'w' : 'b';
        broadcastRoom(room);
        break;
      }
      case 'accept_draw': {
        const room = session.roomId ? rooms.get(session.roomId) : undefined;
        if (!room || room.status !== 'playing' || !room.drawOfferBy) return;
        const myColor = room.white?.playerId === session.playerId ? 'w' : 'b';
        if (room.drawOfferBy !== myColor) {
          finishRoom(room, '1/2-1/2', 'Agreement');
        }
        break;
      }
      case 'decline_draw': {
        const room = session.roomId ? rooms.get(session.roomId) : undefined;
        if (!room || room.status !== 'playing') return;
        room.drawOfferBy = null;
        broadcastRoom(room);
        break;
      }
    }
  });

  ws.on('close', () => {
    removeFromQueues(session);
    clients.delete(ws);
  });
});

// --- Periodic Server Clock Check (flagging on timeout) ---
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.status !== 'playing' || room.initialMs === 0) continue;
    const elapsed = now - room.lastTurnAt;
    if (room.chess.turn() === 'w' && room.whiteMs - elapsed <= 0) {
      room.whiteMs = 0;
      finishRoom(room, '0-1', 'Timeout');
    } else if (room.chess.turn() === 'b' && room.blackMs - elapsed <= 0) {
      room.blackMs = 0;
      finishRoom(room, '1-0', 'Timeout');
    }
  }
}, 500);

// --- Mount Vite Middleware (Dev) or Static Dist (Prod) ---
async function start() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`CHESS AI server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
