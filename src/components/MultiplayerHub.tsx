import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Building2,
  Globe,
  KeyRound,
  MessageSquare,
  Plus,
  Send,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  ALL_COUNTRY_OPTIONS,
  CLUBS,
  CLUBS_BY_ID,
  COMPETITIONS_BY_ID,
  getTeamCountryKey,
  groupTeamsByCountry,
} from '../data/brazilianFootball';
import { BROADCAST_PROFILES } from '../data/clubCulture';
import { BroadcastStyle, CustomStadiumConfig, KitChoice, MatchConfig } from '../types/football';
import {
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
} from '../types/multiplayer';
import { ClubCrest } from './ClubCrest';
import { KitPreviewSvg } from './KitPreviewSvg';
import { MatchViewport } from './MatchViewport';

interface MultiplayerHubProps {
  customStadiums: CustomStadiumConfig[];
  selectedStadiumId: string | null;
  onBack: () => void;
}

type MpTab = 'play' | 'leagues' | 'tournaments' | 'ranking';

function getOrCreatePlayerId(): string {
  const existing = localStorage.getItem('fsm_br_mp_player_id');
  if (existing) return existing;
  const created = `br-${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem('fsm_br_mp_player_id', created);
  return created;
}

export const MultiplayerHub: React.FC<MultiplayerHubProps> = ({
  customStadiums,
  selectedStadiumId,
  onBack,
}) => {
  const [playerId] = useState(getOrCreatePlayerId);
  const [nickname, setNickname] = useState(() => localStorage.getItem('fsm_br_mp_nick') || 'Craque BR');
  const [clubCountryFilter, setClubCountryFilter] = useState<string>('Todos');
  const [clubId, setClubId] = useState(() => localStorage.getItem('fsm_br_mp_club') || 'flamengo');
  const [stadiumId, setStadiumId] = useState<string>(selectedStadiumId || '');
  const [matchMode, setMatchMode] = useState<OnlineMatchMode>('ranked');
  const [homeKit, setHomeKit] = useState<KitChoice>('home');
  const [broadcastStyle, setBroadcastStyle] = useState<BroadcastStyle>('premiere');

  const [tab, setTab] = useState<MpTab>('play');
  const [connected, setConnected] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Server lobby state
  const [onlineCount, setOnlineCount] = useState(0);
  const [queueCount, setQueueCount] = useState(0);
  const [inQueue, setInQueue] = useState(false);
  const [profile, setProfile] = useState<OnlinePlayerProfile | null>(null);
  const [rooms, setRooms] = useState<OnlineRoomSummary[]>([]);
  const [leagues, setLeagues] = useState<OnlineLeague[]>([]);
  const [tournaments, setTournaments] = useState<OnlineTournament[]>([]);
  const [leaderboard, setLeaderboard] = useState<OnlinePlayerProfile[]>([]);
  const [recentMatches, setRecentMatches] = useState<OnlineMatchRecord[]>([]);
  const [chatMessages, setChatMessages] = useState<LobbyChatMessage[]>([]);

  // Forms
  const [joinCode, setJoinCode] = useState('');
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>('');
  const [waitingRoom, setWaitingRoom] = useState<OnlineRoomSummary | null>(null);
  const [inspectLeagueId, setInspectLeagueId] = useState<string>('online_brasileirao');
  const [newLeagueName, setNewLeagueName] = useState('');
  const [newLeagueDesc, setNewLeagueDesc] = useState('');
  const [newTournamentName, setNewTournamentName] = useState('');
  const [chatDraft, setChatDraft] = useState('');

  // Active authoritative online match
  const [activeMatch, setActiveMatch] = useState<{
    room: OnlineRoomSummary;
    side: 'home' | 'away';
    frame: AuthoritativeMatchFrame;
  } | null>(null);
  const [endedSummary, setEndedSummary] = useState<{
    record: OnlineMatchRecord;
    frame: AuthoritativeMatchFrame;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

  const sendWs = useCallback((msg: WsClientMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  useEffect(() => {
    let closedByUser = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        setErrorMsg(null);
        ws.send(
          JSON.stringify({
            type: 'auth:identify',
            playerId,
            nickname: nickname.trim() || 'Craque BR',
            clubId,
          } satisfies WsClientMessage)
        );
      };

      ws.onmessage = (event) => {
        let msg: WsServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as WsServerMessage;
        } catch {
          return;
        }

        if (msg.type === 'lobby:state') {
          setOnlineCount(msg.onlineCount);
          setQueueCount(msg.queueCount);
          setProfile(msg.profile);
          setRooms(msg.rooms);
          setLeagues(msg.leagues);
          setTournaments(msg.tournaments ?? []);
          setLeaderboard(msg.leaderboard);
          setRecentMatches(msg.recentMatches);
          setChatMessages(msg.chat);
        } else if (msg.type === 'queue:status') {
          setInQueue(msg.inQueue);
          setQueueCount(msg.queueCount);
        } else if (msg.type === 'room:joined') {
          if (msg.room.status === 'waiting') {
            setWaitingRoom(msg.room);
          }
        } else if (msg.type === 'room:closed') {
          setWaitingRoom(null);
          setActiveMatch(null);
          setErrorMsg(msg.reason);
        } else if (msg.type === 'match:start') {
          setWaitingRoom(null);
          setInQueue(false);
          setEndedSummary(null);
          setActiveMatch({ room: msg.room, side: msg.side, frame: msg.frame });
        } else if (msg.type === 'match:frame') {
          setActiveMatch((prev) => (prev ? { ...prev, frame: msg.frame } : prev));
        } else if (msg.type === 'match:ended') {
          setActiveMatch(null);
          setEndedSummary({ record: msg.record, frame: msg.frame });
        } else if (msg.type === 'chat:message') {
          setChatMessages((prev) => [...prev.slice(-40), msg.message]);
        } else if (msg.type === 'error') {
          setErrorMsg(msg.message);
        }
      };

      ws.onclose = () => {
        setConnected(false);
        wsRef.current = null;
        if (!closedByUser) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      closedByUser = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerId]);

  const activeStadiumObj = useMemo(
    () => customStadiums.find((s) => s.id === stadiumId) ?? null,
    [customStadiums, stadiumId]
  );

  const handleSaveProfile = () => {
    const cleanNick = nickname.trim() || 'Craque BR';
    setNickname(cleanNick);
    localStorage.setItem('fsm_br_mp_nick', cleanNick);
    localStorage.setItem('fsm_br_mp_club', clubId);
    sendWs({ type: 'auth:identify', playerId, nickname: cleanNick, clubId });
  };

  const handleToggleQueue = () => {
    if (inQueue) {
      sendWs({ type: 'queue:leave' });
    } else {
      handleSaveProfile();
      sendWs({
        type: 'queue:join',
        clubId,
        mode: matchMode,
        leagueId: matchMode === 'ranked' ? selectedLeagueId || null : null,
        customStadium: activeStadiumObj,
      });
    }
  };

  const handleCreateRoom = () => {
    handleSaveProfile();
    sendWs({
      type: 'room:create',
      clubId,
      mode: matchMode,
      leagueId: matchMode === 'ranked' ? selectedLeagueId || null : null,
      customStadium: activeStadiumObj,
    });
  };

  const handleJoinRoom = (code: string) => {
    if (!code.trim()) return;
    handleSaveProfile();
    sendWs({ type: 'room:join', code: code.trim().toUpperCase(), clubId });
  };

  const handleCreateLeague = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeagueName.trim()) return;
    handleSaveProfile();
    sendWs({
      type: 'league:create',
      name: newLeagueName.trim(),
      description: newLeagueDesc.trim() || 'Liga comunitária oficial do Mundial 26.',
      competitionBadge: 'LIGA ONLINE',
      clubId,
    });
    setNewLeagueName('');
    setNewLeagueDesc('');
  };

  const handleCreateTournament = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTournamentName.trim()) return;
    handleSaveProfile();
    sendWs({
      type: 'tournament:create',
      name: newTournamentName.trim(),
      clubId,
    });
    setNewTournamentName('');
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatDraft.trim()) return;
    sendWs({ type: 'chat:send', text: chatDraft });
    setChatDraft('');
  };

  // Render Live Authoritative Online 3D Match
  if (activeMatch) {
    const homeClub = CLUBS_BY_ID[activeMatch.room.hostClubId] ?? CLUBS[0];
    const awayClub = CLUBS_BY_ID[activeMatch.room.awayClubId ?? 'palmeiras'] ?? CLUBS[1];
    const onlineComp = {
      ...COMPETITIONS_BY_ID['brasileirao_a'],
      name:
        activeMatch.room.leagueName ||
        (activeMatch.room.mode === 'friendly'
          ? 'Amistoso Online · Mundial 26'
          : 'Partida Online Ranqueada · Mundial 26'),
      shortName: activeMatch.room.mode === 'friendly' ? 'AMISTOSO' : 'ONLINE',
    };

    const matchConfig: MatchConfig = {
      homeClub,
      awayClub,
      competition: onlineComp,
      lighting: 'night',
      halfDurationSeconds: 75,
      homeKit: activeMatch.side === 'home' ? homeKit : 'home',
      awayKit: activeMatch.side === 'away' ? homeKit : 'away',
      broadcastStyle,
      enableCeremony: false,
      customStadium: activeMatch.room.customStadium ?? null,
    };

    return (
      <MatchViewport
        config={matchConfig}
        remoteContext={{
          side: activeMatch.side,
          latestFrame: activeMatch.frame,
          sendInput: (inp: LiveMatchInput) =>
            sendWs({ type: 'match:input', roomId: activeMatch.room.roomId, input: inp }),
          resumeSecondHalf: () =>
            sendWs({ type: 'match:resume_half', roomId: activeMatch.room.roomId }),
        }}
        onExit={() => {
          sendWs({ type: 'room:leave', roomId: activeMatch.room.roomId });
          setActiveMatch(null);
        }}
      />
    );
  }

  const inspectedLeague = leagues.find((l) => l.id === inspectLeagueId) ?? leagues[0] ?? null;
  const userClub = CLUBS_BY_ID[clubId] ?? CLUBS[0];

  return (
    <div className="min-h-screen bg-[#070b0e] text-slate-100">
      <header className="border-b border-white/10 bg-[#0b1216] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Início
            </button>
            <div>
              <h1 className="font-display font-extrabold text-3xl text-white flex items-center gap-2">
                <Globe className="w-6 h-6 text-sky-400" />
                Multiplayer Online, Ligas &amp; Torneios · Mundial 26
              </h1>
              <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                <span className={connected ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                  {connected ? 'Servidor Conectado' : 'Reconectando ao servidor...'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{onlineCount} jogadores online</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{queueCount} na fila</span>
              </div>
            </div>
          </div>

          {profile && (
            <div className="flex items-center gap-5 bg-[#080e11] border border-white/10 rounded-lg px-4 py-2 text-xs">
              <div>
                <div className="text-slate-400">ELO</div>
                <div className="font-mono-tabular font-extrabold text-base text-amber-400">{profile.elo}</div>
              </div>
              <div>
                <div className="text-slate-400">Retrospecto</div>
                <div className="font-mono-tabular font-bold text-white">
                  {profile.wins}V · {profile.draws}E · {profile.losses}D
                </div>
              </div>
              <div>
                <div className="text-slate-400">Títulos</div>
                <div className="font-mono-tabular font-bold text-emerald-400">
                  {profile.tournamentsWon ?? 0} 🏆
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Profile & Custom Stadium Bar */}
        <div className="max-w-7xl mx-auto mt-4 pt-4 border-t border-white/8 flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Seu Apelido</label>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={20}
              className="px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white w-40"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">País / Seleção</label>
            <select
              aria-label="Filtrar clubes por país no multiplayer"
              value={clubCountryFilter}
              onChange={(e) => {
                const next = e.target.value;
                setClubCountryFilter(next);
                if (next !== 'Todos') {
                  const first = CLUBS.find((c) => getTeamCountryKey(c) === next);
                  if (first) setClubId(first.id);
                }
              }}
              className="px-3 py-2 rounded-lg bg-[#070b0e] border border-emerald-500/30 text-xs text-emerald-300 w-44"
            >
              <option value="Todos">Todos os Países</option>
              {ALL_COUNTRY_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label} ({opt.count})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Clube / Seleção</label>
            <select
              value={clubId}
              onChange={(e) => setClubId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white w-52"
            >
              {groupTeamsByCountry(
                clubCountryFilter === 'Todos'
                  ? CLUBS
                  : CLUBS.filter((c) => getTeamCountryKey(c) === clubCountryFilter)
              ).map((grp) => (
                <optgroup key={grp.key} label={grp.label}>
                  {grp.teams.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.isNationalTeam ? 'Seleção' : (c.countryName ?? c.state)}) · {c.rating.ovr}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <KitPreviewSvg club={userClub} kitChoice={homeKit} size="sm" />
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Uniforme</label>
              <select
                value={homeKit}
                onChange={(e) => setHomeKit(e.target.value as KitChoice)}
                className="px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white"
              >
                <option value="home">1º Titular</option>
                <option value="away">2º Reserva</option>
                <option value="third">3º Alt</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Transmissão</label>
            <select
              value={broadcastStyle}
              onChange={(e) => setBroadcastStyle(e.target.value as BroadcastStyle)}
              className="px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white"
            >
              {Object.values(BROADCAST_PROFILES).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.badgeText}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
              <Building2 className="w-3 h-3 text-rose-400" />
              Estádio
            </label>
            <select
              value={stadiumId}
              onChange={(e) => setStadiumId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#070b0e] border border-white/15 text-xs text-white w-44"
            >
              <option value="">Padrão ({userClub.stadium})</option>
              {customStadiums.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.capacity.toLocaleString('pt-BR')})
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={handleSaveProfile}
            className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
          >
            Salvar
          </button>

          <div className="ml-auto flex flex-wrap gap-1.5">
            {(
              [
                ['play', Swords, 'Partidas'],
                ['leagues', Trophy, 'Ligas Online'],
                ['tournaments', Award, 'Torneios'],
                ['ranking', Users, 'Ranking & Chat'],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  tab === id
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 space-y-5">
        {errorMsg && (
          <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {endedSummary && (
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 rounded-xl bg-emerald-500/15 border border-emerald-400/40">
            <div>
              <div className="text-xs font-bold text-emerald-300 uppercase">
                Partida Online Finalizada · {endedSummary.record.leagueName}
              </div>
              <div className="font-display font-extrabold text-2xl text-white mt-0.5">
                {endedSummary.record.homeNickname} {endedSummary.record.homeGoals} -{' '}
                {endedSummary.record.awayGoals} {endedSummary.record.awayNickname}
              </div>
            </div>
            <button
              onClick={() => setEndedSummary(null)}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
            >
              Fechar Resumo
            </button>
          </div>
        )}

        {waitingRoom && (
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 rounded-xl bg-sky-500/15 border border-sky-400/40">
            <div>
              <div className="text-xs font-bold text-sky-300 uppercase">Sala Aberta Aguardando Adversário</div>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-sm text-slate-200">Compartilhe o código da sala:</span>
                <span className="font-mono-tabular font-extrabold text-2xl tracking-widest text-amber-400 bg-black/40 px-3 py-1 rounded">
                  {waitingRoom.code}
                </span>
              </div>
            </div>
            <button
              onClick={() => {
                sendWs({ type: 'room:leave', roomId: waitingRoom.roomId });
                setWaitingRoom(null);
              }}
              className="px-4 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-xs font-bold cursor-pointer"
            >
              Cancelar Sala
            </button>
          </div>
        )}

        {tab === 'play' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                <ClubCrest club={userClub} size={44} />
                <div>
                  <h2 className="font-display font-bold text-2xl text-white">Matchmaking Global</h2>
                  <p className="text-xs text-slate-400">
                    Escolha entre Amistoso Online ou Liga Ranqueada com ELO.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setMatchMode('ranked')}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                    matchMode === 'ranked'
                      ? 'bg-emerald-500/15 border-emerald-400 text-white'
                      : 'bg-[#080e11] border-white/10 text-slate-300'
                  }`}
                >
                  Liga Ranqueada (ELO)
                </button>
                <button
                  onClick={() => setMatchMode('friendly')}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                    matchMode === 'friendly'
                      ? 'bg-sky-500/15 border-sky-400 text-white'
                      : 'bg-[#080e11] border-white/10 text-slate-300'
                  }`}
                >
                  Amistoso Online
                </button>
              </div>

              {matchMode === 'ranked' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Vincular Partida a uma Liga Online (opcional)
                  </label>
                  <select
                    value={selectedLeagueId}
                    onChange={(e) => setSelectedLeagueId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                  >
                    <option value="">Partida Ranqueada Geral (ELO Global)</option>
                    {leagues.map((lg) => (
                      <option key={lg.id} value={lg.id}>
                        {lg.name} ({lg.members.length}/{lg.maxPlayers} técnicos)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                disabled={!connected}
                onClick={handleToggleQueue}
                className={`w-full py-3.5 rounded-lg font-extrabold text-sm transition-colors cursor-pointer disabled:opacity-40 ${
                  inQueue
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                {inQueue
                  ? `Procurando Adversário... (${queueCount} na fila) · Cancelar`
                  : matchMode === 'friendly'
                  ? 'Buscar Amistoso Online'
                  : 'Encontrar Partida Ranqueada'}
              </button>

              <div className="pt-4 border-t border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Salas Privadas / Desafio Direto
                </h3>
                <div className="flex gap-2">
                  <button
                    disabled={!connected || Boolean(waitingRoom)}
                    onClick={handleCreateRoom}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Criar Sala
                  </button>
                  <div className="flex flex-1 gap-1.5">
                    <input
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="CÓDIGO"
                      maxLength={6}
                      className="w-full px-3 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs font-mono-tabular uppercase text-white"
                    />
                    <button
                      disabled={!connected || !joinCode.trim()}
                      onClick={() => handleJoinRoom(joinCode)}
                      className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold cursor-pointer"
                    >
                      Entrar
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display font-bold text-2xl text-white">Salas Abertas &amp; Ao Vivo</h2>
                <span className="font-mono-tabular text-xs text-slate-400">{rooms.length} salas ativas</span>
              </div>

              {rooms.length === 0 ? (
                <div className="p-8 rounded-lg bg-[#080e11] border border-white/8 text-center text-xs text-slate-400">
                  Nenhuma sala aguardando no momento. Crie uma sala ou entre na fila de matchmaking ao lado!
                </div>
              ) : (
                <div className="space-y-2.5">
                  {rooms.map((r) => {
                    const hostClub = CLUBS_BY_ID[r.hostClubId] ?? CLUBS[0];
                    return (
                      <div
                        key={r.roomId}
                        className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-[#080e11] border border-white/10"
                      >
                        <div className="flex items-center gap-3">
                          <ClubCrest club={hostClub} size={36} />
                          <div>
                            <div className="text-sm font-bold text-white">
                              {r.hostNickname}{' '}
                              <span className="text-slate-400 font-normal">({hostClub.shortName})</span>
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Código <strong className="text-amber-400 font-mono-tabular">{r.code}</strong> ·{' '}
                              {r.mode === 'friendly'
                                ? 'Amistoso'
                                : r.leagueName || 'Ranqueada ELO'}
                              {r.customStadium ? ` · Estádio: ${r.customStadium.name}` : ''}
                            </div>
                          </div>
                        </div>

                        {r.status === 'waiting' && r.hostPlayerId !== playerId ? (
                          <button
                            onClick={() => handleJoinRoom(r.code)}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Aceitar Desafio
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-sky-400">
                            {r.status === 'playing' ? 'Em Campo' : 'Sua Sala'}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'leagues' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3">
                <h2 className="font-display font-bold text-2xl text-white">Ligas Online Disponíveis</h2>
                <div className="space-y-2.5">
                  {leagues.map((lg) => {
                    const selected = inspectedLeague?.id === lg.id;
                    const isMember = lg.members.some((m) => m.playerId === playerId);
                    return (
                      <div
                        key={lg.id}
                        onClick={() => setInspectLeagueId(lg.id)}
                        className={`p-3.5 rounded-lg border cursor-pointer transition-colors ${
                          selected
                            ? 'bg-sky-500/15 border-sky-400'
                            : 'bg-[#080e11] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold tracking-wider text-amber-400 uppercase">
                            {lg.competitionBadge}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-slate-400">
                            {lg.members.length}/{lg.maxPlayers} técnicos
                          </span>
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5">{lg.name}</div>
                        <p className="text-xs text-slate-400 mt-0.5">{lg.description}</p>
                        <div className="mt-2.5 flex items-center gap-2">
                          {!isMember ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSaveProfile();
                                sendWs({ type: 'league:join', leagueId: lg.id, clubId });
                              }}
                              className="px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                            >
                              Inscrever-se
                            </button>
                          ) : (
                            <span className="text-[11px] font-bold text-emerald-400">Inscrito</span>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLeagueId(lg.id);
                              setMatchMode('ranked');
                              setTab('play');
                            }}
                            className="px-3 py-1 rounded bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-[11px] cursor-pointer"
                          >
                            Jogar na Liga
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <form
                onSubmit={handleCreateLeague}
                className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3"
              >
                <h3 className="font-display font-bold text-xl text-white">Criar Nova Liga Online</h3>
                <input
                  value={newLeagueName}
                  onChange={(e) => setNewLeagueName(e.target.value)}
                  placeholder="Nome da liga (ex: Copa Sudeste Online)"
                  maxLength={38}
                  className="w-full px-3 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                />
                <input
                  value={newLeagueDesc}
                  onChange={(e) => setNewLeagueDesc(e.target.value)}
                  placeholder="Descrição breve..."
                  maxLength={90}
                  className="w-full px-3 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Fundar Liga Online
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              {inspectedLeague ? (
                <>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="text-xs font-bold text-amber-400 uppercase">
                        {inspectedLeague.competitionBadge}
                      </div>
                      <h2 className="font-display font-extrabold text-2xl text-white">
                        {inspectedLeague.name}
                      </h2>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedLeagueId(inspectedLeague.id);
                        setMatchMode('ranked');
                        setTab('play');
                      }}
                      className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      Buscar Partida da Liga
                    </button>
                  </div>

                  {inspectedLeague.members.length === 0 ? (
                    <div className="p-8 rounded-lg bg-[#080e11] text-center text-xs text-slate-400">
                      Nenhum técnico pontuou nesta liga ainda. Inscreva-se e dispute uma partida vinculada a ela!
                    </div>
                  ) : (
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-slate-400 border-b border-white/10">
                          <th className="py-2 text-left">#</th>
                          <th className="py-2 text-left">Técnico / Clube</th>
                          <th className="py-2 text-right">J</th>
                          <th className="py-2 text-right">V</th>
                          <th className="py-2 text-right">SG</th>
                          <th className="py-2 text-right">PTS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inspectedLeague.members.map((m, idx) => {
                          const c = CLUBS_BY_ID[m.clubId] ?? CLUBS[0];
                          return (
                            <tr key={m.playerId} className="border-b border-white/5">
                              <td className="py-2 font-mono-tabular text-slate-400">{idx + 1}</td>
                              <td className="py-2">
                                <div className="flex items-center gap-2">
                                  <ClubCrest club={c} size={22} />
                                  <span className="font-semibold text-white">{m.nickname}</span>
                                  <span className="text-slate-400">({c.shortName})</span>
                                </div>
                              </td>
                              <td className="py-2 text-right font-mono-tabular">{m.played}</td>
                              <td className="py-2 text-right font-mono-tabular">{m.won}</td>
                              <td className="py-2 text-right font-mono-tabular">{m.gd}</td>
                              <td className="py-2 text-right font-mono-tabular font-bold text-amber-400">
                                {m.points}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </>
              ) : null}
            </div>
          </div>
        )}

        {tab === 'tournaments' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-4">
              <form
                onSubmit={handleCreateTournament}
                className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3"
              >
                <h2 className="font-display font-bold text-2xl text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-400" />
                  Criar Torneio Mata-Mata (4 Jogadores)
                </h2>
                <p className="text-xs text-slate-400">
                  Ao atingir 4 inscritos, as Semifinais e a Grande Final são geradas automaticamente com transmissão ao vivo!
                </p>
                <input
                  value={newTournamentName}
                  onChange={(e) => setNewTournamentName(e.target.value)}
                  placeholder="Nome do torneio (ex: Copa Mundial 26 Relâmpago)"
                  maxLength={40}
                  className="w-full px-3 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                />
                <button
                  disabled={!connected}
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-extrabold text-xs cursor-pointer"
                >
                  Abrir Torneio Mata-Mata
                </button>
              </form>
            </div>

            <div className="lg:col-span-8 space-y-4">
              {tournaments.length === 0 ? (
                <div className="bg-[#0d1519] border border-white/10 rounded-xl p-8 text-center text-xs text-slate-400">
                  Nenhum torneio criado no momento. Abra um torneio mata-mata de 4 jogadores ao lado!
                </div>
              ) : (
                tournaments.map((t) => {
                  const joined = t.participants.some((p) => p.playerId === playerId);
                  return (
                    <div
                      key={t.id}
                      className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                            {t.status === 'open'
                              ? 'Inscrições Abertas'
                              : t.status === 'semifinals'
                              ? 'Semifinais em Andamento'
                              : t.status === 'final'
                              ? 'Grande Final'
                              : 'Torneio Encerrado'}
                          </span>
                          <h3 className="font-display font-extrabold text-2xl text-white">{t.name}</h3>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tabular text-xs text-slate-300">
                            {t.participants.length}/4 jogadores
                          </span>
                          {t.status === 'open' && !joined && (
                            <button
                              onClick={() => {
                                handleSaveProfile();
                                sendWs({ type: 'tournament:join', tournamentId: t.id, clubId });
                              }}
                              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                            >
                              Participar
                            </button>
                          )}
                          {joined && t.status === 'open' && (
                            <span className="text-xs font-bold text-emerald-400">Inscrito</span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {t.participants.map((p) => {
                          const c = CLUBS_BY_ID[p.clubId] ?? CLUBS[0];
                          return (
                            <div
                              key={p.playerId}
                              className="flex items-center gap-2 p-2 rounded-lg bg-[#080e11] border border-white/10 text-xs"
                            >
                              <ClubCrest club={c} size={24} />
                              <div className="min-w-0">
                                <div className="font-bold text-white truncate">{p.nickname}</div>
                                <div className="text-[10px] text-amber-400 font-mono-tabular">ELO {p.elo}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {t.matches.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2 border-t border-white/10">
                          {t.matches.map((m) => (
                            <div
                              key={m.id}
                              className="p-3 rounded-lg bg-[#080e11] border border-white/10 text-xs space-y-1"
                            >
                              <div className="text-[10px] font-bold uppercase text-sky-400">
                                {m.round === 'final' ? 'FINAL' : 'SEMIFINAL'}
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="truncate text-white font-semibold">{m.homeNickname}</span>
                                <span className="font-mono-tabular font-bold text-amber-300">
                                  {m.homeGoals ?? '-'}
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="truncate text-white font-semibold">{m.awayNickname}</span>
                                <span className="font-mono-tabular font-bold text-amber-300">
                                  {m.awayGoals ?? '-'}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {t.championNickname && (
                        <div className="p-3 rounded-lg bg-amber-400/15 border border-amber-400/35 text-xs font-bold text-amber-300 text-center">
                          🏆 Campeão do Torneio: {t.championNickname}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {tab === 'ranking' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              <h2 className="font-display font-bold text-2xl text-white mb-4">
                Ranking Nacional ELO · Mundial 26
              </h2>
              {leaderboard.length === 0 ? (
                <p className="text-xs text-slate-400">Conectando jogadores ao ranking...</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-white/10">
                      <th className="py-2 text-left">#</th>
                      <th className="py-2 text-left">Técnico</th>
                      <th className="py-2 text-right">J</th>
                      <th className="py-2 text-right">V-E-D</th>
                      <th className="py-2 text-right">ELO</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((p, idx) => {
                      const c = CLUBS_BY_ID[p.clubId] ?? CLUBS[0];
                      return (
                        <tr
                          key={p.playerId}
                          className={`border-b border-white/5 ${
                            p.playerId === playerId ? 'bg-sky-500/15 font-semibold' : ''
                          }`}
                        >
                          <td className="py-2 font-mono-tabular text-slate-400">{idx + 1}</td>
                          <td className="py-2">
                            <div className="flex items-center gap-2">
                              <ClubCrest club={c} size={22} />
                              <span className="text-white">{p.nickname}</span>
                              {p.online && <span className="text-[10px] text-emerald-400">online</span>}
                            </div>
                          </td>
                          <td className="py-2 text-right font-mono-tabular">{p.matchesPlayed}</td>
                          <td className="py-2 text-right font-mono-tabular text-slate-300">
                            {p.wins}-{p.draws}-{p.losses}
                          </td>
                          <td className="py-2 text-right font-mono-tabular font-bold text-amber-400">
                            {p.elo}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {recentMatches.length > 0 && (
                <div className="mt-6 pt-5 border-t border-white/10">
                  <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3">
                    Últimos Resultados Online
                  </h3>
                  <div className="space-y-1.5">
                    {recentMatches.slice(0, 6).map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between px-3 py-2 rounded bg-[#080e11] text-xs"
                      >
                        <span className="text-slate-200">{m.homeNickname}</span>
                        <span className="font-mono-tabular font-bold text-amber-400">
                          {m.homeGoals} - {m.awayGoals}
                        </span>
                        <span className="text-slate-200">{m.awayNickname}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-[#0d1519] border border-white/10 rounded-xl p-5 flex flex-col h-[500px]">
              <h2 className="font-display font-bold text-2xl text-white mb-3 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-emerald-400" />
                Resenha do Lobby Online
              </h2>

              <div className="flex-1 overflow-y-auto space-y-2 bg-[#080e11] border border-white/8 rounded-lg p-3 mb-3">
                {chatMessages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center mt-6">
                    Nenhuma mensagem ainda. Mande um recado para combinar partidas!
                  </p>
                ) : (
                  chatMessages.map((m) => (
                    <div key={m.id} className="text-xs leading-relaxed">
                      <span className="text-slate-500 font-mono-tabular mr-1.5">{m.timestamp}</span>
                      <span className="font-bold text-emerald-400">{m.nickname}: </span>
                      <span className="text-slate-200">{m.text}</span>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendChat} className="flex gap-2">
                <input
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  placeholder="Enviar mensagem no lobby..."
                  maxLength={140}
                  className="flex-1 px-3 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  Enviar
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
