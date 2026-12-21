import React, { useState } from 'react';
import {
  Award,
  Binoculars,
  Building2,
  CheckCircle2,
  Compass,
  GraduationCap,
  MapPin,
  Sparkles,
  Trash2,
  TrendingUp,
  UserPlus,
  X,
} from 'lucide-react';
import {
  buildPromotedSeniorPlayer,
  buildYouthAttributes,
  createYouthScoutMission,
  generateYouthProspects,
  getAcademyCapacity,
  getAcademyUpgradeCost,
} from '../data/careerUtils';
import {
  BrazilianRegion,
  CareerNewsItem,
  CareerState,
  Club,
  PlayerPosition,
  YouthProspect,
} from '../types/football';

interface YouthAcademyPanelProps {
  career: CareerState;
  activeClub: Club;
  onUpdateCareer: (next: CareerState) => void;
  onTrainProspect: (prospectId: string) => void;
  onPromoteProspect: (prospectId: string, contractYears?: number) => void;
}

const REGIONS: (BrazilianRegion | 'Todo o Brasil')[] = [
  'Todo o Brasil',
  'Sudeste',
  'Sul',
  'Nordeste',
  'Centro-Oeste',
  'Norte',
];

const POSITIONS: ('ALL' | PlayerPosition)[] = ['ALL', 'GOL', 'ZAG', 'LD', 'LE', 'VOL', 'MEI', 'ATA'];

const FOCUS_OPTIONS: { id: NonNullable<YouthProspect['trainingFocus']>; label: string }[] = [
  { id: 'balanced', label: 'Equilibrado' },
  { id: 'attack', label: 'Finalização & Ritmo' },
  { id: 'playmaking', label: 'Armação & Passe' },
  { id: 'defense', label: 'Marcação & Posic.' },
  { id: 'physical', label: 'Físico & Potência' },
];

export const YouthAcademyPanel: React.FC<YouthAcademyPanelProps> = ({
  career,
  activeClub,
  onUpdateCareer,
  onTrainProspect,
  onPromoteProspect,
}) => {
  const [missionRegion, setMissionRegion] = useState<BrazilianRegion | 'Todo o Brasil'>('Todo o Brasil');
  const [missionPos, setMissionPos] = useState<'ALL' | PlayerPosition>('ALL');
  const [notice, setNotice] = useState<string | null>(null);
  const [promoteModalProspect, setPromoteModalProspect] = useState<YouthProspect | null>(null);
  const [promoteYears, setPromoteYears] = useState<number>(4);

  const academyLevel = career.academyLevel ?? 1;
  const capacity = getAcademyCapacity(academyLevel);
  const upgradeCost = getAcademyUpgradeCost(academyLevel);
  const scoutPool = career.youthScoutPool ?? [];
  const missions = career.youthScoutMissions ?? [];
  const scoutingPoints = career.scoutingPoints ?? 4;

  const handleUpgradeAcademy = () => {
    if (academyLevel >= 3) return;
    if (career.budgetMillions < upgradeCost) {
      setNotice(`Caixa insuficiente: expandir para o Nível ${academyLevel + 1} custa R$ ${upgradeCost.toFixed(1)}M.`);
      return;
    }
    const nextLevel = (academyLevel + 1) as 2 | 3;
    const newsItem: CareerNewsItem = {
      id: `news-yfac-${Date.now()}`,
      category: 'tecnico',
      source: 'ge',
      headline: `${activeClub.name} moderniza CT da Base para o Nível ${nextLevel}!`,
      summary: `Nova estrutura amplia capacidade para ${getAcademyCapacity(nextLevel)} promessas e acelera evolução anual.`,
      clubId: activeClub.id,
      timestamp: 'Agora',
    };
    onUpdateCareer({
      ...career,
      academyLevel: nextLevel,
      budgetMillions: Math.round((career.budgetMillions - upgradeCost) * 10) / 10,
      careerNews: [newsItem, ...(career.careerNews ?? [])].slice(0, 14),
    });
    setNotice(`CT da Base evoluído para o Nível ${nextLevel}! Capacidade máxima: ${getAcademyCapacity(nextLevel)} atletas.`);
  };

  const handleDispatchMission = () => {
    if (missions.length >= 3) {
      setNotice('Limite de 3 missões regionais simultâneas em andamento.');
      return;
    }
    if (career.budgetMillions < 0.6) {
      setNotice('Verba insuficiente (R$ 0,6M) para enviar olheiro regional.');
      return;
    }
    const mission = createYouthScoutMission(missionRegion, missionPos, academyLevel);
    onUpdateCareer({
      ...career,
      budgetMillions: Math.round((career.budgetMillions - mission.costMillions) * 10) / 10,
      youthScoutMissions: [mission, ...missions],
    });
    setNotice(
      `${mission.scoutName} partiu para ${mission.region} (${mission.positionFocus === 'ALL' ? 'todas posições' : mission.positionFocus}) — retorno em ${mission.roundsRemaining} rodada(s)!`
    );
  };

  const handleInstantTrial = () => {
    if (career.trainingPoints <= 0) {
      setNotice('Sem Pontos de Treino disponíveis para realizar peneira imediata.');
      return;
    }
    const found = generateYouthProspects(activeClub, career.strategy, 2, {
      region: missionRegion,
      positionFocus: missionPos,
      academyLevel,
      signedToAcademy: false,
      scouted: false,
    });
    onUpdateCareer({
      ...career,
      trainingPoints: career.trainingPoints - 1,
      youthScoutPool: [...found, ...scoutPool].slice(0, 12),
    });
    setNotice(`Peneira concluída no ${missionRegion}: ${found.length} novos garotos observados!`);
  };

  const handleEvaluateScoutProspect = (prospectId: string) => {
    if (scoutingPoints <= 0) {
      setNotice('Sem Pontos de Olheiro no momento. Jogue ou simule uma rodada para recarregar.');
      return;
    }
    onUpdateCareer({
      ...career,
      scoutingPoints: scoutingPoints - 1,
      youthScoutPool: scoutPool.map((p) => (p.id === prospectId ? { ...p, scouted: true } : p)),
    });
  };

  const handleSignToAcademy = (prospect: YouthProspect) => {
    if (career.youthAcademy.length >= capacity) {
      setNotice(`Base lotada (${career.youthAcademy.length}/${capacity}). Promova, dispense um jovem ou expanda o CT.`);
      return;
    }
    const signFee = 0.3;
    if (career.budgetMillions < signFee) {
      setNotice('Orçamento insuficiente para ajuda de custo de matrícula na base (R$ 0,3M).');
      return;
    }
    const signedProspect: YouthProspect = {
      ...prospect,
      signedToAcademy: true,
      seasonsInAcademy: 1,
      trainingFocus: prospect.trainingFocus ?? 'balanced',
      attributes: prospect.attributes ?? buildYouthAttributes(prospect.position, prospect.rating),
    };

    const newsItem: CareerNewsItem = {
      id: `news-ysign-${Date.now()}`,
      category: 'transferencia',
      source: 'FSM News',
      headline: `${activeClub.shortName} assina com promessa ${prospect.name} (${prospect.age}a) para a base`,
      summary: `Destaque de ${prospect.originState} na posição ${prospect.position} inicia formação plurianual no clube.`,
      clubId: activeClub.id,
      timestamp: 'Agora',
    };

    onUpdateCareer({
      ...career,
      budgetMillions: Math.round((career.budgetMillions - signFee) * 10) / 10,
      youthAcademy: [signedProspect, ...career.youthAcademy],
      youthScoutPool: scoutPool.filter((p) => p.id !== prospect.id),
      careerNews: [newsItem, ...(career.careerNews ?? [])].slice(0, 14),
    });
    setNotice(`${prospect.name} assinou vínculo de formação com a base do ${activeClub.shortName}!`);
  };

  const handleDismissPoolProspect = (prospectId: string) => {
    onUpdateCareer({
      ...career,
      youthScoutPool: scoutPool.filter((p) => p.id !== prospectId),
    });
  };

  const handleReleaseAcademyProspect = (prospectId: string) => {
    onUpdateCareer({
      ...career,
      youthAcademy: career.youthAcademy.filter((p) => p.id !== prospectId),
    });
  };

  const handleChangeTrainingFocus = (
    prospectId: string,
    focus: NonNullable<YouthProspect['trainingFocus']>
  ) => {
    onUpdateCareer({
      ...career,
      youthAcademy: career.youthAcademy.map((p) =>
        p.id === prospectId ? { ...p, trainingFocus: focus } : p
      ),
    });
  };

  const handleConfirmPromotion = () => {
    if (!promoteModalProspect) return;
    onPromoteProspect(promoteModalProspect.id, promoteYears);
    setNotice(
      `${promoteModalProspect.name} assinou contrato profissional de ${promoteYears} ano(s) e subiu ao elenco principal!`
    );
    setPromoteModalProspect(null);
  };

  // Used to preview shirt number before confirming promotion
  const nextShirtNum = (() => {
    const used = new Set(career.squad.map((p) => p.number));
    const sample = promoteModalProspect
      ? buildPromotedSeniorPlayer(promoteModalProspect, used, promoteYears)
      : null;
    return sample?.number ?? 30;
  })();

  return (
    <div className="space-y-6">
      {/* Promote Contract Modal */}
      {promoteModalProspect && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0d1519] border border-white/15 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase text-emerald-400">
                  Promoção ao Elenco Profissional
                </div>
                <h3 className="font-display font-extrabold text-2xl text-white">
                  {promoteModalProspect.name}
                </h3>
                <p className="text-xs text-slate-400">
                  {promoteModalProspect.position} · {promoteModalProspect.age} anos · OVR {promoteModalProspect.rating} · POT {promoteModalProspect.potential}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPromoteModalProspect(null)}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#080e11] border border-white/10 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-400">Camisa no Profissional</span>
                <span className="font-mono-tabular font-bold text-white">#{nextShirtNum}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Tempo na Base</span>
                <span className="font-mono-tabular font-bold text-amber-300">
                  {promoteModalProspect.seasonsInAcademy ?? 1} temporada(s)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Estilo / Traço</span>
                <span className="font-bold text-emerald-300">
                  {promoteModalProspect.trait ?? 'Joia da Academia'}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                Duração do Primeiro Contrato Profissional
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[3, 4, 5].map((yrs) => (
                  <button
                    key={yrs}
                    type="button"
                    onClick={() => setPromoteYears(yrs)}
                    className={`py-2.5 rounded-lg font-mono-tabular text-xs font-bold cursor-pointer ${
                      promoteYears === yrs
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#080e11] border border-white/10 text-slate-300'
                    }`}
                  >
                    {yrs} temporadas
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmPromotion}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Assinar Contrato Profissional &amp; Subir Atleta
            </button>
          </div>
        </div>
      )}

      {/* Top Academy Infrastructure Banner */}
      <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-2xl text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-emerald-400" />
              Categorias de Base &amp; Olheiros Plurianuais
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Descubra jovens de 15 a 18 anos pelo Brasil, assine-os para a academia e desenvolva seus atributos ao longo das temporadas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="px-3 py-2 rounded-lg bg-[#080e11] border border-white/10 text-xs">
              <div className="text-[10px] text-slate-400 uppercase">CT da Base</div>
              <div className="font-mono-tabular font-extrabold text-emerald-400">
                Nível {academyLevel}/3 ({career.youthAcademy.length}/{capacity} vagas)
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#080e11] border border-white/10 text-xs">
              <div className="text-[10px] text-slate-400 uppercase">Pontos de Treino</div>
              <div className="font-mono-tabular font-extrabold text-amber-300">
                {career.trainingPoints} PT
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#080e11] border border-sky-400/25 text-xs">
              <div className="text-[10px] text-slate-400 uppercase">Olheiros</div>
              <div className="font-mono-tabular font-extrabold text-sky-300">
                {scoutingPoints} PT
              </div>
            </div>
            {academyLevel < 3 && (
              <button
                type="button"
                onClick={handleUpgradeAcademy}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5" />
                Expandir CT (R$ {upgradeCost.toFixed(1)}M)
              </button>
            )}
          </div>
        </div>

        {notice && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-emerald-500/12 border border-emerald-500/35 text-xs text-emerald-200">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-emerald-300 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Youth Scouting Missions & Discovered Prospects Pool */}
        <div className="lg:col-span-5 space-y-5">
          {/* Dispatch Scout Mission Card */}
          <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-sky-400" />
                Captar Jovens pelo Brasil
              </h3>
              <span className="text-[11px] font-mono-tabular text-slate-400">
                Temporada {career.seasonYear}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block text-[10px] text-slate-400 uppercase mb-1">Região Alvo</label>
                <select
                  value={missionRegion}
                  onChange={(e) => setMissionRegion(e.target.value as BrazilianRegion | 'Todo o Brasil')}
                  className="w-full px-3 py-2 rounded-lg bg-[#080e11] border border-white/15 text-white"
                >
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 uppercase mb-1">Foco de Posição</label>
                <select
                  value={missionPos}
                  onChange={(e) => setMissionPos(e.target.value as 'ALL' | PlayerPosition)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080e11] border border-white/15 text-white"
                >
                  <option value="ALL">Qualquer Posição</option>
                  {POSITIONS.filter((p) => p !== 'ALL').map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDispatchMission}
                className="py-2.5 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Binoculars className="w-3.5 h-3.5" />
                Enviar Olheiro (R$ 0,6M)
              </button>
              <button
                type="button"
                disabled={career.trainingPoints <= 0}
                onClick={handleInstantTrial}
                className="py-2.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 text-white font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                Peneira Rápida (-1 PT)
              </button>
            </div>

            {missions.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Missões em Andamento ({missions.length}/3)
                </div>
                {missions.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#080e11] border border-sky-400/20 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">{m.scoutName}</div>
                      <div className="text-[11px] text-slate-400">
                        {m.region} · {m.positionFocus === 'ALL' ? 'Geral' : m.positionFocus}
                      </div>
                    </div>
                    <span className="font-mono-tabular font-bold text-sky-300">
                      {m.roundsRemaining} rod.
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Discovered Youth Scout Pool */}
          <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-xl text-white">
                Jovens Observados ({scoutPool.length})
              </h3>
              <span className="text-[11px] text-slate-400">Assine para a Base (R$ 0,3M)</span>
            </div>

            {scoutPool.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                Envie um olheiro regional ou faça uma peneira rápida para descobrir novos talentos.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {scoutPool.map((p) => {
                  const potRange = p.potentialRange ?? [Math.max(p.rating + 4, p.potential - 5), Math.min(95, p.potential + 3)];
                  return (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-xl bg-[#080e11] border border-white/10 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-white">{p.name}</div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-1">
                            <span>{p.position}</span>
                            <span>·</span>
                            <span>{p.age} anos</span>
                            <span>·</span>
                            <MapPin className="w-3 h-3 text-emerald-400 inline" />
                            <span>{p.originState}</span>
                          </div>
                        </div>
                        <div className="text-right font-mono-tabular">
                          <div className="text-sm font-bold text-emerald-400">OVR {p.rating}</div>
                          <div className="text-[11px] text-amber-300 font-bold">
                            {p.scouted ? `POT ${p.potential}` : `POT ${potRange[0]}–${potRange[1]}`}
                          </div>
                        </div>
                      </div>

                      {p.scouted ? (
                        <div className="text-[11px] text-slate-300 bg-emerald-500/[0.06] border border-emerald-500/20 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                          <span>{p.trait ?? 'Joia Promissora'}</span>
                          <span className="text-slate-400">Pé {p.preferredFoot ?? 'Direito'}</span>
                        </div>
                      ) : (
                        <div className="text-[11px] text-sky-300 bg-sky-500/[0.06] border border-sky-400/20 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                          <span>Potencial aproximado — avalie para detalhes</span>
                          <button
                            type="button"
                            disabled={scoutingPoints <= 0}
                            onClick={() => handleEvaluateScoutProspect(p.id)}
                            className="px-2 py-0.5 rounded bg-sky-400 text-slate-950 font-bold text-[10px] cursor-pointer disabled:opacity-40"
                          >
                            Avaliar (-1)
                          </button>
                        </div>
                      )}

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleSignToAcademy(p)}
                          className="flex-1 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer flex items-center justify-center gap-1"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Assinar para a Base
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDismissPoolProspect(p.id)}
                          title="Dispensar observação"
                          className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Multi-Season Academy Roster */}
        <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-2xl text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                Elenco da Base Sub-20 ({career.youthAcademy.length}/{capacity})
              </h3>
              <p className="text-xs text-slate-400">
                Os jovens evoluem a cada rodada e ganham salto de OVR na virada de temporada até os 20 anos.
              </p>
            </div>
          </div>

          {career.youthAcademy.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">
              Nenhum jovem matriculado na base. Assine talentos observados no painel ao lado!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {career.youthAcademy.map((y) => {
                const attrs = y.attributes ?? buildYouthAttributes(y.position, y.rating);
                const nearGrad = y.age >= 19;
                return (
                  <div
                    key={y.id}
                    className={`p-4 rounded-xl bg-[#080e11] border space-y-3 ${
                      nearGrad ? 'border-amber-400/40' : 'border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-white truncate">{y.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {y.position} · {y.age} anos · {y.originState} ·{' '}
                          <span className="text-sky-300">{y.seasonsInAcademy ?? 1}ª temp. na Base</span>
                        </div>
                        {y.trait && (
                          <div className="text-[10px] text-emerald-300 font-semibold mt-0.5">
                            {y.trait} · Pé {y.preferredFoot ?? 'Direito'}
                          </div>
                        )}
                      </div>

                      <div className="text-right font-mono-tabular shrink-0">
                        <div className="text-base font-extrabold text-emerald-400 leading-none">
                          {y.rating}
                        </div>
                        <div className="text-[11px] text-amber-300 font-bold mt-0.5">
                          POT {y.potential}
                        </div>
                      </div>
                    </div>

                    {nearGrad && (
                      <div className="px-2.5 py-1 rounded bg-amber-400/15 border border-amber-400/35 text-[10px] font-bold text-amber-200">
                        Último ciclo Sub-20: promova antes dos 21 anos!
                      </div>
                    )}

                    {/* Mini attribute row */}
                    <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono-tabular bg-white/[0.03] rounded-lg px-2.5 py-1.5 text-slate-300">
                      <span>VEL <strong className="text-white">{attrs.pace}</strong></span>
                      <span>FIN <strong className="text-white">{attrs.shooting}</strong></span>
                      <span>PAS <strong className="text-white">{attrs.passing}</strong></span>
                      <span>DRI <strong className="text-white">{attrs.dribbling}</strong></span>
                      <span>DEF <strong className="text-white">{attrs.defending}</strong></span>
                      <span>FIS <strong className="text-white">{attrs.physical}</strong></span>
                    </div>

                    {/* Training Focus & Progress */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-400 flex items-center gap-1">
                          <TrendingUp className="w-3 h-3 text-emerald-400" />
                          Plano de Evolução
                        </span>
                        <select
                          value={y.trainingFocus ?? 'balanced'}
                          onChange={(e) =>
                            handleChangeTrainingFocus(
                              y.id,
                              e.target.value as NonNullable<YouthProspect['trainingFocus']>
                            )
                          }
                          className="px-2 py-1 rounded bg-[#0d1519] border border-white/15 text-[11px] text-white"
                        >
                          {FOCUS_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="h-1.5 w-full bg-slate-800 rounded-sm overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${y.trainingProgress}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        disabled={career.trainingPoints <= 0 || y.rating >= y.potential}
                        onClick={() => onTrainProspect(y.id)}
                        className="flex-1 flex items-center justify-center gap-1 py-2 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 disabled:opacity-40 text-amber-300 text-xs font-bold cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Treinar (-1 PT)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPromoteYears(4);
                          setPromoteModalProspect(y);
                        }}
                        className="flex-1 flex items-center justify-center gap-1 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Promover
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReleaseAcademyProspect(y.id)}
                        title="Liberar atleta da base"
                        className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
