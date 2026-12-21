import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Coins,
  Gamepad2,
  Laptop,
  Package,
  Play,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tablet,
  Trophy,
  Users,
  Wand2,
} from 'lucide-react';
import { CLUBS, CLUBS_BY_ID, COMPETITIONS_BY_ID } from '../data/brazilianFootball';
import { DEFAULT_TACTICS } from '../data/careerUtils';
import {
  UT_DME_CHALLENGES,
  UT_PACK_CONFIGS,
  UT_RARITY_META,
  UtPackTier,
  autoPickBestUtStarters,
  computeUtChemistry,
  getUtMasterCatalog,
  openUtPack,
} from '../data/ultimateTeamUtils';
import {
  CONSOLE_PRODUCTS_BY_ID,
  DEFAULT_CONSOLE_BUTTON_SCHEME,
} from '../data/consoleStoreUtils';
import {
  ConsoleModelId,
  ControlDeviceProfile,
  FormationId,
  MatchConfig,
  SquadPlayer,
  UtPlayerCard,
  UtState,
} from '../types/football';
import { ClubCrest } from './ClubCrest';

interface UltimateTeamHubProps {
  utState: UtState;
  deviceProfile: ControlDeviceProfile;
  equippedConsole?: ConsoleModelId | null;
  onOpenConsoleStore?: () => void;
  onChangeDeviceProfile: (profile: ControlDeviceProfile) => void;
  onUpdateUtState: (next: UtState) => void;
  onStartMatch: (config: MatchConfig) => void;
  onBack: () => void;
}

type UtTab = 'squad' | 'packs' | 'market' | 'dme';

const DEVICE_META: {
  id: ControlDeviceProfile;
  label: string;
  shortHint: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'console', label: 'Console', shortHint: '✕ Passar · ▢ Chutar · △ Lançar · R2 Correr', icon: Gamepad2 },
  { id: 'desktop', label: 'Computador', shortHint: 'WASD Mover · J Passar · L Lançar · Espaço Chutar', icon: Laptop },
  { id: 'mobile', label: 'Celular', shortHint: 'Analógico + 4 Botões Polegares + Trocar', icon: Smartphone },
  { id: 'tablet', label: 'Tablet', shortHint: 'Dual-Grip Pro · Drible · Colocado · Pressão', icon: Tablet },
];

const FORMATIONS: FormationId[] = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2'];

export const UltimateTeamHub: React.FC<UltimateTeamHubProps> = ({
  utState,
  deviceProfile,
  equippedConsole = null,
  onOpenConsoleStore,
  onChangeDeviceProfile,
  onUpdateUtState,
  onStartMatch,
  onBack,
}) => {
  const consoleProduct = equippedConsole ? CONSOLE_PRODUCTS_BY_ID[equippedConsole] : null;
  const consoleScheme = consoleProduct?.buttonScheme ?? DEFAULT_CONSOLE_BUTTON_SCHEME;
  const [tab, setTab] = useState<UtTab>('squad');
  const [selectedSwapStarterId, setSelectedSwapStarterId] = useState<string | null>(null);
  const [packResult, setPackResult] = useState<{
    pulled: UtPlayerCard[];
    duplicateCoins: number;
    packName: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [opponentId, setOpponentId] = useState<string>('realmadrid');
  const [marketFilter, setMarketFilter] = useState<'all' | 'icone_heroi' | 'ouro_totw'>('all');

  const cardMap = useMemo(() => {
    const m = new Map<string, UtPlayerCard>();
    utState.clubCardPool.forEach((c) => m.set(c.id, c));
    return m;
  }, [utState.clubCardPool]);

  const starters = useMemo(
    () =>
      utState.activeCardIds
        .map((id) => cardMap.get(id))
        .filter((c): c is UtPlayerCard => Boolean(c)),
    [utState.activeCardIds, cardMap]
  );

  const benchCards = useMemo(() => {
    const activeSet = new Set(utState.activeCardIds);
    return utState.clubCardPool
      .filter((c) => !activeSet.has(c.id))
      .sort((a, b) => b.player.rating - a.player.rating);
  }, [utState.clubCardPool, utState.activeCardIds]);

  const teamOvr = useMemo(() => {
    if (starters.length === 0) return 75;
    return Math.round(starters.reduce((sum, c) => sum + c.player.rating, 0) / starters.length);
  }, [starters]);

  const chemistry = useMemo(() => computeUtChemistry(starters), [starters]);

  const marketPool = useMemo(() => {
    const owned = new Set(utState.clubCardPool.map((c) => c.id));
    return getUtMasterCatalog()
      .filter((c) => !owned.has(c.id))
      .filter((c) => {
        if (marketFilter === 'icone_heroi') return c.rarity === 'icone' || c.rarity === 'heroi';
        if (marketFilter === 'ouro_totw') return c.rarity === 'ouro' || c.rarity === 'totw';
        return true;
      })
      .sort((a, b) => b.player.rating - a.player.rating)
      .slice(0, 36);
  }, [utState.clubCardPool, marketFilter]);

  const opponentClub = CLUBS_BY_ID[opponentId] ?? CLUBS[0];
  const worldOpponents = useMemo(
    () =>
      CLUBS.filter((c) => c.isWorldClub || c.id === 'flamengo' || c.id === 'palmeiras' || c.id === 'santos').slice(
        0,
        24
      ),
    []
  );

  const handleOpenPack = (tier: UtPackTier) => {
    const res = openUtPack(utState, tier);
    setToast(res.message);
    if (!res.ok) return;
    onUpdateUtState(res.nextState);
    const cfg = UT_PACK_CONFIGS.find((p) => p.id === tier)!;
    setPackResult({
      pulled: res.pulled,
      duplicateCoins: res.duplicateCoins,
      packName: cfg.name,
    });
  };

  const handleSwapWithBench = (benchCardId: string) => {
    if (!selectedSwapStarterId) return;
    const nextIds = utState.activeCardIds.map((id) =>
      id === selectedSwapStarterId ? benchCardId : id
    );
    onUpdateUtState({ ...utState, activeCardIds: nextIds });
    setSelectedSwapStarterId(null);
    setToast('Escalação Ultimate Team atualizada!');
  };

  const handleBuyMarketCard = (card: UtPlayerCard) => {
    if (utState.coins < card.marketPriceCoins) {
      setToast(`Faltam ${(card.marketPriceCoins - utState.coins).toLocaleString('pt-BR')} UT Coins.`);
      return;
    }
    onUpdateUtState({
      ...utState,
      coins: utState.coins - card.marketPriceCoins,
      clubCardPool: [...utState.clubCardPool, card],
    });
    setToast(`${card.player.name} (${card.player.rating}) contratado para seu Ultimate Team!`);
  };

  const handleQuickSellCard = (card: UtPlayerCard) => {
    if (utState.activeCardIds.includes(card.id) || utState.clubCardPool.length <= 11) {
      setToast('Retire o atleta dos 11 titulares antes de vender.');
      return;
    }
    onUpdateUtState({
      ...utState,
      coins: utState.coins + card.quickSellCoins,
      clubCardPool: utState.clubCardPool.filter((c) => c.id !== card.id),
    });
    setToast(`Venda rápida concluída: +${card.quickSellCoins.toLocaleString('pt-BR')} UT Coins.`);
  };

  const handleSubmitDme = (dmeId: string) => {
    const dme = UT_DME_CHALLENGES.find((d) => d.id === dmeId);
    if (!dme || utState.completedDmeIds.includes(dmeId)) return;
    const eligible = benchCards.filter((c) => c.player.rating >= dme.minSquadOvr);
    if (eligible.length < dme.requiredCards) {
      setToast(
        `Precisa de ${dme.requiredCards} cartas no banco com OVR ${dme.minSquadOvr}+ (você tem ${eligible.length}).`
      );
      return;
    }
    const burnIds = new Set(eligible.slice(0, dme.requiredCards).map((c) => c.id));
    onUpdateUtState({
      ...utState,
      coins: utState.coins + dme.rewardCoins,
      clubCardPool: utState.clubCardPool.filter((c) => !burnIds.has(c.id)),
      completedDmeIds: [...utState.completedDmeIds, dmeId],
    });
    setToast(`DME "${dme.title}" concluído! ${dme.rewardLabel} creditados!`);
  };

  const handlePlayUtMatch = (simulationMode = false) => {
    const utBaseClub = CLUBS_BY_ID['flamengo'] ?? CLUBS[0];
    const utClub = {
      ...utBaseClub,
      id: 'ut_user_club',
      name: utState.clubName,
      shortName: utState.clubName.slice(0, 3).toUpperCase(),
      stadium: 'Arena Mundial 26',
    };
    const chemBoost = Math.round(chemistry / 11); // 0..3 boost on matchday
    const customHomeSquad: SquadPlayer[] = [...starters, ...benchCards.slice(0, 7)].map((c) => ({
      ...c.player,
      rating: Math.min(99, c.player.rating + chemBoost),
      pace: Math.min(99, c.player.pace + chemBoost),
      shooting: Math.min(99, c.player.shooting + chemBoost),
      passing: Math.min(99, c.player.passing + chemBoost),
    }));

    const comp = COMPETITIONS_BY_ID['world_club_world_cup'] ?? COMPETITIONS_BY_ID['brasileirao_a'];
    onStartMatch({
      homeClub: utClub,
      awayClub: opponentClub,
      competition: comp,
      lighting: 'night',
      halfDurationSeconds: 75,
      homeTactics: {
        ...DEFAULT_TACTICS,
        formation: utState.formation,
      },
      homeKit: 'home',
      awayKit: 'away',
      broadcastStyle: 'premiere',
      enableCeremony: true,
      customHomeSquad,
      userSide: 'home',
      simulationMode,
      simSpeed: simulationMode ? 2 : 1,
      sourceMode: 'ultimate_team' as MatchConfig['sourceMode'],
    });
  };

  return (
    <div className="min-h-screen bg-[#060b09] text-slate-100 flex flex-col">
      {/* Top UT Header */}
      <header className="sticky top-0 z-30 bg-[#08100d]/95 border-b border-white/10 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar
            </button>
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-widest text-amber-300">
                MUNDIAL 26 · FUTEBOL 3D
              </div>
              <h1 className="font-display font-black italic text-2xl sm:text-3xl leading-none text-white">
                ULTIMATE TEAM <span className="text-emerald-400">26</span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="px-3 py-1.5 rounded-lg bg-[#0d1713] border border-amber-400/40 flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="font-mono-tabular font-black text-amber-300">
                {utState.coins.toLocaleString('pt-BR')}
              </span>
              <span className="text-[10px] text-slate-400">UT Coins</span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-[#0d1713] border border-emerald-400/40 font-mono-tabular font-bold">
              OVR <span className="text-emerald-300">{teamOvr}</span> · Química{' '}
              <span className="text-sky-300">{chemistry}/33</span>
            </div>
          </div>
        </div>

        {/* Multi-Platform Control Profile Bar (Console / PC / Celular / Tablet) */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-400 mr-1">
              Plataforma &amp; Botões:
            </span>
            {DEVICE_META.map((dm) => {
              const Icon = dm.icon;
              const active = deviceProfile === dm.id;
              return (
                <button
                  key={dm.id}
                  type="button"
                  onClick={() => onChangeDeviceProfile(dm.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold cursor-pointer transition-colors ${
                    active
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 border-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{dm.label}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-emerald-300 font-semibold">
            <span>
              {deviceProfile === 'console'
                ? `${consoleProduct ? `${consoleProduct.name}: ` : ''}${consoleScheme.pass} Passar · ${consoleScheme.shoot} Chutar · ${consoleScheme.through} Lançar · ${consoleScheme.sprint} Correr · Radar & Vibração Ativos`
                : DEVICE_META.find((d) => d.id === deviceProfile)?.shortHint}
            </span>
            {onOpenConsoleStore && (
              <button
                type="button"
                onClick={onOpenConsoleStore}
                className="px-2.5 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                {consoleProduct ? `${consoleProduct.name} · Loja` : 'Comprar Console'}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Tabs Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['squad', 'Elenco & Química', Users],
                ['packs', 'Loja de Pacotes', Package],
                ['market', 'Mercado UT', ShoppingBag],
                ['dme', 'DME & Desafios', Award],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                  tab === id
                    ? 'bg-amber-400 text-slate-950 shadow-lg'
                    : 'bg-[#0d1612] border border-white/10 text-slate-200 hover:border-amber-400/40'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={opponentId}
              onChange={(e) => setOpponentId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0d1612] border border-white/15 text-xs font-semibold text-white"
            >
              {worldOpponents.map((c) => (
                <option key={c.id} value={c.id}>
                  Rival UT: {c.name} ({c.rating.ovr})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handlePlayUtMatch(false)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer shadow-lg whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              Jogar Partida UT (+Coins)
            </button>
          </div>
        </div>

        {toast && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs font-bold text-emerald-200 flex items-center justify-between gap-2">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-emerald-300 hover:text-white cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {/* TAB 1: SQUAD & CHEMISTRY */}
        {tab === 'squad' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-[#0b1410] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                    11 Titulares · Formação
                  </span>
                  <select
                    value={utState.formation}
                    onChange={(e) =>
                      onUpdateUtState({ ...utState, formation: e.target.value as FormationId })
                    }
                    className="px-2.5 py-1 rounded bg-[#060b09] border border-white/15 text-xs font-bold text-white"
                  >
                    {FORMATIONS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onUpdateUtState({
                      ...utState,
                      activeCardIds: autoPickBestUtStarters(utState.clubCardPool),
                    });
                    setToast('Melhor escalação automática aplicada!');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-xs font-bold text-sky-200 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Auto-Escalar Melhor Time
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {starters.map((card) => {
                  const meta = UT_RARITY_META[card.rarity];
                  const isSelected = selectedSwapStarterId === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() =>
                        setSelectedSwapStarterId(isSelected ? null : card.id)
                      }
                      className={`p-3 rounded-xl bg-gradient-to-b ${meta.bg} border-2 text-left cursor-pointer transition-transform active:scale-95 ${
                        isSelected
                          ? 'border-emerald-400 ring-2 ring-emerald-400/50 scale-[1.02]'
                          : `${meta.border} hover:brightness-110`
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <div className={`font-display font-black text-2xl leading-none ${meta.text}`}>
                            {card.player.rating}
                          </div>
                          <div className="text-[10px] font-extrabold text-white/85">
                            {card.player.position}
                          </div>
                        </div>
                        <ClubCrest club={CLUBS_BY_ID[card.clubId] ?? opponentClub} size={22} />
                      </div>
                      <div className="mt-2 font-bold text-xs text-white truncate">
                        {card.player.name}
                      </div>
                      <div className="text-[10px] text-white/70 truncate">
                        {card.clubShortName} · {card.nationality}
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-1 text-[9px] font-mono-tabular text-white/85 bg-black/30 rounded p-1">
                        <span>RIT {card.player.pace}</span>
                        <span>CHU {card.player.shooting}</span>
                        <span>PAS {card.player.passing}</span>
                        <span>DRI {card.player.dribbling ?? card.player.rating}</span>
                        <span>DEF {card.player.defending ?? 50}</span>
                        <span>FIS {card.player.physical ?? 72}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Bench & Swap Pool */}
            <div className="lg:col-span-4 bg-[#0b1410] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  Clube &amp; Banco ({benchCards.length})
                </h2>
                {selectedSwapStarterId && (
                  <span className="text-[10px] text-emerald-300 font-bold">
                    Escolha um reserva para trocar
                  </span>
                )}
              </div>

              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {benchCards.map((card) => {
                  const meta = UT_RARITY_META[card.rarity];
                  return (
                    <div
                      key={card.id}
                      className="p-2.5 rounded-xl bg-[#070c0a] border border-white/10 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`font-mono-tabular font-black text-sm ${meta.text}`}>
                            {card.player.rating}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400">
                            {card.player.position}
                          </span>
                          <span className="text-xs font-bold text-white truncate">
                            {card.player.name}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {meta.label} · {card.clubShortName}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {selectedSwapStarterId && (
                          <button
                            type="button"
                            onClick={() => handleSwapWithBench(card.id)}
                            className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-extrabold text-[10px] cursor-pointer"
                          >
                            Escalar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleQuickSellCard(card)}
                          className="px-2 py-1 rounded bg-white/8 hover:bg-rose-500/25 text-[10px] font-bold text-amber-300 cursor-pointer"
                          title="Venda rápida"
                        >
                          +{card.quickSellCoins}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PACKS STORE + WALKOUT REVEAL */}
        {tab === 'packs' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {UT_PACK_CONFIGS.map((pk) => (
                <div
                  key={pk.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${pk.badgeColor}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Package className="w-7 h-7" />
                      <span className="text-xs font-mono-tabular font-black">
                        {pk.cardCount} Cartas
                      </span>
                    </div>
                    <h3 className="font-display font-black text-2xl text-white">{pk.name}</h3>
                    <p className="text-xs text-slate-200/85 leading-relaxed">{pk.desc}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenPack(pk.id)}
                    className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer flex items-center justify-center gap-2 shadow-lg"
                  >
                    <Sparkles className="w-4 h-4" />
                    Abrir · {pk.cost.toLocaleString('pt-BR')} Coins
                  </button>
                </div>
              ))}
            </div>

            {packResult && (
              <div className="rounded-2xl bg-[#09120e] border-2 border-amber-400/70 p-5 space-y-4 animate-fc-zoom">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-widest text-amber-300">
                      WALKOUT · {packResult.packName}
                    </div>
                    <h3 className="font-display font-black text-2xl text-white">
                      Cartas Sorteadas no Pacote!
                    </h3>
                  </div>
                  {packResult.duplicateCoins > 0 && (
                    <span className="px-3 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-xs font-bold text-amber-300">
                      Repetidos convertidos: +{packResult.duplicateCoins.toLocaleString('pt-BR')} Coins
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {packResult.pulled.map((card, idx) => {
                    const meta = UT_RARITY_META[card.rarity];
                    return (
                      <div
                        key={`${card.id}-${idx}`}
                        className={`p-4 rounded-xl bg-gradient-to-b ${meta.bg} border-2 ${meta.border} shadow-xl`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`font-display font-black text-3xl ${meta.text}`}>
                            {card.player.rating}
                          </span>
                          <span className="text-[10px] font-black px-2 py-0.5 rounded bg-black/45 text-white">
                            {meta.label}
                          </span>
                        </div>
                        <div className="mt-2 font-display font-bold text-xl text-white">
                          {card.player.name}
                        </div>
                        <div className="text-xs text-white/80">
                          {card.player.position} · {card.clubShortName} · {card.nationality}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MARKET */}
        {tab === 'market' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-white">
                Mercado de Transferências Ultimate Team
              </h2>
              <div className="flex gap-1.5">
                {(
                  [
                    ['all', 'Todos'],
                    ['icone_heroi', 'Ídolos & Heróis'],
                    ['ouro_totw', 'Ouro & TOTW'],
                  ] as const
                ).map(([fid, lbl]) => (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => setMarketFilter(fid)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      marketFilter === fid
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#0d1612] border border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {marketPool.map((card) => {
                const meta = UT_RARITY_META[card.rarity];
                return (
                  <div
                    key={card.id}
                    className="p-3.5 rounded-xl bg-[#0b1410] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`font-display font-black text-2xl ${meta.text}`}>
                          {card.player.rating}
                        </span>
                        <span className="text-xs font-bold text-white truncate">
                          {card.player.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {card.player.position} · {meta.label} · {card.clubShortName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleBuyMarketCard(card)}
                      className="px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {card.marketPriceCoins.toLocaleString('pt-BR')} Coins
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: DME & DESAFIOS */}
        {tab === 'dme' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {UT_DME_CHALLENGES.map((dme) => {
              const done = utState.completedDmeIds.includes(dme.id);
              return (
                <div
                  key={dme.id}
                  className="p-5 rounded-2xl bg-[#0b1410] border border-white/10 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-amber-300 uppercase">
                        {dme.rewardLabel}
                      </span>
                      {done && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                          Concluído
                        </span>
                      )}
                    </div>
                    <h3 className="font-display font-black text-2xl text-white">{dme.title}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{dme.description}</p>
                  </div>

                  <button
                    type="button"
                    disabled={done}
                    onClick={() => handleSubmitDme(dme.id)}
                    className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    {done ? 'Recompensa Resgatada' : 'Enviar Cartas do Banco & Resgatar'}
                  </button>
                </div>
              );
            })}

            <div className="md:col-span-2 p-5 rounded-2xl bg-[#0b1410] border border-emerald-400/30 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Trophy className="w-8 h-8 text-amber-400" />
                <div>
                  <div className="text-sm font-extrabold text-white">
                    Estatísticas do Seu Clube no Ultimate Team
                  </div>
                  <div className="text-xs text-slate-300 font-mono-tabular">
                    {utState.matchesPlayed} Partidas · {utState.wins} Vitórias · {utState.goalsScored} Gols ·
                    Cada vitória em campo rende +3.000 UT Coins!
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handlePlayUtMatch(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-amber-200 font-extrabold text-xs cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Simular ao Vivo (3D)
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
