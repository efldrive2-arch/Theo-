import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  Globe,
  Palette,
  Shield,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  CAREER_STRATEGIES,
} from '../data/careerUtils';
import {
  buildCustomClub,
  registerCustomClub,
} from '../data/brazilianFootball';
import { buildDefaultCustomClubAnthem } from '../data/clubCulture';
import {
  CareerStrategyId,
  Club,
  ClubColors,
  ContinentId,
  CustomClubAnthem,
  CustomCrestConfig,
  CustomKitCollection,
  CustomPlayerProfile,
  KitPattern,
  ShieldShape,
} from '../types/football';
import { ClubCrest } from './ClubCrest';
import { ClubKitCrestEditor } from './ClubKitCrestEditor';
import { CustomClubAnthemEditor } from './CustomClubAnthemEditor';
import { KitPreviewSvg } from './KitPreviewSvg';

interface ClubCreatorPanelProps {
  customPlayer: CustomPlayerProfile | null;
  initialManagerName: string;
  initialStrategy: CareerStrategyId;
  onCancel: () => void;
  onCreateAndStart: (params: {
    club: Club;
    managerName: string;
    strategy: CareerStrategyId;
    includeCustomPlayer: boolean;
  }) => void;
}

const BRAZIL_STATES: { code: string; name: string; defaultCity: string }[] = [
  { code: 'SP', name: 'São Paulo', defaultCity: 'São Paulo' },
  { code: 'RJ', name: 'Rio de Janeiro', defaultCity: 'Rio de Janeiro' },
  { code: 'MG', name: 'Minas Gerais', defaultCity: 'Belo Horizonte' },
  { code: 'RS', name: 'Rio Grande do Sul', defaultCity: 'Porto Alegre' },
  { code: 'PR', name: 'Paraná', defaultCity: 'Curitiba' },
  { code: 'SC', name: 'Santa Catarina', defaultCity: 'Florianópolis' },
  { code: 'BA', name: 'Bahia', defaultCity: 'Salvador' },
  { code: 'PE', name: 'Pernambuco', defaultCity: 'Recife' },
  { code: 'CE', name: 'Ceará', defaultCity: 'Fortaleza' },
  { code: 'GO', name: 'Goiás', defaultCity: 'Goiânia' },
  { code: 'PA', name: 'Pará', defaultCity: 'Belém' },
  { code: 'AM', name: 'Amazonas', defaultCity: 'Manaus' },
  { code: 'DF', name: 'Distrito Federal', defaultCity: 'Brasília' },
  { code: 'MT', name: 'Mato Grosso', defaultCity: 'Cuiabá' },
  { code: 'MS', name: 'Mato Grosso do Sul', defaultCity: 'Campo Grande' },
  { code: 'AL', name: 'Alagoas', defaultCity: 'Maceió' },
  { code: 'RN', name: 'Rio Grande do Norte', defaultCity: 'Natal' },
  { code: 'PB', name: 'Paraíba', defaultCity: 'João Pessoa' },
  { code: 'MA', name: 'Maranhão', defaultCity: 'São Luís' },
  { code: 'SE', name: 'Sergipe', defaultCity: 'Aracaju' },
  { code: 'PI', name: 'Piauí', defaultCity: 'Teresina' },
  { code: 'ES', name: 'Espírito Santo', defaultCity: 'Vitória' },
  { code: 'TO', name: 'Tocantins', defaultCity: 'Palmas' },
  { code: 'AC', name: 'Acre', defaultCity: 'Rio Branco' },
  { code: 'RO', name: 'Rondônia', defaultCity: 'Porto Velho' },
  { code: 'RR', name: 'Roraima', defaultCity: 'Boa Vista' },
  { code: 'AP', name: 'Amapá', defaultCity: 'Macapá' },
];

const WORLD_LEAGUE_PRESETS: {
  leagueId: string;
  leagueName: string;
  countryName: string;
  countryCode: string;
  continent: ContinentId;
  defaultCity: string;
}[] = [
  { leagueId: 'world_premier', leagueName: 'Premier League', countryName: 'Inglaterra', countryCode: 'ENG', continent: 'Europa', defaultCity: 'Londres' },
  { leagueId: 'world_laliga', leagueName: 'LaLiga EA Sports', countryName: 'Espanha', countryCode: 'ESP', continent: 'Europa', defaultCity: 'Madrid' },
  { leagueId: 'world_seriea', leagueName: 'Serie A Enilive', countryName: 'Itália', countryCode: 'ITA', continent: 'Europa', defaultCity: 'Milão' },
  { leagueId: 'world_bundesliga', leagueName: 'Bundesliga', countryName: 'Alemanha', countryCode: 'GER', continent: 'Europa', defaultCity: 'Berlim' },
  { leagueId: 'world_ligue1', leagueName: 'Ligue 1', countryName: 'França', countryCode: 'FRA', continent: 'Europa', defaultCity: 'Paris' },
  { leagueId: 'world_portugal', leagueName: 'Liga Portugal', countryName: 'Portugal', countryCode: 'POR', continent: 'Europa', defaultCity: 'Lisboa' },
  { leagueId: 'world_eredivisie', leagueName: 'Eredivisie', countryName: 'Países Baixos', countryCode: 'NED', continent: 'Europa', defaultCity: 'Amsterdã' },
  { leagueId: 'world_argentina', leagueName: 'Liga Profesional', countryName: 'Argentina', countryCode: 'ARG', continent: 'América do Sul', defaultCity: 'Buenos Aires' },
  { leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', countryName: 'Estados Unidos', countryCode: 'USA', continent: 'América do Norte', defaultCity: 'Miami' },
  { leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', countryName: 'Arábia Saudita', countryCode: 'KSA', continent: 'Ásia', defaultCity: 'Riade' },
];

const SHIELD_SHAPES: { id: ShieldShape; label: string }[] = [
  { id: 'shield', label: 'Clássico Moderno' },
  { id: 'crest', label: 'Coroa Real' },
  { id: 'classic', label: 'Tradicional' },
  { id: 'circle', label: 'Circular' },
  { id: 'diamond', label: 'Diamante' },
];

const KIT_PATTERNS: { id: KitPattern; label: string }[] = [
  { id: 'solid', label: 'Liso' },
  { id: 'stripes', label: 'Listras Verticais' },
  { id: 'hoops', label: 'Listras Horizontais' },
  { id: 'band', label: 'Faixa Central' },
  { id: 'sash', label: 'Faixa Diagonal' },
  { id: 'half', label: 'Meio a Meio' },
];

const COLOR_PALETTES: { name: string; colors: ClubColors }[] = [
  {
    name: 'Esmeralda & Ouro',
    colors: { primary: '#047857', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#047857', pattern: 'stripes', gkColor: '#1e293b' },
  },
  {
    name: 'Rubro-Negro',
    colors: { primary: '#b91c1c', secondary: '#111827', accent: '#facc15', shorts: '#111827', socks: '#b91c1c', pattern: 'hoops', gkColor: '#0284c7' },
  },
  {
    name: 'Celeste Real',
    colors: { primary: '#0369a1', secondary: '#ffffff', accent: '#fbbf24', shorts: '#ffffff', socks: '#0369a1', pattern: 'solid', gkColor: '#ea580c' },
  },
  {
    name: 'Aurinegro',
    colors: { primary: '#eab308', secondary: '#0f172a', accent: '#ffffff', shorts: '#0f172a', socks: '#eab308', pattern: 'sash', gkColor: '#dc2626' },
  },
  {
    name: 'Grená Imperial',
    colors: { primary: '#881337', secondary: '#38bdf8', accent: '#facc15', shorts: '#881337', socks: '#881337', pattern: 'half', gkColor: '#15803d' },
  },
  {
    name: 'Alvinegro',
    colors: { primary: '#111827', secondary: '#f8fafc', accent: '#10b981', shorts: '#111827', socks: '#f8fafc', pattern: 'band', gkColor: '#f59e0b' },
  },
];

const PROJECT_TIERS = [
  { id: 'raiz', label: 'Clube Raiz', ovr: 66, div: 'D' as const, desc: 'Subir divisões com orçamento inicial enxuto' },
  { id: 'emergente', label: 'Força Emergente', ovr: 73, div: 'B' as const, desc: 'Elenco competitivo para brigar pelo acesso' },
  { id: 'gigante', label: 'Gigante SAF', ovr: 81, div: 'A' as const, desc: 'Elenco estrelado e foco imediato em títulos' },
];

export const ClubCreatorPanel: React.FC<ClubCreatorPanelProps> = ({
  customPlayer,
  initialManagerName,
  initialStrategy,
  onCancel,
  onCreateAndStart,
}) => {
  const [name, setName] = useState('Nova Era Futebol Clube');
  const [shortName, setShortName] = useState('NEF');
  const [shortEdited, setShortEdited] = useState(false);

  const [regionMode, setRegionMode] = useState<'brasil' | 'internacional'>('brasil');
  const [stateCode, setStateCode] = useState('SP');
  const [city, setCity] = useState('São Paulo');
  const [nationalDivision, setNationalDivision] = useState<Club['nationalDivision']>('D');
  const [stateDivision, setStateDivision] = useState<1 | 2>(1);
  const [worldLeagueId, setWorldLeagueId] = useState('world_premier');

  const [stadium, setStadium] = useState('Arena Nova Era');
  const [capacity, setCapacity] = useState(32000);
  const [ovr, setOvr] = useState(73);

  const [shieldShape, setShieldShape] = useState<ShieldShape>('shield');
  const [colors, setColors] = useState<ClubColors>(COLOR_PALETTES[0].colors);
  const [customCrest, setCustomCrest] = useState<CustomCrestConfig | undefined>(undefined);
  const [customKits, setCustomKits] = useState<CustomKitCollection | undefined>(undefined);
  const [customAnthem, setCustomAnthem] = useState<CustomClubAnthem>(() =>
    buildDefaultCustomClubAnthem({
      name: 'Nova Era Futebol Clube',
      shortName: 'NEF',
      city: 'São Paulo',
      stadium: 'Arena Nova Era',
    })
  );
  const [anthemEdited, setAnthemEdited] = useState(false);
  const [showVisualStudio, setShowVisualStudio] = useState(false);

  const [managerName, setManagerName] = useState(initialManagerName || 'Técnico Mundial');
  const [strategy, setStrategy] = useState<CareerStrategyId>(initialStrategy);
  const [includeCustomPlayer, setIncludeCustomPlayer] = useState(Boolean(customPlayer));

  React.useEffect(() => {
    if (!anthemEdited) {
      setCustomAnthem((prev) =>
        buildDefaultCustomClubAnthem({
          name,
          shortName,
          city,
          stadium,
          styleId: prev.styleId,
        })
      );
    }
  }, [name, shortName, city, stadium, anthemEdited]);

  const selectedWorldLeague =
    WORLD_LEAGUE_PRESETS.find((l) => l.leagueId === worldLeagueId) ?? WORLD_LEAGUE_PRESETS[0];

  const handleNameChange = (val: string) => {
    setName(val);
    if (!shortEdited) {
      const words = val
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9\s]/g, '')
        .split(/\s+/)
        .filter(Boolean);
      if (words.length >= 3) {
        setShortName(`${words[0][0]}${words[1][0]}${words[2][0]}`.slice(0, 3));
      } else if (words.length === 2) {
        setShortName(`${words[0].slice(0, 2)}${words[1][0]}`.slice(0, 3));
      } else if (words.length === 1) {
        setShortName(words[0].slice(0, 3));
      }
    }
  };

  const previewClub = useMemo<Club>(
    () =>
      buildCustomClub({
        id: 'custom_club_preview',
        name,
        shortName,
        regionMode,
        state: stateCode,
        city,
        countryName: selectedWorldLeague.countryName,
        countryCode: selectedWorldLeague.countryCode,
        continent: selectedWorldLeague.continent,
        leagueId: selectedWorldLeague.leagueId,
        leagueName: selectedWorldLeague.leagueName,
        nationalDivision,
        stateDivision,
        stadium,
        capacity,
        ovr,
        shieldShape,
        colors,
        customCrest,
        customKits,
        customAnthem,
      }),
    [
      name,
      shortName,
      regionMode,
      stateCode,
      city,
      selectedWorldLeague,
      nationalDivision,
      stateDivision,
      stadium,
      capacity,
      ovr,
      shieldShape,
      colors,
      customCrest,
      customKits,
      customAnthem,
    ]
  );

  const handleSubmit = () => {
    const cleanedLyrics = customAnthem.lyrics.map((l) => l.trim()).filter(Boolean);
    const normalizedAnthem: CustomClubAnthem = {
      ...customAnthem,
      title: customAnthem.title.trim() || `Hino Oficial do ${name.trim() || 'Meu Clube'}`,
      chantName:
        customAnthem.chantName.trim() ||
        `Nação ${shortName.trim() || 'CLB'} · ${stadium.trim() || 'Arena'}`,
      lyrics:
        cleanedLyrics.length > 0
          ? cleanedLyrics
          : buildDefaultCustomClubAnthem({ name, shortName, city, stadium }).lyrics,
    };

    const built = buildCustomClub({
      name,
      shortName,
      regionMode,
      state: stateCode,
      city,
      countryName: selectedWorldLeague.countryName,
      countryCode: selectedWorldLeague.countryCode,
      continent: selectedWorldLeague.continent,
      leagueId: selectedWorldLeague.leagueId,
      leagueName: selectedWorldLeague.leagueName,
      nationalDivision,
      stateDivision,
      stadium,
      capacity,
      ovr,
      shieldShape,
      colors,
      customCrest,
      customKits,
      customAnthem: normalizedAnthem,
    });
    const saved = registerCustomClub(built, true);
    onCreateAndStart({
      club: saved,
      managerName,
      strategy,
      includeCustomPlayer,
    });
  };

  const estimatedBudget = useMemo(() => {
    const base = Math.max(12, Math.round((ovr - 58) * 3.8));
    return strategy === 'eficiencia_tatica' ? Math.round(base * 1.25) : base;
  }, [ovr, strategy]);

  return (
    <div className="min-h-screen bg-[#070b0e] text-slate-100 p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4 mb-6">
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar para Seleção de Clubes
          </button>
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-emerald-400 uppercase">
            <Shield className="w-4 h-4" />
            Fundação de Clube · Modo Carreira Mundial 26
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Club Identity, League, Stadium & Colors */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div>
                <h1 className="font-display font-extrabold text-3xl text-white">
                  Criar Seu Próprio Clube
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Defina nome, escudo, uniformes, estádio, liga inicial e força do elenco para começar do zero.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-8">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Nome do Clube
                  </label>
                  <input
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    maxLength={32}
                    placeholder="Ex: Atlético Nova Era FC"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Sigla (3–4 letras)
                  </label>
                  <input
                    value={shortName}
                    onChange={(e) => {
                      setShortEdited(true);
                      setShortName(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 4));
                    }}
                    maxLength={4}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-sm font-mono-tabular font-bold uppercase text-amber-300 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Region Mode Toggle */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRegionMode('brasil');
                      const st = BRAZIL_STATES.find((s) => s.code === stateCode);
                      if (st) setCity(st.defaultCity);
                    }}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                      regionMode === 'brasil'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    Futebol Brasileiro (Estaduais + Séries A–D)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegionMode('internacional');
                      setCity(selectedWorldLeague.defaultCity);
                    }}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                      regionMode === 'internacional'
                        ? 'bg-sky-400 text-slate-950 border-sky-300'
                        : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    Ligas Internacionais (Europa / Mundo)
                  </button>
                </div>

                {regionMode === 'brasil' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Estado (Estadual)
                      </label>
                      <select
                        value={stateCode}
                        onChange={(e) => {
                          const next = e.target.value;
                          setStateCode(next);
                          const st = BRAZIL_STATES.find((s) => s.code === next);
                          if (st) setCity(st.defaultCity);
                        }}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
                      >
                        {BRAZIL_STATES.map((st) => (
                          <option key={st.code} value={st.code}>
                            {st.name} ({st.code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Divisão Nacional
                      </label>
                      <select
                        value={nationalDivision ?? 'D'}
                        onChange={(e) => setNationalDivision(e.target.value as Club['nationalDivision'])}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
                      >
                        <option value="A">Brasileirão Série A</option>
                        <option value="B">Brasileirão Série B</option>
                        <option value="C">Brasileirão Série C</option>
                        <option value="D">Brasileirão Série D</option>
                        <option value="sem_divisao">Sem Divisão (Copa Nacional)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Divisão Estadual
                      </label>
                      <select
                        value={stateDivision}
                        onChange={(e) => setStateDivision(Number(e.target.value) as 1 | 2)}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
                      >
                        <option value={1}>1ª Divisão Estadual</option>
                        <option value={2}>2ª Divisão Estadual</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Liga Internacional
                      </label>
                      <select
                        value={worldLeagueId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setWorldLeagueId(nextId);
                          const found = WORLD_LEAGUE_PRESETS.find((l) => l.leagueId === nextId);
                          if (found) setCity(found.defaultCity);
                        }}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-sky-400"
                      >
                        {WORLD_LEAGUE_PRESETS.map((lg) => (
                          <option key={lg.leagueId} value={lg.leagueId}>
                            {lg.leagueName} ({lg.countryName})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Cidade Sede
                      </label>
                      <input
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        maxLength={28}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-sky-400"
                      />
                    </div>
                  </div>
                )}

                {/* Stadium & City */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  {regionMode === 'brasil' && (
                    <div className="sm:col-span-4">
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Cidade
                      </label>
                      <input
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        maxLength={26}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  )}
                  <div className={regionMode === 'brasil' ? 'sm:col-span-5' : 'sm:col-span-8'}>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                      Nome do Estádio
                    </label>
                    <input
                      value={stadium}
                      onChange={(e) => setStadium(e.target.value)}
                      maxLength={34}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className={regionMode === 'brasil' ? 'sm:col-span-3' : 'sm:col-span-4'}>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Capacidade
                    </label>
                    <input
                      type="number"
                      min={8000}
                      max={95000}
                      step={1000}
                      value={capacity}
                      onChange={(e) => setCapacity(Number(e.target.value) || 20000)}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-sm font-mono-tabular text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Crest & Kit Colors Studio */}
            <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                    <Palette className="w-4 h-4 text-amber-400" />
                    Escudo, Cores e Uniformes
                  </h2>
                  <span className="text-[11px] text-slate-400">
                    Manto titular, reserva e 3º alternativo gerados na hora
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowVisualStudio(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Editor Visual Avançado (Escudo &amp; 3 Mantos)
                </button>
              </div>

              {/* Quick Palettes */}
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Paletas Prontas</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {COLOR_PALETTES.map((pal) => (
                    <button
                      key={pal.name}
                      type="button"
                      onClick={() => {
                        setColors(pal.colors);
                        setCustomCrest((prev) =>
                          prev
                            ? {
                                ...prev,
                                primaryColor: pal.colors.primary,
                                secondaryColor: pal.colors.secondary,
                                accentColor: pal.colors.accent,
                              }
                            : prev
                        );
                        setCustomKits((prev) =>
                          prev?.home ? { ...prev, home: { ...prev.home, ...pal.colors } } : prev
                        );
                      }}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#080e11] hover:bg-[#111c22] border border-white/10 text-left cursor-pointer transition-colors"
                    >
                      <span
                        className="w-4 h-4 rounded-sm border border-white/25 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${pal.colors.primary} 50%, ${pal.colors.secondary} 50%)`,
                        }}
                      />
                      <span className="text-[11px] font-semibold text-slate-200 truncate">
                        {pal.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Shield Shape + Kit Pattern */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2">Formato do Escudo</div>
                  <div className="flex flex-wrap gap-1.5">
                    {SHIELD_SHAPES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setShieldShape(s.id);
                          setCustomCrest((prev) => (prev ? { ...prev, shape: s.id } : prev));
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                          shieldShape === s.id
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2">Desenho do Uniforme</div>
                  <div className="flex flex-wrap gap-1.5">
                    {KIT_PATTERNS.map((pt) => (
                      <button
                        key={pt.id}
                        type="button"
                        onClick={() => {
                          setColors((prev) => ({ ...prev, pattern: pt.id }));
                          setCustomKits((prev) =>
                            prev?.home ? { ...prev, home: { ...prev.home, pattern: pt.id } } : prev
                          );
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                          colors.pattern === pt.id
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-[#080e11] text-slate-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        {pt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Color Pickers */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {(
                  [
                    ['primary', 'Principal'],
                    ['secondary', 'Secundária'],
                    ['accent', 'Detalhe'],
                    ['shorts', 'Calção'],
                    ['socks', 'Meião'],
                    ['gkColor', 'Goleiro'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex flex-col items-center gap-1.5 p-2 rounded-lg bg-[#080e11] border border-white/10 cursor-pointer"
                  >
                    <input
                      type="color"
                      value={colors[key]}
                      onChange={(e) => {
                        const val = e.target.value;
                        setColors((prev) => ({ ...prev, [key]: val }));
                        setCustomKits((prev) =>
                          prev?.home ? { ...prev, home: { ...prev.home, [key]: val } } : prev
                        );
                        if (key === 'primary' || key === 'secondary' || key === 'accent') {
                          const crestKey =
                            key === 'primary'
                              ? 'primaryColor'
                              : key === 'secondary'
                              ? 'secondaryColor'
                              : 'accentColor';
                          setCustomCrest((prev) => (prev ? { ...prev, [crestKey]: val } : prev));
                        }
                      }}
                      className="w-8 h-8 rounded border-0 bg-transparent cursor-pointer"
                    />
                    <span className="text-[10px] font-semibold text-slate-300">{label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Custom Club Anthem Composer */}
            <CustomClubAnthemEditor
              clubName={name}
              shortName={shortName}
              city={city}
              stadium={stadium}
              value={customAnthem}
              onChange={(next) => {
                setAnthemEdited(true);
                setCustomAnthem(next);
              }}
            />

            {/* Club Strength & Squad OVR */}
            <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-400" />
                  Força Inicial do Elenco (OVR {ovr})
                </h2>
                <span className="text-xs font-mono-tabular font-bold text-amber-300">
                  Verba Inicial: R$ {estimatedBudget}M
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {PROJECT_TIERS.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      setOvr(tier.ovr);
                      if (regionMode === 'brasil') setNationalDivision(tier.div);
                    }}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                      Math.abs(ovr - tier.ovr) <= 2
                        ? 'bg-emerald-500/15 border-emerald-400 text-white'
                        : 'bg-[#080e11] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold">{tier.label}</span>
                      <span className="font-mono-tabular text-xs font-black text-amber-400">
                        OVR {tier.ovr}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">{tier.desc}</div>
                  </button>
                ))}
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
                  <span>Ajuste Fino de Força do Elenco</span>
                  <span className="font-mono-tabular font-bold text-emerald-300">OVR {ovr}</span>
                </div>
                <input
                  type="range"
                  min={62}
                  max={86}
                  value={ovr}
                  onChange={(e) => setOvr(Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Live Preview + Manager + Strategy + Submit */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-3.5 pb-3 border-b border-white/10">
                <ClubCrest club={previewClub} size={62} />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    {previewClub.countryName} · {previewClub.leagueName}
                  </div>
                  <div className="font-display font-extrabold text-2xl text-white truncate">
                    {previewClub.name}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {previewClub.city} · {previewClub.stadium} ({previewClub.capacity.toLocaleString('pt-BR')})
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 p-3 rounded-lg bg-[#080e11] border border-white/10">
                <div className="flex flex-col items-center justify-center py-2 rounded bg-white/[0.03]">
                  <ClubCrest club={previewClub} size={46} />
                  <span className="text-[10px] font-semibold text-slate-300 mt-1.5">Escudo</span>
                </div>
                <div className="flex flex-col items-center justify-center py-2 rounded bg-white/[0.03]">
                  <KitPreviewSvg club={{ ...previewClub, kitHomeUrl: '' }} kitChoice="home" size="sm" />
                  <span className="text-[10px] font-semibold text-slate-300 mt-1">Titular (1)</span>
                </div>
                <div className="flex flex-col items-center justify-center py-2 rounded bg-white/[0.03]">
                  <KitPreviewSvg club={{ ...previewClub, kitAwayUrl: '' }} kitChoice="away" size="sm" />
                  <span className="text-[10px] font-semibold text-slate-300 mt-1">Reserva (2)</span>
                </div>
                <div className="flex flex-col items-center justify-center py-2 rounded bg-white/[0.03]">
                  <KitPreviewSvg club={previewClub} kitChoice="third" size="sm" />
                  <span className="text-[10px] font-semibold text-slate-300 mt-1">3º Alt.</span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  ['OVR', previewClub.rating.ovr, 'text-amber-400'],
                  ['ATA', previewClub.rating.att, 'text-emerald-300'],
                  ['MEI', previewClub.rating.mid, 'text-sky-300'],
                  ['DEF', previewClub.rating.def, 'text-slate-200'],
                ].map(([label, val, color]) => (
                  <div key={String(label)} className="p-2 rounded-lg bg-[#080e11] border border-white/10">
                    <div className="text-[10px] font-bold text-slate-400">{label}</div>
                    <div className={`font-mono-tabular font-black text-base ${color}`}>{val}</div>
                  </div>
                ))}
              </div>

              {customPlayer && (
                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-500/10 border border-emerald-400/35 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCustomPlayer}
                    onChange={(e) => setIncludeCustomPlayer(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-emerald-500 cursor-pointer"
                  />
                  <div className="text-xs text-emerald-100 leading-snug">
                    <div className="font-bold flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 text-emerald-300" />
                      Incluir seu craque #{customPlayer.number} {customPlayer.name}
                    </div>
                    <div className="text-[11px] text-emerald-300/80 mt-0.5">
                      Entra como estrela titular do elenco fundado.
                    </div>
                  </div>
                </label>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Nome do Técnico
                </label>
                <input
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  maxLength={28}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Estratégia de Longo Prazo
                </label>
                <div className="space-y-2">
                  {CAREER_STRATEGIES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStrategy(st.id)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        strategy === st.id
                          ? 'bg-emerald-500/15 border-emerald-400'
                          : 'bg-[#090f12] border-white/8 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-bold text-white">{st.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{st.subtitle}</div>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSubmit}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                Fundar Clube e Iniciar Carreira
                <Check className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {showVisualStudio && (
        <ClubKitCrestEditor
          initialClub={previewClub}
          mode="modal"
          onSave={(_, record) => {
            if (record.shortName) {
              setShortEdited(true);
              setShortName(record.shortName);
            }
            setShieldShape(record.shieldShape);
            setColors(record.colors);
            setCustomCrest(record.customCrest);
            setCustomKits(record.customKits);
            if (record.customAnthem) {
              setAnthemEdited(true);
              setCustomAnthem(record.customAnthem);
            }
            setShowVisualStudio(false);
          }}
          onClose={() => setShowVisualStudio(false)}
        />
      )}
    </div>
  );
};
