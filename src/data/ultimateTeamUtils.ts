import { CLUBS } from './brazilianFootball';
import {
  Club,
  FormationId,
  PlayerPosition,
  SquadPlayer,
  UtCardRarity,
  UtDmeChallenge,
  UtPlayerCard,
  UtState,
} from '../types/football';

export const UT_STORAGE_KEY = 'fsm_br_ut_state_v1';

export const UT_LEGEND_CARDS: UtPlayerCard[] = [
  {
    id: 'ut-icon-cr7',
    clubId: 'alnassr',
    clubShortName: 'ALN',
    leagueId: 'saudi_pro',
    nationality: 'Portugal',
    rarity: 'icone',
    quickSellCoins: 4500,
    marketPriceCoins: 38000,
    player: {
      id: 'ut-p-cr7',
      number: 7,
      name: 'Cristiano Ronaldo',
      position: 'ATA',
      rating: 94,
      pace: 91,
      shooting: 96,
      passing: 85,
      dribbling: 90,
      defending: 40,
      physical: 89,
      skinTone: '#d9a47e',
      hairColor: '#181512',
      hairStyle: 'fade',
      bootColor: '#f59e0b',
      fcPlayStyle: 'power_shot',
      runningStyle: 'potente',
      shootingStyle: 'bomba',
      skillMoves: 5,
      weakFoot: 4,
    },
  },
  {
    id: 'ut-icon-messi',
    clubId: 'intermiami',
    clubShortName: 'MIA',
    leagueId: 'mls',
    nationality: 'Argentina',
    rarity: 'icone',
    quickSellCoins: 4500,
    marketPriceCoins: 38000,
    player: {
      id: 'ut-p-messi',
      number: 10,
      name: 'Lionel Messi',
      position: 'MEI',
      rating: 94,
      pace: 88,
      shooting: 94,
      passing: 96,
      dribbling: 97,
      defending: 38,
      physical: 70,
      skinTone: '#e5b899',
      hairColor: '#2c221b',
      hairStyle: 'short',
      bootColor: '#38bdf8',
      preferredFoot: 'Esquerdo',
      fcPlayStyle: 'finesse_shot',
      runningStyle: 'agil',
      shootingStyle: 'colocado',
      skillMoves: 4,
      weakFoot: 4,
    },
  },
  {
    id: 'ut-hero-neymar',
    clubId: 'santos',
    clubShortName: 'SAN',
    leagueId: 'brasileirao_a',
    nationality: 'Brasil',
    rarity: 'heroi',
    quickSellCoins: 3800,
    marketPriceCoins: 31000,
    player: {
      id: 'ut-p-neymar',
      number: 10,
      name: 'Neymar Jr',
      position: 'ATA',
      rating: 92,
      pace: 91,
      shooting: 88,
      passing: 91,
      dribbling: 96,
      defending: 36,
      physical: 68,
      skinTone: '#c68b59',
      hairColor: '#181512',
      hairStyle: 'fade',
      bootColor: '#fbbf24',
      fcPlayStyle: 'speed_dribbler',
      runningStyle: 'agil',
      shootingStyle: 'colocado',
      skillMoves: 5,
      weakFoot: 5,
    },
  },
  {
    id: 'ut-icon-pele',
    clubId: 'santos',
    clubShortName: 'SAN',
    leagueId: 'brasileirao_a',
    nationality: 'Brasil',
    rarity: 'icone',
    quickSellCoins: 5500,
    marketPriceCoins: 45000,
    player: {
      id: 'ut-p-pele',
      number: 10,
      name: 'Pelé',
      position: 'ATA',
      rating: 96,
      pace: 95,
      shooting: 96,
      passing: 93,
      dribbling: 96,
      defending: 55,
      physical: 82,
      skinTone: '#7a4b2b',
      hairColor: '#12100e',
      hairStyle: 'short',
      bootColor: '#111827',
      fcPlayStyle: 'finesse_shot',
      runningStyle: 'explosivo',
      shootingStyle: 'colocado',
      skillMoves: 5,
      weakFoot: 5,
    },
  },
  {
    id: 'ut-icon-r9',
    clubId: 'corinthians',
    clubShortName: 'COR',
    leagueId: 'brasileirao_a',
    nationality: 'Brasil',
    rarity: 'icone',
    quickSellCoins: 4800,
    marketPriceCoins: 40000,
    player: {
      id: 'ut-p-r9',
      number: 9,
      name: 'Ronaldo Fenômeno',
      position: 'ATA',
      rating: 94,
      pace: 95,
      shooting: 95,
      passing: 83,
      dribbling: 94,
      defending: 42,
      physical: 84,
      skinTone: '#a86e46',
      hairColor: '#181512',
      hairStyle: 'bald',
      bootColor: '#3b82f6',
      fcPlayStyle: 'quick_step',
      runningStyle: 'explosivo',
      shootingStyle: 'bomba',
      skillMoves: 5,
      weakFoot: 5,
    },
  },
  {
    id: 'ut-icon-r10',
    clubId: 'atleticomg',
    clubShortName: 'CAM',
    leagueId: 'brasileirao_a',
    nationality: 'Brasil',
    rarity: 'icone',
    quickSellCoins: 4500,
    marketPriceCoins: 36000,
    player: {
      id: 'ut-p-r10',
      number: 10,
      name: 'Ronaldinho Gaúcho',
      position: 'MEI',
      rating: 93,
      pace: 91,
      shooting: 89,
      passing: 94,
      dribbling: 97,
      defending: 40,
      physical: 79,
      skinTone: '#9e623c',
      hairColor: '#181512',
      hairStyle: 'long',
      bootColor: '#fbbf24',
      fcPlayStyle: 'trivela',
      runningStyle: 'elegante',
      shootingStyle: 'trivela',
      skillMoves: 5,
      weakFoot: 4,
    },
  },
  {
    id: 'ut-totw-vini',
    clubId: 'realmadrid',
    clubShortName: 'RMA',
    leagueId: 'laliga',
    nationality: 'Brasil',
    rarity: 'totw',
    quickSellCoins: 2900,
    marketPriceCoins: 22000,
    player: {
      id: 'ut-p-vini',
      number: 7,
      name: 'Vinícius Júnior',
      position: 'ATA',
      rating: 91,
      pace: 96,
      shooting: 87,
      passing: 85,
      dribbling: 94,
      defending: 34,
      physical: 72,
      skinTone: '#6f4228',
      hairColor: '#181512',
      hairStyle: 'fade',
      bootColor: '#f43f5e',
      fcPlayStyle: 'quick_step',
      runningStyle: 'explosivo',
      shootingStyle: 'colocado',
      skillMoves: 5,
      weakFoot: 4,
    },
  },
  {
    id: 'ut-totw-estevao',
    clubId: 'palmeiras',
    clubShortName: 'PAL',
    leagueId: 'brasileirao_a',
    nationality: 'Brasil',
    rarity: 'totw',
    quickSellCoins: 1800,
    marketPriceCoins: 12000,
    player: {
      id: 'ut-p-estevao',
      number: 41,
      name: 'Estêvão',
      position: 'MEI',
      rating: 86,
      pace: 91,
      shooting: 83,
      passing: 84,
      dribbling: 90,
      defending: 40,
      physical: 66,
      skinTone: '#9b6441',
      hairColor: '#181512',
      hairStyle: 'fade',
      bootColor: '#10b981',
      preferredFoot: 'Esquerdo',
      fcPlayStyle: 'finesse_shot',
      runningStyle: 'agil',
      shootingStyle: 'colocado',
      skillMoves: 5,
      weakFoot: 4,
    },
  },
];

function inferRarityFromOvr(ovr: number): UtCardRarity {
  if (ovr >= 88) return 'totw';
  if (ovr >= 75) return 'ouro';
  if (ovr >= 67) return 'prata';
  return 'bronze';
}

function clubToCard(club: Club, player: SquadPlayer, idx: number): UtPlayerCard {
  const ovr = player.rating;
  const rarity = inferRarityFromOvr(ovr);
  const marketPriceCoins = Math.max(400, Math.round(Math.pow(Math.max(1, ovr - 58), 2.15) * 28));
  const nationality = club.isWorldClub ? club.countryName || 'Mundo' : 'Brasil';
  return {
    id: `ut-${club.id}-${player.number}-${idx}`,
    clubId: club.id,
    clubShortName: club.shortName,
    leagueId: club.leagueId ?? (club.isWorldClub ? 'world' : 'brasileirao_a'),
    nationality,
    rarity,
    quickSellCoins: Math.max(150, Math.round(marketPriceCoins * 0.22)),
    marketPriceCoins,
    player: {
      ...player,
      id: player.id ?? `ut-${club.id}-${player.number}-${idx}`,
    },
  };
}

let cachedCatalog: UtPlayerCard[] | null = null;
export function getUtMasterCatalog(): UtPlayerCard[] {
  if (cachedCatalog) return cachedCatalog;
  const list: UtPlayerCard[] = [...UT_LEGEND_CARDS];
  const seenIds = new Set(list.map((c) => c.id));
  CLUBS.slice(0, 80).forEach((club) => {
    club.squad.forEach((p, idx) => {
      const card = clubToCard(club, p, idx);
      if (!seenIds.has(card.id)) {
        seenIds.add(card.id);
        list.push(card);
      }
    });
  });
  cachedCatalog = list;
  return list;
}

export function createInitialUtState(): UtState {
  const catalog = getUtMasterCatalog();
  const pickPos = (pos: PlayerPosition, minOvr: number, maxOvr: number, exclude: Set<string>): UtPlayerCard => {
    const found =
      catalog.find(
        (c) =>
          !exclude.has(c.id) &&
          c.player.position === pos &&
          c.player.rating >= minOvr &&
          c.player.rating <= maxOvr &&
          c.rarity !== 'icone'
      ) ??
      catalog.find((c) => !exclude.has(c.id) && c.player.position === pos) ??
      catalog[0];
    exclude.add(found.id);
    return found;
  };

  const used = new Set<string>();
  // Include Neymar Jr (Hero) as marquee starter captain plus balanced Brazilian & World squad
  const neymar = UT_LEGEND_CARDS.find((c) => c.id === 'ut-hero-neymar')!;
  used.add(neymar.id);

  const starters: UtPlayerCard[] = [
    pickPos('GOL', 74, 83, used),
    pickPos('LD', 72, 82, used),
    pickPos('ZAG', 74, 83, used),
    pickPos('ZAG', 73, 82, used),
    pickPos('LE', 72, 82, used),
    pickPos('VOL', 74, 83, used),
    pickPos('MEI', 75, 84, used),
    pickPos('MEI', 74, 83, used),
    neymar,
    pickPos('ATA', 76, 84, used),
    pickPos('ATA', 74, 83, used),
  ];

  const bench: UtPlayerCard[] = [
    pickPos('GOL', 69, 77, used),
    pickPos('ZAG', 71, 79, used),
    pickPos('VOL', 71, 79, used),
    pickPos('MEI', 72, 80, used),
    pickPos('ATA', 72, 80, used),
  ];

  const pool = [...starters, ...bench];

  return {
    clubName: 'FC Brasil Stars',
    coins: 28000,
    formation: '4-3-3',
    activeCardIds: starters.map((c) => c.id),
    clubCardPool: pool,
    matchesPlayed: 0,
    wins: 0,
    goalsScored: 0,
    completedDmeIds: [],
  };
}

export function computeUtChemistry(starters: UtPlayerCard[]): number {
  if (starters.length === 0) return 0;
  const clubCounts: Record<string, number> = {};
  const leagueCounts: Record<string, number> = {};
  const natCounts: Record<string, number> = {};

  starters.forEach((c) => {
    clubCounts[c.clubId] = (clubCounts[c.clubId] ?? 0) + 1;
    leagueCounts[c.leagueId] = (leagueCounts[c.leagueId] ?? 0) + 1;
    natCounts[c.nationality] = (natCounts[c.nationality] ?? 0) + 1;
  });

  let total = 0;
  starters.forEach((c) => {
    if (c.rarity === 'icone' || c.rarity === 'heroi') {
      total += 3;
      return;
    }
    let pts = 0;
    if ((clubCounts[c.clubId] ?? 0) >= 2) pts += 1;
    if ((leagueCounts[c.leagueId] ?? 0) >= 3) pts += 1;
    if ((natCounts[c.nationality] ?? 0) >= 2) pts += 1;
    total += Math.min(3, pts);
  });

  return Math.min(33, total);
}

export function autoPickBestUtStarters(pool: UtPlayerCard[]): string[] {
  const slots: PlayerPosition[] = ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'ATA'];
  const remaining = [...pool].sort((a, b) => b.player.rating - a.player.rating);
  const picked: UtPlayerCard[] = [];

  slots.forEach((pos) => {
    const exactIdx = remaining.findIndex((c) => c.player.position === pos);
    if (exactIdx !== -1) {
      picked.push(remaining.splice(exactIdx, 1)[0]);
    } else if (remaining.length > 0) {
      picked.push(remaining.shift()!);
    }
  });

  return picked.map((c) => c.id);
}

export type UtPackTier = 'bronze' | 'prata' | 'ouro' | 'trio_lendario';

export const UT_PACK_CONFIGS: {
  id: UtPackTier;
  name: string;
  cost: number;
  cardCount: number;
  desc: string;
  badgeColor: string;
}[] = [
  {
    id: 'bronze',
    name: 'Pacote Bronze',
    cost: 1500,
    cardCount: 3,
    desc: '3 atletas (62–73 OVR) para reforçar banco e DME.',
    badgeColor: 'text-amber-600 border-amber-700/60 bg-amber-950/35',
  },
  {
    id: 'prata',
    name: 'Pacote Prata Premium',
    cost: 4000,
    cardCount: 3,
    desc: '3 atletas (70–79 OVR) com chance de Ouro.',
    badgeColor: 'text-slate-200 border-slate-400/50 bg-slate-800/45',
  },
  {
    id: 'ouro',
    name: 'Pacote Ouro Raro',
    cost: 7500,
    cardCount: 4,
    desc: '4 craques 78+ OVR com chance de TOTW e Heróis.',
    badgeColor: 'text-amber-300 border-amber-400/60 bg-amber-500/15',
  },
  {
    id: 'trio_lendario',
    name: 'Pacote Ídolo & Trio Lendário',
    cost: 14000,
    cardCount: 4,
    desc: 'Alta chance de Cristiano Ronaldo, Messi, Neymar Jr, Pelé ou TOTW!',
    badgeColor: 'text-emerald-300 border-emerald-400/70 bg-emerald-500/20',
  },
];

export function openUtPack(
  state: UtState,
  tier: UtPackTier
): { ok: boolean; message: string; nextState: UtState; pulled: UtPlayerCard[]; duplicateCoins: number } {
  const cfg = UT_PACK_CONFIGS.find((p) => p.id === tier)!;
  if (state.coins < cfg.cost) {
    return {
      ok: false,
      message: `Coins insuficientes! Você precisa de ${cfg.cost.toLocaleString('pt-BR')} UT Coins.`,
      nextState: state,
      pulled: [],
      duplicateCoins: 0,
    };
  }

  const catalog = getUtMasterCatalog();
  const pulled: UtPlayerCard[] = [];

  for (let i = 0; i < cfg.cardCount; i++) {
    let pool: UtPlayerCard[] = catalog;
    if (tier === 'bronze') {
      pool = catalog.filter((c) => c.player.rating <= 73);
    } else if (tier === 'prata') {
      pool = catalog.filter((c) => c.player.rating >= 69 && c.player.rating <= 80);
    } else if (tier === 'ouro') {
      pool =
        i === 0
          ? catalog.filter((c) => c.player.rating >= 81)
          : catalog.filter((c) => c.player.rating >= 76 && c.rarity !== 'icone');
    } else {
      // trio_lendario: guaranteed 85+ on slot 0 with strong shot at CR7/Messi/Neymar/Icons
      pool =
        i === 0
          ? catalog.filter((c) => c.rarity === 'icone' || c.rarity === 'heroi' || c.rarity === 'totw')
          : catalog.filter((c) => c.player.rating >= 80);
    }
    if (pool.length === 0) pool = catalog;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    pulled.push(pick);
  }

  const ownedIds = new Set(state.clubCardPool.map((c) => c.id));
  const nextPool = [...state.clubCardPool];
  let duplicateCoins = 0;

  pulled.forEach((card) => {
    if (ownedIds.has(card.id)) {
      duplicateCoins += card.quickSellCoins;
    } else {
      ownedIds.add(card.id);
      nextPool.push(card);
    }
  });

  const nextCoins = state.coins - cfg.cost + duplicateCoins;
  return {
    ok: true,
    message: `Pacote ${cfg.name} aberto!`,
    pulled,
    duplicateCoins,
    nextState: {
      ...state,
      coins: nextCoins,
      clubCardPool: nextPool,
    },
  };
}

export const UT_DME_CHALLENGES: UtDmeChallenge[] = [
  {
    id: 'dme-base-brasil',
    title: 'DME: Seleção da Base',
    description: 'Envie 3 cartas do banco com OVR médio 71+ para ganhar 6.500 Coins.',
    minSquadOvr: 71,
    requiredCards: 3,
    rewardCoins: 6500,
    rewardLabel: '+6.500 UT Coins',
    completed: false,
  },
  {
    id: 'dme-trio-galactico',
    title: 'DME: Projeto Trio Mundial 26',
    description: 'Envie 4 cartas reservas com OVR médio 77+ para desbloquear +15.000 Coins!',
    minSquadOvr: 77,
    requiredCards: 4,
    rewardCoins: 15000,
    rewardLabel: '+15.000 UT Coins',
    completed: false,
  },
];

export const UT_RARITY_META: Record<
  UtCardRarity,
  { label: string; bg: string; border: string; text: string }
> = {
  bronze: {
    label: 'BRONZE',
    bg: 'from-[#3a2518] to-[#1e120b]',
    border: 'border-amber-700/70',
    text: 'text-amber-300',
  },
  prata: {
    label: 'PRATA',
    bg: 'from-[#3a4252] to-[#1c212b]',
    border: 'border-slate-300/60',
    text: 'text-slate-100',
  },
  ouro: {
    label: 'OURO RARO',
    bg: 'from-[#6b4f0b] via-[#3c2d06] to-[#1b1504]',
    border: 'border-amber-400/80',
    text: 'text-amber-300',
  },
  totw: {
    label: 'SELEÇÃO (TOTW)',
    bg: 'from-[#1f2937] via-[#0f172a] to-[#05080f]',
    border: 'border-amber-300',
    text: 'text-amber-300',
  },
  heroi: {
    label: 'HERÓI UT',
    bg: 'from-[#3b0764] via-[#1e1b4b] to-[#0b1026]',
    border: 'border-fuchsia-400',
    text: 'text-fuchsia-300',
  },
  icone: {
    label: 'ÍDOLO MUNDIAL',
    bg: 'from-[#fef3c7] via-[#d97706]/30 to-[#1c1917]',
    border: 'border-yellow-200',
    text: 'text-yellow-100',
  },
};
