import type { CustomStadiumConfig, KitChoice, MatchStats } from './football.ts';

export type OnlineMatchMode = 'friendly' | 'ranked' | 'tournament';

export interface OnlinePlayerProfile {
  playerId: string;
  nickname: string;
  clubId: string;
  elo: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  matchesPlayed: number;
  tournamentsWon?: number;
  online?: boolean;
}

export interface OnlineLeagueMember {
  playerId: string;
  nickname: string;
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
}

export interface OnlineMatchRecord {
  id: string;
  leagueId: string | null;
  leagueName: string;
  mode?: OnlineMatchMode;
  homePlayerId: string;
  homeNickname: string;
  homeClubId: string;
  awayPlayerId: string;
  awayNickname: string;
  awayClubId: string;
  homeGoals: number;
  awayGoals: number;
  playedAt: string;
}

export interface OnlineLeague {
  id: string;
  name: string;
  description: string;
  competitionBadge: string;
  maxPlayers: number;
  createdBy: string;
  members: OnlineLeagueMember[];
  recentMatches: OnlineMatchRecord[];
}

export interface OnlineTournamentParticipant {
  playerId: string;
  nickname: string;
  clubId: string;
  elo: number;
}

export interface OnlineTournamentMatch {
  id: string;
  round: 'semifinal' | 'final';
  homePlayerId: string | null;
  homeNickname: string;
  homeClubId: string;
  awayPlayerId: string | null;
  awayNickname: string;
  awayClubId: string;
  homeGoals: number | null;
  awayGoals: number | null;
  winnerPlayerId: string | null;
  roomId: string | null;
}

export interface OnlineTournament {
  id: string;
  name: string;
  trophyName: string;
  maxPlayers: 4;
  status: 'open' | 'semifinals' | 'final' | 'finished';
  participants: OnlineTournamentParticipant[];
  matches: OnlineTournamentMatch[];
  championPlayerId: string | null;
  championNickname: string | null;
}

export interface OnlineRoomSummary {
  roomId: string;
  code: string;
  mode?: OnlineMatchMode;
  hostPlayerId: string;
  hostNickname: string;
  hostClubId: string;
  hostKit?: KitChoice;
  awayPlayerId: string | null;
  awayNickname: string | null;
  awayClubId: string | null;
  awayKit?: KitChoice;
  leagueId: string | null;
  leagueName: string | null;
  tournamentId?: string | null;
  tournamentMatchId?: string | null;
  customStadium?: CustomStadiumConfig | null;
  status: 'waiting' | 'playing' | 'finished';
}

export interface LiveMatchInput {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  passPressed?: boolean;
  throughPressed?: boolean;
  shootPower?: number; // >0 triggers shot
  tacklePressed?: boolean;
}

export interface NetPlayerSnapshot {
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
}

export interface AuthoritativeMatchFrame {
  roomId: string;
  homeGoals: number;
  awayGoals: number;
  clockMinutes: number;
  clockSeconds: number;
  half: 1 | 2;
  phase: 'kickoff' | 'playing' | 'goal' | 'halftime' | 'fulltime';
  lastScorerName: string;
  lastScorerSide: 'home' | 'away' | '';
  homeActiveIdx: number; // 0..10
  awayActiveIdx: number; // 11..21
  ball: { x: number; y: number; z: number; vx: number; vy: number; vz: number };
  players: NetPlayerSnapshot[]; // 22 players: 0..10 home, 11..21 away
  stats: MatchStats;
}

export interface LobbyChatMessage {
  id: string;
  playerId: string;
  nickname: string;
  clubId: string;
  text: string;
  timestamp: string;
}

export type WsClientMessage =
  | { type: 'auth:identify'; playerId: string; nickname: string; clubId: string }
  | { type: 'lobby:sync' }
  | { type: 'queue:join'; clubId: string; mode?: OnlineMatchMode; leagueId?: string | null; customStadium?: CustomStadiumConfig | null }
  | { type: 'queue:leave' }
  | { type: 'room:create'; clubId: string; mode?: OnlineMatchMode; leagueId?: string | null; customStadium?: CustomStadiumConfig | null }
  | { type: 'room:join'; code: string; clubId: string }
  | { type: 'room:leave'; roomId: string }
  | { type: 'match:input'; roomId: string; input: LiveMatchInput }
  | { type: 'match:resume_half'; roomId: string }
  | { type: 'league:create'; name: string; description: string; competitionBadge: string; clubId: string }
  | { type: 'league:join'; leagueId: string; clubId: string }
  | { type: 'tournament:create'; name: string; clubId: string }
  | { type: 'tournament:join'; tournamentId: string; clubId: string }
  | { type: 'chat:send'; text: string };

export type WsServerMessage =
  | {
      type: 'lobby:state';
      onlineCount: number;
      queueCount: number;
      profile: OnlinePlayerProfile;
      rooms: OnlineRoomSummary[];
      leagues: OnlineLeague[];
      tournaments?: OnlineTournament[];
      leaderboard: OnlinePlayerProfile[];
      recentMatches: OnlineMatchRecord[];
      chat: LobbyChatMessage[];
    }
  | { type: 'queue:status'; inQueue: boolean; queueCount: number }
  | { type: 'room:joined'; room: OnlineRoomSummary; side: 'home' | 'away' }
  | { type: 'room:updated'; room: OnlineRoomSummary }
  | { type: 'room:closed'; roomId: string; reason: string }
  | { type: 'match:start'; room: OnlineRoomSummary; side: 'home' | 'away'; frame: AuthoritativeMatchFrame }
  | { type: 'match:frame'; frame: AuthoritativeMatchFrame }
  | { type: 'match:ended'; roomId: string; frame: AuthoritativeMatchFrame; record: OnlineMatchRecord }
  | { type: 'chat:message'; message: LobbyChatMessage }
  | { type: 'error'; message: string };
