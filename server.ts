import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { WebSocket, WebSocketServer } from 'ws';
import { CLUBS_BY_ID } from './src/data/brazilianFootball.ts';
import { FORMATIONS } from './src/data/careerUtils.ts';
import { generateAiMatchNarration, generateAnthemNarrationOrRap, generateOpenWorldNpcReply } from './serverGemini.ts';
import type { CustomStadiumConfig, MatchStats } from './src/types/football.ts';
import type {
  AuthoritativeMatchFrame,
  LiveMatchInput,
  LobbyChatMessage,
  OnlineLeague,
  OnlineMatchMode,
  OnlineMatchRecord,
  OnlinePlayerProfile,
  OnlineRoomSummary,
  OnlineTournament,
  WsClientMessage,
  WsServerMessage,
} from './src/types/multiplayer.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DB_PATH = path.resolve(process.cwd(), '.fsm_br_online_db.json');
const MEDIA_CACHE_PATH = path.resolve(process.cwd(), '.fsm_br_media_cache.json');

// Pitch constants matching FootballEngine3D
const PITCH_HALF_X = 40;
const PITCH_HALF_Z = 25;
const GOAL_HALF_WIDTH = 4.2;
const GOAL_HEIGHT = 2.65;
const GOAL_DEPTH = 2.3;
const BALL_RADIUS = 0.25;
const HALF_DURATION_SECONDS = 75;

interface PersistedOnlineDb {
  profiles: Record<string, OnlinePlayerProfile>;
  leagues: OnlineLeague[];
  tournaments?: OnlineTournament[];
  recentMatches: OnlineMatchRecord[];
}

function createSeedDb(): PersistedOnlineDb {
  return {
    profiles: {},
    leagues: [
      {
        id: 'online_brasileirao',
        name: 'Liga Online Brasileirão Elite',
        description: 'Temporada oficial online aberta para todos os clubes da Série A e B.',
        competitionBadge: 'BRASILEIRÃO ONLINE',
        maxPlayers: 32,
        createdBy: 'FSM br Oficial',
        members: [],
        recentMatches: [],
      },
      {
        id: 'online_estaduais',
        name: 'Copa dos Estaduais Online',
        description: 'Represente o seu estado em confrontos diretos contra técnicos de todo o Brasil.',
        competitionBadge: 'ESTADUAIS ONLINE',
        maxPlayers: 32,
        createdBy: 'FSM br Oficial',
        members: [],
        recentMatches: [],
      },
      {
        id: 'online_relampago',
        name: 'Taça FSM br Relâmpago',
        description: 'Liga rápida ranqueada valendo pontos extras no ranking ELO nacional.',
        competitionBadge: 'TAÇA FSM br',
        maxPlayers: 16,
        createdBy: 'FSM br Oficial',
        members: [],
        recentMatches: [],
      },
    ],
    tournaments: [
      {
        id: 'tour_copa_fsm_1',
        name: 'Copa FSM br · Mata-Mata 4 Jogadores',
        trophyName: 'Troféu Brasil Online',
        maxPlayers: 4,
        status: 'open',
        participants: [],
        matches: [],
        championPlayerId: null,
        championNickname: null,
      },
    ],
    recentMatches: [],
  };
}

function loadDb(): PersistedOnlineDb {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedOnlineDb;
      if (parsed && Array.isArray(parsed.leagues) && parsed.profiles) {
        if (!Array.isArray(parsed.tournaments)) {
          parsed.tournaments = createSeedDb().tournaments;
        }
        return parsed;
      }
    }
  } catch {
    // Fallback to clean seed DB
  }
  return createSeedDb();
}

let db: PersistedOnlineDb = loadDb();
let mediaCache: Record<string, string | null> = {};
try {
  if (fs.existsSync(MEDIA_CACHE_PATH)) {
    mediaCache = JSON.parse(fs.readFileSync(MEDIA_CACHE_PATH, 'utf-8')) as Record<string, string | null>;
  }
} catch {
  mediaCache = {};
}
function saveMediaCache() {
  try {
    fs.writeFileSync(MEDIA_CACHE_PATH, JSON.stringify(mediaCache, null, 2), 'utf-8');
  } catch {
    // Ignore read-only fs errors
  }
}

let cachedNews: { fetchedAt: number; items: { id: string; title: string; summary: string; source: string; link: string; publishedAt: string; category: string }[] } = {
  fetchedAt: 0,
  items: [],
};
let saveTimer: NodeJS.Timeout | null = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
    } catch {
      // Ignore write errors in read-only environments
    }
  }, 400);
}

interface ClientSession {
  ws: WebSocket;
  playerId: string | null;
  nickname: string;
  clubId: string;
  roomId: string | null;
}

interface ServerSimPlayer {
  team: 'home' | 'away';
  slotIndex: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  anchorX: number;
  anchorZ: number;
  role: 'gk' | 'def' | 'mid' | 'att';
  name: string;
  pace: number;
  shooting: number;
  passing: number;
  tackleCd: number;
}

interface ActiveMatchRoom {
  summary: OnlineRoomSummary;
  homeInput: LiveMatchInput;
  awayInput: LiveMatchInput;
  homeActiveIdx: number;
  awayActiveIdx: number;
  ball: { x: number; y: number; z: number; vx: number; vy: number; vz: number };
  players: ServerSimPlayer[];
  phase: AuthoritativeMatchFrame['phase'];
  half: 1 | 2;
  elapsedHalfSeconds: number;
  phaseTimer: number;
  kickLock: number;
  lastTouchTeam: 'home' | 'away';
  lastTouchPlayerName: string;
  lastScorerName: string;
  lastScorerSide: 'home' | 'away' | '';
  possessionHome: number;
  possessionTotal: number;
  stats: MatchStats;
  interval: NodeJS.Timeout | null;
}

const sessions = new Set<ClientSession>();
const queue: { playerId: string; clubId: string; mode: OnlineMatchMode; leagueId: string | null; customStadium?: CustomStadiumConfig | null }[] = [];
const rooms = new Map<string, ActiveMatchRoom>();
const chatHistory: LobbyChatMessage[] = [];

function sendWs(ws: WebSocket, msg: WsServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function getSessionByPlayerId(playerId: string): ClientSession | undefined {
  for (const s of sessions) {
    if (s.playerId === playerId && s.ws.readyState === WebSocket.OPEN) return s;
  }
  return undefined;
}

function buildLobbyStateFor(playerId: string | null): WsServerMessage {
  const onlineIds = new Set<string>();
  for (const s of sessions) {
    if (s.playerId && s.ws.readyState === WebSocket.OPEN) onlineIds.add(s.playerId);
  }

  const profile: OnlinePlayerProfile =
    (playerId && db.profiles[playerId]) || {
      playerId: playerId ?? 'anon',
      nickname: 'Técnico BR',
      clubId: 'flamengo',
      elo: 1000,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      matchesPlayed: 0,
      tournamentsWon: 0,
      online: true,
    };

  const leaderboard = Object.values(db.profiles)
    .map((p) => ({ ...p, online: onlineIds.has(p.playerId) }))
    .sort((a, b) => b.elo - a.elo || b.wins - a.wins)
    .slice(0, 50);

  const activeRooms = Array.from(rooms.values())
    .filter((r) => r.summary.status !== 'finished')
    .map((r) => r.summary);

  return {
    type: 'lobby:state',
    onlineCount: onlineIds.size,
    queueCount: queue.length,
    profile: { ...profile, online: true },
    rooms: activeRooms,
    leagues: db.leagues,
    tournaments: db.tournaments ?? [],
    leaderboard,
    recentMatches: db.recentMatches.slice(0, 20),
    chat: chatHistory.slice(-30),
  };
}

function broadcastLobbyState() {
  for (const s of sessions) {
    if (s.ws.readyState === WebSocket.OPEN) {
      sendWs(s.ws, buildLobbyStateFor(s.playerId));
    }
  }
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function initServerMatchPlayers(homeClubId: string, awayClubId: string): ServerSimPlayer[] {
  const result: ServerSimPlayer[] = [];
  const slots = FORMATIONS['4-3-3'];
  const buildTeam = (clubId: string, team: 'home' | 'away') => {
    const club = CLUBS_BY_ID[clubId] ?? CLUBS_BY_ID['flamengo'];
    const dir = team === 'home' ? 1 : -1;
    slots.forEach((slot, i) => {
      const p = club.squad[i % club.squad.length];
      const anchorX = slot.x * (PITCH_HALF_X - 2) * dir;
      const anchorZ = slot.z * (PITCH_HALF_Z - 2) * dir;
      result.push({
        team,
        slotIndex: i,
        x: anchorX,
        z: anchorZ,
        vx: 0,
        vz: 0,
        facing: dir > 0 ? Math.PI / 2 : -Math.PI / 2,
        anchorX,
        anchorZ,
        role: slot.role,
        name: p.name,
        pace: p.pace,
        shooting: p.shooting,
        passing: p.passing,
        tackleCd: 0,
      });
    });
  };
  buildTeam(homeClubId, 'home');
  buildTeam(awayClubId, 'away');
  return result;
}

function resetServerKickoff(room: ActiveMatchRoom, kickoffSide: 'home' | 'away') {
  room.ball = { x: 0, y: BALL_RADIUS, z: 0, vx: 0, vy: 0, vz: 0 };
  for (const p of room.players) {
    let kx = p.anchorX;
    if (p.team === 'home' && kx > -1.5) kx = -3.2;
    if (p.team === 'away' && kx < 1.5) kx = 3.2;
    p.x = kx;
    p.z = p.anchorZ;
    p.vx = 0;
    p.vz = 0;
    p.facing = p.team === 'home' ? Math.PI / 2 : -Math.PI / 2;
  }
  const strikerIdx = kickoffSide === 'home' ? 10 : 21;
  const st = room.players[strikerIdx];
  if (st) {
    st.x = kickoffSide === 'home' ? -0.9 : 0.9;
    st.z = 0;
  }
}

function buildFrame(room: ActiveMatchRoom): AuthoritativeMatchFrame {
  const frac = Math.min(1, room.elapsedHalfSeconds / HALF_DURATION_SECONDS);
  const minsFloat = (room.half === 1 ? 0 : 45) + frac * 45;
  const clockMinutes = Math.floor(minsFloat);
  const clockSeconds = Math.floor((minsFloat - clockMinutes) * 60);

  return {
    roomId: room.summary.roomId,
    homeGoals: room.stats.homeGoals,
    awayGoals: room.stats.awayGoals,
    clockMinutes,
    clockSeconds,
    half: room.half,
    phase: room.phase,
    lastScorerName: room.lastScorerName,
    lastScorerSide: room.lastScorerSide,
    homeActiveIdx: room.homeActiveIdx,
    awayActiveIdx: room.awayActiveIdx,
    ball: { ...room.ball },
    players: room.players.map((p) => ({
      x: Number(p.x.toFixed(2)),
      z: Number(p.z.toFixed(2)),
      vx: Number(p.vx.toFixed(2)),
      vz: Number(p.vz.toFixed(2)),
      facing: Number(p.facing.toFixed(2)),
    })),
    stats: { ...room.stats },
  };
}

function startAuthoritativeMatch(room: ActiveMatchRoom) {
  room.summary.status = 'playing';
  room.players = initServerMatchPlayers(room.summary.hostClubId, room.summary.awayClubId ?? 'palmeiras');
  room.homeActiveIdx = 10;
  room.awayActiveIdx = 21;
  room.phase = 'kickoff';
  room.phaseTimer = 1.2;
  resetServerKickoff(room, 'home');

  const homeSession = getSessionByPlayerId(room.summary.hostPlayerId);
  const awaySession = room.summary.awayPlayerId ? getSessionByPlayerId(room.summary.awayPlayerId) : undefined;
  const startFrame = buildFrame(room);

  if (homeSession) sendWs(homeSession.ws, { type: 'match:start', room: room.summary, side: 'home', frame: startFrame });
  if (awaySession) sendWs(awaySession.ws, { type: 'match:start', room: room.summary, side: 'away', frame: startFrame });

  broadcastLobbyState();

  const dt = 0.05; // 20Hz authoritative tick
  room.interval = setInterval(() => {
    stepServerMatch(room, dt);
    const frame = buildFrame(room);
    const hs = getSessionByPlayerId(room.summary.hostPlayerId);
    const as = room.summary.awayPlayerId ? getSessionByPlayerId(room.summary.awayPlayerId) : undefined;
    if (hs) sendWs(hs.ws, { type: 'match:frame', frame });
    if (as) sendWs(as.ws, { type: 'match:frame', frame });

    if (room.phase === 'fulltime') {
      finalizeServerMatch(room, frame);
    }
  }, 50);
}

function serverPass(room: ActiveMatchRoom, passerIdx: number, isThrough: boolean) {
  const passer = room.players[passerIdx];
  if (!passer) return;
  const dir = passer.team === 'home' ? 1 : -1;
  const fx = Math.sin(passer.facing);
  const fz = Math.cos(passer.facing);

  let bestIdx = -1;
  let bestScore = -Infinity;
  for (let i = 0; i < room.players.length; i++) {
    const mate = room.players[i];
    if (mate.team !== passer.team || i === passerIdx) continue;
    const dx = mate.x - passer.x;
    const dz = mate.z - passer.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.5 || dist > 48) continue;
    const align = (dx / dist) * fx + (dz / dist) * fz;
    const fwd = (mate.x - passer.x) * dir * (isThrough ? 0.05 : 0.015);
    const score = align * 2.2 + fwd - Math.abs(dist - 14) * 0.02;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  if (bestIdx === -1) return;
  const target = room.players[bestIdx];
  const tx = Math.max(-PITCH_HALF_X + 2, Math.min(PITCH_HALF_X - 2, target.x + (isThrough ? dir * 5 : 0)));
  const dx = tx - room.ball.x;
  const dz = target.z - room.ball.z;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = Math.min(25, Math.max(12, 11 + dist * 0.42));

  room.ball.vx = (dx / dist) * speed;
  room.ball.vy = isThrough ? 4.2 : 1.0;
  room.ball.vz = (dz / dist) * speed;
  room.kickLock = 0.22;
  room.lastTouchTeam = passer.team;
  room.lastTouchPlayerName = passer.name;
  if (passer.team === 'home') {
    room.stats.homePasses++;
    if (target.role !== 'gk') room.homeActiveIdx = bestIdx;
  } else {
    room.stats.awayPasses++;
    if (target.role !== 'gk') room.awayActiveIdx = bestIdx;
  }
}

function serverShoot(room: ActiveMatchRoom, shooterIdx: number, power: number) {
  const shooter = room.players[shooterIdx];
  if (!shooter) return;
  const goalX = shooter.team === 'home' ? PITCH_HALF_X : -PITCH_HALF_X;
  const aimZ = Math.max(-3.5, Math.min(3.5, Math.cos(shooter.facing) * 3.1));
  const dx = goalX - room.ball.x;
  const dz = aimZ - room.ball.z;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = 21 + power * 17;

  room.ball.vx = (dx / dist) * speed;
  room.ball.vy = 2.2 + power * 4.5;
  room.ball.vz = (dz / dist) * speed;
  room.kickLock = 0.26;
  room.lastTouchTeam = shooter.team;
  room.lastTouchPlayerName = shooter.name;

  if (shooter.team === 'home') {
    room.stats.homeShots++;
    if (Math.abs(aimZ) < GOAL_HALF_WIDTH + 0.5) room.stats.homeShotsOnTarget++;
  } else {
    room.stats.awayShots++;
    if (Math.abs(aimZ) < GOAL_HALF_WIDTH + 0.5) room.stats.awayShotsOnTarget++;
  }
}

function stepServerMatch(room: ActiveMatchRoom, dt: number) {
  if (room.kickLock > 0) room.kickLock = Math.max(0, room.kickLock - dt);

  if (room.phase === 'kickoff') {
    room.phaseTimer -= dt;
    if (room.phaseTimer <= 0) room.phase = 'playing';
    return;
  }

  if (room.phase === 'goal') {
    room.phaseTimer -= dt;
    stepServerBall(room, dt);
    if (room.phaseTimer <= 0) {
      resetServerKickoff(room, room.lastTouchTeam === 'home' ? 'away' : 'home');
      room.phase = 'kickoff';
      room.phaseTimer = 1.0;
    }
    return;
  }

  if (room.phase !== 'playing') return;

  room.elapsedHalfSeconds += dt;
  if (room.elapsedHalfSeconds >= HALF_DURATION_SECONDS) {
    if (room.half === 1) {
      room.phase = 'halftime';
    } else {
      room.phase = 'fulltime';
    }
    return;
  }

  stepServerBall(room, dt);

  // Process edge-triggered actions for both human players
  const handleHumanActions = (activeIdx: number, input: LiveMatchInput, side: 'home' | 'away') => {
    const p = room.players[activeIdx];
    if (!p) return;
    const distBall = Math.hypot(p.x - room.ball.x, p.z - room.ball.z);
    if (input.passPressed) {
      input.passPressed = false;
      if (distBall < 2.3) {
        serverPass(room, activeIdx, false);
      } else {
        // Switch to closest teammate
        let best = activeIdx;
        let bestD = Infinity;
        const start = side === 'home' ? 1 : 12;
        const end = side === 'home' ? 11 : 22;
        for (let i = start; i < end; i++) {
          const d = Math.hypot(room.players[i].x - room.ball.x, room.players[i].z - room.ball.z);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        if (side === 'home') room.homeActiveIdx = best;
        else room.awayActiveIdx = best;
      }
    }
    if (input.throughPressed) {
      input.throughPressed = false;
      if (distBall < 2.4) serverPass(room, activeIdx, true);
    }
    if (input.shootPower && input.shootPower > 0) {
      const pwr = input.shootPower;
      input.shootPower = 0;
      if (distBall < 2.5) serverShoot(room, activeIdx, pwr);
    }
    if (input.tacklePressed) {
      input.tacklePressed = false;
      if (p.tackleCd <= 0) {
        p.tackleCd = 0.6;
        p.vx += Math.sin(p.facing) * 7;
        p.vz += Math.cos(p.facing) * 7;
        if (distBall < 2.1) {
          room.ball.vx = Math.sin(p.facing) * 11;
          room.ball.vz = Math.cos(p.facing) * 11;
          room.kickLock = 0.2;
          room.lastTouchTeam = side;
        }
      }
    }
  };

  handleHumanActions(room.homeActiveIdx, room.homeInput, 'home');
  handleHumanActions(room.awayActiveIdx, room.awayInput, 'away');

  // Closest AI chaser per team
  let closestHome: number = -1;
  let closestHomeD = Infinity;
  let closestAway: number = -1;
  let closestAwayD = Infinity;
  for (let i = 0; i < room.players.length; i++) {
    const p = room.players[i];
    if (p.role === 'gk') continue;
    const d = Math.hypot(p.x - room.ball.x, p.z - room.ball.z);
    if (p.team === 'home' && i !== room.homeActiveIdx && d < closestHomeD) {
      closestHomeD = d;
      closestHome = i;
    }
    if (p.team === 'away' && i !== room.awayActiveIdx && d < closestAwayD) {
      closestAwayD = d;
      closestAway = i;
    }
  }

  for (let i = 0; i < room.players.length; i++) {
    const p = room.players[i];
    if (p.tackleCd > 0) p.tackleCd = Math.max(0, p.tackleCd - dt);
    const maxSpd = 8.4 * (0.85 + (p.pace / 100) * 0.25);

    if (i === room.homeActiveIdx || i === room.awayActiveIdx) {
      const inp = i === room.homeActiveIdx ? room.homeInput : room.awayInput;
      const len = Math.hypot(inp.moveX, inp.moveZ);
      if (len > 0.05) {
        const nx = inp.moveX / len;
        const nz = inp.moveZ / len;
        const spd = maxSpd * (inp.sprint ? 1.24 : 1.0);
        p.vx = nx * spd;
        p.vz = nz * spd;
        p.facing = Math.atan2(nx, nz);
      } else {
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
    } else if (p.role === 'gk') {
      const gx = p.team === 'home' ? -PITCH_HALF_X + 1.3 : PITCH_HALF_X - 1.3;
      const gz = Math.max(-GOAL_HALF_WIDTH + 0.5, Math.min(GOAL_HALF_WIDTH - 0.5, room.ball.z * 0.42));
      const dx = gx - p.x;
      const dz = gz - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.15) {
        p.vx = (dx / d) * Math.min(7.2, d * 5);
        p.vz = (dz / d) * Math.min(7.2, d * 5);
      } else {
        p.vx = 0;
        p.vz = 0;
      }
      p.facing = Math.atan2(room.ball.x - p.x, room.ball.z - p.z);
      if (Math.hypot(p.x - room.ball.x, p.z - room.ball.z) < 2.2 && room.kickLock <= 0 && room.ball.y < GOAL_HEIGHT) {
        const dir = p.team === 'home' ? 1 : -1;
        room.ball.vx = dir * 18;
        room.ball.vy = 5;
        room.ball.vz = (Math.random() - 0.5) * 14;
        room.kickLock = 0.35;
        room.lastTouchTeam = p.team;
      }
    } else {
      const isChaser =
        (i === closestHome && Math.hypot(room.players[room.homeActiveIdx].x - room.ball.x, room.players[room.homeActiveIdx].z - room.ball.z) > 9) ||
        (i === closestAway && Math.hypot(room.players[room.awayActiveIdx].x - room.ball.x, room.players[room.awayActiveIdx].z - room.ball.z) > 9);
      const tx = isChaser ? room.ball.x : Math.max(-PITCH_HALF_X + 3, Math.min(PITCH_HALF_X - 3, p.anchorX + (room.ball.x - p.anchorX) * 0.32));
      const tz = isChaser ? room.ball.z : Math.max(-PITCH_HALF_Z + 2, Math.min(PITCH_HALF_Z - 2, p.anchorZ + room.ball.z * 0.22));
      const dx = tx - p.x;
      const dz = tz - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.4) {
        const spd = Math.min(maxSpd * 0.88, d * 3.4);
        p.vx = (dx / d) * spd;
        p.vz = (dz / d) * spd;
        p.facing = Math.atan2(dx, dz);
      } else {
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
    }

    p.x = Math.max(-PITCH_HALF_X - 1, Math.min(PITCH_HALF_X + 1, p.x + p.vx * dt));
    p.z = Math.max(-PITCH_HALF_Z - 1, Math.min(PITCH_HALF_Z + 1, p.z + p.vz * dt));

    // Dribble / AI touch
    if (Math.hypot(p.x - room.ball.x, p.z - room.ball.z) < 1.15 && room.ball.y < 1.3 && room.kickLock <= 0) {
      room.lastTouchTeam = p.team;
      room.lastTouchPlayerName = p.name;
      if (i === room.homeActiveIdx || i === room.awayActiveIdx) {
        const fx = Math.sin(p.facing);
        const fz = Math.cos(p.facing);
        const spd = Math.max(5.5, Math.hypot(p.vx, p.vz) * 1.15);
        room.ball.x = p.x + fx * 0.85;
        room.ball.z = p.z + fz * 0.85;
        room.ball.vx = fx * spd;
        room.ball.vz = fz * spd;
      } else if (p.role !== 'gk') {
        const oppGoalX = p.team === 'home' ? PITCH_HALF_X : -PITCH_HALF_X;
        if (Math.hypot(oppGoalX - p.x, p.z) < 20 && Math.random() < 0.08) {
          serverShoot(room, i, 0.72);
        } else {
          serverPass(room, i, false);
        }
      }
    }
  }

  if (room.lastTouchTeam === 'home') room.possessionHome++;
  room.possessionTotal++;
  room.stats.homePossession = Math.round((room.possessionHome / room.possessionTotal) * 100);
  room.stats.awayPossession = 100 - room.stats.homePossession;
}

function stepServerBall(room: ActiveMatchRoom, dt: number) {
  room.ball.vy -= 19.6 * dt;
  room.ball.vx *= Math.pow(0.92, dt);
  room.ball.vz *= Math.pow(0.92, dt);
  room.ball.x += room.ball.vx * dt;
  room.ball.y += room.ball.vy * dt;
  room.ball.z += room.ball.vz * dt;

  if (room.ball.y < BALL_RADIUS) {
    room.ball.y = BALL_RADIUS;
    room.ball.vy = Math.abs(room.ball.vy) > 1.2 ? -room.ball.vy * 0.58 : 0;
    room.ball.vx *= Math.pow(0.46, dt);
    room.ball.vz *= Math.pow(0.46, dt);
  }

  if (room.phase === 'playing' && room.ball.y < GOAL_HEIGHT && Math.abs(room.ball.z) < GOAL_HALF_WIDTH - 0.12) {
    if (room.ball.x > PITCH_HALF_X + BALL_RADIUS * 0.4) {
      room.phase = 'goal';
      room.phaseTimer = 2.4;
      room.stats.homeGoals++;
      room.lastScorerSide = 'home';
      room.lastScorerName = room.lastTouchTeam === 'home' ? room.lastTouchPlayerName : room.players[10].name;
      return;
    }
    if (room.ball.x < -PITCH_HALF_X - BALL_RADIUS * 0.4) {
      room.phase = 'goal';
      room.phaseTimer = 2.4;
      room.stats.awayGoals++;
      room.lastScorerSide = 'away';
      room.lastScorerName = room.lastTouchTeam === 'away' ? room.lastTouchPlayerName : room.players[21].name;
      return;
    }
  }

  if (Math.abs(room.ball.x) > PITCH_HALF_X) {
    room.ball.vx *= 0.85;
    if (room.ball.x > PITCH_HALF_X + GOAL_DEPTH) room.ball.x = PITCH_HALF_X + GOAL_DEPTH;
    if (room.ball.x < -PITCH_HALF_X - GOAL_DEPTH) room.ball.x = -PITCH_HALF_X - GOAL_DEPTH;
  }

  if (room.phase === 'playing') {
    if (Math.abs(room.ball.z) > PITCH_HALF_Z + 0.6) {
      room.ball.z = Math.sign(room.ball.z) * (PITCH_HALF_Z - 0.6);
      room.ball.vz = -Math.sign(room.ball.z) * 4.5;
    }
    if (Math.abs(room.ball.x) > PITCH_HALF_X + 0.8 && Math.abs(room.ball.z) >= GOAL_HALF_WIDTH) {
      const side = Math.sign(room.ball.x);
      room.ball.x = side * (PITCH_HALF_X - 5.5);
      room.ball.z = 0;
      room.ball.vx = -side * 12;
      room.ball.vy = 3.2;
    }
  }
}

function finalizeServerMatch(room: ActiveMatchRoom, frame: AuthoritativeMatchFrame) {
  if (room.interval) {
    clearInterval(room.interval);
    room.interval = null;
  }
  room.summary.status = 'finished';

  const mode: OnlineMatchMode = room.summary.mode ?? 'ranked';
  const homeId = room.summary.hostPlayerId;
  const awayId = room.summary.awayPlayerId ?? 'guest';
  const hp = db.profiles[homeId];
  const ap = db.profiles[awayId];

  if (hp && ap) {
    const hg = frame.homeGoals;
    const ag = frame.awayGoals;
    hp.matchesPlayed++;
    ap.matchesPlayed++;
    hp.goalsFor += hg;
    hp.goalsAgainst += ag;
    ap.goalsFor += ag;
    ap.goalsAgainst += hg;

    if (hg > ag) {
      hp.wins++;
      ap.losses++;
    } else if (hg < ag) {
      ap.wins++;
      hp.losses++;
    } else {
      hp.draws++;
      ap.draws++;
    }

    // ELO updates only in Ranked or Tournament matches (Friendly stays unranked)
    if (mode !== 'friendly') {
      const expHome = 1 / (1 + Math.pow(10, (ap.elo - hp.elo) / 400));
      const scoreHome = hg > ag ? 1 : hg < ag ? 0 : 0.5;
      const k = mode === 'tournament' ? 40 : 32;
      const delta = Math.round(k * (scoreHome - expHome));
      hp.elo = Math.max(600, hp.elo + delta);
      ap.elo = Math.max(600, ap.elo - delta);
    }
  }

  const record: OnlineMatchRecord = {
    id: `m-${Date.now()}`,
    leagueId: room.summary.leagueId,
    leagueName:
      room.summary.leagueName ??
      (mode === 'friendly' ? 'Amistoso Online' : mode === 'tournament' ? 'Torneio Mata-Mata' : 'Liga Ranqueada'),
    mode,
    homePlayerId: homeId,
    homeNickname: room.summary.hostNickname,
    homeClubId: room.summary.hostClubId,
    awayPlayerId: awayId,
    awayNickname: room.summary.awayNickname ?? 'Visitante',
    awayClubId: room.summary.awayClubId ?? 'palmeiras',
    homeGoals: frame.homeGoals,
    awayGoals: frame.awayGoals,
    playedAt: new Date().toISOString(),
  };

  db.recentMatches.unshift(record);
  db.recentMatches = db.recentMatches.slice(0, 40);

  // Advance Tournament Bracket if applicable
  if (room.summary.tournamentId && room.summary.tournamentMatchId && db.tournaments) {
    const tour = db.tournaments.find((t) => t.id === room.summary.tournamentId);
    const tm = tour?.matches.find((m) => m.id === room.summary.tournamentMatchId);
    if (tour && tm) {
      tm.homeGoals = frame.homeGoals;
      tm.awayGoals = frame.awayGoals;
      const winnerId = frame.homeGoals >= frame.awayGoals ? homeId : awayId;
      tm.winnerPlayerId = winnerId;

      if (tm.round === 'semifinal') {
        const semis = tour.matches.filter((m) => m.round === 'semifinal');
        const fin = tour.matches.find((m) => m.round === 'final');
        if (semis.every((s) => s.winnerPlayerId) && fin) {
          const w1 = tour.participants.find((p) => p.playerId === semis[0].winnerPlayerId)!;
          const w2 = tour.participants.find((p) => p.playerId === semis[1].winnerPlayerId)!;
          fin.homePlayerId = w1.playerId;
          fin.homeNickname = w1.nickname;
          fin.homeClubId = w1.clubId;
          fin.awayPlayerId = w2.playerId;
          fin.awayNickname = w2.nickname;
          fin.awayClubId = w2.clubId;
          tour.status = 'final';

          const s1 = getSessionByPlayerId(w1.playerId);
          const s2 = getSessionByPlayerId(w2.playerId);
          if (s1 && s2) {
            const finalRoom = createRoomObject(
              s1,
              w1.clubId,
              null,
              { playerId: w2.playerId, nickname: w2.nickname, clubId: w2.clubId },
              null,
              'tournament',
              tour.id,
              fin.id
            );
            fin.roomId = finalRoom.summary.roomId;
            s1.roomId = finalRoom.summary.roomId;
            s2.roomId = finalRoom.summary.roomId;
            setTimeout(() => startAuthoritativeMatch(finalRoom), 1800);
          }
        }
      } else if (tm.round === 'final') {
        tour.status = 'finished';
        tour.championPlayerId = winnerId;
        const champ = tour.participants.find((p) => p.playerId === winnerId);
        tour.championNickname = champ?.nickname ?? null;
        if (db.profiles[winnerId]) {
          db.profiles[winnerId].tournamentsWon = (db.profiles[winnerId].tournamentsWon ?? 0) + 1;
        }
      }
    }
  }

  // Update Online League Standings if match is linked to a league
  if (room.summary.leagueId) {
    const league = db.leagues.find((l) => l.id === room.summary.leagueId);
    if (league) {
      league.recentMatches.unshift(record);
      league.recentMatches = league.recentMatches.slice(0, 20);

      const ensureMember = (pid: string, nick: string, cid: string) => {
        let m = league.members.find((x) => x.playerId === pid);
        if (!m) {
          m = {
            playerId: pid,
            nickname: nick,
            clubId: cid,
            played: 0,
            won: 0,
            drawn: 0,
            lost: 0,
            gf: 0,
            ga: 0,
            gd: 0,
            points: 0,
          };
          league.members.push(m);
        }
        return m;
      };

      const hm = ensureMember(homeId, room.summary.hostNickname, room.summary.hostClubId);
      const am = ensureMember(awayId, room.summary.awayNickname ?? 'Visitante', room.summary.awayClubId ?? 'palmeiras');

      hm.played++;
      am.played++;
      hm.gf += frame.homeGoals;
      hm.ga += frame.awayGoals;
      am.gf += frame.awayGoals;
      am.ga += frame.homeGoals;
      hm.gd = hm.gf - hm.ga;
      am.gd = am.gf - am.ga;

      if (frame.homeGoals > frame.awayGoals) {
        hm.won++;
        hm.points += 3;
        am.lost++;
      } else if (frame.homeGoals < frame.awayGoals) {
        am.won++;
        am.points += 3;
        hm.lost++;
      } else {
        hm.drawn++;
        am.drawn++;
        hm.points += 1;
        am.points += 1;
      }

      league.members.sort((a, b) => b.points - a.points || b.won - a.won || b.gd - a.gd || b.gf - a.gf);
    }
  }

  scheduleSave();

  const hs = getSessionByPlayerId(homeId);
  const as = getSessionByPlayerId(awayId);
  if (hs) {
    hs.roomId = null;
    sendWs(hs.ws, { type: 'match:ended', roomId: room.summary.roomId, frame, record });
  }
  if (as) {
    as.roomId = null;
    sendWs(as.ws, { type: 'match:ended', roomId: room.summary.roomId, frame, record });
  }

  rooms.delete(room.summary.roomId);
  broadcastLobbyState();
}

function createRoomObject(
  host: ClientSession,
  clubId: string,
  leagueId: string | null,
  away?: { playerId: string; nickname: string; clubId: string },
  customStadium?: CustomStadiumConfig | null,
  mode: OnlineMatchMode = 'ranked',
  tournamentId?: string | null,
  tournamentMatchId?: string | null
): ActiveMatchRoom {
  const roomId = `room-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const league = leagueId ? db.leagues.find((l) => l.id === leagueId) : undefined;
  const summary: OnlineRoomSummary = {
    roomId,
    code: generateRoomCode(),
    mode,
    hostPlayerId: host.playerId!,
    hostNickname: host.nickname,
    hostClubId: clubId,
    awayPlayerId: away ? away.playerId : null,
    awayNickname: away ? away.nickname : null,
    awayClubId: away ? away.clubId : null,
    leagueId: league ? league.id : null,
    leagueName: league ? league.name : null,
    tournamentId: tournamentId ?? null,
    tournamentMatchId: tournamentMatchId ?? null,
    customStadium: customStadium ?? null,
    status: away ? 'playing' : 'waiting',
  };

  const room: ActiveMatchRoom = {
    summary,
    homeInput: { moveX: 0, moveZ: 0, sprint: false },
    awayInput: { moveX: 0, moveZ: 0, sprint: false },
    homeActiveIdx: 10,
    awayActiveIdx: 21,
    ball: { x: 0, y: BALL_RADIUS, z: 0, vx: 0, vy: 0, vz: 0 },
    players: [],
    phase: 'kickoff',
    half: 1,
    elapsedHalfSeconds: 0,
    phaseTimer: 1.2,
    kickLock: 0,
    lastTouchTeam: 'home',
    lastTouchPlayerName: '',
    lastScorerName: '',
    lastScorerSide: '',
    possessionHome: 1,
    possessionTotal: 2,
    stats: {
      homeGoals: 0,
      awayGoals: 0,
      homeShots: 0,
      awayShots: 0,
      homeShotsOnTarget: 0,
      awayShotsOnTarget: 0,
      homePossession: 50,
      awayPossession: 50,
      homePasses: 0,
      awayPasses: 0,
    },
    interval: null,
  };
  rooms.set(roomId, room);
  return room;
}

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, onlineSessions: sessions.size, activeRooms: rooms.size });
  });

  app.get('/api/multiplayer/overview', (_req, res) => {
    res.json({
      leagues: db.leagues,
      tournaments: db.tournaments ?? [],
      leaderboard: Object.values(db.profiles).sort((a, b) => b.elo - a.elo).slice(0, 30),
      recentMatches: db.recentMatches.slice(0, 20),
    });
  });

  const WIKI_UA = 'FSMBRFootballGame/1.0 (https://fsm-br.app; support@fsm-br.app)';

  const WIKI_PLAYER_TITLES: Record<string, string> = {
    pedro: 'Pedro Guilherme Abreu dos Santos',
    hulk: 'Hulk (futebolista)',
    cassio: 'Cássio Ramos',
    fabio: 'Fábio Deivson Lopes Maciel',
    rafael: 'Rafael Pires Monteiro',
    everson: 'Everson Felipe Marques Pires',
    jorginho: 'Jorginho (futebolista, 1991)',
    luciano: 'Luciano da Rocha Neves',
    fernandinho: 'Fernando Luiz Roza',
    ganso: 'Paulo Henrique Ganso',
    'paulo henrique ganso': 'Paulo Henrique Ganso',
    'agustin rossi': 'Agustín Rossi',
    rossi: 'Agustín Rossi',
    'giorgian de arrascaeta': 'Giorgian De Arrascaeta',
    arrascaeta: 'Giorgian De Arrascaeta',
    'bruno henrique': 'Bruno Henrique (futebolista, 1990)',
    'gabriel barbosa': 'Gabriel Barbosa',
    gabigol: 'Gabriel Barbosa',
    'everton cebolinha': 'Everton Sousa Soares',
    'carlos miguel': 'Carlos Miguel (futebolista)',
    murilo: 'Murilo Cerqueira',
    mauricio: 'Maurício Magalhães Prado',
    'marlon freitas': 'Marlon Freitas',
    'andreas pereira': 'Andreas Pereira',
    'gustavo gomez': 'Gustavo Gómez',
    'raphael veiga': 'Raphael Veiga',
    'vitor roque': 'Vitor Roque',
    'felipe angelim': 'Felipe Anderson',
    'felipe anderson': 'Felipe Anderson',
    'hugo souza': 'Hugo Souza',
    'rodrigo garro': 'Rodrigo Garro',
    'memphis depay': 'Memphis Depay',
    'yuri alberto': 'Yuri Alberto',
    'gabriel paulista': 'Gabriel Paulista',
    'andre ramalho': 'André Ramalho',
    raniele: 'Raniele',
    'breno bidon': 'Breno Bidon',
    matheuzinho: 'Matheuzinho (futebolista, 2000)',
    'jonathan calleri': 'Jonathan Calleri',
    'lucas moura': 'Lucas Moura',
    'robert arboleda': 'Robert Arboleda',
    'alan franco': 'Alan Franco (futebolista, 1996)',
    'pablo maia': 'Pablo Maia',
    wendell: 'Wendell Nascimento Borges',
    ferreira: 'Aldemir dos Santos Ferreira',
    neymar: 'Neymar',
    'philippe coutinho': 'Philippe Coutinho',
    'gabriel brazao': 'Gabriel Brazão',
    rodinei: 'Rodinei Marcelo de Almeida',
    'lucas verissimo': 'Lucas Veríssimo',
    'luan peres': 'Luan Peres',
    'willian arao': 'Willian Arão',
    'matheus pereira': 'Matheus Pereira (futebolista, 1996)',
    'kaio jorge': 'Kaio Jorge',
    gerson: 'Gerson Santos da Silva',
    'fabricio bruno': 'Fabrício Bruno',
    william: 'William Furtado',
    'lucas romero': 'Lucas Romero',
    'matheus henrique': 'Matheus Henrique',
    'gustavo scarpa': 'Gustavo Scarpa',
    'renan lodi': 'Renan Lodi',
    'junior alonso': 'Junior Alonso',
    lyanco: 'Lyanco',
    dudu: 'Eduardo Pereira Rodrigues',
    'arthur cabral': 'Arthur Cabral',
    'alex telles': 'Alex Telles',
    danilo: 'Danilo dos Santos de Oliveira',
    allan: 'Allan Marques Loureiro',
    'junior santos': 'Júnior Santos',
    'thiago silva': 'Thiago Silva',
    'german cano': 'Germán Cano',
    keno: 'Marcos da Silva França',
    'agustin canobbio': 'Agustín Canobbio',
    'pablo vegetti': 'Pablo Vegetti',
    'leo jardim': 'Léo Jardim',
    'dimitri payet': 'Dimitri Payet',
    'lucas piton': 'Lucas Piton',
    'sergio rochet': 'Sergio Rochet',
    'alan patrick': 'Alan Patrick',
    'rafael borre': 'Rafael Santos Borré',
    vitao: 'Vitão',
    'gabriel mercado': 'Gabriel Mercado',
    'thiago maia': 'Thiago Maia',
    wesley: 'Wesley Ribeiro Silva',
    'agustin marchesin': 'Agustín Marchesín',
    'walter kannemann': 'Walter Kannemann',
    'martin braithwaite': 'Martin Braithwaite',
    'yeferson soteldo': 'Yeferson Soteldo',
    'franco cristaldo': 'Franco Cristaldo',
    'mathias villasanti': 'Mathías Villasanti',
    'everton ribeiro': 'Éverton Ribeiro',
    'marcos felipe': 'Marcos Felipe de Freitas Monteiro',
    'caio alexandre': 'Caio Alexandre',
    'jean lucas': 'Jean Lucas',
    cauly: 'Cauly Oliveira Souza',
    everaldo: 'Everaldo Stum',
    'lucas arcanjo': 'Lucas Arcanjo',
    alerrandro: 'Alerrandro',
    'joao ricardo': 'João Ricardo',
    'juan lucero': 'Juan Martín Lucero',
    'tomas pochettino': 'Tomás Pochettino',
    'yago pikachu': 'Yago Pikachu',
    'pedro raul': 'Pedro Raul',
    'lucas lima': 'Lucas Lima',
    pablo: 'Pablo Felipe Teixeira',
    nene: 'Nenê (futebolista)',
    gilberto: 'Gilberto Moraes Júnior',
    'vagner love': 'Vágner Love',
    bolasie: 'Yannick Bolasie',
    'alex muralha': 'Alex Muralha',
    'erick pulgar': 'Erick Pulgar',
    'leo ortiz': 'Léo Ortiz',
    'leo pereira': 'Léo Pereira',
    'alex sandro': 'Alex Sandro',
    'emerson royal': 'Emerson Royal',
    'gonzalo plata': 'Gonzalo Plata',
    'samuel lino': 'Samuel Lino',
    'flaco lopez': 'José Manuel López',
    'jose manuel lopez': 'José Manuel López',
    'jhon arias': 'Jhon Arias',
    'paulinho': 'Paulinho (futebolista, 2000)',
    'igor jesus': 'Igor Jesus (futebolista, 2001)',
    'luiz henrique': 'Luiz Henrique (futebolista, 2001)',
    'thiago almada': 'Thiago Almada',
    'jefferson savarino': 'Jefferson Savarino',
    'savarino': 'Jefferson Savarino',
    'guilherme arana': 'Guilherme Arana',
    'weverton': 'Weverton Pereira da Silva',
    'joaquin piquerez': 'Joaquín Piquerez',
    'piquerez': 'Joaquín Piquerez',
    'filipe luis': 'Filipe Luís',
    // Seleção Brasileira & Estrelas Globais (2025/2026)
    'lionel messi': 'Lionel Messi',
    messi: 'Lionel Messi',
    'cristiano ronaldo': 'Cristiano Ronaldo',
    'kylian mbappe': 'Kylian Mbappé',
    mbappe: 'Kylian Mbappé',
    'erling haaland': 'Erling Haaland',
    haaland: 'Erling Haaland',
    'vinicius junior': 'Vinícius Júnior',
    'vini jr': 'Vinícius Júnior',
    'jude bellingham': 'Jude Bellingham',
    bellingham: 'Jude Bellingham',
    'lamine yamal': 'Lamine Yamal',
    yamal: 'Lamine Yamal',
    rodrygo: 'Rodrygo Goes',
    raphinha: 'Raphinha',
    'robert lewandowski': 'Robert Lewandowski',
    pedri: 'Pedri',
    gavi: 'Gavi (futebolista)',
    'pau cubarsi': 'Pau Cubarsí',
    'joan garcia': 'Joan García',
    'alejandro balde': 'Alejandro Balde',
    'fermin lopez': 'Fermín López',
    'ferran torres': 'Ferran Torres',
    'frenkie de jong': 'Frenkie de Jong',
    'dani olmo': 'Dani Olmo',
    'jules kounde': 'Jules Koundé',
    'ronald araujo': 'Ronald Araújo',
    'thibaut courtois': 'Thibaut Courtois',
    'federico valverde': 'Federico Valverde',
    'eder militao': 'Éder Militão',
    'antonio rudiger': 'Antonio Rüdiger',
    'aurelien tchouameni': 'Aurélien Tchouaméni',
    'eduardo camavinga': 'Eduardo Camavinga',
    'trent alexander-arnold': 'Trent Alexander-Arnold',
    'dean huijsen': 'Dean Huijsen',
    'raul asencio': 'Raúl Asencio (futebolista)',
    'franco mastantuono': 'Franco Mastantuono',
    'alisson becker': 'Alisson Becker',
    alisson: 'Alisson Becker',
    ederson: 'Ederson Moraes',
    'virgil van dijk': 'Virgil van Dijk',
    'ibrahima konate': 'Ibrahima Konaté',
    'mohamed salah': 'Mohamed Salah',
    salah: 'Mohamed Salah',
    'florian wirtz': 'Florian Wirtz',
    'alexander isak': 'Alexander Isak',
    'hugo ekitike': 'Hugo Ekitiké',
    'jeremie frimpong': 'Jeremie Frimpong',
    'milos kerkez': 'Milos Kerkez',
    'alexis mac allister': 'Alexis Mac Allister',
    'bukayo saka': 'Bukayo Saka',
    'martin odegaard': 'Martin Ødegaard',
    'declan rice': 'Declan Rice',
    'david raya': 'David Raya',
    'gabriel magalhaes': 'Gabriel Magalhães',
    'gabriel martinelli': 'Gabriel Martinelli',
    'william saliba': 'William Saliba',
    'jurrien timber': 'Jurriën Timber',
    'riccardo calafiori': 'Riccardo Calafiori',
    'viktor gyokeres': 'Viktor Gyökeres',
    'phil foden': 'Phil Foden',
    rodri: 'Rodri (futebolista)',
    'ruben dias': 'Rúben Dias',
    'josko gvardiol': 'Joško Gvardiol',
    'tijjani reijnders': 'Tijjani Reijnders',
    'omar marmoush': 'Omar Marmoush',
    'jeremy doku': 'Jérémy Doku',
    savinho: 'Savinho (futebolista)',
    'gianluigi donnarumma': 'Gianluigi Donnarumma',
    'cole palmer': 'Cole Palmer',
    estevao: 'Estêvão Willian',
    'enzo fernandez': 'Enzo Fernández',
    'moises caicedo': 'Moisés Caicedo',
    'marc cucurella': 'Marc Cucurella',
    'pedro neto': 'Pedro Neto',
    'bruno fernandes': 'Bruno Fernandes (futebolista)',
    'matheus cunha': 'Matheus Cunha',
    'bryan mbeumo': 'Bryan Mbeumo',
    'leny yoro': 'Leny Yoro',
    'harry kane': 'Harry Kane',
    'jamal musiala': 'Jamal Musiala',
    'joshua kimmich': 'Joshua Kimmich',
    'manuel neuer': 'Manuel Neuer',
    'michael olise': 'Michael Olise',
    'luis diaz': 'Luis Díaz (futebolista)',
    'dayot upamecano': 'Dayot Upamecano',
    'jonathan tah': 'Jonathan Tah',
    'alphonso davies': 'Alphonso Davies',
    'ousmane dembele': 'Ousmane Dembélé',
    'desire doue': 'Désiré Doué',
    'bradley barcola': 'Bradley Barcola',
    'achraf hakimi': 'Achraf Hakimi',
    marquinhos: 'Marquinhos',
    'nuno mendes': 'Nuno Mendes (futebolista, 2002)',
    'joao neves': 'João Neves',
    vitinha: 'Vitinha (futebolista, 2000)',
    'khvicha kvaratskhelia': 'Khvicha Kvaratskhelia',
    'lautaro martinez': 'Lautaro Martínez',
    'marcus thuram': 'Marcus Thuram',
    'nicolo barella': 'Nicolò Barella',
    'alessandro bastoni': 'Alessandro Bastoni',
    'federico dimarco': 'Federico Dimarco',
    'yann sommer': 'Yann Sommer',
    'mike maignan': 'Mike Maignan',
    'theo hernandez': 'Theo Hernández',
    'luka modric': 'Luka Modrić',
    bremer: 'Bremer (futebolista)',
    'kenan yildiz': 'Kenan Yıldız',
    'dusan vlahovic': 'Dušan Vlahović',
    'scott mctominay': 'Scott McTominay',
    'julian alvarez': 'Julián Álvarez',
    'antoine griezmann': 'Antoine Griezmann',
    'jan oblak': 'Jan Oblak',
    'emiliano martinez': 'Emiliano Martínez',
    'rodrigo de paul': 'Rodrigo De Paul',
    'cristian romero': 'Cristian Romero',
    'lisandro martinez': 'Lisandro Martínez',
    'paulo dybala': 'Paulo Dybala',
    'kevin de bruyne': 'Kevin De Bruyne',
    'romelu lukaku': 'Romelu Lukaku',
    'rafael leao': 'Rafael Leão',
    'christian pulisic': 'Christian Pulisic',
    'luis suarez': 'Luis Suárez',
    suarez: 'Luis Suárez',
    'lucas paqueta': 'Lucas Paquetá',
    'bruno guimaraes': 'Bruno Guimarães',
    endrick: 'Endrick',
    'son heung-min': 'Son Heung-min',
    'victor osimhen': 'Victor Osimhen',
    'sadio mane': 'Sadio Mané',
    'nico williams': 'Nico Williams',
    'darwin nunez': 'Darwin Núñez',
    'james rodriguez': 'James Rodríguez',
    'diogo costa': 'Diogo Costa (futebolista)',
    'goncalo inacio': 'Gonçalo Inácio',
    'ruben neves': 'Rúben Neves',
  };

  let wikiSearchChain: Promise<unknown> = Promise.resolve();

  const isInvalidPlayerImage = (src?: string): boolean => {
    if (!src) return true;
    return /\.svg(\?|$)|flag_of|bandeira|crest|escudo|badge|logo|stadium|arena|uniforme|kit_|jersey/i.test(src);
  };

  const resolvePlayerPhotoUrl = async (rawName: string, club: string): Promise<string | null> => {
    if (!rawName) return null;

    const norm = rawName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const cacheKey = `player_v5:${norm}`;
    if (cacheKey in mediaCache && mediaCache[cacheKey]) {
      return mediaCache[cacheKey];
    }

    const isFootballSummary = (desc?: string, extract?: string) => {
      const txt = `${desc || ''} ${extract || ''}`.toLowerCase();
      if (/futebol clube|football club|clube brasileiro|associação desportiva|sport club|sports club/.test(desc?.toLowerCase() || '')) {
        return false;
      }
      return (
        txt.includes('futebol') ||
        txt.includes('football') ||
        txt.includes('soccer') ||
        txt.includes('goleiro') ||
        txt.includes('atacante') ||
        txt.includes('meia') ||
        txt.includes('zagueiro') ||
        txt.includes('goalkeeper') ||
        txt.includes('midfielder') ||
        txt.includes('forward') ||
        txt.includes('defender')
      );
    };

    const fetchRestSummary = async (lang: 'pt' | 'en', title: string, requireFootballHint = false): Promise<string | null> => {
      try {
        const sumUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, '_'))}`;
        const sumRes = await fetch(sumUrl, { headers: { 'User-Agent': WIKI_UA } });
        if (!sumRes.ok) return null;
        const sumJson = (await sumRes.json()) as {
          type?: string;
          description?: string;
          extract?: string;
          thumbnail?: { source?: string };
        };
        const src = sumJson.thumbnail?.source;
        if (sumJson.type === 'disambiguation' || isInvalidPlayerImage(src)) return null;
        if (requireFootballHint && !isFootballSummary(sumJson.description, sumJson.extract)) return null;
        return src || null;
      } catch {
        return null;
      }
    };

    let url: string | null = null;
    const mappedTitle = WIKI_PLAYER_TITLES[norm];
    if (mappedTitle) {
      url = await fetchRestSummary('en', mappedTitle, false);
      if (!url) url = await fetchRestSummary('pt', mappedTitle, false);
    }

    if (!url) {
      url =
        (await fetchRestSummary('pt', `${rawName} (futebolista)`, false)) ||
        (await fetchRestSummary('en', `${rawName} (footballer)`, false)) ||
        (await fetchRestSummary('pt', rawName, true)) ||
        (await fetchRestSummary('en', rawName, true));
    }

    if (!url) {
      const cleanClub = club.replace(/^(SE|CR|SC|EC|FC|AC|AD|AA|SER|AE|AO|SD|RB)\s+/i, '').trim();
      const searchTask = async () => {
        await new Promise((r) => setTimeout(r, 45));
        const trySearch = async (lang: 'pt' | 'en', query: string) => {
          const sr = await fetch(
            `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=2`,
            { headers: { 'User-Agent': WIKI_UA } }
          );
          if (!sr.ok) return null;
          const sJson = (await sr.json()) as { query?: { search?: { title: string }[] } };
          for (const cand of sJson.query?.search ?? []) {
            const thumb = await fetchRestSummary(lang, cand.title, true);
            if (thumb) return thumb;
          }
          return null;
        };
        return (
          (await trySearch('pt', cleanClub ? `${rawName} ${cleanClub} futebolista` : `${rawName} futebolista`)) ||
          (await trySearch('en', `${rawName} footballer`))
        );
      };
      const queued = wikiSearchChain.then(searchTask, searchTask);
      wikiSearchChain = queued.catch(() => null);
      url = (await queued) as string | null;
    }

    if (url) {
      mediaCache[cacheKey] = url;
      saveMediaCache();
    }
    return url;
  };

  // Real Wikipedia / Wikimedia Commons photo lookup for Brazilian football players & clubs
  app.get('/api/media/player-photo', async (req, res) => {
    const rawName = String(req.query.name || '').trim();
    const club = String(req.query.club || '').trim();
    if (!rawName) return res.json({ url: null });
    const url = await resolvePlayerPhotoUrl(rawName, club);
    return res.json({ url });
  });

  // Same-origin binary image endpoint for real player photos (safe for WebGL CanvasTexture compositing)
  app.get('/api/media/player-photo-image', async (req, res) => {
    const rawName = String(req.query.name || '').trim();
    const club = String(req.query.club || '').trim();
    if (!rawName) return res.status(404).end();

    const norm = rawName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const safeKey = `player_v5_${norm.replace(/[^a-z0-9_-]/g, '_') || 'athlete'}`;

    const diskCached = readCachedCrestFile(safeKey);
    if (diskCached && !diskCached.contentType.includes('svg')) {
      res.setHeader('Content-Type', diskCached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=604800');
      return res.send(diskCached.buf);
    }

    const resolvedUrl = await resolvePlayerPhotoUrl(rawName, club);
    if (resolvedUrl) {
      const fetched = await fetchAndCacheCrestBytes(safeKey, resolvedUrl);
      if (fetched && !fetched.contentType.includes('svg')) {
        res.setHeader('Content-Type', fetched.contentType);
        res.setHeader('Cache-Control', 'public, max-age=604800');
        return res.send(fetched.buf);
      }
    }
    return res.status(404).end();
  });

  const WIKI_CLUB_TITLES: Record<string, string> = {
    // São Paulo (SP)
    palmeiras: 'Sociedade Esportiva Palmeiras',
    saopaulo: 'São Paulo Futebol Clube',
    corinthians: 'Sport Club Corinthians Paulista',
    santos: 'Santos Futebol Clube',
    bragantino: 'Red Bull Bragantino',
    mirassol: 'Mirassol Futebol Clube',
    novorizontino: 'Grêmio Novorizontino',
    pontepreta: 'Associação Atlética Ponte Preta',
    guarani: 'Guarani Futebol Clube',
    ituano: 'Ituano Futebol Clube',
    portuguesa: 'Associação Portuguesa de Desportos',
    saobernardo: 'São Bernardo Futebol Clube',
    botafogosp: 'Botafogo Futebol Clube (Ribeirão Preto)',
    aguasanta: 'Esporte Clube Água Santa',
    interlimeira: 'Associação Atlética Internacional (Limeira)',
    ferroviariasp: 'Associação Ferroviária de Esportes',
    noroeste: 'Esporte Clube Noroeste',
    veloclube: 'Associação Esportiva Velo Clube Rioclarense',

    // Rio de Janeiro (RJ)
    flamengo: 'Clube de Regatas do Flamengo',
    botafogo: 'Botafogo de Futebol e Regatas',
    fluminense: 'Fluminense Football Club',
    vasco: 'Club de Regatas Vasco da Gama',
    voltaredonda: 'Volta Redonda Futebol Clube',
    novaiguacu: 'Nova Iguaçu Futebol Clube',
    bangu: 'Bangu Atlético Clube',
    madureira: 'Madureira Esporte Clube',
    boavista: 'Boavista Sport Club',
    portuguesarj: 'Associação Atlética Portuguesa (Rio de Janeiro)',
    sampaiorj: 'Sampaio Corrêa Futebol e Esporte',

    // Minas Gerais (MG)
    atleticomg: 'Clube Atlético Mineiro',
    cruzeiro: 'Cruzeiro Esporte Clube',
    americamg: 'América Futebol Clube (Minas Gerais)',
    tombense: 'Tombense Futebol Clube',
    athleticmg: 'Athletic Club (Minas Gerais)',
    pousoalegre: 'Pouso Alegre Futebol Clube',
    uberlandia: 'Uberlândia Esporte Clube',
    villanovamg: 'Villa Nova Atlético Clube',

    // Rio Grande do Sul (RS)
    internacional: 'Sport Club Internacional',
    gremio: 'Grêmio Foot-Ball Porto Alegrense',
    juventude: 'Esporte Clube Juventude',
    caxias: 'Sociedade Esportiva e Recreativa Caxias do Sul',
    ypirangars: 'Ypiranga Futebol Clube (Erechim)',
    brasilpelotas: 'Grêmio Esportivo Brasil',
    saojosers: 'Esporte Clube São José',
    novohamburgo: 'Esporte Clube Novo Hamburgo',

    // Bahia (BA)
    bahia: 'Esporte Clube Bahia',
    vitoria: 'Esporte Clube Vitória',
    jacuipense: 'Esporte Clube Jacuipense',
    juazeirense: 'Sociedade Desportiva Juazeirense',
    bahiadefeira: 'Associação Desportiva Bahia de Feira',
    alagoinhas: 'Atlético de Alagoinhas',

    // Paraná (PR)
    athleticopr: 'Club Athletico Paranaense',
    coritiba: 'Coritiba Foot Ball Club',
    operariopr: 'Operário Ferroviário Esporte Clube',
    londrina: 'Londrina Esporte Clube',
    maringa: 'Maringá Futebol Clube',
    cascavel: 'Futebol Clube Cascavel',

    // Santa Catarina (SC)
    criciuma: 'Criciúma Esporte Clube',
    avai: 'Avaí Futebol Clube',
    chapecoense: 'Associação Chapecoense de Futebol',
    figueirense: 'Figueirense Futebol Clube',
    brusque: 'Brusque Futebol Clube',
    joinville: 'Joinville Esporte Clube',
    barrasc: 'Barra Futebol Clube (Santa Catarina)',

    // Pernambuco (PE)
    sport: 'Sport Club do Recife',
    nautico: 'Clube Náutico Capibaribe',
    santacruz: 'Santa Cruz Futebol Clube',
    retro: 'Retrô Futebol Clube Brasil',
    petrolina: 'Petrolina Social Futebol Clube',
    centralpe: 'Central Sport Club',

    // Ceará (CE)
    fortaleza: 'Fortaleza Esporte Clube',
    ceara: 'Ceará Sporting Club',
    ferroviario: 'Ferroviário Atlético Clube (Ceará)',
    floresta: 'Floresta Esporte Clube',
    iguatu: 'Associação Desportiva Iguatu',

    // Goiás (GO)
    goias: 'Goiás Esporte Clube',
    atleticogo: 'Atlético Clube Goianiense',
    vilanovago: 'Vila Nova Futebol Clube',
    aparecidense: 'Associação Atlética Aparecidense',
    anapolis: 'Anápolis Futebol Clube',
    crac: 'Clube Recreativo e Atlético Catalano',
    goiatuba: 'Goiatuba Esporte Clube',

    // Pará (PA)
    paysandu: 'Paysandu Sport Club',
    remo: 'Clube do Remo',
    aguiamaraba: 'Águia de Marabá Futebol Clube',
    tunaluso: 'Tuna Luso Brasileira',

    // Alagoas (AL)
    crb: 'Clube de Regatas Brasil',
    csa: 'Centro Sportivo Alagoano',
    asa: 'Agremiação Sportiva Arapiraquense',
    murici: 'Murici Futebol Clube',

    // Rio Grande do Norte (RN)
    abc: 'ABC Futebol Clube',
    americarn: 'América Futebol Clube (Rio Grande do Norte)',
    potiguar: 'Associação Cultural e Desportiva Potiguar',
    santacruzrn: 'Santa Cruz Futebol Clube (Rio Grande do Norte)',

    // Paraíba (PB)
    botafogopb: 'Botafogo Futebol Clube (João Pessoa)',
    sousa: 'Sousa Esporte Clube',
    treze: 'Treze Futebol Clube',
    campinense: 'Campinense Clube',

    // Maranhão (MA)
    sampaiocorrea: 'Sampaio Corrêa Futebol Clube',
    maranhao: 'Maranhão Atlético Clube',
    motoclub: 'Moto Club de São Luís',
    imperatriz: 'Sociedade Imperatriz de Desportos',

    // Sergipe (SE)
    confianca: 'Associação Desportiva Confiança',
    sergipe: 'Club Sportivo Sergipe',
    itabaiana: 'Associação Olímpica de Itabaiana',
    lagarto: 'Lagarto Futebol Clube',

    // Piauí (PI)
    altos: 'Associação Esportiva de Altos',
    riverpi: 'River Atlético Clube',
    fluminenspi: 'Fluminense Esporte Clube',
    parnahyba: 'Parnahyba Sport Club',

    // Amazonas (AM)
    amazonas: 'Amazonas Futebol Clube',
    manaus: 'Manaus Futebol Clube',
    manauara: 'Manauara Esporte Clube',
    nacionalam: 'Nacional Futebol Clube (Amazonas)',

    // Mato Grosso (MT)
    cuiaba: 'Cuiabá Esporte Clube',
    luverdense: 'Luverdense Esporte Clube',
    uniaorondonopolis: 'União Esporte Clube',
    mixto: 'Mixto Esporte Clube',

    // Mato Grosso do Sul (MS)
    operarioms: 'Operário Futebol Clube',
    costaricams: 'Costa Rica Esporte Clube',
    dourados: 'Dourados Atlético Clube',
    aquidauanense: 'Aquidauanense Futebol Clube',

    // Distrito Federal (DF)
    brasiliense: 'Brasiliense Futebol Clube',
    gama: 'Sociedade Esportiva do Gama',
    capitaldf: 'Capital Clube de Futebol',
    ceilandia: 'Ceilândia Esporte Clube',

    // Espírito Santo (ES)
    riobrancoes: 'Rio Branco Atlético Clube',
    desportivaes: 'Associação Desportiva Ferroviária Vale do Rio Doce',
    vitoriaes: 'Vitória Futebol Clube (Espírito Santo)',
    realnoroeste: 'Real Noroeste Capixaba Futebol Clube',

    // Tocantins (TO)
    tocantinopolis: 'Tocantinópolis Esporte Clube',
    capitalto: 'Capital Futebol Clube',
    araguaina: 'Araguaína Futebol e Regatas',
    uniaoto: 'União Atlético Clube',

    // Acre (AC)
    riobrancoac: 'Rio Branco Football Club',
    humaita: 'Sport Clube Humaitá',
    independenciaac: 'Independência Futebol Clube',
    galvez: 'Galvez Esporte Clube',

    // Rondônia (RO)
    portovelho: 'Porto Velho Esporte Clube',
    jiparana: 'Ji-Paraná Futebol Clube',
    vilhenense: 'Vilhenense Esportivo Clube',
    genus: 'Sport Club Genus',

    // Roraima (RR)
    saoraimundorr: 'São Raimundo Esporte Clube (Roraima)',
    gas: 'Grêmio Atlético Sampaio',
    nauticorr: 'Náutico Futebol Clube',
    monteroraima: 'Monte Roraima Futebol Clube',

    // Amapá (AP)
    trem: 'Trem Desportivo Clube',
    independenteap: 'Independente Esporte Clube',
    santosap: 'Santos Futebol Clube (Macapá)',
    ypirangaap: 'Ypiranga Clube',

    // Europa & Mundo
    realmadrid: 'Real Madrid Club de Fútbol',
    barcelona: 'Futbol Club Barcelona',
    atleticomadrid: 'Club Atlético de Madrid',
    athleticbilbao: 'Athletic Club',
    realsociedad: 'Real Sociedad de Fútbol',
    realbetis: 'Real Betis Balompié',
    sevilla: 'Sevilla Fútbol Club',
    villarreal: 'Villarreal Club de Fútbol',
    mancity: 'Manchester City Football Club',
    arsenal: 'Arsenal Football Club',
    liverpool: 'Liverpool Football Club',
    chelsea: 'Chelsea Football Club',
    manutd: 'Manchester United Football Club',
    tottenham: 'Tottenham Hotspur Football Club',
    newcastle: 'Newcastle United Football Club',
    astonvilla: 'Aston Villa Football Club',
    westham: 'West Ham United Football Club',
    psg: 'Paris Saint-Germain Football Club',
    marseille: 'Olympique de Marseille',
    monaco: 'Association Sportive de Monaco Football Club',
    lyon: 'Olympique Lyonnais',
    bayern: 'Fußball-Club Bayern München',
    dortmund: 'Borussia Dortmund',
    leverkusen: 'Bayer 04 Leverkusen',
    rbleipzig: 'RB Leipzig',
    intermilan: 'Football Club Internazionale Milano',
    acmilan: 'Associazione Calcio Milan',
    juventus: 'Juventus Football Club',
    napoli: 'Società Sportiva Calcio Napoli',
    atalanta: 'Atalanta Bergamasca Calcio',
    roma: 'Associazione Sportiva Roma',
    benfica: 'Sport Lisboa e Benfica',
    porto: 'Futebol Clube do Porto',
    sporting: 'Sporting Clube de Portugal',
    ajax: 'Amsterdamsche Football Club Ajax',
    psv: 'PSV Eindhoven',
    feyenoord: 'Feyenoord Rotterdam',
    riverplate: 'Club Atlético River Plate',
    bocajuniors: 'Club Atlético Boca Juniors',
    racing: 'Racing Club',
    independiente: 'Club Atlético Independiente',
    penarol: 'Club Atlético Peñarol',
    nacional: 'Club Nacional de Football',
    colocolo: 'Club Social y Deportivo Colo-Colo',
    olimpia: 'Club Olimpia',
    intermiami: 'Inter Miami CF',
    lafc: 'Los Angeles FC',
    clubamerica: 'Club América',
    monterrey: 'Club de Fútbol Monterrey',
    alnassr: 'Al-Nassr Football Club',
    alhilal: 'Al-Hilal Saudi Football Club',
    alittihad: 'Al-Ittihad Club',
    alahly: 'Al Ahly Sporting Club',
    wydad: 'Wydad Athletic Club',
    visselkobe: 'Vissel Kobe',

    // Seleções Nacionais (Escudos Oficiais das Camisas / En-Wiki Verificada)
    sel_bra: 'Brazil national football team',
    sel_arg: 'Argentina national football team',
    sel_uru: 'Uruguay national football team',
    sel_col: 'Colombia national football team',
    sel_ecu: 'Ecuador national football team',
    sel_chi: 'Chile national football team',
    sel_fra: 'France national football team',
    sel_esp: 'Spain national football team',
    sel_eng: 'England national football team',
    sel_ger: 'Germany national football team',
    sel_por: 'Portugal national football team',
    sel_ned: 'Netherlands national football team',
    sel_ita: 'Italy national football team',
    sel_bel: 'Belgium national football team',
    sel_cro: 'Croatia national football team',
    sel_den: 'Denmark national football team',
    sel_sui: 'Swiss Football Association',
    sel_nor: 'Norway national football team',
    sel_usa: 'United States men\'s national soccer team',
    sel_mex: 'Mexico national football team',
    sel_can: 'Canada men\'s national soccer team',
    sel_crc: 'Costa Rica national football team',
    sel_mar: 'Morocco national football team',
    sel_sen: 'Senegal national football team',
    sel_nga: 'Nigeria national football team',
    sel_egy: 'Egypt national football team',
    sel_civ: 'Ivory Coast national football team',
    sel_jpn: 'Japan national football team',
    sel_kor: 'South Korea national football team',
    sel_irn: 'Iran national football team',
    sel_ksa: 'Saudi Arabia national football team',
    sel_aus: 'Australia men\'s national soccer team',
  };

  // Escudos oficiais verificados diretamente no Wikimedia Commons / Wikipedia (evita páginas de federação ou bandeiras)
  const VERIFIED_CREST_URLS: Record<string, string> = {
    barcelona: 'https://upload.wikimedia.org/wikipedia/en/thumb/4/47/FC_Barcelona_%28crest%29.svg/330px-FC_Barcelona_%28crest%29.svg.png',
    realmadrid: 'https://upload.wikimedia.org/wikipedia/en/thumb/5/56/Real_Madrid_CF.svg/330px-Real_Madrid_CF.svg.png',
    psg: 'https://upload.wikimedia.org/wikipedia/en/thumb/a/a7/Paris_Saint-Germain_F.C..svg/330px-Paris_Saint-Germain_F.C..svg.png',
    arsenal: 'https://upload.wikimedia.org/wikipedia/en/thumb/5/53/Arsenal_FC.svg/330px-Arsenal_FC.svg.png',
    liverpool: 'https://upload.wikimedia.org/wikipedia/en/thumb/0/0c/Liverpool_FC.svg/330px-Liverpool_FC.svg.png',
    mancity: 'https://upload.wikimedia.org/wikipedia/en/thumb/e/eb/Manchester_City_FC_badge.svg/330px-Manchester_City_FC_badge.svg.png',
    manutd: 'https://upload.wikimedia.org/wikipedia/en/thumb/7/7a/Manchester_United_FC_crest.svg/330px-Manchester_United_FC_crest.svg.png',
    chelsea: 'https://upload.wikimedia.org/wikipedia/en/thumb/c/cc/Chelsea_FC.svg/330px-Chelsea_FC.svg.png',
    bayern: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/FC_Bayern_M%C3%BCnchen_logo_%282017%29.svg/330px-FC_Bayern_M%C3%BCnchen_logo_%282017%29.svg.png',
    intermilan: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/05/FC_Internazionale_Milano_2021.svg/330px-FC_Internazionale_Milano_2021.svg.png',
    acmilan: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d0/Logo_of_AC_Milan.svg/330px-Logo_of_AC_Milan.svg.png',
    juventus: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bc/Juventus_FC_2017_icon_%28black%29.svg/330px-Juventus_FC_2017_icon_%28black%29.svg.png',
    ajax: 'https://upload.wikimedia.org/wikipedia/en/thumb/7/79/Ajax_Amsterdam.svg/330px-Ajax_Amsterdam.svg.png',
    bocajuniors: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/Boca_Juniors_logo18.svg/330px-Boca_Juniors_logo18.svg.png',
    riverplate: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Logo_River_Plate.png/330px-Logo_River_Plate.png',
    sel_bra: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/Confedera%C3%A7%C3%A3o_Brasileira_de_Futebol_logo_%282020%29.svg/330px-Confedera%C3%A7%C3%A3o_Brasileira_de_Futebol_logo_%282020%29.svg.png',
    sel_arg: 'https://upload.wikimedia.org/wikipedia/en/thumb/c/c1/Argentina_national_football_team_logo.svg/330px-Argentina_national_football_team_logo.svg.png',
    sel_uru: 'https://upload.wikimedia.org/wikipedia/en/thumb/4/43/Uruguay_national_football_team_seal.svg/330px-Uruguay_national_football_team_seal.svg.png',
    sel_col: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/29/FCF-Logo-2023.svg/330px-FCF-Logo-2023.svg.png',
    sel_ecu: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/Logo_de_la_Federaci%C3%B3n_Ecuatoriana_de_F%C3%BAtbol_%282%29.svg/330px-Logo_de_la_Federaci%C3%B3n_Ecuatoriana_de_F%C3%BAtbol_%282%29.svg.png',
    sel_chi: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Federaci%C3%B3n_de_F%C3%BAtbol_de_Chile_logo.svg/330px-Federaci%C3%B3n_de_F%C3%BAtbol_de_Chile_logo.svg.png',
    sel_fra: 'https://upload.wikimedia.org/wikipedia/en/thumb/1/12/France_national_football_team_seal.svg/330px-France_national_football_team_seal.svg.png',
    sel_esp: 'https://upload.wikimedia.org/wikipedia/en/thumb/3/39/Spain_national_football_team_crest.svg/330px-Spain_national_football_team_crest.svg.png',
    sel_eng: 'https://upload.wikimedia.org/wikipedia/en/thumb/8/8b/England_national_football_team_crest.svg/330px-England_national_football_team_crest.svg.png',
    sel_ger: 'https://upload.wikimedia.org/wikipedia/en/thumb/e/e3/DFBEagle.svg/330px-DFBEagle.svg.png',
    sel_por: 'https://upload.wikimedia.org/wikipedia/en/thumb/e/e4/Portugal_national_football_team_logo.svg/330px-Portugal_national_football_team_logo.svg.png',
    sel_ned: 'https://upload.wikimedia.org/wikipedia/en/thumb/7/78/Netherlands_national_football_team_logo.svg/330px-Netherlands_national_football_team_logo.svg.png',
    sel_ita: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bf/Logo_Italy_National_Football_Team_-_2023.svg/330px-Logo_Italy_National_Football_Team_-_2023.svg.png',
    sel_bel: 'https://upload.wikimedia.org/wikipedia/en/thumb/f/f9/Royal_Belgian_FA_logo_2019.svg/330px-Royal_Belgian_FA_logo_2019.svg.png',
    sel_cro: 'https://upload.wikimedia.org/wikipedia/en/thumb/e/ea/Croatia_national_football_team_logo.svg/330px-Croatia_national_football_team_logo.svg.png',
    sel_den: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9d/Dansk_boldspil_union_logo.svg/330px-Dansk_boldspil_union_logo.svg.png',
    sel_sui: 'https://upload.wikimedia.org/wikipedia/en/thumb/a/a0/Swiss_Football_Association_logo.svg/330px-Swiss_Football_Association_logo.svg.png',
    sel_nor: 'https://upload.wikimedia.org/wikipedia/en/thumb/6/6c/Norway_national_football_team_logo.svg/330px-Norway_national_football_team_logo.svg.png',
    sel_usa: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1e/United_States_Soccer_Federation_logo.svg/330px-United_States_Soccer_Federation_logo.svg.png',
    sel_mex: 'https://upload.wikimedia.org/wikipedia/en/thumb/3/3f/Mexico_national_football_team_crest.svg/330px-Mexico_national_football_team_crest.svg.png',
    sel_can: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/69/Canadian_Soccer_Association_logo.svg/330px-Canadian_Soccer_Association_logo.svg.png',
    sel_crc: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/Costa_Rica_national_football_team_logo.svg/330px-Costa_Rica_national_football_team_logo.svg.png',
    sel_mar: 'https://upload.wikimedia.org/wikipedia/en/thumb/d/d0/Royal_Moroccan_Football_Federation_logo.svg/330px-Royal_Moroccan_Football_Federation_logo.svg.png',
    sel_sen: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c0/Crest_of_the_Senegal_national_football_team.png/330px-Crest_of_the_Senegal_national_football_team.png',
    sel_nga: 'https://upload.wikimedia.org/wikipedia/en/thumb/a/a9/Nigeria_Football_Federation_logo.svg/330px-Nigeria_Football_Federation_logo.svg.png',
    sel_egy: 'https://upload.wikimedia.org/wikipedia/en/thumb/f/f8/Egyptian_Football_Association_logo.svg/330px-Egyptian_Football_Association_logo.svg.png',
    sel_civ: 'https://upload.wikimedia.org/wikipedia/en/thumb/0/09/Ivory_Coast_national_football_team_logo.svg/330px-Ivory_Coast_national_football_team_logo.svg.png',
    sel_jpn: 'https://upload.wikimedia.org/wikipedia/en/thumb/8/84/Japan_national_football_team_crest.svg/330px-Japan_national_football_team_crest.svg.png',
    sel_kor: 'https://upload.wikimedia.org/wikipedia/en/thumb/4/41/South_Korea_national_football_team.svg/330px-South_Korea_national_football_team.svg.png',
    sel_irn: 'https://upload.wikimedia.org/wikipedia/en/thumb/d/d6/Football_Federation_Islamic_Republic_of_Iran_logo.svg/330px-Football_Federation_Islamic_Republic_of_Iran_logo.svg.png',
    sel_ksa: 'https://upload.wikimedia.org/wikipedia/en/thumb/e/ee/Saudi_Arabia_national_football_team_logo.svg/330px-Saudi_Arabia_national_football_team_logo.svg.png',
    sel_aus: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cf/Australia_national_football_team_badge.svg/330px-Australia_national_football_team_badge.svg.png',
  };

  const CREST_CACHE_DIR = path.resolve(process.cwd(), '.fsm_br_crests');
  try {
    if (!fs.existsSync(CREST_CACHE_DIR)) fs.mkdirSync(CREST_CACHE_DIR, { recursive: true });
  } catch {
    // ignore read-only fs errors
  }

  let crestDownloadChain: Promise<unknown> = Promise.resolve();
  const crestDownloadInflight = new Map<string, Promise<{ buf: Buffer; contentType: string } | null>>();

  const readCachedCrestFile = (safeKey: string): { buf: Buffer; contentType: string } | null => {
    const exts: [string, string][] = [
      ['png', 'image/png'],
      ['svg', 'image/svg+xml; charset=utf-8'],
      ['webp', 'image/webp'],
      ['jpg', 'image/jpeg'],
    ];
    for (const [ext, ct] of exts) {
      const p = path.join(CREST_CACHE_DIR, `${safeKey}.${ext}`);
      try {
        if (fs.existsSync(p)) {
          const buf = fs.readFileSync(p);
          if (buf.length > 64) return { buf, contentType: ct };
        }
      } catch {
        // ignore fs read errors
      }
    }
    return null;
  };

  const fetchAndCacheCrestBytes = (safeKey: string, url: string): Promise<{ buf: Buffer; contentType: string } | null> => {
    const cached = readCachedCrestFile(safeKey);
    if (cached) return Promise.resolve(cached);

    const existing = crestDownloadInflight.get(safeKey);
    if (existing) return existing;

    const job = async (): Promise<{ buf: Buffer; contentType: string } | null> => {
      for (let attempt = 0; attempt < 3; attempt++) {
        await new Promise((r) => setTimeout(r, attempt === 0 ? 110 : 750 * attempt));
        try {
          const resp = await fetch(url, { headers: { 'User-Agent': WIKI_UA }, redirect: 'follow' });
          if (resp.status === 429 || resp.status >= 500) continue;
          if (!resp.ok) return null;
          const ct = resp.headers.get('content-type') || 'image/png';
          if (!ct.startsWith('image/')) return null;
          const ab = await resp.arrayBuffer();
          const buf = Buffer.from(ab);
          if (buf.length < 64) return null;

          const ext = ct.includes('svg')
            ? 'svg'
            : ct.includes('webp')
            ? 'webp'
            : ct.includes('jpeg') || ct.includes('jpg')
            ? 'jpg'
            : 'png';
          try {
            fs.writeFileSync(path.join(CREST_CACHE_DIR, `${safeKey}.${ext}`), buf);
          } catch {
            // ignore disk cache write failure
          }
          return { buf, contentType: ct };
        } catch {
          // retry
        }
      }
      return null;
    };

    const queued = crestDownloadChain.then(job, job);
    crestDownloadChain = queued.catch(() => null);
    const wrapped = queued.finally(() => crestDownloadInflight.delete(safeKey));
    crestDownloadInflight.set(safeKey, wrapped);
    return wrapped;
  };

  const resolveClubCrestUrl = async (clubId: string, rawName: string): Promise<string | null> => {
    if (clubId && VERIFIED_CREST_URLS[clubId]) {
      return VERIFIED_CREST_URLS[clubId];
    }

    const cacheKey = `crest_v5:${clubId || rawName.toLowerCase()}`;
    if (cacheKey in mediaCache && mediaCache[cacheKey]) {
      return mediaCache[cacheKey];
    }

    const fetchSummaryByTitle = async (lang: 'pt' | 'en', title: string): Promise<string | null> => {
      try {
        const sumRes = await fetch(
          `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, '_'))}`,
          { headers: { 'User-Agent': WIKI_UA } }
        );
        if (!sumRes.ok) return null;
        const sumJson = (await sumRes.json()) as {
          type?: string;
          thumbnail?: { source?: string };
          originalimage?: { source?: string };
        };
        if (sumJson.type === 'disambiguation') return null;
        const src = sumJson.thumbnail?.source ?? sumJson.originalimage?.source ?? null;
        if (!src || /bandeira_do|flag_of|\.jpe?g(\?|$)/i.test(src)) return null;
        return src;
      } catch {
        return null;
      }
    };

    try {
      let url: string | null = null;
      const mappedTitle = clubId ? WIKI_CLUB_TITLES[clubId] : undefined;
      const preferEn = clubId.startsWith('sel_') || [
        'barcelona', 'realmadrid', 'atleticomadrid', 'mancity', 'arsenal', 'liverpool',
        'chelsea', 'manutd', 'tottenham', 'newcastle', 'astonvilla', 'westham',
        'psg', 'marseille', 'monaco', 'lyon', 'bayern', 'dortmund', 'leverkusen',
        'rbleipzig', 'intermilan', 'acmilan', 'juventus', 'napoli', 'atalanta',
        'roma', 'ajax', 'psv', 'feyenoord', 'intermiami', 'lafc',
      ].includes(clubId);

      if (mappedTitle) {
        url = await fetchSummaryByTitle(preferEn ? 'en' : 'pt', mappedTitle);
        if (!url) url = await fetchSummaryByTitle(preferEn ? 'pt' : 'en', mappedTitle);
      }

      if (!url && rawName) {
        const clean = rawName.replace(/^(SE|CR|SC|EC|FC|AC|AD|AA|SER|AE|AO|SD|RB)\s+/i, '').trim();
        const isSel = clubId.startsWith('sel_') || /^Seleção/i.test(rawName);
        const searchUrl = isSel
          ? `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
              clean.replace(/^Seleção\s+(do|da|dos|das)?\s*/i, '') + ' national football team'
            )}&format=json&srlimit=3`
          : `https://${preferEn ? 'en' : 'pt'}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
              clean + (preferEn ? ' football club' : ' futebol clube')
            )}&format=json&srlimit=3`;
        const sr = await fetch(searchUrl, { headers: { 'User-Agent': WIKI_UA } });
        const sJson = sr.ok ? ((await sr.json()) as { query?: { search?: { title: string }[] } }) : null;
        for (const cand of sJson?.query?.search ?? []) {
          const candidateUrl = await fetchSummaryByTitle(isSel || preferEn ? 'en' : 'pt', cand.title);
          if (candidateUrl && !/bandeira_do|flag_of|\.jpe?g(\?|$)/i.test(candidateUrl)) {
            url = candidateUrl;
            break;
          }
        }
      }

      if (url) {
        mediaCache[cacheKey] = url;
        saveMediaCache();
      }
      return url;
    } catch {
      return null;
    }
  };

  const sanitizeHex = (val: unknown, fallback: string): string => {
    const str = String(val || '').trim();
    return /^#[0-9a-fA-F]{3,8}$/.test(str) ? str : fallback;
  };

  const escapeXml = (str: string): string =>
    str.replace(/[<>&"']/g, (ch) =>
      ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : ch === '"' ? '&quot;' : '&apos;'
    );

  const isBlockedExternalHost = (hostname: string): boolean => {
    const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (!h || h === 'localhost' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) {
      return true;
    }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) {
      const [a, b] = h.split('.').map(Number);
      if (a === 10 || a === 127 || a === 0) return true;
      if (a === 169 && b === 254) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 100 && b >= 64 && b <= 127) return true;
    }
    if (h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) {
      return true;
    }
    return false;
  };

  app.get('/api/media/crest-external', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl || rawUrl.length > 2000) {
      return res.status(400).json({ error: 'URL inválida.' });
    }
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).json({ error: 'URL inválida.' });
    }
    if (
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
      isBlockedExternalHost(parsed.hostname)
    ) {
      return res.status(400).json({ error: 'Origem não permitida.' });
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const resp = await fetch(parsed.toString(), {
        headers: { 'User-Agent': WIKI_UA, Accept: 'image/*' },
        redirect: 'follow',
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));

      if (!resp.ok) {
        return res.status(resp.status).json({ error: 'Falha ao buscar imagem.' });
      }
      const finalUrl = new URL(resp.url || parsed.toString());
      if (isBlockedExternalHost(finalUrl.hostname)) {
        return res.status(400).json({ error: 'Redirecionamento não permitido.' });
      }
      const ct = resp.headers.get('content-type') || '';
      if (!ct.toLowerCase().startsWith('image/')) {
        return res.status(415).json({ error: 'O link informado não é uma imagem.' });
      }
      const ab = await resp.arrayBuffer();
      if (ab.byteLength > 3 * 1024 * 1024) {
        return res.status(413).json({ error: 'Imagem maior que 3 MB.' });
      }
      res.setHeader('Content-Type', ct);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(Buffer.from(ab));
    } catch {
      return res.status(502).json({ error: 'Não foi possível carregar a imagem externa.' });
    }
  });

  app.get('/api/media/club-crest', async (req, res) => {
    const clubId = String(req.query.id || '').trim().toLowerCase();
    const rawName = String(req.query.name || req.query.club || '').trim();
    if (!clubId && !rawName) return res.json({ url: null });
    const url = await resolveClubCrestUrl(clubId, rawName);
    return res.json({ url });
  });

  app.get('/api/media/club-crest-image', async (req, res) => {
    const clubId = String(req.query.id || '').trim().toLowerCase();
    const rawName = String(req.query.name || req.query.club || '').trim();
    const isCustom = clubId.startsWith('custom_club_') || String(req.query.custom || '') === '1';
    const short = escapeXml(String(req.query.short || clubId.slice(0, 3) || 'FSM').toUpperCase().slice(0, 4));
    const p = sanitizeHex(req.query.p, '#16a34a');
    const s = sanitizeHex(req.query.s, '#ffffff');
    const a = sanitizeHex(req.query.a, '#facc15');
    const shape = String(req.query.shape || 'shield').toLowerCase();
    const pat = String(req.query.pat || 'solid').toLowerCase();
    const safeKey = `crest_v5_${(clubId || rawName.toLowerCase()).replace(/[^a-z0-9_-]/g, '_') || 'club'}`;

    if (!isCustom) {
      const diskCached = readCachedCrestFile(safeKey);
      if (diskCached) {
        res.setHeader('Content-Type', diskCached.contentType);
        res.setHeader('Cache-Control', 'public, max-age=604800');
        return res.send(diskCached.buf);
      }

      if (clubId || rawName) {
        const resolvedUrl = await resolveClubCrestUrl(clubId, rawName);
        if (resolvedUrl) {
          const fetched = await fetchAndCacheCrestBytes(safeKey, resolvedUrl);
          if (fetched) {
            res.setHeader('Content-Type', fetched.contentType);
            res.setHeader('Cache-Control', 'public, max-age=604800');
            return res.send(fetched.buf);
          }
          res.setHeader('Cache-Control', 'public, max-age=3600');
          return res.redirect(302, resolvedUrl);
        }
      }
    }

    if (clubId === 'barcelona') {
      const barcaSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="120" height="120">
        <defs><clipPath id="fcb"><path d="M16,14 C30,8 42,10 50,15 C58,10 70,8 84,14 L88,42 C88,68 68,85 50,94 C32,85 12,68 12,42 Z"/></clipPath></defs>
        <g clip-path="url(#fcb)">
          <rect x="0" y="0" width="50" height="44" fill="#ffffff"/>
          <rect x="20" y="0" width="10" height="44" fill="#dc2626"/>
          <rect x="0" y="17" width="50" height="10" fill="#dc2626"/>
          <rect x="50" y="0" width="10" height="44" fill="#facc15"/>
          <rect x="60" y="0" width="10" height="44" fill="#dc2626"/>
          <rect x="70" y="0" width="10" height="44" fill="#facc15"/>
          <rect x="80" y="0" width="10" height="44" fill="#dc2626"/>
          <rect x="0" y="42" width="100" height="12" fill="#facc15"/>
          <rect x="0" y="54" width="100" height="46" fill="#004d98"/>
          <rect x="20" y="54" width="14" height="46" fill="#a50044"/>
          <rect x="44" y="54" width="12" height="46" fill="#a50044"/>
          <rect x="66" y="54" width="14" height="46" fill="#a50044"/>
          <circle cx="50" cy="73" r="10" fill="#facc15" stroke="#78350f" stroke-width="1.8"/>
        </g>
        <path d="M16,14 C30,8 42,10 50,15 C58,10 70,8 84,14 L88,42 C88,68 68,85 50,94 C32,85 12,68 12,42 Z" fill="none" stroke="#facc15" stroke-width="4.5"/>
        <text x="50" y="48.5" text-anchor="middle" dominant-baseline="central" fill="#0f172a" font-size="11" font-weight="900" font-family="sans-serif">FCB</text>
      </svg>`;
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(barcaSvg);
    }

    const shapeEl =
      shape === 'circle'
        ? '<circle cx="50" cy="50" r="44"/>'
        : shape === 'diamond'
        ? '<polygon points="50,5 94,50 50,95 6,50"/>'
        : shape === 'classic'
        ? '<path d="M12,14 L88,14 L88,54 C88,76 50,94 50,94 C50,94 12,76 12,54 Z"/>'
        : shape === 'crest'
        ? '<path d="M16,12 L50,6 L84,12 L84,56 C84,78 50,94 50,94 C50,94 16,78 16,56 Z"/>'
        : '<path d="M14,12 L86,12 L82,58 C78,78 50,94 50,94 C50,94 22,78 18,58 Z"/>';
    const shapeStrokeEl = shapeEl.replace('/>', ` fill="none" stroke="${a}" stroke-width="4.5"/>`);
    const patLayer =
      pat === 'stripes'
        ? `<rect x="18" y="0" width="14" height="100" fill="${s}"/><rect x="44" y="0" width="14" height="100" fill="${s}"/><rect x="70" y="0" width="14" height="100" fill="${s}"/>`
        : pat === 'hoops' || pat === 'band'
        ? `<rect x="0" y="20" width="100" height="15" fill="${s}"/><rect x="0" y="48" width="100" height="15" fill="${s}"/><rect x="0" y="76" width="100" height="15" fill="${s}"/>`
        : pat === 'sash'
        ? `<polygon points="0,12 22,0 100,78 78,100" fill="${s}"/>`
        : pat === 'half'
        ? `<rect x="50" y="0" width="50" height="100" fill="${s}"/>`
        : `<rect x="38" y="0" width="24" height="100" fill="${s}"/>`;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="120" height="120">
      <defs>
        <clipPath id="sc">${shapeEl}</clipPath>
      </defs>
      <g clip-path="url(#sc)">
        <rect width="100" height="100" fill="${p}"/>
        ${patLayer}
        <rect x="0" y="36" width="100" height="28" fill="rgba(7,11,14,0.86)"/>
        <rect x="0" y="36" width="100" height="2.5" fill="${a}"/>
        <rect x="0" y="61.5" width="100" height="2.5" fill="${a}"/>
      </g>
      ${shapeStrokeEl}
      <text x="50" y="52" text-anchor="middle" dominant-baseline="central" fill="#ffffff" font-size="21" font-weight="800" font-family="sans-serif">${short}</text>
    </svg>`;
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(svg);
  });

  const KIT_PREVIEW_META: Record<string, { sup: string; sp: string; detail?: string; awayDetail?: string; sleeve?: string }> = {
    // Brasil
    flamengo: { sup: 'ADIDAS', sp: 'BETANO', detail: 'flamengo_hoops' },
    palmeiras: { sup: 'PUMA', sp: 'SPORTINGBET' },
    corinthians: { sup: 'NIKE', sp: 'ESPORTES DA SORTE', detail: 'corinthians_yoke' },
    saopaulo: { sup: 'NB', sp: 'SUPERBET', detail: 'sao_paulo_band', awayDetail: 'tricolor_stripes' },
    santos: { sup: 'UMBRO', sp: 'BLAZE' },
    botafogo: { sup: 'REEBOK', sp: 'VBET' },
    fluminense: { sup: 'PUMA', sp: 'SUPERBET', detail: 'tricolor_stripes' },
    vasco: { sup: 'NIKE', sp: 'BETFAIR' },
    atleticomg: { sup: 'ADIDAS', sp: 'H2BET' },
    cruzeiro: { sup: 'ADIDAS', sp: 'BETFAIR', detail: 'cruzeiro_stars' },
    gremio: { sup: 'NB', sp: 'BANRISUL', detail: 'tricolor_stripes' },
    internacional: { sup: 'ADIDAS', sp: 'BANRISUL' },
    bahia: { sup: 'PUMA', sp: 'ESPORTES DA SORTE', detail: 'tricolor_stripes' },
    fortaleza: { sup: 'TOPPER', sp: 'CASSINO', detail: 'flamengo_hoops' },
    athleticopr: { sup: 'UMBRO', sp: 'ESPORTES DA SORTE' },
    bragantino: { sup: 'PUMA', sp: 'RED BULL' },
    mirassol: { sup: 'KAPPA', sp: 'GUARANI' },
    vitoria: { sup: 'TOPPER', sp: 'BETNACIONAL', detail: 'flamengo_hoops' },
    sport: { sup: 'UMBRO', sp: 'BETNACIONAL', detail: 'flamengo_hoops' },
    ceara: { sup: 'KAPPA', sp: 'ESTRELABET' },
    juventude: { sup: 'TOPPER', sp: 'STAKE' },
    criciuma: { sup: 'TOPPER', sp: 'ESTRELABET', detail: 'flamengo_hoops' },
    goias: { sup: 'TOPPER', sp: 'ESPORTES DA SORTE' },
    atleticogo: { sup: 'TOPPER', sp: 'BLAZE', detail: 'flamengo_hoops' },
    vilanovago: { sup: 'KAPPA', sp: 'TIGRÃO BET' },
    coritiba: { sup: 'UMBRO', sp: 'REALS BET' },
    americamg: { sup: 'TOPPER', sp: 'ESTRELABET' },
    guarani: { sup: 'KAPPA', sp: 'CASA APOSTAS' },
    pontepreta: { sup: 'TOPPER', sp: 'ESTRELABET' },
    remo: { sup: 'TOPPER', sp: 'BANPARÁ' },
    paysandu: { sup: 'TOPPER', sp: 'BANPARÁ' },
    chapecoense: { sup: 'UMBRO', sp: 'AURORA' },
    avai: { sup: 'UMBRO', sp: 'PIXBET' },
    figueirense: { sup: 'TOPPER', sp: 'AÇO FORT' },
    cuiaba: { sup: 'KAPPA', sp: 'SICREDI' },
    novorizontino: { sup: 'KAPPA', sp: 'SANTA ISABEL' },
    crb: { sup: 'TOPPER', sp: 'ESTRELABET' },
    csa: { sup: 'TOPPER', sp: 'AZULÃO' },
    nautico: { sup: 'KAPPA', sp: 'BETNACIONAL' },
    santacruz: { sup: 'TOPPER', sp: 'BETNACIONAL', detail: 'flamengo_hoops' },
    portuguesa: { sup: 'KAPPA', sp: 'LUSA PRO', detail: 'flamengo_hoops' },
    // Premier League
    mancity: { sup: 'PUMA', sp: 'ETIHAD' },
    liverpool: { sup: 'ADIDAS', sp: 'STANDARD' },
    arsenal: { sup: 'ADIDAS', sp: 'EMIRATES', sleeve: '#ffffff' },
    chelsea: { sup: 'NIKE', sp: 'THREE' },
    manutd: { sup: 'ADIDAS', sp: 'SNAPDRAGON' },
    tottenham: { sup: 'NIKE', sp: 'AIA' },
    newcastle: { sup: 'ADIDAS', sp: 'SELA' },
    astonvilla: { sup: 'ADIDAS', sp: 'BETANO', sleeve: '#93c5fd' },
    brighton: { sup: 'NIKE', sp: 'AMEX' },
    westham: { sup: 'UMBRO', sp: 'BETWAY', sleeve: '#7dd3fc' },
    nottinghamforest: { sup: 'ADIDAS', sp: 'KAIYUN' },
    everton: { sup: 'CAST', sp: 'STAKE' },
    fulham: { sup: 'ADIDAS', sp: 'SBOTOP' },
    crystalpalace: { sup: 'KAPPA', sp: 'NET88' },
    brentford: { sup: 'UMBRO', sp: 'HOLLYWOOD' },
    bournemouth: { sup: 'UMBRO', sp: 'BJ88' },
    wolves: { sup: 'KAPPA', sp: 'DEBET' },
    leeds: { sup: 'ADIDAS', sp: 'RED BULL' },
    leicester: { sup: 'ADIDAS', sp: 'BC.GAME' },
    sunderland: { sup: 'UMBRO', sp: 'SPREADEX' },
    // LaLiga
    realmadrid: { sup: 'ADIDAS', sp: 'EMIRATES' },
    barcelona: { sup: 'NIKE', sp: 'SPOTIFY', detail: 'blaugrana_bold' },
    atleticomadrid: { sup: 'NIKE', sp: 'RIYADH AIR' },
    athleticbilbao: { sup: 'CAST', sp: 'KUTXABANK' },
    villarreal: { sup: 'TOPPER', sp: 'PAMESA' },
    realsociedad: { sup: 'MIZUNO', sp: 'YASUDA' },
    realbetis: { sup: 'KAPPA', sp: 'GREE' },
    sevilla: { sup: 'CAST', sp: 'MIDEA' },
    valencia: { sup: 'PUMA', sp: 'TM' },
    girona: { sup: 'PUMA', sp: 'ETIHAD' },
    celtavigo: { sup: 'UMBRO', sp: 'ESTRELLA' },
    osasuna: { sup: 'KAPPA', sp: 'KOSNER' },
    mallorca: { sup: 'NIKE', sp: 'ALPHA GEL' },
    espanyol: { sup: 'KAPPA', sp: 'DANI' },
    // Serie A
    intermilan: { sup: 'NIKE', sp: 'BETSSON' },
    napoli: { sup: 'KAPPA', sp: 'MSC' },
    acmilan: { sup: 'PUMA', sp: 'EMIRATES' },
    juventus: { sup: 'ADIDAS', sp: 'JEEP' },
    atalanta: { sup: 'TOPPER', sp: 'LETE' },
    roma: { sup: 'ADIDAS', sp: 'RIYADH' },
    lazio: { sup: 'MIZUNO', sp: 'MIZUNO' },
    fiorentina: { sup: 'KAPPA', sp: 'MEDIACOM' },
    bologna: { sup: 'KAPPA', sp: 'SAPUTO' },
    torino: { sup: 'KAPPA', sp: 'SUZUKI' },
    como: { sup: 'ADIDAS', sp: 'UBER' },
    genoa: { sup: 'KAPPA', sp: 'PULSEE' },
    // Bundesliga
    bayern: { sup: 'ADIDAS', sp: 'TELEKOM' },
    leverkusen: { sup: 'CAST', sp: 'BARMENIA' },
    dortmund: { sup: 'PUMA', sp: 'EVONIK' },
    rbleipzig: { sup: 'PUMA', sp: 'RED BULL' },
    stuttgart: { sup: 'KAPPA', sp: 'WINAMAX' },
    frankfurt: { sup: 'ADIDAS', sp: 'INDEED' },
    gladbach: { sup: 'PUMA', sp: 'REUTER' },
    werderbremen: { sup: 'UMBRO', sp: 'MATTHÄI' },
    wolfsburg: { sup: 'NIKE', sp: 'VOLKSWAGEN' },
    schalke04: { sup: 'ADIDAS', sp: 'SUN' },
    // Ligue 1 & Europe
    psg: { sup: 'NIKE', sp: 'QATAR AIRWAYS', detail: 'psg_hechter' },
    marseille: { sup: 'PUMA', sp: 'CMA CGM' },
    monaco: { sup: 'KAPPA', sp: 'APM' },
    lyon: { sup: 'ADIDAS', sp: 'EMIRATES' },
    lille: { sup: 'NB', sp: 'BOULANGER' },
    nice: { sup: 'KAPPA', sp: 'ROBINHOOD' },
    lens: { sup: 'PUMA', sp: 'AUCHAN' },
    rennes: { sup: 'PUMA', sp: 'SAMSIC' },
    benfica: { sup: 'ADIDAS', sp: 'EMIRATES' },
    porto: { sup: 'NB', sp: 'BETANO' },
    sporting: { sup: 'NIKE', sp: 'BETANO', detail: 'flamengo_hoops' },
    braga: { sup: 'PUMA', sp: 'MOOSH', sleeve: '#ffffff' },
    psv: { sup: 'PUMA', sp: 'BRAINPORT' },
    ajax: { sup: 'ADIDAS', sp: 'ZIGGO', detail: 'ajax_center', sleeve: '#ffffff' },
    feyenoord: { sup: 'CAST', sp: 'MEDIAMARKT' },
    clubbrugge: { sup: 'CAST', sp: 'UNIBET' },
    anderlecht: { sup: 'TOPPER', sp: 'NAPOLEON' },
    celtic: { sup: 'ADIDAS', sp: 'DAFABET', detail: 'flamengo_hoops' },
    rangers: { sup: 'CAST', sp: 'UNIBET' },
    galatasaray: { sup: 'PUMA', sp: 'SIXT' },
    fenerbahce: { sup: 'PUMA', sp: 'OTOKOC' },
    besiktas: { sup: 'ADIDAS', sp: 'BEKO' },
    olympiacos: { sup: 'ADIDAS', sp: 'STOIXIMAN' },
    panathinaikos: { sup: 'ADIDAS', sp: 'STOIXIMAN' },
    salzburg: { sup: 'PUMA', sp: 'RED BULL' },
    youngboys: { sup: 'NIKE', sp: 'PLUS500' },
    copenhagen: { sup: 'ADIDAS', sp: 'UNIBET' },
    bodoglimt: { sup: 'PUMA', sp: 'SPAREBANK' },
    malmo: { sup: 'PUMA', sp: 'VW' },
    dinamozagreb: { sup: 'CAST', sp: 'PSK' },
    crvenazvezda: { sup: 'KAPPA', sp: 'GAZPROM' },
    legiawarsaw: { sup: 'ADIDAS', sp: 'FORTUNA' },
    spartapraha: { sup: 'ADIDAS', sp: 'BETANO' },
    shakhtar: { sup: 'PUMA', sp: 'FAVBET' },
    fcsb: { sup: 'NIKE', sp: 'BETANO' },
    ferencvaros: { sup: 'KAPPA', sp: 'TELEKOM' },
    // South America
    riverplate: { sup: 'ADIDAS', sp: 'CODERE' },
    bocajuniors: { sup: 'ADIDAS', sp: 'BETSSON', detail: 'boca_band', awayDetail: 'boca_band' },
    racingclub: { sup: 'KAPPA', sp: 'RCA' },
    independiente: { sup: 'PUMA', sp: 'JELUZ' },
    sanlorenzo: { sup: 'NIKE', sp: 'BRUBANK' },
    estudiantes: { sup: 'UMBRO', sp: 'MATEU' },
    velez: { sup: 'KAPPA', sp: 'BPLAY' },
    talleres: { sup: 'KAPPA', sp: 'ICBC' },
    rosariocentral: { sup: 'UMBRO', sp: 'CITY' },
    newells: { sup: 'KAPPA', sp: 'CITY' },
    penarol: { sup: 'PUMA', sp: 'ANTEL' },
    nacionaluru: { sup: 'UMBRO', sp: 'ANTEL' },
    atleticonacional: { sup: 'NIKE', sp: 'BETSSON' },
    millonarios: { sup: 'ADIDAS', sp: 'ANDINA' },
    americacali: { sup: 'KAPPA', sp: 'AGUILA' },
    junior: { sup: 'ADIDAS', sp: 'OLÍMPICA' },
    colocolo: { sup: 'ADIDAS', sp: 'COOLBET' },
    uchile: { sup: 'ADIDAS', sp: 'JUGABET' },
    olimpia: { sup: 'NIKE', sp: 'UENO' },
    cerroporteno: { sup: 'PUMA', sp: 'UENO' },
    lduquito: { sup: 'PUMA', sp: 'PICHINCHA' },
    idv: { sup: 'UMBRO', sp: 'CHERY' },
    alianzalima: { sup: 'NIKE', sp: 'APUESTA' },
    universitario: { sup: 'UMBRO', sp: 'APUESTA' },
    bolivar: { sup: 'PUMA', sp: 'SUZUKI' },
    tachira: { sup: 'TOPPER', sp: 'JUEGA' },
    // MLS, Liga MX, CAF, AFC, OFC
    intermiami: { sup: 'ADIDAS', sp: 'ROYAL' },
    lagalaxy: { sup: 'ADIDAS', sp: 'HERBALIFE' },
    lafc: { sup: 'ADIDAS', sp: 'BMO' },
    columbuscrew: { sup: 'ADIDAS', sp: 'NATIONWIDE' },
    seattlesounders: { sup: 'ADIDAS', sp: 'PROVIDENCE' },
    atlantaunited: { sup: 'ADIDAS', sp: 'AMFAM' },
    nycfc: { sup: 'ADIDAS', sp: 'ETIHAD' },
    torontofc: { sup: 'ADIDAS', sp: 'BMO' },
    america_mex: { sup: 'NIKE', sp: 'CALIENTE' },
    chivas: { sup: 'PUMA', sp: 'CALIENTE' },
    cruzazul: { sup: 'TOPPER', sp: 'CRUZ AZUL' },
    tigres: { sup: 'ADIDAS', sp: 'CEMEX' },
    monterrey: { sup: 'PUMA', sp: 'CODERE' },
    saprissa: { sup: 'KAPPA', sp: 'BAC' },
    alahly: { sup: 'ADIDAS', sp: 'ETISALAT' },
    zamalek: { sup: 'KAPPA', sp: 'NILE' },
    wydad: { sup: 'KAPPA', sp: 'INGELEC' },
    rajacasablanca: { sup: 'UMBRO', sp: '1XBET' },
    mamelodi: { sup: 'PUMA', sp: 'OUTSURANCE' },
    orlandopirates: { sup: 'ADIDAS', sp: 'VODACOM' },
    esperancetunis: { sup: 'KAPPA', sp: 'OOREDOO' },
    belouizdad: { sup: 'UMBRO', sp: 'MADAR' },
    tpmazembe: { sup: 'KAPPA', sp: 'TENKE' },
    petroluanda: { sup: 'KAPPA', sp: 'SONANGOL' },
    enyimba: { sup: 'TOPPER', sp: 'STAKE' },
    asecmimosas: { sup: 'KAPPA', sp: 'ORANGE' },
    alhilal: { sup: 'PUMA', sp: 'SAVVY' },
    alnassr: { sup: 'ADIDAS', sp: 'KAFD' },
    alittihad: { sup: 'NIKE', sp: 'ROSHN' },
    alahlisaudi: { sup: 'ADIDAS', sp: 'RED SEA' },
    visselkobe: { sup: 'TOPPER', sp: 'RAKUTEN' },
    urawareds: { sup: 'NIKE', sp: 'POLUS' },
    yokohamafm: { sup: 'ADIDAS', sp: 'NISSAN' },
    kawasakifrontale: { sup: 'PUMA', sp: 'FUJITSU' },
    ulsanhd: { sup: 'ADIDAS', sp: 'HYUNDAI' },
    jeonbuk: { sup: 'ADIDAS', sp: 'HYUNDAI' },
    alain: { sup: 'NIKE', sp: 'FAB' },
    alsadd: { sup: 'NB', sp: 'QATAR' },
    persepolis: { sup: 'KAPPA', sp: 'SHAHR' },
    shanghaiport: { sup: 'NIKE', sp: 'SAIC' },
    mohunbagan: { sup: 'KAPPA', sp: '1XBAT' },
    buriram: { sup: 'KAPPA', sp: 'CHANG' },
    melbournecity: { sup: 'PUMA', sp: 'ETIHAD' },
    sydneyfc: { sup: 'UMBRO', sp: 'MACQUARIE' },
    melbournevictory: { sup: 'KAPPA', sp: 'BONZA' },
    aucklandfc: { sup: 'NB', sp: 'ANCHOR' },
    wellingtonphoenix: { sup: 'KAPPA', sp: 'OPPO' },
    // National Teams (32)
    sel_bra: { sup: 'NIKE', sp: '' },
    sel_arg: { sup: 'ADIDAS', sp: '' },
    sel_uru: { sup: 'NIKE', sp: '' },
    sel_col: { sup: 'ADIDAS', sp: '' },
    sel_ecu: { sup: 'NIKE', sp: '' },
    sel_chi: { sup: 'ADIDAS', sp: '' },
    sel_fra: { sup: 'NIKE', sp: '' },
    sel_esp: { sup: 'ADIDAS', sp: '' },
    sel_eng: { sup: 'NIKE', sp: '' },
    sel_ger: { sup: 'ADIDAS', sp: '' },
    sel_por: { sup: 'PUMA', sp: '' },
    sel_ned: { sup: 'NIKE', sp: '' },
    sel_ita: { sup: 'ADIDAS', sp: '' },
    sel_bel: { sup: 'ADIDAS', sp: '' },
    sel_cro: { sup: 'NIKE', sp: '', detail: 'croatia_checker' },
    sel_den: { sup: 'UMBRO', sp: '' },
    sel_sui: { sup: 'PUMA', sp: '' },
    sel_nor: { sup: 'NIKE', sp: '' },
    sel_usa: { sup: 'NIKE', sp: '' },
    sel_mex: { sup: 'ADIDAS', sp: '' },
    sel_can: { sup: 'NIKE', sp: '' },
    sel_crc: { sup: 'ADIDAS', sp: '' },
    sel_mar: { sup: 'PUMA', sp: '' },
    sel_sen: { sup: 'PUMA', sp: '' },
    sel_nga: { sup: 'NIKE', sp: '' },
    sel_egy: { sup: 'PUMA', sp: '' },
    sel_civ: { sup: 'PUMA', sp: '' },
    sel_jpn: { sup: 'ADIDAS', sp: '' },
    sel_kor: { sup: 'NIKE', sp: '' },
    sel_irn: { sup: 'KAPPA', sp: '' },
    sel_ksa: { sup: 'ADIDAS', sp: '' },
    sel_aus: { sup: 'NIKE', sp: '' },
  };

  app.get('/api/media/club-kit-image', (req, res) => {
    const clubId = String(req.query.id || '').trim().toLowerCase();
    const kit = String(req.query.kit || 'home').trim().toLowerCase();
    const short = escapeXml(String(req.query.short || 'FSM').toUpperCase().slice(0, 4));
    const p = sanitizeHex(req.query.p, '#16a34a');
    const s = sanitizeHex(req.query.s, '#ffffff');
    const a = sanitizeHex(req.query.a, '#facc15');
    const sh = sanitizeHex(req.query.sh, '#ffffff');
    const so = sanitizeHex(req.query.so, '#16a34a');
    const pat = String(req.query.pat || 'solid').toLowerCase();
    const meta = KIT_PREVIEW_META[clubId];
    const detail = kit === 'home' ? meta?.detail : meta?.awayDetail;
    const sleeveFill = kit === 'home' ? meta?.sleeve || '' : '';

    let patternSvg = '';
    if (detail === 'flamengo_hoops') {
      patternSvg = `
        <rect x="0" y="21" width="100" height="17" fill="${s}"/>
        <rect x="0" y="51" width="100" height="17" fill="${s}"/>`;
    } else if (detail === 'blaugrana_bold') {
      patternSvg = `
        <rect x="26" y="0" width="12" height="82" fill="${s}"/>
        <rect x="50" y="0" width="12" height="82" fill="${s}"/>
        <rect x="74" y="0" width="10" height="82" fill="${s}"/>`;
    } else if (detail === 'psg_hechter') {
      patternSvg = `
        <rect x="40" y="0" width="20" height="82" fill="${s}"/>
        <rect x="38" y="0" width="2" height="82" fill="#ffffff"/>
        <rect x="60" y="0" width="2" height="82" fill="#ffffff"/>`;
    } else if (detail === 'ajax_center') {
      patternSvg = `<rect x="34" y="0" width="32" height="82" fill="${s}"/>`;
    } else if (detail === 'boca_band') {
      patternSvg = `<rect x="0" y="33" width="100" height="22" fill="${s}"/>`;
    } else if (detail === 'sao_paulo_band') {
      patternSvg = `
        <rect x="0" y="29" width="100" height="7" fill="${s}"/>
        <rect x="0" y="36" width="100" height="4" fill="#ffffff"/>
        <rect x="0" y="40" width="100" height="7" fill="${a}"/>`;
    } else if (detail === 'tricolor_stripes') {
      patternSvg = `
        <rect x="28" y="0" width="11" height="82" fill="${s}"/>
        <rect x="39" y="0" width="3" height="82" fill="${a}"/>
        <rect x="46" y="0" width="11" height="82" fill="${s}"/>
        <rect x="57" y="0" width="3" height="82" fill="${a}"/>
        <rect x="64" y="0" width="11" height="82" fill="${s}"/>`;
    } else if (detail === 'corinthians_yoke') {
      patternSvg = `
        <rect x="0" y="0" width="100" height="19" fill="${s}"/>
        <rect x="24" y="9" width="52" height="10" fill="${p}"/>`;
    } else if (detail === 'croatia_checker') {
      patternSvg = `
        <rect x="25" y="10" width="12" height="12" fill="${s}"/><rect x="49" y="10" width="12" height="12" fill="${s}"/>
        <rect x="37" y="22" width="12" height="12" fill="${s}"/><rect x="61" y="22" width="12" height="12" fill="${s}"/>
        <rect x="25" y="34" width="12" height="12" fill="${s}"/><rect x="49" y="34" width="12" height="12" fill="${s}"/>
        <rect x="37" y="46" width="12" height="12" fill="${s}"/><rect x="61" y="46" width="12" height="12" fill="${s}"/>
        <rect x="25" y="58" width="12" height="12" fill="${s}"/><rect x="49" y="58" width="12" height="12" fill="${s}"/>`;
    } else if (pat === 'stripes') {
      patternSvg = `
        <rect x="26" y="0" width="10" height="82" fill="${s}"/>
        <rect x="45" y="0" width="10" height="82" fill="${s}"/>
        <rect x="64" y="0" width="10" height="82" fill="${s}"/>`;
    } else if (pat === 'hoops') {
      patternSvg = `
        <rect x="0" y="16" width="100" height="11" fill="${s}"/>
        <rect x="0" y="36" width="100" height="11" fill="${s}"/>
        <rect x="0" y="56" width="100" height="11" fill="${s}"/>`;
    } else if (pat === 'band') {
      patternSvg = `
        <rect x="0" y="31" width="100" height="17" fill="${s}"/>
        <rect x="0" y="30" width="100" height="1.5" fill="${a}"/>
        <rect x="0" y="48" width="100" height="1.5" fill="${a}"/>`;
    } else if (pat === 'sash') {
      patternSvg = `<polygon points="18,6 35,6 82,76 65,76" fill="${s}"/>`;
    } else if (pat === 'half') {
      patternSvg = `<rect x="50" y="0" width="50" height="82" fill="${s}"/>`;
    }

    const sleeveSvg = sleeveFill
      ? `<polygon points="6,25 30,8 26,38 14,44" fill="${sleeveFill}"/><polygon points="70,8 94,25 86,44 74,38" fill="${sleeveFill}"/>`
      : '';

    const isLightHex = (hex: string) => {
      const c = hex.replace('#', '');
      if (c.length !== 6) return false;
      const r = parseInt(c.slice(0, 2), 16);
      const g = parseInt(c.slice(2, 4), 16);
      const b = parseInt(c.slice(4, 6), 16);
      return (r * 299 + g * 587 + b * 114) / 1000 > 180;
    };
    const isLightBase = isLightHex(p);
    const ink = isLightBase ? '#0f172a' : '#ffffff';
    const outlineInk = isLightBase ? 'rgba(255,255,255,0.88)' : 'rgba(5,8,15,0.92)';
    const onBand = detail === 'boca_band' || (pat === 'band' && detail !== 'sao_paulo_band');
    const bandIsLight = isLightHex(s);
    const supLabel = meta?.sup || (clubId.startsWith('sel_') ? 'PRO' : '');
    const spLabel = meta?.sp ?? '';
    const sponsorColor =
      spLabel === 'SPOTIFY'
        ? '#1ed760'
        : detail === 'boca_band'
        ? '#ffffff'
        : onBand
        ? bandIsLight
          ? '#0f172a'
          : '#ffffff'
        : ink;
    const sponsorStroke = onBand && !bandIsLight ? 'rgba(5,8,15,0.92)' : outlineInk;
    const sponsorY = detail === 'sao_paulo_band' ? 56 : 48;
    const sponsorSvg = spLabel
      ? `<text x="50" y="${sponsorY}" text-anchor="middle" dominant-baseline="central" fill="${sponsorColor}" stroke="${sponsorStroke}" stroke-width="1.5" paint-order="stroke" font-size="${
          spLabel.length > 10 ? '4.8' : '6.0'
        }" font-weight="900" font-family="sans-serif">${escapeXml(spLabel.slice(0, 14))}</text>`
      : clubId.startsWith('sel_')
      ? `<text x="50" y="49" text-anchor="middle" dominant-baseline="central" fill="${ink}" stroke="${outlineInk}" stroke-width="1.4" paint-order="stroke" font-size="13" font-weight="900" font-family="sans-serif">10</text>`
      : '';
    const supSvg = supLabel
      ? `<text x="38" y="27" text-anchor="middle" dominant-baseline="central" fill="${ink}" stroke="${outlineInk}" stroke-width="0.9" paint-order="stroke" font-size="4.4" font-weight="900" font-family="sans-serif" opacity="0.94">${escapeXml(supLabel.slice(0, 6))}</text>`
      : '';

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 116" width="140" height="162">
      <defs>
        <clipPath id="kitBody"><path d="M30,8 L41,8 C44,15 56,15 59,8 L70,8 L94,25 L86,44 L74,38 L74,76 L26,76 L26,38 L14,44 L6,25 Z"/></clipPath>
      </defs>
      <g clip-path="url(#kitBody)">
        <rect x="0" y="0" width="100" height="82" fill="${p}"/>
        ${patternSvg}
        ${sleeveSvg}
        <path d="M38,8 C42,18 58,18 62,8" fill="none" stroke="${a}" stroke-width="4"/>
        <line x1="6" y1="26" x2="14" y2="44" stroke="${a}" stroke-width="4"/>
        <line x1="94" y1="26" x2="86" y2="44" stroke="${a}" stroke-width="4"/>
      </g>
      <path d="M30,8 L41,8 C44,15 56,15 59,8 L70,8 L94,25 L86,44 L74,38 L74,76 L26,76 L26,38 L14,44 L6,25 Z" fill="none" stroke="rgba(255,255,255,0.32)" stroke-width="2"/>
      <path d="M27,79 L73,79 L78,104 L54,104 L50,91 L46,104 L22,104 Z" fill="${sh}" stroke="rgba(255,255,255,0.24)" stroke-width="1.8"/>
      <line x1="25" y1="81" x2="22" y2="103" stroke="${a}" stroke-width="2.2"/>
      <line x1="75" y1="81" x2="78" y2="103" stroke="${a}" stroke-width="2.2"/>
      <rect x="30" y="106" width="12" height="8" rx="2" fill="${so}" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
      <rect x="58" y="106" width="12" height="8" rx="2" fill="${so}" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
      ${supSvg}
      ${sponsorSvg}
      <path d="M56.5,20.5 H68.5 V28.5 C68.5,32.5 62.5,35.5 62.5,35.5 C62.5,35.5 56.5,32.5 56.5,28.5 Z" fill="${p}" stroke="${a}" stroke-width="1.3"/>
      <text x="62.5" y="27.5" text-anchor="middle" dominant-baseline="central" fill="${ink}" font-size="4.4" font-weight="900" font-family="sans-serif">${short.slice(0, 3)}</text>
    </svg>`;
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(svg);
  });

  // Real Official Brazilian Anthems Resolver & Streamer (Wikimedia Commons, pt.wikipedia, Internet Archive, Deezer Verified Track IDs)
  const ANTHEM_COMMONS_FILES: Record<string, string> = {
    hino_nacional: 'File:Hino Nacional Brasileiro Coral BDMG.ogg',
    hino_bandeira: 'File:Brazilian Flag Anthem (Ministry of Education).ogg',
    hino_independencia: 'File:Hino da Independência (Coral, Ministério da Educação).ogg',
    hino_republica: 'File:Hino à Proclamação da República - Exército Brasileiro - Coral.ogg',
    state_rs: 'File:Hymno Riograndense (1835).ogg',
    state_mg: 'File:HINO DE MINAS GERAIS.wav',
    state_sc: 'File:Hino de Santa Catarina 1985.wav',
  };

  const ANTHEM_PTWIKI_FILES: Record<string, string> = {
    state_go: 'File:Hino de Goiás.ogg',
  };

  // Optional archival/legacy variants (main club keys resolve to current official recordings below)
  const ANTHEM_ARCHIVE_FILES: Record<string, { ident: string; file: string }> = {
    flamengo_1932: {
      ident: 'hino-do-flamengo-oficial-versao-original-1932-mp-3-320-k',
      file: 'Hino do Flamengo ( Oficial _ Versão Original 1932 )(MP3_320K).mp3',
    },
    corinthians_narracao: {
      ident: 'Hino_corinthians',
      file: 'Hino_corinthians_brasileirao_2005.mp3',
    },
    vasco_triunfal: {
      ident: 'hino-triunfal-do-vasco-da-gama',
      file: 'Hino Triunfal do Vasco da Gama.mp3',
    },
    hino_nacional_coral: {
      ident: 'hinoNacionalCoral',
      file: 'me000001.mp3',
    },
  };

  // Curated verified official Deezer Track IDs (resolved dynamically with 8-min TTL because hdnea tokens expire)
  const DEEZER_ANTHEM_TRACKS: Record<string, number> = {
    // 4 National Anthems (backups)
    hino_nacional: 3455779031,
    hino_bandeira: 3455779041,
    hino_independencia: 3455779051,
    hino_republica: 3455779061,

    // All 23 remaining Brazilian State Anthems (+ RS/MG/SC Commons + GO ptwiki = 27/27 UFs)
    state_sp: 126164247,
    state_rj: 3455779161,
    state_pe: 2630292262,
    state_rn: 1773357087,
    state_ba: 3228771851,
    state_al: 3228771861,
    state_ro: 3228771881,
    state_rr: 3228771891,
    state_se: 3228771911,
    state_ac: 3228771921,
    state_ap: 3228771931,
    state_am: 3228771941,
    state_ce: 3228771951,
    state_df: 3228771961,
    state_es: 3228771971,
    state_ma: 3228771981,
    state_pa: 3228771991,
    state_pi: 3228772001,
    state_to: 3228772031,
    state_pb: 3228772041,
    state_pr: 3228772051,
    state_ms: 3228772061,
    state_mt: 3228772071,

    // World National Anthems (Verified Deezer Track IDs)
    nat_arg: 3036998321,
    nat_fra: 1983517657,
    nat_eng: 3647462782,
    nat_esp: 4144236662,
    nat_ger: 3817510512,
    nat_ita: 5953484,
    nat_por: 3568908211,
    nat_ned: 3023515471,
    nat_uru: 96867566,
    nat_usa: 1217017842,
    nat_mex: 64825277,
    nat_jpn: 1466477592,
    nat_col: 2610574212,
    nat_chi: 4111381801,
    nat_ksa: 2606133882,
    nat_egy: 125029686,
    nat_mar: 125029742,
    nat_kor: 1198102812,
    nat_aus: 114466410,

    // Curated Official Current Club Anthems (Orquestra e Coro Cid, Clube das Torcidas, official club bands)
    flamengo: 74851118,
    flamengo_rock: 346375401,
    corinthians: 3455792171,
    corinthians_rap: 13534572,
    palmeiras: 3505681951,
    saopaulo: 3455814771,
    santos: 3455811831,
    santos_leao_do_mar: 730354722,
    santos_rap: 3162356221,
    gremio: 3455820751,
    internacional: 74825582,
    vasco: 3455815931,
    pontepreta: 74825578,
    coritiba: 3694385062,
    bahia: 3455792151,
    botafogo: 3455795241,
    fluminense: 3455798951,
    atleticomg: 3455792121,
    cruzeiro: 3286101461,
    vitoria: 3455811581,
    athleticopr: 3287439751,
    criciuma: 3287439781,
    brusque: 3725068262,
    joinville: 3725127952,
    sport: 3505681811,
    nautico: 74825581,
    santacruz: 3505681831,
    fortaleza: 3505681871,
    ceara: 3505681861,
    paysandu: 3505681881,
    remo: 3505681891,
    goias: 3287440021,
    guarani: 3287440001,
    portuguesa: 3287440051,
    brasiliense: 3287440031,
    bangu: 3287440061,
    crb: 1934695987,
    csa: 1934695767,
    campinense: 1859865537,
    iguatu: 2148142517,
    madureira: 3674867802,
    portuguesarj: 3674877872,
    sampaiorj: 3674867312,
    ferroviariasp: 3945151831,
    abc: 1845662737,
    londrina: 1834074697,
    figueirense: 1885314497,
    avai: 652433552,
    chapecoense: 4269571572,
    cuiaba: 2309882105,
    centralpe: 2479853661,
    mirassol: 4306789872,
    interlimeira: 968355522,
    voltaredonda: 3681165912,
    brasilpelotas: 140777339,
    atleticogo: 1666645122,
    vilanovago: 4432049161,
    aparecidense: 2683614492,
    anapolis: 2706647932,
    aguiamaraba: 3869620071,
    tunaluso: 1611896992,
    potiguar: 1442555522,
    santacruzrn: 417451342,
    mixto: 565586542,
    sergipe: 2694111232,
    pousoalegre: 1445978772,
    retro: 1649431712,
    americarn: 1954594527,
    confianca: 1258399952,
    itabaiana: 2809394352,
    altos: 1231685162,
    maranhao: 3773951792,
    riverpi: 4363464221,
    nacionalam: 2144411497,
    gama: 3871587221,
    riobrancoac: 2743884431,
    independenciaac: 721419982,
    vilhenense: 721420052,
    humaita: 721420112,
    bragantino: 4172734782,
    americamg: 2782933522,

    // Verified Official World Club Anthems
    realmadrid: 2775337791,
    barcelona: 1890576,
    atleticomadrid: 587298302,
    liverpool: 3164746,
    mancity: 61786432,
    manutd: 1499974582,
    chelsea: 61786424,
    arsenal: 4002089591,
    tottenham: 853963182,
    bayern: 3560941761,
    dortmund: 66223428,
    psg: 3761102992,
    juventus: 53750851,
    acmilan: 91818382,
    intermilan: 6011584,
    roma: 61644248,
    napoli: 75936579,
    benfica: 1296751402,
    porto: 4016751161,
    sporting: 922617672,
    ajax: 3379029,
    celtic: 65610095,
    galatasaray: 2486675481,
    fenerbahce: 372449951,
    besiktas: 4447801791,
    bocajuniors: 2859040702,
    riverplate: 4216756982,
    penarol: 120786310,
    colocolo: 3252904431,
    atleticonacional: 4037967501,
    america_mex: 3700665792,
    alahlisaudi: 3628081922,

    // Curated Real Brazilian Torcida Organizada Chants & Stadium Songs
    chant_flamengo: 11130777,
    chant_flamengo_2: 1062709822,
    chant_flamengo_3: 2728260811,
    chant_corinthians: 1089304112,
    chant_corinthians_poropopo: 4094864751,
    chant_corinthians_2: 1089304132,
    chant_corinthians_3: 1092039732,
    chant_corinthians_4: 1092039722,
    chant_palmeiras: 140804391,
    chant_palmeiras_2: 1780352377,
    chant_palmeiras_3: 1780352317,
    chant_palmeiras_4: 725536762,
    chant_saopaulo: 143203752,
    chant_saopaulo_2: 143203732,
    chant_saopaulo_3: 143203758,
    chant_saopaulo_4: 2626844462,
    chant_santos: 140776463,
    chant_santos_2: 140776435,
    chant_santos_3: 140776449,
    chant_pontepreta: 3287440011,
    chant_botafogo: 140775491,
    chant_botafogo_2: 140775479,
    chant_botafogo_3: 140775475,
    chant_fluminense: 841506332,
    chant_fluminense_2: 841506562,
    chant_vasco: 140775409,
    chant_vasco_2: 140775379,
    chant_vasco_3: 1619288922,
    chant_gremio: 1351470132,
    chant_gremio_2: 1351470092,
    chant_gremio_3: 2140351337,
    chant_internacional: 1395455122,
    chant_internacional_2: 1395455142,
    chant_internacional_3: 1472977332,
    chant_atleticomg: 1055145982,
    chant_atleticomg_2: 725591852,
    chant_atleticomg_3: 1055146172,
    chant_cruzeiro: 140771459,
    chant_cruzeiro_2: 140771471,
    chant_cruzeiro_3: 140771441,
    chant_bahia: 1912000137,
    chant_bahia_2: 3027543111,
    chant_vitoria: 1818659507,
    chant_vitoria_2: 1818263237,
    chant_fortaleza: 2616029782,
    chant_fortaleza_2: 2521402231,
    chant_fortaleza_3: 2531512331,
    chant_ceara: 3367625711,
    chant_ceara_2: 2876753672,
    chant_sport: 760092182,
    chant_athleticopr: 2813476372,
    chant_coritiba: 140890897,
    chant_coritiba_2: 140890895,
    chant_coritiba_3: 140890893,
    chant_remo: 2756768711,
    chant_paysandu: 2092914447,
  };

  // Short-lived in-memory cache (8 min TTL) because Deezer preview URLs embed signed hdnea=exp=... tokens
  const deezerUrlCache = new Map<string, { url: string; expiresAt: number }>();
  const DEEZER_TTL_MS = 8 * 60 * 1000;

  const resolveDeezerTrackPreview = async (trackId: number): Promise<string | null> => {
    const k = `dz_${trackId}`;
    const hit = deezerUrlCache.get(k);
    if (hit && hit.expiresAt > Date.now()) {
      return hit.url;
    }
    try {
      const r = await fetch(`https://api.deezer.com/track/${trackId}`, {
        headers: { 'User-Agent': WIKI_UA },
      });
      if (!r.ok) return null;
      const j = (await r.json()) as { preview?: string };
      if (j.preview) {
        deezerUrlCache.set(k, { url: j.preview, expiresAt: Date.now() + DEEZER_TTL_MS });
        return j.preview;
      }
    } catch {
      // ignore Deezer fetch failure
    }
    return null;
  };

  const ANTHEM_QUERY_HINTS: Record<string, string> = {
    state_sp: 'Hino dos Bandeirantes Sao Paulo',
    state_rj: 'Hino do Estado do Rio de Janeiro',
    state_ba: 'Hino ao Dois de Julho Bahia',
    state_pe: 'Hino do Estado de Pernambuco',
    state_pr: 'Hino do Parana Coral',
    state_ce: 'Hino do Ceara Estado',
    state_go: 'Hino do Estado de Goias',
    state_pa: 'Hino do Estado do Para',
    state_am: 'Hino do Amazonas',
    state_es: 'Hino do Espirito Santo',
    state_df: 'Hino a Brasilia',
    state_mt: 'Hino de Mato Grosso',
    state_ms: 'Hino de Mato Grosso do Sul',
    state_al: 'Hino de Alagoas',
    state_se: 'Hino de Sergipe',
    state_rn: 'Hino do Rio Grande do Norte',
    state_pb: 'Hino da Paraiba',
    state_ma: 'Hino do Maranhao',
    state_pi: 'Hino do Piaui',
    state_to: 'Hino do Tocantins',
    state_ro: 'Hino de Rondonia',
    state_ac: 'Hino Acreano',
    state_rr: 'Hino de Roraima',
    state_ap: 'Hino do Amapa',
    athleticopr: 'Hino do Atletico Paranaense',
    atleticomg: 'Hino do Atletico Mineiro',
    americamg: 'Hino do America Mineiro',
    atleticogo: 'Hino do Atletico Goianiense',
    bragantino: 'Hino do Bragantino',
    sport: 'Hino do Sport Recife',
    santacruz: 'Hino do Santa Cruz Futebol',
    nautico: 'Hino do Nautico Recife',
    juventude: 'Hino do Esporte Clube Juventude',
    realmadrid: 'Hala Madrid y nada mas Real Madrid',
    barcelona: 'Cant del Barca Barcelona',
    atleticomadrid: 'Himno del Atletico de Madrid',
    liverpool: 'Youll Never Walk Alone Liverpool',
    mancity: 'Blue Moon Manchester City',
    manutd: 'Glory Glory Man United',
    chelsea: 'Blue is the Colour Chelsea',
    arsenal: 'North London Forever Arsenal',
    tottenham: 'When the Spurs Go Marching In',
    bayern: 'Stern des Sudens FC Bayern',
    dortmund: 'Heja BVB Borussia Dortmund',
    psg: 'Allez Paris Saint-Germain',
    juventus: 'Juve storia di un grande amore',
    acmilan: 'Milan Milan Inno Ufficiale',
    intermilan: 'Pazza Inter Amala',
    roma: 'Roma Roma Antonello Venditti',
    napoli: 'O surdato nnammurato Napoli',
    benfica: 'Ser Benfiquista Benfica',
    porto: 'Hino do FC Porto',
    sporting: 'Marcha do Sporting',
    ajax: 'Ajax Amsterdam anthem',
    celtic: 'Celtic Park Walk Alone',
    galatasaray: 'Galatasaray Marsi',
    fenerbahce: 'Fenerbahce Marsi',
    besiktas: 'Besiktas Marsi',
    bocajuniors: 'Boca Juniors hinchada',
    riverplate: 'River Plate himno',
    penarol: 'Himno de Penarol',
    colocolo: 'Himno de Colo Colo',
    atleticonacional: 'Atletico Nacional himno',
    america_mex: 'Club America himno',
    alahlisaudi: 'Al Ahli Saudi anthem',
    intermiami: 'Inter Miami anthem',
    alnassr: 'Al Nassr anthem',
    alhilal: 'Al Hilal anthem',
    alahly: 'Al Ahly Cairo Egypt chant',
    newcastle: 'Local Hero Newcastle United',
    westham: 'Forever Blowing Bubbles West Ham',
    astonvilla: 'Aston Villa anthem',
    rangers: 'Simply the Best Rangers',
    feyenoord: 'Hand in Hand Kameraden Feyenoord',
    psv: 'PSV Eindhoven clublied',
    sevilla: 'Himno del Centenario Sevilla',
    realbetis: 'Himno Real Betis',
    valencia: 'Himno del Valencia CF',
    athleticbilbao: 'Athletic Club Bilbao himno',
    racingclub: 'Racing Club himno hinchada',
    independiente: 'Independiente Avellaneda rojo',
    nacionaluru: 'Club Nacional de Football himno',
    urawareds: 'Urawa Red Diamonds anthem',
  };

  const BAD_ANTHEM_PATTERN =
    /tocata estilo|primitivos|hinario|ccb|cassiane|gabriela rocha|ana castela|hino agro|fernandinho|orixas|orixás|louvor|evangelic|evangélic|gospel|adventista|batista|congregacao|congregação|harpa crista|harpa cristã|cantor cristao|cantor cristão|emanuel satie|gal costa|marisa monte|municipal|prefeitura|cidade de /i;

  const HOMONYM_BLOCK_MAP: Record<string, string[]> = {
    botafogosp: ['rio de janeiro', 'estrela solitaria', 'general severiano'],
    botafogopb: ['rio de janeiro', 'estrela solitaria', 'general severiano'],
    fluminensepi: ['laranjeiras', 'po de arroz', 'maracana'],
    nauticorr: ['capibaribe', 'aflitos', 'recife'],
    ypirangars: ['bahia', 'salvador'],
    ypirangaap: ['bahia', 'salvador'],
    americamg: ['sangue', 'tijuca', 'campos sales', 'rio de janeiro'],
    santacruzrs: ['arruda', 'cobra coral', 'recife', 'natal'],
    santacruzrn: ['arruda', 'cobra coral', 'recife'],
    villanova: ['goias', 'goiania', 'serra dourada'],
    operarioms: ['fantasma', 'ponta grossa', 'operario rock'],
    operariopr: ['campo grande', 'operario rock'],
    riobrancoes: ['acre', 'venda nova'],
  };

  const normalizeAscii = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const resolveMediaWikiAudioUrl = async (apiBase: string, fileTitle: string): Promise<string | null> => {
    try {
      const u = `${apiBase}?action=query&titles=${encodeURIComponent(fileTitle)}&prop=imageinfo&iiprop=url&format=json`;
      const r = await fetch(u, { headers: { 'User-Agent': WIKI_UA } });
      if (!r.ok) return null;
      const j = (await r.json()) as {
        query?: { pages?: Record<string, { imageinfo?: { url?: string }[] }> };
      };
      const pages = Object.values(j.query?.pages ?? {});
      return pages[0]?.imageinfo?.[0]?.url ?? null;
    } catch {
      return null;
    }
  };

  const resolveAnthemStreamUrl = async (key: string, queryName: string): Promise<string | null> => {
    const cleanKey = key.toLowerCase().trim();
    const effectiveQuery = ANTHEM_QUERY_HINTS[cleanKey] || queryName || cleanKey;
    const cacheKey = `anthem_v5:${cleanKey || effectiveQuery.toLowerCase()}`;

    // Permanent cache for non-expiring hosts (Commons, pt.wikipedia, Internet Archive)
    if (cacheKey in mediaCache && mediaCache[cacheKey]) {
      return mediaCache[cacheKey];
    }

    // 1. Curated Wikimedia Commons official files
    const commonsTitle = ANTHEM_COMMONS_FILES[cleanKey];
    if (commonsTitle) {
      const url = await resolveMediaWikiAudioUrl('https://commons.wikimedia.org/w/api.php', commonsTitle);
      if (url) {
        mediaCache[cacheKey] = url;
        saveMediaCache();
        return url;
      }
    }

    // 2. Curated pt.wikipedia local audio files (e.g. Hino de Goiás)
    const ptwikiTitle = ANTHEM_PTWIKI_FILES[cleanKey];
    if (ptwikiTitle) {
      const url = await resolveMediaWikiAudioUrl('https://pt.wikipedia.org/w/api.php', ptwikiTitle);
      if (url) {
        mediaCache[cacheKey] = url;
        saveMediaCache();
        return url;
      }
    }

    // 3. Curated Internet Archive full official MP3 recordings
    const arch = ANTHEM_ARCHIVE_FILES[cleanKey];
    if (arch) {
      const encodedFile = encodeURIComponent(arch.file).replace(/%2F/g, '/');
      const url = `https://archive.org/download/${encodeURIComponent(arch.ident)}/${encodedFile}`;
      mediaCache[cacheKey] = url;
      saveMediaCache();
      return url;
    }

    // 4. Curated Verified Deezer Track IDs (live short-TTL preview URL)
    const curatedTrackId = DEEZER_ANTHEM_TRACKS[cleanKey];
    if (curatedTrackId) {
      const url = await resolveDeezerTrackPreview(curatedTrackId);
      if (url) return url;
    }

    // 5. Hardened Dynamic Deezer Search (strict anti-religious / anti-municipal / anti-homonym filtering)
    if (effectiveQuery) {
      const dynHit = deezerUrlCache.get(`dyn_${cleanKey}`);
      if (dynHit && dynHit.expiresAt > Date.now()) {
        return dynHit.url;
      }

      try {
        const cleanSearch = normalizeAscii(effectiveQuery)
          .replace(/\(.*?\)/g, ' ')
          .replace(/hino oficial/gi, 'hino')
          .replace(/futebol clube|esporte clube|association|associacao atletica/gi, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        const isWorldHint = Boolean(ANTHEM_QUERY_HINTS[cleanKey]) && !cleanKey.startsWith('state_');
        const hasIntlAnthemWord =
          /hino|himno|anthem|hymn|hymne|inno|marcha|marsi|song|forever|walk alone|blue moon|stern|historia|storia|cant del/i.test(
            cleanSearch
          );
        const searchTerm =
          cleanSearch.includes('hino') || isWorldHint || hasIntlAnthemWord
            ? cleanSearch
            : `hino ${cleanSearch}`;

        const stopWords = new Set([
          'hino', 'himno', 'anthem', 'hymn', 'inno', 'marsi', 'do', 'da', 'de', 'dos', 'das',
          'del', 'estado', 'clube', 'club', 'futebol', 'football', 'oficial', 'official',
          'brasil', 'fc', 'ec', 'sc', 'ac', 'cf', 'and', 'the', 'for', 'por',
        ]);
        const requiredTokens = cleanSearch
          .split(' ')
          .filter((t) => t.length >= 3 && !stopWords.has(t));

        const dzUrl = `https://api.deezer.com/search?q=${encodeURIComponent(searchTerm)}&limit=10`;
        const dr = await fetch(dzUrl, { headers: { 'User-Agent': WIKI_UA } });
        if (dr.ok) {
          const dj = (await dr.json()) as {
            data?: {
              id?: number;
              title?: string;
              preview?: string;
              artist?: { name?: string };
              album?: { title?: string };
            }[];
          };
          const blockedWords = HOMONYM_BLOCK_MAP[cleanKey] ?? [];
          let bestPreview: string | null = null;
          let bestScore = -1;

          for (const item of dj.data ?? []) {
            if (!item.preview) continue;
            const rawText = `${item.title ?? ''} ${item.artist?.name ?? ''} ${item.album?.title ?? ''}`;
            if (BAD_ANTHEM_PATTERN.test(rawText)) continue;
            const trackNorm = normalizeAscii(rawText);
            const hasAnthemKeyword =
              /hino|himno|anthem|hymn|hymne|inno|marcha|marsi|chant|torcida|hinchada|fan|ultras|walk alone|blue moon|stern des|storia|cant del|hala madrid|glory/.test(
                trackNorm
              );
            if (!hasAnthemKeyword && !isWorldHint) continue;
            if (blockedWords.some((bw) => trackNorm.includes(bw))) continue;
            if (requiredTokens.length === 0) continue;
            const matchCount = requiredTokens.filter((tok) => trackNorm.includes(tok)).length;
            const allTokensMatch = isWorldHint
              ? matchCount >= Math.max(1, Math.ceil(requiredTokens.length * 0.6))
              : matchCount === requiredTokens.length;
            if (!allTokensMatch) continue;

            let score = matchCount * 10 + (hasAnthemKeyword ? 6 : 0);
            if (/orquestra e coro cid|clube das torcidas|porradao das torcidas|torcida|futebol|esporte|football|official|hinchada/i.test(rawText)) {
              score += 12;
            }
            if (score > bestScore) {
              bestScore = score;
              bestPreview = item.preview;
            }
          }

          if (bestPreview) {
            deezerUrlCache.set(`dyn_${cleanKey}`, { url: bestPreview, expiresAt: Date.now() + DEEZER_TTL_MS });
            return bestPreview;
          }
        }
      } catch {
        // fall through to Wikimedia Commons search
      }
    }

    // 6. Dynamic search on Wikimedia Commons for any matching audio file
    if (effectiveQuery) {
      try {
        const u = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch=${encodeURIComponent(effectiveQuery + ' filetype:audio')}&format=json&srlimit=4`;
        const sr = await fetch(u, { headers: { 'User-Agent': WIKI_UA } });
        if (sr.ok) {
          const sj = (await sr.json()) as { query?: { search?: { title: string }[] } };
          for (const item of sj.query?.search ?? []) {
            if (!/\.(ogg|mp3|wav|opus|oga)$/i.test(item.title)) continue;
            const titleNorm = normalizeAscii(item.title);
            if (!titleNorm.includes('hino') && !titleNorm.includes('hymn')) continue;
            const url = await resolveMediaWikiAudioUrl('https://commons.wikimedia.org/w/api.php', item.title);
            if (url) {
              mediaCache[cacheKey] = url;
              saveMediaCache();
              return url;
            }
          }
        }
      } catch {
        // ignore search errors
      }
    }

    return null;
  };

  app.get('/api/media/anthem-audio', async (req, res) => {
    const key = String(req.query.key || '').trim().toLowerCase();
    const q = String(req.query.q || '').trim();
    const mode = String(req.query.mode || 'stream').trim();

    let audioUrl = await resolveAnthemStreamUrl(key, q);
    if (!audioUrl && mode === 'info') {
      return res.json({ url: null });
    }
    if (!audioUrl) {
      if (req.query.fallbackNational === '1') {
        audioUrl = await resolveAnthemStreamUrl('hino_nacional', '');
      }
    }
    if (!audioUrl) {
      return res.status(404).json({ error: 'Anthem recording not found' });
    }
    if (mode === 'info') {
      return res.json({ url: audioUrl });
    }

    try {
      const forwardHeaders: Record<string, string> = { 'User-Agent': WIKI_UA };
      if (req.headers.range) forwardHeaders['Range'] = String(req.headers.range);

      const upstream = await fetch(audioUrl, { headers: forwardHeaders, redirect: 'follow' });
      if (!upstream.ok && upstream.status !== 206) {
        return res.status(upstream.status).end();
      }
      res.status(upstream.status);
      const ct =
        upstream.headers.get('content-type') ||
        (audioUrl.endsWith('.ogg')
          ? 'audio/ogg'
          : audioUrl.endsWith('.wav')
          ? 'audio/wav'
          : audioUrl.endsWith('.m4a')
          ? 'audio/mp4'
          : 'audio/mpeg');
      res.setHeader('Content-Type', ct);
      const cl = upstream.headers.get('content-length');
      if (cl) res.setHeader('Content-Length', cl);
      const cr = upstream.headers.get('content-range');
      if (cr) res.setHeader('Content-Range', cr);
      const ar = upstream.headers.get('accept-ranges');
      if (ar) res.setHeader('Accept-Ranges', ar);
      res.setHeader('Cache-Control', 'public, max-age=86400');

      if (!upstream.body) return res.end();
      const reader = upstream.body.getReader();
      let closed = false;
      req.on('close', () => {
        closed = true;
        reader.cancel().catch(() => {});
      });
      while (!closed) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) res.write(Buffer.from(value));
      }
      return res.end();
    } catch {
      return res.status(502).end();
    }
  });

  // Real RSS Sports News Aggregator (ge / ESPN Brasil) with 10-minute cache
  app.get('/api/news/brazil', async (_req, res) => {
    if (Date.now() - cachedNews.fetchedAt < 10 * 60 * 1000 && cachedNews.items.length > 0) {
      return res.json({ items: cachedNews.items });
    }

    const parseRss = (xml: string, source: string) => {
      const items: { id: string; title: string; summary: string; source: string; link: string; publishedAt: string; category: string }[] = [];
      const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
      let match: RegExpExecArray | null;
      while ((match = itemRegex.exec(xml)) !== null && items.length < 8) {
        const block = match[1];
        const extract = (tag: string) => {
          const m = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i').exec(block);
          return (m?.[1] || '')
            .replace(/<!\[CDATA\[/g, '')
            .replace(/\]\]>/g, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        };
        const title = extract('title');
        const link = extract('link');
        const summary = extract('description').slice(0, 180) || 'Cobertura completa do futebol brasileiro.';
        const pubDate = extract('pubDate');
        if (title) {
          const lower = title.toLowerCase();
          const category =
            lower.includes('contrata') || lower.includes('reforço') || lower.includes('mercado') || lower.includes('venda')
              ? 'transferencia'
              : lower.includes('lesão') || lower.includes('lesion') || lower.includes('departamento médico')
              ? 'lesao'
              : lower.includes('técnico') || lower.includes('demit') || lower.includes('treinador')
              ? 'tecnico'
              : 'resultado';
          items.push({
            id: `rss-${source}-${items.length}-${Date.now()}`,
            title,
            summary,
            source,
            link,
            publishedAt: pubDate ? new Date(pubDate).toLocaleDateString('pt-BR') : 'Hoje',
            category,
          });
        }
      }
      return items;
    };

    const collected: typeof cachedNews.items = [];
    const feeds = [
      { url: 'https://ge.globo.com/rss/ge/futebol/', source: 'ge.globo' },
      { url: 'https://www.espn.com.br/espn/rss/futebol/index', source: 'ESPN Brasil' },
    ];

    for (const f of feeds) {
      try {
        const resp = await fetch(f.url, { headers: { 'User-Agent': 'FSM-BR-Football/1.0' } });
        if (resp.ok) {
          const xml = await resp.text();
          collected.push(...parseRss(xml, f.source));
        }
      } catch {
        // Skip unreachable feed gracefully
      }
    }

    if (collected.length > 0) {
      cachedNews = { fetchedAt: Date.now(), items: collected.slice(0, 14) };
      return res.json({ items: cachedNews.items });
    }

    return res.json({
      items: [
        {
          id: 'fb-1',
          title: 'Brasileirão 2026 entra na reta decisiva com disputas acirradas pelo título e G-4',
          summary: 'Equipes da Série A ajustam esquemas táticos e monitoram a janela de transferências.',
          source: 'ge / Redação FSM',
          link: '',
          publishedAt: 'Hoje',
          category: 'resultado',
        },
        {
          id: 'fb-2',
          title: 'Mercado da Bola: Clubes da Série A e Série B buscam empréstimos e joias da base',
          summary: 'Diretorias analisam multas rescisórias e contratos longos para reforçar os elencos.',
          source: 'Transfermarkt BR',
          link: '',
          publishedAt: 'Hoje',
          category: 'transferencia',
        },
      ],
    });
  });

  // Gemini AI Match Narration (Text + Optional TTS WAV audio)
  app.post('/api/commentary/narrate', async (req, res) => {
    try {
      const body = req.body ?? {};
      if (!body.eventType || !body.clubName) {
        return res.status(400).json({ error: 'eventType e clubName são obrigatórios.' });
      }
      const result = await generateAiMatchNarration({
        eventType: String(body.eventType),
        minute: Number(body.minute) || 1,
        broadcastStyle: body.broadcastStyle || 'premiere',
        clubName: String(body.clubName),
        opponentName: String(body.opponentName || 'Adversário'),
        playerName: body.playerName ? String(body.playerName) : undefined,
        playerInName: body.playerInName ? String(body.playerInName) : undefined,
        stadiumName: body.stadiumName ? String(body.stadiumName) : undefined,
        homeScore: Number(body.homeScore) || 0,
        awayScore: Number(body.awayScore) || 0,
        chantTitle: body.chantTitle ? String(body.chantTitle) : undefined,
        withAudio: Boolean(body.withAudio),
        language: body.language ? String(body.language) : undefined,
      });
      return res.json(result);
    } catch (err: unknown) {
      const e = err as { statusCode?: number; status?: number; message?: string };
      const status = e.statusCode ?? e.status ?? 502;
      return res.status(status).json({
        error: e.message || 'Falha ao gerar narração com IA.',
      });
    }
  });

  // Gemini AI Anthem Narration / Rap rendition (TTS WAV)
  app.post('/api/media/anthem-narrate', async (req, res) => {
    try {
      const body = req.body ?? {};
      if (!body.clubName || !body.anthemTitle) {
        return res.status(400).json({ error: 'clubName e anthemTitle são obrigatórios.' });
      }
      const mode: 'narracao' | 'rap' = body.mode === 'rap' ? 'rap' : 'narracao';
      const lyrics = Array.isArray(body.lyrics)
        ? body.lyrics.map((l: unknown) => String(l)).filter(Boolean)
        : [];
      const result = await generateAnthemNarrationOrRap({
        clubName: String(body.clubName),
        anthemTitle: String(body.anthemTitle),
        lyrics,
        mode,
      });
      return res.json(result);
    } catch (err: unknown) {
      const e = err as { statusCode?: number; status?: number; message?: string };
      const status = e.statusCode ?? e.status ?? 502;
      return res.status(status).json({
        error: e.message || 'Falha ao gerar versão em narração/rap com IA.',
      });
    }
  });

  // Gemini AI Open World NPC Interaction
  app.post('/api/openworld/npc-chat', async (req, res) => {
    try {
      const body = req.body ?? {};
      if (!body.npcName || !body.question) {
        return res.status(400).json({ error: 'npcName e question são obrigatórios.' });
      }
      const result = await generateOpenWorldNpcReply({
        npcName: String(body.npcName),
        npcRole: String(body.npcRole || 'Integrante do clube'),
        clubName: String(body.clubName || 'Brasil FC'),
        playerName: String(body.playerName || 'Atleta'),
        question: String(body.question).slice(0, 260),
        trainingGoals: Number(body.trainingGoals) || 0,
      });
      return res.json(result);
    } catch (err: unknown) {
      const e = err as { statusCode?: number; status?: number; message?: string };
      const status = e.statusCode ?? e.status ?? 502;
      return res.status(status).json({
        error: e.message || 'Falha ao conversar com personagem.',
      });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const session: ClientSession = {
      ws,
      playerId: null,
      nickname: 'Técnico BR',
      clubId: 'flamengo',
      roomId: null,
    };
    sessions.add(session);

    ws.on('message', (raw) => {
      let msg: WsClientMessage;
      try {
        msg = JSON.parse(String(raw)) as WsClientMessage;
      } catch {
        return;
      }

      if (msg.type === 'auth:identify') {
        const pid = msg.playerId.trim().slice(0, 48) || `p-${Date.now()}`;
        const nick = msg.nickname.trim().slice(0, 22) || 'Técnico BR';
        const cid = CLUBS_BY_ID[msg.clubId] ? msg.clubId : 'flamengo';
        session.playerId = pid;
        session.nickname = nick;
        session.clubId = cid;

        if (!db.profiles[pid]) {
          db.profiles[pid] = {
            playerId: pid,
            nickname: nick,
            clubId: cid,
            elo: 1000,
            wins: 0,
            draws: 0,
            losses: 0,
            goalsFor: 0,
            goalsAgainst: 0,
            matchesPlayed: 0,
          };
        } else {
          db.profiles[pid].nickname = nick;
          db.profiles[pid].clubId = cid;
        }
        scheduleSave();
        broadcastLobbyState();
        return;
      }

      if (!session.playerId) {
        sendWs(ws, { type: 'error', message: 'Identifique seu perfil antes de continuar.' });
        return;
      }

      if (msg.type === 'lobby:sync') {
        sendWs(ws, buildLobbyStateFor(session.playerId));
        return;
      }

      if (msg.type === 'queue:join') {
        const existingIdx = queue.findIndex((q) => q.playerId === session.playerId);
        if (existingIdx !== -1) queue.splice(existingIdx, 1);

        session.clubId = CLUBS_BY_ID[msg.clubId] ? msg.clubId : session.clubId;
        const leagueId = msg.leagueId ?? null;
        const mode: OnlineMatchMode = msg.mode ?? 'ranked';

        const opponentIdx = queue.findIndex(
          (q) =>
            q.playerId !== session.playerId &&
            q.mode === mode &&
            (!leagueId || !q.leagueId || q.leagueId === leagueId)
        );

        if (opponentIdx !== -1) {
          const opp = queue.splice(opponentIdx, 1)[0];
          const oppSession = getSessionByPlayerId(opp.playerId);
          if (oppSession) {
            const effectiveLeagueId = leagueId ?? opp.leagueId;
            const room = createRoomObject(
              oppSession,
              opp.clubId,
              effectiveLeagueId,
              {
                playerId: session.playerId,
                nickname: session.nickname,
                clubId: session.clubId,
              },
              opp.customStadium ?? msg.customStadium ?? null,
              mode
            );
            oppSession.roomId = room.summary.roomId;
            session.roomId = room.summary.roomId;
            startAuthoritativeMatch(room);
            return;
          }
        }

        queue.push({ playerId: session.playerId, clubId: session.clubId, mode, leagueId, customStadium: msg.customStadium ?? null });
        sendWs(ws, { type: 'queue:status', inQueue: true, queueCount: queue.length });
        broadcastLobbyState();
        return;
      }

      if (msg.type === 'queue:leave') {
        const idx = queue.findIndex((q) => q.playerId === session.playerId);
        if (idx !== -1) queue.splice(idx, 1);
        sendWs(ws, { type: 'queue:status', inQueue: false, queueCount: queue.length });
        broadcastLobbyState();
        return;
      }

      if (msg.type === 'room:create') {
        if (session.roomId) {
          sendWs(ws, { type: 'error', message: 'Você já está em uma sala ativa.' });
          return;
        }
        const room = createRoomObject(
          session,
          msg.clubId,
          msg.leagueId ?? null,
          undefined,
          msg.customStadium ?? null,
          msg.mode ?? 'friendly'
        );
        session.roomId = room.summary.roomId;
        sendWs(ws, { type: 'room:joined', room: room.summary, side: 'home' });
        broadcastLobbyState();
        return;
      }

      if (msg.type === 'room:join') {
        const code = msg.code.trim().toUpperCase();
        const target = Array.from(rooms.values()).find(
          (r) => r.summary.code === code && r.summary.status === 'waiting'
        );
        if (!target) {
          sendWs(ws, { type: 'error', message: `Sala "${code}" não encontrada ou já iniciada.` });
          return;
        }
        if (target.summary.hostPlayerId === session.playerId) {
          sendWs(ws, { type: 'error', message: 'Você já é o anfitrião desta sala.' });
          return;
        }

        target.summary.awayPlayerId = session.playerId;
        target.summary.awayNickname = session.nickname;
        target.summary.awayClubId = CLUBS_BY_ID[msg.clubId] ? msg.clubId : session.clubId;
        session.roomId = target.summary.roomId;

        sendWs(ws, { type: 'room:joined', room: target.summary, side: 'away' });
        startAuthoritativeMatch(target);
        return;
      }

      if (msg.type === 'room:leave') {
        const room = rooms.get(msg.roomId);
        if (!room) return;
        if (room.interval) clearInterval(room.interval);
        const hs = getSessionByPlayerId(room.summary.hostPlayerId);
        const as = room.summary.awayPlayerId ? getSessionByPlayerId(room.summary.awayPlayerId) : undefined;
        if (hs) {
          hs.roomId = null;
          sendWs(hs.ws, { type: 'room:closed', roomId: room.summary.roomId, reason: 'Sala encerrada pelo jogador.' });
        }
        if (as) {
          as.roomId = null;
          sendWs(as.ws, { type: 'room:closed', roomId: room.summary.roomId, reason: 'O adversário saiu da sala.' });
        }
        rooms.delete(msg.roomId);
        broadcastLobbyState();
        return;
      }

      if (msg.type === 'match:input') {
        const room = rooms.get(msg.roomId);
        if (!room || room.summary.status !== 'playing') return;
        const isHome = room.summary.hostPlayerId === session.playerId;
        const isAway = room.summary.awayPlayerId === session.playerId;
        if (isHome) {
          room.homeInput.moveX = msg.input.moveX;
          room.homeInput.moveZ = msg.input.moveZ;
          room.homeInput.sprint = msg.input.sprint;
          if (msg.input.passPressed) room.homeInput.passPressed = true;
          if (msg.input.throughPressed) room.homeInput.throughPressed = true;
          if (msg.input.tacklePressed) room.homeInput.tacklePressed = true;
          if (msg.input.shootPower && msg.input.shootPower > 0) room.homeInput.shootPower = msg.input.shootPower;
        } else if (isAway) {
          room.awayInput.moveX = msg.input.moveX;
          room.awayInput.moveZ = msg.input.moveZ;
          room.awayInput.sprint = msg.input.sprint;
          if (msg.input.passPressed) room.awayInput.passPressed = true;
          if (msg.input.throughPressed) room.awayInput.throughPressed = true;
          if (msg.input.tacklePressed) room.awayInput.tacklePressed = true;
          if (msg.input.shootPower && msg.input.shootPower > 0) room.awayInput.shootPower = msg.input.shootPower;
        }
        return;
      }

      if (msg.type === 'match:resume_half') {
        const room = rooms.get(msg.roomId);
        if (!room || room.phase !== 'halftime') return;
        room.half = 2;
        room.elapsedHalfSeconds = 0;
        room.phase = 'kickoff';
        room.phaseTimer = 1.0;
        resetServerKickoff(room, 'away');
        return;
      }

      if (msg.type === 'league:create') {
        const name = msg.name.trim().slice(0, 38);
        if (!name) return;
        const newLeague: OnlineLeague = {
          id: `lg-${Date.now()}`,
          name,
          description: msg.description.trim().slice(0, 90) || 'Liga personalizada criada pela comunidade FSM br.',
          competitionBadge: msg.competitionBadge.trim().slice(0, 18).toUpperCase() || 'LIGA ONLINE',
          maxPlayers: 16,
          createdBy: session.nickname,
          members: [
            {
              playerId: session.playerId,
              nickname: session.nickname,
              clubId: CLUBS_BY_ID[msg.clubId] ? msg.clubId : session.clubId,
              played: 0,
              won: 0,
              drawn: 0,
              lost: 0,
              gf: 0,
              ga: 0,
              gd: 0,
              points: 0,
            },
          ],
          recentMatches: [],
        };
        db.leagues.unshift(newLeague);
        scheduleSave();
        broadcastLobbyState();
        return;
      }

      if (msg.type === 'league:join') {
        const league = db.leagues.find((l) => l.id === msg.leagueId);
        if (!league) return;
        const already = league.members.find((m) => m.playerId === session.playerId);
        if (!already && league.members.length < league.maxPlayers) {
          league.members.push({
            playerId: session.playerId,
            nickname: session.nickname,
            clubId: CLUBS_BY_ID[msg.clubId] ? msg.clubId : session.clubId,
            played: 0,
            won: 0,
            drawn: 0,
            lost: 0,
            gf: 0,
            ga: 0,
            gd: 0,
            points: 0,
          });
          scheduleSave();
          broadcastLobbyState();
        }
        return;
      }

      if (msg.type === 'tournament:create') {
        const name = msg.name.trim().slice(0, 42) || 'Torneio FSM br';
        const cid = CLUBS_BY_ID[msg.clubId] ? msg.clubId : session.clubId;
        const elo = db.profiles[session.playerId]?.elo ?? 1000;
        const tour: OnlineTournament = {
          id: `tour-${Date.now()}`,
          name,
          trophyName: `Troféu ${name}`,
          maxPlayers: 4,
          status: 'open',
          participants: [{ playerId: session.playerId, nickname: session.nickname, clubId: cid, elo }],
          matches: [],
          championPlayerId: null,
          championNickname: null,
        };
        if (!db.tournaments) db.tournaments = [];
        db.tournaments.unshift(tour);
        scheduleSave();
        broadcastLobbyState();
        return;
      }

      if (msg.type === 'tournament:join') {
        if (!db.tournaments) return;
        const tour = db.tournaments.find((t) => t.id === msg.tournamentId);
        if (!tour || tour.status !== 'open') return;
        if (tour.participants.some((p) => p.playerId === session.playerId)) return;
        if (tour.participants.length >= 4) return;

        const cid = CLUBS_BY_ID[msg.clubId] ? msg.clubId : session.clubId;
        const elo = db.profiles[session.playerId]?.elo ?? 1000;
        tour.participants.push({ playerId: session.playerId, nickname: session.nickname, clubId: cid, elo });

        if (tour.participants.length === 4) {
          tour.status = 'semifinals';
          const [p1, p2, p3, p4] = tour.participants;
          tour.matches = [
            {
              id: `${tour.id}-sf1`,
              round: 'semifinal',
              homePlayerId: p1.playerId,
              homeNickname: p1.nickname,
              homeClubId: p1.clubId,
              awayPlayerId: p2.playerId,
              awayNickname: p2.nickname,
              awayClubId: p2.clubId,
              homeGoals: null,
              awayGoals: null,
              winnerPlayerId: null,
              roomId: null,
            },
            {
              id: `${tour.id}-sf2`,
              round: 'semifinal',
              homePlayerId: p3.playerId,
              homeNickname: p3.nickname,
              homeClubId: p3.clubId,
              awayPlayerId: p4.playerId,
              awayNickname: p4.nickname,
              awayClubId: p4.clubId,
              homeGoals: null,
              awayGoals: null,
              winnerPlayerId: null,
              roomId: null,
            },
            {
              id: `${tour.id}-fin`,
              round: 'final',
              homePlayerId: null,
              homeNickname: 'Vencedor SF1',
              homeClubId: p1.clubId,
              awayPlayerId: null,
              awayNickname: 'Vencedor SF2',
              awayClubId: p3.clubId,
              homeGoals: null,
              awayGoals: null,
              winnerPlayerId: null,
              roomId: null,
            },
          ];

          // Launch Semifinal 1 & Semifinal 2 immediately for connected players
          [tour.matches[0], tour.matches[1]].forEach((m) => {
            const s1 = m.homePlayerId ? getSessionByPlayerId(m.homePlayerId) : undefined;
            const s2 = m.awayPlayerId ? getSessionByPlayerId(m.awayPlayerId) : undefined;
            if (s1 && s2) {
              const r = createRoomObject(
                s1,
                m.homeClubId,
                null,
                { playerId: m.awayPlayerId!, nickname: m.awayNickname, clubId: m.awayClubId },
                null,
                'tournament',
                tour.id,
                m.id
              );
              m.roomId = r.summary.roomId;
              s1.roomId = r.summary.roomId;
              s2.roomId = r.summary.roomId;
              startAuthoritativeMatch(r);
            }
          });
        }
        scheduleSave();
        broadcastLobbyState();
        return;
      }

      if (msg.type === 'chat:send') {
        const clean = msg.text.trim().slice(0, 140);
        if (!clean) return;
        const chatMsg: LobbyChatMessage = {
          id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          playerId: session.playerId,
          nickname: session.nickname,
          clubId: session.clubId,
          text: clean,
          timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        };
        chatHistory.push(chatMsg);
        if (chatHistory.length > 50) chatHistory.shift();
        for (const s of sessions) {
          sendWs(s.ws, { type: 'chat:message', message: chatMsg });
        }
      }
    });

    ws.on('close', () => {
      sessions.delete(session);
      if (session.playerId) {
        const qIdx = queue.findIndex((q) => q.playerId === session.playerId);
        if (qIdx !== -1) queue.splice(qIdx, 1);

        if (session.roomId) {
          const room = rooms.get(session.roomId);
          if (room) {
            if (room.interval) clearInterval(room.interval);
            const otherId =
              room.summary.hostPlayerId === session.playerId
                ? room.summary.awayPlayerId
                : room.summary.hostPlayerId;
            if (otherId) {
              const os = getSessionByPlayerId(otherId);
              if (os) {
                os.roomId = null;
                sendWs(os.ws, {
                  type: 'room:closed',
                  roomId: room.summary.roomId,
                  reason: 'Conexão com o adversário perdida.',
                });
              }
            }
            rooms.delete(session.roomId);
          }
        }
      }
      broadcastLobbyState();
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`FSM br server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
