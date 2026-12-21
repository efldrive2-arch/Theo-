import type {
  AthletePassportState,
  Club,
  Competition,
  ContinentId,
  NaturalizationCard,
  PassportStampRecord,
  PlayerCareerState,
  TravelTicketRecord,
} from '../types/football.ts';
import { WORLD_CUP_SELECTIONS } from './worldCupTeams.ts';

export interface NationalityCatalogEntry {
  code: string;
  name: string;
  demonym: string;
  continent: ContinentId;
  capital: string;
  primaryColor: string;
  secondaryColor: string;
}

export const NATURALIZATION_YEARS_REQUIRED = 3;

export const NATIONALITY_CATALOG: NationalityCatalogEntry[] = [
  { code: 'BRA', name: 'Brasil', demonym: 'Brasileiro', continent: 'América do Sul', capital: 'Brasília', primaryColor: '#009c3b', secondaryColor: '#facc15' },
  { code: 'IDN', name: 'Indonésia', demonym: 'Indonésio', continent: 'Ásia', capital: 'Jacarta', primaryColor: '#ce1126', secondaryColor: '#ffffff' },
  { code: 'ARG', name: 'Argentina', demonym: 'Argentino', continent: 'América do Sul', capital: 'Buenos Aires', primaryColor: '#75aadb', secondaryColor: '#ffffff' },
  { code: 'POR', name: 'Portugal', demonym: 'Português', continent: 'Europa', capital: 'Lisboa', primaryColor: '#da291c', secondaryColor: '#006600' },
  { code: 'FRA', name: 'França', demonym: 'Francês', continent: 'Europa', capital: 'Paris', primaryColor: '#002654', secondaryColor: '#ed2939' },
  { code: 'ESP', name: 'Espanha', demonym: 'Espanhol', continent: 'Europa', capital: 'Madri', primaryColor: '#aa151b', secondaryColor: '#f1bf00' },
  { code: 'ENG', name: 'Inglaterra', demonym: 'Inglês', continent: 'Europa', capital: 'Londres', primaryColor: '#ffffff', secondaryColor: '#cf142b' },
  { code: 'ITA', name: 'Itália', demonym: 'Italiano', continent: 'Europa', capital: 'Roma', primaryColor: '#0064aa', secondaryColor: '#009246' },
  { code: 'GER', name: 'Alemanha', demonym: 'Alemão', continent: 'Europa', capital: 'Berlim', primaryColor: '#111827', secondaryColor: '#dd0000' },
  { code: 'NED', name: 'Países Baixos', demonym: 'Neerlandês', continent: 'Europa', capital: 'Amsterdã', primaryColor: '#f97316', secondaryColor: '#21468b' },
  { code: 'BEL', name: 'Bélgica', demonym: 'Belga', continent: 'Europa', capital: 'Bruxelas', primaryColor: '#c8102e', secondaryColor: '#facc15' },
  { code: 'CRO', name: 'Croácia', demonym: 'Croata', continent: 'Europa', capital: 'Zagreb', primaryColor: '#ef3340', secondaryColor: '#ffffff' },
  { code: 'URU', name: 'Uruguai', demonym: 'Uruguaio', continent: 'América do Sul', capital: 'Montevidéu', primaryColor: '#56a0d3', secondaryColor: '#ffffff' },
  { code: 'COL', name: 'Colômbia', demonym: 'Colombiano', continent: 'América do Sul', capital: 'Bogotá', primaryColor: '#fcd116', secondaryColor: '#003893' },
  { code: 'ECU', name: 'Equador', demonym: 'Equatoriano', continent: 'América do Sul', capital: 'Quito', primaryColor: '#ffd100', secondaryColor: '#0033a0' },
  { code: 'CHI', name: 'Chile', demonym: 'Chileno', continent: 'América do Sul', capital: 'Santiago', primaryColor: '#d52b1e', secondaryColor: '#0039a6' },
  { code: 'USA', name: 'Estados Unidos', demonym: 'Norte-Americano', continent: 'América do Norte', capital: 'Washington', primaryColor: '#002868', secondaryColor: '#bf0a30' },
  { code: 'MEX', name: 'México', demonym: 'Mexicano', continent: 'América do Norte', capital: 'Cidade do México', primaryColor: '#006847', secondaryColor: '#ce1126' },
  { code: 'CAN', name: 'Canadá', demonym: 'Canadense', continent: 'América do Norte', capital: 'Ottawa', primaryColor: '#d80621', secondaryColor: '#ffffff' },
  { code: 'JPN', name: 'Japão', demonym: 'Japonês', continent: 'Ásia', capital: 'Tóquio', primaryColor: '#002366', secondaryColor: '#e60026' },
  { code: 'KOR', name: 'Coreia do Sul', demonym: 'Sul-Coreano', continent: 'Ásia', capital: 'Seul', primaryColor: '#cd2e3a', secondaryColor: '#0047a0' },
  { code: 'KSA', name: 'Arábia Saudita', demonym: 'Saudita', continent: 'Ásia', capital: 'Riad', primaryColor: '#006c35', secondaryColor: '#ffffff' },
  { code: 'MAR', name: 'Marrocos', demonym: 'Marroquino', continent: 'África', capital: 'Rabat', primaryColor: '#c1272d', secondaryColor: '#006233' },
  { code: 'SEN', name: 'Senegal', demonym: 'Senegalês', continent: 'África', capital: 'Dacar', primaryColor: '#00853f', secondaryColor: '#fdef42' },
  { code: 'NGA', name: 'Nigéria', demonym: 'Nigeriano', continent: 'África', capital: 'Abuja', primaryColor: '#008751', secondaryColor: '#ffffff' },
  { code: 'EGY', name: 'Egito', demonym: 'Egípcio', continent: 'África', capital: 'Cairo', primaryColor: '#ce1126', secondaryColor: '#111111' },
  { code: 'AUS', name: 'Austrália', demonym: 'Australiano', continent: 'Oceania', capital: 'Camberra', primaryColor: '#ffcd00', secondaryColor: '#00843d' },
];

export const NATIONALITY_BY_CODE: Record<string, NationalityCatalogEntry> = Object.fromEntries(
  NATIONALITY_CATALOG.map((n) => [n.code, n])
);

export function resolveNationalityEntry(codeOrName?: string): NationalityCatalogEntry {
  if (!codeOrName) return NATIONALITY_CATALOG[0];
  const upper = codeOrName.trim().toUpperCase();
  if (NATIONALITY_BY_CODE[upper]) return NATIONALITY_BY_CODE[upper];
  const lower = codeOrName.trim().toLowerCase();
  const byName = NATIONALITY_CATALOG.find((n) => n.name.toLowerCase() === lower);
  if (byName) return byName;
  const fromSelection = WORLD_CUP_SELECTIONS.find(
    (s) => s.countryCode === upper || (s.countryName ?? '').toLowerCase() === lower
  );
  if (fromSelection) {
    return {
      code: fromSelection.countryCode ?? upper.slice(0, 3),
      name: fromSelection.countryName ?? codeOrName,
      demonym: fromSelection.countryName ?? codeOrName,
      continent: fromSelection.continent ?? 'América do Sul',
      capital: fromSelection.city,
      primaryColor: fromSelection.colors.primary,
      secondaryColor: fromSelection.colors.secondary,
    };
  }
  return NATIONALITY_CATALOG[0];
}

export function resolveClubCountryInfo(club: Club): NationalityCatalogEntry {
  const code = club.countryCode ?? (club.isWorldClub ? 'ENG' : 'BRA');
  const entry = NATIONALITY_BY_CODE[code];
  if (entry) return entry;
  return {
    code,
    name: club.countryName ?? 'Brasil',
    demonym: club.countryName ?? 'Brasileiro',
    continent: club.continent ?? 'América do Sul',
    capital: club.city,
    primaryColor: club.colors.primary,
    secondaryColor: club.colors.secondary,
  };
}

export function buildInitialPassport(params: {
  playerName: string;
  birthCountryCode: string;
  birthCountryName: string;
  club: Club;
  seasonYear: number;
}): AthletePassportState {
  const clubCountry = resolveClubCountryInfo(params.club);
  const hash = Math.abs(
    Array.from(params.playerName + params.birthCountryCode).reduce(
      (acc, ch) => ((acc << 5) - acc + ch.charCodeAt(0)) | 0,
      2026
    )
  );
  const numStr = String(100000 + (hash % 899999));
  const passportNumber = `${params.birthCountryCode}-${numStr}`;

  const stamps: PassportStampRecord[] = [
    {
      id: `stamp-origin-${params.birthCountryCode}`,
      countryCode: params.birthCountryCode,
      countryName: params.birthCountryName,
      city: resolveNationalityEntry(params.birthCountryCode).capital,
      year: params.seasonYear,
      reason: 'Emissão Oficial · País Natal',
      transportMode: 'aviao',
    },
  ];

  if (clubCountry.code !== params.birthCountryCode) {
    stamps.push({
      id: `stamp-entry-${clubCountry.code}-${params.seasonYear}`,
      countryCode: clubCountry.code,
      countryName: clubCountry.name,
      city: params.club.city,
      year: params.seasonYear,
      reason: `Visto Profissional · ${params.club.shortName}`,
      transportMode: 'aviao',
    });
  }

  return {
    passportNumber,
    issuedYear: params.seasonYear,
    stamps,
    tickets: [],
  };
}

export function ensurePlayerCareerPassport(
  state: PlayerCareerState,
  club: Club
): PlayerCareerState {
  const birthCode = state.birthCountryCode ?? state.player.birthCountryCode ?? 'BRA';
  const birthEntry = resolveNationalityEntry(birthCode);
  const clubCountry = resolveClubCountryInfo(club);
  const yearsMap = state.yearsInCountryMap ?? {
    [clubCountry.code]: Math.max(1, state.seasonYear - 2025),
  };
  const passport =
    state.passport ??
    buildInitialPassport({
      playerName: state.player.name,
      birthCountryCode: birthEntry.code,
      birthCountryName: birthEntry.name,
      club,
      seasonYear: state.seasonYear,
    });

  return {
    ...state,
    birthCountryCode: birthEntry.code,
    birthCountryName: state.birthCountryName ?? birthEntry.name,
    sportsNationalityCode: state.sportsNationalityCode ?? birthEntry.code,
    sportsNationalityName: state.sportsNationalityName ?? birthEntry.name,
    yearsInCountryMap: yearsMap,
    naturalizationCard: state.naturalizationCard ?? null,
    passport,
  };
}

export function getNaturalizationStatus(state: PlayerCareerState, club: Club): {
  birthCountryCode: string;
  birthCountryName: string;
  sportsCountryCode: string;
  sportsCountryName: string;
  clubCountryCode: string;
  clubCountryName: string;
  clubCountryDemonym: string;
  yearsInClubCountry: number;
  yearsRequired: number;
  isForeignCountry: boolean;
  alreadyNaturalizedHere: boolean;
  canClaimCard: boolean;
} {
  const ensured = ensurePlayerCareerPassport(state, club);
  const birthCode = ensured.birthCountryCode ?? 'BRA';
  const birthName = ensured.birthCountryName ?? resolveNationalityEntry(birthCode).name;
  const clubCountry = resolveClubCountryInfo(club);
  const yearsInClubCountry = ensured.yearsInCountryMap?.[clubCountry.code] ?? 0;
  const isForeignCountry = clubCountry.code !== birthCode;
  const alreadyNaturalizedHere =
    ensured.naturalizationCard?.adoptedCountryCode === clubCountry.code ||
    ensured.sportsNationalityCode === clubCountry.code;
  const canClaimCard =
    isForeignCountry &&
    !alreadyNaturalizedHere &&
    yearsInClubCountry >= NATURALIZATION_YEARS_REQUIRED;

  return {
    birthCountryCode: birthCode,
    birthCountryName: birthName,
    sportsCountryCode: ensured.sportsNationalityCode ?? birthCode,
    sportsCountryName: ensured.sportsNationalityName ?? birthName,
    clubCountryCode: clubCountry.code,
    clubCountryName: clubCountry.name,
    clubCountryDemonym: clubCountry.demonym,
    yearsInClubCountry,
    yearsRequired: NATURALIZATION_YEARS_REQUIRED,
    isForeignCountry,
    alreadyNaturalizedHere,
    canClaimCard,
  };
}

export function claimNaturalizationCard(
  state: PlayerCareerState,
  club: Club
): PlayerCareerState {
  const status = getNaturalizationStatus(state, club);
  if (!status.canClaimCard) return state;

  const ensured = ensurePlayerCareerPassport(state, club);
  const docNum = `NAT-${status.clubCountryCode}-${state.seasonYear}-${String(
    Math.floor(1000 + Math.random() * 8999)
  )}`;

  const card: NaturalizationCard = {
    id: `nat-card-${status.clubCountryCode}-${Date.now()}`,
    documentNumber: docNum,
    birthCountryCode: status.birthCountryCode,
    birthCountryName: status.birthCountryName,
    adoptedCountryCode: status.clubCountryCode,
    adoptedCountryName: status.clubCountryName,
    adoptedDemonym: status.clubCountryDemonym,
    issuedYear: state.seasonYear,
    clubIdAtIssue: club.id,
    clubNameAtIssue: club.name,
    yearsRequired: NATURALIZATION_YEARS_REQUIRED,
    yearsCompleted: status.yearsInClubCountry,
  };

  return {
    ...ensured,
    sportsNationalityCode: status.clubCountryCode,
    sportsNationalityName: status.clubCountryName,
    naturalizationCard: card,
    news: [
      {
        id: `pc-nat-card-${Date.now()}`,
        category: 'tecnico' as const,
        source: 'FSM News' as const,
        headline: `CARTEIRA DE NATURALIZAÇÃO! ${state.player.name} torna-se ${status.clubCountryDemonym} esportivamente!`,
        summary: `Após ${status.yearsInClubCountry} anos atuando em ${status.clubCountryName} pelo ${club.shortName}, o atleta nascido em ${status.birthCountryName} agora pode defender a seleção de ${status.clubCountryName}!`,
        clubId: club.id,
        timestamp: 'Agora',
      },
      ...ensured.news,
    ].slice(0, 14),
  };
}

export function resolveMatchTransportMode(params: {
  homeClub: Club;
  awayClub: Club;
  userClub: Club;
  competition?: Competition;
}): 'aviao' | 'onibus' {
  const { homeClub, awayClub, userClub, competition } = params;
  const host = homeClub;
  const hostCountry = host.countryCode ?? (host.isWorldClub ? 'INT' : 'BRA');
  const userCountry = userClub.countryCode ?? (userClub.isWorldClub ? 'INT' : 'BRA');

  if (
    competition?.category === 'internacional' ||
    hostCountry !== userCountry ||
    host.isNationalTeam ||
    awayClub.isNationalTeam
  ) {
    return 'aviao';
  }
  if (host.state !== userClub.state && !userClub.isWorldClub) {
    // Interstate trip: bus for regional/neighboring, plane for long-haul — keep bus easy to experience on domestic trips!
    return 'onibus';
  }
  return 'onibus';
}

export function issueTravelTicketAndStamp(params: {
  state: PlayerCareerState;
  originClub: Club;
  destinationCity: string;
  destinationCountry: string;
  destinationCountryCode: string;
  destinationState?: string;
  purpose: string;
  competitionShort?: string;
  transportMode: 'aviao' | 'onibus';
  boarded?: boolean;
}): { nextState: PlayerCareerState; ticket: TravelTicketRecord } {
  const {
    state,
    originClub,
    destinationCity,
    destinationCountry,
    destinationCountryCode,
    destinationState,
    purpose,
    competitionShort,
    transportMode,
    boarded = true,
  } = params;

  const ensured = ensurePlayerCareerPassport(state, originClub);
  const passport = ensured.passport!;
  const originCountry = resolveClubCountryInfo(originClub);
  const seatRow = 3 + (passport.tickets.length % 14);
  const seatCol = ['A', 'B', 'C', 'D'][passport.tickets.length % 4];
  const ticket: TravelTicketRecord = {
    id: `tkt-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    code: `${transportMode === 'aviao' ? 'FLT' : 'BUS'}-${originCountry.code}${destinationCountryCode}-${String(
      100 + passport.tickets.length
    )}`,
    transportMode,
    originCity: originClub.city,
    originCountry: originCountry.name,
    destinationCity,
    destinationCountry,
    destinationCountryCode,
    destinationState,
    purpose,
    competitionShort,
    seat: `${seatRow}${seatCol}`,
    gateOrPlatform: transportMode === 'aviao' ? `Portão A${2 + (passport.tickets.length % 9)}` : `Plataforma ${1 + (passport.tickets.length % 6)}`,
    seasonYear: ensured.seasonYear,
    boarded,
    createdAtIso: new Date().toISOString(),
  };

  const stampId = `stamp-${destinationCountryCode}-${destinationCity}-${ensured.seasonYear}`;
  const hasSimilarStamp = passport.stamps.some(
    (s) => s.countryCode === destinationCountryCode && s.city === destinationCity && s.year === ensured.seasonYear
  );
  const nextStamps: PassportStampRecord[] = hasSimilarStamp
    ? passport.stamps
    : [
        {
          id: stampId,
          countryCode: destinationCountryCode,
          countryName: destinationCountry,
          city: destinationCity,
          year: ensured.seasonYear,
          reason: purpose,
          transportMode,
        },
        ...passport.stamps,
      ].slice(0, 32);

  return {
    ticket,
    nextState: {
      ...ensured,
      passport: {
        ...passport,
        stamps: nextStamps,
        tickets: [ticket, ...passport.tickets].slice(0, 24),
      },
    },
  };
}
