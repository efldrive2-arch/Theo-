import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Flame,
  Gamepad2,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import { CLUBS, CLUBS_BY_ID } from '../data/brazilianFootball';
import { STATE_TERRITORIES_LORE } from '../data/stateTerritoriesLore';
import { audioSynth } from '../engine/audioSynth';
import { Club } from '../types/football';
import { ClubCrest } from './ClubCrest';

interface FootballArcadePanelProps {
  favoriteClub?: Club;
  onPlayDerbyMatch: (homeClub: Club, rivalClub: Club) => void;
}

type ArcadeGameTab = 'quiz' | 'trunfo' | 'roleta';

interface ArcadeStats {
  quizBestScore: number;
  quizBestStreak: number;
  trunfoWins: number;
  derbiesSpun: number;
}

interface QuizQuestion {
  id: string;
  tag: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  fact: string;
  clubBadge?: Club;
}

interface DerbySpinItem {
  id: string;
  name: string;
  homeClub: Club;
  awayClub: Club;
  city: string;
  stadium: string;
  establishedYear?: number;
  lore: string;
}

type TrunfoStatKey = 'ovr' | 'att' | 'mid' | 'def' | 'capacity';

const ARCADE_STORAGE_KEY = 'fsm_br_arcade_stats_v1';

const TRUNFO_STATS: Array<{ key: TrunfoStatKey; label: string; unit?: string }> = [
  { key: 'ovr', label: 'Overall' },
  { key: 'att', label: 'Ataque' },
  { key: 'mid', label: 'Meio-Campo' },
  { key: 'def', label: 'Defesa' },
  { key: 'capacity', label: 'Estádio', unit: ' lug.' },
];

function loadArcadeStats(): ArcadeStats {
  try {
    const raw = localStorage.getItem(ARCADE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ArcadeStats>;
      return {
        quizBestScore: parsed.quizBestScore ?? 0,
        quizBestStreak: parsed.quizBestStreak ?? 0,
        trunfoWins: parsed.trunfoWins ?? 0,
        derbiesSpun: parsed.derbiesSpun ?? 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { quizBestScore: 0, quizBestStreak: 0, trunfoWins: 0, derbiesSpun: 0 };
}

function saveArcadeStats(stats: ArcadeStats) {
  try {
    localStorage.setItem(ARCADE_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

function shuffle<T>(arr: T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getClubStatValue(club: Club, key: TrunfoStatKey): number {
  if (key === 'ovr') return club.rating.ovr;
  if (key === 'att') return club.rating.att;
  if (key === 'mid') return club.rating.mid;
  if (key === 'def') return club.rating.def;
  return club.capacity || 15000;
}

function formatClubStat(club: Club, key: TrunfoStatKey): string {
  const val = getClubStatValue(club, key);
  if (key === 'capacity') return val.toLocaleString('pt-BR');
  return String(val);
}

function buildBrazilianDerbies(): DerbySpinItem[] {
  const list: DerbySpinItem[] = [];
  const seen = new Set<string>();
  for (const territory of Object.values(STATE_TERRITORIES_LORE)) {
    for (const r of territory.rivalries) {
      const aId = r.clubAId === 'athleticopr' ? 'atleticopr' : r.clubAId;
      const bId = r.clubBId === 'athleticopr' ? 'atleticopr' : r.clubBId;
      const home = CLUBS_BY_ID[r.clubAId] ?? CLUBS_BY_ID[aId];
      const away = CLUBS_BY_ID[r.clubBId] ?? CLUBS_BY_ID[bId];
      if (!home || !away || seen.has(r.id)) continue;
      seen.add(r.id);
      list.push({
        id: r.id,
        name: r.name,
        homeClub: home,
        awayClub: away,
        city: r.city,
        stadium: r.epicenterStadium,
        establishedYear: r.establishedYear,
        lore: r.lore,
      });
    }
  }
  // Ensure iconic São Paulo classics are also in the roulette
  const extras: Array<[string, string, string, string, string, number, string]> = [
    [
      'majestoso-sp',
      'Majestoso',
      'saopaulo',
      'corinthians',
      'São Paulo',
      1930,
      'Um dos maiores clássicos do futebol brasileiro, sempre decidido com arquibancadas lotadas na capital paulista.',
    ],
    [
      'choque-rei-sp',
      'Choque-Rei',
      'palmeiras',
      'saopaulo',
      'São Paulo',
      1930,
      'Gigantes paulistas em duelos marcados por grandes finais estaduais, nacionais e continentais.',
    ],
    [
      'alvinegro-sp',
      'Clássico Alvinegro',
      'corinthians',
      'santos',
      'São Paulo / Santos',
      1913,
      'Rivalidade centenária entre duas das camisas mais históricas do Brasil.',
    ],
  ];
  for (const [id, name, a, b, city, year, lore] of extras) {
    const home = CLUBS_BY_ID[a];
    const away = CLUBS_BY_ID[b];
    if (home && away && !seen.has(id)) {
      list.push({
        id,
        name,
        homeClub: home,
        awayClub: away,
        city,
        stadium: `${home.stadium} / ${away.stadium}`,
        establishedYear: year,
        lore,
      });
    }
  }
  return list;
}

function buildQuizDeck(derbies: DerbySpinItem[]): QuizQuestion[] {
  const realClubs = CLUBS.filter((c) => !c.isWorldClub && !c.isNationalTeam && c.stadium && c.city);
  const questions: QuizQuestion[] = [];

  // 1) Derby trivia from real STATE_TERRITORIES_LORE
  for (const d of shuffle(derbies).slice(0, 10)) {
    const distractors = shuffle(
      derbies.filter((other) => other.name !== d.name).map((o) => o.name)
    ).slice(0, 3);
    const options = shuffle([d.name, ...distractors]);
    questions.push({
      id: `q-derby-${d.id}`,
      tag: 'Clássico Brasileiro',
      prompt: `Como é conhecido o clássico disputado entre ${d.homeClub.name} e ${d.awayClub.name}?`,
      options,
      correctIndex: options.indexOf(d.name),
      fact: d.establishedYear
        ? `${d.name} (${d.city}) é disputado desde ${d.establishedYear}. ${d.lore}`
        : `${d.name} (${d.city}). ${d.lore}`,
      clubBadge: d.homeClub,
    });
  }

  // 2) Stadium trivia
  for (const club of shuffle(realClubs.filter((c) => c.rating.ovr >= 70)).slice(0, 10)) {
    const distractors = shuffle(
      realClubs.filter((c) => c.id !== club.id && c.stadium !== club.stadium).map((c) => c.stadium)
    ).slice(0, 3);
    if (distractors.length < 3) continue;
    const options = shuffle([club.stadium, ...distractors]);
    questions.push({
      id: `q-stad-${club.id}`,
      tag: 'Estádios do Brasil',
      prompt: `Qual é o estádio oficial onde o ${club.name} (${club.state}) manda seus jogos?`,
      options,
      correctIndex: options.indexOf(club.stadium),
      fact: `O ${club.stadium} fica em ${club.city}/${club.state} e tem capacidade para ${club.capacity.toLocaleString('pt-BR')} torcedores.`,
      clubBadge: club,
    });
  }

  // 3) State/City origin trivia
  for (const club of shuffle(realClubs.filter((c) => c.rating.ovr >= 66)).slice(0, 8)) {
    const distractors = shuffle(
      Array.from(new Set(realClubs.filter((c) => c.state !== club.state).map((c) => c.state)))
    ).slice(0, 3);
    if (distractors.length < 3) continue;
    const options = shuffle([club.state, ...distractors]);
    questions.push({
      id: `q-state-${club.id}`,
      tag: 'Geografia da Bola',
      prompt: `O ${club.name} representa qual estado brasileiro no mapa nacional?`,
      options,
      correctIndex: options.indexOf(club.state),
      fact: `${club.name} é de ${club.city} (${club.state}) e manda partidas no ${club.stadium}.`,
      clubBadge: club,
    });
  }

  return shuffle(questions);
}

export const FootballArcadePanel: React.FC<FootballArcadePanelProps> = ({
  favoriteClub,
  onPlayDerbyMatch,
}) => {
  const [activeTab, setActiveTab] = useState<ArcadeGameTab>('quiz');
  const [stats, setStats] = useState<ArcadeStats>(() => loadArcadeStats());

  const derbies = useMemo(() => buildBrazilianDerbies(), []);
  const playableClubs = useMemo(
    () => CLUBS.filter((c) => !c.isWorldClub && !c.isNationalTeam && c.rating.ovr >= 68),
    []
  );

  // --- QUIZ STATE ---
  const [quizDeck, setQuizDeck] = useState<QuizQuestion[]>(() => buildQuizDeck(derbies));
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizLives, setQuizLives] = useState(3);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizFinished, setQuizFinished] = useState(false);

  // --- SUPER TRUNFO STATE ---
  const [trunfoRound, setTrunfoRound] = useState(1);
  const [trunfoUserScore, setTrunfoUserScore] = useState(0);
  const [trunfoCpuScore, setTrunfoCpuScore] = useState(0);
  const [trunfoUserClub, setTrunfoUserClub] = useState<Club>(
    () => favoriteClub ?? playableClubs[0] ?? CLUBS[0]
  );
  const [trunfoCpuClub, setTrunfoCpuClub] = useState<Club>(() => {
    const others = playableClubs.filter((c) => c.id !== (favoriteClub?.id ?? CLUBS[0].id));
    return others[Math.floor(Math.random() * others.length)] ?? CLUBS[1];
  });
  const [trunfoChosenStat, setTrunfoChosenStat] = useState<TrunfoStatKey | null>(null);
  const [trunfoRoundResult, setTrunfoRoundResult] = useState<'win' | 'draw' | 'loss' | null>(null);
  const [trunfoMatchOver, setTrunfoMatchOver] = useState(false);

  // --- ROULETTE STATE ---
  const [rouletteIdx, setRouletteIdx] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spunDerby, setSpunDerby] = useState<DerbySpinItem | null>(() => derbies[0] ?? null);
  const spinIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinIntervalRef.current) window.clearInterval(spinIntervalRef.current);
    };
  }, []);

  const updateStats = (updater: (prev: ArcadeStats) => ArcadeStats) => {
    setStats((prev) => {
      const next = updater(prev);
      saveArcadeStats(next);
      return next;
    });
  };

  // QUIZ handlers
  const currentQ = quizDeck[quizIdx];

  const handleAnswerQuiz = (idx: number) => {
    if (selectedOption !== null || !currentQ || quizFinished) return;
    setSelectedOption(idx);
    const isCorrect = idx === currentQ.correctIndex;
    if (isCorrect) {
      const nextStreak = quizStreak + 1;
      const mult = nextStreak >= 5 ? 3 : nextStreak >= 3 ? 2 : 1;
      const nextScore = quizScore + 100 * mult;
      setQuizStreak(nextStreak);
      setQuizScore(nextScore);
      audioSynth.playBoardApplause('polite');
      updateStats((prev) => ({
        ...prev,
        quizBestScore: Math.max(prev.quizBestScore, nextScore),
        quizBestStreak: Math.max(prev.quizBestStreak, nextStreak),
      }));
    } else {
      const nextLives = quizLives - 1;
      setQuizStreak(0);
      setQuizLives(nextLives);
      audioSynth.playPressMurmurReaction('tense');
      if (nextLives <= 0) {
        setQuizFinished(true);
      }
    }
  };

  const handleNextQuestion = () => {
    if (quizFinished) return;
    setSelectedOption(null);
    if (quizIdx + 1 >= quizDeck.length) {
      setQuizFinished(true);
    } else {
      setQuizIdx((i) => i + 1);
    }
  };

  const handleRestartQuiz = () => {
    setQuizDeck(buildQuizDeck(derbies));
    setQuizIdx(0);
    setQuizScore(0);
    setQuizStreak(0);
    setQuizLives(3);
    setSelectedOption(null);
    setQuizFinished(false);
  };

  // TRUNFO handlers
  const dealTrunfoPair = () => {
    const pool = shuffle(playableClubs);
    const userC = pool[0] ?? CLUBS[0];
    const cpuC = pool.find((c) => c.id !== userC.id) ?? CLUBS[1];
    setTrunfoUserClub(userC);
    setTrunfoCpuClub(cpuC);
    setTrunfoChosenStat(null);
    setTrunfoRoundResult(null);
  };

  const handlePickTrunfoStat = (key: TrunfoStatKey) => {
    if (trunfoChosenStat !== null || trunfoMatchOver) return;
    setTrunfoChosenStat(key);
    const uVal = getClubStatValue(trunfoUserClub, key);
    const cVal = getClubStatValue(trunfoCpuClub, key);
    let outcome: 'win' | 'draw' | 'loss' = 'draw';
    if (uVal > cVal) {
      outcome = 'win';
      const nextU = trunfoUserScore + 1;
      setTrunfoUserScore(nextU);
      audioSynth.playBoardApplause('enthusiastic');
      if (trunfoRound >= 5 || nextU >= 3) {
        setTrunfoMatchOver(true);
        updateStats((prev) => ({ ...prev, trunfoWins: prev.trunfoWins + 1 }));
      }
    } else if (uVal < cVal) {
      outcome = 'loss';
      const nextC = trunfoCpuScore + 1;
      setTrunfoCpuScore(nextC);
      audioSynth.playPressMurmurReaction('tense');
      if (trunfoRound >= 5 || nextC >= 3) {
        setTrunfoMatchOver(true);
      }
    } else {
      audioSynth.playMicPowerOn();
      if (trunfoRound >= 5) {
        setTrunfoMatchOver(true);
      }
    }
    setTrunfoRoundResult(outcome);
  };

  const handleNextTrunfoRound = () => {
    if (trunfoMatchOver) {
      setTrunfoRound(1);
      setTrunfoUserScore(0);
      setTrunfoCpuScore(0);
      setTrunfoMatchOver(false);
    } else {
      setTrunfoRound((r) => r + 1);
    }
    dealTrunfoPair();
  };

  // ROULETTE handler
  const handleSpinRoulette = () => {
    if (isSpinning || derbies.length === 0) return;
    setIsSpinning(true);
    let ticks = 0;
    const totalTicks = 18 + Math.floor(Math.random() * 8);
    let idx = rouletteIdx;
    if (spinIntervalRef.current) window.clearInterval(spinIntervalRef.current);
    spinIntervalRef.current = window.setInterval(() => {
      idx = (idx + 1 + Math.floor(Math.random() * 2)) % derbies.length;
      setRouletteIdx(idx);
      setSpunDerby(derbies[idx]);
      audioSynth.playMicPowerOn();
      ticks++;
      if (ticks >= totalTicks) {
        if (spinIntervalRef.current) {
          window.clearInterval(spinIntervalRef.current);
          spinIntervalRef.current = null;
        }
        setIsSpinning(false);
        audioSynth.playCameraFlashBurst(3);
        updateStats((prev) => ({ ...prev, derbiesSpun: prev.derbiesSpun + 1 }));
      }
    }, 85);
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header & Record Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
            <Gamepad2 className="w-3.5 h-3.5" />
            Diversão &amp; Desafios do Futebol Brasileiro
          </span>
          <h2 className="font-display font-extrabold text-3xl text-white">
            Arcade dos Clássicos
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Teste seus conhecimentos no Quiz, bata rivais no Super Trunfo dos Clubes ou gire a Roleta de Clássicos para jogar em 3D agora.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="px-3 py-2 rounded-lg bg-[#0a1410] border border-white/10">
            <div className="text-[10px] text-slate-400">Recorde Quiz</div>
            <div className="font-mono-tabular font-extrabold text-amber-300">
              {stats.quizBestScore} pts
            </div>
          </div>
          <div className="px-3 py-2 rounded-lg bg-[#0a1410] border border-white/10">
            <div className="text-[10px] text-slate-400">Maior Sequência</div>
            <div className="font-mono-tabular font-extrabold text-emerald-300">
              {stats.quizBestStreak}x
            </div>
          </div>
          <div className="px-3 py-2 rounded-lg bg-[#0a1410] border border-white/10">
            <div className="text-[10px] text-slate-400">Vitórias Trunfo</div>
            <div className="font-mono-tabular font-extrabold text-sky-300">
              {stats.trunfoWins}
            </div>
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#0a1410] border border-white/10 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('quiz')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
            activeTab === 'quiz'
              ? 'bg-amber-400 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Quiz dos Clássicos
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('trunfo')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
            activeTab === 'trunfo'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Swords className="w-3.5 h-3.5" />
          Super Trunfo
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('roleta')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
            activeTab === 'roleta'
              ? 'bg-sky-400 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Dices className="w-3.5 h-3.5" />
          Roleta de Clássicos
        </button>
      </div>

      {/* MINI-GAME 1: QUIZ DOS CLÁSSICOS */}
      {activeTab === 'quiz' && (
        <div className="bg-[#0a1410] border border-white/10 rounded-2xl p-6 space-y-5 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs">
              <span className="px-2.5 py-1 rounded bg-amber-400/15 border border-amber-400/40 font-bold text-amber-300">
                Pontos: {quizScore}
              </span>
              <span className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-400/40 font-bold text-emerald-300">
                Sequência: {quizStreak} {quizStreak >= 5 ? '(x3)' : quizStreak >= 3 ? '(x2)' : ''}
              </span>
              <span className="px-2.5 py-1 rounded bg-rose-500/15 border border-rose-400/40 font-bold text-rose-300 flex items-center gap-1">
                Vidas: {Array.from({ length: 3 }).map((_, i) => (
                  <span
                    key={i}
                    className={`inline-block w-2.5 h-3.5 rounded-[2px] ${
                      i < quizLives ? 'bg-amber-400' : 'bg-slate-700'
                    }`}
                  />
                ))}
              </span>
            </div>
            <span className="text-xs font-mono-tabular text-slate-400">
              Pergunta {Math.min(quizIdx + 1, quizDeck.length)}/{quizDeck.length}
            </span>
          </div>

          {quizFinished ? (
            <div className="rounded-xl bg-[#060b09] border border-amber-400/35 p-8 text-center space-y-4">
              <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
              <div>
                <h3 className="font-display font-extrabold text-3xl text-white">
                  Fim de Desafio!
                </h3>
                <p className="text-sm text-slate-300 mt-1">
                  Você marcou <strong className="text-amber-300">{quizScore} pontos</strong> nesta rodada.
                  Seu recorde pessoal é <strong className="text-emerald-300">{stats.quizBestScore} pts</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRestartQuiz}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Jogar Novamente
              </button>
            </div>
          ) : currentQ ? (
            <div className="space-y-4">
              <div className="flex items-start gap-4 p-4 rounded-xl bg-[#060b09] border border-white/10">
                {currentQ.clubBadge && <ClubCrest club={currentQ.clubBadge} size={46} />}
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    {currentQ.tag}
                  </span>
                  <h3 className="font-display font-extrabold text-xl text-white mt-0.5 leading-snug">
                    {currentQ.prompt}
                  </h3>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentQ.options.map((opt, idx) => {
                  const answered = selectedOption !== null;
                  const isCorrect = idx === currentQ.correctIndex;
                  const isPicked = idx === selectedOption;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={answered}
                      onClick={() => handleAnswerQuiz(idx)}
                      className={`text-left px-4 py-3.5 rounded-xl border text-sm font-bold transition-colors cursor-pointer disabled:cursor-default ${
                        answered
                          ? isCorrect
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                            : isPicked
                            ? 'bg-rose-500/20 border-rose-400 text-rose-100'
                            : 'bg-[#060b09] border-white/5 text-slate-500'
                          : 'bg-[#060b09] border-white/12 hover:border-amber-400/60 hover:bg-amber-400/10 text-slate-100'
                      }`}
                    >
                      <span className="text-slate-500 mr-2 font-mono-tabular">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0d1914] border border-white/12 p-4">
                  <div className="text-xs text-slate-200 max-w-xl">
                    <span
                      className={`font-extrabold mr-1.5 ${
                        selectedOption === currentQ.correctIndex
                          ? 'text-emerald-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {selectedOption === currentQ.correctIndex ? 'Golaço! Acertou!' : 'Na trave!'}
                    </span>
                    {currentQ.fact}
                  </div>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer shrink-0"
                  >
                    Próxima Pergunta
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* MINI-GAME 2: SUPER TRUNFO DOS CLUBES */}
      {activeTab === 'trunfo' && (
        <div className="bg-[#0a1410] border border-white/10 rounded-2xl p-6 space-y-5 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs">
              <span className="px-3 py-1 rounded bg-white/5 border border-white/10 font-bold text-slate-200">
                Rodada {trunfoRound}/5 (Melhor de 5)
              </span>
              <span className="px-3 py-1 rounded bg-emerald-500/15 border border-emerald-400/35 font-mono-tabular font-extrabold text-emerald-300">
                Você {trunfoUserScore} x {trunfoCpuScore} Rival
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setTrunfoRound(1);
                setTrunfoUserScore(0);
                setTrunfoCpuScore(0);
                setTrunfoMatchOver(false);
                dealTrunfoPair();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reiniciar Duelo
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* User Card */}
            <div className="rounded-xl bg-[#060b09] border border-emerald-400/45 p-5 space-y-4">
              <div className="flex items-center gap-3">
                <ClubCrest club={trunfoUserClub} size={50} />
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Sua Carta
                  </div>
                  <div className="font-display font-extrabold text-2xl text-white">
                    {trunfoUserClub.name}
                  </div>
                  <div className="text-xs text-slate-400">
                    {trunfoUserClub.city} · {trunfoUserClub.state}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {TRUNFO_STATS.map((st) => {
                  const chosen = trunfoChosenStat === st.key;
                  return (
                    <button
                      key={st.key}
                      type="button"
                      disabled={trunfoChosenStat !== null || trunfoMatchOver}
                      onClick={() => handlePickTrunfoStat(st.key)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer disabled:cursor-default ${
                        chosen
                          ? trunfoRoundResult === 'win'
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : trunfoRoundResult === 'loss'
                            ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                            : 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#0b1511] border-white/10 hover:border-emerald-400/60 hover:bg-emerald-500/10 text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-amber-300" />
                        {st.label}
                      </span>
                      <span className="font-mono-tabular text-sm text-white">
                        {formatClubStat(trunfoUserClub, st.key)}
                        {st.unit ?? ''}
                      </span>
                    </button>
                  );
                })}
              </div>
              {trunfoChosenStat === null && (
                <p className="text-[11px] text-emerald-300/90 text-center font-semibold">
                  Clique no atributo mais forte para desafiar o adversário!
                </p>
              )}
            </div>

            {/* Opponent Card */}
            <div className="rounded-xl bg-[#060b09] border border-white/15 p-5 flex flex-col justify-between space-y-4">
              {trunfoChosenStat === null ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-10 space-y-3">
                  <Shield className="w-14 h-14 text-slate-600" />
                  <div className="font-display font-extrabold text-xl text-slate-300">
                    Carta Secreta do Rival
                  </div>
                  <p className="text-xs text-slate-500 max-w-xs">
                    Escolha um atributo na sua carta para revelar o clube adversário e comparar os números.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <ClubCrest club={trunfoCpuClub} size={50} />
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-rose-400">
                        Carta do Rival
                      </div>
                      <div className="font-display font-extrabold text-2xl text-white">
                        {trunfoCpuClub.name}
                      </div>
                      <div className="text-xs text-slate-400">
                        {trunfoCpuClub.city} · {trunfoCpuClub.state}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {TRUNFO_STATS.map((st) => (
                      <div
                        key={st.key}
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-bold ${
                          trunfoChosenStat === st.key
                            ? 'bg-amber-400/15 border-amber-400/60 text-amber-100'
                            : 'bg-[#0b1511] border-white/8 text-slate-400'
                        }`}
                      >
                        <span>{st.label}</span>
                        <span className="font-mono-tabular text-sm text-white">
                          {formatClubStat(trunfoCpuClub, st.key)}
                          {st.unit ?? ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {trunfoRoundResult && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0d1914] border border-white/12 p-4">
              <div className="text-sm font-extrabold text-white">
                {trunfoMatchOver
                  ? trunfoUserScore > trunfoCpuScore
                    ? `Campeão do Super Trunfo! Você venceu por ${trunfoUserScore} x ${trunfoCpuScore}.`
                    : trunfoUserScore < trunfoCpuScore
                    ? `Derrota no duelo (${trunfoUserScore} x ${trunfoCpuScore}). Tente a revanche!`
                    : `Empate geral (${trunfoUserScore} x ${trunfoCpuScore})!`
                  : trunfoRoundResult === 'win'
                  ? `Ponto seu! ${trunfoUserClub.shortName} levou a melhor na comparação.`
                  : trunfoRoundResult === 'loss'
                  ? `Ponto do rival! ${trunfoCpuClub.shortName} superou no atributo escolhido.`
                  : `Empate na rodada!`}
              </div>
              <button
                type="button"
                onClick={handleNextTrunfoRound}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                {trunfoMatchOver ? 'Nova Melhor de 5' : 'Próxima Rodada'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* MINI-GAME 3: ROLETA DE CLÁSSICOS */}
      {activeTab === 'roleta' && (
        <div className="bg-[#0a1410] border border-white/10 rounded-2xl p-6 space-y-5 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-extrabold text-2xl text-white flex items-center gap-2">
                <Flame className="w-5 h-5 text-amber-400" />
                Roleta de Clássicos do Brasil
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Sorteie um dos {derbies.length} maiores clássicos do país e entre em campo 3D imediatamente!
              </p>
            </div>
            <button
              type="button"
              disabled={isSpinning}
              onClick={handleSpinRoulette}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-60 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              <Dices className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
              {isSpinning ? 'Sorteando...' : 'Girar Roleta'}
            </button>
          </div>

          {spunDerby && (
            <div className="rounded-2xl bg-[#060b09] border border-amber-400/35 p-6 space-y-5">
              <div className="text-center space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  {spunDerby.establishedYear
                    ? `Clássico Histórico · desde ${spunDerby.establishedYear}`
                    : 'Clássico Brasileiro'}
                </span>
                <h4 className="font-display font-extrabold text-3xl text-white">
                  {spunDerby.name}
                </h4>
                <p className="text-xs text-slate-400">
                  {spunDerby.stadium} · {spunDerby.city}
                </p>
              </div>

              <div className="flex items-center justify-center gap-6 sm:gap-12 py-2">
                <div className="flex flex-col items-center gap-2 text-center w-32">
                  <ClubCrest club={spunDerby.homeClub} size={64} />
                  <span className="font-display font-extrabold text-lg text-white leading-tight">
                    {spunDerby.homeClub.name}
                  </span>
                </div>
                <div className="font-display font-extrabold text-3xl text-amber-400">X</div>
                <div className="flex flex-col items-center gap-2 text-center w-32">
                  <ClubCrest club={spunDerby.awayClub} size={64} />
                  <span className="font-display font-extrabold text-lg text-white leading-tight">
                    {spunDerby.awayClub.name}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-300 text-center max-w-2xl mx-auto leading-relaxed">
                {spunDerby.lore}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={() => onPlayDerbyMatch(spunDerby.homeClub, spunDerby.awayClub)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-sm cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Jogar Este Clássico em 3D
                </button>
              </div>
            </div>
          )}

          <div className="text-[11px] text-slate-400 text-right">
            Clássicos sorteados até agora: <strong className="text-white">{stats.derbiesSpun}</strong>
          </div>
        </div>
      )}
    </main>
  );
};
