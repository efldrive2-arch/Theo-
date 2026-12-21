import React, { useMemo, useState } from 'react';
import { Eye, FastForward, Footprints, Pause, Play, Shield, X } from 'lucide-react';
import { FORMATIONS } from '../data/careerUtils';
import { BroadcastProfile, ClubAnthem } from '../data/clubCulture';
import {
  Club,
  Competition,
  FormationId,
  KitChoice,
  SquadPlayer,
  TacticalMentality,
  TeamTactics,
} from '../types/football';
import { ClubCrest } from './ClubCrest';
import { ImmersiveAnthemPanel } from './ImmersiveAnthemPanel';
import { KitPreviewSvg } from './KitPreviewSvg';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';

interface PreGameOverlayProps {
  homeClub: Club;
  awayClub: Club;
  homeKit: KitChoice;
  awayKit: KitChoice;
  homeStarters: SquadPlayer[];
  awayStarters: SquadPlayer[];
  homeTactics: TeamTactics;
  awayTactics: TeamTactics;
  competition: Competition;
  stadiumName: string;
  tvProfile: BroadcastProfile;
  homeAnthem: ClubAnthem;
  isIntroPhase: boolean;
  introSecondsLeft: number;
  introHeld: boolean;
  canEditHomeFormation: boolean;
  onChangeHomeFormation: (formation: FormationId) => void;
  onToggleHold: () => void;
  onStartMatch: () => void;
  onClosePreview?: () => void;
  onPlayNationalAnthem: () => void;
  onPlayStateAnthem: () => void;
  onPlayClubAnthem: () => void;
  onPlayAnthem?: (
    anthem: ClubAnthem,
    side: 'home' | 'away',
    club?: Club
  ) => Promise<'real' | 'synth' | 'muted'> | void;
  onOpenAllAnthems: () => void;
  onOpenFirstPerson?: (mode: 'bus' | 'airplane' | 'tunnel') => void;
}

const FORMATION_OPTIONS: FormationId[] = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2'];

const MENTALITY_NAMES: Record<TacticalMentality, string> = {
  defensive: 'Defensiva',
  balanced: 'Equilibrada',
  attacking: 'Ofensiva',
  high_press: 'Pressão Alta',
};

const PASSING_NAMES: Record<TeamTactics['passingStyle'], string> = {
  short: 'Passe Curto',
  mixed: 'Jogo Misto',
  direct: 'Ligação Direta',
};

interface PitchNode {
  team: 'home' | 'away';
  slotLabel: string;
  player: SquadPlayer;
  svgX: number; // 0..100
  svgY: number; // 0..64
}

export const PreGameOverlay: React.FC<PreGameOverlayProps> = ({
  homeClub,
  awayClub,
  homeKit,
  awayKit,
  homeStarters,
  awayStarters,
  homeTactics,
  awayTactics,
  competition,
  stadiumName,
  tvProfile,
  homeAnthem,
  isIntroPhase,
  introSecondsLeft,
  introHeld,
  canEditHomeFormation,
  onChangeHomeFormation,
  onToggleHold,
  onStartMatch,
  onClosePreview,
  onPlayNationalAnthem: _onPlayNationalAnthem,
  onPlayStateAnthem: _onPlayStateAnthem,
  onPlayClubAnthem: _onPlayClubAnthem,
  onPlayAnthem,
  onOpenAllAnthems,
  onOpenFirstPerson,
}) => {
  void _onPlayNationalAnthem;
  void _onPlayStateAnthem;
  void _onPlayClubAnthem;
  const homeSlots = FORMATIONS[homeTactics.formation] ?? FORMATIONS['4-3-3'];
  const awaySlots = FORMATIONS[awayTactics.formation] ?? FORMATIONS['4-4-2'];

  const [selectedNode, setSelectedNode] = useState<{ team: 'home' | 'away'; index: number }>({
    team: 'home',
    index: 10,
  });

  const pitchNodes = useMemo<PitchNode[]>(() => {
    const nodes: PitchNode[] = [];
    // Home team occupies left half (x: 6 -> 47)
    homeSlots.forEach((slot, idx) => {
      const player = homeStarters[idx];
      if (!player) return;
      // slot.x ranges from -0.94 (GK) to +0.30 (ST)
      const normX = (slot.x + 1.0) / 1.4; // 0.04..0.93
      const svgX = 5 + normX * 42;
      // slot.z ranges from -0.75 to +0.75
      const svgY = 32 + slot.z * 27;
      nodes.push({ team: 'home', slotLabel: slot.label, player, svgX, svgY });
    });

    // Away team occupies right half mirrored (x: 94 -> 53)
    awaySlots.forEach((slot, idx) => {
      const player = awayStarters[idx];
      if (!player) return;
      const normX = (slot.x + 1.0) / 1.4;
      const svgX = 95 - normX * 42;
      const svgY = 32 - slot.z * 27;
      nodes.push({ team: 'away', slotLabel: slot.label, player, svgX, svgY });
    });

    return nodes;
  }, [homeSlots, awaySlots, homeStarters, awayStarters]);

  const inspectedNode = useMemo(() => {
    const list = selectedNode.team === 'home' ? homeStarters : awayStarters;
    const slots = selectedNode.team === 'home' ? homeSlots : awaySlots;
    const player = list[selectedNode.index] ?? list[0];
    const slot = slots[selectedNode.index] ?? slots[0];
    const club = selectedNode.team === 'home' ? homeClub : awayClub;
    return player ? { player, slot, club, team: selectedNode.team } : null;
  }, [selectedNode, homeStarters, awayStarters, homeSlots, awaySlots, homeClub, awayClub]);

  const getShortSurname = (name: string) => {
    const parts = name.trim().split(' ');
    return parts.length > 1 ? parts[parts.length - 1] : parts[0];
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-xl bg-[#08100d]/95 border border-white/15 shadow-2xl overflow-hidden text-slate-100">
        {/* Top Broadcast Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#0b1612] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="flex items-center gap-2.5">
              <ClubCrest club={homeClub} size={38} />
              <KitPreviewSvg club={homeClub} kitChoice={homeKit} size="sm" />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                <span>{tvProfile.badgeText}</span>
                <span aria-hidden="true">·</span>
                <span>Pré-Jogo Oficial</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-300">{competition.shortName}</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400 truncate max-w-[200px]">{stadiumName}</span>
              </div>
              <div className="flex flex-wrap items-baseline gap-2.5 mt-0.5">
                <span className="font-display font-extrabold text-xl sm:text-2xl text-white">
                  {homeClub.shortName}
                </span>
                <span className="font-mono-tabular text-xs font-bold text-emerald-300">
                  {homeTactics.formation}
                </span>
                <span className="text-xs font-bold text-slate-500">vs</span>
                <span className="font-mono-tabular text-xs font-bold text-amber-300">
                  {awayTactics.formation}
                </span>
                <span className="font-display font-extrabold text-xl sm:text-2xl text-white">
                  {awayClub.shortName}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <KitPreviewSvg club={awayClub} kitChoice={awayKit} size="sm" />
              <ClubCrest club={awayClub} size={38} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenFirstPerson && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onOpenFirstPerson(
                      competition.category === 'internacional' ||
                        homeClub.countryCode !== awayClub.countryCode
                        ? 'airplane'
                        : 'bus'
                    )
                  }
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1821] hover:bg-[#132533] border border-sky-400/35 text-xs font-bold text-sky-300 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Viagem 1ª Pessoa
                </button>
                <button
                  type="button"
                  onClick={() => onOpenFirstPerson('tunnel')}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#16150b] hover:bg-[#242110] border border-amber-400/35 text-xs font-bold text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Footprints className="w-3.5 h-3.5" />
                  Túnel 1ª Pessoa
                </button>
              </>
            )}
            {isIntroPhase ? (
              <>
                <button
                  type="button"
                  onClick={onToggleHold}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {introHeld ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-300" />}
                  {introHeld ? 'Retomar Contagem' : `Segurar (${introSecondsLeft}s)`}
                </button>
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FastForward className="w-4 h-4" />
                  Ir para o Pontapé Inicial
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onClosePreview}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                <X className="w-4 h-4" />
                Fechar Prancheta
              </button>
            )}
          </div>
        </div>

        {/* Main 3-Column Content: Home XI | Dual Tactical Pitch + Anthem | Away XI */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Home Starting Lineup & Tactics */}
          <div className="lg:col-span-4 flex flex-col bg-[#0b1511] border border-white/10 rounded-xl p-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <ClubCrest club={homeClub} size={26} />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-white truncate">{homeClub.name}</div>
                  <div className="text-[11px] text-slate-400 font-mono-tabular">
                    OVR {homeClub.rating.ovr} · {MENTALITY_NAMES[homeTactics.mentality]} · {PASSING_NAMES[homeTactics.passingStyle]}
                  </div>
                </div>
              </div>
              <span className="font-mono-tabular text-sm font-extrabold text-emerald-400 shrink-0">
                {homeTactics.formation}
              </span>
            </div>

            {canEditHomeFormation && (
              <div className="flex items-center gap-1 mb-2.5 p-1 rounded-lg bg-[#070d0a] border border-white/8">
                {FORMATION_OPTIONS.map((fId) => (
                  <button
                    key={fId}
                    type="button"
                    onClick={() => onChangeHomeFormation(fId)}
                    className={`flex-1 py-1 rounded text-[10px] font-mono-tabular font-bold cursor-pointer transition-colors whitespace-nowrap ${
                      homeTactics.formation === fId
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {fId}
                  </button>
                ))}
              </div>
            )}

            <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
              11 Titulares Iniciais · Mandante
            </div>
            <div className="space-y-1 flex-1 overflow-y-auto max-h-[340px] pr-1">
              {homeStarters.slice(0, 11).map((p, idx) => {
                const slot = homeSlots[idx];
                const isSelected = selectedNode.team === 'home' && selectedNode.index === idx;
                return (
                  <button
                    key={`h-${idx}-${p.number}-${p.name}`}
                    type="button"
                    onClick={() => setSelectedNode({ team: 'home', index: idx })}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border text-left cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-500/15 border-emerald-400/60'
                        : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 text-[10px] font-mono-tabular font-bold text-emerald-300 shrink-0">
                        {slot?.label ?? p.position}
                      </span>
                      <PlayerAvatarPhoto
                        name={p.name}
                        clubName={homeClub.name}
                        number={p.number}
                        primaryColor={homeClub.colors.primary}
                        playerPhotoUrl={p.playerPhotoUrl ?? p.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          <span className="font-mono-tabular text-slate-400 mr-1">#{p.number}</span>
                          {p.name}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-amber-300 shrink-0">
                      {p.rating}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center: Dual Tactical Formation Pitch + Selected Player + Anthem Ceremony */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="rounded-xl bg-[#0b1511] border border-white/10 p-3.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-emerald-400" />
                  Posicionamento Tático em Campo
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {homeTactics.formation} × {awayTactics.formation}
                </span>
              </div>

              {/* SVG Dual Tactical Pitch */}
              <div className="w-full rounded-lg overflow-hidden border border-emerald-400/20 bg-[#0d3b21]">
                <svg viewBox="0 0 100 64" className="w-full h-auto block">
                  {/* Turf Stripes */}
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                    <rect
                      key={i}
                      x={i * 12.5}
                      y={0}
                      width={12.5}
                      height={64}
                      fill={i % 2 === 0 ? '#0e4125' : '#124b2b'}
                    />
                  ))}
                  {/* Field Lines */}
                  <rect
                    x={3}
                    y={3}
                    width={94}
                    height={58}
                    fill="none"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth={0.45}
                  />
                  <line x1={50} y1={3} x2={50} y2={61} stroke="rgba(255,255,255,0.45)" strokeWidth={0.45} />
                  <circle cx={50} cy={32} r={8.5} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={0.45} />
                  <circle cx={50} cy={32} r={0.7} fill="rgba(255,255,255,0.65)" />
                  {/* Penalty Boxes */}
                  <rect
                    x={3}
                    y={15}
                    width={13}
                    height={34}
                    fill="none"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth={0.45}
                  />
                  <rect
                    x={84}
                    y={15}
                    width={13}
                    height={34}
                    fill="none"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth={0.45}
                  />
                  <rect
                    x={3}
                    y={23}
                    width={5}
                    height={18}
                    fill="none"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth={0.45}
                  />
                  <rect
                    x={92}
                    y={23}
                    width={5}
                    height={18}
                    fill="none"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth={0.45}
                  />

                  {/* 22 Players Tactical Markers */}
                  {pitchNodes.map((node, i) => {
                    const club = node.team === 'home' ? homeClub : awayClub;
                    const idx = node.team === 'home' ? i : i - Math.min(11, homeSlots.length);
                    const isSel = selectedNode.team === node.team && selectedNode.index === idx;
                    const fillColor =
                      node.slotLabel === 'GOL' ? club.colors.gkColor : club.colors.primary;
                    const strokeColor = isSel ? '#fbbf24' : club.colors.secondary || '#ffffff';

                    return (
                      <g
                        key={`${node.team}-${idx}`}
                        transform={`translate(${node.svgX}, ${node.svgY})`}
                        className="cursor-pointer"
                        onClick={() => setSelectedNode({ team: node.team, index: idx })}
                      >
                        <circle
                          r={isSel ? 3.2 : 2.65}
                          fill={fillColor}
                          stroke={strokeColor}
                          strokeWidth={isSel ? 0.75 : 0.5}
                        />
                        <text
                          y={0.85}
                          textAnchor="middle"
                          fontSize={2.3}
                          fontWeight={800}
                          fill="#ffffff"
                          style={{ paintOrder: 'stroke', stroke: '#000000', strokeWidth: 0.45 }}
                        >
                          {node.player.number}
                        </text>
                        <text
                          y={5.1}
                          textAnchor="middle"
                          fontSize={2.0}
                          fontWeight={700}
                          fill="#f8fafc"
                          style={{ paintOrder: 'stroke', stroke: '#050b08', strokeWidth: 0.55 }}
                        >
                          {getShortSurname(node.player.name)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Inspected Player Quick Strip */}
              {inspectedNode && (
                <div className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg bg-[#070d0b] border border-white/8">
                  <div className="flex items-center gap-2 min-w-0">
                    <PlayerAvatarPhoto
                      name={inspectedNode.player.name}
                      clubName={inspectedNode.club.name}
                      number={inspectedNode.player.number}
                      primaryColor={inspectedNode.club.colors.primary}
                      playerPhotoUrl={inspectedNode.player.playerPhotoUrl ?? inspectedNode.player.photoUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        #{inspectedNode.player.number} {inspectedNode.player.name}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono-tabular">
                        {inspectedNode.club.shortName} · {inspectedNode.slot?.label ?? inspectedNode.player.position} · VEL {inspectedNode.player.pace} · CHU {inspectedNode.player.shooting} · PAS {inspectedNode.player.passing}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-extrabold text-amber-300 shrink-0">
                    OVR {inspectedNode.player.rating}
                  </span>
                </div>
              )}
            </div>

            {/* Immersive Club Anthem Audio Panel */}
            <ImmersiveAnthemPanel
              homeClub={homeClub}
              awayClub={awayClub}
              contextLabel={`Pré-Jogo · ${stadiumName}`}
              variant="embedded"
              onPlayAnthem={onPlayAnthem}
              onOpenFullCatalog={onOpenAllAnthems}
            />
          </div>

          {/* Away Starting Lineup & Tactics */}
          <div className="lg:col-span-4 flex flex-col bg-[#0b1511] border border-white/10 rounded-xl p-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <ClubCrest club={awayClub} size={26} />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-white truncate">{awayClub.name}</div>
                  <div className="text-[11px] text-slate-400 font-mono-tabular">
                    OVR {awayClub.rating.ovr} · {MENTALITY_NAMES[awayTactics.mentality]} · {PASSING_NAMES[awayTactics.passingStyle]}
                  </div>
                </div>
              </div>
              <span className="font-mono-tabular text-sm font-extrabold text-amber-300 shrink-0">
                {awayTactics.formation}
              </span>
            </div>

            <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
              11 Titulares Iniciais · Visitante
            </div>
            <div className="space-y-1 flex-1 overflow-y-auto max-h-[390px] pr-1">
              {awayStarters.slice(0, 11).map((p, idx) => {
                const slot = awaySlots[idx];
                const isSelected = selectedNode.team === 'away' && selectedNode.index === idx;
                return (
                  <button
                    key={`a-${idx}-${p.number}-${p.name}`}
                    type="button"
                    onClick={() => setSelectedNode({ team: 'away', index: idx })}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border text-left cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-amber-400/15 border-amber-400/60'
                        : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 text-[10px] font-mono-tabular font-bold text-amber-300 shrink-0">
                        {slot?.label ?? p.position}
                      </span>
                      <PlayerAvatarPhoto
                        name={p.name}
                        clubName={awayClub.name}
                        number={p.number}
                        primaryColor={awayClub.colors.primary}
                        playerPhotoUrl={p.playerPhotoUrl ?? p.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          <span className="font-mono-tabular text-slate-400 mr-1">#{p.number}</span>
                          {p.name}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-amber-300 shrink-0">
                      {p.rating}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
