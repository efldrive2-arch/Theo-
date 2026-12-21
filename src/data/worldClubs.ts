import type {
  Club,
  ClubColors,
  Competition,
  ContinentId,
  PlayerPosition,
  ShieldShape,
  SquadPlayer,
} from '../types/football.ts';
import { resolveClubKitColors } from './clubCulture.ts';

const SKIN_TONES = ['#f5d5be', '#e5b899', '#c98e63', '#945b38', '#5e351e'];
const HAIR_COLORS = ['#141210', '#2b2018', '#523822', '#9c783e', '#d6b669'];

const REGION_NAMES: Record<string, { first: string[]; last: string[] }> = {
  ENG: {
    first: ['Jack', 'Harry', 'Oliver', 'George', 'James', 'Liam', 'Mason', 'Cole', 'Declan', 'Jude', 'Bukayo', 'Phil'],
    last: ['Smith', 'Walker', 'Stones', 'Rice', 'Palmer', 'Foden', 'Ward', 'Taylor', 'Wilson', 'Brown', 'Davies', 'Clarke'],
  },
  ESP: {
    first: ['Carlos', 'Pablo', 'Alejandro', 'Javier', 'Álvaro', 'Sergio', 'Marc', 'Iker', 'Unai', 'Mikel', 'Ferran', 'Hugo'],
    last: ['García', 'Martínez', 'López', 'Rodríguez', 'Sánchez', 'Fernández', 'Ruiz', 'Torres', 'Morales', 'Navarro', 'Gómez', 'Díaz'],
  },
  ITA: {
    first: ['Marco', 'Alessandro', 'Matteo', 'Lorenzo', 'Federico', 'Davide', 'Niccolò', 'Simone', 'Gianluca', 'Andrea', 'Luca', 'Giacomo'],
    last: ['Rossi', 'Bianchi', 'Esposito', 'Romano', 'Conti', 'Ricci', 'Marino', 'Greco', 'Moretti', 'Barbieri', 'Lombardi', 'Fontana'],
  },
  GER: {
    first: ['Lukas', 'Jonas', 'Leon', 'Maximilian', 'Julian', 'Florian', 'Kai', 'Joshua', 'Nico', 'Felix', 'Tim', 'Timo'],
    last: ['Müller', 'Weber', 'Schmidt', 'Wagner', 'Becker', 'Hoffmann', 'Schäfer', 'Koch', 'Bauer', 'Richter', 'Klein', 'Wolf'],
  },
  FRA: {
    first: ['Lucas', 'Théo', 'Antoine', 'Hugo', 'Adrien', 'Aurélien', 'Ousmane', 'Jules', 'Clément', 'Enzo', 'Rayan', 'Moussa'],
    last: ['Bernard', 'Dubois', 'Laurent', 'Moreau', 'Simon', 'Michel', 'Lefèvre', 'Leroy', 'Roux', 'Fournier', 'Girard', 'Mercier'],
  },
  POR: {
    first: ['Diogo', 'João', 'Bernardo', 'Rúben', 'Bruno', 'Gonçalo', 'Rafael', 'Tiago', 'Pedro', 'Nuno', 'Vitinha', 'Francisco'],
    last: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Costa', 'Oliveira', 'Martins', 'Sousa', 'Fernandes', 'Gonçalves', 'Mendes', 'Carvalho'],
  },
  NED: {
    first: ['Daan', 'Sem', 'Milan', 'Luuk', 'Tijjani', 'Cody', 'Xavi', 'Jurriën', 'Frenkie', 'Matthijs', 'Teun', 'Bram'],
    last: ['De Jong', 'Van Dijk', 'Bakker', 'Jansen', 'Visser', 'Smit', 'Meijer', 'De Vries', 'Van der Berg', 'Mulder', 'Bos', 'Kramer'],
  },
  LATAM: {
    first: ['Mateo', 'Santiago', 'Nicolás', 'Facundo', 'Lautaro', 'Julián', 'Enzo', 'Rodrigo', 'Federico', 'Sebastián', 'Tomás', 'Agustín'],
    last: ['González', 'Rodríguez', 'Fernández', 'Martínez', 'López', 'Díaz', 'Pérez', 'Álvarez', 'Romero', 'Sosa', 'Torres', 'Suárez'],
  },
  AFR: {
    first: ['Mohamed', 'Achraf', 'Youssef', 'Sadio', 'Victor', 'Kalidou', 'Amadou', 'Ibrahim', 'Moussa', 'Percy', 'Themba', 'Riyad'],
    last: ['Salah', 'Hakimi', 'Mané', 'Osimhen', 'Koulibaly', 'Diallo', 'Traoré', 'Mahrez', 'Tau', 'Zwane', 'Bennacer', 'Ziyech'],
  },
  ASIA: {
    first: ['Salem', 'Takumi', 'Kaoru', 'Takefusa', 'Min-jae', 'Heung-min', 'Kang-in', 'Wataru', 'Mehdi', 'Akram', 'Wu', 'Craig'],
    last: ['Al-Dawsari', 'Minamino', 'Mitoma', 'Kubo', 'Kim', 'Son', 'Lee', 'Endo', 'Taremi', 'Afif', 'Lei', 'Goodwin'],
  },
};

function getRegionPool(countryCode: string) {
  if (['ENG', 'SCO', 'USA', 'CAN', 'AUS', 'NZL'].includes(countryCode)) return REGION_NAMES.ENG;
  if (['ESP'].includes(countryCode)) return REGION_NAMES.ESP;
  if (['ITA'].includes(countryCode)) return REGION_NAMES.ITA;
  if (['GER', 'AUT', 'SUI'].includes(countryCode)) return REGION_NAMES.GER;
  if (['FRA', 'BEL'].includes(countryCode)) return REGION_NAMES.FRA;
  if (['POR'].includes(countryCode)) return REGION_NAMES.POR;
  if (['NED', 'DEN', 'NOR', 'SWE'].includes(countryCode)) return REGION_NAMES.NED;
  if (['EGY', 'MAR', 'RSA', 'TUN', 'ALG', 'NGA', 'SEN', 'GHA', 'CIV', 'COD', 'ANG', 'TAN', 'GUI'].includes(countryCode)) {
    return REGION_NAMES.AFR;
  }
  if (['KSA', 'JPN', 'KOR', 'QAT', 'UAE', 'IRN', 'CHN', 'IND', 'THA', 'UZB'].includes(countryCode)) {
    return REGION_NAMES.ASIA;
  }
  return REGION_NAMES.LATAM;
}

function hashStr(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const SQUAD_SLOTS: { number: number; position: PlayerPosition }[] = [
  { number: 1, position: 'GOL' },
  { number: 2, position: 'LD' },
  { number: 4, position: 'ZAG' },
  { number: 5, position: 'ZAG' },
  { number: 3, position: 'LE' },
  { number: 6, position: 'VOL' },
  { number: 8, position: 'VOL' },
  { number: 10, position: 'MEI' },
  { number: 7, position: 'ATA' },
  { number: 11, position: 'ATA' },
  { number: 9, position: 'ATA' },
];

function generateWorldSquad(
  clubId: string,
  countryCode: string,
  ovr: number,
  starOverrides?: Record<number, string>
): SquadPlayer[] {
  const pool = getRegionPool(countryCode);
  const seed = hashStr(clubId);

  return SQUAD_SLOTS.map((slot, idx) => {
    const h1 = hashStr(`${clubId}-wfn-${idx}`);
    const h2 = hashStr(`${clubId}-wln-${idx}`);
    const genName = `${pool.first[(h1 + seed) % pool.first.length]} ${pool.last[(h2 + idx * 5) % pool.last.length]}`;
    const name = starOverrides?.[slot.number] ?? genName;
    const delta = (h1 % 7) - 3;
    const playerRating = Math.max(62, Math.min(93, ovr + delta));
    const isAtt = slot.position === 'ATA' || slot.position === 'MEI';
    const isDef = slot.position === 'ZAG' || slot.position === 'LD' || slot.position === 'LE' || slot.position === 'VOL';
    const isGk = slot.position === 'GOL';

    const pace = Math.max(55, Math.min(96, playerRating + (isAtt ? 5 : isGk ? -18 : 1)));
    const shooting = Math.max(40, Math.min(95, playerRating + (slot.position === 'ATA' ? 6 : isGk ? -30 : -6)));
    const passing = Math.max(55, Math.min(95, playerRating + (slot.position === 'MEI' ? 6 : 0)));
    const dribbling = Math.max(45, Math.min(96, playerRating + (isAtt ? 5 : isGk ? -25 : -2)));
    const defending = Math.max(35, Math.min(95, playerRating + (isDef ? 5 : isGk ? 4 : -18)));
    const physical = Math.max(55, Math.min(94, playerRating + (slot.position === 'ZAG' || slot.position === 'VOL' ? 4 : 0)));
    const age = 19 + ((h1 + idx * 3) % 13);
    const potential = Math.min(95, playerRating + (age <= 23 ? 6 : 1));
    const marketValue = Math.max(2.0, Math.round(((playerRating - 54) ** 1.52) * 0.45 * 10) / 10);
    const wageThousands = Math.round(marketValue * 18 + 30);

    return {
      id: `${clubId}-p-${slot.number}`,
      number: slot.number,
      name,
      position: slot.position,
      rating: playerRating,
      pace,
      shooting,
      passing,
      dribbling,
      defending,
      physical,
      age,
      potential,
      marketValue,
      wageThousands,
      contractYears: 1 + ((h2 + idx) % 4),
      releaseClauseMillions: Math.round(marketValue * 2.5 * 10) / 10,
      onLoanFromClubId: null,
      skinTone: SKIN_TONES[(h1 + idx) % SKIN_TONES.length],
      hairColor: HAIR_COLORS[(h2 + idx) % HAIR_COLORS.length],
      seasonStats: {
        matches: 0,
        goals: 0,
        assists: 0,
        saves: 0,
        tackles: 0,
        passesCompleted: 0,
        passesAttempted: 0,
        shots: 0,
        yellowCards: 0,
        redCards: 0,
        avgRating: 6.6,
      },
      careerStats: {
        matches: 40 + ((h1 + idx * 13) % 180),
        goals: isGk ? 0 : isAtt ? 18 + (h2 % 65) : 3 + (h2 % 16),
        assists: isGk ? 0 : 6 + (h1 % 32),
        saves: isGk ? 55 + (h1 % 140) : 0,
        tackles: isDef ? 45 + (h2 % 95) : 10 + (h2 % 28),
        titles: (playerRating >= 82 ? 3 : 1) + (h1 % 3),
      },
    };
  });
}

export interface WorldClubRawDef {
  id: string;
  name: string;
  shortName: string;
  countryCode: string;
  countryName: string;
  continent: ContinentId;
  leagueId: string;
  leagueName: string;
  city: string;
  stadium: string;
  capacity: number;
  lat: number;
  lng: number;
  ovr: number;
  shieldShape: ShieldShape;
  colors: ClubColors;
  stars?: Record<number, string>;
}

const RAW_WORLD_CLUBS: WorldClubRawDef[] = [
  // ==================== INGLATERRA (PREMIER LEAGUE & CHAMPIONSHIP) ====================
  {
    id: 'mancity', name: 'Manchester City', shortName: 'MCI', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Manchester', stadium: 'Etihad Stadium', capacity: 53400,
    lat: 53.4831, lng: -2.2004, ovr: 90, shieldShape: 'circle',
    colors: { primary: '#6cabdd', secondary: '#ffffff', accent: '#1c2c5b', shorts: '#ffffff', socks: '#6cabdd', pattern: 'solid', gkColor: '#f59e0b' },
    stars: { 1: 'Gianluigi Donnarumma', 2: 'Rico Lewis', 4: 'Rúben Dias', 5: 'Josko Gvardiol', 3: 'Nathan Aké', 6: 'Rodri', 8: 'Tijjani Reijnders', 10: 'Phil Foden', 7: 'Savinho', 11: 'Jérémy Doku', 9: 'Erling Haaland' },
  },
  {
    id: 'liverpool', name: 'Liverpool FC', shortName: 'LIV', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Liverpool', stadium: 'Anfield', capacity: 61276,
    lat: 53.4308, lng: -2.9608, ovr: 89, shieldShape: 'shield',
    colors: { primary: '#c8102e', secondary: '#ffffff', accent: '#00b2a9', shorts: '#c8102e', socks: '#c8102e', pattern: 'solid', gkColor: '#111827' },
    stars: { 1: 'Alisson Becker', 2: 'Jeremie Frimpong', 4: 'Virgil van Dijk', 5: 'Ibrahima Konaté', 3: 'Milos Kerkez', 6: 'Ryan Gravenberch', 8: 'Alexis Mac Allister', 10: 'Florian Wirtz', 7: 'Mohamed Salah', 11: 'Cody Gakpo', 9: 'Alexander Isak' },
  },
  {
    id: 'arsenal', name: 'Arsenal FC', shortName: 'ARS', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Londres', stadium: 'Emirates Stadium', capacity: 60704,
    lat: 51.5549, lng: -0.1084, ovr: 89, shieldShape: 'shield',
    colors: { primary: '#ef0107', secondary: '#ffffff', accent: '#063672', shorts: '#ffffff', socks: '#ef0107', pattern: 'solid', gkColor: '#16a34a' },
    stars: { 1: 'David Raya', 2: 'Jurriën Timber', 4: 'William Saliba', 5: 'Gabriel Magalhães', 3: 'Riccardo Calafiori', 6: 'Martín Zubimendi', 8: 'Declan Rice', 10: 'Martin Ødegaard', 7: 'Bukayo Saka', 11: 'Gabriel Martinelli', 9: 'Viktor Gyökeres' },
  },
  {
    id: 'chelsea', name: 'Chelsea FC', shortName: 'CHE', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Londres', stadium: 'Stamford Bridge', capacity: 40341,
    lat: 51.4817, lng: -0.191, ovr: 86, shieldShape: 'circle',
    colors: { primary: '#034694', secondary: '#ffffff', accent: '#dba111', shorts: '#034694', socks: '#ffffff', pattern: 'solid', gkColor: '#f59e0b' },
    stars: { 1: 'Robert Sánchez', 2: 'Reece James', 4: 'Levi Colwill', 5: 'Wesley Fofana', 3: 'Marc Cucurella', 6: 'Moisés Caicedo', 8: 'Enzo Fernández', 10: 'Cole Palmer', 7: 'Estêvão', 11: 'Pedro Neto', 9: 'João Pedro' },
  },
  {
    id: 'manutd', name: 'Manchester United', shortName: 'MUN', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Manchester', stadium: 'Old Trafford', capacity: 74310,
    lat: 53.4631, lng: -2.2913, ovr: 84, shieldShape: 'crest',
    colors: { primary: '#da291c', secondary: '#111111', accent: '#fbe122', shorts: '#ffffff', socks: '#111111', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 1: 'André Onana', 2: 'Noussair Mazraoui', 4: 'Matthijs de Ligt', 5: 'Lisandro Martínez', 3: 'Patrick Dorgu', 6: 'Casemiro', 8: 'Kobbie Mainoo', 10: 'Bruno Fernandes', 7: 'Amad Diallo', 11: 'Matheus Cunha', 9: 'Benjamin Šeško' },
  },
  {
    id: 'tottenham', name: 'Tottenham Hotspur', shortName: 'TOT', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Londres', stadium: 'Tottenham Hotspur Stadium', capacity: 62850,
    lat: 51.6042, lng: -0.0662, ovr: 84, shieldShape: 'classic',
    colors: { primary: '#ffffff', secondary: '#132257', accent: '#132257', shorts: '#132257', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
    stars: { 1: 'Guglielmo Vicario', 2: 'Pedro Porro', 4: 'Cristian Romero', 5: 'Micky van de Ven', 3: 'Destiny Udogie', 6: 'João Palhinha', 8: 'Rodrigo Bentancur', 10: 'James Maddison', 7: 'Mohammed Kudus', 11: 'Xavi Simons', 9: 'Dominic Solanke' },
  },
  {
    id: 'newcastle', name: 'Newcastle United', shortName: 'NEW', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Newcastle', stadium: 'St. James Park', capacity: 52305,
    lat: 54.9756, lng: -1.6217, ovr: 84, shieldShape: 'shield',
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#41b6e6', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#16a34a' },
    stars: { 1: 'Nick Pope', 2: 'Tino Livramento', 4: 'Sven Botman', 5: 'Fabian Schär', 3: 'Lewis Hall', 6: 'Bruno Guimarães', 8: 'Sandro Tonali', 10: 'Joelinton', 7: 'Anthony Elanga', 11: 'Anthony Gordon', 9: 'Yoane Wissa' },
  },
  {
    id: 'astonvilla', name: 'Aston Villa', shortName: 'AVL', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Birmingham', stadium: 'Villa Park', capacity: 42657,
    lat: 52.5092, lng: -1.8848, ovr: 84, shieldShape: 'shield',
    colors: { primary: '#670e36', secondary: '#95bfe5', accent: '#fee505', shorts: '#ffffff', socks: '#95bfe5', pattern: 'solid', gkColor: '#0f172a' },
    stars: { 1: 'Emiliano Martínez', 2: 'Matty Cash', 4: 'Ezri Konsa', 5: 'Pau Torres', 3: 'Lucas Digne', 6: 'Amadou Onana', 8: 'Youri Tielemans', 10: 'Morgan Rogers', 7: 'John McGinn', 11: 'Donyell Malen', 9: 'Ollie Watkins' },
  },
  {
    id: 'brighton', name: 'Brighton & Hove Albion', shortName: 'BHA', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Brighton', stadium: 'Amex Stadium', capacity: 31876,
    lat: 50.8616, lng: -0.0837, ovr: 81, shieldShape: 'circle',
    colors: { primary: '#0057b8', secondary: '#ffffff', accent: '#ffcd00', shorts: '#ffffff', socks: '#0057b8', pattern: 'stripes', gkColor: '#15803d' },
    stars: { 1: 'Bart Verbruggen', 6: 'Carlos Baleba', 11: 'Kaoru Mitoma', 9: 'Danny Welbeck' },
  },
  {
    id: 'westham', name: 'West Ham United', shortName: 'WHU', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Londres', stadium: 'London Stadium', capacity: 62500,
    lat: 51.5387, lng: -0.0166, ovr: 80, shieldShape: 'shield',
    colors: { primary: '#7a263a', secondary: '#1bb1e7', accent: '#f3d459', shorts: '#ffffff', socks: '#7a263a', pattern: 'solid', gkColor: '#1e293b' },
    stars: { 10: 'Lucas Paquetá', 7: 'Jarrod Bowen', 9: 'Niclas Füllkrug' },
  },
  {
    id: 'nottinghamforest', name: 'Nottingham Forest', shortName: 'NFO', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Nottingham', stadium: 'City Ground', capacity: 30445,
    lat: 52.9399, lng: -1.1328, ovr: 81, shieldShape: 'classic',
    colors: { primary: '#dd0000', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#dd0000', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 4: 'Murillo', 10: 'Morgan Gibbs-White', 9: 'Igor Jesus' },
  },
  {
    id: 'everton', name: 'Everton FC', shortName: 'EVE', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Liverpool', stadium: 'Bramley-Moore Dock', capacity: 52888,
    lat: 53.4281, lng: -3.0031, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#003399', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#003399', pattern: 'solid', gkColor: '#ca8a04' },
    stars: { 1: 'Jordan Pickford', 4: 'Jarrad Branthwaite', 10: 'Iliman Ndiaye' },
  },
  {
    id: 'fulham', name: 'Fulham FC', shortName: 'FUL', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Londres', stadium: 'Craven Cottage', capacity: 25700,
    lat: 51.4749, lng: -0.2217, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#cc0000', shorts: '#111111', socks: '#ffffff', pattern: 'solid', gkColor: '#047857' },
    stars: { 8: 'Andreas Pereira', 9: 'Rodrigo Muniz' },
  },
  {
    id: 'crystalpalace', name: 'Crystal Palace', shortName: 'CRY', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Londres', stadium: 'Selhurst Park', capacity: 25486,
    lat: 51.3983, lng: -0.0855, ovr: 80, shieldShape: 'shield',
    colors: { primary: '#1b458f', secondary: '#c4122e', accent: '#ffffff', shorts: '#1b458f', socks: '#1b458f', pattern: 'stripes', gkColor: '#ca8a04' },
    stars: { 4: 'Marc Guéhi', 9: 'Jean-Philippe Mateta' },
  },
  {
    id: 'brentford', name: 'Brentford FC', shortName: 'BRE', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Londres', stadium: 'Gtech Community', capacity: 17250,
    lat: 51.4907, lng: -0.2886, ovr: 79, shieldShape: 'circle',
    colors: { primary: '#e30613', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#e30613', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'bournemouth', name: 'AFC Bournemouth', shortName: 'BOU', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Bournemouth', stadium: 'Vitality Stadium', capacity: 11307,
    lat: 50.7352, lng: -1.8383, ovr: 80, shieldShape: 'shield',
    colors: { primary: '#da291c', secondary: '#111111', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#16a34a' },
    stars: { 9: 'Evanilson', 11: 'Antoine Semenyo' },
  },
  {
    id: 'wolves', name: 'Wolverhampton', shortName: 'WOL', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Wolverhampton', stadium: 'Molineux Stadium', capacity: 31750,
    lat: 52.5902, lng: -2.1304, ovr: 78, shieldShape: 'diamond',
    colors: { primary: '#fdb913', secondary: '#231f20', accent: '#ffffff', shorts: '#231f20', socks: '#fdb913', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 8: 'João Gomes', 6: 'André' },
  },
  {
    id: 'leeds', name: 'Leeds United', shortName: 'LEE', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Leeds', stadium: 'Elland Road', capacity: 37608,
    lat: 53.7778, lng: -1.5721, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#1d428a', accent: '#ffcd00', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#0f766e' },
  },
  {
    id: 'leicester', name: 'Leicester City', shortName: 'LEI', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Leicester', stadium: 'King Power Stadium', capacity: 32262,
    lat: 52.6204, lng: -1.1422, ovr: 77, shieldShape: 'circle',
    colors: { primary: '#003090', secondary: '#fdbe11', accent: '#ffffff', shorts: '#ffffff', socks: '#003090', pattern: 'solid', gkColor: '#dc2626' },
  },
  {
    id: 'sunderland', name: 'Sunderland AFC', shortName: 'SUN', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    leagueId: 'world_premier', leagueName: 'Premier League', city: 'Sunderland', stadium: 'Stadium of Light', capacity: 49000,
    lat: 54.9144, lng: -1.3882, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#eb172b', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#eb172b', pattern: 'stripes', gkColor: '#0284c7' },
  },

  // ==================== ESPANHA (LALIGA) ====================
  {
    id: 'realmadrid', name: 'Real Madrid', shortName: 'RMA', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Madri', stadium: 'Santiago Bernabéu', capacity: 81044,
    lat: 40.4531, lng: -3.6883, ovr: 91, shieldShape: 'circle',
    colors: { primary: '#ffffff', secondary: '#00529f', accent: '#febe10', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 1: 'Thibaut Courtois', 2: 'Trent Alexander-Arnold', 4: 'Éder Militão', 5: 'Antonio Rüdiger', 3: 'Álvaro Carreras', 6: 'Aurélien Tchouaméni', 8: 'Federico Valverde', 10: 'Jude Bellingham', 7: 'Vinícius Júnior', 11: 'Rodrygo', 9: 'Kylian Mbappé' },
  },
  {
    id: 'barcelona', name: 'FC Barcelona', shortName: 'BAR', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Barcelona', stadium: 'Spotify Camp Nou', capacity: 99354,
    lat: 41.3809, lng: 2.1228, ovr: 90, shieldShape: 'crest',
    colors: { primary: '#004d98', secondary: '#a50044', accent: '#edbb00', shorts: '#004d98', socks: '#004d98', pattern: 'stripes', gkColor: '#16a34a' },
    stars: { 1: 'Joan García', 2: 'Jules Koundé', 4: 'Pau Cubarsí', 5: 'Ronald Araújo', 3: 'Alejandro Balde', 6: 'Frenkie de Jong', 8: 'Pedri', 10: 'Dani Olmo', 7: 'Lamine Yamal', 11: 'Raphinha', 9: 'Robert Lewandowski' },
  },
  {
    id: 'atleticomadrid', name: 'Atlético de Madrid', shortName: 'ATM', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Madri', stadium: 'Riyadh Air Metropolitano', capacity: 70460,
    lat: 40.4362, lng: -3.5995, ovr: 86, shieldShape: 'shield',
    colors: { primary: '#cb3524', secondary: '#ffffff', accent: '#1b365d', shorts: '#1b365d', socks: '#cb3524', pattern: 'stripes', gkColor: '#111827' },
    stars: { 1: 'Jan Oblak', 2: 'Marcos Llorente', 4: 'José Giménez', 5: 'Robin Le Normand', 8: 'Pablo Barrios', 10: 'Álex Baena', 7: 'Antoine Griezmann', 9: 'Julián Álvarez' },
  },
  {
    id: 'athleticbilbao', name: 'Athletic Club', shortName: 'ATH', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Bilbao', stadium: 'San Mamés', capacity: 53289,
    lat: 43.2641, lng: -2.9494, ovr: 83, shieldShape: 'shield',
    colors: { primary: '#ee2523', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
    stars: { 1: 'Unai Simón', 4: 'Dani Vivian', 10: 'Oihan Sancet', 11: 'Nico Williams', 9: 'Iñaki Williams' },
  },
  {
    id: 'villarreal', name: 'Villarreal CF', shortName: 'VIL', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Villarreal', stadium: 'Estadio de la Cerámica', capacity: 23008,
    lat: 39.9442, lng: -0.1035, ovr: 82, shieldShape: 'shield',
    colors: { primary: '#fbe100', secondary: '#005187', accent: '#005187', shorts: '#fbe100', socks: '#fbe100', pattern: 'solid', gkColor: '#dc2626' },
    stars: { 9: 'Gerard Moreno', 10: 'Ayoze Pérez' },
  },
  {
    id: 'realsociedad', name: 'Real Sociedad', shortName: 'RSO', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'San Sebastián', stadium: 'Reale Arena', capacity: 39500,
    lat: 43.3014, lng: -1.9736, ovr: 81, shieldShape: 'shield',
    colors: { primary: '#0067b1', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#0067b1', pattern: 'stripes', gkColor: '#16a34a' },
    stars: { 1: 'Álex Remiro', 7: 'Takefusa Kubo', 10: 'Mikel Oyarzabal' },
  },
  {
    id: 'realbetis', name: 'Real Betis', shortName: 'BET', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Sevilha', stadium: 'Benito Villamarín', capacity: 60721,
    lat: 37.3565, lng: -5.9818, ovr: 81, shieldShape: 'shield',
    colors: { primary: '#00954c', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#00954c', pattern: 'stripes', gkColor: '#1e293b' },
    stars: { 10: 'Isco', 8: 'Giovani Lo Celso', 7: 'Antony' },
  },
  {
    id: 'sevilla', name: 'Sevilla FC', shortName: 'SEV', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Sevilha', stadium: 'Ramón Sánchez-Pizjuán', capacity: 43883,
    lat: 37.3841, lng: -5.9706, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#d4001f', accent: '#d4af37', shorts: '#ffffff', socks: '#111111', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'valencia', name: 'Valencia CF', shortName: 'VAL', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Valência', stadium: 'Mestalla', capacity: 49430,
    lat: 39.4746, lng: -0.3583, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#ff6600', shorts: '#111111', socks: '#ffffff', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'girona', name: 'Girona FC', shortName: 'GIR', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Girona', stadium: 'Montilivi', capacity: 14624,
    lat: 41.9614, lng: 2.8286, ovr: 79, shieldShape: 'circle',
    colors: { primary: '#cd122d', secondary: '#ffffff', accent: '#111111', shorts: '#cd122d', socks: '#cd122d', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'celtavigo', name: 'RC Celta de Vigo', shortName: 'CEL', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Vigo', stadium: 'Balaídos', capacity: 24791,
    lat: 42.2118, lng: -8.7397, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#8ac3ee', secondary: '#ffffff', accent: '#d4001f', shorts: '#ffffff', socks: '#8ac3ee', pattern: 'solid', gkColor: '#1e293b' },
    stars: { 10: 'Iago Aspas' },
  },
  {
    id: 'osasuna', name: 'CA Osasuna', shortName: 'OSA', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Pamplona', stadium: 'El Sadar', capacity: 23576,
    lat: 42.7967, lng: -1.6371, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#d91a21', secondary: '#0a1f44', accent: '#d4af37', shorts: '#0a1f44', socks: '#0a1f44', pattern: 'solid', gkColor: '#16a34a' },
  },
  {
    id: 'mallorca', name: 'RCD Mallorca', shortName: 'MLL', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Palma', stadium: 'Son Moix', capacity: 23142,
    lat: 39.59, lng: 2.6301, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#e20613', secondary: '#111111', accent: '#facc15', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'espanyol', name: 'RCD Espanyol', shortName: 'ESP', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    leagueId: 'world_laliga', leagueName: 'LaLiga', city: 'Barcelona', stadium: 'RCDE Stadium', capacity: 40000,
    lat: 41.3479, lng: 2.0757, ovr: 77, shieldShape: 'circle',
    colors: { primary: '#007fc8', secondary: '#ffffff', accent: '#facc15', shorts: '#007fc8', socks: '#007fc8', pattern: 'stripes', gkColor: '#dc2626' },
  },

  // ==================== ITÁLIA (SERIE A) ====================
  {
    id: 'intermilan', name: 'Inter de Milão', shortName: 'INT', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    leagueId: 'world_seriea', leagueName: 'Serie A Itália', city: 'Milão', stadium: 'San Siro / Giuseppe Meazza', capacity: 75817,
    lat: 45.4781, lng: 9.124, ovr: 89, shieldShape: 'circle',
    colors: { primary: '#0068a8', secondary: '#111111', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#ca8a04' },
    stars: { 1: 'Yann Sommer', 2: 'Denzel Dumfries', 4: 'Alessandro Bastoni', 5: 'Manuel Akanji', 3: 'Federico Dimarco', 6: 'Hakan Çalhanoğlu', 8: 'Nicolò Barella', 10: 'Lautaro Martínez', 9: 'Marcus Thuram' },
  },
  {
    id: 'napoli', name: 'SSC Napoli', shortName: 'NAP', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    leagueId: 'world_seriea', leagueName: 'Serie A Itália', city: 'Nápoles', stadium: 'Diego Armando Maradona', capacity: 54726,
    lat: 40.828, lng: 14.1931, ovr: 87, shieldShape: 'circle',
    colors: { primary: '#12a0d7', secondary: '#ffffff', accent: '#003a70', shorts: '#ffffff', socks: '#12a0d7', pattern: 'solid', gkColor: '#111827' },
    stars: { 1: 'Alex Meret', 2: 'Giovanni Di Lorenzo', 4: 'Alessandro Buongiorno', 6: 'Stanislav Lobotka', 8: 'Scott McTominay', 10: 'Kevin De Bruyne', 7: 'David Neres', 9: 'Romelu Lukaku' },
  },
  {
    id: 'acmilan', name: 'AC Milan', shortName: 'MIL', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    leagueId: 'world_seriea', leagueName: 'Serie A Itália', city: 'Milão', stadium: 'San Siro', capacity: 75817,
    lat: 45.481, lng: 9.131, ovr: 86, shieldShape: 'classic',
    colors: { primary: '#fb090b', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
    stars: { 1: 'Mike Maignan', 4: 'Fikayo Tomori', 8: 'Luka Modrić', 10: 'Christian Pulisic', 11: 'Rafael Leão', 9: 'Santiago Giménez' },
  },
  {
    id: 'juventus', name: 'Juventus FC', shortName: 'JUV', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    leagueId: 'world_seriea', leagueName: 'Serie A Itália', city: 'Turim', stadium: 'Allianz Stadium', capacity: 41507,
    lat: 45.1096, lng: 7.6413, ovr: 85, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'stripes', gkColor: '#16a34a' },
    stars: { 1: 'Michele Di Gregorio', 4: 'Bremer', 8: 'Teun Koopmeiners', 10: 'Kenan Yıldız', 9: 'Dušan Vlahović' },
  },
  {
    id: 'atalanta', name: 'Atalanta BC', shortName: 'ATA', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    leagueId: 'world_seriea', leagueName: 'Serie A Itália', city: 'Bérgamo', stadium: 'Gewiss Stadium', capacity: 24950,
    lat: 45.7089, lng: 9.6808, ovr: 84, shieldShape: 'classic',
    colors: { primary: '#1e71b8', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#ca8a04' },
    stars: { 1: 'Marco Carnesecchi', 8: 'Éderson', 11: 'Ademola Lookman', 9: 'Gianluca Scamacca' },
  },
  {
    id: 'roma', name: 'AS Roma', shortName: 'ROM', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    leagueId: 'world_seriea', leagueName: 'Serie A Itália', city: 'Roma', stadium: 'Stadio Olimpico', capacity: 70634,
    lat: 41.9341, lng: 12.4547, ovr: 83, shieldShape: 'shield',
    colors: { primary: '#8e1f2f', secondary: '#f0bc42', accent: '#ffffff', shorts: '#8e1f2f', socks: '#8e1f2f', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 1: 'Mile Svilar', 10: 'Paulo Dybala', 9: 'Artem Dovbyk' },
  },
  {
    id: 'lazio', name: 'SS Lazio', shortName: 'LAZ', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    leagueId: 'world_seriea', leagueName: 'Serie A Itália', city: 'Roma', stadium: 'Stadio Olimpico', capacity: 70634,
    lat: 41.928, lng: 12.463, ovr: 81, shieldShape: 'shield',
    colors: { primary: '#87d8f7', secondary: '#ffffff', accent: '#002d62', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
    stars: { 10: 'Mattia Zaccagni', 9: 'Taty Castellanos' },
  },
  {
    id: 'fiorentina', name: 'ACF Fiorentina', shortName: 'FIO', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    leagueId: 'world_seriea', leagueName: 'Serie A Itália', city: 'Florença', stadium: 'Artemio Franchi', capacity: 43147,
    lat: 43.7808, lng: 11.2826, ovr: 80, shieldShape: 'diamond',
    colors: { primary: '#482e92', secondary: '#ffffff', accent: '#d4af37', shorts: '#482e92', socks: '#482e92', pattern: 'solid', gkColor: '#16a34a' },
    stars: { 1: 'David de Gea', 9: 'Moise Kean' },
  },
  {
    id: 'bologna', name: 'Bologna FC', shortName: 'BOL', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    leagueId: 'world_seriea', leagueName: 'Serie A Itália', city: 'Bolonha', stadium: 'Renato DallAra', capacity: 38279,
    lat: 44.4922, lng: 11.3097, ovr: 80, shieldShape: 'classic',
    colors: { primary: '#a21c26', secondary: '#1a2f48', accent: '#ffffff', shorts: '#ffffff', socks: '#1a2f48', pattern: 'stripes', gkColor: '#ca8a04' },
  },
  {
    id: 'torino', name: 'Torino FC', shortName: 'TOR', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    leagueId: 'world_seriea', leagueName: 'Serie A Itália', city: 'Turim', stadium: 'Olimpico Grande Torino', capacity: 28177,
    lat: 45.0418, lng: 7.6501, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#8a1e03', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#8a1e03', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'como', name: 'Como 1907', shortName: 'COM', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    leagueId: 'world_seriea', leagueName: 'Serie A Itália', city: 'Como', stadium: 'Giuseppe Sinigaglia', capacity: 13602,
    lat: 45.814, lng: 9.0725, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#0055a4', secondary: '#ffffff', accent: '#38bdf8', shorts: '#0055a4', socks: '#0055a4', pattern: 'solid', gkColor: '#f59e0b' },
    stars: { 10: 'Nico Paz' },
  },
  {
    id: 'genoa', name: 'Genoa CFC', shortName: 'GEN', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    leagueId: 'world_seriea', leagueName: 'Serie A Itália', city: 'Gênova', stadium: 'Luigi Ferraris', capacity: 33205,
    lat: 44.4165, lng: 8.9526, ovr: 76, shieldShape: 'shield',
    colors: { primary: '#ad1d25', secondary: '#03284f', accent: '#facc15', shorts: '#03284f', socks: '#03284f', pattern: 'half', gkColor: '#16a34a' },
  },

  // ==================== ALEMANHA (BUNDESLIGA) ====================
  {
    id: 'bayern', name: 'FC Bayern de Munique', shortName: 'BAY', countryCode: 'GER', countryName: 'Alemanha', continent: 'Europa',
    leagueId: 'world_bundesliga', leagueName: 'Bundesliga', city: 'Munique', stadium: 'Allianz Arena', capacity: 75024,
    lat: 48.2188, lng: 11.6247, ovr: 90, shieldShape: 'circle',
    colors: { primary: '#dc052d', secondary: '#ffffff', accent: '#0066b2', shorts: '#dc052d', socks: '#dc052d', pattern: 'solid', gkColor: '#16a34a' },
    stars: { 1: 'Manuel Neuer', 2: 'Konrad Laimer', 4: 'Jonathan Tah', 5: 'Dayot Upamecano', 3: 'Alphonso Davies', 6: 'Joshua Kimmich', 8: 'Aleksandar Pavlović', 10: 'Jamal Musiala', 7: 'Michael Olise', 11: 'Luis Díaz', 9: 'Harry Kane' },
  },
  {
    id: 'leverkusen', name: 'Bayer 04 Leverkusen', shortName: 'LEV', countryCode: 'GER', countryName: 'Alemanha', continent: 'Europa',
    leagueId: 'world_bundesliga', leagueName: 'Bundesliga', city: 'Leverkusen', stadium: 'BayArena', capacity: 30210,
    lat: 51.0383, lng: 7.0022, ovr: 85, shieldShape: 'circle',
    colors: { primary: '#e32221', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 3: 'Alejandro Grimaldo', 6: 'Exequiel Palacios', 9: 'Patrik Schick' },
  },
  {
    id: 'dortmund', name: 'Borussia Dortmund', shortName: 'BVB', countryCode: 'GER', countryName: 'Alemanha', continent: 'Europa',
    leagueId: 'world_bundesliga', leagueName: 'Bundesliga', city: 'Dortmund', stadium: 'Signal Iduna Park', capacity: 81365,
    lat: 51.4926, lng: 7.4519, ovr: 85, shieldShape: 'circle',
    colors: { primary: '#fde100', secondary: '#111111', accent: '#111111', shorts: '#111111', socks: '#fde100', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 1: 'Gregor Kobel', 4: 'Nico Schlotterbeck', 10: 'Julian Brandt', 7: 'Karim Adeyemi', 9: 'Serhou Guirassy' },
  },
  {
    id: 'rbleipzig', name: 'RB Leipzig', shortName: 'RBL', countryCode: 'GER', countryName: 'Alemanha', continent: 'Europa',
    leagueId: 'world_bundesliga', leagueName: 'Bundesliga', city: 'Leipzig', stadium: 'Red Bull Arena', capacity: 47069,
    lat: 51.3458, lng: 12.3482, ovr: 83, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#dd0741', accent: '#001f4d', shorts: '#dd0741', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
    stars: { 1: 'Péter Gulácsi', 11: 'Loïs Openda' },
  },
  {
    id: 'stuttgart', name: 'VfB Stuttgart', shortName: 'STU', countryCode: 'GER', countryName: 'Alemanha', continent: 'Europa',
    leagueId: 'world_bundesliga', leagueName: 'Bundesliga', city: 'Stuttgart', stadium: 'MHP Arena', capacity: 60058,
    lat: 48.7923, lng: 9.232, ovr: 82, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#e32219', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#0284c7' },
    stars: { 8: 'Angelo Stiller', 9: 'Deniz Undav' },
  },
  {
    id: 'frankfurt', name: 'Eintracht Frankfurt', shortName: 'SGE', countryCode: 'GER', countryName: 'Alemanha', continent: 'Europa',
    leagueId: 'world_bundesliga', leagueName: 'Bundesliga', city: 'Frankfurt', stadium: 'Deutsche Bank Park', capacity: 58000,
    lat: 50.0686, lng: 8.6454, ovr: 82, shieldShape: 'circle',
    colors: { primary: '#111111', secondary: '#e1000f', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#ca8a04' },
  },
  {
    id: 'gladbach', name: 'Borussia Mönchengladbach', shortName: 'BMG', countryCode: 'GER', countryName: 'Alemanha', continent: 'Europa',
    leagueId: 'world_bundesliga', leagueName: 'Bundesliga', city: 'Mönchengladbach', stadium: 'Borussia-Park', capacity: 54042,
    lat: 51.1746, lng: 6.3855, ovr: 78, shieldShape: 'diamond',
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#008c45', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'werderbremen', name: 'SV Werder Bremen', shortName: 'SVW', countryCode: 'GER', countryName: 'Alemanha', continent: 'Europa',
    leagueId: 'world_bundesliga', leagueName: 'Bundesliga', city: 'Bremen', stadium: 'Weserstadion', capacity: 42100,
    lat: 53.0664, lng: 8.8377, ovr: 78, shieldShape: 'diamond',
    colors: { primary: '#1d9053', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#1d9053', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'wolfsburg', name: 'VfL Wolfsburg', shortName: 'WOB', countryCode: 'GER', countryName: 'Alemanha', continent: 'Europa',
    leagueId: 'world_bundesliga', leagueName: 'Bundesliga', city: 'Wolfsburg', stadium: 'Volkswagen Arena', capacity: 30000,
    lat: 52.4328, lng: 10.8039, ovr: 78, shieldShape: 'circle',
    colors: { primary: '#65b32e', secondary: '#ffffff', accent: '#004d25', shorts: '#65b32e', socks: '#65b32e', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'schalke04', name: 'FC Schalke 04', shortName: 'S04', countryCode: 'GER', countryName: 'Alemanha', continent: 'Europa',
    leagueId: 'world_bundesliga', leagueName: 'Bundesliga', city: 'Gelsenkirchen', stadium: 'Veltins-Arena', capacity: 62271,
    lat: 51.5545, lng: 7.0676, ovr: 76, shieldShape: 'circle',
    colors: { primary: '#004d9d', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#004d9d', pattern: 'solid', gkColor: '#ca8a04' },
  },

  // ==================== FRANÇA (LIGUE 1) ====================
  {
    id: 'psg', name: 'Paris Saint-Germain', shortName: 'PSG', countryCode: 'FRA', countryName: 'França', continent: 'Europa',
    leagueId: 'world_ligue1', leagueName: 'Ligue 1', city: 'Paris', stadium: 'Parc des Princes', capacity: 47929,
    lat: 48.8414, lng: 2.253, ovr: 90, shieldShape: 'circle',
    colors: { primary: '#004170', secondary: '#da291c', accent: '#ffffff', shorts: '#004170', socks: '#004170', pattern: 'band', gkColor: '#16a34a' },
    stars: { 1: 'Lucas Chevalier', 2: 'Achraf Hakimi', 4: 'Marquinhos', 5: 'Willian Pacho', 3: 'Nuno Mendes', 6: 'João Neves', 8: 'Vitinha', 10: 'Désiré Doué', 7: 'Khvicha Kvaratskhelia', 11: 'Bradley Barcola', 9: 'Ousmane Dembélé' },
  },
  {
    id: 'marseille', name: 'Olympique de Marseille', shortName: 'OM', countryCode: 'FRA', countryName: 'França', continent: 'Europa',
    leagueId: 'world_ligue1', leagueName: 'Ligue 1', city: 'Marselha', stadium: 'Orange Vélodrome', capacity: 67394,
    lat: 43.2698, lng: 5.3959, ovr: 83, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#2faee0', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
    stars: { 6: 'Pierre-Emile Højbjerg', 10: 'Mason Greenwood', 8: 'Adrien Rabiot' },
  },
  {
    id: 'monaco', name: 'AS Monaco', shortName: 'MON', countryCode: 'FRA', countryName: 'França', continent: 'Europa',
    leagueId: 'world_ligue1', leagueName: 'Ligue 1', city: 'Mônaco', stadium: 'Stade Louis II', capacity: 16360,
    lat: 43.7276, lng: 7.4156, ovr: 82, shieldShape: 'shield',
    colors: { primary: '#e51b22', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'sash', gkColor: '#0284c7' },
    stars: { 10: 'Aleksandr Golovin', 7: 'Maghnes Akliouche' },
  },
  {
    id: 'lyon', name: 'Olympique Lyonnais', shortName: 'OL', countryCode: 'FRA', countryName: 'França', continent: 'Europa',
    leagueId: 'world_ligue1', leagueName: 'Ligue 1', city: 'Lyon', stadium: 'Groupama Stadium', capacity: 59186,
    lat: 45.7652, lng: 4.9821, ovr: 81, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#004494', accent: '#da291c', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#ca8a04' },
    stars: { 10: 'Rayan Cherki' },
  },
  {
    id: 'lille', name: 'LOSC Lille', shortName: 'LIL', countryCode: 'FRA', countryName: 'França', continent: 'Europa',
    leagueId: 'world_ligue1', leagueName: 'Ligue 1', city: 'Lille', stadium: 'Stade Pierre-Mauroy', capacity: 50186,
    lat: 50.6119, lng: 3.1305, ovr: 81, shieldShape: 'shield',
    colors: { primary: '#e01e13', secondary: '#1c2b59', accent: '#ffffff', shorts: '#1c2b59', socks: '#e01e13', pattern: 'solid', gkColor: '#16a34a' },
  },
  {
    id: 'nice', name: 'OGC Nice', shortName: 'NIC', countryCode: 'FRA', countryName: 'França', continent: 'Europa',
    leagueId: 'world_ligue1', leagueName: 'Ligue 1', city: 'Nice', stadium: 'Allianz Riviera', capacity: 36178,
    lat: 43.7051, lng: 7.1926, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#d40000', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'lens', name: 'RC Lens', shortName: 'RCL', countryCode: 'FRA', countryName: 'França', continent: 'Europa',
    leagueId: 'world_ligue1', leagueName: 'Ligue 1', city: 'Lens', stadium: 'Bollaert-Delelis', capacity: 38223,
    lat: 50.4329, lng: 2.815, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#e30613', secondary: '#ffed00', accent: '#111111', shorts: '#111111', socks: '#e30613', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'rennes', name: 'Stade Rennais', shortName: 'REN', countryCode: 'FRA', countryName: 'França', continent: 'Europa',
    leagueId: 'world_ligue1', leagueName: 'Ligue 1', city: 'Rennes', stadium: 'Roazhon Park', capacity: 29778,
    lat: 48.1075, lng: -1.7128, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#e1000f', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#16a34a' },
  },

  // ==================== PORTUGAL, PAÍSES BAIXOS & RESTO DA EUROPA ====================
  {
    id: 'benfica', name: 'SL Benfica', shortName: 'BEN', countryCode: 'POR', countryName: 'Portugal', continent: 'Europa',
    leagueId: 'world_portugal', leagueName: 'Liga Portugal', city: 'Lisboa', stadium: 'Estádio da Luz', capacity: 64642,
    lat: 38.7527, lng: -9.1847, ovr: 84, shieldShape: 'shield',
    colors: { primary: '#e30613', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#e30613', pattern: 'solid', gkColor: '#0f172a' },
    stars: { 1: 'Anatoliy Trubin', 4: 'António Silva', 5: 'Nicolás Otamendi', 8: 'Fredrik Aursnes', 9: 'Vangelis Pavlidis' },
  },
  {
    id: 'porto', name: 'FC Porto', shortName: 'POR', countryCode: 'POR', countryName: 'Portugal', continent: 'Europa',
    leagueId: 'world_portugal', leagueName: 'Liga Portugal', city: 'Porto', stadium: 'Estádio do Dragão', capacity: 50033,
    lat: 41.1618, lng: -8.5836, ovr: 83, shieldShape: 'classic',
    colors: { primary: '#00428c', secondary: '#ffffff', accent: '#facc15', shorts: '#00428c', socks: '#00428c', pattern: 'stripes', gkColor: '#ca8a04' },
    stars: { 1: 'Diogo Costa', 9: 'Samu Aghehowa', 10: 'Rodrigo Mora' },
  },
  {
    id: 'sporting', name: 'Sporting CP', shortName: 'SCP', countryCode: 'POR', countryName: 'Portugal', continent: 'Europa',
    leagueId: 'world_portugal', leagueName: 'Liga Portugal', city: 'Lisboa', stadium: 'José Alvalade', capacity: 50095,
    lat: 38.7612, lng: -9.1608, ovr: 84, shieldShape: 'shield',
    colors: { primary: '#008057', secondary: '#ffffff', accent: '#facc15', shorts: '#111111', socks: '#008057', pattern: 'hoops', gkColor: '#1e293b' },
    stars: { 4: 'Gonçalo Inácio', 6: 'Morten Hjulmand', 10: 'Pedro Gonçalves', 7: 'Geovany Quenda' },
  },
  {
    id: 'braga', name: 'SC Braga', shortName: 'BRA', countryCode: 'POR', countryName: 'Portugal', continent: 'Europa',
    leagueId: 'world_portugal', leagueName: 'Liga Portugal', city: 'Braga', stadium: 'Estádio Municipal de Braga', capacity: 30286,
    lat: 41.5622, lng: -8.431, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#c8102e', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#c8102e', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'psv', name: 'PSV Eindhoven', shortName: 'PSV', countryCode: 'NED', countryName: 'Países Baixos', continent: 'Europa',
    leagueId: 'world_eredivisie', leagueName: 'Eredivisie', city: 'Eindhoven', stadium: 'Philips Stadion', capacity: 35000,
    lat: 51.4417, lng: 5.4675, ovr: 82, shieldShape: 'classic',
    colors: { primary: '#ed1c24', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#ed1c24', pattern: 'stripes', gkColor: '#0284c7' },
    stars: { 8: 'Joey Veerman', 9: 'Luuk de Jong', 10: 'Malik Tillman' },
  },
  {
    id: 'ajax', name: 'AFC Ajax', shortName: 'AJA', countryCode: 'NED', countryName: 'Países Baixos', continent: 'Europa',
    leagueId: 'world_eredivisie', leagueName: 'Eredivisie', city: 'Amsterdã', stadium: 'Johan Cruijff Arena', capacity: 55865,
    lat: 52.3144, lng: 4.9419, ovr: 81, shieldShape: 'circle',
    colors: { primary: '#ffffff', secondary: '#d2122e', accent: '#d2122e', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#16a34a' },
    stars: { 4: 'Jorrel Hato', 6: 'Jordan Henderson', 9: 'Brian Brobbey' },
  },
  {
    id: 'feyenoord', name: 'Feyenoord', shortName: 'FEY', countryCode: 'NED', countryName: 'Países Baixos', continent: 'Europa',
    leagueId: 'world_eredivisie', leagueName: 'Eredivisie', city: 'Roterdã', stadium: 'De Kuip', capacity: 51117,
    lat: 51.8939, lng: 4.5231, ovr: 81, shieldShape: 'circle',
    colors: { primary: '#ee1c25', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#111111', pattern: 'half', gkColor: '#0284c7' },
  },
  {
    id: 'clubbrugge', name: 'Club Brugge', shortName: 'BRU', countryCode: 'BEL', countryName: 'Bélgica', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Bruges', stadium: 'Jan Breydelstadion', capacity: 29062,
    lat: 51.1933, lng: 3.1806, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#0066b3', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#0066b3', pattern: 'stripes', gkColor: '#ca8a04' },
  },
  {
    id: 'anderlecht', name: 'RSC Anderlecht', shortName: 'AND', countryCode: 'BEL', countryName: 'Bélgica', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Bruxelas', stadium: 'Lotto Park', capacity: 21500,
    lat: 50.8342, lng: 4.2983, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#562b8c', secondary: '#ffffff', accent: '#d4af37', shorts: '#562b8c', socks: '#562b8c', pattern: 'solid', gkColor: '#16a34a' },
  },
  {
    id: 'celtic', name: 'Celtic FC', shortName: 'CEL', countryCode: 'SCO', countryName: 'Escócia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Glasgow', stadium: 'Celtic Park', capacity: 60411,
    lat: 55.8497, lng: -4.2055, ovr: 79, shieldShape: 'circle',
    colors: { primary: '#018749', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'hoops', gkColor: '#1e293b' },
  },
  {
    id: 'rangers', name: 'Rangers FC', shortName: 'RAN', countryCode: 'SCO', countryName: 'Escócia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Glasgow', stadium: 'Ibrox Stadium', capacity: 50817,
    lat: 55.8532, lng: -4.3093, ovr: 78, shieldShape: 'circle',
    colors: { primary: '#1b458f', secondary: '#ffffff', accent: '#c8102e', shorts: '#ffffff', socks: '#111111', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'galatasaray', name: 'Galatasaray SK', shortName: 'GAL', countryCode: 'TUR', countryName: 'Turquia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Istambul', stadium: 'RAMS Park', capacity: 52280,
    lat: 41.1034, lng: 28.9912, ovr: 82, shieldShape: 'classic',
    colors: { primary: '#a90432', secondary: '#fdb912', accent: '#111111', shorts: '#ffffff', socks: '#a90432', pattern: 'half', gkColor: '#0284c7' },
    stars: { 9: 'Victor Osimhen', 10: 'Leroy Sané', 7: 'Mauro Icardi' },
  },
  {
    id: 'fenerbahce', name: 'Fenerbahçe SK', shortName: 'FEN', countryCode: 'TUR', countryName: 'Turquia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Istambul', stadium: 'Ülker Stadyumu', capacity: 47430,
    lat: 40.9877, lng: 29.0369, ovr: 81, shieldShape: 'shield',
    colors: { primary: '#ffed00', secondary: '#002d72', accent: '#ffffff', shorts: '#002d72', socks: '#002d72', pattern: 'stripes', gkColor: '#16a34a' },
    stars: { 10: 'Anderson Talisca' },
  },
  {
    id: 'besiktas', name: 'Beşiktaş JK', shortName: 'BJK', countryCode: 'TUR', countryName: 'Turquia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Istambul', stadium: 'Tüpraş Stadyumu', capacity: 42590,
    lat: 41.0392, lng: 28.9941, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#e30a17', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'olympiacos', name: 'Olympiacos FC', shortName: 'OLY', countryCode: 'GRE', countryName: 'Grécia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Pireu / Atenas', stadium: 'Karaiskakis Stadium', capacity: 33334,
    lat: 37.9464, lng: 23.6644, ovr: 79, shieldShape: 'circle',
    colors: { primary: '#e2001a', secondary: '#ffffff', accent: '#d4af37', shorts: '#e2001a', socks: '#e2001a', pattern: 'stripes', gkColor: '#1e293b' },
  },
  {
    id: 'panathinaikos', name: 'Panathinaikos FC', shortName: 'PAO', countryCode: 'GRE', countryName: 'Grécia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Atenas', stadium: 'OAKA / Apostolos Nikolaidis', capacity: 69618,
    lat: 38.0361, lng: 23.7876, ovr: 77, shieldShape: 'circle',
    colors: { primary: '#007a3d', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#007a3d', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'salzburg', name: 'FC Red Bull Salzburg', shortName: 'SAL', countryCode: 'AUT', countryName: 'Áustria', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Salzburgo', stadium: 'Red Bull Arena', capacity: 30188,
    lat: 47.8162, lng: 12.9982, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#dd0741', accent: '#001f4d', shorts: '#dd0741', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
  },
  {
    id: 'youngboys', name: 'BSC Young Boys', shortName: 'YB', countryCode: 'SUI', countryName: 'Suíça', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Berna', stadium: 'Stadion Wankdorf', capacity: 31500,
    lat: 46.9631, lng: 7.4648, ovr: 77, shieldShape: 'circle',
    colors: { primary: '#ffcc00', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#ffcc00', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'copenhagen', name: 'FC Copenhagen', shortName: 'FCK', countryCode: 'DEN', countryName: 'Dinamarca', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Copenhague', stadium: 'Parken Stadium', capacity: 38065,
    lat: 55.7027, lng: 12.5722, ovr: 78, shieldShape: 'circle',
    colors: { primary: '#ffffff', secondary: '#0038a8', accent: '#d4001a', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
  },
  {
    id: 'bodoglimt', name: 'FK Bodø/Glimt', shortName: 'BOD', countryCode: 'NOR', countryName: 'Noruega', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Bodø', stadium: 'Aspmyra Stadion', capacity: 8270,
    lat: 67.2747, lng: 14.3982, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#ffea00', secondary: '#111111', accent: '#ffffff', shorts: '#ffea00', socks: '#ffea00', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'malmo', name: 'Malmö FF', shortName: 'MFF', countryCode: 'SWE', countryName: 'Suécia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Malmö', stadium: 'Eleda Stadion', capacity: 22500,
    lat: 55.5838, lng: 12.9875, ovr: 76, shieldShape: 'shield',
    colors: { primary: '#6cb4e4', secondary: '#ffffff', accent: '#002f6c', shorts: '#ffffff', socks: '#6cb4e4', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'dinamozagreb', name: 'GNK Dinamo Zagreb', shortName: 'DZG', countryCode: 'CRO', countryName: 'Croácia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Zagreb', stadium: 'Stadion Maksimir', capacity: 35123,
    lat: 45.8189, lng: 16.0181, ovr: 78, shieldShape: 'circle',
    colors: { primary: '#004899', secondary: '#ffffff', accent: '#e20613', shorts: '#004899', socks: '#004899', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'crvenazvezda', name: 'Estrela Vermelha', shortName: 'CZV', countryCode: 'SRB', countryName: 'Sérvia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Belgrado', stadium: 'Rajko Mitić (Marakana)', capacity: 51755,
    lat: 44.7832, lng: 20.4649, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#d2122e', secondary: '#ffffff', accent: '#003893', shorts: '#d2122e', socks: '#ffffff', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'legiawarsaw', name: 'Legia Varsóvia', shortName: 'LEG', countryCode: 'POL', countryName: 'Polônia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Varsóvia', stadium: 'Stadion Wojska Polskiego', capacity: 31103,
    lat: 52.2205, lng: 21.0406, ovr: 76, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#007a3d', accent: '#dc2626', shorts: '#111111', socks: '#ffffff', pattern: 'sash', gkColor: '#ca8a04' },
  },
  {
    id: 'spartapraha', name: 'AC Sparta Praga', shortName: 'SPA', countryCode: 'CZE', countryName: 'República Tcheca', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Praga', stadium: 'epet ARENA', capacity: 18349,
    lat: 50.0998, lng: 14.4159, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#7d1c2e', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#111111', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'shakhtar', name: 'Shakhtar Donetsk', shortName: 'SHK', countryCode: 'UKR', countryName: 'Ucrânia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Donetsk / Kiev', stadium: 'Arena Lviv', capacity: 34915,
    lat: 49.775, lng: 24.0279, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#f36f21', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#f36f21', pattern: 'stripes', gkColor: '#0284c7' },
    stars: { 10: 'Kevin', 7: 'Eguinaldo' },
  },
  {
    id: 'fcsb', name: 'FCSB Bucareste', shortName: 'FCSB', countryCode: 'ROU', countryName: 'Romênia', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Bucareste', stadium: 'Arena Națională', capacity: 55634,
    lat: 44.4372, lng: 26.1525, ovr: 75, shieldShape: 'shield',
    colors: { primary: '#d2122e', secondary: '#003893', accent: '#facc15', shorts: '#003893', socks: '#d2122e', pattern: 'stripes', gkColor: '#16a34a' },
  },
  {
    id: 'ferencvaros', name: 'Ferencvárosi TC', shortName: 'FTC', countryCode: 'HUN', countryName: 'Hungria', continent: 'Europa',
    leagueId: 'world_europe_mix', leagueName: 'Ligas Europeias', city: 'Budapeste', stadium: 'Groupama Arena', capacity: 22000,
    lat: 47.4756, lng: 19.0956, ovr: 76, shieldShape: 'shield',
    colors: { primary: '#008c45', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#008c45', pattern: 'stripes', gkColor: '#1e293b' },
  },

  // ==================== AMÉRICA DO SUL (ARGENTINA, URUGUAI, COLÔMBIA, CHILE, PARAGUAI, EQUADOR, PERU, BOLÍVIA, VENEZUELA) ====================
  {
    id: 'riverplate', name: 'CA River Plate', shortName: 'RIV', countryCode: 'ARG', countryName: 'Argentina', continent: 'América do Sul',
    leagueId: 'world_argentina', leagueName: 'Liga Profissional Argentina', city: 'Buenos Aires', stadium: 'Mâs Monumental', capacity: 84567,
    lat: -34.5453, lng: -58.4498, ovr: 82, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#dc0000', accent: '#111111', shorts: '#111111', socks: '#ffffff', pattern: 'sash', gkColor: '#16a34a' },
    stars: { 1: 'Franco Armani', 2: 'Gonzalo Montiel', 3: 'Marcos Acuña', 8: 'Enzo Pérez', 10: 'Juanfer Quintero', 9: 'Miguel Borja' },
  },
  {
    id: 'bocajuniors', name: 'CA Boca Juniors', shortName: 'BOC', countryCode: 'ARG', countryName: 'Argentina', continent: 'América do Sul',
    leagueId: 'world_argentina', leagueName: 'Liga Profissional Argentina', city: 'Buenos Aires', stadium: 'La Bombonera', capacity: 54000,
    lat: -34.6356, lng: -58.3647, ovr: 81, shieldShape: 'shield',
    colors: { primary: '#003e7e', secondary: '#facc15', accent: '#ffffff', shorts: '#003e7e', socks: '#003e7e', pattern: 'band', gkColor: '#ca8a04' },
    stars: { 1: 'Agustín Marchesín', 5: 'Leandro Paredes', 8: 'Ander Herrera', 10: 'Carlos Palacios', 9: 'Edinson Cavani' },
  },
  {
    id: 'racingclub', name: 'Racing Club', shortName: 'RAC', countryCode: 'ARG', countryName: 'Argentina', continent: 'América do Sul',
    leagueId: 'world_argentina', leagueName: 'Liga Profissional Argentina', city: 'Avellaneda', stadium: 'El Cilindro', capacity: 51000,
    lat: -34.6675, lng: -58.3686, ovr: 80, shieldShape: 'shield',
    colors: { primary: '#56b4e9', secondary: '#ffffff', accent: '#003876', shorts: '#003876', socks: '#ffffff', pattern: 'stripes', gkColor: '#1e293b' },
    stars: { 9: 'Adrián Martínez' },
  },
  {
    id: 'independiente', name: 'CA Independiente', shortName: 'IND', countryCode: 'ARG', countryName: 'Argentina', continent: 'América do Sul',
    leagueId: 'world_argentina', leagueName: 'Liga Profissional Argentina', city: 'Avellaneda', stadium: 'Libertadores de América', capacity: 42069,
    lat: -34.6703, lng: -58.3711, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#d2122e', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#d2122e', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'sanlorenzo', name: 'San Lorenzo', shortName: 'SLO', countryCode: 'ARG', countryName: 'Argentina', continent: 'América do Sul',
    leagueId: 'world_argentina', leagueName: 'Liga Profissional Argentina', city: 'Buenos Aires', stadium: 'Nuevo Gasómetro', capacity: 47964,
    lat: -34.652, lng: -58.4401, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#002c6c', secondary: '#d2122e', accent: '#ffffff', shorts: '#002c6c', socks: '#002c6c', pattern: 'stripes', gkColor: '#ca8a04' },
  },
  {
    id: 'estudiantes', name: 'Estudiantes LP', shortName: 'EST', countryCode: 'ARG', countryName: 'Argentina', continent: 'América do Sul',
    leagueId: 'world_argentina', leagueName: 'Liga Profissional Argentina', city: 'La Plata', stadium: 'UNO Jorge Luis Hirschi', capacity: 32530,
    lat: -34.9119, lng: -57.9389, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#d2122e', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#d2122e', pattern: 'stripes', gkColor: '#16a34a' },
  },
  {
    id: 'velez', name: 'Vélez Sarsfield', shortName: 'VEL', countryCode: 'ARG', countryName: 'Argentina', continent: 'América do Sul',
    leagueId: 'world_argentina', leagueName: 'Liga Profissional Argentina', city: 'Buenos Aires', stadium: 'José Amalfitani', capacity: 49540,
    lat: -34.6353, lng: -58.5207, ovr: 79, shieldShape: 'classic',
    colors: { primary: '#ffffff', secondary: '#004b93', accent: '#004b93', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#1e293b' },
  },
  {
    id: 'talleres', name: 'CA Talleres', shortName: 'TAL', countryCode: 'ARG', countryName: 'Argentina', continent: 'América do Sul',
    leagueId: 'world_argentina', leagueName: 'Liga Profissional Argentina', city: 'Córdoba', stadium: 'Mario Alberto Kempes', capacity: 57000,
    lat: -31.3689, lng: -64.2462, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#002b5c', secondary: '#ffffff', accent: '#ffffff', shorts: '#002b5c', socks: '#002b5c', pattern: 'stripes', gkColor: '#ca8a04' },
  },
  {
    id: 'rosariocentral', name: 'Rosario Central', shortName: 'ROS', countryCode: 'ARG', countryName: 'Argentina', continent: 'América do Sul',
    leagueId: 'world_argentina', leagueName: 'Liga Profissional Argentina', city: 'Rosário', stadium: 'Gigante de Arroyito', capacity: 46955,
    lat: -32.914, lng: -60.6746, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#002f6c', secondary: '#facc15', accent: '#ffffff', shorts: '#002f6c', socks: '#002f6c', pattern: 'stripes', gkColor: '#16a34a' },
    stars: { 11: 'Ángel Di María' },
  },
  {
    id: 'newells', name: "Newell's Old Boys", shortName: 'NOB', countryCode: 'ARG', countryName: 'Argentina', continent: 'América do Sul',
    leagueId: 'world_argentina', leagueName: 'Liga Profissional Argentina', city: 'Rosário', stadium: 'Coloso Marcelo Bielsa', capacity: 42000,
    lat: -32.956, lng: -60.6615, ovr: 76, shieldShape: 'shield',
    colors: { primary: '#c8102e', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'half', gkColor: '#0284c7' },
  },
  {
    id: 'penarol', name: 'CA Peñarol', shortName: 'PEN', countryCode: 'URU', countryName: 'Uruguai', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Montevidéu', stadium: 'Campeón del Siglo', capacity: 40700,
    lat: -34.7967, lng: -56.0672, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
    stars: { 10: 'Leonardo Fernández' },
  },
  {
    id: 'nacionaluru', name: 'Club Nacional', shortName: 'NAC', countryCode: 'URU', countryName: 'Uruguai', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Montevidéu', stadium: 'Gran Parque Central', capacity: 34000,
    lat: -34.8844, lng: -56.1586, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#003893', accent: '#d2122e', shorts: '#003893', socks: '#003893', pattern: 'band', gkColor: '#16a34a' },
  },
  {
    id: 'atleticonacional', name: 'Atlético Nacional', shortName: 'ATN', countryCode: 'COL', countryName: 'Colômbia', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Medellín', stadium: 'Atanasio Girardot', capacity: 40943,
    lat: 6.2568, lng: -75.5902, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#007a33', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#007a33', pattern: 'stripes', gkColor: '#1e293b' },
    stars: { 1: 'David Ospina', 10: 'Edwin Cardona' },
  },
  {
    id: 'millonarios', name: 'Millonarios FC', shortName: 'MIL-CO', countryCode: 'COL', countryName: 'Colômbia', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Bogotá', stadium: 'El Campín', capacity: 36343,
    lat: 4.6459, lng: -74.0775, ovr: 78, shieldShape: 'circle',
    colors: { primary: '#004b93', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#004b93', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'americacali', name: 'América de Cali', shortName: 'AMC', countryCode: 'COL', countryName: 'Colômbia', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Cali', stadium: 'Pascual Guerrero', capacity: 37899,
    lat: 3.4297, lng: -76.5411, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#d2122e', secondary: '#ffffff', accent: '#facc15', shorts: '#d2122e', socks: '#d2122e', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'junior', name: 'Junior Barranquilla', shortName: 'JUN', countryCode: 'COL', countryName: 'Colômbia', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Barranquilla', stadium: 'Metropolitano Roberto Meléndez', capacity: 46692,
    lat: 10.9269, lng: -74.8006, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#d2122e', secondary: '#ffffff', accent: '#003893', shorts: '#003893', socks: '#d2122e', pattern: 'stripes', gkColor: '#16a34a' },
  },
  {
    id: 'colocolo', name: 'Colo-Colo', shortName: 'COL', countryCode: 'CHI', countryName: 'Chile', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Santiago', stadium: 'Monumental David Arellano', capacity: 43667,
    lat: -33.5065, lng: -70.6059, ovr: 78, shieldShape: 'circle',
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#d2122e', shorts: '#111111', socks: '#ffffff', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 8: 'Arturo Vidal' },
  },
  {
    id: 'uchile', name: 'Universidad de Chile', shortName: 'UCH', countryCode: 'CHI', countryName: 'Chile', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Santiago', stadium: 'Estadio Nacional', capacity: 48665,
    lat: -33.4646, lng: -70.6107, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#0038a8', secondary: '#d2122e', accent: '#ffffff', shorts: '#0038a8', socks: '#0038a8', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'olimpia', name: 'Club Olimpia', shortName: 'OLI', countryCode: 'PAR', countryName: 'Paraguai', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Assunção', stadium: 'Defensores del Chaco', capacity: 42354,
    lat: -25.2919, lng: -57.6573, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#16a34a' },
  },
  {
    id: 'cerroporteno', name: 'Cerro Porteño', shortName: 'CCP', countryCode: 'PAR', countryName: 'Paraguai', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Assunção', stadium: 'La Nueva Olla', capacity: 45000,
    lat: -25.2997, lng: -57.6383, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#003893', secondary: '#d2122e', accent: '#ffffff', shorts: '#003893', socks: '#003893', pattern: 'stripes', gkColor: '#ca8a04' },
  },
  {
    id: 'lduquito', name: 'LDU Quito', shortName: 'LDU', countryCode: 'ECU', countryName: 'Equador', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Quito', stadium: 'Rodrigo Paz Delgado', capacity: 41575,
    lat: -0.1078, lng: -78.4892, ovr: 78, shieldShape: 'classic',
    colors: { primary: '#ffffff', secondary: '#d2122e', accent: '#003893', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'idv', name: 'Independiente del Valle', shortName: 'IDV', countryCode: 'ECU', countryName: 'Equador', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Sangolquí / Quito', stadium: 'Banco Guayaquil', capacity: 12000,
    lat: -0.3119, lng: -78.4414, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#111111', secondary: '#0072bc', accent: '#ec4899', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#ca8a04' },
  },
  {
    id: 'alianzalima', name: 'Alianza Lima', shortName: 'ALI', countryCode: 'PER', countryName: 'Peru', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Lima', stadium: 'Alejandro Villanueva', capacity: 33938,
    lat: -12.0686, lng: -77.0226, ovr: 75, shieldShape: 'shield',
    colors: { primary: '#002c6c', secondary: '#ffffff', accent: '#d4af37', shorts: '#002c6c', socks: '#002c6c', pattern: 'stripes', gkColor: '#16a34a' },
  },
  {
    id: 'universitario', name: 'Universitario de Deportes', shortName: 'UNI', countryCode: 'PER', countryName: 'Peru', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'Lima', stadium: 'Estadio Monumental U', capacity: 80093,
    lat: -12.0558, lng: -76.9358, ovr: 75, shieldShape: 'circle',
    colors: { primary: '#f5f0dc', secondary: '#800020', accent: '#800020', shorts: '#f5f0dc', socks: '#800020', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'bolivar', name: 'Club Bolívar', shortName: 'BOL-BO', countryCode: 'BOL', countryName: 'Bolívia', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'La Paz', stadium: 'Hernando Siles', capacity: 41143,
    lat: -16.4994, lng: -68.1228, ovr: 75, shieldShape: 'circle',
    colors: { primary: '#38bdf8', secondary: '#ffffff', accent: '#003893', shorts: '#38bdf8', socks: '#38bdf8', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'tachira', name: 'Deportivo Táchira', shortName: 'TAC', countryCode: 'VEN', countryName: 'Venezuela', continent: 'América do Sul',
    leagueId: 'world_south_america', leagueName: 'Ligas Sul-Americanas', city: 'San Cristóbal', stadium: 'Pueblo Nuevo', capacity: 38755,
    lat: 7.7856, lng: -72.1981, ovr: 74, shieldShape: 'shield',
    colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'stripes', gkColor: '#0284c7' },
  },

  // ==================== AMÉRICA DO NORTE & CENTRAL (MLS & LIGA MX) ====================
  {
    id: 'intermiami', name: 'Inter Miami CF', shortName: 'MIA', countryCode: 'USA', countryName: 'Estados Unidos', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Miami', stadium: 'Chase Stadium', capacity: 21550,
    lat: 26.193, lng: -80.161, ovr: 82, shieldShape: 'circle',
    colors: { primary: '#f7b5cd', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#f7b5cd', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 5: 'Sergio Busquets', 3: 'Jordi Alba', 8: 'Rodrigo De Paul', 10: 'Lionel Messi', 9: 'Luis Suárez' },
  },
  {
    id: 'lagalaxy', name: 'LA Galaxy', shortName: 'LAG', countryCode: 'USA', countryName: 'Estados Unidos', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Los Angeles', stadium: 'Dignity Health Sports Park', capacity: 27000,
    lat: 33.8644, lng: -118.2611, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#00245d', accent: '#ffd200', shorts: '#ffffff', socks: '#ffffff', pattern: 'sash', gkColor: '#16a34a' },
    stars: { 10: 'Riqui Puig', 11: 'Marco Reus' },
  },
  {
    id: 'lafc', name: 'Los Angeles FC', shortName: 'LAFC', countryCode: 'USA', countryName: 'Estados Unidos', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Los Angeles', stadium: 'BMO Stadium', capacity: 22000,
    lat: 34.013, lng: -118.285, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#111111', secondary: '#c39e6d', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 1: 'Hugo Lloris', 7: 'Son Heung-min' },
  },
  {
    id: 'columbuscrew', name: 'Columbus Crew', shortName: 'CLB', countryCode: 'USA', countryName: 'Estados Unidos', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Columbus', stadium: 'Lower.com Field', capacity: 20371,
    lat: 39.9685, lng: -83.017, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#fedd00', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#fedd00', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'seattlesounders', name: 'Seattle Sounders', shortName: 'SEA', countryCode: 'USA', countryName: 'Estados Unidos', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Seattle', stadium: 'Lumen Field', capacity: 68740,
    lat: 47.5952, lng: -122.3316, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#5d9732', secondary: '#005595', accent: '#ffffff', shorts: '#005595', socks: '#5d9732', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'atlantaunited', name: 'Atlanta United', shortName: 'ATL', countryCode: 'USA', countryName: 'Estados Unidos', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Atlanta', stadium: 'Mercedes-Benz Stadium', capacity: 71000,
    lat: 33.7554, lng: -84.4009, ovr: 77, shieldShape: 'circle',
    colors: { primary: '#80000a', secondary: '#111111', accent: '#a19060', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'nycfc', name: 'New York City FC', shortName: 'NYC', countryCode: 'USA', countryName: 'Estados Unidos', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Nova York', stadium: 'Yankee Stadium', capacity: 46537,
    lat: 40.8296, lng: -73.9262, ovr: 77, shieldShape: 'circle',
    colors: { primary: '#6cace4', secondary: '#041e42', accent: '#ff6c00', shorts: '#041e42', socks: '#6cace4', pattern: 'solid', gkColor: '#16a34a' },
  },
  {
    id: 'torontofc', name: 'Toronto FC', shortName: 'TOR-CA', countryCode: 'CAN', countryName: 'Canadá', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Toronto', stadium: 'BMO Field', capacity: 28180,
    lat: 43.6332, lng: -79.4186, ovr: 75, shieldShape: 'shield',
    colors: { primary: '#e31937', secondary: '#455560', accent: '#ffffff', shorts: '#111111', socks: '#e31937', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'america_mex', name: 'Club América', shortName: 'AME', countryCode: 'MEX', countryName: 'México', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Cidade do México', stadium: 'Estadio Azteca', capacity: 87523,
    lat: 19.3029, lng: -99.1505, ovr: 81, shieldShape: 'circle',
    colors: { primary: '#facc15', secondary: '#002d62', accent: '#d2122e', shorts: '#002d62', socks: '#facc15', pattern: 'solid', gkColor: '#16a34a' },
    stars: { 9: 'Henry Martín', 10: 'Álvaro Fidalgo' },
  },
  {
    id: 'chivas', name: 'CD Guadalajara (Chivas)', shortName: 'CHV', countryCode: 'MEX', countryName: 'México', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Guadalajara', stadium: 'Estadio Akron', capacity: 46232,
    lat: 20.6817, lng: -103.4628, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#d2122e', secondary: '#ffffff', accent: '#002d62', shorts: '#002d62', socks: '#ffffff', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'cruzazul', name: 'Cruz Azul', shortName: 'CAZ', countryCode: 'MEX', countryName: 'México', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Cidade do México', stadium: 'Estadio Olímpico Universitario', capacity: 58445,
    lat: 19.3319, lng: -99.1922, ovr: 79, shieldShape: 'circle',
    colors: { primary: '#0047a0', secondary: '#ffffff', accent: '#d2122e', shorts: '#0047a0', socks: '#0047a0', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'tigres', name: 'Tigres UANL', shortName: 'TIG', countryCode: 'MEX', countryName: 'México', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Monterrey', stadium: 'Estadio Universitario', capacity: 41886,
    lat: 25.7226, lng: -100.312, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#f5b800', secondary: '#003893', accent: '#ffffff', shorts: '#003893', socks: '#f5b800', pattern: 'band', gkColor: '#16a34a' },
    stars: { 10: 'André-Pierre Gignac' },
  },
  {
    id: 'monterrey', name: 'CF Monterrey (Rayados)', shortName: 'MTY', countryCode: 'MEX', countryName: 'México', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'Monterrey', stadium: 'Estadio BBVA', capacity: 53500,
    lat: 25.6691, lng: -100.2444, ovr: 80, shieldShape: 'shield',
    colors: { primary: '#0a2240', secondary: '#ffffff', accent: '#38bdf8', shorts: '#0a2240', socks: '#0a2240', pattern: 'stripes', gkColor: '#ca8a04' },
    stars: { 4: 'Sergio Ramos', 10: 'Sergio Canales' },
  },
  {
    id: 'saprissa', name: 'Deportivo Saprissa', shortName: 'SAP', countryCode: 'CRC', countryName: 'Costa Rica', continent: 'América do Norte',
    leagueId: 'world_concacaf', leagueName: 'MLS & Liga MX', city: 'San José', stadium: 'Ricardo Saprissa Aymá', capacity: 23112,
    lat: 9.9656, lng: -84.0754, ovr: 73, shieldShape: 'shield',
    colors: { primary: '#6c1d45', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#6c1d45', pattern: 'solid', gkColor: '#0284c7' },
  },

  // ==================== ÁFRICA (CAF CHAMPIONS) ====================
  {
    id: 'alahly', name: 'Al Ahly SC', shortName: 'AHL', countryCode: 'EGY', countryName: 'Egito', continent: 'África',
    leagueId: 'world_caf', leagueName: 'CAF Liga dos Campeões', city: 'Cairo', stadium: 'Cairo International Stadium', capacity: 75000,
    lat: 30.0691, lng: 31.3123, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#d2122e', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#d2122e', pattern: 'solid', gkColor: '#16a34a' },
    stars: { 1: 'Mohamed El Shenawy', 10: 'Emam Ashour', 9: 'Wessam Abou Ali' },
  },
  {
    id: 'zamalek', name: 'Zamalek SC', shortName: 'ZAM', countryCode: 'EGY', countryName: 'Egito', continent: 'África',
    leagueId: 'world_caf', leagueName: 'CAF Liga dos Campeões', city: 'Cairo / Gizé', stadium: 'Cairo International Stadium', capacity: 75000,
    lat: 30.056, lng: 31.201, ovr: 77, shieldShape: 'circle',
    colors: { primary: '#ffffff', secondary: '#d2122e', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#0284c7' },
  },
  {
    id: 'wydad', name: 'Wydad AC', shortName: 'WAC', countryCode: 'MAR', countryName: 'Marrocos', continent: 'África',
    leagueId: 'world_caf', leagueName: 'CAF Liga dos Campeões', city: 'Casablanca', stadium: 'Stade Mohammed V', capacity: 45891,
    lat: 33.5829, lng: -7.6469, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#d2122e', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#d2122e', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'rajacasablanca', name: 'Raja Casablanca', shortName: 'RCA', countryCode: 'MAR', countryName: 'Marrocos', continent: 'África',
    leagueId: 'world_caf', leagueName: 'CAF Liga dos Campeões', city: 'Casablanca', stadium: 'Stade Mohammed V', capacity: 45891,
    lat: 33.568, lng: -7.619, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#007a3d', secondary: '#ffffff', accent: '#facc15', shorts: '#007a3d', socks: '#007a3d', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'mamelodi', name: 'Mamelodi Sundowns', shortName: 'SUN-ZA', countryCode: 'RSA', countryName: 'África do Sul', continent: 'África',
    leagueId: 'world_caf', leagueName: 'CAF Liga dos Campeões', city: 'Pretória', stadium: 'Loftus Versfeld', capacity: 51762,
    lat: -25.7533, lng: 28.2228, ovr: 78, shieldShape: 'circle',
    colors: { primary: '#facc15', secondary: '#007a3d', accent: '#003893', shorts: '#003893', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' },
    stars: { 10: 'Lucas Ribeiro Costa', 1: 'Ronwen Williams' },
  },
  {
    id: 'orlandopirates', name: 'Orlando Pirates', shortName: 'ORL', countryCode: 'RSA', countryName: 'África do Sul', continent: 'África',
    leagueId: 'world_caf', leagueName: 'CAF Liga dos Campeões', city: 'Joanesburgo', stadium: 'Orlando Stadium', capacity: 37313,
    lat: -26.2317, lng: 27.9228, ovr: 75, shieldShape: 'circle',
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#d2122e', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#16a34a' },
  },
  {
    id: 'esperancetunis', name: 'Espérance de Tunis', shortName: 'EST-TN', countryCode: 'TUN', countryName: 'Tunísia', continent: 'África',
    leagueId: 'world_caf', leagueName: 'CAF Liga dos Campeões', city: 'Túnis', stadium: 'Hammadi Agrebi Stadium', capacity: 60000,
    lat: 36.7478, lng: 10.2729, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#facc15', secondary: '#d2122e', accent: '#111111', shorts: '#111111', socks: '#d2122e', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'belouizdad', name: 'CR Belouizdad', shortName: 'CRB-DZ', countryCode: 'ALG', countryName: 'Argélia', continent: 'África',
    leagueId: 'world_caf', leagueName: 'CAF Liga dos Campeões', city: 'Argel', stadium: '5 Juillet 1962', capacity: 64000,
    lat: 36.7599, lng: 2.995, ovr: 75, shieldShape: 'shield',
    colors: { primary: '#d2122e', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#d2122e', pattern: 'band', gkColor: '#16a34a' },
  },
  {
    id: 'tpmazembe', name: 'TP Mazembe', shortName: 'TPM', countryCode: 'COD', countryName: 'RD Congo', continent: 'África',
    leagueId: 'world_caf', leagueName: 'CAF Liga dos Campeões', city: 'Lubumbashi', stadium: 'Stade TP Mazembe', capacity: 18500,
    lat: -11.6789, lng: 27.4847, ovr: 75, shieldShape: 'shield',
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#facc15', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'petroluanda', name: 'Petro de Luanda', shortName: 'PET', countryCode: 'ANG', countryName: 'Angola', continent: 'África',
    leagueId: 'world_caf', leagueName: 'CAF Liga dos Campeões', city: 'Luanda', stadium: 'Estádio 11 de Novembro', capacity: 48500,
    lat: -8.9708, lng: 13.2842, ovr: 74, shieldShape: 'circle',
    colors: { primary: '#003893', secondary: '#facc15', accent: '#d2122e', shorts: '#003893', socks: '#003893', pattern: 'band', gkColor: '#16a34a' },
  },
  {
    id: 'enyimba', name: 'Enyimba FC', shortName: 'ENY', countryCode: 'NGA', countryName: 'Nigéria', continent: 'África',
    leagueId: 'world_caf', leagueName: 'CAF Liga dos Campeões', city: 'Aba', stadium: 'Enyimba Stadium', capacity: 16000,
    lat: 5.1066, lng: 7.3667, ovr: 73, shieldShape: 'circle',
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#facc15', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'asecmimosas', name: 'ASEC Mimosas', shortName: 'ASEC', countryCode: 'CIV', countryName: 'Costa do Marfim', continent: 'África',
    leagueId: 'world_caf', leagueName: 'CAF Liga dos Campeões', city: 'Abidjan', stadium: 'Félix Houphouët-Boigny', capacity: 33000,
    lat: 5.3284, lng: -4.0185, ovr: 74, shieldShape: 'shield',
    colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'solid', gkColor: '#16a34a' },
  },

  // ==================== ÁSIA (SAUDI PRO LEAGUE, J1 LEAGUE, K LEAGUE, AFC) ====================
  {
    id: 'alhilal', name: 'Al-Hilal SFC', shortName: 'HIL', countryCode: 'KSA', countryName: 'Arábia Saudita', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Riade', stadium: 'Kingdom Arena', capacity: 26000,
    lat: 24.7897, lng: 46.6095, ovr: 84, shieldShape: 'shield',
    colors: { primary: '#0047a0', secondary: '#ffffff', accent: '#38bdf8', shorts: '#0047a0', socks: '#0047a0', pattern: 'solid', gkColor: '#ca8a04' },
    stars: { 1: 'Yassine Bounou', 4: 'Kalidou Koulibaly', 3: 'Theo Hernández', 6: 'Rúben Neves', 8: 'Sergej Milinković-Savić', 10: 'Malcom', 7: 'Salem Al-Dawsari', 9: 'Darwin Núñez' },
  },
  {
    id: 'alnassr', name: 'Al-Nassr FC', shortName: 'NAS', countryCode: 'KSA', countryName: 'Arábia Saudita', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Riade', stadium: 'Al-Awwal Park', capacity: 25000,
    lat: 24.7294, lng: 46.6236, ovr: 83, shieldShape: 'shield',
    colors: { primary: '#facc15', secondary: '#003893', accent: '#ffffff', shorts: '#003893', socks: '#facc15', pattern: 'solid', gkColor: '#16a34a' },
    stars: { 1: 'Bento', 4: 'Mohamed Simakan', 6: 'Marcelo Brozović', 10: 'João Félix', 11: 'Sadio Mané', 7: 'Cristiano Ronaldo' },
  },
  {
    id: 'alittihad', name: 'Al-Ittihad', shortName: 'ITT', countryCode: 'KSA', countryName: 'Arábia Saudita', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Jidá', stadium: 'King Abdullah Sports City', capacity: 62345,
    lat: 21.7636, lng: 39.1645, ovr: 82, shieldShape: 'shield',
    colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
    stars: { 6: "N'Golo Kanté", 8: 'Fabinho', 7: 'Moussa Diaby', 9: 'Karim Benzema' },
  },
  {
    id: 'alahlisaudi', name: 'Al-Ahli Saudi', shortName: 'AHL-SA', countryCode: 'KSA', countryName: 'Arábia Saudita', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Jidá', stadium: 'King Abdullah Sports City', capacity: 62345,
    lat: 21.5433, lng: 39.1728, ovr: 81, shieldShape: 'shield',
    colors: { primary: '#007a3d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#007a3d', pattern: 'solid', gkColor: '#1e293b' },
    stars: { 1: 'Édouard Mendy', 8: 'Franck Kessié', 7: 'Riyad Mahrez', 9: 'Ivan Toney' },
  },
  {
    id: 'visselkobe', name: 'Vissel Kobe', shortName: 'VIS', countryCode: 'JPN', countryName: 'Japão', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Kobe', stadium: 'Noevir Stadium Kobe', capacity: 30132,
    lat: 34.6567, lng: 135.1695, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#8b0029', secondary: '#ffffff', accent: '#d4af37', shorts: '#8b0029', socks: '#8b0029', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 10: 'Yuya Osako', 11: 'Yoshinori Muto' },
  },
  {
    id: 'urawareds', name: 'Urawa Red Diamonds', shortName: 'URA', countryCode: 'JPN', countryName: 'Japão', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Saitama / Tóquio', stadium: 'Saitama Stadium 2002', capacity: 63700,
    lat: 35.9032, lng: 139.7176, ovr: 77, shieldShape: 'diamond',
    colors: { primary: '#e60012', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#111111', pattern: 'solid', gkColor: '#16a34a' },
    stars: { 10: 'Matheus Sávio' },
  },
  {
    id: 'yokohamafm', name: 'Yokohama F. Marinos', shortName: 'YFM', countryCode: 'JPN', countryName: 'Japão', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Yokohama', stadium: 'Nissan Stadium', capacity: 72327,
    lat: 35.51, lng: 139.6064, ovr: 76, shieldShape: 'shield',
    colors: { primary: '#0047a0', secondary: '#ffffff', accent: '#e60012', shorts: '#ffffff', socks: '#e60012', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'kawasakifrontale', name: 'Kawasaki Frontale', shortName: 'KAW', countryCode: 'JPN', countryName: 'Japão', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Kawasaki', stadium: 'Uvance Todoroki', capacity: 26827,
    lat: 35.5858, lng: 139.6528, ovr: 76, shieldShape: 'shield',
    colors: { primary: '#009fe8', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#009fe8', pattern: 'stripes', gkColor: '#b91c1c' },
  },
  {
    id: 'ulsanhd', name: 'Ulsan HD FC', shortName: 'ULS', countryCode: 'KOR', countryName: 'Coreia do Sul', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Ulsan', stadium: 'Ulsan Munsu', capacity: 37897,
    lat: 35.5353, lng: 129.2596, ovr: 76, shieldShape: 'shield',
    colors: { primary: '#004b93', secondary: '#facc15', accent: '#ffffff', shorts: '#004b93', socks: '#004b93', pattern: 'stripes', gkColor: '#16a34a' },
  },
  {
    id: 'jeonbuk', name: 'Jeonbuk Hyundai Motors', shortName: 'JEO', countryCode: 'KOR', countryName: 'Coreia do Sul', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Jeonju', stadium: 'Jeonju World Cup Stadium', capacity: 42477,
    lat: 35.8681, lng: 127.0644, ovr: 76, shieldShape: 'shield',
    colors: { primary: '#007a3d', secondary: '#1e293b', accent: '#d4af37', shorts: '#007a3d', socks: '#007a3d', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'alain', name: 'Al Ain FC', shortName: 'AIN', countryCode: 'UAE', countryName: 'Emirados Árabes', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Al Ain', stadium: 'Hazza bin Zayed', capacity: 25053,
    lat: 24.2454, lng: 55.7164, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#562b8c', secondary: '#ffffff', accent: '#d4af37', shorts: '#562b8c', socks: '#562b8c', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'alsadd', name: 'Al-Sadd SC', shortName: 'SAD', countryCode: 'QAT', countryName: 'Catar', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Doha', stadium: 'Jassim bin Hamad', capacity: 15000,
    lat: 25.267, lng: 51.484, ovr: 76, shieldShape: 'circle',
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 10: 'Akram Afif' },
  },
  {
    id: 'persepolis', name: 'Persepolis FC', shortName: 'PER-IR', countryCode: 'IRN', countryName: 'Irã', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Teerã', stadium: 'Azadi Stadium', capacity: 78116,
    lat: 35.7244, lng: 51.2756, ovr: 75, shieldShape: 'shield',
    colors: { primary: '#d2122e', secondary: '#ffffff', accent: '#111111', shorts: '#d2122e', socks: '#d2122e', pattern: 'solid', gkColor: '#16a34a' },
  },
  {
    id: 'shanghaiport', name: 'Shanghai Port', shortName: 'SHP', countryCode: 'CHN', countryName: 'China', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Xangai', stadium: 'Pudong Football Stadium', capacity: 37000,
    lat: 31.2367, lng: 121.6083, ovr: 75, shieldShape: 'circle',
    colors: { primary: '#d2122e', secondary: '#111111', accent: '#facc15', shorts: '#d2122e', socks: '#d2122e', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 7: 'Wu Lei' },
  },
  {
    id: 'mohunbagan', name: 'Mohun Bagan SG', shortName: 'MBSG', countryCode: 'IND', countryName: 'Índia', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Calcutá', stadium: 'Salt Lake Stadium', capacity: 85000,
    lat: 22.5689, lng: 88.4092, ovr: 72, shieldShape: 'circle',
    colors: { primary: '#7a1c28', secondary: '#006837', accent: '#ffffff', shorts: '#ffffff', socks: '#7a1c28', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'buriram', name: 'Buriram United', shortName: 'BUR', countryCode: 'THA', countryName: 'Tailândia', continent: 'Ásia',
    leagueId: 'world_afc', leagueName: 'Saudi Pro & Ásia', city: 'Buriram', stadium: 'Chang Arena', capacity: 32600,
    lat: 14.9658, lng: 103.0947, ovr: 73, shieldShape: 'shield',
    colors: { primary: '#001e62', secondary: '#ffffff', accent: '#d4af37', shorts: '#001e62', socks: '#001e62', pattern: 'solid', gkColor: '#ca8a04' },
  },

  // ==================== OCEANIA (A-LEAGUE / OFC) ====================
  {
    id: 'melbournecity', name: 'Melbourne City', shortName: 'MCY', countryCode: 'AUS', countryName: 'Austrália', continent: 'Oceania',
    leagueId: 'world_oceania', leagueName: 'A-League & Oceania', city: 'Melbourne', stadium: 'AAMI Park', capacity: 30050,
    lat: -37.8251, lng: 144.9838, ovr: 75, shieldShape: 'circle',
    colors: { primary: '#6cabdd', secondary: '#ffffff', accent: '#d2122e', shorts: '#ffffff', socks: '#6cabdd', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'sydneyfc', name: 'Sydney FC', shortName: 'SYD', countryCode: 'AUS', countryName: 'Austrália', continent: 'Oceania',
    leagueId: 'world_oceania', leagueName: 'A-League & Oceania', city: 'Sydney', stadium: 'Allianz Stadium', capacity: 42500,
    lat: -33.8891, lng: 151.2254, ovr: 75, shieldShape: 'shield',
    colors: { primary: '#82c8f0', secondary: '#001f4d', accent: '#facc15', shorts: '#001f4d', socks: '#82c8f0', pattern: 'solid', gkColor: '#16a34a' },
  },
  {
    id: 'melbournevictory', name: 'Melbourne Victory', shortName: 'MVC', countryCode: 'AUS', countryName: 'Austrália', continent: 'Oceania',
    leagueId: 'world_oceania', leagueName: 'A-League & Oceania', city: 'Melbourne', stadium: 'AAMI Park', capacity: 30050,
    lat: -37.8136, lng: 144.9631, ovr: 74, shieldShape: 'shield',
    colors: { primary: '#002855', secondary: '#ffffff', accent: '#38bdf8', shorts: '#002855', socks: '#002855', pattern: 'band', gkColor: '#ca8a04' },
  },
  {
    id: 'aucklandfc', name: 'Auckland FC', shortName: 'AKL', countryCode: 'NZL', countryName: 'Nova Zelândia', continent: 'Oceania',
    leagueId: 'world_oceania', leagueName: 'A-League & Oceania', city: 'Auckland', stadium: 'Go Media Stadium', capacity: 25000,
    lat: -36.9183, lng: 174.8126, ovr: 73, shieldShape: 'shield',
    colors: { primary: '#0055a4', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#0055a4', pattern: 'stripes', gkColor: '#ca8a04' },
  },
  {
    id: 'wellingtonphoenix', name: 'Wellington Phoenix', shortName: 'WEL', countryCode: 'NZL', countryName: 'Nova Zelândia', continent: 'Oceania',
    leagueId: 'world_oceania', leagueName: 'A-League & Oceania', city: 'Wellington', stadium: 'Sky Stadium', capacity: 34500,
    lat: -41.273, lng: 174.7858, ovr: 72, shieldShape: 'shield',
    colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'stripes', gkColor: '#0284c7' },
  },
];

function buildWorldClub(raw: WorldClubRawDef): Club {
  const att = Math.min(94, raw.ovr + ((hashStr(raw.id + 'a') % 5) - 2));
  const mid = Math.min(94, raw.ovr + ((hashStr(raw.id + 'm') % 5) - 2));
  const def = Math.min(94, raw.ovr + ((hashStr(raw.id + 'd') % 5) - 2));

  const crestParams = new URLSearchParams({
    id: raw.id,
    name: raw.name,
    short: raw.shortName,
    p: raw.colors.primary,
    s: raw.colors.secondary,
    a: raw.colors.accent,
  });

  const makeKit = (kit: 'home' | 'away') => {
    const resolved = resolveClubKitColors(raw.id, raw.colors, kit);
    const kp = new URLSearchParams({
      id: raw.id,
      kit,
      short: raw.shortName,
      p: resolved.primary,
      s: resolved.secondary,
      a: resolved.accent,
      sh: resolved.shorts,
      so: resolved.socks,
      pat: resolved.pattern,
    });
    return `/api/media/club-kit-image?${kp.toString()}`;
  };

  return {
    id: raw.id,
    name: raw.name,
    shortName: raw.shortName,
    state: raw.countryCode,
    city: raw.city,
    stadium: raw.stadium,
    capacity: raw.capacity,
    colors: raw.colors,
    shieldShape: raw.shieldShape,
    countryCode: raw.countryCode,
    countryName: raw.countryName,
    continent: raw.continent,
    leagueId: raw.leagueId,
    leagueName: raw.leagueName,
    lat: raw.lat,
    lng: raw.lng,
    isWorldClub: true,
    crestUrl: `/api/media/club-crest-image?${crestParams.toString()}`,
    kitHomeUrl: makeKit('home'),
    kitAwayUrl: makeKit('away'),
    rating: { att, mid, def, ovr: raw.ovr },
    squad: generateWorldSquad(raw.id, raw.countryCode, raw.ovr, raw.stars),
  };
}

export const WORLD_CLUBS: Club[] = RAW_WORLD_CLUBS.map(buildWorldClub);

const byLeague = (leagueId: string) =>
  WORLD_CLUBS.filter((c) => c.leagueId === leagueId).map((c) => c.id);

export const WORLD_COMPETITIONS: Competition[] = [
  {
    id: 'world_premier',
    name: 'Premier League',
    shortName: 'PREMIER LEAGUE',
    category: 'internacional',
    format: 'league',
    continent: 'Europa',
    countryCode: 'ENG',
    countryName: 'Inglaterra',
    divisionBadge: 'Inglaterra · 1ª Divisão',
    trophyColor: '#fbbf24',
    accentColor: '#7c3aed',
    clubIds: byLeague('world_premier'),
    description: 'Liga inglesa com os gigantes de Londres, Manchester, Liverpool e Birmingham.',
  },
  {
    id: 'world_laliga',
    name: 'LaLiga EA Sports',
    shortName: 'LALIGA',
    category: 'internacional',
    format: 'league',
    continent: 'Europa',
    countryCode: 'ESP',
    countryName: 'Espanha',
    divisionBadge: 'Espanha · 1ª Divisão',
    trophyColor: '#fbbf24',
    accentColor: '#ef4444',
    clubIds: byLeague('world_laliga'),
    description: 'Primeira divisão espanhola liderada por Real Madrid, Barcelona e Atlético de Madrid.',
  },
  {
    id: 'world_seriea',
    name: 'Serie A Enilive',
    shortName: 'SERIE A ITÁLIA',
    category: 'internacional',
    format: 'league',
    continent: 'Europa',
    countryCode: 'ITA',
    countryName: 'Itália',
    divisionBadge: 'Itália · 1ª Divisão',
    trophyColor: '#fbbf24',
    accentColor: '#2563eb',
    clubIds: byLeague('world_seriea'),
    description: 'Calcio italiano com Inter, Milan, Juventus, Napoli, Roma, Atalanta e Lazio.',
  },
  {
    id: 'world_bundesliga',
    name: 'Bundesliga Alemã',
    shortName: 'BUNDESLIGA',
    category: 'internacional',
    format: 'league',
    continent: 'Europa',
    countryCode: 'GER',
    countryName: 'Alemanha',
    divisionBadge: 'Alemanha · 1ª Divisão',
    trophyColor: '#fbbf24',
    accentColor: '#dc2626',
    clubIds: byLeague('world_bundesliga'),
    description: 'Elite alemã com Bayern de Munique, Leverkusen, Borussia Dortmund, Leipzig e Stuttgart.',
  },
  {
    id: 'world_ligue1',
    name: 'Ligue 1 McDonalds',
    shortName: 'LIGUE 1',
    category: 'internacional',
    format: 'league',
    continent: 'Europa',
    countryCode: 'FRA',
    countryName: 'França',
    divisionBadge: 'França · 1ª Divisão',
    trophyColor: '#fbbf24',
    accentColor: '#0284c7',
    clubIds: byLeague('world_ligue1'),
    description: 'Campeonato Francês com PSG, Olympique de Marseille, Monaco, Lyon e Lille.',
  },
  {
    id: 'world_portugal',
    name: 'Liga Portugal Betclic',
    shortName: 'LIGA PORTUGAL',
    category: 'internacional',
    format: 'league',
    continent: 'Europa',
    countryCode: 'POR',
    countryName: 'Portugal',
    divisionBadge: 'Portugal · 1ª Divisão',
    trophyColor: '#fbbf24',
    accentColor: '#16a34a',
    clubIds: byLeague('world_portugal'),
    description: 'Elite portuguesa reunindo Benfica, FC Porto, Sporting e SC Braga.',
  },
  {
    id: 'world_eredivisie',
    name: 'Eredivisie Holandesa',
    shortName: 'EREDIVISIE',
    category: 'internacional',
    format: 'league',
    continent: 'Europa',
    countryCode: 'NED',
    countryName: 'Países Baixos',
    divisionBadge: 'Holanda · 1ª Divisão',
    trophyColor: '#fbbf24',
    accentColor: '#f97316',
    clubIds: byLeague('world_eredivisie'),
    description: 'Liga dos Países Baixos com PSV, Ajax e Feyenoord.',
  },
  {
    id: 'world_europe_mix',
    name: 'Copa das Ligas Europeias',
    shortName: 'EUROPA CLUBES',
    category: 'internacional',
    format: 'league',
    continent: 'Europa',
    divisionBadge: 'Europa · Clubes Históricos',
    trophyColor: '#38bdf8',
    accentColor: '#0284c7',
    clubIds: byLeague('world_europe_mix'),
    description: 'Escócia, Bélgica, Turquia, Grécia, Áustria, Suíça, Escandinávia e Leste Europeu.',
  },
  {
    id: 'world_argentina',
    name: 'Liga Profissional Argentina',
    shortName: 'LIGA ARGENTINA',
    category: 'internacional',
    format: 'league',
    continent: 'América do Sul',
    countryCode: 'ARG',
    countryName: 'Argentina',
    divisionBadge: 'Argentina · 1ª Divisão',
    trophyColor: '#38bdf8',
    accentColor: '#0284c7',
    clubIds: byLeague('world_argentina'),
    description: 'Superclássicos entre River Plate, Boca Juniors, Racing, Independiente, Estudiantes e Rosario Central.',
  },
  {
    id: 'world_south_america',
    name: 'Campeonato Sul-Americano',
    shortName: 'SUL-AMERICANO',
    category: 'internacional',
    format: 'league',
    continent: 'América do Sul',
    divisionBadge: 'América do Sul · Ligas Nacionais',
    trophyColor: '#fbbf24',
    accentColor: '#10b981',
    clubIds: byLeague('world_south_america'),
    description: 'Gigantes do Uruguai, Colômbia, Chile, Paraguai, Equador, Peru, Bolívia e Venezuela.',
  },
  {
    id: 'world_concacaf',
    name: 'Campeonato MLS & Liga MX',
    shortName: 'MLS & LIGA MX',
    category: 'internacional',
    format: 'league',
    continent: 'América do Norte',
    divisionBadge: 'América do Norte · CONCACAF',
    trophyColor: '#38bdf8',
    accentColor: '#2563eb',
    clubIds: byLeague('world_concacaf'),
    description: 'Inter Miami, LA Galaxy, LAFC, Club América, Chivas, Cruz Azul, Tigres, Monterrey e Saprissa.',
  },
  {
    id: 'world_caf',
    name: 'CAF Liga dos Campeões',
    shortName: 'CAF CHAMPIONS',
    category: 'internacional',
    format: 'league',
    continent: 'África',
    divisionBadge: 'África · Continental',
    trophyColor: '#fbbf24',
    accentColor: '#16a34a',
    clubIds: byLeague('world_caf'),
    description: 'Al Ahly, Zamalek, Wydad, Raja, Mamelodi Sundowns, Espérance, TP Mazembe e gigantes africanos.',
  },
  {
    id: 'world_afc',
    name: 'Saudi Pro League & Ásia AFC',
    shortName: 'ÁSIA & SAUDI',
    category: 'internacional',
    format: 'league',
    continent: 'Ásia',
    divisionBadge: 'Ásia · Continental',
    trophyColor: '#fbbf24',
    accentColor: '#059669',
    clubIds: byLeague('world_afc'),
    description: 'Al-Hilal, Al-Nassr, Al-Ittihad, Al-Ahli, Vissel Kobe, Urawa Reds, Ulsan HD, Al Ain e Al-Sadd.',
  },
  {
    id: 'world_oceania',
    name: 'A-League & Copa da Oceania',
    shortName: 'A-LEAGUE OFC',
    category: 'internacional',
    format: 'league',
    continent: 'Oceania',
    divisionBadge: 'Oceania · Austrália & NZ',
    trophyColor: '#38bdf8',
    accentColor: '#0284c7',
    clubIds: byLeague('world_oceania'),
    description: 'Melbourne City, Sydney FC, Melbourne Victory, Auckland FC e Wellington Phoenix.',
  },
  {
    id: 'world_champions_league',
    name: 'UEFA Champions League',
    shortName: 'CHAMPIONS LEAGUE',
    category: 'internacional',
    format: 'knockout',
    continent: 'Europa',
    divisionBadge: 'Europa · Mata-Mata Elite',
    trophyColor: '#e2e8f0',
    accentColor: '#1d4ed8',
    clubIds: [
      'realmadrid', 'mancity', 'liverpool', 'bayern', 'psg', 'barcelona', 'intermilan', 'arsenal',
      'atleticomadrid', 'napoli', 'acmilan', 'juventus', 'leverkusen', 'dortmund', 'chelsea', 'benfica',
      'sporting', 'porto', 'atalanta', 'newcastle', 'astonvilla', 'marseille', 'monaco', 'psv',
      'ajax', 'feyenoord', 'athleticbilbao', 'roma', 'stuttgart', 'galatasaray', 'celtic', 'clubbrugge',
    ],
    description: 'Os 32 maiores clubes da Europa em mata-mata eliminatório pela Orelhuda.',
  },
  {
    id: 'world_libertadores',
    name: 'Copa Libertadores da América',
    shortName: 'LIBERTADORES',
    category: 'internacional',
    format: 'knockout',
    continent: 'América do Sul',
    divisionBadge: 'América do Sul · Continental',
    trophyColor: '#fbbf24',
    accentColor: '#d97706',
    clubIds: [
      'flamengo', 'palmeiras', 'botafogo', 'atleticomg', 'saopaulo', 'fluminense', 'internacional', 'cruzeiro',
      'riverplate', 'bocajuniors', 'racingclub', 'estudiantes', 'velez', 'talleres', 'rosariocentral', 'independiente',
      'penarol', 'nacionaluru', 'atleticonacional', 'millonarios', 'americacali', 'junior', 'colocolo', 'uchile',
      'olimpia', 'cerroporteno', 'lduquito', 'idv', 'alianzalima', 'universitario', 'bolivar', 'tachira',
    ],
    description: 'A Glória Eterna reunindo os 32 maiores campeões do Brasil e de toda a América do Sul.',
  },
  {
    id: 'world_club_world_cup',
    name: 'Mundial de Clubes FIFA',
    shortName: 'MUNDIAL FIFA',
    category: 'internacional',
    format: 'knockout',
    divisionBadge: 'Mundial · Todos os Continentes',
    trophyColor: '#fde047',
    accentColor: '#ca8a04',
    clubIds: [
      'realmadrid', 'flamengo', 'mancity', 'palmeiras', 'bayern', 'riverplate', 'psg', 'botafogo',
      'liverpool', 'bocajuniors', 'intermilan', 'atleticomg', 'barcelona', 'fluminense', 'chelsea', 'penarol',
      'alhilal', 'intermiami', 'alnassr', 'america_mex', 'alahly', 'mamelodi', 'urawareds', 'wydad',
      'atleticomadrid', 'monterrey', 'juventus', 'porto', 'benfica', 'aucklandfc', 'ulsanhd', 'alain',
    ],
    description: 'O torneio definitivo do planeta reunindo 32 potências de Europa, Américas, África, Ásia e Oceania.',
  },
];

// Geographic center coordinates for all 27 Brazilian states (used for Brazilian clubs on the 3D globe)
export const BR_STATE_COORDS: Record<string, { lat: number; lng: number }> = {
  SP: { lat: -23.5505, lng: -46.6333 },
  RJ: { lat: -22.9068, lng: -43.1729 },
  MG: { lat: -19.9167, lng: -43.9345 },
  ES: { lat: -20.3155, lng: -40.3128 },
  RS: { lat: -30.0346, lng: -51.2177 },
  PR: { lat: -25.4284, lng: -49.2733 },
  SC: { lat: -27.5954, lng: -48.548 },
  BA: { lat: -12.9714, lng: -38.5014 },
  PE: { lat: -8.0476, lng: -34.877 },
  CE: { lat: -3.7319, lng: -38.5267 },
  RN: { lat: -5.7945, lng: -35.211 },
  PB: { lat: -7.1195, lng: -34.845 },
  AL: { lat: -9.6658, lng: -35.7353 },
  SE: { lat: -10.9472, lng: -37.0731 },
  PI: { lat: -5.0892, lng: -42.8019 },
  MA: { lat: -2.5307, lng: -44.3068 },
  GO: { lat: -16.6869, lng: -49.2648 },
  DF: { lat: -15.7942, lng: -47.8822 },
  MT: { lat: -15.6014, lng: -56.0979 },
  MS: { lat: -20.4697, lng: -54.6201 },
  PA: { lat: -1.4558, lng: -48.4902 },
  AM: { lat: -3.119, lng: -60.0217 },
  TO: { lat: -10.184, lng: -48.3336 },
  AC: { lat: -9.9749, lng: -67.8243 },
  RO: { lat: -8.7619, lng: -63.9039 },
  RR: { lat: 2.8235, lng: -60.6758 },
  AP: { lat: 0.0349, lng: -51.0694 },
};

export const BR_CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Santos: { lat: -23.9618, lng: -46.3322 },
  Campinas: { lat: -22.9056, lng: -47.0608 },
  'Bragança Paulista': { lat: -22.9519, lng: -46.5419 },
  Mirassol: { lat: -20.8192, lng: -49.5206 },
  'Ribeirão Preto': { lat: -21.1775, lng: -47.8103 },
  'São Bernardo do Campo': { lat: -23.6914, lng: -46.5646 },
  'Novo Horizonte': { lat: -21.4681, lng: -49.2258 },
  Araraquara: { lat: -21.7946, lng: -48.1766 },
  Itu: { lat: -23.2642, lng: -47.2992 },
  Limeira: { lat: -22.5647, lng: -47.4017 },
  Bauru: { lat: -22.3145, lng: -49.0606 },
  'Rio Claro': { lat: -22.4114, lng: -47.5614 },
  Piracicaba: { lat: -22.7253, lng: -47.6492 },
  'São Caetano do Sul': { lat: -23.6229, lng: -46.5548 },
  'Santo André': { lat: -23.6666, lng: -46.5322 },
  Sorocaba: { lat: -23.5015, lng: -47.4526 },
  'Volta Redonda': { lat: -22.5202, lng: -44.0996 },
  Niterói: { lat: -22.8832, lng: -43.1034 },
  Campos: { lat: -21.7545, lng: -41.3244 },
  Juiz_de_Fora: { lat: -21.7642, lng: -43.3503 },
  'São João del-Rei': { lat: -21.1356, lng: -44.2617 },
  Uberlândia: { lat: -18.9186, lng: -48.2772 },
  Tombos: { lat: -20.9114, lng: -42.0281 },
  Ipatinga: { lat: -19.4683, lng: -42.5367 },
  Londrina: { lat: -23.3045, lng: -51.1696 },
  Maringá: { lat: -23.4205, lng: -51.9331 },
  'Ponta Grossa': { lat: -25.0916, lng: -50.1668 },
  Caxias_do_Sul: { lat: -29.1678, lng: -51.1794 },
  'Caxias do Sul': { lat: -29.1678, lng: -51.1794 },
  Pelotas: { lat: -31.7654, lng: -52.3376 },
  Erechim: { lat: -27.6367, lng: -52.2739 },
  Chapecó: { lat: -27.1004, lng: -52.6152 },
  Criciúma: { lat: -28.6723, lng: -49.3729 },
  Joinville: { lat: -26.3044, lng: -48.8487 },
  Blumenau: { lat: -26.9194, lng: -49.0661 },
  Brusque: { lat: -27.0977, lng: -48.9107 },
  Itajaí: { lat: -26.9078, lng: -48.6619 },
  Anápolis: { lat: -16.3281, lng: -48.9534 },
  Arapiraca: { lat: -9.7525, lng: -36.6611 },
  'Campina Grande': { lat: -7.2306, lng: -35.8811 },
  'Feira de Santana': { lat: -12.2664, lng: -38.9663 },
  'Juazeiro do Norte': { lat: -7.2131, lng: -39.3153 },
  Petrolina: { lat: -9.3891, lng: -40.5027 },
  Santarém: { lat: -2.4431, lng: -54.7083 },
};

export function resolveBrazilClubCoords(clubId: string, state: string, city: string): { lat: number; lng: number } {
  const base = BR_CITY_COORDS[city] ?? BR_STATE_COORDS[state] ?? { lat: -15.79, lng: -47.88 };
  const h = hashStr(clubId);
  // Subtle deterministic scatter (up to ~0.45 deg) so pins in the same metro remain distinguishable on the 3D globe
  const dLat = (((h % 100) / 100) - 0.5) * 0.65;
  const dLng = ((((h >> 8) % 100) / 100) - 0.5) * 0.65;
  return {
    lat: Math.round((base.lat + dLat) * 1000) / 1000,
    lng: Math.round((base.lng + dLng) * 1000) / 1000,
  };
}
