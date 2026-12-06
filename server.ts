import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { DEFAULT_WORD_BANK } from './src/data/wordBank.ts';
import { TRIVIA_BANK } from './src/data/triviaBank.ts';
import {
  assignRoundCards,
  computeVoteTallies,
  evaluateRoundResult,
  getVotePickLimit,
  pickTriviaQuestion,
  pickWordForRound,
} from './src/engine/gameEngine.ts';
import type {
  ChatMessage,
  GamePhase,
  GameSettings,
  Player,
  PlayerCardSecret,
  PublicRoomSummary,
  RoundResult,
  SpecialRoleId,
  TriviaQuestion,
  WordEntry,
} from './src/types/game.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

let serverWordBank: WordEntry[] = DEFAULT_WORD_BANK.map((w) => ({ ...w }));
const adminSessions = new Set<string>();
let claimedAdminHash: string | null = null;

function getConfiguredAdminPasscode(): string | null {
  const val = process.env.ADMIN_PASSCODE;
  return val && val.trim().length > 0 ? val : null;
}

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyHashedPasscode(passcode: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyPlaintextConstantTime(input: string, secret: string): boolean {
  const inputDigest = crypto.createHash('sha256').update(input).digest();
  const secretDigest = crypto.createHash('sha256').update(secret).digest();
  return crypto.timingSafeEqual(inputDigest, secretDigest);
}

interface ServerRoom {
  roomCode: string;
  roomName: string;
  visibility: 'private' | 'public';
  hostId: string;
  hostDisconnectTimer: ReturnType<typeof setTimeout> | null;
  phase: GamePhase;
  settings: GameSettings;
  players: Player[];
  playerTokens: Record<string, string>;
  roundNumber: number;
  usedWordIds: string[];
  usedTriviaIds: string[];
  currentWord: WordEntry | null;
  assignments: Record<string, PlayerCardSecret>;
  oniroIds: string[];
  oddWordIds: string[];
  specialRolesMap: Record<string, SpecialRoleId>;
  clueOrder: string[];
  currentTurnIndex: number;
  votes: Record<string, string[]>;
  revoteCandidates: string[] | null;
  lockedCaughtIds: string[];
  caughtPlayerId: string | null;
  caughtPlayerIds: string[];
  phaseEndsAt: number | null;
  pausedRemainingMs: number | null;
  endedEarlyToVote: boolean;
  lastResult: RoundResult | null;
  // Trivia mode state
  currentTrivia: TriviaQuestion | null;
  triviaAnswers: Record<string, { optionIndex: number; answeredAt: number }>;
  triviaStartedAt: number | null;
  // Social & Voice
  chatMessages: ChatMessage[];
  voiceParticipants: Record<string, { muted: boolean }>;
  createdAt: number;
}

const rooms = new Map<string, ServerRoom>();
const clientSockets = new Map<
  WebSocket,
  { roomCode: string; playerId: string }
>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function defaultSettings(overrides?: Partial<GameSettings>): GameSettings {
  return {
    gameMode: 'classic',
    imposterPreset: '1',
    customImposterCount: 1,
    imposterGetsHint: true,
    allowAllOniroTwist: true,
    knowEachOtherInDoubleWahala: false,
    selectedCategories: [
      'naija_food',
      'music',
      'slangs_pidgin',
      'family_wahala',
      'yoruba_nollywood',
      'childhood_stories',
      'everyday_naija',
    ],
    randomCategoryEachRound: false,
    roundTimerSeconds: 180,
    votingTimerSeconds: 60,
    tieBreakRule: 'revote',
    soundEnabled: true,
    totalRounds: 3,
    votingRule: 'plurality',
    anonymousVoting: false,
    finalGuessEnabled: true,
    finalGuessSeconds: 45,
    enableSpecialRoles: false,
    triviaTimerSeconds: 20,
    customCategories: [],
    customWords: [],
    ...overrides,
  };
}

function addSystemChat(room: ServerRoom, text: string) {
  const msg: ChatMessage = {
    id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    senderId: 'system',
    senderName: 'ONIRO',
    text,
    timestamp: Date.now(),
    isSystem: true,
  };
  room.chatMessages = [...room.chatMessages, msg].slice(-80);
  broadcastToRoom(room, { type: 'room:chat_message', message: msg });
}

function broadcastToRoom(room: ServerRoom, payloadObj: Record<string, unknown>) {
  const payload = JSON.stringify(payloadObj);
  for (const [ws, meta] of clientSockets.entries()) {
    if (meta.roomCode === room.roomCode && ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function sendToPlayer(
  roomCode: string,
  playerId: string,
  payloadObj: Record<string, unknown>
) {
  const payload = JSON.stringify(payloadObj);
  for (const [ws, meta] of clientSockets.entries()) {
    if (
      meta.roomCode === roomCode &&
      meta.playerId === playerId &&
      ws.readyState === WebSocket.OPEN
    ) {
      ws.send(payload);
    }
  }
}

// Public sanitized room snapshot — NEVER leaks secretWord or other players' roles!
function serializeRoomForPublic(room: ServerRoom) {
  const activeTrivia =
    room.currentTrivia &&
    (room.phase === 'TRIVIA_QUESTION' || room.phase === 'TRIVIA_REVEAL')
      ? {
          id: room.currentTrivia.id,
          question: room.currentTrivia.question,
          options: room.currentTrivia.options,
          category: room.currentTrivia.category,
          correctIndex:
            room.phase === 'TRIVIA_REVEAL' ? room.currentTrivia.correctIndex : null,
          explanation:
            room.phase === 'TRIVIA_REVEAL' ? room.currentTrivia.explanation : null,
          answeredPlayerIds: Object.keys(room.triviaAnswers),
        }
      : null;

  return {
    roomCode: room.roomCode,
    roomName: room.roomName,
    visibility: room.visibility,
    hostId: room.hostId,
    phase: room.phase,
    settings: room.settings,
    players: room.players.map((p) => ({
      id: p.id,
      displayName: p.displayName,
      avatarId: p.avatarId,
      isHost: p.id === room.hostId,
      isConnected: p.isConnected ?? true,
      isSpectator: p.isSpectator ?? false,
      score: p.score,
      gamesPlayed: p.gamesPlayed,
      wins: p.wins,
    })),
    roundNumber: room.roundNumber,
    clueOrder: room.clueOrder,
    currentTurnIndex: room.currentTurnIndex,
    votedPlayerIds: Object.keys(room.votes),
    revoteCandidates: room.revoteCandidates,
    caughtPlayerId:
      room.phase === 'FINAL_GUESS' || room.phase === 'RESULTS'
        ? room.caughtPlayerId
        : null,
    caughtPlayerIds:
      room.phase === 'FINAL_GUESS' || room.phase === 'RESULTS'
        ? room.caughtPlayerIds
        : [],
    phaseEndsAt: room.phaseEndsAt,
    pausedRemainingMs: room.pausedRemainingMs,
    endedEarlyToVote: room.endedEarlyToVote,
    lastResult: room.phase === 'RESULTS' ? room.lastResult : null,
    activeTrivia,
    chatMessages: room.chatMessages.slice(-50),
    voiceParticipants: Object.entries(room.voiceParticipants).map(
      ([playerId, info]) => ({
        playerId,
        muted: info.muted,
      })
    ),
  };
}

function broadcastRoomState(room: ServerRoom) {
  broadcastToRoom(room, {
    type: 'room:state',
    room: serializeRoomForPublic(room),
  });
}

function sendPrivateCard(room: ServerRoom, playerId: string) {
  const player = room.players.find((p) => p.id === playerId);
  if (!player || player.isSpectator) {
    sendToPlayer(room.roomCode, playerId, {
      type: 'room:private_card',
      card: null,
    });
    return;
  }
  const card = room.assignments[playerId] || null;
  sendToPlayer(room.roomCode, playerId, { type: 'room:private_card', card });
}

function getActivePlayers(room: ServerRoom) {
  return room.players.filter((p) => !p.isSpectator);
}

function transferHostAutomatically(room: ServerRoom, reason: string) {
  const connectedActive = room.players.filter(
    (p) => p.id !== room.hostId && p.isConnected !== false && !p.isSpectator
  );
  const connectedAny = room.players.filter(
    (p) => p.id !== room.hostId && p.isConnected !== false
  );
  const nextHost = connectedActive[0] || connectedAny[0];
  if (!nextHost) return;

  room.hostId = nextHost.id;
  for (const p of room.players) {
    p.isHost = p.id === nextHost.id;
  }
  addSystemChat(room, `${reason} ${nextHost.displayName} is now the Host!`);
  broadcastRoomState(room);
}

function startVotingPhase(room: ServerRoom, endedEarly: boolean) {
  room.phase = 'VOTING';
  room.votes = {};
  room.revoteCandidates = null;
  room.lockedCaughtIds = [];
  room.caughtPlayerId = null;
  room.caughtPlayerIds = [];
  room.endedEarlyToVote = endedEarly;
  room.pausedRemainingMs = null;
  room.phaseEndsAt =
    room.settings.votingTimerSeconds > 0
      ? Date.now() + room.settings.votingTimerSeconds * 1000
      : null;
  broadcastRoomState(room);
}

function finalizeRound(room: ServerRoom, finalGuess: string | null) {
  if (!room.currentWord) return;
  const result = evaluateRoundResult({
    roundNumber: room.roundNumber,
    gameMode: room.settings.gameMode,
    players: room.players,
    wordEntry: room.currentWord,
    oniroIds: room.oniroIds,
    oddWordIds: room.oddWordIds,
    votes: room.votes,
    caughtPlayerId: room.caughtPlayerId,
    caughtPlayerIds: room.caughtPlayerIds,
    finalGuessSubmitted: finalGuess,
    endedEarlyToVote: room.endedEarlyToVote,
    settings: room.settings,
    specialRolesMap: room.specialRolesMap,
  });

  for (const p of room.players) {
    if (p.isSpectator) continue;
    const pts = result.pointsAwarded[p.id] || 0;
    p.score += pts;
    p.gamesPlayed += 1;
    const isOniro = room.oniroIds.includes(p.id);
    const isOdd = room.oddWordIds.includes(p.id);
    const won = result.isAllOniroTwist
      ? result.finalGuessCorrect
        ? result.caughtPlayerId === p.id
        : result.caughtPlayerId !== p.id
      : (result.winningSide === 'players' && !isOniro && !isOdd) ||
        (result.winningSide === 'oniro' && isOniro) ||
        (result.winningSide === 'odd_one' && isOdd);
    if (won) p.wins += 1;
  }

  room.lastResult = result;
  room.phase = 'RESULTS';
  room.phaseEndsAt = null;
  room.pausedRemainingMs = null;
  broadcastRoomState(room);
}

function pickRandomSubset(ids: string[], count: number): string[] {
  const copy = [...ids];
  const picked: string[] = [];
  while (picked.length < count && copy.length > 0) {
    const idx = Math.floor(Math.random() * copy.length);
    picked.push(copy.splice(idx, 1)[0]);
  }
  return picked;
}

function resolveVotingOutcome(room: ServerRoom) {
  const activePlayers = getActivePlayers(room);
  const basePickLimit = getVotePickLimit(activePlayers.length, room.settings);
  const outcome = computeVoteTallies(
    activePlayers,
    room.votes,
    room.revoteCandidates || undefined,
    room.specialRolesMap
  );

  // Enforce Majority rule for single-slot votes if enabled
  if (
    basePickLimit === 1 &&
    room.settings.votingRule === 'majority' &&
    !outcome.majorityReached
  ) {
    if (
      room.settings.tieBreakRule === 'revote' &&
      !room.revoteCandidates &&
      outcome.topPlayerIds.length > 0
    ) {
      room.revoteCandidates = outcome.topPlayerIds;
      room.lockedCaughtIds = [];
      room.votes = {};
      room.phaseEndsAt =
        room.settings.votingTimerSeconds > 0
          ? Date.now() + room.settings.votingTimerSeconds * 1000
          : null;
      broadcastRoomState(room);
      return;
    }
    room.caughtPlayerId = null;
    room.caughtPlayerIds = [];
    finalizeRound(room, null);
    return;
  }

  let caughtIds: string[] = [];

  if (basePickLimit === 1 || room.revoteCandidates) {
    const slotsLeft = Math.max(1, basePickLimit - room.lockedCaughtIds.length);
    if (slotsLeft === 1) {
      if (
        outcome.isTie &&
        room.settings.tieBreakRule === 'revote' &&
        !room.revoteCandidates
      ) {
        room.revoteCandidates = outcome.topPlayerIds;
        room.votes = {};
        room.phaseEndsAt =
          room.settings.votingTimerSeconds > 0
            ? Date.now() + room.settings.votingTimerSeconds * 1000
            : null;
        broadcastRoomState(room);
        return;
      }

      let resolvedOne: string | null = null;
      if (outcome.topPlayerIds.length === 1) {
        resolvedOne = outcome.topPlayerIds[0];
      } else if (outcome.topPlayerIds.length > 1) {
        resolvedOne =
          outcome.topPlayerIds[
            Math.floor(Math.random() * outcome.topPlayerIds.length)
          ];
      }
      caughtIds = resolvedOne
        ? Array.from(new Set([...room.lockedCaughtIds, resolvedOne]))
        : [...room.lockedCaughtIds];
    } else {
      const nonZero = outcome.tallies.filter((t) => t.votesReceived > 0);
      caughtIds = Array.from(
        new Set([
          ...room.lockedCaughtIds,
          ...nonZero.slice(0, slotsLeft).map((t) => t.playerId),
        ])
      );
    }
  } else {
    const nonZero = outcome.tallies.filter((t) => t.votesReceived > 0);
    if (nonZero.length <= 2) {
      caughtIds = nonZero.map((t) => t.playerId);
    } else {
      const cutoffVotes = nonZero[1].votesReceived;
      const strictlyAbove = nonZero
        .filter((t) => t.votesReceived > cutoffVotes)
        .map((t) => t.playerId);
      const atCutoff = nonZero
        .filter((t) => t.votesReceived === cutoffVotes)
        .map((t) => t.playerId);

      if (strictlyAbove.length + atCutoff.length <= 2) {
        caughtIds = [...strictlyAbove, ...atCutoff];
      } else if (
        room.settings.tieBreakRule === 'revote' &&
        !room.revoteCandidates
      ) {
        room.lockedCaughtIds = strictlyAbove;
        room.revoteCandidates = atCutoff;
        room.votes = {};
        room.phaseEndsAt =
          room.settings.votingTimerSeconds > 0
            ? Date.now() + room.settings.votingTimerSeconds * 1000
            : null;
        broadcastRoomState(room);
        return;
      } else {
        const needed = Math.max(0, 2 - strictlyAbove.length);
        caughtIds = [...strictlyAbove, ...pickRandomSubset(atCutoff, needed)];
      }
    }
  }

  room.caughtPlayerIds = caughtIds;
  const hitOniroIds = caughtIds.filter((id) => room.oniroIds.includes(id));
  const caughtId = hitOniroIds[0] ?? caughtIds[0] ?? null;
  room.caughtPlayerId = caughtId;

  const isOniroCaught =
    hitOniroIds.length > 0 &&
    room.settings.finalGuessEnabled !== false &&
    (room.settings.gameMode === 'classic' ||
      room.settings.gameMode === 'double_wahala' ||
      room.settings.gameMode === 'family_wahala');

  if (isOniroCaught) {
    room.phase = 'FINAL_GUESS';
    const guessMs = (room.settings.finalGuessSeconds || 45) * 1000;
    room.phaseEndsAt = Date.now() + guessMs;
    room.pausedRemainingMs = null;
    broadcastRoomState(room);
  } else {
    finalizeRound(room, null);
  }
}

function resolveTriviaRound(room: ServerRoom) {
  if (!room.currentTrivia) return;
  const durationMs = (room.settings.triviaTimerSeconds || 20) * 1000;
  const start = room.triviaStartedAt || Date.now();

  for (const p of room.players) {
    if (p.isSpectator) continue;
    p.gamesPlayed += 1;
    const ans = room.triviaAnswers[p.id];
    if (ans && ans.optionIndex === room.currentTrivia.correctIndex) {
      const elapsed = ans.answeredAt - start;
      const speedBonus = elapsed <= durationMs / 2 ? 1 : 0;
      p.score += 3 + speedBonus;
      p.wins += 1;
    }
  }

  room.phase = 'TRIVIA_REVEAL';
  room.phaseEndsAt = null;
  room.pausedRemainingMs = null;
  broadcastRoomState(room);
}

function startNewRound(room: ServerRoom) {
  const activePlayers = getActivePlayers(room);
  if (room.settings.gameMode === 'na_who_sabi') {
    if (activePlayers.length < 1) return;
    if (room.settings.totalRounds > 0 && room.roundNumber >= room.settings.totalRounds) {
      room.roundNumber = 0;
      for (const p of room.players) p.score = 0;
    }
    room.roundNumber += 1;
    const { question, nextUsedIds } = pickTriviaQuestion(
      TRIVIA_BANK,
      room.usedTriviaIds
    );
    room.usedTriviaIds = nextUsedIds;
    room.currentTrivia = question;
    room.triviaAnswers = {};
    room.triviaStartedAt = Date.now();
    room.phase = 'TRIVIA_QUESTION';
    room.pausedRemainingMs = null;
    room.phaseEndsAt =
      Date.now() + (room.settings.triviaTimerSeconds || 20) * 1000;
    broadcastRoomState(room);
    return;
  }

  if (activePlayers.length < 3) return;
  if (room.settings.totalRounds > 0 && room.roundNumber >= room.settings.totalRounds) {
    room.roundNumber = 0;
    for (const p of room.players) p.score = 0;
  }

  room.roundNumber += 1;
  const { word: wordEntry, nextUsedWordIds } = pickWordForRound(
    serverWordBank,
    room.settings,
    room.usedWordIds
  );
  room.currentWord = wordEntry;
  room.usedWordIds = nextUsedWordIds;

  const { assignments, oniroIds, oddWordIds, specialRolesMap } = assignRoundCards(
    room.players,
    room.settings,
    wordEntry
  );

  room.assignments = assignments;
  room.oniroIds = oniroIds;
  room.oddWordIds = oddWordIds;
  room.specialRolesMap = specialRolesMap;
  room.clueOrder = [];
  room.currentTurnIndex = 0;
  room.votes = {};
  room.revoteCandidates = null;
  room.lockedCaughtIds = [];
  room.caughtPlayerId = null;
  room.caughtPlayerIds = [];
  room.endedEarlyToVote = false;
  room.lastResult = null;
  room.phase = 'DISCUSSION';
  room.pausedRemainingMs = null;
  room.phaseEndsAt =
    room.settings.roundTimerSeconds > 0
      ? Date.now() + room.settings.roundTimerSeconds * 1000
      : null;

  broadcastRoomState(room);
  for (const p of room.players) {
    sendPrivateCard(room, p.id);
  }
}

function getPublicRoomsList(): PublicRoomSummary[] {
  const list: PublicRoomSummary[] = [];
  for (const r of rooms.values()) {
    if (r.visibility !== 'public') continue;
    const connectedCount = r.players.filter((p) => p.isConnected !== false).length;
    if (connectedCount === 0) continue;
    const host = r.players.find((p) => p.id === r.hostId);
    list.push({
      roomCode: r.roomCode,
      roomName: r.roomName,
      hostName: host?.displayName || 'Host',
      gameMode: r.settings.gameMode,
      playerCount: r.players.filter((p) => !p.isSpectator).length,
      spectatorCount: r.players.filter((p) => p.isSpectator).length,
      phase: r.phase,
    });
  }
  return list;
}

function createRoomRecord(params: {
  displayName: string;
  avatarId: string;
  visibility?: 'private' | 'public';
  roomName?: string;
  settings?: Partial<GameSettings>;
}): { room: ServerRoom; playerId: string; playerToken: string } {
  const roomCode = generateRoomCode();
  const playerId = crypto.randomUUID();
  const playerToken = crypto.randomBytes(16).toString('hex');
  const cleanName = params.displayName.trim().slice(0, 24) || 'Host';

  const hostPlayer: Player = {
    id: playerId,
    displayName: cleanName,
    avatarId: params.avatarId || 'default',
    isHost: true,
    isConnected: true,
    isSpectator: false,
    score: 0,
    gamesPlayed: 0,
    wins: 0,
  };

  const room: ServerRoom = {
    roomCode,
    roomName:
      (params.roomName || `${cleanName}'s Room`).trim().slice(0, 36) ||
      `${cleanName}'s Room`,
    visibility: params.visibility === 'public' ? 'public' : 'private',
    hostId: playerId,
    hostDisconnectTimer: null,
    phase: 'LOBBY',
    settings: defaultSettings(params.settings),
    players: [hostPlayer],
    playerTokens: { [playerId]: playerToken },
    roundNumber: 0,
    usedWordIds: [],
    usedTriviaIds: [],
    currentWord: null,
    assignments: {},
    oniroIds: [],
    oddWordIds: [],
    specialRolesMap: {},
    clueOrder: [],
    currentTurnIndex: 0,
    votes: {},
    revoteCandidates: null,
    lockedCaughtIds: [],
    caughtPlayerId: null,
    caughtPlayerIds: [],
    phaseEndsAt: null,
    pausedRemainingMs: null,
    endedEarlyToVote: false,
    lastResult: null,
    currentTrivia: null,
    triviaAnswers: {},
    triviaStartedAt: null,
    chatMessages: [
      {
        id: `sys-welcome-${Date.now()}`,
        senderId: 'system',
        senderName: 'ONIRO',
        text: `${cleanName} opened the room. Share the code or invite link!`,
        timestamp: Date.now(),
        isSystem: true,
      },
    ],
    voiceParticipants: {},
    createdAt: Date.now(),
  };

  rooms.set(roomCode, room);
  return { room, playerId, playerToken };
}

async function bootstrap() {
  const app = express();
  app.use((req, res, next) => {
    const allowedOrigin = process.env.CORS_ORIGIN?.trim() || '*';
    res.header('Access-Control-Allow-Origin', allowedOrigin);
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.use(express.json());

  // Health Check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size, wordsCount: serverWordBank.length });
  });

  // Public Word Bank Fetch
  app.get('/api/words', (_req, res) => {
    res.json({ words: serverWordBank });
  });

  // Public Rooms Directory & Friend Presence Lookup
  app.get('/api/rooms/public', (_req, res) => {
    res.json({ rooms: getPublicRoomsList() });
  });

  // Admin Auth Status
  app.get('/api/admin/status', (_req, res) => {
    const usingEnvSecret = Boolean(getConfiguredAdminPasscode());
    res.json({
      configured: usingEnvSecret || Boolean(claimedAdminHash),
      usingEnvSecret,
    });
  });

  // First-run Admin Passcode Claim (only when ADMIN_PASSCODE env secret is not set and unclaimed)
  app.post('/api/admin/claim', (req, res) => {
    if (getConfiguredAdminPasscode() || claimedAdminHash) {
      res.status(409).json({ error: 'Admin passcode is already configured on the server.' });
      return;
    }
    const { passcode } = req.body || {};
    if (typeof passcode !== 'string' || passcode.length < 8) {
      res.status(400).json({ error: 'Passcode must be at least 8 characters.' });
      return;
    }
    claimedAdminHash = hashPasscode(passcode);
    const token = crypto.randomBytes(24).toString('hex');
    adminSessions.add(token);
    res.json({ token });
  });

  // Admin Auth (server-verified passcode)
  app.post('/api/admin/auth', (req, res) => {
    const { passcode } = req.body || {};
    if (typeof passcode !== 'string' || !passcode) {
      res.status(401).json({ error: 'Invalid admin passcode' });
      return;
    }
    const envPasscode = getConfiguredAdminPasscode();
    let valid = false;
    if (envPasscode) {
      valid = verifyPlaintextConstantTime(passcode, envPasscode);
    } else if (claimedAdminHash) {
      valid = verifyHashedPasscode(passcode, claimedAdminHash);
    } else {
      res.status(403).json({ error: 'Admin passcode has not been configured yet.' });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid admin passcode' });
      return;
    }
    const token = crypto.randomBytes(24).toString('hex');
    adminSessions.add(token);
    res.json({ token });
  });

  app.post('/api/admin/logout', (req, res) => {
    const auth = req.headers.authorization || '';
    const token = auth.replace(/^Bearer\s+/i, '').trim();
    if (token) {
      adminSessions.delete(token);
    }
    res.json({ ok: true });
  });

  const requireAdmin: express.RequestHandler = (req, res, next) => {
    const auth = req.headers.authorization || '';
    const token = auth.replace(/^Bearer\s+/i, '').trim();
    if (!token || !adminSessions.has(token)) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    next();
  };

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const activeRooms = Array.from(rooms.values()).map((r) => ({
      roomCode: r.roomCode,
      phase: r.phase,
      playerCount: r.players.length,
      mode: r.settings.gameMode,
      roundNumber: r.roundNumber,
    }));
    res.json({
      totalWords: serverWordBank.length,
      activeWords: serverWordBank.filter((w) => w.isActive).length,
      activeRoomsCount: activeRooms.length,
      activeRooms,
    });
  });

  app.post('/api/admin/words', requireAdmin, (req, res) => {
    const { word, category, hint, relatedWord, alternativeSpellings } =
      req.body || {};
    if (!word || !category || !hint) {
      res.status(400).json({ error: 'Word, category, and hint are required' });
      return;
    }
    const duplicate = serverWordBank.some(
      (w) => w.word.toLowerCase().trim() === String(word).toLowerCase().trim()
    );
    if (duplicate) {
      res.status(409).json({ error: 'This word already exists in the bank' });
      return;
    }
    const newEntry: WordEntry = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      word: String(word).trim(),
      category,
      hint: String(hint).trim(),
      relatedWord: String(relatedWord || word).trim(),
      alternativeSpellings: Array.isArray(alternativeSpellings)
        ? alternativeSpellings.map((s) => String(s).trim()).filter(Boolean)
        : [],
      isActive: true,
    };
    serverWordBank.unshift(newEntry);
    res.status(201).json({ word: newEntry });
  });

  app.patch('/api/admin/words/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const idx = serverWordBank.findIndex((w) => w.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Word not found' });
      return;
    }
    const current = serverWordBank[idx];
    const updates = req.body || {};
    serverWordBank[idx] = {
      ...current,
      word: updates.word !== undefined ? String(updates.word).trim() : current.word,
      hint: updates.hint !== undefined ? String(updates.hint).trim() : current.hint,
      relatedWord:
        updates.relatedWord !== undefined
          ? String(updates.relatedWord).trim()
          : current.relatedWord,
      category: updates.category ?? current.category,
      isActive:
        typeof updates.isActive === 'boolean' ? updates.isActive : current.isActive,
    };
    res.json({ word: serverWordBank[idx] });
  });

  app.delete('/api/admin/words/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    serverWordBank = serverWordBank.filter((w) => w.id !== id);
    res.json({ ok: true });
  });

  // Create HTTP server & attach WebSocket server
  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'room:create') {
        const { room, playerId, playerToken } = createRoomRecord({
          displayName: String(msg.displayName || 'Host'),
          avatarId: String(msg.avatarId || 'default'),
          visibility: msg.visibility === 'public' ? 'public' : 'private',
          roomName: typeof msg.roomName === 'string' ? msg.roomName : undefined,
          settings:
            msg.settings && typeof msg.settings === 'object'
              ? (msg.settings as Partial<GameSettings>)
              : undefined,
        });

        clientSockets.set(ws, { roomCode: room.roomCode, playerId });
        ws.send(
          JSON.stringify({
            type: 'room:joined',
            roomCode: room.roomCode,
            playerId,
            playerToken,
            room: serializeRoomForPublic(room),
          })
        );
        return;
      }

      if (type === 'room:quick_match') {
        const displayName = String(msg.displayName || 'Naija Player')
          .trim()
          .slice(0, 24);
        const avatarId = String(msg.avatarId || 'default');
        const waitingPublic = Array.from(rooms.values()).find(
          (r) =>
            r.visibility === 'public' &&
            r.phase === 'LOBBY' &&
            getActivePlayers(r).length < 25 &&
            r.players.some((p) => p.isConnected !== false)
        );

        if (!waitingPublic) {
          const { room, playerId, playerToken } = createRoomRecord({
            displayName,
            avatarId,
            visibility: 'public',
            roomName: `${displayName || 'Public'}'s Open Table`,
            settings:
              msg.settings && typeof msg.settings === 'object'
                ? (msg.settings as Partial<GameSettings>)
                : undefined,
          });
          clientSockets.set(ws, { roomCode: room.roomCode, playerId });
          ws.send(
            JSON.stringify({
              type: 'room:joined',
              roomCode: room.roomCode,
              playerId,
              playerToken,
              room: serializeRoomForPublic(room),
            })
          );
          return;
        }

        msg.roomCode = waitingPublic.roomCode;
        // Fall through to room:join with waitingPublic.roomCode
      }

      if (type === 'room:join' || type === 'room:quick_match') {
        const roomCode = String(msg.roomCode || '').toUpperCase().trim();
        const room = rooms.get(roomCode);
        if (!room) {
          ws.send(
            JSON.stringify({
              type: 'room:error',
              message: `Room "${roomCode}" no dey exist. Check the code abeg.`,
            })
          );
          return;
        }

        // Reconnect flow
        const existingId = typeof msg.playerId === 'string' ? msg.playerId : '';
        const existingToken =
          typeof msg.playerToken === 'string' ? msg.playerToken : '';
        if (
          existingId &&
          existingToken &&
          room.playerTokens[existingId] === existingToken
        ) {
          const existingPlayer = room.players.find((p) => p.id === existingId);
          if (existingPlayer) {
            existingPlayer.isConnected = true;
            if (existingPlayer.id === room.hostId && room.hostDisconnectTimer) {
              clearTimeout(room.hostDisconnectTimer);
              room.hostDisconnectTimer = null;
            }
            clientSockets.set(ws, { roomCode, playerId: existingId });
            ws.send(
              JSON.stringify({
                type: 'room:joined',
                roomCode,
                playerId: existingId,
                playerToken: existingToken,
                room: serializeRoomForPublic(room),
              })
            );
            if (room.phase !== 'LOBBY' && room.assignments[existingId]) {
              sendPrivateCard(room, existingId);
            }
            addSystemChat(room, `${existingPlayer.displayName} reconnected!`);
            broadcastRoomState(room);
            return;
          }
        }

        if (room.players.length >= 35) {
          ws.send(
            JSON.stringify({
              type: 'room:error',
              message: 'Room don full.',
            })
          );
          return;
        }

        let displayName = String(msg.displayName || 'Player').trim().slice(0, 24);
        if (!displayName) displayName = `Player ${room.players.length + 1}`;
        const baseName = displayName;
        let suffix = 2;
        while (
          room.players.some(
            (p) => p.displayName.toLowerCase() === displayName.toLowerCase()
          )
        ) {
          displayName = `${baseName} ${suffix++}`;
        }

        const asSpectator =
          Boolean(msg.asSpectator) || room.phase !== 'LOBBY';

        const playerId = crypto.randomUUID();
        const playerToken = crypto.randomBytes(16).toString('hex');
        const player: Player = {
          id: playerId,
          displayName,
          avatarId: String(msg.avatarId || 'default'),
          isHost: false,
          isConnected: true,
          isSpectator: asSpectator,
          score: 0,
          gamesPlayed: 0,
          wins: 0,
        };

        room.players.push(player);
        room.playerTokens[playerId] = playerToken;
        clientSockets.set(ws, { roomCode, playerId });

        ws.send(
          JSON.stringify({
            type: 'room:joined',
            roomCode,
            playerId,
            playerToken,
            room: serializeRoomForPublic(room),
          })
        );
        addSystemChat(
          room,
          asSpectator
            ? `${displayName} joined as a spectator.`
            : `${displayName} joined the table.`
        );
        broadcastRoomState(room);
        return;
      }

      // Authenticated room actions
      const meta = clientSockets.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;

      const isHost = room.hostId === meta.playerId;
      const senderPlayer = room.players.find((p) => p.id === meta.playerId);

      if (type === 'room:update_settings' && isHost && room.phase === 'LOBBY') {
        const nextSettings = msg.settings as Partial<GameSettings>;
        room.settings = { ...room.settings, ...nextSettings };
        broadcastRoomState(room);
      } else if (type === 'room:update_visibility' && isHost) {
        room.visibility = msg.visibility === 'public' ? 'public' : 'private';
        if (typeof msg.roomName === 'string' && msg.roomName.trim()) {
          room.roomName = msg.roomName.trim().slice(0, 36);
        }
        broadcastRoomState(room);
      } else if (type === 'room:toggle_spectator' && room.phase === 'LOBBY') {
        if (senderPlayer) {
          senderPlayer.isSpectator = !senderPlayer.isSpectator;
          broadcastRoomState(room);
        }
      } else if (type === 'room:transfer_host' && isHost) {
        const targetId = String(msg.targetPlayerId || '');
        const target = room.players.find((p) => p.id === targetId);
        if (target && target.id !== room.hostId) {
          room.hostId = target.id;
          for (const p of room.players) p.isHost = p.id === target.id;
          addSystemChat(room, `${target.displayName} is now the Host!`);
          broadcastRoomState(room);
        }
      } else if (type === 'room:remove_player' && isHost) {
        const targetId = String(msg.targetPlayerId || '');
        if (targetId && targetId !== room.hostId) {
          const removed = room.players.find((p) => p.id === targetId);
          room.players = room.players.filter((p) => p.id !== targetId);
          delete room.playerTokens[targetId];
          delete room.voiceParticipants[targetId];
          for (const [sock, sMeta] of clientSockets.entries()) {
            if (sMeta.roomCode === room.roomCode && sMeta.playerId === targetId) {
              sock.send(
                JSON.stringify({
                  type: 'room:kicked',
                  message: 'Host removed you from the room.',
                })
              );
              clientSockets.delete(sock);
            }
          }
          if (removed) {
            addSystemChat(room, `${removed.displayName} left the room.`);
          }
          broadcastRoomState(room);
        }
      } else if (type === 'room:start_game' && isHost) {
        const activeCount = getActivePlayers(room).length;
        const minNeeded = room.settings.gameMode === 'na_who_sabi' ? 1 : 3;
        if (activeCount < minNeeded) {
          ws.send(
            JSON.stringify({
              type: 'room:error',
              message: `You need at least ${minNeeded} active player(s) to start.`,
            })
          );
          return;
        }
        startNewRound(room);
      } else if (type === 'room:submit_trivia_answer' && room.phase === 'TRIVIA_QUESTION') {
        if (senderPlayer?.isSpectator) return;
        if (room.triviaAnswers[meta.playerId]) return;
        const optionIndex = Number(msg.optionIndex);
        if (Number.isNaN(optionIndex)) return;
        room.triviaAnswers[meta.playerId] = {
          optionIndex,
          answeredAt: Date.now(),
        };
        broadcastRoomState(room);

        const connectedActive = getActivePlayers(room).filter(
          (p) => p.isConnected !== false
        );
        if (Object.keys(room.triviaAnswers).length >= connectedActive.length) {
          resolveTriviaRound(room);
        }
      } else if (
        type === 'room:toggle_pause' &&
        isHost &&
        (room.phase === 'CLUE_ROUND' ||
          room.phase === 'DISCUSSION' ||
          room.phase === 'VOTING')
      ) {
        if (room.pausedRemainingMs !== null) {
          room.phaseEndsAt = Date.now() + room.pausedRemainingMs;
          room.pausedRemainingMs = null;
        } else if (room.phaseEndsAt !== null) {
          room.pausedRemainingMs = Math.max(0, room.phaseEndsAt - Date.now());
          room.phaseEndsAt = null;
        }
        broadcastRoomState(room);
      } else if (
        type === 'room:end_early_to_voting' &&
        isHost &&
        (room.phase === 'CLUE_ROUND' || room.phase === 'DISCUSSION')
      ) {
        startVotingPhase(room, true);
      } else if (type === 'room:cast_vote' && room.phase === 'VOTING') {
        if (senderPlayer?.isSpectator) return;
        if (room.votes[meta.playerId]) return;

        const rawTargets = Array.isArray(msg.targetIds)
          ? msg.targetIds
          : msg.targetId
          ? [msg.targetId]
          : [];
        const activePlayers = getActivePlayers(room);
        const maxPicks = room.revoteCandidates
          ? 1
          : getVotePickLimit(activePlayers.length, room.settings);

        const validTargets = Array.from(
          new Set(
            rawTargets
              .map((t) => String(t || '').trim())
              .filter((targetId) => {
                if (!targetId || targetId === meta.playerId) return false;
                if (
                  room.revoteCandidates &&
                  !room.revoteCandidates.includes(targetId)
                ) {
                  return false;
                }
                return activePlayers.some((p) => p.id === targetId);
              })
          )
        ).slice(0, maxPicks);

        const eligibleTargetsCount = activePlayers.filter((p) => {
          if (p.id === meta.playerId) return false;
          if (room.revoteCandidates && !room.revoteCandidates.includes(p.id)) {
            return false;
          }
          return true;
        }).length;
        const requiredPicks = Math.min(maxPicks, Math.max(1, eligibleTargetsCount));
        if (validTargets.length < requiredPicks) return;

        room.votes[meta.playerId] = validTargets;
        broadcastRoomState(room);

        const eligibleVoters = activePlayers.filter(
          (p) => p.isConnected !== false
        );
        if (Object.keys(room.votes).length >= eligibleVoters.length) {
          resolveVotingOutcome(room);
        }
      } else if (
        type === 'room:submit_final_guess' &&
        room.phase === 'FINAL_GUESS' &&
        meta.playerId === room.caughtPlayerId
      ) {
        const guess = String(msg.guess || '').trim();
        finalizeRound(room, guess);
      } else if (type === 'room:play_again' && isHost) {
        startNewRound(room);
      } else if (type === 'room:back_to_lobby' && isHost) {
        room.phase = 'LOBBY';
        room.phaseEndsAt = null;
        room.pausedRemainingMs = null;
        broadcastRoomState(room);
      } else if (type === 'room:chat') {
        const text = String(msg.text || '').trim().slice(0, 240);
        if (!text || !senderPlayer) return;
        const chatMsg: ChatMessage = {
          id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderId: senderPlayer.id,
          senderName: senderPlayer.displayName,
          text,
          timestamp: Date.now(),
        };
        room.chatMessages = [...room.chatMessages, chatMsg].slice(-80);
        broadcastToRoom(room, { type: 'room:chat_message', message: chatMsg });
      } else if (type === 'room:reaction') {
        const emoji = String(msg.emoji || '').slice(0, 8);
        if (!emoji || !senderPlayer) return;
        broadcastToRoom(room, {
          type: 'room:reaction',
          reaction: {
            id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            senderId: senderPlayer.id,
            senderName: senderPlayer.displayName,
            emoji,
            timestamp: Date.now(),
          },
        });
      } else if (type === 'room:voice_join') {
        room.voiceParticipants[meta.playerId] = { muted: Boolean(msg.muted) };
        broadcastRoomState(room);
      } else if (type === 'room:voice_leave') {
        delete room.voiceParticipants[meta.playerId];
        broadcastRoomState(room);
      } else if (type === 'room:voice_mute') {
        if (room.voiceParticipants[meta.playerId]) {
          room.voiceParticipants[meta.playerId].muted = Boolean(msg.muted);
          broadcastRoomState(room);
        }
      } else if (type === 'rtc:signal') {
        const targetPlayerId = String(msg.targetPlayerId || '');
        if (!targetPlayerId || !msg.signal) return;
        sendToPlayer(room.roomCode, targetPlayerId, {
          type: 'rtc:signal',
          fromPlayerId: meta.playerId,
          signal: msg.signal,
        });
      } else if (type === 'room:leave') {
        clientSockets.delete(ws);
        if (senderPlayer) {
          senderPlayer.isConnected = false;
          delete room.voiceParticipants[meta.playerId];
          if (meta.playerId === room.hostId) {
            transferHostAutomatically(room, 'Host left the room —');
          } else {
            broadcastRoomState(room);
          }
        }
      }
    });

    ws.on('close', () => {
      const meta = clientSockets.get(ws);
      clientSockets.delete(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const player = room.players.find((p) => p.id === meta.playerId);
      if (player) {
        player.isConnected = false;
        delete room.voiceParticipants[meta.playerId];
        if (player.id === room.hostId) {
          if (room.hostDisconnectTimer) clearTimeout(room.hostDisconnectTimer);
          room.hostDisconnectTimer = setTimeout(() => {
            room.hostDisconnectTimer = null;
            const currentHost = room.players.find((p) => p.id === room.hostId);
            if (currentHost && currentHost.isConnected === false) {
              transferHostAutomatically(room, 'Host disconnected —');
            }
          }, 8000);
        }
        broadcastRoomState(room);
      }
    });
  });

  // Server-authoritative timer tick check every 1s
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      if (
        room.phaseEndsAt &&
        room.pausedRemainingMs === null &&
        now >= room.phaseEndsAt
      ) {
        if (room.phase === 'CLUE_ROUND' || room.phase === 'DISCUSSION') {
          startVotingPhase(room, false);
        } else if (room.phase === 'VOTING') {
          resolveVotingOutcome(room);
        } else if (room.phase === 'FINAL_GUESS') {
          finalizeRound(room, '');
        } else if (room.phase === 'TRIVIA_QUESTION') {
          resolveTriviaRound(room);
        }
      }

      // Prune stale empty rooms older than 30 minutes
      const anyConnected = room.players.some((p) => p.isConnected !== false);
      if (!anyConnected && now - room.createdAt > 30 * 60 * 1000) {
        rooms.delete(code);
      }
    }
  }, 1000);

  // Vite Dev Middleware or Static Production Serve
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ONIRO server running at http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start ONIRO server:', err);
  process.exit(1);
});
