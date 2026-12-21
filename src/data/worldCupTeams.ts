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

function hashStr(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function generateNationalSquad(
  teamId: string,
  ovr: number,
  stars: Record<number, string>
): SquadPlayer[] {
  return SQUAD_SLOTS.map((slot, idx) => {
    const h1 = hashStr(`${teamId}-sel-${idx}`);
    const h2 = hashStr(`${teamId}-sel2-${idx}`);
    const name = stars[slot.number] ?? `Jogador ${slot.number}`;
    const delta = (h1 % 5) - 2;
    const playerRating = Math.max(70, Math.min(93, ovr + delta));
    const isAtt = slot.position === 'ATA' || slot.position === 'MEI';
    const isDef = slot.position === 'ZAG' || slot.position === 'LD' || slot.position === 'LE' || slot.position === 'VOL';
    const isGk = slot.position === 'GOL';

    const pace = Math.max(58, Math.min(96, playerRating + (isAtt ? 5 : isGk ? -18 : 1)));
    const shooting = Math.max(42, Math.min(95, playerRating + (slot.position === 'ATA' ? 6 : isGk ? -28 : -5)));
    const passing = Math.max(58, Math.min(95, playerRating + (slot.position === 'MEI' ? 6 : 1)));
    const dribbling = Math.max(48, Math.min(96, playerRating + (isAtt ? 5 : isGk ? -24 : -1)));
    const defending = Math.max(38, Math.min(95, playerRating + (isDef ? 5 : isGk ? 4 : -18)));
    const physical = Math.max(58, Math.min(94, playerRating + (slot.position === 'ZAG' || slot.position === 'VOL' ? 4 : 0)));
    const age = 21 + ((h1 + idx * 3) % 11);
    const potential = Math.min(95, playerRating + (age <= 24 ? 4 : 1));
    const marketValue = Math.max(8.0, Math.round(((playerRating - 54) ** 1.55) * 0.48 * 10) / 10);
    const wageThousands = Math.round(marketValue * 16 + 40);

    return {
      id: `${teamId}-p-${slot.number}`,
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
      contractYears: 2 + ((h2 + idx) % 3),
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
        avgRating: 6.9,
      },
      careerStats: {
        matches: 45 + ((h1 + idx * 9) % 120),
        goals: isGk ? 0 : isAtt ? 15 + (h2 % 55) : 3 + (h2 % 14),
        assists: isGk ? 0 : 6 + (h1 % 32),
        saves: isGk ? 55 + (h1 % 110) : 0,
        tackles: isDef ? 45 + (h2 % 85) : 10 + (h2 % 22),
        titles: (playerRating >= 84 ? 3 : 1) + (h1 % 3),
      },
    };
  });
}

interface RawNationalTeamDef {
  id: string;
  name: string;
  shortName: string;
  countryCode: string;
  countryName: string;
  continent: ContinentId;
  city: string;
  stadium: string;
  capacity: number;
  lat: number;
  lng: number;
  ovr: number;
  shieldShape: ShieldShape;
  colors: ClubColors;
  stars: Record<number, string>;
}

const RAW_NATIONAL_TEAMS: RawNationalTeamDef[] = [
  // ==================== AMÉRICA DO SUL (CONMEBOL) ====================
  {
    id: 'sel_bra', name: 'Seleção Brasileira', shortName: 'BRA', countryCode: 'BRA', countryName: 'Brasil', continent: 'América do Sul',
    city: 'Rio de Janeiro', stadium: 'Maracanã', capacity: 78838, lat: -22.9121, lng: -43.2302, ovr: 88, shieldShape: 'shield',
    colors: { primary: '#facc15', secondary: '#009c3b', accent: '#002776', shorts: '#002776', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
    stars: { 1: 'Alisson Becker', 2: 'Danilo', 4: 'Marquinhos', 5: 'Gabriel Magalhães', 3: 'Guilherme Arana', 6: 'Bruno Guimarães', 8: 'Gerson', 10: 'Lucas Paquetá', 7: 'Vinícius Júnior', 11: 'Raphinha', 9: 'Rodrygo' },
  },
  {
    id: 'sel_arg', name: 'Seleção Argentina', shortName: 'ARG', countryCode: 'ARG', countryName: 'Argentina', continent: 'América do Sul',
    city: 'Buenos Aires', stadium: 'Estadio Monumental', capacity: 84567, lat: -34.5453, lng: -58.4498, ovr: 89, shieldShape: 'shield',
    colors: { primary: '#75aadb', secondary: '#ffffff', accent: '#facc15', shorts: '#111827', socks: '#ffffff', pattern: 'stripes', gkColor: '#16a34a' },
    stars: { 1: 'Emiliano Martínez', 2: 'Nahuel Molina', 4: 'Cristian Romero', 5: 'Lisandro Martínez', 3: 'Nicolás Tagliafico', 6: 'Rodrigo De Paul', 8: 'Enzo Fernández', 10: 'Lionel Messi', 7: 'Alexis Mac Allister', 11: 'Julián Álvarez', 9: 'Lautaro Martínez' },
  },
  {
    id: 'sel_uru', name: 'Seleção do Uruguai', shortName: 'URU', countryCode: 'URU', countryName: 'Uruguai', continent: 'América do Sul',
    city: 'Montevidéu', stadium: 'Estádio Centenário', capacity: 60235, lat: -34.8945, lng: -56.1528, ovr: 84, shieldShape: 'shield',
    colors: { primary: '#56a0d3', secondary: '#ffffff', accent: '#facc15', shorts: '#111827', socks: '#111827', pattern: 'solid', gkColor: '#eab308' },
    stars: { 1: 'Sergio Rochet', 2: 'Nahitan Nández', 4: 'Ronald Araújo', 5: 'José María Giménez', 3: 'Mathías Olivera', 6: 'Manuel Ugarte', 8: 'Federico Valverde', 10: 'Giorgian De Arrascaeta', 7: 'Facundo Pellistri', 11: 'Maximiliano Araújo', 9: 'Darwin Núñez' },
  },
  {
    id: 'sel_col', name: 'Seleção da Colômbia', shortName: 'COL', countryCode: 'COL', countryName: 'Colômbia', continent: 'América do Sul',
    city: 'Barranquilla', stadium: 'Estadio Metropolitano', capacity: 46692, lat: 10.9269, lng: -74.8005, ovr: 83, shieldShape: 'circle',
    colors: { primary: '#fcd116', secondary: '#003893', accent: '#ce1126', shorts: '#003893', socks: '#ce1126', pattern: 'solid', gkColor: '#0f172a' },
    stars: { 1: 'Camilo Vargas', 2: 'Daniel Muñoz', 4: 'Davinson Sánchez', 5: 'Jhon Lucumí', 3: 'Johan Mojica', 6: 'Jefferson Lerma', 8: 'Richard Ríos', 10: 'James Rodríguez', 7: 'Luis Díaz', 11: 'Jhon Arias', 9: 'Jhon Durán' },
  },
  {
    id: 'sel_ecu', name: 'Seleção do Equador', shortName: 'ECU', countryCode: 'ECU', countryName: 'Equador', continent: 'América do Sul',
    city: 'Quito', stadium: 'Estadio Rodrigo Paz Delgado', capacity: 41575, lat: -0.1078, lng: -78.4892, ovr: 80, shieldShape: 'shield',
    colors: { primary: '#ffd100', secondary: '#0033a0', accent: '#ef3340', shorts: '#0033a0', socks: '#ef3340', pattern: 'sash', gkColor: '#0284c7' },
    stars: { 1: 'Hernán Galíndez', 2: 'Ángelo Preciado', 4: 'Willian Pacho', 5: 'Piero Hincapié', 3: 'Pervis Estupiñán', 6: 'Moisés Caicedo', 8: 'Alan Franco', 10: 'Kendry Páez', 7: 'Gonzalo Plata', 11: 'John Yeboah', 9: 'Enner Valencia' },
  },
  {
    id: 'sel_chi', name: 'Seleção do Chile', shortName: 'CHI', countryCode: 'CHI', countryName: 'Chile', continent: 'América do Sul',
    city: 'Santiago', stadium: 'Estadio Nacional de Chile', capacity: 48665, lat: -33.4646, lng: -70.6107, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#d52b1e', secondary: '#ffffff', accent: '#0039a6', shorts: '#0039a6', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
    stars: { 1: 'Brayan Cortés', 2: 'Mauricio Isla', 4: 'Paulo Díaz', 5: 'Guillermo Maripán', 3: 'Gabriel Suazo', 6: 'Rodrigo Echeverría', 8: 'Arturo Vidal', 10: 'Diego Valdés', 7: 'Darío Osorio', 11: 'Víctor Dávila', 9: 'Eduardo Vargas' },
  },

  // ==================== EUROPA (UEFA) ====================
  {
    id: 'sel_fra', name: 'Seleção da França', shortName: 'FRA', countryCode: 'FRA', countryName: 'França', continent: 'Europa',
    city: 'Paris', stadium: 'Stade de France', capacity: 81338, lat: 48.9245, lng: 2.3601, ovr: 89, shieldShape: 'crest',
    colors: { primary: '#002654', secondary: '#ffffff', accent: '#ed2939', shorts: '#ffffff', socks: '#ed2939', pattern: 'solid', gkColor: '#facc15' },
    stars: { 1: 'Mike Maignan', 2: 'Jules Koundé', 4: 'William Saliba', 5: 'Ibrahima Konaté', 3: 'Théo Hernández', 6: 'Aurélien Tchouaméni', 8: 'Eduardo Camavinga', 10: 'Michael Olise', 7: 'Ousmane Dembélé', 11: 'Bradley Barcola', 9: 'Kylian Mbappé' },
  },
  {
    id: 'sel_esp', name: 'Seleção da Espanha', shortName: 'ESP', countryCode: 'ESP', countryName: 'Espanha', continent: 'Europa',
    city: 'Madri', stadium: 'Santiago Bernabéu', capacity: 85000, lat: 40.4531, lng: -3.6883, ovr: 89, shieldShape: 'shield',
    colors: { primary: '#aa151b', secondary: '#f1bf00', accent: '#0038a8', shorts: '#0038a8', socks: '#aa151b', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 1: 'Unai Simón', 2: 'Dani Carvajal', 4: 'Robin Le Normand', 5: 'Pau Cubarsí', 3: 'Marc Cucurella', 6: 'Rodri', 8: 'Fabián Ruiz', 10: 'Pedri', 7: 'Lamine Yamal', 11: 'Nico Williams', 9: 'Álvaro Morata' },
  },
  {
    id: 'sel_eng', name: 'Seleção da Inglaterra', shortName: 'ENG', countryCode: 'ENG', countryName: 'Inglaterra', continent: 'Europa',
    city: 'Londres', stadium: 'Wembley Stadium', capacity: 90000, lat: 51.556, lng: -0.2795, ovr: 88, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#002366', accent: '#ce1124', shorts: '#002366', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
    stars: { 1: 'Jordan Pickford', 2: 'Trent Alexander-Arnold', 4: 'John Stones', 5: 'Marc Guéhi', 3: 'Lewis Hall', 6: 'Declan Rice', 8: 'Kobbie Mainoo', 10: 'Jude Bellingham', 7: 'Bukayo Saka', 11: 'Phil Foden', 9: 'Harry Kane' },
  },
  {
    id: 'sel_ger', name: 'Seleção da Alemanha', shortName: 'GER', countryCode: 'GER', countryName: 'Alemanha', continent: 'Europa',
    city: 'Berlim', stadium: 'Olympiastadion Berlin', capacity: 74475, lat: 52.5147, lng: 13.2395, ovr: 87, shieldShape: 'circle',
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#dd0000', shorts: '#111111', socks: '#ffffff', pattern: 'band', gkColor: '#0284c7' },
    stars: { 1: 'Marc-André ter Stegen', 2: 'Joshua Kimmich', 4: 'Antonio Rüdiger', 5: 'Jonathan Tah', 3: 'Maximilian Mittelstädt', 6: 'Robert Andrich', 8: 'Aleksandar Pavlović', 10: 'Jamal Musiala', 7: 'Florian Wirtz', 11: 'Leroy Sané', 9: 'Kai Havertz' },
  },
  {
    id: 'sel_por', name: 'Seleção de Portugal', shortName: 'POR', countryCode: 'POR', countryName: 'Portugal', continent: 'Europa',
    city: 'Lisboa', stadium: 'Estádio Nacional do Jamor', capacity: 37593, lat: 38.7089, lng: -9.2607, ovr: 87, shieldShape: 'shield',
    colors: { primary: '#da291c', secondary: '#006600', accent: '#ffcc00', shorts: '#006600', socks: '#da291c', pattern: 'half', gkColor: '#1e293b' },
    stars: { 1: 'Diogo Costa', 2: 'Diogo Dalot', 4: 'Rúben Dias', 5: 'Gonçalo Inácio', 3: 'Nuno Mendes', 6: 'Vitinha', 8: 'João Neves', 10: 'Bruno Fernandes', 7: 'Cristiano Ronaldo', 11: 'Rafael Leão', 9: 'Bernardo Silva' },
  },
  {
    id: 'sel_ned', name: 'Seleção dos Países Baixos', shortName: 'NED', countryCode: 'NED', countryName: 'Países Baixos', continent: 'Europa',
    city: 'Amsterdã', stadium: 'Johan Cruijff ArenA', capacity: 55865, lat: 52.3144, lng: 4.9419, ovr: 85, shieldShape: 'shield',
    colors: { primary: '#ff6600', secondary: '#ffffff', accent: '#21468b', shorts: '#ff6600', socks: '#ff6600', pattern: 'solid', gkColor: '#0f172a' },
    stars: { 1: 'Bart Verbruggen', 2: 'Denzel Dumfries', 4: 'Virgil van Dijk', 5: 'Micky van de Ven', 3: 'Nathan Aké', 6: 'Frenkie de Jong', 8: 'Tijjani Reijnders', 10: 'Xavi Simons', 7: 'Jeremie Frimpong', 11: 'Cody Gakpo', 9: 'Memphis Depay' },
  },
  {
    id: 'sel_ita', name: 'Seleção da Itália', shortName: 'ITA', countryCode: 'ITA', countryName: 'Itália', continent: 'Europa',
    city: 'Roma', stadium: 'Stadio Olimpico di Roma', capacity: 70634, lat: 41.9341, lng: 12.4547, ovr: 85, shieldShape: 'shield',
    colors: { primary: '#0066cc', secondary: '#ffffff', accent: '#009246', shorts: '#ffffff', socks: '#0066cc', pattern: 'solid', gkColor: '#eab308' },
    stars: { 1: 'Gianluigi Donnarumma', 2: 'Giovanni Di Lorenzo', 4: 'Alessandro Bastoni', 5: 'Riccardo Calafiori', 3: 'Federico Dimarco', 6: 'Sandro Tonali', 8: 'Nicolò Barella', 10: 'Davide Frattesi', 7: 'Federico Chiesa', 11: 'Giacomo Raspadori', 9: 'Mateo Retegui' },
  },
  {
    id: 'sel_bel', name: 'Seleção da Bélgica', shortName: 'BEL', countryCode: 'BEL', countryName: 'Bélgica', continent: 'Europa',
    city: 'Bruxelas', stadium: 'King Baudouin Stadium', capacity: 50093, lat: 50.8957, lng: 4.3341, ovr: 83, shieldShape: 'diamond',
    colors: { primary: '#e30613', secondary: '#ffd100', accent: '#111111', shorts: '#111111', socks: '#e30613', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 1: 'Koen Casteels', 2: 'Timothy Castagne', 4: 'Wout Faes', 5: 'Arthur Theate', 3: 'Maxim De Cuyper', 6: 'Amadou Onana', 8: 'Youri Tielemans', 10: 'Kevin De Bruyne', 7: 'Jérémy Doku', 11: 'Leandro Trossard', 9: 'Romelu Lukaku' },
  },
  {
    id: 'sel_cro', name: 'Seleção da Croácia', shortName: 'CRO', countryCode: 'CRO', countryName: 'Croácia', continent: 'Europa',
    city: 'Zagreb', stadium: 'Stadion Maksimir', capacity: 35123, lat: 45.8189, lng: 16.0181, ovr: 83, shieldShape: 'crest',
    colors: { primary: '#ff0000', secondary: '#ffffff', accent: '#171796', shorts: '#ffffff', socks: '#171796', pattern: 'hoops', gkColor: '#0f172a' },
    stars: { 1: 'Dominik Livaković', 2: 'Josip Stanišić', 4: 'Josip Šutalo', 5: 'Joško Gvardiol', 3: 'Borna Sosa', 6: 'Mateo Kovačić', 8: 'Luka Modrić', 10: 'Mario Pašalić', 7: 'Lovro Majer', 11: 'Ivan Perišić', 9: 'Andrej Kramarić' },
  },
  {
    id: 'sel_den', name: 'Seleção da Dinamarca', shortName: 'DEN', countryCode: 'DEN', countryName: 'Dinamarca', continent: 'Europa',
    city: 'Copenhague', stadium: 'Parken Stadium', capacity: 38065, lat: 55.7027, lng: 12.5723, ovr: 81, shieldShape: 'shield',
    colors: { primary: '#c60c30', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#c60c30', pattern: 'solid', gkColor: '#047857' },
    stars: { 1: 'Kasper Schmeichel', 2: 'Alexander Bah', 4: 'Joachim Andersen', 5: 'Andreas Christensen', 3: 'Victor Kristiansen', 6: 'Pierre-Emile Højbjerg', 8: 'Morten Hjulmand', 10: 'Christian Eriksen', 7: 'Mikkel Damsgaard', 11: 'Gustav Isaksen', 9: 'Rasmus Højlund' },
  },
  {
    id: 'sel_sui', name: 'Seleção da Suíça', shortName: 'SUI', countryCode: 'SUI', countryName: 'Suíça', continent: 'Europa',
    city: 'Basileia', stadium: 'St. Jakob-Park', capacity: 38512, lat: 47.5416, lng: 7.6203, ovr: 81, shieldShape: 'classic',
    colors: { primary: '#d52b1e', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#d52b1e', pattern: 'solid', gkColor: '#1e293b' },
    stars: { 1: 'Gregor Kobel', 2: 'Silvan Widmer', 4: 'Manuel Akanji', 5: 'Nico Elvedi', 3: 'Ricardo Rodríguez', 6: 'Granit Xhaka', 8: 'Remo Freuler', 10: 'Fabian Rieder', 7: 'Dan Ndoye', 11: 'Ruben Vargas', 9: 'Breel Embolo' },
  },
  {
    id: 'sel_nor', name: 'Seleção da Noruega', shortName: 'NOR', countryCode: 'NOR', countryName: 'Noruega', continent: 'Europa',
    city: 'Oslo', stadium: 'Ullevaal Stadion', capacity: 28000, lat: 59.9489, lng: 10.7344, ovr: 81, shieldShape: 'shield',
    colors: { primary: '#ba0c2f', secondary: '#00205b', accent: '#ffffff', shorts: '#00205b', socks: '#ba0c2f', pattern: 'solid', gkColor: '#16a34a' },
    stars: { 1: 'Ørjan Nyland', 2: 'Julian Ryerson', 4: 'Kristoffer Ajer', 5: 'Leo Østigård', 3: 'David Møller Wolfe', 6: 'Sander Berge', 8: 'Patrick Berg', 10: 'Martin Ødegaard', 7: 'Oscar Bobb', 11: 'Antonio Nusa', 9: 'Erling Haaland' },
  },

  // ==================== AMÉRICA DO NORTE & CENTRAL (CONCACAF) ====================
  {
    id: 'sel_usa', name: 'Seleção dos Estados Unidos', shortName: 'USA', countryCode: 'USA', countryName: 'Estados Unidos', continent: 'América do Norte',
    city: 'Nova York / NJ', stadium: 'MetLife Stadium', capacity: 82500, lat: 40.8135, lng: -74.0745, ovr: 81, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#002868', accent: '#bf0a30', shorts: '#002868', socks: '#ffffff', pattern: 'band', gkColor: '#f59e0b' },
    stars: { 1: 'Matt Turner', 2: 'Sergiño Dest', 4: 'Chris Richards', 5: 'Tim Ream', 3: 'Antonee Robinson', 6: 'Tyler Adams', 8: 'Weston McKennie', 10: 'Giovanni Reyna', 7: 'Christian Pulisic', 11: 'Timothy Weah', 9: 'Folarin Balogun' },
  },
  {
    id: 'sel_mex', name: 'Seleção do México', shortName: 'MEX', countryCode: 'MEX', countryName: 'México', continent: 'América do Norte',
    city: 'Cidade do México', stadium: 'Estádio Azteca', capacity: 87523, lat: 19.3029, lng: -99.1505, ovr: 80, shieldShape: 'crest',
    colors: { primary: '#006847', secondary: '#ffffff', accent: '#ce1126', shorts: '#ffffff', socks: '#ce1126', pattern: 'solid', gkColor: '#111827' },
    stars: { 1: 'Luis Malagón', 2: 'Jorge Sánchez', 4: 'César Montes', 5: 'Johan Vásquez', 3: 'Jesús Gallardo', 6: 'Edson Álvarez', 8: 'Luis Chávez', 10: 'Orbelín Pineda', 7: 'Hirving Lozano', 11: 'Alexis Vega', 9: 'Santiago Giménez' },
  },
  {
    id: 'sel_can', name: 'Seleção do Canadá', shortName: 'CAN', countryCode: 'CAN', countryName: 'Canadá', continent: 'América do Norte',
    city: 'Toronto', stadium: 'BMO Field', capacity: 45000, lat: 43.6332, lng: -79.4186, ovr: 79, shieldShape: 'shield',
    colors: { primary: '#d80621', secondary: '#ffffff', accent: '#111111', shorts: '#d80621', socks: '#d80621', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 1: 'Maxime Crépeau', 2: 'Alistair Johnston', 4: 'Moïse Bombito', 5: 'Derek Cornelius', 3: 'Alphonso Davies', 6: 'Stephen Eustáquio', 8: 'Ismaël Koné', 10: 'Jonathan Osorio', 7: 'Tajon Buchanan', 11: 'Cyle Larin', 9: 'Jonathan David' },
  },
  {
    id: 'sel_crc', name: 'Seleção da Costa Rica', shortName: 'CRC', countryCode: 'CRC', countryName: 'Costa Rica', continent: 'América do Norte',
    city: 'San José', stadium: 'Estadio Nacional', capacity: 35175, lat: 9.9367, lng: -84.1078, ovr: 75, shieldShape: 'circle',
    colors: { primary: '#ce1126', secondary: '#002b7f', accent: '#ffffff', shorts: '#002b7f', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
    stars: { 1: 'Patrick Sequeira', 2: 'Gerald Taylor', 4: 'Juan Pablo Vargas', 5: 'Julio Cascante', 3: 'Francisco Calvo', 6: 'Brandon Aguilera', 8: 'Orlando Galo', 10: 'Josimar Alcócer', 7: 'Joel Campbell', 11: 'Warren Madrigal', 9: 'Manfred Ugalde' },
  },

  // ==================== ÁFRICA (CAF) ====================
  {
    id: 'sel_mar', name: 'Seleção do Marrocos', shortName: 'MAR', countryCode: 'MAR', countryName: 'Marrocos', continent: 'África',
    city: 'Rabat', stadium: 'Stade Prince Moulay Abdellah', capacity: 68700, lat: 33.9598, lng: -6.8891, ovr: 83, shieldShape: 'shield',
    colors: { primary: '#c1272d', secondary: '#006233', accent: '#ffffff', shorts: '#006233', socks: '#c1272d', pattern: 'solid', gkColor: '#1e293b' },
    stars: { 1: 'Yassine Bounou', 2: 'Achraf Hakimi', 4: 'Nayef Aguerd', 5: 'Romain Saïss', 3: 'Noussair Mazraoui', 6: 'Sofyan Amrabat', 8: 'Azzedine Ounahi', 10: 'Brahim Díaz', 7: 'Hakim Ziyech', 11: 'Abdessamad Ezzalzouli', 9: 'Youssef En-Nesyri' },
  },
  {
    id: 'sel_sen', name: 'Seleção do Senegal', shortName: 'SEN', countryCode: 'SEN', countryName: 'Senegal', continent: 'África',
    city: 'Dacar', stadium: 'Stade Abdoulaye Wade', capacity: 50000, lat: 14.7366, lng: -17.2022, ovr: 82, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#00853f', accent: '#fdef42', shorts: '#ffffff', socks: '#00853f', pattern: 'band', gkColor: '#ca8a04' },
    stars: { 1: 'Édouard Mendy', 2: 'Youssouf Sabaly', 4: 'Kalidou Koulibaly', 5: 'Moussa Niakhaté', 3: 'Ismail Jakobs', 6: 'Idrissa Gueye', 8: 'Pape Matar Sarr', 10: 'Lamine Camara', 7: 'Ismaïla Sarr', 11: 'Sadio Mané', 9: 'Nicolas Jackson' },
  },
  {
    id: 'sel_nga', name: 'Seleção da Nigéria', shortName: 'NGA', countryCode: 'NGA', countryName: 'Nigéria', continent: 'África',
    city: 'Abuja', stadium: 'Moshood Abiola Stadium', capacity: 60491, lat: 9.0402, lng: 7.4526, ovr: 81, shieldShape: 'circle',
    colors: { primary: '#008751', secondary: '#ffffff', accent: '#84cc16', shorts: '#ffffff', socks: '#008751', pattern: 'solid', gkColor: '#1e293b' },
    stars: { 1: 'Stanley Nwabali', 2: 'Ola Aina', 4: 'William Troost-Ekong', 5: 'Calvin Bassey', 3: 'Bruno Onyemaechi', 6: 'Wilfred Ndidi', 8: 'Frank Onyeka', 10: 'Alex Iwobi', 7: 'Ademola Lookman', 11: 'Samuel Chukwueze', 9: 'Victor Osimhen' },
  },
  {
    id: 'sel_egy', name: 'Seleção do Egito', shortName: 'EGY', countryCode: 'EGY', countryName: 'Egito', continent: 'África',
    city: 'Cairo', stadium: 'Cairo International Stadium', capacity: 75000, lat: 30.0691, lng: 31.3123, ovr: 80, shieldShape: 'shield',
    colors: { primary: '#ce1126', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#111111', pattern: 'solid', gkColor: '#047857' },
    stars: { 1: 'Mohamed El Shenawy', 2: 'Mohamed Hany', 4: 'Ahmed Hegazi', 5: 'Mohamed Abdelmonem', 3: 'Mohamed Hamdy', 6: 'Marwan Attia', 8: 'Emam Ashour', 10: 'Zizo', 7: 'Mohamed Salah', 11: 'Omar Marmoush', 9: 'Mostafa Mohamed' },
  },
  {
    id: 'sel_civ', name: 'Costa do Marfim', shortName: 'CIV', countryCode: 'CIV', countryName: 'Costa do Marfim', continent: 'África',
    city: 'Abidjan', stadium: 'Stade Alassane Ouattara', capacity: 60012, lat: 5.4718, lng: -4.0736, ovr: 80, shieldShape: 'shield',
    colors: { primary: '#f77f00', secondary: '#ffffff', accent: '#009e60', shorts: '#f77f00', socks: '#009e60', pattern: 'solid', gkColor: '#0f172a' },
    stars: { 1: 'Yahia Fofana', 2: 'Wilfried Singo', 4: 'Evan Ndicka', 5: 'Odilon Kossounou', 3: 'Ghislain Konan', 6: 'Franck Kessié', 8: 'Ibrahim Sangaré', 10: 'Seko Fofana', 7: 'Nicolas Pépé', 11: 'Simon Adingra', 9: 'Sébastien Haller' },
  },

  // ==================== ÁSIA (AFC) ====================
  {
    id: 'sel_jpn', name: 'Seleção do Japão', shortName: 'JPN', countryCode: 'JPN', countryName: 'Japão', continent: 'Ásia',
    city: 'Tóquio / Saitama', stadium: 'Saitama Stadium 2002', capacity: 63700, lat: 35.9032, lng: 139.7176, ovr: 82, shieldShape: 'shield',
    colors: { primary: '#002366', secondary: '#ffffff', accent: '#e60026', shorts: '#002366', socks: '#002366', pattern: 'solid', gkColor: '#f59e0b' },
    stars: { 1: 'Zion Suzuki', 2: 'Yukinari Sugawara', 4: 'Ko Itakura', 5: 'Hiroki Ito', 3: 'Yuta Nakayama', 6: 'Wataru Endo', 8: 'Hidemasa Morita', 10: 'Takefusa Kubo', 7: 'Ritsu Doan', 11: 'Kaoru Mitoma', 9: 'Ayase Ueda' },
  },
  {
    id: 'sel_kor', name: 'Coreia do Sul', shortName: 'KOR', countryCode: 'KOR', countryName: 'Coreia do Sul', continent: 'Ásia',
    city: 'Seul', stadium: 'Seoul World Cup Stadium', capacity: 66704, lat: 37.5682, lng: 126.8973, ovr: 81, shieldShape: 'crest',
    colors: { primary: '#cd2e3a', secondary: '#0047a0', accent: '#ffffff', shorts: '#0047a0', socks: '#cd2e3a', pattern: 'solid', gkColor: '#0284c7' },
    stars: { 1: 'Jo Hyeon-woo', 2: 'Seol Young-woo', 4: 'Kim Min-jae', 5: 'Cho Yu-min', 3: 'Lee Myung-jae', 6: 'Hwang In-beom', 8: 'Lee Jae-sung', 10: 'Lee Kang-in', 7: 'Son Heung-min', 11: 'Hwang Hee-chan', 9: 'Oh Hyeon-gyu' },
  },
  {
    id: 'sel_irn', name: 'Seleção do Irã', shortName: 'IRN', countryCode: 'IRN', countryName: 'Irã', continent: 'Ásia',
    city: 'Teerã', stadium: 'Azadi Stadium', capacity: 78116, lat: 35.7244, lng: 51.2756, ovr: 78, shieldShape: 'shield',
    colors: { primary: '#ffffff', secondary: '#239f40', accent: '#da0000', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#0f172a' },
    stars: { 1: 'Alireza Beiranvand', 2: 'Saleh Hardani', 4: 'Shoja Khalilzadeh', 5: 'Hossein Kanaanizadegan', 3: 'Milad Mohammadi', 6: 'Saeid Ezatolahi', 8: 'Saman Ghoddos', 10: 'Alireza Jahanbakhsh', 7: 'Mehdi Ghayedi', 11: 'Sardar Azmoun', 9: 'Mehdi Taremi' },
  },
  {
    id: 'sel_ksa', name: 'Arábia Saudita', shortName: 'KSA', countryCode: 'KSA', countryName: 'Arábia Saudita', continent: 'Ásia',
    city: 'Riad', stadium: 'King Fahd International Stadium', capacity: 68752, lat: 24.7886, lng: 46.8391, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#006c35', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#006c35', pattern: 'solid', gkColor: '#1e293b' },
    stars: { 1: 'Mohammed Al-Owais', 2: 'Saud Abdulhamid', 4: 'Ali Al-Bulayhi', 5: 'Hassan Tambakti', 3: 'Yasser Al-Shahrani', 6: 'Mohamed Kanno', 8: 'Abdulellah Al-Malki', 10: 'Nasser Al-Dawsari', 7: 'Salem Al-Dawsari', 11: 'Firas Al-Buraikan', 9: 'Saleh Al-Shehri' },
  },
  {
    id: 'sel_idn', name: 'Seleção da Indonésia', shortName: 'IDN', countryCode: 'IDN', countryName: 'Indonésia', continent: 'Ásia',
    city: 'Jacarta', stadium: 'Gelora Bung Karno', capacity: 77193, lat: -6.2186, lng: 106.8025, ovr: 76, shieldShape: 'shield',
    colors: { primary: '#ce1126', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#ce1126', pattern: 'solid', gkColor: '#0f172a' },
    stars: { 1: 'Maarten Paes', 2: 'Sandy Walsh', 4: 'Jay Idzes', 5: 'Jordi Amat', 3: 'Calvin Verdonk', 6: 'Thom Haye', 8: 'Ivar Jenner', 10: 'Marselino Ferdinan', 7: 'Witan Sulaeman', 11: 'Ragnar Oratmangoen', 9: 'Rafael Struick' },
  },

  // ==================== OCEANIA (OFC / AFC) ====================
  {
    id: 'sel_aus', name: 'Seleção da Austrália', shortName: 'AUS', countryCode: 'AUS', countryName: 'Austrália', continent: 'Oceania',
    city: 'Sydney', stadium: 'Stadium Australia', capacity: 82500, lat: -33.8471, lng: 151.0634, ovr: 77, shieldShape: 'shield',
    colors: { primary: '#ffcd00', secondary: '#00843d', accent: '#ffffff', shorts: '#00843d', socks: '#ffffff', pattern: 'solid', gkColor: '#111827' },
    stars: { 1: 'Mathew Ryan', 2: 'Nathaniel Atkinson', 4: 'Harry Souttar', 5: 'Kye Rowles', 3: 'Aziz Behich', 6: 'Jackson Irvine', 8: 'Keanu Baccus', 10: 'Riley McGree', 7: 'Craig Goodwin', 11: 'Martin Boyle', 9: 'Kusini Yengi' },
  },
];

function buildNationalTeam(raw: RawNationalTeamDef): Club {
  const att = Math.min(95, raw.ovr + ((hashStr(raw.id + 'a') % 4) - 1));
  const mid = Math.min(95, raw.ovr + ((hashStr(raw.id + 'm') % 4) - 1));
  const def = Math.min(95, raw.ovr + ((hashStr(raw.id + 'd') % 4) - 1));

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
    leagueId: 'copa_do_mundo_2026',
    leagueName: 'Copa do Mundo FIFA',
    lat: raw.lat,
    lng: raw.lng,
    isWorldClub: true,
    isNationalTeam: true,
    crestUrl: `/api/media/club-crest-image?${crestParams.toString()}`,
    kitHomeUrl: makeKit('home'),
    kitAwayUrl: makeKit('away'),
    rating: { att, mid, def, ovr: raw.ovr },
    squad: generateNationalSquad(raw.id, raw.ovr, raw.stars),
  };
}

export const WORLD_CUP_SELECTIONS: Club[] = RAW_NATIONAL_TEAMS.map(buildNationalTeam);

export const WORLD_CUP_COMPETITIONS: Competition[] = [
  {
    id: 'copa_do_mundo_2026',
    name: 'Copa do Mundo FIFA 2026',
    shortName: 'COPA DO MUNDO',
    category: 'internacional',
    format: 'knockout',
    federation: 'FIFA · Seleções',
    divisionBadge: 'Mundial de Seleções · 32 Países',
    trophyColor: '#fde047',
    accentColor: '#ca8a04',
    clubIds: [
      'sel_bra', 'sel_arg', 'sel_fra', 'sel_esp', 'sel_eng', 'sel_ger', 'sel_por', 'sel_ned',
      'sel_ita', 'sel_uru', 'sel_col', 'sel_bel', 'sel_cro', 'sel_mar', 'sel_jpn', 'sel_usa',
      'sel_sen', 'sel_mex', 'sel_kor', 'sel_den', 'sel_sui', 'sel_nor', 'sel_nga', 'sel_egy',
      'sel_civ', 'sel_ecu', 'sel_can', 'sel_chi', 'sel_irn', 'sel_ksa', 'sel_aus', 'sel_crc',
    ],
    description:
      'A Copa do Mundo oficial de Seleções com 32 países em mata-mata emocionante até a grande final pela Taça Ouro 3D.',
  },
  {
    id: 'copa_america_selecoes',
    name: 'Copa América de Seleções',
    shortName: 'COPA AMÉRICA',
    category: 'internacional',
    format: 'knockout',
    continent: 'América do Sul',
    federation: 'CONMEBOL · Seleções',
    divisionBadge: 'Américas · 8 Seleções',
    trophyColor: '#38bdf8',
    accentColor: '#0284c7',
    clubIds: [
      'sel_bra', 'sel_arg', 'sel_uru', 'sel_col', 'sel_ecu', 'sel_chi', 'sel_usa', 'sel_mex',
    ],
    description: 'Clássicos históricos das Américas entre Brasil, Argentina, Uruguai, Colômbia e convidados.',
  },
  {
    id: 'eurocopa_selecoes',
    name: 'Eurocopa de Seleções UEFA',
    shortName: 'EUROCOPA',
    category: 'internacional',
    format: 'knockout',
    continent: 'Europa',
    federation: 'UEFA · Seleções',
    divisionBadge: 'Europa · 8 Seleções',
    trophyColor: '#e2e8f0',
    accentColor: '#2563eb',
    clubIds: [
      'sel_fra', 'sel_esp', 'sel_eng', 'sel_ger', 'sel_por', 'sel_ned', 'sel_ita', 'sel_bel',
    ],
    description: 'As 8 grandes potências europeias duelando em mata-mata eliminatório pelo troféu continental.',
  },
];
