import type {
  BroadcastStyle,
  ChantDrumStyle,
  ChantMotif,
  ChantSituation,
  Club,
  ClubColors,
  CustomChantEntry,
  CustomClubAnthem,
  KitChoice,
} from '../types/football.ts';

export interface AnthemVariant {
  id: string;
  label: string;
  kind: 'oficial' | 'narracao' | 'rap';
  audioKey?: string;
  aiMode?: 'narracao' | 'rap';
  description?: string;
}

export interface ClubAnthem {
  id?: string;
  category?: 'nacional' | 'estadual' | 'clube';
  title: string;
  subtitle?: string;
  chantName: string;
  lyrics: string[];
  bpm: number;
  melodyHz: number[];
  audioKey?: string;
  hasRealRecording?: boolean;
  preferSynth?: boolean;
  isCustomAnthem?: boolean;
  variants?: AnthemVariant[];
}

export const ANTHEM_NOTE_PALETTE: { label: string; hz: number }[] = [
  { label: 'Dó4', hz: 261.63 },
  { label: 'Ré4', hz: 293.66 },
  { label: 'Mi4', hz: 329.63 },
  { label: 'Fá4', hz: 349.23 },
  { label: 'Sol4', hz: 392.0 },
  { label: 'Lá4', hz: 440.0 },
  { label: 'Si4', hz: 493.88 },
  { label: 'Dó5', hz: 523.25 },
  { label: 'Ré5', hz: 587.33 },
  { label: 'Mi5', hz: 659.25 },
];

export const ANTHEM_STYLE_PRESETS: {
  id: NonNullable<CustomClubAnthem['styleId']>;
  label: string;
  desc: string;
  bpm: number;
  drumStyle: NonNullable<CustomClubAnthem['drumStyle']>;
  melodyHz: number[];
}[] = [
  {
    id: 'marcha_classica',
    label: 'Marcha Clássica BR',
    desc: 'Estilo tradicional de clube brasileiro com metais e ritmo marcial',
    bpm: 118,
    drumStyle: 'charanga',
    melodyHz: [261.63, 329.63, 392.0, 523.25, 493.88, 440.0, 392.0, 329.63],
  },
  {
    id: 'epico_sinfonico',
    label: 'Épico Sinfônico',
    desc: 'Solene e grandioso para noites de decisão e títulos',
    bpm: 106,
    drumStyle: 'bumbo_pesado',
    melodyHz: [261.63, 293.66, 392.0, 440.0, 523.25, 440.0, 392.0, 523.25],
  },
  {
    id: 'samba_arquibancada',
    label: 'Samba de Arquibancada',
    desc: 'Cadência vibrante de bateria para empurrar o time',
    bpm: 132,
    drumStyle: 'samba_enredo',
    melodyHz: [329.63, 392.0, 440.0, 523.25, 587.33, 523.25, 440.0, 392.0],
  },
  {
    id: 'rock_fanfarra',
    label: 'Fanfarra Moderna',
    desc: 'Energia intensa de estádio com subida triunfal',
    bpm: 128,
    drumStyle: 'batucada_norte',
    melodyHz: [293.66, 349.23, 440.0, 587.33, 523.25, 440.0, 392.0, 440.0],
  },
];

export const CHANT_DRUM_STYLE_OPTIONS: Array<{
  id: ChantDrumStyle;
  label: string;
  desc: string;
}> = [
  { id: 'samba_enredo', label: 'Samba-Enredo', desc: 'Bateria cadenciada com agogô e palmas' },
  { id: 'bumbo_pesado', label: 'Bumbo Pesado', desc: 'Surdo marcante de caldeirão sul-americano' },
  { id: 'charanga', label: 'Charanga', desc: 'Metais vibrantes e ritmo de arquibancada' },
  { id: 'batucada_norte', label: 'Batucada Norte', desc: 'Caixa acelerada e energia intensa' },
];

export const CHANT_MOTIF_OPTIONS: Array<{
  id: ChantMotif;
  label: string;
  desc: string;
}> = [
  { id: 'ole_gol', label: 'Olê Gol', desc: 'Fanfarra explosiva e palmas de comemoração' },
  { id: 'poropopo', label: 'Poropopó', desc: 'Chamada clássica de metais em coro' },
  { id: 'caldeirao', label: 'Caldeirão', desc: 'Bumbo duplo crescente de pressão máxima' },
  { id: 'vamo_virar', label: 'Vamos Virar', desc: 'Coro ascendente de garra e virada' },
];

export function buildDefaultGoalChant(params: {
  name: string;
  shortName: string;
  stadium?: string;
}): CustomChantEntry {
  const safeName = params.name.trim() || 'Atlético Mundial FC';
  const safeShort = params.shortName.trim().toUpperCase() || safeName.slice(0, 3).toUpperCase();
  const safeStadium = params.stadium?.trim() || `Arena ${safeName}`;
  return {
    title: `Gol do ${safeShort}! Explode ${safeStadium}!`,
    lyrics: `Olê, olê, olê, olê! É gol do ${safeName}! Treme o chão em ${safeStadium}!`,
    bpm: 136,
    drumStyle: 'samba_enredo',
    motif: 'ole_gol',
  };
}

export function buildDefaultPressureChant(params: {
  name: string;
  shortName: string;
  stadium?: string;
}): CustomChantEntry {
  const safeName = params.name.trim() || 'Atlético Mundial FC';
  const safeShort = params.shortName.trim().toUpperCase() || safeName.slice(0, 3).toUpperCase();
  const safeStadium = params.stadium?.trim() || `Arena ${safeName}`;
  return {
    title: `Pressão Total do ${safeShort}!`,
    lyrics: `Vamos ${safeShort}, não para de lutar! O ${safeStadium} virou caldeirão!`,
    bpm: 130,
    drumStyle: 'bumbo_pesado',
    motif: 'caldeirao',
  };
}

export function buildDefaultCustomClubAnthem(params: {
  name: string;
  shortName: string;
  city?: string;
  stadium?: string;
  styleId?: CustomClubAnthem['styleId'];
}): CustomClubAnthem {
  const safeName = params.name.trim() || 'Atlético Mundial FC';
  const safeShort = params.shortName.trim().toUpperCase() || safeName.slice(0, 3).toUpperCase();
  const safeCity = params.city?.trim() || 'Brasil';
  const safeStadium = params.stadium?.trim() || `Arena ${safeName}`;
  const preset =
    ANTHEM_STYLE_PRESETS.find((p) => p.id === params.styleId) ?? ANTHEM_STYLE_PRESETS[0];

  return {
    title: `Hino Oficial do ${safeName}`,
    subtitle: `${safeCity} · ${safeStadium}`,
    chantName: `Nação ${safeShort} · ${safeStadium}`,
    lyrics: [
      `Salve, salve o ${safeName}, orgulho eterno de ${safeCity}!`,
      `Com raça e coração na ponta da chuteira, nossa bandeira vai brilhar!`,
      `Em ${safeStadium} a torcida canta forte: ${safeShort} até vencer!`,
    ],
    bpm: preset.bpm,
    melodyHz: [...preset.melodyHz],
    styleId: preset.id,
    drumStyle: preset.drumStyle,
    goalChant: buildDefaultGoalChant({ name: safeName, shortName: safeShort, stadium: safeStadium }),
    pressureChant: buildDefaultPressureChant({
      name: safeName,
      shortName: safeShort,
      stadium: safeStadium,
    }),
  };
}

export const BRAZIL_NATIONAL_ANTHEMS: ClubAnthem[] = [
  {
    id: 'hino_nacional',
    category: 'nacional',
    title: 'Hino Nacional Brasileiro',
    subtitle: 'Francisco Manuel da Silva · Joaquim Osório Duque-Estrada',
    chantName: 'Cerimônia Oficial da CBF · Brasil em Campo',
    lyrics: [
      'Ouviram do Ipiranga as margens plácidas de um povo heroico o brado retumbante!',
      'E o sol da liberdade, em raios fúlgidos, brilhou no céu da pátria nesse instante!',
      'Brasil, um sonho intenso, um raio vívido de amor e de esperança à terra desce!',
    ],
    bpm: 108,
    melodyHz: [261.63, 293.66, 329.63, 349.23, 392.0, 329.63, 440.0, 392.0, 349.23, 329.63, 293.66, 261.63],
    audioKey: 'hino_nacional',
    hasRealRecording: true,
  },
  {
    id: 'hino_bandeira',
    category: 'nacional',
    title: 'Hino à Bandeira Nacional',
    subtitle: 'Francisco Braga · Olavo Bilac',
    chantName: 'Pavilhão Auriverde · Brasil',
    lyrics: [
      'Salve, lindo pendão da esperança! Salve, símbolo augusto da paz!',
      'Tua nobre presença à lembrança a grandeza da pátria nos traz!',
      'Recebe o afeto que se encerra em nosso peito juvenil!',
    ],
    bpm: 112,
    melodyHz: [293.66, 329.63, 392.0, 440.0, 493.88, 440.0, 392.0, 329.63],
    audioKey: 'hino_bandeira',
    hasRealRecording: true,
  },
  {
    id: 'hino_independencia',
    category: 'nacional',
    title: 'Hino da Independência do Brasil',
    subtitle: 'Dom Pedro I · Evaristo da Veiga',
    chantName: 'Independência ou Morte · 7 de Setembro',
    lyrics: [
      'Já podeis, da Pátria filhos, ver contente a mãe gentil!',
      'Já raiou a liberdade no horizonte do Brasil!',
      'Brava gente brasileira! Longe vá temor servil!',
    ],
    bpm: 116,
    melodyHz: [261.63, 329.63, 392.0, 523.25, 493.88, 440.0, 392.0, 329.63],
    audioKey: 'hino_independencia',
    hasRealRecording: true,
  },
  {
    id: 'hino_republica',
    category: 'nacional',
    title: 'Hino da Proclamação da República',
    subtitle: 'Leopoldo Miguez · Medeiros e Albuquerque',
    chantName: '15 de Novembro · República Federativa do Brasil',
    lyrics: [
      'Seja um pálio de luz desdobrado sob a larga amplidão destes céus!',
      'Liberdade! Liberdade! Abre as asas sobre nós!',
      'Das lutas na tempestade dá que ouçamos tua voz!',
    ],
    bpm: 118,
    melodyHz: [246.94, 293.66, 369.99, 440.0, 493.88, 440.0, 369.99, 293.66],
    audioKey: 'hino_republica',
    hasRealRecording: true,
  },
];

export const WORLD_NATIONAL_ANTHEMS: ClubAnthem[] = [
  {
    id: 'nat_arg',
    category: 'nacional',
    title: 'Hino Nacional da Argentina',
    subtitle: 'Argentina · Himno Nacional Argentino',
    chantName: 'Seleção Argentina · Monumental & La Bombonera',
    lyrics: ['Oíd, mortales, el grito sagrado: ¡Libertad, libertad, libertad!'],
    bpm: 112,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'nat_arg',
    hasRealRecording: true,
  },
  {
    id: 'nat_fra',
    category: 'nacional',
    title: 'Hino Nacional da França (La Marseillaise)',
    subtitle: 'França · Claude Joseph Rouget de Lisle',
    chantName: 'Les Bleus · Stade de France',
    lyrics: ['Allons enfants de la Patrie, le jour de gloire est arrivé!'],
    bpm: 120,
    melodyHz: [293.66, 392.0, 440.0, 493.88, 392.0, 329.63],
    audioKey: 'nat_fra',
    hasRealRecording: true,
  },
  {
    id: 'nat_eng',
    category: 'nacional',
    title: 'Hino da Inglaterra (God Save the King)',
    subtitle: 'Inglaterra / Reino Unido',
    chantName: 'Three Lions · Wembley Stadium',
    lyrics: ['God save our gracious King, long live our noble King!'],
    bpm: 96,
    melodyHz: [261.63, 261.63, 293.66, 246.94, 261.63, 293.66, 329.63],
    audioKey: 'nat_eng',
    hasRealRecording: true,
  },
  {
    id: 'nat_esp',
    category: 'nacional',
    title: 'Hino Nacional da Espanha (Marcha Real)',
    subtitle: 'Espanha · Manuel de Espinosa',
    chantName: 'La Roja · Santiago Bernabéu',
    lyrics: ['Marcha Real Española — Hino Oficial da Real Federación Española'],
    bpm: 114,
    melodyHz: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0],
    audioKey: 'nat_esp',
    hasRealRecording: true,
  },
  {
    id: 'nat_ger',
    category: 'nacional',
    title: 'Hino Nacional da Alemanha (Deutschlandlied)',
    subtitle: 'Alemanha · Joseph Haydn',
    chantName: 'Die Mannschaft · Olympiastadion Berlim',
    lyrics: ['Einigkeit und Recht und Freiheit für das deutsche Vaterland!'],
    bpm: 108,
    melodyHz: [261.63, 293.66, 329.63, 293.66, 392.0, 349.23],
    audioKey: 'nat_ger',
    hasRealRecording: true,
  },
  {
    id: 'nat_ita',
    category: 'nacional',
    title: 'Hino Nacional da Itália (Il Canto degli Italiani)',
    subtitle: 'Itália · Fratelli d’Italia',
    chantName: 'Squadra Azzurra · Stadio Olimpico Roma',
    lyrics: ['Fratelli d’Italia, l’Italia s’è desta! Dell’elmo di Scipio s’è cinta la testa!'],
    bpm: 124,
    melodyHz: [293.66, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'nat_ita',
    hasRealRecording: true,
  },
  {
    id: 'nat_por',
    category: 'nacional',
    title: 'Hino Nacional de Portugal (A Portuguesa)',
    subtitle: 'Portugal · Alfredo Keil · Henrique Lopes de Mendonça',
    chantName: 'Seleção das Quinas · Estádio da Luz',
    lyrics: ['Heróis do mar, nobre povo, nação valente, imortal!'],
    bpm: 116,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 349.23],
    audioKey: 'nat_por',
    hasRealRecording: true,
  },
  {
    id: 'nat_ned',
    category: 'nacional',
    title: 'Hino dos Países Baixos (Het Wilhelmus)',
    subtitle: 'Holanda · Oranje',
    chantName: 'Laranja Mecânica · Johan Cruijff ArenA',
    lyrics: ['Wilhelmus van Nassouwe ben ik, van Duitsen bloed!'],
    bpm: 106,
    melodyHz: [261.63, 293.66, 329.63, 349.23, 392.0, 349.23],
    audioKey: 'nat_ned',
    hasRealRecording: true,
  },
  {
    id: 'nat_uru',
    category: 'nacional',
    title: 'Hino Nacional do Uruguai (Orientales, la Patria o la Tumba)',
    subtitle: 'Uruguai · Francisco José Debali',
    chantName: 'La Celeste · Estádio Centenário',
    lyrics: ['Orientales, la Patria o la tumba! ¡Libertad o con gloria morir!'],
    bpm: 114,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'nat_uru',
    hasRealRecording: true,
  },
  {
    id: 'nat_usa',
    category: 'nacional',
    title: 'Hino dos Estados Unidos (The Star-Spangled Banner)',
    subtitle: 'Estados Unidos · MLS & Copa do Mundo',
    chantName: 'USMNT · MetLife & Rose Bowl',
    lyrics: ['O say can you see, by the dawn’s early light!'],
    bpm: 98,
    melodyHz: [261.63, 293.66, 329.63, 392.0, 523.25, 440.0],
    audioKey: 'nat_usa',
    hasRealRecording: true,
  },
  {
    id: 'nat_mex',
    category: 'nacional',
    title: 'Hino Nacional do México',
    subtitle: 'México · Jaime Nunó · Francisco González Bocanegra',
    chantName: 'El Tri · Estádio Azteca',
    lyrics: ['Mexicanos, al grito de guerra, el acero aprestad y el bridón!'],
    bpm: 118,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'nat_mex',
    hasRealRecording: true,
  },
  {
    id: 'nat_col',
    category: 'nacional',
    title: 'Hino Nacional da Colômbia',
    subtitle: 'Colômbia · Oreste Síndici',
    chantName: 'Los Cafeteros · Barranquilla',
    lyrics: ['¡Oh gloria inmarcesible! ¡Oh júbilo inmortal!'],
    bpm: 116,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'nat_col',
    hasRealRecording: true,
  },
  {
    id: 'nat_chi',
    category: 'nacional',
    title: 'Hino Nacional do Chile',
    subtitle: 'Chile · Ramón Carnicer',
    chantName: 'La Roja · Estadio Nacional',
    lyrics: ['Puro, Chile, es tu cielo azulado, puras brisas te cruzan también!'],
    bpm: 114,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'nat_chi',
    hasRealRecording: true,
  },
  {
    id: 'nat_jpn',
    category: 'nacional',
    title: 'Hino Nacional do Japão (Kimigayo)',
    subtitle: 'Japão · J.League & Samurai Blue',
    chantName: 'Samurai Blue · Saitama Stadium',
    lyrics: ['Kimi ga yo wa, chiyo ni yachiyo ni...'],
    bpm: 88,
    melodyHz: [293.66, 261.63, 293.66, 329.63, 392.0, 329.63],
    audioKey: 'nat_jpn',
    hasRealRecording: true,
  },
  {
    id: 'nat_kor',
    category: 'nacional',
    title: 'Hino da Coreia do Sul (Aegukga)',
    subtitle: 'Coreia do Sul · Ahn Eak-tai',
    chantName: 'Taegeuk Warriors · Seoul World Cup Stadium',
    lyrics: ['Donghae mulgwa Baekdusani mareugo daltorok...'],
    bpm: 102,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'nat_kor',
    hasRealRecording: true,
  },
  {
    id: 'nat_ksa',
    category: 'nacional',
    title: 'Hino Nacional da Arábia Saudita (Aash Al-Malik)',
    subtitle: 'Arábia Saudita · Saudi Pro League',
    chantName: 'Falcões Verdes · Riad & Jidá',
    lyrics: ['Sari’i lil majdi wal ‘alya! Majjidi li Khaliqis-sama!'],
    bpm: 116,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'nat_ksa',
    hasRealRecording: true,
  },
  {
    id: 'nat_egy',
    category: 'nacional',
    title: 'Hino Nacional do Egito (Bilady, Bilady, Bilady)',
    subtitle: 'Egito · Sayed Darwish',
    chantName: 'Os Faraós · Cairo International Stadium',
    lyrics: ['Bilady, bilady, bilady, laki hubbi wa fuadi!'],
    bpm: 116,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'nat_egy',
    hasRealRecording: true,
  },
  {
    id: 'nat_mar',
    category: 'nacional',
    title: 'Hino Nacional do Marrocos (Hymne Chérifien)',
    subtitle: 'Marrocos · Léo Morgan',
    chantName: 'Leões do Atlas · Casablanca',
    lyrics: ['Manbita al-ahrar, mashriqa al-anwar!'],
    bpm: 116,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'nat_mar',
    hasRealRecording: true,
  },
  {
    id: 'nat_aus',
    category: 'nacional',
    title: 'Hino Nacional da Austrália (Advance Australia Fair)',
    subtitle: 'Austrália · A-League & Socceroos',
    chantName: 'Socceroos · Melbourne & Sydney',
    lyrics: ['Australians all let us rejoice, for we are young and free!'],
    bpm: 114,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'nat_aus',
    hasRealRecording: true,
  },
];

export const BRAZIL_STATE_ANTHEMS: Record<string, ClubAnthem> = {
  SP: {
    id: 'state_sp',
    category: 'estadual',
    title: 'Hino do Estado de São Paulo (Hino dos Bandeirantes)',
    subtitle: 'SP · Guilherme de Almeida',
    chantName: 'Paulistão · Orgulho Bandeirante',
    lyrics: [
      'Salve, terra de São Paulo, grandiosa e forte!',
      'Pelas estradas do progresso e da glória paulista!',
    ],
    bpm: 118,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'state_sp',
    hasRealRecording: true,
  },
  RJ: {
    id: 'state_rj',
    category: 'estadual',
    title: 'Hino do Estado do Rio de Janeiro (Hino 15 de Novembro)',
    subtitle: 'RJ · João Baptista de Siqueira',
    chantName: 'Cariocão · Maracanã & Guanabara',
    lyrics: [
      'Fluminenses, avante! Marchem para a glória do Rio de Janeiro!',
      'Entre montanhas e mares brilha a estrela carioca!',
    ],
    bpm: 120,
    melodyHz: [293.66, 349.23, 440.0, 493.88, 440.0, 349.23],
    audioKey: 'state_rj',
    hasRealRecording: true,
  },
  MG: {
    id: 'state_mg',
    category: 'estadual',
    title: 'Oh! Minas Gerais (Hino Oficial de Minas Gerais)',
    subtitle: 'MG · José Duduca de Moraes',
    chantName: 'Campeonato Mineiro · Alterosa',
    lyrics: [
      'Oh! Minas Gerais! Oh! Minas Gerais! Quem te conhece não esquece jamais!',
      'Teus horizontes são campos de luz e paz!',
    ],
    bpm: 112,
    melodyHz: [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'state_mg',
    hasRealRecording: true,
  },
  RS: {
    id: 'state_rs',
    category: 'estadual',
    title: 'Hino Rio-Grandense',
    subtitle: 'RS · Joaquim José Mendanha · Francisco Pinto da Fontoura',
    chantName: 'Gauchão · Tradição dos Pampas',
    lyrics: [
      'Como a aurora precursora do farol da divindade...',
      'Mostremos valor, constância nesta ímpia e injusta guerra!',
      'Sirvam nossas façanhas de modelo a toda terra!',
    ],
    bpm: 116,
    melodyHz: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 349.23, 329.63],
    audioKey: 'state_rs',
    hasRealRecording: true,
  },
  BA: {
    id: 'state_ba',
    category: 'estadual',
    title: 'Hino ao Dois de Julho (Hino da Bahia)',
    subtitle: 'BA · José dos Santos Barreto · Ladislau dos Santos Titara',
    chantName: 'Baianão · Fonte Nova & Barradão',
    lyrics: [
      'Nasce o sol a 2 de Julho, brilha mais que no primeiro!',
      'Nunca mais o despotismo regerá nossas ações!',
      'Com tiranos não combinam brasileiros corações!',
    ],
    bpm: 122,
    melodyHz: [261.63, 293.66, 349.23, 440.0, 392.0, 349.23, 293.66],
    audioKey: 'state_ba',
    hasRealRecording: true,
  },
  PR: {
    id: 'state_pr',
    category: 'estadual',
    title: 'Hino do Estado do Paraná',
    subtitle: 'PR · Bento Mossurunga · Domingos Nascimento',
    chantName: 'Paranaense · Terra das Araucárias',
    lyrics: [
      'Entre os astros do Cruzeiro, és o mais belo a fulgir!',
      'Paraná! Serás luzeiro, avante para o porvir!',
    ],
    bpm: 118,
    melodyHz: [246.94, 293.66, 369.99, 440.0, 369.99, 293.66],
    audioKey: 'state_pr',
    hasRealRecording: true,
  },
  PE: {
    id: 'state_pe',
    category: 'estadual',
    title: 'Hino de Pernambuco',
    subtitle: 'PE · Nicolino Milano · Oscar Brandão da Rocha',
    chantName: 'Pernambucano · Leão do Norte',
    lyrics: [
      'Coração do Brasil, em teu seio corre sangue de heróis, rubro veio!',
      'Salve! Oh terra dos altos coqueiros! De beleza soberbo estendal!',
    ],
    bpm: 120,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 493.88, 440.0, 392.0],
    audioKey: 'state_pe',
    hasRealRecording: true,
  },
  CE: {
    id: 'state_ce',
    category: 'estadual',
    title: 'Hino do Ceará',
    subtitle: 'CE · Alberto Nepomuceno · Thomaz Lopes',
    chantName: 'Cearense · Terra da Luz',
    lyrics: [
      'Terra do sol, do amor, terra da luz!',
      'Soa o clarim que tua glória traz, Ceará!',
    ],
    bpm: 118,
    melodyHz: [261.63, 293.66, 349.23, 392.0, 440.0, 392.0],
    audioKey: 'state_ce',
    hasRealRecording: true,
  },
  SC: {
    id: 'state_sc',
    category: 'estadual',
    title: 'Hino de Santa Catarina',
    subtitle: 'SC · José Brazilício de Souza · Horácio Nunes Pires',
    chantName: 'Catarinense · Força do Sul',
    lyrics: [
      'Sagremos num hino de estrelas e flores num canto sublime de glórias e luz!',
      'As festas que os livres delegam aos povos!',
    ],
    bpm: 116,
    melodyHz: [261.63, 311.13, 392.0, 440.0, 392.0, 311.13],
    audioKey: 'state_sc',
    hasRealRecording: true,
  },
  GO: {
    id: 'state_go',
    category: 'estadual',
    title: 'Hino de Goiás',
    subtitle: 'GO · Joaquim Bonifácio Gomes de Siqueira · José Mendonça Teles',
    chantName: 'Goianão · Coração do Cerrado',
    lyrics: [
      'Santuário da Serra Dourada, natureza de esplêndida cor!',
      'Tuas águas, teus rios benditos, são riquezas de paz e amor!',
    ],
    bpm: 116,
    melodyHz: [246.94, 293.66, 329.63, 392.0, 329.63, 293.66],
    audioKey: 'state_go',
    hasRealRecording: true,
  },
  PA: {
    id: 'state_pa',
    category: 'estadual',
    title: 'Hino do Pará',
    subtitle: 'PA · Nicolino Milano · Arthur Porto',
    chantName: 'Parazão · Mangueirão & Amazônia',
    lyrics: [
      'Salve, ó terra de rios gigantes, de florestas de eterno verdor!',
      'Tuas glórias vibrantes celebram a grandeza e a força do amor!',
    ],
    bpm: 120,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'state_pa',
    hasRealRecording: true,
  },
  AM: {
    id: 'state_am',
    category: 'estadual',
    title: 'Hino do Amazonas',
    subtitle: 'AM · Cláudio Santoro · Jorge Tufic',
    chantName: 'Barezão · Arena da Amazônia',
    lyrics: [
      'Nas paragens da história o passado é de luta e vitórias sem par!',
      'Amazonas, gigante sagrado, teu destino é crescer e brilhar!',
    ],
    bpm: 116,
    melodyHz: [220.0, 261.63, 329.63, 392.0, 329.63, 261.63],
    audioKey: 'state_am',
    hasRealRecording: true,
  },
  ES: {
    id: 'state_es',
    category: 'estadual',
    title: 'Hino do Espírito Santo',
    subtitle: 'ES · Arthur Napoleão · Peçanha Póvoa',
    chantName: 'Capixabão · Trabalha e Confia',
    lyrics: ['Surge além, no horizonte estrelado, o Espírito Santo altaneiro!'],
    bpm: 118,
    melodyHz: [261.63, 293.66, 329.63, 392.0, 329.63],
    audioKey: 'state_es',
    hasRealRecording: true,
  },
  DF: {
    id: 'state_df',
    category: 'estadual',
    title: 'Hino de Brasília (Distrito Federal)',
    subtitle: 'DF · Neusa França · Geir Campos',
    chantName: 'Candangão · Mané Garrincha',
    lyrics: ['Capital da esperança, de braços abertos para todo o Brasil!'],
    bpm: 118,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'state_df',
    hasRealRecording: true,
  },
  MT: {
    id: 'state_mt',
    category: 'estadual',
    title: 'Hino de Mato Grosso',
    subtitle: 'MT · Emílio Heine · Dom Francisco de Aquino Corrêa',
    chantName: 'Mato-Grossense · Arena Pantanal',
    lyrics: ['Limitando, qual novo colosso, o ocidente do imenso Brasil!'],
    bpm: 118,
    melodyHz: [261.63, 293.66, 349.23, 440.0, 349.23],
    audioKey: 'state_mt',
    hasRealRecording: true,
  },
  MS: {
    id: 'state_ms',
    category: 'estadual',
    title: 'Hino de Mato Grosso do Sul',
    subtitle: 'MS · Radamés Gnattali · Jorge Antônio Siufi',
    chantName: 'Sul-Mato-Grossense · Pantanal',
    lyrics: ['Entre os rios e campos floridos brilha a força de Mato Grosso do Sul!'],
    bpm: 118,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'state_ms',
    hasRealRecording: true,
  },
  AL: {
    id: 'state_al',
    category: 'estadual',
    title: 'Hino de Alagoas',
    subtitle: 'AL · Benedito Silva · Luiz Mesquita',
    chantName: 'Alagoano · Rei Pelé',
    lyrics: ['Alagoas, estrela radiosa que rebrilha no céu do Brasil!'],
    bpm: 120,
    melodyHz: [261.63, 311.13, 392.0, 440.0, 392.0],
    audioKey: 'state_al',
    hasRealRecording: true,
  },
  SE: {
    id: 'state_se',
    category: 'estadual',
    title: 'Hino de Sergipe',
    subtitle: 'SE · Frei Santa Cecília · Manoel Joaquim de Oliveira Campos',
    chantName: 'Sergipano · Batistão',
    lyrics: ['Sergipanos, a aurora já brilha no horizonte de glória e porvir!'],
    bpm: 118,
    melodyHz: [246.94, 293.66, 369.99, 440.0, 369.99],
    audioKey: 'state_se',
    hasRealRecording: true,
  },
  RN: {
    id: 'state_rn',
    category: 'estadual',
    title: 'Hino do Rio Grande do Norte',
    subtitle: 'RN · José Domingues Brandão · Augusto Meira',
    chantName: 'Potiguar · Arena das Dunas',
    lyrics: ['Salve, terra gentil, potiguar, sob o céu de esplendor tropical!'],
    bpm: 120,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'state_rn',
    hasRealRecording: true,
  },
  PB: {
    id: 'state_pb',
    category: 'estadual',
    title: 'Hino da Paraíba',
    subtitle: 'PB · Abdon Milanez · Aurélio de Figueiredo',
    chantName: 'Paraibano · Almeidão',
    lyrics: ['Salve, berço de heróis e poetas, Paraíba de brava nação!'],
    bpm: 120,
    melodyHz: [261.63, 293.66, 349.23, 440.0, 349.23],
    audioKey: 'state_pb',
    hasRealRecording: true,
  },
  MA: {
    id: 'state_ma',
    category: 'estadual',
    title: 'Hino do Maranhão',
    subtitle: 'MA · Antônio Carlos Reis Rayol · Antônio Baptista Barbosa',
    chantName: 'Maranhense · Castelão',
    lyrics: ['Entre o murmúrio das palmeiras, salve, terra de Gonçalves Dias!'],
    bpm: 118,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'state_ma',
    hasRealRecording: true,
  },
  PI: {
    id: 'state_pi',
    category: 'estadual',
    title: 'Hino do Piauí',
    subtitle: 'PI · Firmina Sobreira Cardoso · Antônio Francisco da Costa',
    chantName: 'Piauiense · Albertão',
    lyrics: ['Salve, terra que aos céus arrebatas o clarão da vitória imortal!'],
    bpm: 118,
    melodyHz: [246.94, 293.66, 369.99, 440.0, 369.99],
    audioKey: 'state_pi',
    hasRealRecording: true,
  },
  TO: {
    id: 'state_to',
    category: 'estadual',
    title: 'Hino do Tocantins',
    subtitle: 'TO · Abner Pacífico · Liberato Póvoa',
    chantName: 'Tocantinense · Nilton Santos',
    lyrics: ['Eu quero construir um mundo novo no coração do Brasil!'],
    bpm: 120,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'state_to',
    hasRealRecording: true,
  },
  RO: {
    id: 'state_ro',
    category: 'estadual',
    title: 'Hino de Rondônia (Céus de Rondônia)',
    subtitle: 'RO · Joaquim Araújo Lima',
    chantName: 'Rondoniense · Aluizão',
    lyrics: ['Quando o sol vai chegando ao poente, ilumina os céus de Rondônia!'],
    bpm: 118,
    melodyHz: [261.63, 293.66, 349.23, 440.0, 349.23],
    audioKey: 'state_ro',
    hasRealRecording: true,
  },
  AC: {
    id: 'state_ac',
    category: 'estadual',
    title: 'Hino Acreano',
    subtitle: 'AC · Mozart Donizeti · Francisco Mangabeira',
    chantName: 'Acreano · Arena da Floresta',
    lyrics: ['Fulge um astro na imensa amplidão: é o Acre heroico a brilhar!'],
    bpm: 118,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'state_ac',
    hasRealRecording: true,
  },
  RR: {
    id: 'state_rr',
    category: 'estadual',
    title: 'Hino de Roraima',
    subtitle: 'RR · Dimas Gomes · Dorval de Magalhães',
    chantName: 'Roraimense · Canarinho',
    lyrics: ['Roraima, estrela do extremo norte do nosso amado Brasil!'],
    bpm: 118,
    melodyHz: [261.63, 293.66, 349.23, 440.0, 349.23],
    audioKey: 'state_rr',
    hasRealRecording: true,
  },
  AP: {
    id: 'state_ap',
    category: 'estadual',
    title: 'Canção do Amapá',
    subtitle: 'AP · Oscar Santos · Joaquim Caetano da Silva',
    chantName: 'Amapaense · Zerão',
    lyrics: ['Sobre o marco do Equador brilha forte o Amapá!'],
    bpm: 120,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'state_ap',
    hasRealRecording: true,
  },
};

export const CLUB_ANTHEMS: Record<string, ClubAnthem> = {
  flamengo: {
    id: 'flamengo',
    category: 'clube',
    title: 'Hino Oficial do Flamengo (Atual · Lamartine Babo)',
    subtitle: 'Uma Vez Flamengo, Sempre Flamengo · Orquestra e Coro Cid',
    chantName: 'Nação Rubro-Negra · Festa no Maraca',
    lyrics: [
      'Uma vez Flamengo, sempre Flamengo!',
      'Flamengo sempre eu hei de ser...',
      'É o meu maior prazer vê-lo brilhar, seja na terra, seja no mar!',
      'Vencer, vencer, vencer! Uma vez Flamengo, Flamengo até morrer!',
    ],
    bpm: 124,
    melodyHz: [261.63, 293.66, 329.63, 392.0, 392.0, 329.63, 293.66, 261.63],
    audioKey: 'flamengo',
    hasRealRecording: true,
    variants: [
      {
        id: 'flamengo_1932',
        label: '1º Hino (1932)',
        kind: 'oficial',
        audioKey: 'flamengo_1932',
        description: 'Gravação histórica do primeiro hino (Paulo Magalhães, 1932)',
      },
      {
        id: 'flamengo_rock',
        label: 'Versão Rock',
        kind: 'rap',
        audioKey: 'flamengo_rock',
        description: 'Hino atual do Flamengo em arranjo de rock de estádio',
      },
      {
        id: 'flamengo_narracao_ia',
        label: 'Narração IA',
        kind: 'narracao',
        aiMode: 'narracao',
        description: 'Narração épica declamando o hino atual no Maracanã',
      },
    ],
  },
  corinthians: {
    id: 'corinthians',
    category: 'clube',
    title: 'Hino Oficial do Corinthians (Campeão dos Campeões)',
    subtitle: 'Lauro D\'Avila · Gravação Oficial Real (Orquestra e Coro)',
    chantName: 'Fiel Torcida · Bando de Loucos',
    lyrics: [
      'Salve o Corinthians, o campeão dos campeões!',
      'Eternamente dentro dos nossos corações!',
      'Salve o Corinthians de tradições e glórias mil!',
    ],
    bpm: 122,
    melodyHz: [246.94, 293.66, 329.63, 369.99, 392.0, 369.99, 329.63, 293.66],
    audioKey: 'corinthians',
    hasRealRecording: true,
    variants: [
      {
        id: 'corinthians_narracao',
        label: 'Narração Histórica',
        kind: 'narracao',
        audioKey: 'corinthians_narracao',
        description: 'Gravação com narrações históricas de gols do Timão',
      },
      {
        id: 'corinthians_rap',
        label: 'Versão Rap Real',
        kind: 'rap',
        audioKey: 'corinthians_rap',
        description: 'Hino do Corinthians em versão Rap (Doctor MC\'s)',
      },
      {
        id: 'corinthians_narracao_ia',
        label: 'Narração IA',
        kind: 'narracao',
        aiMode: 'narracao',
        description: 'Narração épica de estádio declamando o hino ao vivo',
      },
      {
        id: 'corinthians_rap_ia',
        label: 'Rap IA + Beat',
        kind: 'rap',
        aiMode: 'rap',
        description: 'Verso de Rap exclusivo do Corinthians com batida',
      },
    ],
  },
  palmeiras: {
    id: 'palmeiras',
    category: 'clube',
    title: 'Hino do Palmeiras (Alviverde Imponente)',
    chantName: 'Mancha & Academia · Parque Palestra',
    lyrics: [
      'Quando surge o Alviverde Imponente no gramado em que a luta o aguarda!',
      'Sabe bem o que vem pela frente, que a dureza do prélio não tarda!',
      'E o Palmeiras no ardor da partida, transformando a lealdade em padrão!',
    ],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 261.63],
    audioKey: 'palmeiras',
    hasRealRecording: true,
  },
  saopaulo: {
    id: 'saopaulo',
    category: 'clube',
    title: 'Hino Oficial do São Paulo Futebol Clube',
    chantName: 'Tricolor Paulista · Morumbi Pulsando',
    lyrics: [
      'Salve o Tricolor Paulista, amado clube brasileiro!',
      'Tu és forte, tu és grande, dentre os grandes és o primeiro!',
      'Oh Tricolor, clube bem amado, as tuas glórias vêm do passado!',
    ],
    bpm: 120,
    melodyHz: [293.66, 329.63, 392.0, 440.0, 392.0, 349.23, 329.63, 293.66],
    audioKey: 'saopaulo',
    hasRealRecording: true,
  },
  santos: {
    id: 'santos',
    category: 'clube',
    title: 'Hino Oficial do Santos (Sou Alvinegro da Vila Belmiro)',
    subtitle: 'Carlos Henrique Paganetto Roma · Gravação Oficial Real',
    chantName: 'Meninos da Vila · Vila Belmiro',
    lyrics: [
      'Sou alvinegro da Vila Belmiro, o Santos vive no meu coração!',
      'É o motivo de todo o meu riso, de minhas lágrimas e emoção!',
      'Agora quem dá bola é o Santos! O Santos é o novo campeão!',
    ],
    bpm: 128,
    melodyHz: [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'santos',
    hasRealRecording: true,
    variants: [
      {
        id: 'santos_leao_do_mar',
        label: 'Leão do Mar (Oficial)',
        kind: 'oficial',
        audioKey: 'santos_leao_do_mar',
        description: 'Hino clássico "Agora quem dá bola é o Santos" (1957)',
      },
      {
        id: 'santos_rap',
        label: 'Versão Rap Real',
        kind: 'rap',
        audioKey: 'santos_rap',
        description: 'Rap do Santos em gravação real (Mister Big)',
      },
      {
        id: 'santos_narracao_ia',
        label: 'Narração IA',
        kind: 'narracao',
        aiMode: 'narracao',
        description: 'Narração épica de rádio declamando o hino do Peixe',
      },
      {
        id: 'santos_rap_ia',
        label: 'Rap IA + Beat',
        kind: 'rap',
        aiMode: 'rap',
        description: 'Verso de Rap exclusivo do Santos com batida de arquibancada',
      },
    ],
  },
  gremio: {
    id: 'gremio',
    category: 'clube',
    title: 'Hino Oficial do Grêmio (Lupicínio Rodrigues)',
    chantName: 'Imortal Tricolor · Avalanche na Arena',
    lyrics: [
      'Até a pé nós iremos, para o que der e vier!',
      'Mas o certo é que nós estaremos com o Grêmio onde o Grêmio estiver!',
    ],
    bpm: 120,
    melodyHz: [220.0, 261.63, 329.63, 349.23, 329.63, 293.66, 261.63, 220.0],
    audioKey: 'gremio',
    hasRealRecording: true,
  },
  internacional: {
    id: 'internacional',
    category: 'clube',
    title: 'Celeiro de Ases (Hino do Internacional)',
    chantName: 'Colorado · Gigante do Beira-Rio',
    lyrics: [
      'Glória do desporto nacional! Oh, Internacional, que eu vivo a exaltar!',
      'Levas a plagas distantes feitos relevantes, vives a brilhar!',
    ],
    bpm: 124,
    melodyHz: [261.63, 311.13, 349.23, 392.0, 349.23, 311.13, 293.66, 261.63],
    audioKey: 'internacional',
    hasRealRecording: true,
  },
  atleticomg: {
    id: 'atleticomg',
    category: 'clube',
    title: 'Hino do Clube Atlético Mineiro (Vicente Motta)',
    chantName: 'Massa do Galo · Arena MRV',
    lyrics: [
      'Nós somos do Clube Atlético Mineiro! Jogamos com muita raça e amor!',
      'Vibramos com alegria nas vitórias, Clube Atlético Mineiro, Galo Forte Vingador!',
    ],
    bpm: 128,
    melodyHz: [246.94, 293.66, 349.23, 392.0, 440.0, 392.0, 349.23, 293.66],
    audioKey: 'atleticomg',
    hasRealRecording: true,
  },
  cruzeiro: {
    id: 'cruzeiro',
    category: 'clube',
    title: 'Hino do Cruzeiro Esporte Clube (Jadir Ambrósio)',
    chantName: 'Nação Celeste · Mineirão Lotado',
    lyrics: [
      'Existe um grande clube na cidade que mora dentro do meu coração!',
      'Eu vivo cheio de vaidade, pois na realidade é um grande campeão!',
    ],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 261.63],
    audioKey: 'cruzeiro',
    hasRealRecording: true,
  },
  botafogo: {
    id: 'botafogo',
    category: 'clube',
    title: 'Hino do Botafogo (Estrela Solitária · Lamartine Babo)',
    chantName: 'Estrela Solitária · Nilton Santos',
    lyrics: [
      'Botafogo, Botafogo, campeão desde 1910!',
      'Foste herói em cada jogo, Botafogo! Por isso é que tu és nosso imenso prazer!',
    ],
    bpm: 120,
    melodyHz: [246.94, 293.66, 329.63, 392.0, 329.63, 293.66, 261.63, 246.94],
    audioKey: 'botafogo',
    hasRealRecording: true,
  },
  vasco: {
    id: 'vasco',
    category: 'clube',
    title: 'Hino Oficial do Vasco da Gama (Atual · Lamartine Babo)',
    subtitle: 'Vamos Todos Cantar de Coração · Orquestra e Coro Cid',
    chantName: 'Gigante da Colina · São Januário',
    lyrics: [
      'Vamos todos cantar de coração! A Cruz de Malta é o meu pendão!',
      'Tu tens o nome do heroico português, Vasco da Gama a tua fama assim se fez!',
    ],
    bpm: 124,
    melodyHz: [220.0, 261.63, 293.66, 329.63, 392.0, 329.63, 293.66, 220.0],
    audioKey: 'vasco',
    hasRealRecording: true,
    variants: [
      {
        id: 'vasco_triunfal',
        label: 'Hino Triunfal (1918)',
        kind: 'oficial',
        audioKey: 'vasco_triunfal',
        description: 'Primeiro hino histórico do Vasco (1918)',
      },
    ],
  },
  fluminense: {
    id: 'fluminense',
    category: 'clube',
    title: 'Hino do Fluminense (Sou Tricolor de Coração)',
    chantName: 'Guerreiros das Laranjeiras · Maracanã',
    lyrics: [
      'Sou Tricolor de coração, sou do clube tantas vezes campeão!',
      'Fascina pela sua disciplina, o Fluminense me domina, eu tenho amor ao Tricolor!',
    ],
    bpm: 122,
    melodyHz: [261.63, 329.63, 349.23, 392.0, 440.0, 392.0, 349.23, 329.63],
    audioKey: 'fluminense',
    hasRealRecording: true,
  },
  bahia: {
    id: 'bahia',
    category: 'clube',
    title: 'Hino do Esporte Clube Bahia (Adroaldo Ribeiro Costa)',
    chantName: 'BBMP! · Arena Fonte Nova',
    lyrics: [
      'Somos a turma tricolor, somos a voz do campeão!',
      'Somos do povo o clamor, ninguém nos vence em vibração!',
    ],
    bpm: 130,
    melodyHz: [293.66, 349.23, 392.0, 440.0, 493.88, 440.0, 392.0, 349.23],
    audioKey: 'bahia',
    hasRealRecording: true,
  },
  vitoria: {
    id: 'vitoria',
    category: 'clube',
    title: 'Hino Oficial do Esporte Clube Vitória',
    chantName: 'Leão da Barra · Barradão em Festa',
    lyrics: [
      'Leão da Barra, raça e tradição! Vitória, nossa eterna paixão!',
      'Vamos avante, Rubro-Negro baiano, rumo a mais um título!',
    ],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'vitoria',
    hasRealRecording: true,
  },
  athleticopr: {
    id: 'athleticopr',
    category: 'clube',
    title: 'Hino do Club Athletico Paranaense',
    chantName: 'Furacão da Baixada · Ligga Arena',
    lyrics: [
      'Atlético! Atlético! Conhecemos teu valor e a camisa rubro-negra só se veste por amor!',
      'Vencer! Vencer! Furacão até morrer!',
    ],
    bpm: 128,
    melodyHz: [246.94, 293.66, 369.99, 440.0, 369.99, 293.66],
    audioKey: 'athleticopr',
    hasRealRecording: true,
  },
  coritiba: {
    id: 'coritiba',
    category: 'clube',
    title: 'Hino Oficial do Coritiba Foot Ball Club',
    chantName: 'Coxa-Branca · Couto Pereira',
    lyrics: [
      'Lá no alto de tantas glórias brilhastes sempre, o primeiro!',
      'Coritiba, eterno campeão do futebol paranaense!',
    ],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'coritiba',
    hasRealRecording: true,
  },
  fortaleza: {
    id: 'fortaleza',
    category: 'clube',
    title: 'Hino do Fortaleza Esporte Clube (Jackson de Figueiredo)',
    chantName: 'Leão do Pici · Castelão em Festa',
    lyrics: [
      'Fortaleza, clube de glória e tradição! Fortaleza, quantas vezes campeão!',
      'Fortaleza, querido idolatrado, estás sempre guardado dentro do meu coração!',
    ],
    bpm: 128,
    melodyHz: [261.63, 311.13, 392.0, 440.0, 392.0, 349.23, 311.13, 261.63],
    audioKey: 'fortaleza',
    hasRealRecording: true,
  },
  ceara: {
    id: 'ceara',
    category: 'clube',
    title: 'Hino do Ceará Sporting Club (Vozão)',
    chantName: 'Vozão · Nação Alvinegra',
    lyrics: [
      'Teu passado é todo ele uma glória! Teu presente é uma lição de amor!',
      'Ceará, Vozão querido, teu escudo brilha no Brasil inteiro!',
    ],
    bpm: 124,
    melodyHz: [246.94, 293.66, 349.23, 392.0, 349.23, 293.66],
    audioKey: 'ceara',
    hasRealRecording: true,
  },
  sport: {
    id: 'sport',
    category: 'clube',
    title: 'Cazá! Cazá! (Hino do Sport Club do Recife)',
    chantName: 'Leão da Ilha · Ilha do Retiro',
    lyrics: [
      'Pelo Sport tudo! Cazá, cazá, cazá, cazá! A turma é mesmo boa!',
      'É mesmo da fuzarca! Sport, Sport, Sport!',
    ],
    bpm: 132,
    melodyHz: [293.66, 349.23, 392.0, 440.0, 493.88, 440.0, 392.0],
    audioKey: 'sport',
    hasRealRecording: true,
  },
  remo: {
    id: 'remo',
    category: 'clube',
    title: 'Hino Oficial do Clube do Remo (Leão Azul)',
    chantName: 'Fenômeno Azul · Baenão & Mangueirão',
    lyrics: [
      'Clube do Remo, Leão Azul da Amazônia! Orgulho do povo paraense!',
      'Sempre forte nas águas e nos gramados!',
    ],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'remo',
    hasRealRecording: true,
  },
  paysandu: {
    id: 'paysandu',
    category: 'clube',
    title: 'Hino Oficial do Paysandu Sport Club (Papão)',
    chantName: 'Papão da Curuzu · Fiel Bicolor',
    lyrics: [
      'Paysandu, Papão da Curuzu! Tua camisa bicolor orgulha o Norte inteiro!',
    ],
    bpm: 126,
    melodyHz: [261.63, 293.66, 349.23, 440.0, 392.0, 349.23],
    audioKey: 'paysandu',
    hasRealRecording: true,
  },
  chapecoense: {
    id: 'chapecoense',
    category: 'clube',
    title: 'Hino da Associação Chapecoense de Futebol',
    chantName: 'Verdão do Oeste · Arena Condá',
    lyrics: [
      'Ó glorioso verde que se expande entre os estados, és sempre um vencedor!',
      'Vamos, vamos Chape! Eterno orgulho de Santa Catarina!',
    ],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'chapecoense',
    hasRealRecording: true,
  },
  juventude: {
    id: 'juventude',
    category: 'clube',
    title: 'Hino do Esporte Clube Juventude (Papo)',
    chantName: 'Alviverde da Serra · Alfredo Jaconi',
    lyrics: ['Salve o Esporte Clube Juventude, orgulho de Caxias do Sul!'],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
  },
  criciuma: {
    id: 'criciuma',
    category: 'clube',
    title: 'Hino do Criciúma Esporte Clube (Tigre)',
    chantName: 'Tigre Carvoeiro · Heriberto Hülse',
    lyrics: ['Tigre forte e aguerrido, Criciúma campeão!'],
    bpm: 124,
    melodyHz: [293.66, 349.23, 440.0, 493.88, 440.0],
    audioKey: 'criciuma',
    hasRealRecording: true,
  },
  goias: {
    id: 'goias',
    category: 'clube',
    title: 'Hino do Goiás Esporte Clube (Esmeraldino)',
    chantName: 'Esmeraldino · Serrinha',
    lyrics: ['Avante Goiás Esporte Clube, maior campeão do Centro-Oeste!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'goias',
    hasRealRecording: true,
  },
  bragantino: {
    id: 'bragantino',
    category: 'clube',
    title: 'Hino do Bragantino (Massa Bruta)',
    chantName: 'Massa Bruta · Nabi Abi Chedid',
    lyrics: ['Bragantino, Massa Bruta de Bragança Paulista! Força e raça no interior!'],
    bpm: 126,
    melodyHz: [261.63, 311.13, 392.0, 440.0, 392.0],
    audioKey: 'bragantino',
    hasRealRecording: true,
  },
  mirassol: {
    id: 'mirassol',
    category: 'clube',
    title: 'Hino Oficial do Mirassol Futebol Clube',
    chantName: 'Leão da Alta Araraquarense · Maião',
    lyrics: ['Mirassol, Leão guerreiro! Brilhando na elite do futebol brasileiro!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'mirassol',
    hasRealRecording: true,
  },
  nautico: {
    id: 'nautico',
    category: 'clube',
    title: 'Hino do Clube Náutico Capibaribe (Timbu)',
    chantName: 'Timbu · Estádio dos Aflitos',
    lyrics: ['Náutico, tua bandeira alvirrubra é orgulho dos Aflitos!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'nautico',
    hasRealRecording: true,
  },
  santacruz: {
    id: 'santacruz',
    category: 'clube',
    title: 'Hino do Santa Cruz Futebol Clube (O Mais Querido)',
    chantName: 'Cobra Coral · Arruda Lotado',
    lyrics: ['Santa Cruz, clube das multidões! Tricolor do Arruda!'],
    bpm: 126,
    melodyHz: [246.94, 293.66, 369.99, 440.0, 369.99],
    audioKey: 'santacruz',
    hasRealRecording: true,
  },
  pontepreta: {
    id: 'pontepreta',
    category: 'clube',
    title: 'Hino da Associação Atlética Ponte Preta (Macaca)',
    chantName: 'Macaca Querida · Moisés Lucarelli',
    lyrics: ['Estandarte de glórias mil! Ponte Preta, o clube mais antigo em atividade!'],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'pontepreta',
    hasRealRecording: true,
  },
  guarani: {
    id: 'guarani',
    category: 'clube',
    title: 'Hino do Guarani Futebol Clube (Bugre)',
    chantName: 'Bugre Campineiro · Brinco de Ouro',
    lyrics: ['Avante, meu Guarani! Campeão Brasileiro com orgulho campineiro!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'guarani',
    hasRealRecording: true,
  },
  portuguesa: {
    id: 'portuguesa',
    category: 'clube',
    title: 'Hino da Associação Portuguesa de Desportos (Lusa)',
    chantName: 'Lusa do Canindé · Rubro-Verde',
    lyrics: ['Portuguesa querida do Canindé, nossa paixão rubro-verde!'],
    bpm: 122,
    melodyHz: [261.63, 311.13, 392.0, 440.0, 392.0],
    audioKey: 'portuguesa',
    hasRealRecording: true,
  },
  americamg: {
    id: 'americamg',
    category: 'clube',
    title: 'Hino do América Futebol Clube (Coelho)',
    chantName: 'Coelho · Arena Independência',
    lyrics: ['Salve o América, decacampeão mineiro de coração alviverde!'],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'americamg',
    hasRealRecording: true,
  },
  atleticogo: {
    id: 'atleticogo',
    category: 'clube',
    title: 'Hino do Atlético Clube Goianiense (Dragão)',
    chantName: 'Dragão Campineiro · Antônio Accioly',
    lyrics: ['Atlético Goianiense, Dragão de coração e glória em Goiás!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'atleticogo',
    hasRealRecording: true,
  },
  vilanovago: {
    id: 'vilanovago',
    category: 'clube',
    title: 'Hino do Vila Nova Futebol Clube (Tigrão)',
    chantName: 'Tigrão do OBA · Nação Colorada',
    lyrics: ['Vila Nova, paixão do povo goiano! Tigre guerreiro!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'vilanovago',
    hasRealRecording: true,
  },
  crb: {
    id: 'crb',
    category: 'clube',
    title: 'Hino do Clube de Regatas Brasil (Galo da Praia)',
    chantName: 'Galo de Campina · Rei Pelé',
    lyrics: ['CRB, Galo da Praia, orgulho alagoano de raça e tradição!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'crb',
    hasRealRecording: true,
  },
  csa: {
    id: 'csa',
    category: 'clube',
    title: 'Hino do Centro Sportivo Alagoano (Azulão)',
    chantName: 'Azulão do Mutange · Maior de Alagoas',
    lyrics: ['CSA, azul e branco no coração da nação alagoana!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'csa',
    hasRealRecording: true,
  },
  avai: {
    id: 'avai',
    category: 'clube',
    title: 'Hino do Avaí Futebol Clube (Leão da Ilha)',
    chantName: 'Leão da Ilha · Ressacada',
    lyrics: ['Na Ilha de Santa Catarina, Avaí meu coração!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'avai',
    hasRealRecording: true,
  },
  figueirense: {
    id: 'figueirense',
    category: 'clube',
    title: 'Hino do Figueirense Futebol Clube (Furacão do Estreito)',
    chantName: 'Furacão do Estreito · Orlando Scarpelli',
    lyrics: ['Figueira querida, paixão alvinegra de Florianópolis!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'figueirense',
    hasRealRecording: true,
  },
  brusque: {
    id: 'brusque',
    category: 'clube',
    title: 'Hino do Brusque Futebol Clube (Quadricolor)',
    chantName: 'Quadricolor · Augusto Bauer',
    lyrics: ['Brusque guerreiro, tradição do futebol catarinense!'],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'brusque',
    hasRealRecording: true,
  },
  joinville: {
    id: 'joinville',
    category: 'clube',
    title: 'Hino do Joinville Esporte Clube (JEC)',
    chantName: 'Coelho Tricolor · Arena Joinville',
    lyrics: ['Joinville Esporte Clube, força tricolor de Santa Catarina!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'joinville',
    hasRealRecording: true,
  },
  londrina: {
    id: 'londrina',
    category: 'clube',
    title: 'Hino do Londrina Esporte Clube (Tubarão)',
    chantName: 'Tubarão do Norte · Estádio do Café',
    lyrics: ['Londrina Esporte Clube, Tubarão aguerrido do Paraná!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'londrina',
    hasRealRecording: true,
  },
  cuiaba: {
    id: 'cuiaba',
    category: 'clube',
    title: 'Hino do Cuiabá Esporte Clube (Dourado)',
    chantName: 'Dourado · Arena Pantanal',
    lyrics: ['Cuiabá Esporte Clube, Dourado vencedor de Mato Grosso!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'cuiaba',
    hasRealRecording: true,
  },
  abc: {
    id: 'abc',
    category: 'clube',
    title: 'Hino do ABC Futebol Clube (Mais Querido)',
    chantName: 'Frasqueira · Arena das Dunas',
    lyrics: ['ABC, o Mais Querido do Rio Grande do Norte!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'abc',
    hasRealRecording: true,
  },
  americarn: {
    id: 'americarn',
    category: 'clube',
    title: 'Hino do América de Natal (Mecão)',
    chantName: 'Mecão · Arena das Dunas',
    lyrics: ['América de Natal, orgulho rubro-branco potiguar!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'americarn',
    hasRealRecording: true,
  },
  ferroviariasp: {
    id: 'ferroviariasp',
    category: 'clube',
    title: 'Hino da Associação Ferroviária de Esportes',
    chantName: 'Locomotiva Grená · Fonte Luminosa',
    lyrics: ['Ferroviária de Araraquara, tradição grená paulista!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'ferroviariasp',
    hasRealRecording: true,
  },
  voltaredonda: {
    id: 'voltaredonda',
    category: 'clube',
    title: 'Hino do Volta Redonda Futebol Clube (Esquadrão de Aço)',
    chantName: 'Voltaço · Raulino de Oliveira',
    lyrics: ['Volta Redonda, Esquadrão de Aço do Sul Fluminense!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'voltaredonda',
    hasRealRecording: true,
  },
  bangu: {
    id: 'bangu',
    category: 'clube',
    title: 'Hino do Bangu Atlético Clube (Castor)',
    chantName: 'Castor · Moça Bonita',
    lyrics: ['Bangu Atlético Clube, alvirrubro tradicional do Rio!'],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'bangu',
    hasRealRecording: true,
  },
  madureira: {
    id: 'madureira',
    category: 'clube',
    title: 'Hino do Madureira Esporte Clube (Tricolor Suburbano)',
    chantName: 'Tricolor Suburbano · Conselheiro Galvão',
    lyrics: ['Madureira Esporte Clube, orgulho do subúrbio carioca!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'madureira',
    hasRealRecording: true,
  },
  portuguesarj: {
    id: 'portuguesarj',
    category: 'clube',
    title: 'Hino da Associação Atlética Portuguesa (Lusa-RJ)',
    chantName: 'Lusa Carioca · Luso Brasileiro',
    lyrics: ['Portuguesa da Ilha do Governador, garra lusitana!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'portuguesarj',
    hasRealRecording: true,
  },
  sampaiorj: {
    id: 'sampaiorj',
    category: 'clube',
    title: 'Hino do Sampaio Corrêa Futebol e Esporte (Saquarema)',
    chantName: 'Galo da Serra · Lourival Gomes',
    lyrics: ['Sampaio Corrêa de Saquarema, força da Região dos Lagos!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'sampaiorj',
    hasRealRecording: true,
  },
  brasilpelotas: {
    id: 'brasilpelotas',
    category: 'clube',
    title: 'Hino do Grêmio Esportivo Brasil (Xavante)',
    chantName: 'Xavante · Bento Freitas',
    lyrics: ['Brasil de Pelotas, Xavante guerreiro do Rio Grande do Sul!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'brasilpelotas',
    hasRealRecording: true,
  },
  confianca: {
    id: 'confianca',
    category: 'clube',
    title: 'Hino da Associação Desportiva Confiança (Dragão)',
    chantName: 'Dragão do Bairro Industrial · Batistão',
    lyrics: ['Confiança, Dragão azulino de Aracaju!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'confianca',
    hasRealRecording: true,
  },
  sergipe: {
    id: 'sergipe',
    category: 'clube',
    title: 'Hino do Club Sportivo Sergipe (Gipão)',
    chantName: 'Mais Querido · Batistão',
    lyrics: ['Sergipe, Gipão alvirrubro de tradições imortais!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'sergipe',
    hasRealRecording: true,
  },
  itabaiana: {
    id: 'itabaiana',
    category: 'clube',
    title: 'Hino da Associação Olímpica de Itabaiana',
    chantName: 'Tremendão da Serra · Etelvino Mendonça',
    lyrics: ['Itabaiana, Tremendão da Serra sergipano!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'itabaiana',
    hasRealRecording: true,
  },
  campinense: {
    id: 'campinense',
    category: 'clube',
    title: 'Hino do Campinense Clube (Raposa)',
    chantName: 'Raposa Fera · Amigão',
    lyrics: ['Campinense Clube, Raposa campeã da Paraíba!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'campinense',
    hasRealRecording: true,
  },
  centralpe: {
    id: 'centralpe',
    category: 'clube',
    title: 'Hino do Central Sport Club (Patativa)',
    chantName: 'Patativa do Agreste · Lacerdão',
    lyrics: ['Central de Caruaru, paixão alvinegra do Agreste!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'centralpe',
    hasRealRecording: true,
  },
  retro: {
    id: 'retro',
    category: 'clube',
    title: 'Hino do Retrô Futebol Clube Brasil (Fênix)',
    chantName: 'Fênix de Camaragibe · Arena de Pernambuco',
    lyrics: ['Retrô Futebol Clube Brasil, força pernambucana!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'retro',
    hasRealRecording: true,
  },
  interlimeira: {
    id: 'interlimeira',
    category: 'clube',
    title: 'Hino da Associação Atlética Internacional (Limeira)',
    chantName: 'Leão da Paulista · Major Levy Sobrinho',
    lyrics: ['Inter de Limeira, primeira campeã paulista do interior!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'interlimeira',
    hasRealRecording: true,
  },
  brasiliense: {
    id: 'brasiliense',
    category: 'clube',
    title: 'Hino do Brasiliense Futebol Clube (Jacaré)',
    chantName: 'Jacaré do Cerrado · Boca do Jacaré',
    lyrics: ['Brasiliense, Jacaré amarelo e preto do Distrito Federal!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'brasiliense',
    hasRealRecording: true,
  },
  gama: {
    id: 'gama',
    category: 'clube',
    title: 'Hino da Sociedade Esportiva do Gama (Periquito)',
    chantName: 'Ira Gamense · Bezerrão',
    lyrics: ['Sociedade Esportiva do Gama, tradição alviverde candanga!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'gama',
    hasRealRecording: true,
  },
  mixto: {
    id: 'mixto',
    category: 'clube',
    title: 'Hino do Mixto Esporte Clube (Tigre da Vargas)',
    chantName: 'Boca Suja · Arena Pantanal',
    lyrics: ['Mixto Esporte Clube, maior campeão mato-grossense!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'mixto',
    hasRealRecording: true,
  },
  aparecidense: {
    id: 'aparecidense',
    category: 'clube',
    title: 'Hino da Associação Atlética Aparecidense (Camaleão)',
    chantName: 'Camaleão · Annibal Batista',
    lyrics: ['Aparecidense, Camaleão vencedor de Goiás!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'aparecidense',
    hasRealRecording: true,
  },
  anapolis: {
    id: 'anapolis',
    category: 'clube',
    title: 'Hino do Anápolis Futebol Clube (Galo da Comarca)',
    chantName: 'Galo da Comarca · Jonas Duarte',
    lyrics: ['Anápolis Futebol Clube, tricolor goiano!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'anapolis',
    hasRealRecording: true,
  },
  aguiamaraba: {
    id: 'aguiamaraba',
    category: 'clube',
    title: 'Hino do Águia de Marabá Futebol Clube (Azulão)',
    chantName: 'Azulão Marabaense · Zinho Oliveira',
    lyrics: ['Águia de Marabá, força do futebol paraense!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'aguiamaraba',
    hasRealRecording: true,
  },
  tunaluso: {
    id: 'tunaluso',
    category: 'clube',
    title: 'Hino da Tuna Luso Brasileira (Águia do Souza)',
    chantName: 'Águia Guerreira · Souza',
    lyrics: ['Tuna Luso Brasileira, gloriosa campeã nacional!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'tunaluso',
    hasRealRecording: true,
  },
  nacionalam: {
    id: 'nacionalam',
    category: 'clube',
    title: 'Hino do Nacional Futebol Clube (Leão da Vila)',
    chantName: 'Leão da Vila Municipal · Arena da Amazônia',
    lyrics: ['Nacional do Amazonas, maior campeão amazonense!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'nacionalam',
    hasRealRecording: true,
  },
  riverpi: {
    id: 'riverpi',
    category: 'clube',
    title: 'Hino do Ríver Atlético Clube (Galo Carijó)',
    chantName: 'Galo Carijó · Albertão',
    lyrics: ['Ríver do Piauí, Galo Carijó campeão!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'riverpi',
    hasRealRecording: true,
  },
  altos: {
    id: 'altos',
    category: 'clube',
    title: 'Hino da Associação Atlética de Altos (Jacaré)',
    chantName: 'Jacaré Piauiense · Lindolfo Monteiro',
    lyrics: ['Altos do Piauí, garra alviverde nordestina!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'altos',
    hasRealRecording: true,
  },
  maranhao: {
    id: 'maranhao',
    category: 'clube',
    title: 'Hino do Maranhão Atlético Clube (Quadricolor)',
    chantName: 'Bode Gregório · Castelão',
    lyrics: ['Maranhão Atlético Clube, tradição quadricolor!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'maranhao',
    hasRealRecording: true,
  },
  potiguar: {
    id: 'potiguar',
    category: 'clube',
    title: 'Hino da Associação Cultural e Desportiva Potiguar',
    chantName: 'Time Macho de Mossoró · Nogueirão',
    lyrics: ['Potiguar de Mossoró, força alvirrubra do Oeste potiguar!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'potiguar',
    hasRealRecording: true,
  },
  santacruzrn: {
    id: 'santacruzrn',
    category: 'clube',
    title: 'Hino do Santa Cruz Futebol Clube (Natal)',
    chantName: 'Tricolor de Natal · Frasqueirão',
    lyrics: ['Santa Cruz de Natal, orgulho tricolor do Rio Grande do Norte!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'santacruzrn',
    hasRealRecording: true,
  },
  iguatu: {
    id: 'iguatu',
    category: 'clube',
    title: 'Hino da Associação Desportiva Iguatu (Azulão)',
    chantName: 'Azulão Centro-Sul · Morenão',
    lyrics: ['Iguatu, força azulina do interior cearense!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'iguatu',
    hasRealRecording: true,
  },
  pousoalegre: {
    id: 'pousoalegre',
    category: 'clube',
    title: 'Hino do Pouso Alegre Futebol Clube (Dragão do Mandu)',
    chantName: 'Pousão · Manduzão',
    lyrics: ['Pouso Alegre, Dragão do Sul de Minas Gerais!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'pousoalegre',
    hasRealRecording: true,
  },
  riobrancoac: {
    id: 'riobrancoac',
    category: 'clube',
    title: 'Hino do Rio Branco Football Club (Estrelão)',
    chantName: 'Estrelão Acreano · Arena da Floresta',
    lyrics: ['Rio Branco do Acre, maior campeão da floresta!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'riobrancoac',
    hasRealRecording: true,
  },
  independenciaac: {
    id: 'independenciaac',
    category: 'clube',
    title: 'Hino do Independência Futebol Clube (Tricolor Acreano)',
    chantName: 'Tricolor Acreano · Arena da Floresta',
    lyrics: ['Independência do Acre, tradição tricolor acreana!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'independenciaac',
    hasRealRecording: true,
  },
  humaita: {
    id: 'humaita',
    category: 'clube',
    title: 'Hino do Sport Clube Humaitá (Tourão de Porto Acre)',
    chantName: 'Tourão · Arena da Floresta',
    lyrics: ['Humaitá, força jovem do futebol acreano!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'humaita',
    hasRealRecording: true,
  },
  vilhenense: {
    id: 'vilhenense',
    category: 'clube',
    title: 'Hino do Vilhenense Esportivo Clube (Leão do Norte)',
    chantName: 'Leão de Vilhena · Portal da Amazônia',
    lyrics: ['Vilhenense, orgulho esportivo de Rondônia!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'vilhenense',
    hasRealRecording: true,
  },

  // ==================== HINOS OFICIAIS DE CLUBES DO MUNDO ====================
  realmadrid: {
    id: 'realmadrid',
    category: 'clube',
    title: 'Hala Madrid ...y nada más (Hino Oficial Real Madrid)',
    subtitle: 'Espanha · Real Madrid CF · Santiago Bernabéu',
    chantName: '¡Hala Madrid! · La Décima & Rey de Europa',
    lyrics: [
      'Historia que tú hiciste, historia por hacer!',
      '¡Hala Madrid! ¡Hala Madrid! Y nada más!',
    ],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0],
    audioKey: 'realmadrid',
    hasRealRecording: true,
  },
  barcelona: {
    id: 'barcelona',
    category: 'clube',
    title: 'Cant del Barça (Hino Oficial FC Barcelona)',
    subtitle: 'Espanha · Camp Nou · Més que un club',
    chantName: 'Blaugrana al vent · Camp Nou',
    lyrics: [
      'Tot el camp és un clam, som la gent blaugrana!',
      'Tant se val d’on venim, si del sud o del nord! Barça, Barça, Baaaarça!',
    ],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'barcelona',
    hasRealRecording: true,
  },
  atleticomadrid: {
    id: 'atleticomadrid',
    category: 'clube',
    title: 'Himno del Atlético de Madrid',
    subtitle: 'Espanha · Colchoneros · Metropolitano',
    chantName: 'Atleti, Atleti, Atlético de Madrid!',
    lyrics: ['¡Atleti, Atleti, Atlético de Madrid! Jugando, ganando, peleas como el mejor!'],
    bpm: 124,
    melodyHz: [261.63, 293.66, 349.23, 440.0, 392.0, 349.23],
    audioKey: 'atleticomadrid',
    hasRealRecording: true,
  },
  liverpool: {
    id: 'liverpool',
    category: 'clube',
    title: "You'll Never Walk Alone (Hino Oficial Liverpool FC)",
    subtitle: 'Inglaterra · Gerry & The Pacemakers · The Kop, Anfield',
    chantName: 'Anfield · You’ll Never Walk Alone',
    lyrics: [
      'Walk on, walk on, with hope in your heart, and you’ll never walk alone!',
    ],
    bpm: 86,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63],
    audioKey: 'liverpool',
    hasRealRecording: true,
  },
  mancity: {
    id: 'mancity',
    category: 'clube',
    title: 'Blue Moon (Hino do Manchester City)',
    subtitle: 'Inglaterra · Etihad Stadium · Cityzens',
    chantName: 'Etihad · Blue Moon You Saw Me Standing Alone',
    lyrics: ['Blue moon, you saw me standing alone, without a dream in my heart!'],
    bpm: 108,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'mancity',
    hasRealRecording: true,
  },
  manutd: {
    id: 'manutd',
    category: 'clube',
    title: 'Glory, Glory Man United',
    subtitle: 'Inglaterra · Old Trafford · Theatre of Dreams',
    chantName: 'Red Devils · Old Trafford',
    lyrics: ['Glory, glory Man United, as the Reds go marching on, on, on!'],
    bpm: 120,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'manutd',
    hasRealRecording: true,
  },
  chelsea: {
    id: 'chelsea',
    category: 'clube',
    title: 'Blue is the Colour (Hino Oficial Chelsea FC)',
    subtitle: 'Inglaterra · Stamford Bridge · Londres',
    chantName: 'The Blues · Stamford Bridge',
    lyrics: ['Blue is the colour, football is the game, we’re all together and winning is our aim!'],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'chelsea',
    hasRealRecording: true,
  },
  arsenal: {
    id: 'arsenal',
    category: 'clube',
    title: 'North London Forever (Hino do Arsenal)',
    subtitle: 'Inglaterra · Emirates Stadium · Gunners',
    chantName: 'North London Forever · Emirates Stadium',
    lyrics: ['North London forever, whatever the weather, these streets are our own!'],
    bpm: 104,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'arsenal',
    hasRealRecording: true,
  },
  tottenham: {
    id: 'tottenham',
    category: 'clube',
    title: 'When the Spurs Go Marching In',
    subtitle: 'Inglaterra · Tottenham Hotspur Stadium',
    chantName: 'Oh When the Spurs Go Marching In!',
    lyrics: ['Oh when the Spurs go marching in, oh I want to be in that number!'],
    bpm: 118,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'tottenham',
    hasRealRecording: true,
  },
  bayern: {
    id: 'bayern',
    category: 'clube',
    title: 'Stern des Südens (Hino Oficial FC Bayern)',
    subtitle: 'Alemanha · Allianz Arena · Munique',
    chantName: 'Mia San Mia · Stern des Südens',
    lyrics: ['FC Bayern, Stern des Südens, du wirst niemals untergehn!'],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'bayern',
    hasRealRecording: true,
  },
  dortmund: {
    id: 'dortmund',
    category: 'clube',
    title: 'Heja BVB (Hino do Borussia Dortmund)',
    subtitle: 'Alemanha · Signal Iduna Park · Muralha Amarela',
    chantName: 'Gelbe Wand · Heja BVB!',
    lyrics: ['Heja BVB, heja BVB, heja, heja, heja BVB!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'dortmund',
    hasRealRecording: true,
  },
  psg: {
    id: 'psg',
    category: 'clube',
    title: 'Allez Paris Saint-Germain (Hino Oficial PSG)',
    subtitle: 'França · Parc des Princes · Paris',
    chantName: 'Ici c’est Paris · Parc des Princes',
    lyrics: ['Allez Paris Saint-Germain! Les Rouge et Bleu!'],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'psg',
    hasRealRecording: true,
  },
  juventus: {
    id: 'juventus',
    category: 'clube',
    title: 'Juve (Storia di un Grande Amore)',
    subtitle: 'Itália · Juventus FC · Allianz Stadium',
    chantName: 'Fino alla Fine · Forza Juventus!',
    lyrics: ['Juve, storia di un grande amore! Bianco che abbraccia il nero!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'juventus',
    hasRealRecording: true,
  },
  acmilan: {
    id: 'acmilan',
    category: 'clube',
    title: 'Milan, Milan (Inno Ufficiale AC Milan)',
    subtitle: 'Itália · San Siro · Curva Sud',
    chantName: 'Forza Milan · San Siro',
    lyrics: ['Milan, Milan, solo con te! Milan, Milan, sempre per te!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'acmilan',
    hasRealRecording: true,
  },
  intermilan: {
    id: 'intermilan',
    category: 'clube',
    title: 'Pazza Inter Amala (Inno Inter de Milão)',
    subtitle: 'Itália · Giuseppe Meazza · Nerazzurri',
    chantName: 'Pazza Inter! Amala!',
    lyrics: ['Sai che c’è un solo grande amore, pazza Inter amala!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'intermilan',
    hasRealRecording: true,
  },
  roma: {
    id: 'roma',
    category: 'clube',
    title: 'Roma, Roma, Roma (Antonello Venditti)',
    subtitle: 'Itália · AS Roma · Stadio Olimpico',
    chantName: 'Daje Roma · Curva Sud Olimpico',
    lyrics: ['Roma, Roma, Roma, core de sta città!'],
    bpm: 108,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'roma',
    hasRealRecording: true,
  },
  napoli: {
    id: 'napoli',
    category: 'clube',
    title: "'O Surdato 'Nnammurato (Hino SSC Napoli)",
    subtitle: 'Itália · Stadio Diego Armando Maradona',
    chantName: 'Forza Napoli Sempre · Curva A & B',
    lyrics: ['Oje vita, oje vita mia, oje core ’e chistu core!'],
    bpm: 122,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'napoli',
    hasRealRecording: true,
  },
  benfica: {
    id: 'benfica',
    category: 'clube',
    title: 'Ser Benfiquista (Hino Oficial SL Benfica)',
    subtitle: 'Portugal · Estádio da Luz · Lisboa',
    chantName: 'E Pluribus Unum · Estádio da Luz',
    lyrics: ['Sou do Benfica e isso me envaidece! Tenho a genica que a qualquer engrandece!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'benfica',
    hasRealRecording: true,
  },
  porto: {
    id: 'porto',
    category: 'clube',
    title: 'Hino do FC Porto (Filhos do Dragão)',
    subtitle: 'Portugal · Estádio do Dragão · Porto',
    chantName: 'Força Porto · Estádio do Dragão',
    lyrics: ['Oh meu Porto, onde a eterna mocidade diz à gente o que é ser nobre e leal!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'porto',
    hasRealRecording: true,
  },
  sporting: {
    id: 'sporting',
    category: 'clube',
    title: 'A Marcha do Sporting (Maria José Valério)',
    subtitle: 'Portugal · Estádio José Alvalade · Leões',
    chantName: 'O Mundo Sabe Que · Sporting CP',
    lyrics: ['Vamos lá cantar, todos à porfia, viva o nosso clube com alegria!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'sporting',
    hasRealRecording: true,
  },
  ajax: {
    id: 'ajax',
    category: 'clube',
    title: 'Bloed, Zweet en Tranen (Ajax Amsterdam)',
    subtitle: 'Países Baixos · Johan Cruijff ArenA · F-Side',
    chantName: 'Wij Zijn Ajax! · Amsterdam',
    lyrics: ['Bloed, zweet en tranen! Ajax Amsterdam!'],
    bpm: 112,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'ajax',
    hasRealRecording: true,
  },
  celtic: {
    id: 'celtic',
    category: 'clube',
    title: "You'll Never Walk Alone (Celtic Park)",
    subtitle: 'Escócia · Celtic FC · Glasgow',
    chantName: 'Paradise · Hail, Hail, the Celts Are Here!',
    lyrics: ['Walk on, walk on, with hope in your heart at Celtic Park!'],
    bpm: 88,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'celtic',
    hasRealRecording: true,
  },
  galatasaray: {
    id: 'galatasaray',
    category: 'clube',
    title: 'Galatasaray Marşı (Cimbom Anthem)',
    subtitle: 'Turquia · RAMS Park · Istambul',
    chantName: 'UltrAslan · Cim Bom Bom!',
    lyrics: ['Re re re, ra ra ra! Galatasaray Galatasaray Cim Bom Bom!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'galatasaray',
    hasRealRecording: true,
  },
  fenerbahce: {
    id: 'fenerbahce',
    category: 'clube',
    title: 'Fenerbahçe Marşı (100. Yıl & Kıraç)',
    subtitle: 'Turquia · Şükrü Saracoğlu · Istambul',
    chantName: 'Sarı Lacivert · Kadıköy',
    lyrics: ['Mazinde bir tarih yatar, yaşa Fenerbahçe!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'fenerbahce',
    hasRealRecording: true,
  },
  besiktas: {
    id: 'besiktas',
    category: 'clube',
    title: 'Beşiktaş Marşı (Kara Kartal)',
    subtitle: 'Turquia · Tüpraş Stadyumu · Çarşı',
    chantName: 'Kara Kartal · Dolmabahçe',
    lyrics: ['Gücüne güç katmaya geldik, formanda ter olmaya geldik Beşiktaş!'],
    bpm: 124,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'besiktas',
    hasRealRecording: true,
  },
  bocajuniors: {
    id: 'bocajuniors',
    category: 'clube',
    title: 'Boca, Mi Buen Amigo (Hino La Bombonera)',
    subtitle: 'Argentina · CA Boca Juniors · La 12',
    chantName: 'La Bombonera Treme · ¡Dale Bo!',
    lyrics: ['Boca, mi buen amigo, esta campaña volveremo’ a estar contigo!'],
    bpm: 128,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'bocajuniors',
    hasRealRecording: true,
  },
  riverplate: {
    id: 'riverplate',
    category: 'clube',
    title: 'Himno del Club Atlético River Plate',
    subtitle: 'Argentina · Mâs Monumental · Los Millonarios',
    chantName: '¡Vamos River! · Monumental de Núñez',
    lyrics: ['River, mi buen amigo! El Más Grande sigue lejos!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'riverplate',
    hasRealRecording: true,
  },
  penarol: {
    id: 'penarol',
    category: 'clube',
    title: 'El Himno de Peñarol (Alejandro Balbis)',
    subtitle: 'Uruguai · Campeón del Siglo · Montevidéu',
    chantName: '¡Carbonero Campeón! · Montevidéu',
    lyrics: ['Peñarol, Peñarol, ¡gloria y pasión del pueblo uruguayo!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'penarol',
    hasRealRecording: true,
  },
  colocolo: {
    id: 'colocolo',
    category: 'clube',
    title: 'Himno de Colo-Colo (Sonora Palacios)',
    subtitle: 'Chile · Estadio Monumental · Santiago',
    chantName: '¡Vamos Cacique! · Garra Blanca',
    lyrics: ['Cantemos todos de Arica a Magallanes, por Colo-Colo ejemplo de valor!'],
    bpm: 128,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'colocolo',
    hasRealRecording: true,
  },
  atleticonacional: {
    id: 'atleticonacional',
    category: 'clube',
    title: 'Pregón Verde (Himno Atlético Nacional)',
    subtitle: 'Colômbia · Atanasio Girardot · Medellín',
    chantName: 'Los del Sur · Verdolaga Rey de Copas',
    lyrics: ['Vamos todos juntos, la hinchada y los jugadores, a triunfar Atlético Nacional!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'atleticonacional',
    hasRealRecording: true,
  },
  america_mex: {
    id: 'america_mex',
    category: 'clube',
    title: 'Himno Oficial del Club América (Águilas)',
    subtitle: 'México · Estádio Azteca · Cidade do México',
    chantName: '¡Ódiame Más! · Águilas del América',
    lyrics: ['Águilas a ganar, el América va a triunfar en el Estadio Azteca!'],
    bpm: 126,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'america_mex',
    hasRealRecording: true,
  },
  alahlisaudi: {
    id: 'alahlisaudi',
    category: 'clube',
    title: 'Official Anthem of Al-Ahli Saudi FC (الملكي)',
    subtitle: 'Arábia Saudita · King Abdullah Sports City · Jidá',
    chantName: 'Al-Malaki · Jidá Pulsando',
    lyrics: ['Lak al-ahd wal-aqd wal-ibtida, ya Ahli al-majd!'],
    bpm: 120,
    melodyHz: [261.63, 329.63, 392.0, 440.0, 392.0],
    audioKey: 'alahlisaudi',
    hasRealRecording: true,
  },
};

export function getClubAnthem(club: Club): ClubAnthem {
  if (club.customAnthem) {
    return {
      id: club.id,
      category: 'clube',
      title: club.customAnthem.title || `Hino Oficial · ${club.name}`,
      subtitle:
        club.customAnthem.subtitle ||
        `${club.city} (${club.countryName ?? club.state}) · ${club.stadium}`,
      chantName: club.customAnthem.chantName || `Nação ${club.shortName} · ${club.stadium}`,
      lyrics:
        club.customAnthem.lyrics.length > 0
          ? club.customAnthem.lyrics
          : buildDefaultCustomClubAnthem({
              name: club.name,
              shortName: club.shortName,
              city: club.city,
              stadium: club.stadium,
            }).lyrics,
      bpm: club.customAnthem.bpm || 118,
      melodyHz:
        club.customAnthem.melodyHz.length > 0
          ? club.customAnthem.melodyHz
          : ANTHEM_STYLE_PRESETS[0].melodyHz,
      preferSynth: true,
      isCustomAnthem: true,
      variants: [
        {
          id: 'narracao',
          label: 'Narração IA',
          kind: 'narracao',
          aiMode: 'narracao',
          description: 'Verso oficial narrado em voz de estádio',
        },
        {
          id: 'rap',
          label: 'Rap Arquibancada',
          kind: 'rap',
          aiMode: 'rap',
          description: 'Versão hip-hop da torcida organizada',
        },
      ],
    };
  }
  if (club.isNationalTeam) {
    if (club.countryCode === 'BRA') return BRAZIL_NATIONAL_ANTHEMS[0];
    const code = (club.countryCode ?? '').toLowerCase();
    const matched = WORLD_NATIONAL_ANTHEMS.find((a) => a.id === `nat_${code}`);
    if (matched) return matched;
    return {
      id: `nat_${code || club.id}`,
      category: 'nacional',
      title: `Hino Nacional · ${club.countryName ?? club.name}`,
      subtitle: `${club.countryName ?? club.name} · Copa do Mundo FIFA`,
      chantName: `${club.name} · ${club.stadium}`,
      lyrics: [
        `Cerimônia Oficial de Abertura — ${club.name} em campo pela Copa do Mundo!`,
        `Todo um país cantando junto com a sua seleção!`,
      ],
      bpm: 112,
      melodyHz: [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63],
      audioKey: `nat_${code || club.id}`,
    };
  }
  if (CLUB_ANTHEMS[club.id]) return CLUB_ANTHEMS[club.id];
  if (club.isWorldClub) {
    return {
      id: club.id,
      category: 'clube',
      title: `Hino Oficial · ${club.name}`,
      subtitle: `${club.city} (${club.countryName ?? club.state}) · ${club.leagueName ?? 'Futebol Mundial'}`,
      chantName: `Torcida do ${club.shortName} · ${club.stadium}`,
      lyrics: [
        `Força ${club.name}! Orgulho de ${club.city} no estádio ${club.stadium}!`,
        `Das arquibancadas para o título continental e mundial!`,
      ],
      bpm: 124,
      melodyHz: [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63],
      audioKey: club.id,
    };
  }
  return {
    id: club.id,
    category: 'clube',
    title: `Hino Oficial · ${club.name}`,
    subtitle: `${club.city} (${club.state})`,
    chantName: `Torcida do ${club.shortName} · ${club.stadium}`,
    lyrics: [
      `Vamos, ${club.name}! Raça, camisa e tradição de ${club.city}!`,
      `Da arquibancada do ${club.stadium} até o título nacional!`,
    ],
    bpm: 124,
    melodyHz: [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63],
    audioKey: club.id,
  };
}

export function getStateAnthem(stateCode: string): ClubAnthem {
  return BRAZIL_STATE_ANTHEMS[stateCode.toUpperCase()] ?? BRAZIL_STATE_ANTHEMS.SP;
}

export interface ClubTorcidaSong {
  id: string;
  title: string;
  lyrics: string;
  bpm: number;
  drumStyle: ChantDrumStyle;
  motif?: ChantMotif;
  situation?: ChantSituation;
  audioKey?: string;
}

export interface ClubTorcidaChant {
  torcidaName: string;
  chantTitle: string;
  lyrics: string;
  bpm: number;
  drumStyle: 'samba_enredo' | 'bumbo_pesado' | 'charanga' | 'batucada_norte';
  audioKey?: string;
  altChants?: ClubTorcidaSong[];
}

export const TORCIDA_ORGANIZADA_CHANTS: Record<string, ClubTorcidaChant> = {
  flamengo: {
    torcidaName: 'Raça Rubro-Negra & Torcida Jovem Fla',
    chantTitle: 'Eu Sempre Te Amarei (Raça, Amor e Paixão)',
    lyrics: 'Acima de tudo Rubro-Negro! Em dezembro de 81, botou os ingleses na roda!',
    bpm: 132,
    drumStyle: 'charanga',
    audioKey: 'chant_flamengo',
    altChants: [
      {
        id: 'fla_2',
        title: 'Taça Rubro-Negra (Canto de Campeão)',
        lyrics: 'Tema-nos quem puder no Maracanã! Dá-lhe, dá-lhe, dá-lhe Mengo!',
        bpm: 130,
        drumStyle: 'charanga',
        audioKey: 'chant_flamengo_2',
      },
      {
        id: 'fla_3',
        title: 'Medley da Torcida Jovem Fla',
        lyrics: 'Uma vez Flamengo, sempre Flamengo! A Nação incendeia o Maracanã!',
        bpm: 134,
        drumStyle: 'samba_enredo',
        audioKey: 'chant_flamengo_3',
      },
    ],
  },
  corinthians: {
    torcidaName: 'Gaviões da Fiel & Camisa 12',
    chantTitle: 'Poropopó! (Vai, Corinthians!)',
    lyrics: 'Poropopó! Pó-pó-pó-pó! Aqui tem um bando de loucos, loucos por ti, Corinthians!',
    bpm: 134,
    drumStyle: 'samba_enredo',
    audioKey: 'chant_corinthians_poropopo',
    altChants: [
      {
        id: 'cor_1',
        title: 'Aqui Tem um Bando de Loucos!',
        lyrics: 'Bando de louco! Louco por ti, Corinthians! Nunca vou te abandonar!',
        bpm: 126,
        drumStyle: 'samba_enredo',
        audioKey: 'chant_corinthians',
      },
      {
        id: 'cor_2',
        title: 'Hino na Voz da Gaviões da Fiel',
        lyrics: 'Todo poderoso Timão! A Fiel canta forte na Neo Química Arena!',
        bpm: 128,
        drumStyle: 'samba_enredo',
        audioKey: 'chant_corinthians_2',
      },
      {
        id: 'cor_3',
        title: 'Quem Viver Verá (Bateria Gaviões)',
        lyrics: 'Salve o Corinthians, o campeão dos campeões na arquibancada de Itaquera!',
        bpm: 132,
        drumStyle: 'samba_enredo',
        audioKey: 'chant_corinthians_3',
      },
      {
        id: 'cor_4',
        title: 'Mundo da Rua (Gaviões da Fiel)',
        lyrics: 'É o Coringão que vem da alma e do povo brasileiro!',
        bpm: 130,
        drumStyle: 'samba_enredo',
        audioKey: 'chant_corinthians_4',
      },
    ],
  },
  palmeiras: {
    torcidaName: 'Mancha Alviverde',
    chantTitle: 'Mancha Verde! Dá-lhe Porco!',
    lyrics: 'Ô meu Palmeiras! Minha fé, religião! Dá-lhe Porco olê olê!',
    bpm: 128,
    drumStyle: 'bumbo_pesado',
    audioKey: 'chant_palmeiras',
    altChants: [
      {
        id: 'pal_2',
        title: 'Minha Fé, Religião (Allianz Parque)',
        lyrics: 'Porco da minha vida! A Academia joga pra vencer!',
        bpm: 126,
        drumStyle: 'bumbo_pesado',
        audioKey: 'chant_palmeiras_2',
      },
      {
        id: 'pal_3',
        title: 'Porco da Minha Vida!',
        lyrics: 'Avanti Palestra! O maior campeão do Brasil canta alto!',
        bpm: 128,
        drumStyle: 'bumbo_pesado',
        audioKey: 'chant_palmeiras_3',
      },
      {
        id: 'pal_4',
        title: 'Sou Palmeiras, Mancha Verde!',
        lyrics: 'Quando surge o Alviverde imponente no gramado em que a luta o aguarda!',
        bpm: 126,
        drumStyle: 'samba_enredo',
        audioKey: 'chant_palmeiras_4',
      },
    ],
  },
  saopaulo: {
    torcidaName: 'Torcida Independente & Dragões da Real',
    chantTitle: 'Domingo Eu Vou Lá no Morumbi!',
    lyrics: 'Como eu te amo Tricolor! O Tricolor Paulista chegou pra ser campeão!',
    bpm: 128,
    drumStyle: 'samba_enredo',
    audioKey: 'chant_saopaulo',
    altChants: [
      {
        id: 'sp_2',
        title: 'São Paulo! Clube Bem Amado!',
        lyrics: 'Vamos São Paulo, vamos ser campeão no MorumBIS!',
        bpm: 126,
        drumStyle: 'samba_enredo',
        audioKey: 'chant_saopaulo_2',
      },
      {
        id: 'sp_3',
        title: 'Canto do Atacante Tricolor',
        lyrics: 'O Soberano vai pra cima! A Torcida Independente empurra!',
        bpm: 128,
        drumStyle: 'samba_enredo',
        audioKey: 'chant_saopaulo_3',
      },
      {
        id: 'sp_4',
        title: 'A Cidade É Nossa (Torcida Independente)',
        lyrics: 'Entre os grandes és o primeiro! Vamos Tricolor!',
        bpm: 130,
        drumStyle: 'bumbo_pesado',
        audioKey: 'chant_saopaulo_4',
      },
    ],
  },
  santos: {
    torcidaName: 'Torcida Jovem do Santos',
    chantTitle: 'Leão do Mar na Vila Belmiro!',
    lyrics: 'Sou Alvinegro da Vila Belmiro! Vai pra cima deles, Peixe!',
    bpm: 130,
    drumStyle: 'charanga',
    audioKey: 'chant_santos',
    altChants: [
      {
        id: 'san_2',
        title: 'A Maré Tá Cheia (Vila Belmiro)',
        lyrics: 'Vai pra cima deles, Peixe! A maré subiu e a Vila vai tremer!',
        bpm: 132,
        drumStyle: 'charanga',
        audioKey: 'chant_santos_2',
      },
      {
        id: 'san_3',
        title: 'Daleô Daleô Santos Meu Amor!',
        lyrics: 'Nascer, viver e no Santos morrer é um orgulho que nem todos podem ter!',
        bpm: 130,
        drumStyle: 'charanga',
        audioKey: 'chant_santos_3',
      },
    ],
  },
  pontepreta: {
    torcidaName: 'Torcida Jovem da Ponte & Serponte',
    chantTitle: 'Hino da Torcida Jovem da Ponte Preta',
    lyrics: 'Ponte Preta, o primeiro time do Brasil! O Majestoso vai tremer!',
    bpm: 128,
    drumStyle: 'samba_enredo',
    audioKey: 'chant_pontepreta',
  },
  guarani: {
    torcidaName: 'Fúria Independente',
    chantTitle: 'Dá-lhe Bugre Campeão!',
    lyrics: 'Avante Bugre Campineiro, o Brinco de Ouro é nossa casa!',
    bpm: 126,
    drumStyle: 'bumbo_pesado',
  },
  botafogo: {
    torcidaName: 'Fúria Jovem do Botafogo & Loucos pelo Botafogo',
    chantTitle: 'Grito de Guerra Fúria Jovem!',
    lyrics: 'Ninguém cala esse nosso amor! Fogo olê olê olê!',
    bpm: 130,
    drumStyle: 'charanga',
    audioKey: 'chant_botafogo',
    altChants: [
      {
        id: 'bot_2',
        title: 'Fogo Olê Olê Olê!',
        lyrics: 'Estrela Solitária! Vamos meu Fogão no Nilton Santos!',
        bpm: 132,
        drumStyle: 'charanga',
        audioKey: 'chant_botafogo_2',
      },
      {
        id: 'bot_3',
        title: 'Fogo Eu Te Amo!',
        lyrics: 'O Glorioso joga com a alma alvinegra em cada dividida!',
        bpm: 128,
        drumStyle: 'charanga',
        audioKey: 'chant_botafogo_3',
      },
    ],
  },
  fluminense: {
    torcidaName: 'Young Flu & Bravo 52',
    chantTitle: 'Tá Começando! Nense no Maraca!',
    lyrics: 'Sou Tricolor de coração! Pó de Arroz faz a festa nas Laranjeiras!',
    bpm: 128,
    drumStyle: 'samba_enredo',
    audioKey: 'chant_fluminense',
    altChants: [
      {
        id: 'flu_2',
        title: 'Canto Popular do Fluminense',
        lyrics: 'Vence o Fluminense! A armadura tricolor brilha no gramado!',
        bpm: 126,
        drumStyle: 'samba_enredo',
        audioKey: 'chant_fluminense_2',
      },
    ],
  },
  vasco: {
    torcidaName: 'Força Jovem do Vasco',
    chantTitle: 'Casaca! Olha o Vascão de Novo!',
    lyrics: 'A barreira vai virar baile! Camisas Negras na Colina Histórica!',
    bpm: 130,
    drumStyle: 'bumbo_pesado',
    audioKey: 'chant_vasco',
    altChants: [
      {
        id: 'vas_2',
        title: 'Uh! Vai Perder! (São Januário)',
        lyrics: 'O sentimento não pode parar! Vamos Gigante da Colina!',
        bpm: 132,
        drumStyle: 'bumbo_pesado',
        audioKey: 'chant_vasco_2',
      },
      {
        id: 'vas_3',
        title: 'Sou Eu da Força Jovem!',
        lyrics: 'Do Rio ao Brasil inteiro, a Cruz de Malta não desiste jamais!',
        bpm: 128,
        drumStyle: 'samba_enredo',
        audioKey: 'chant_vasco_3',
      },
    ],
  },
  gremio: {
    torcidaName: 'Geral do Grêmio',
    chantTitle: 'Venho do Bairro da Azenha!',
    lyrics: 'Com o Grêmio onde o Grêmio estiver! Avalanche tricolor na Arena!',
    bpm: 124,
    drumStyle: 'bumbo_pesado',
    audioKey: 'chant_gremio',
    altChants: [
      {
        id: 'gre_2',
        title: 'Grêmio É Minha Alegria',
        lyrics: 'Até a pé nós iremos para o que der e vier!',
        bpm: 126,
        drumStyle: 'bumbo_pesado',
        audioKey: 'chant_gremio_2',
      },
      {
        id: 'gre_3',
        title: 'Eu Sou Geral do Grêmio',
        lyrics: 'Imortal Tricolor! O alento não para os 90 minutos!',
        bpm: 124,
        drumStyle: 'bumbo_pesado',
        audioKey: 'chant_gremio_3',
      },
    ],
  },
  internacional: {
    torcidaName: 'Guarda Popular',
    chantTitle: 'Camisa Vermelha (Guarda Popular)',
    lyrics: 'Colorado de coração! Nação Vermelha empurra o Inter no Beira-Rio!',
    bpm: 124,
    drumStyle: 'bumbo_pesado',
    audioKey: 'chant_internacional',
    altChants: [
      {
        id: 'int_2',
        title: 'Inter Minha Vida',
        lyrics: 'Vamo vamo Inter! Minha maior paixão no Gigante da Beira-Rio!',
        bpm: 126,
        drumStyle: 'bumbo_pesado',
        audioKey: 'chant_internacional_2',
      },
      {
        id: 'int_3',
        title: 'Hino na Voz da Guarda Popular',
        lyrics: 'Glória do desporto nacional! O Clube do Povo avança!',
        bpm: 124,
        drumStyle: 'charanga',
        audioKey: 'chant_internacional_3',
      },
    ],
  },
  atleticomg: {
    torcidaName: 'Galoucura',
    chantTitle: 'Domingo Eu Vou ao Mineirão! Galo Doido!',
    lyrics: 'Eu acredito! Massa do Galo faz a Arena MRV tremer!',
    bpm: 128,
    drumStyle: 'bumbo_pesado',
    audioKey: 'chant_atleticomg',
    altChants: [
      {
        id: 'cam_2',
        title: 'Sou Eu da Galoucura!',
        lyrics: 'Galo forte e vingador! A Massa não para de empurrar!',
        bpm: 130,
        drumStyle: 'bumbo_pesado',
        audioKey: 'chant_atleticomg_2',
      },
      {
        id: 'cam_3',
        title: 'Galoucura É Rei!',
        lyrics: 'Clube Atlético Mineiro, uma vez até morrer!',
        bpm: 128,
        drumStyle: 'charanga',
        audioKey: 'chant_atleticomg_3',
      },
    ],
  },
  cruzeiro: {
    torcidaName: 'Máfia Azul & Pavilhão Independente',
    chantTitle: 'A Máfia Vem! Nós Somos Loucos Pelo Cruzeiro!',
    lyrics: 'Zeroooo! A China Azul canta alto no Mineirão!',
    bpm: 128,
    drumStyle: 'samba_enredo',
    audioKey: 'chant_cruzeiro',
    altChants: [
      {
        id: 'cru_2',
        title: 'Sou Eu da Máfia Azul Sou Eu!',
        lyrics: 'Cabuloso! Cinco estrelas que brilham no céu de Minas!',
        bpm: 130,
        drumStyle: 'samba_enredo',
        audioKey: 'chant_cruzeiro_2',
      },
      {
        id: 'cru_3',
        title: 'Cru-zei-ro! (Grito da China Azul)',
        lyrics: 'Existe um grande clube na cidade que mora dentro do meu coração!',
        bpm: 128,
        drumStyle: 'bumbo_pesado',
        audioKey: 'chant_cruzeiro_3',
      },
    ],
  },
  bahia: {
    torcidaName: 'Bamor & Povão Tricolor',
    chantTitle: 'O Bahia É o Mundo! BBMP!',
    lyrics: 'Ninguém vence a vibração da Fonte Nova! Bora Bahêa Minha Porreta!',
    bpm: 134,
    drumStyle: 'batucada_norte',
    audioKey: 'chant_bahia',
    altChants: [
      {
        id: 'bah_2',
        title: 'Bamor na Fonte Nova',
        lyrics: 'Somos da Turma Tricolor, somos a voz do campeão!',
        bpm: 132,
        drumStyle: 'batucada_norte',
        audioKey: 'chant_bahia_2',
      },
    ],
  },
  vitoria: {
    torcidaName: 'Os Imbatíveis',
    chantTitle: 'Sou Vitória, Rubro-Negro!',
    lyrics: 'Toca o tambor do Barradão! Leão da Barra é raça!',
    bpm: 132,
    drumStyle: 'batucada_norte',
    audioKey: 'chant_vitoria',
    altChants: [
      {
        id: 'vit_2',
        title: 'Vitória Eu Sou Louco por Você!',
        lyrics: 'Leão da Barra imbatível empurrado pela arquibancada!',
        bpm: 134,
        drumStyle: 'batucada_norte',
        audioKey: 'chant_vitoria_2',
      },
    ],
  },
  fortaleza: {
    torcidaName: 'Leões da TUF & JGT',
    chantTitle: 'Fortaleza Eterno Amor (TUF)',
    lyrics: 'Fortaleza, Leão do Pici! O Castelão inteiro em uma só voz!',
    bpm: 132,
    drumStyle: 'batucada_norte',
    audioKey: 'chant_fortaleza',
    altChants: [
      {
        id: 'for_2',
        title: 'Fortaleza Com Amor (Mosaico do Castelão)',
        lyrics: 'Tricolor de Aço! Raça, tradição e festa na arquibancada!',
        bpm: 130,
        drumStyle: 'batucada_norte',
        audioKey: 'chant_fortaleza_2',
      },
      {
        id: 'for_3',
        title: 'Fortaleza Sempre Vou Te Amar',
        lyrics: 'Laion em campo com o apoio da maior do Ceará!',
        bpm: 132,
        drumStyle: 'batucada_norte',
        audioKey: 'chant_fortaleza_3',
      },
    ],
  },
  ceara: {
    torcidaName: 'Cearamor',
    chantTitle: 'Vai Rolar a Festa! Cearamor!',
    lyrics: 'Vamo Vozão! Torcida Alvinegra incendeia o Castelão!',
    bpm: 132,
    drumStyle: 'batucada_norte',
    audioKey: 'chant_ceara',
    altChants: [
      {
        id: 'cea_2',
        title: 'Ala Jovem da Cearamor',
        lyrics: 'Bora Vozão! O Mais Querido não anda sozinho!',
        bpm: 130,
        drumStyle: 'batucada_norte',
        audioKey: 'chant_ceara_2',
      },
    ],
  },
  sport: {
    torcidaName: 'Torcida Jovem do Sport',
    chantTitle: 'Cazá! Cazá! Leão da Ilha!',
    lyrics: 'Pelo Sport tudo! A Ilha do Retiro vai ferver!',
    bpm: 134,
    drumStyle: 'batucada_norte',
    audioKey: 'chant_sport',
  },
  athleticopr: {
    torcidaName: 'Os Fanáticos',
    chantTitle: 'Hino do Furacão (Os Fanáticos)',
    lyrics: 'Olê Furacão! O Caldeirão da Baixada não para um segundo!',
    bpm: 128,
    drumStyle: 'bumbo_pesado',
    audioKey: 'chant_athleticopr',
  },
  coritiba: {
    torcidaName: 'Império Alviverde',
    chantTitle: 'Hoje Eu Vim Pro Couto Bem Mais Cedo!',
    lyrics: 'Verde que te quero verde! Coxa Branca eterno campeão!',
    bpm: 126,
    drumStyle: 'bumbo_pesado',
    audioKey: 'chant_coritiba',
    altChants: [
      {
        id: 'cfc_2',
        title: 'Vamos Vamos Meu Verdão!',
        lyrics: 'Alto da Glória em peso cantando pela vitória!',
        bpm: 128,
        drumStyle: 'bumbo_pesado',
        audioKey: 'chant_coritiba_2',
      },
      {
        id: 'cfc_3',
        title: 'Meu Coritiba Amo Você!',
        lyrics: 'Glória do futebol paranaense empurrada pela Império Alviverde!',
        bpm: 126,
        drumStyle: 'charanga',
        audioKey: 'chant_coritiba_3',
      },
    ],
  },
  remo: {
    torcidaName: 'Remoçada & Pavilhão 6',
    chantTitle: 'Fenômeno Azul no Mangueirão!',
    lyrics: 'Leão Azul do Pará! O caldeirão de Belém canta mais forte!',
    bpm: 132,
    drumStyle: 'batucada_norte',
    audioKey: 'chant_remo',
  },
  paysandu: {
    torcidaName: 'Terror Bicolor',
    chantTitle: 'Terror Bicolor 100% Paysandu!',
    lyrics: 'Papão da Curuzu! A Amazônia inteira canta pelo Bicolor!',
    bpm: 132,
    drumStyle: 'batucada_norte',
    audioKey: 'chant_paysandu',
  },
};

export function getClubTorcidaChant(club: Club): ClubTorcidaChant {
  if (club.customAnthem) {
    return {
      torcidaName: club.customAnthem.chantName || `Torcida Organizada do ${club.shortName}`,
      chantTitle: club.customAnthem.title || `Hino da Nação ${club.shortName}`,
      lyrics: club.customAnthem.lyrics[0] || `Vamos ${club.name}! Orgulho de ${club.city}!`,
      bpm: club.customAnthem.bpm || 124,
      drumStyle: club.customAnthem.drumStyle || 'charanga',
    };
  }
  if (TORCIDA_ORGANIZADA_CHANTS[club.id]) return TORCIDA_ORGANIZADA_CHANTS[club.id];
  const isNorthEast = ['BA', 'PE', 'CE', 'RN', 'PB', 'AL', 'SE', 'MA', 'PI', 'PA', 'AM'].includes(
    club.state.toUpperCase()
  );
  const isSouth = ['RS', 'SC', 'PR'].includes(club.state.toUpperCase());
  return {
    torcidaName: `Torcida Organizada do ${club.shortName}`,
    chantTitle: `Canta ${club.shortName}! ${club.stadium} Pulsando!`,
    lyrics: `Vamos ${club.name}! A arquibancada de ${club.city} joga junto com o time!`,
    bpm: isNorthEast ? 132 : isSouth ? 124 : 128,
    drumStyle: isNorthEast ? 'batucada_norte' : isSouth ? 'bumbo_pesado' : 'samba_enredo',
  };
}

export function getClubGoalChant(club: Club): ClubTorcidaSong {
  const custom = club.customAnthem?.goalChant;
  if (custom) {
    return {
      id: `${club.id}-goal`,
      title: custom.title || `Gol do ${club.shortName}!`,
      lyrics: custom.lyrics || `Olê, olê, é gol do ${club.name}!`,
      bpm: custom.bpm || 136,
      drumStyle: custom.drumStyle || club.customAnthem?.drumStyle || 'samba_enredo',
      motif: custom.motif || 'ole_gol',
      situation: 'gol',
    };
  }
  const base = getClubTorcidaChant(club);
  const fallback = buildDefaultGoalChant({
    name: club.name,
    shortName: club.shortName,
    stadium: club.stadium,
  });
  return {
    id: `${club.id}-goal`,
    title: fallback.title,
    lyrics: fallback.lyrics,
    bpm: Math.max(132, Math.min(144, base.bpm + 6)),
    drumStyle: base.drumStyle,
    motif: 'ole_gol',
    situation: 'gol',
  };
}

export function getClubPressureChant(club: Club): ClubTorcidaSong {
  const custom = club.customAnthem?.pressureChant;
  if (custom) {
    return {
      id: `${club.id}-pressure`,
      title: custom.title || `Pressão do ${club.shortName}!`,
      lyrics: custom.lyrics || `Vamos ${club.shortName}, o ${club.stadium} está pegando fogo!`,
      bpm: custom.bpm || 130,
      drumStyle: custom.drumStyle || 'bumbo_pesado',
      motif: custom.motif || 'caldeirao',
      situation: 'pressao',
    };
  }
  const base = getClubTorcidaChant(club);
  const fallback = buildDefaultPressureChant({
    name: club.name,
    shortName: club.shortName,
    stadium: club.stadium,
  });
  const isSouth = ['RS', 'SC', 'PR'].includes(club.state.toUpperCase());
  return {
    id: `${club.id}-pressure`,
    title: fallback.title,
    lyrics: fallback.lyrics,
    bpm: Math.max(124, Math.min(138, base.bpm + 2)),
    drumStyle: isSouth ? 'bumbo_pesado' : base.drumStyle,
    motif: 'caldeirao',
    situation: 'pressao',
  };
}

export function getClubTorcidaPlaylist(club: Club): {
  torcidaName: string;
  songs: ClubTorcidaSong[];
} {
  const base = getClubTorcidaChant(club);
  const goalSong = getClubGoalChant(club);
  const pressureSong = getClubPressureChant(club);
  const songs: ClubTorcidaSong[] = [
    goalSong,
    pressureSong,
    {
      id: `${club.id}-main`,
      title: base.chantTitle,
      lyrics: base.lyrics,
      bpm: base.bpm,
      drumStyle: base.drumStyle,
      situation: 'geral',
      audioKey: base.audioKey,
    },
    ...(base.altChants ?? []),
    {
      id: `${club.id}-batucada`,
      title: `Batucada da ${base.torcidaName} (Bateria de Estádio)`,
      lyrics: `Vamos ${club.shortName}! Surdo, caixa e arquibancada empurrando no ${club.stadium}!`,
      bpm: base.bpm,
      drumStyle: base.drumStyle,
      situation: 'geral',
    },
  ];
  return { torcidaName: base.torcidaName, songs };
}

export const CLUB_KIT_PRESETS: Record<string, Partial<Record<KitChoice, ClubColors>>> = {
  // === BRASIL SÉRIE A, B, C, D & TRADICIONAIS ===
  flamengo: {
    home: { primary: '#c5161d', secondary: '#111111', accent: '#ffffff', shorts: '#ffffff', socks: '#c5161d', pattern: 'hoops', gkColor: '#d9a404' },
    away: { primary: '#f8fafc', secondary: '#c5161d', accent: '#111111', shorts: '#111111', socks: '#f8fafc', pattern: 'band', gkColor: '#0284c7' },
    third: { primary: '#111111', secondary: '#c5161d', accent: '#eab308', shorts: '#111111', socks: '#111111', pattern: 'sash', gkColor: '#16a34a' },
  },
  palmeiras: {
    home: { primary: '#006437', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#006437', pattern: 'solid', gkColor: '#1b365d' },
    away: { primary: '#f8fafc', secondary: '#006437', accent: '#d4af37', shorts: '#006437', socks: '#f8fafc', pattern: 'band', gkColor: '#ca8a04' },
    third: { primary: '#0a2e1d', secondary: '#10b981', accent: '#fde047', shorts: '#0a2e1d', socks: '#0a2e1d', pattern: 'sash', gkColor: '#dc2626' },
  },
  corinthians: {
    home: { primary: '#f8fafc', secondary: '#111111', accent: '#d4af37', shorts: '#111111', socks: '#f8fafc', pattern: 'solid', gkColor: '#0f766e' },
    away: { primary: '#111111', secondary: '#f8fafc', accent: '#d4af37', shorts: '#ffffff', socks: '#111111', pattern: 'stripes', gkColor: '#2563eb' },
    third: { primary: '#1f162a', secondary: '#f8fafc', accent: '#eab308', shorts: '#111111', socks: '#1f162a', pattern: 'band', gkColor: '#ea580c' },
  },
  saopaulo: {
    home: { primary: '#ffffff', secondary: '#d40000', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#1e293b' },
    away: { primary: '#d40000', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
    third: { primary: '#111111', secondary: '#d40000', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'band', gkColor: '#ca8a04' },
  },
  santos: {
    home: { primary: '#ffffff', secondary: '#121212', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#2563eb' },
    away: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#16a34a' },
    third: { primary: '#0c2340', secondary: '#38bdf8', accent: '#fbbf24', shorts: '#0c2340', socks: '#0c2340', pattern: 'sash', gkColor: '#b91c1c' },
  },
  botafogo: {
    home: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0369a1' },
    away: { primary: '#f8fafc', secondary: '#111111', accent: '#d4af37', shorts: '#ffffff', socks: '#f8fafc', pattern: 'band', gkColor: '#dc2626' },
    third: { primary: '#18181b', secondary: '#52525b', accent: '#facc15', shorts: '#09090b', socks: '#18181b', pattern: 'solid', gkColor: '#047857' },
  },
  fluminense: {
    home: { primary: '#7f1d1d', secondary: '#15803d', accent: '#ffffff', shorts: '#ffffff', socks: '#7f1d1d', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#f8fafc', secondary: '#7f1d1d', accent: '#15803d', shorts: '#7f1d1d', socks: '#f8fafc', pattern: 'band', gkColor: '#0f172a' },
    third: { primary: '#450a0a', secondary: '#d4af37', accent: '#15803d', shorts: '#450a0a', socks: '#450a0a', pattern: 'sash', gkColor: '#ca8a04' },
  },
  vasco: {
    home: { primary: '#111111', secondary: '#ffffff', accent: '#dc2626', shorts: '#111111', socks: '#111111', pattern: 'sash', gkColor: '#047857' },
    away: { primary: '#ffffff', secondary: '#111111', accent: '#dc2626', shorts: '#ffffff', socks: '#ffffff', pattern: 'sash', gkColor: '#b91c1c' },
    third: { primary: '#1c1917', secondary: '#eab308', accent: '#ffffff', shorts: '#1c1917', socks: '#1c1917', pattern: 'band', gkColor: '#0369a1' },
  },
  gremio: {
    home: { primary: '#0d80bf', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#ca8a04' },
    away: { primary: '#f8fafc', secondary: '#0d80bf', accent: '#111111', shorts: '#ffffff', socks: '#f8fafc', pattern: 'band', gkColor: '#b91c1c' },
    third: { primary: '#090d16', secondary: '#0d80bf', accent: '#ffffff', shorts: '#090d16', socks: '#0d80bf', pattern: 'hoops', gkColor: '#16a34a' },
  },
  internacional: {
    home: { primary: '#cc0000', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#cc0000', pattern: 'solid', gkColor: '#0f172a' },
    away: { primary: '#ffffff', secondary: '#cc0000', accent: '#111111', shorts: '#cc0000', socks: '#ffffff', pattern: 'sash', gkColor: '#0284c7' },
    third: { primary: '#450a0a', secondary: '#cc0000', accent: '#fbbf24', shorts: '#450a0a', socks: '#450a0a', pattern: 'solid', gkColor: '#047857' },
  },
  atleticomg: {
    home: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#047857' },
    away: { primary: '#f8fafc', secondary: '#111111', accent: '#d4af37', shorts: '#ffffff', socks: '#f8fafc', pattern: 'band', gkColor: '#1d4ed8' },
    third: { primary: '#18181b', secondary: '#fbbf24', accent: '#ffffff', shorts: '#18181b', socks: '#fbbf24', pattern: 'sash', gkColor: '#b91c1c' },
  },
  cruzeiro: {
    home: { primary: '#003a9b', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#003a9b', pattern: 'solid', gkColor: '#ca8a04' },
    away: { primary: '#f8fafc', secondary: '#003a9b', accent: '#60a5fa', shorts: '#003a9b', socks: '#f8fafc', pattern: 'band', gkColor: '#dc2626' },
    third: { primary: '#081b4b', secondary: '#38bdf8', accent: '#ffffff', shorts: '#081b4b', socks: '#081b4b', pattern: 'sash', gkColor: '#16a34a' },
  },
  bahia: {
    home: { primary: '#0047a0', secondary: '#e11d48', accent: '#ffffff', shorts: '#ffffff', socks: '#0047a0', pattern: 'stripes', gkColor: '#ca8a04' },
    away: { primary: '#ffffff', secondary: '#0047a0', accent: '#e11d48', shorts: '#0047a0', socks: '#ffffff', pattern: 'band', gkColor: '#0f172a' },
    third: { primary: '#be123c', secondary: '#0047a0', accent: '#fbbf24', shorts: '#0047a0', socks: '#be123c', pattern: 'hoops', gkColor: '#16a34a' },
  },
  athleticopr: {
    home: { primary: '#c8102e', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#c8102e', pattern: 'sash', gkColor: '#0284c7' },
    away: { primary: '#f8fafc', secondary: '#c8102e', accent: '#111111', shorts: '#111111', socks: '#f8fafc', pattern: 'sash', gkColor: '#ca8a04' },
    third: { primary: '#111111', secondary: '#c8102e', accent: '#fbbf24', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#16a34a' },
  },
  coritiba: {
    home: { primary: '#ffffff', secondary: '#006633', accent: '#d4af37', shorts: '#ffffff', socks: '#006633', pattern: 'band', gkColor: '#1e293b' },
    away: { primary: '#006633', secondary: '#ffffff', accent: '#d4af37', shorts: '#006633', socks: '#ffffff', pattern: 'stripes', gkColor: '#ca8a04' },
    third: { primary: '#0f172a', secondary: '#16a34a', accent: '#ffffff', shorts: '#0f172a', socks: '#0f172a', pattern: 'sash', gkColor: '#dc2626' },
  },
  vitoria: {
    home: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'hoops', gkColor: '#0284c7' },
    away: { primary: '#f8fafc', secondary: '#dc2626', accent: '#111111', shorts: '#111111', socks: '#f8fafc', pattern: 'band', gkColor: '#047857' },
    third: { primary: '#111111', secondary: '#dc2626', accent: '#fbbf24', shorts: '#111111', socks: '#111111', pattern: 'sash', gkColor: '#ca8a04' },
  },
  bragantino: {
    home: { primary: '#f8fafc', secondary: '#db0a40', accent: '#001e4d', shorts: '#db0a40', socks: '#f8fafc', pattern: 'solid', gkColor: '#0f172a' },
    away: { primary: '#001e4d', secondary: '#db0a40', accent: '#fbbf24', shorts: '#001e4d', socks: '#001e4d', pattern: 'sash', gkColor: '#16a34a' },
    third: { primary: '#db0a40', secondary: '#001e4d', accent: '#ffffff', shorts: '#db0a40', socks: '#db0a40', pattern: 'solid', gkColor: '#0284c7' },
  },
  mirassol: {
    home: { primary: '#facc15', secondary: '#15803d', accent: '#ffffff', shorts: '#15803d', socks: '#facc15', pattern: 'solid', gkColor: '#1e3a8a' },
    away: { primary: '#15803d', secondary: '#facc15', accent: '#ffffff', shorts: '#ffffff', socks: '#15803d', pattern: 'band', gkColor: '#dc2626' },
    third: { primary: '#f8fafc', secondary: '#facc15', accent: '#15803d', shorts: '#15803d', socks: '#f8fafc', pattern: 'sash', gkColor: '#0f172a' },
  },
  remo: {
    home: { primary: '#0f1c3f', secondary: '#ffffff', accent: '#38bdf8', shorts: '#0f1c3f', socks: '#0f1c3f', pattern: 'solid', gkColor: '#b91c1c' },
    away: { primary: '#ffffff', secondary: '#0f1c3f', accent: '#38bdf8', shorts: '#0f1c3f', socks: '#ffffff', pattern: 'band', gkColor: '#ca8a04' },
    third: { primary: '#0284c7', secondary: '#0f1c3f', accent: '#ffffff', shorts: '#0f1c3f', socks: '#0284c7', pattern: 'sash', gkColor: '#16a34a' },
  },
  paysandu: {
    home: { primary: '#0095d9', secondary: '#ffffff', accent: '#003893', shorts: '#0095d9', socks: '#ffffff', pattern: 'stripes', gkColor: '#1e293b' },
    away: { primary: '#ffffff', secondary: '#0095d9', accent: '#003893', shorts: '#ffffff', socks: '#0095d9', pattern: 'band', gkColor: '#ca8a04' },
  },
  chapecoense: {
    home: { primary: '#007a33', secondary: '#ffffff', accent: '#d4af37', shorts: '#007a33', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
    away: { primary: '#ffffff', secondary: '#007a33', accent: '#d4af37', shorts: '#007a33', socks: '#ffffff', pattern: 'band', gkColor: '#ca8a04' },
    third: { primary: '#064e3b', secondary: '#10b981', accent: '#ffffff', shorts: '#064e3b', socks: '#064e3b', pattern: 'sash', gkColor: '#b91c1c' },
  },
  fortaleza: {
    home: { primary: '#1d4ed8', secondary: '#dc2626', accent: '#ffffff', shorts: '#1d4ed8', socks: '#dc2626', pattern: 'hoops', gkColor: '#0f172a' },
    away: { primary: '#f8fafc', secondary: '#1d4ed8', accent: '#dc2626', shorts: '#1d4ed8', socks: '#f8fafc', pattern: 'band', gkColor: '#ca8a04' },
    third: { primary: '#0f172a', secondary: '#dc2626', accent: '#3b82f6', shorts: '#0f172a', socks: '#0f172a', pattern: 'sash', gkColor: '#16a34a' },
  },
  ceara: {
    home: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#047857' },
    away: { primary: '#f8fafc', secondary: '#111111', accent: '#d4af37', shorts: '#111111', socks: '#f8fafc', pattern: 'band', gkColor: '#0284c7' },
    third: { primary: '#18181b', secondary: '#71717a', accent: '#fbbf24', shorts: '#18181b', socks: '#18181b', pattern: 'sash', gkColor: '#b91c1c' },
  },
  sport: {
    home: { primary: '#d9001b', secondary: '#111111', accent: '#facc15', shorts: '#111111', socks: '#d9001b', pattern: 'hoops', gkColor: '#0369a1' },
    away: { primary: '#f8fafc', secondary: '#d9001b', accent: '#111111', shorts: '#111111', socks: '#f8fafc', pattern: 'band', gkColor: '#047857' },
    third: { primary: '#111111', secondary: '#facc15', accent: '#d9001b', shorts: '#111111', socks: '#111111', pattern: 'sash', gkColor: '#2563eb' },
  },
  juventude: {
    home: { primary: '#007a33', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#007a33', pattern: 'stripes', gkColor: '#1e293b' },
    away: { primary: '#ffffff', secondary: '#007a33', accent: '#111111', shorts: '#007a33', socks: '#ffffff', pattern: 'band', gkColor: '#0284c7' },
  },
  criciuma: {
    home: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'hoops', gkColor: '#0284c7' },
    away: { primary: '#ffffff', secondary: '#facc15', accent: '#111111', shorts: '#111111', socks: '#ffffff', pattern: 'band', gkColor: '#16a34a' },
  },
  goias: {
    home: { primary: '#006b3f', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#006b3f', pattern: 'solid', gkColor: '#1e293b' },
    away: { primary: '#ffffff', secondary: '#006b3f', accent: '#111111', shorts: '#006b3f', socks: '#ffffff', pattern: 'band', gkColor: '#ca8a04' },
  },
  atleticogo: {
    home: { primary: '#d2122e', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#d2122e', pattern: 'hoops', gkColor: '#0284c7' },
    away: { primary: '#ffffff', secondary: '#d2122e', accent: '#111111', shorts: '#ffffff', socks: '#111111', pattern: 'sash', gkColor: '#16a34a' },
  },
  vilanovago: {
    home: { primary: '#cc0000', secondary: '#ffffff', accent: '#ffffff', shorts: '#cc0000', socks: '#cc0000', pattern: 'solid', gkColor: '#0f172a' },
    away: { primary: '#ffffff', secondary: '#cc0000', accent: '#111111', shorts: '#ffffff', socks: '#cc0000', pattern: 'band', gkColor: '#0284c7' },
  },
  americamg: {
    home: { primary: '#007a3d', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#007a3d', pattern: 'stripes', gkColor: '#ca8a04' },
    away: { primary: '#ffffff', secondary: '#007a3d', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#0284c7' },
  },
  guarani: {
    home: { primary: '#007a3d', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#007a3d', pattern: 'solid', gkColor: '#1e293b' },
    away: { primary: '#ffffff', secondary: '#007a3d', accent: '#111111', shorts: '#007a3d', socks: '#ffffff', pattern: 'band', gkColor: '#ca8a04' },
  },
  pontepreta: {
    home: { primary: '#ffffff', secondary: '#111111', accent: '#111111', shorts: '#111111', socks: '#ffffff', pattern: 'sash', gkColor: '#0284c7' },
    away: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#111111', pattern: 'sash', gkColor: '#16a34a' },
  },
  santacruz: {
    home: { primary: '#ffffff', secondary: '#d2122e', accent: '#111111', shorts: '#111111', socks: '#d2122e', pattern: 'hoops', gkColor: '#0284c7' },
    away: { primary: '#111111', secondary: '#d2122e', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'band', gkColor: '#ca8a04' },
  },
  nautico: {
    home: { primary: '#d2122e', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#d2122e', pattern: 'stripes', gkColor: '#0f172a' },
    away: { primary: '#ffffff', secondary: '#d2122e', accent: '#111111', shorts: '#d2122e', socks: '#ffffff', pattern: 'band', gkColor: '#16a34a' },
  },
  novorizontino: {
    home: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#111111', secondary: '#facc15', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'band', gkColor: '#16a34a' },
  },
  cuiaba: {
    home: { primary: '#facc15', secondary: '#006437', accent: '#ffffff', shorts: '#006437', socks: '#facc15', pattern: 'solid', gkColor: '#0f172a' },
    away: { primary: '#006437', secondary: '#facc15', accent: '#ffffff', shorts: '#ffffff', socks: '#006437', pattern: 'sash', gkColor: '#dc2626' },
  },
  crb: {
    home: { primary: '#ffffff', secondary: '#d2122e', accent: '#111111', shorts: '#ffffff', socks: '#d2122e', pattern: 'band', gkColor: '#0284c7' },
    away: { primary: '#d2122e', secondary: '#ffffff', accent: '#111111', shorts: '#d2122e', socks: '#ffffff', pattern: 'sash', gkColor: '#16a34a' },
  },
  csa: {
    home: { primary: '#0047a0', secondary: '#ffffff', accent: '#ffffff', shorts: '#0047a0', socks: '#0047a0', pattern: 'stripes', gkColor: '#ca8a04' },
    away: { primary: '#ffffff', secondary: '#0047a0', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#16a34a' },
  },
  avai: {
    home: { primary: '#0066b3', secondary: '#ffffff', accent: '#ffffff', shorts: '#0066b3', socks: '#0066b3', pattern: 'stripes', gkColor: '#ca8a04' },
    away: { primary: '#ffffff', secondary: '#0066b3', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#16a34a' },
  },
  figueirense: {
    home: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#ffffff', secondary: '#111111', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#16a34a' },
  },
  portuguesa: {
    home: { primary: '#d2122e', secondary: '#007a33', accent: '#ffffff', shorts: '#ffffff', socks: '#007a33', pattern: 'hoops', gkColor: '#0284c7' },
    away: { primary: '#ffffff', secondary: '#d2122e', accent: '#007a33', shorts: '#007a33', socks: '#ffffff', pattern: 'band', gkColor: '#1e293b' },
  },

  // === EUROPA PREMIER LEAGUE ===
  mancity: {
    home: { primary: '#6cabdd', secondary: '#ffffff', accent: '#1c2c5b', shorts: '#ffffff', socks: '#6cabdd', pattern: 'solid', gkColor: '#f59e0b' },
    away: { primary: '#0f172a', secondary: '#6cabdd', accent: '#ffffff', shorts: '#0f172a', socks: '#0f172a', pattern: 'sash', gkColor: '#16a34a' },
    third: { primary: '#991b1b', secondary: '#ffffff', accent: '#fde047', shorts: '#991b1b', socks: '#991b1b', pattern: 'solid', gkColor: '#0284c7' },
  },
  liverpool: {
    home: { primary: '#c8102e', secondary: '#ffffff', accent: '#ffffff', shorts: '#c8102e', socks: '#c8102e', pattern: 'solid', gkColor: '#111827' },
    away: { primary: '#f8f5ec', secondary: '#c8102e', accent: '#111827', shorts: '#111827', socks: '#f8f5ec', pattern: 'solid', gkColor: '#0284c7' },
    third: { primary: '#006a5b', secondary: '#ffffff', accent: '#facc15', shorts: '#006a5b', socks: '#006a5b', pattern: 'solid', gkColor: '#dc2626' },
  },
  arsenal: {
    home: { primary: '#ef0107', secondary: '#ffffff', accent: '#063672', shorts: '#ffffff', socks: '#ef0107', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#0b1d45', secondary: '#38bdf8', accent: '#ffffff', shorts: '#0b1d45', socks: '#0b1d45', pattern: 'solid', gkColor: '#16a34a' },
    third: { primary: '#ffffff', secondary: '#991b1b', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
  },
  chelsea: {
    home: { primary: '#034694', secondary: '#ffffff', accent: '#dba111', shorts: '#034694', socks: '#ffffff', pattern: 'solid', gkColor: '#f59e0b' },
    away: { primary: '#f8f5ec', secondary: '#034694', accent: '#d2122e', shorts: '#034694', socks: '#f8f5ec', pattern: 'band', gkColor: '#16a34a' },
    third: { primary: '#111827', secondary: '#38bdf8', accent: '#dba111', shorts: '#111827', socks: '#111827', pattern: 'solid', gkColor: '#dc2626' },
  },
  manutd: {
    home: { primary: '#da291c', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#111111', pattern: 'solid', gkColor: '#16a34a' },
    away: { primary: '#f8fafc', secondary: '#4c1d95', accent: '#da291c', shorts: '#111827', socks: '#f8fafc', pattern: 'solid', gkColor: '#0284c7' },
    third: { primary: '#111111', secondary: '#facc15', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'sash', gkColor: '#ca8a04' },
  },
  tottenham: {
    home: { primary: '#ffffff', secondary: '#132257', accent: '#132257', shorts: '#132257', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
    away: { primary: '#111827', secondary: '#38bdf8', accent: '#ffffff', shorts: '#111827', socks: '#111827', pattern: 'solid', gkColor: '#16a34a' },
    third: { primary: '#facc15', secondary: '#132257', accent: '#132257', shorts: '#132257', socks: '#facc15', pattern: 'solid', gkColor: '#0284c7' },
  },
  newcastle: {
    home: { primary: '#111111', secondary: '#ffffff', accent: '#41b6e6', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#16a34a' },
    away: { primary: '#0b5345', secondary: '#f8fafc', accent: '#d4af37', shorts: '#0b5345', socks: '#0b5345', pattern: 'solid', gkColor: '#ca8a04' },
  },
  astonvilla: {
    home: { primary: '#670e36', secondary: '#95bfe5', accent: '#fee505', shorts: '#ffffff', socks: '#95bfe5', pattern: 'solid', gkColor: '#0f172a' },
    away: { primary: '#111827', secondary: '#95bfe5', accent: '#670e36', shorts: '#111827', socks: '#111827', pattern: 'solid', gkColor: '#16a34a' },
  },
  brighton: {
    home: { primary: '#0057b8', secondary: '#ffffff', accent: '#ffcd00', shorts: '#ffffff', socks: '#0057b8', pattern: 'stripes', gkColor: '#15803d' },
    away: { primary: '#5b21b6', secondary: '#facc15', accent: '#ffffff', shorts: '#5b21b6', socks: '#5b21b6', pattern: 'solid', gkColor: '#0284c7' },
  },
  westham: {
    home: { primary: '#7a263a', secondary: '#1bb1e7', accent: '#f3d459', shorts: '#ffffff', socks: '#7a263a', pattern: 'solid', gkColor: '#1e293b' },
    away: { primary: '#f8fafc', secondary: '#7a263a', accent: '#1bb1e7', shorts: '#7a263a', socks: '#f8fafc', pattern: 'solid', gkColor: '#0284c7' },
  },
  nottinghamforest: {
    home: { primary: '#dd0000', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#dd0000', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#f8fafc', secondary: '#0b3b24', accent: '#dd0000', shorts: '#0b3b24', socks: '#f8fafc', pattern: 'solid', gkColor: '#ca8a04' },
  },
  everton: {
    home: { primary: '#003399', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#003399', pattern: 'solid', gkColor: '#ca8a04' },
    away: { primary: '#f5e1a4', secondary: '#003399', accent: '#111827', shorts: '#003399', socks: '#f5e1a4', pattern: 'solid', gkColor: '#16a34a' },
  },
  fulham: {
    home: { primary: '#ffffff', secondary: '#111111', accent: '#cc0000', shorts: '#111111', socks: '#ffffff', pattern: 'solid', gkColor: '#047857' },
    away: { primary: '#1e293b', secondary: '#cc0000', accent: '#ffffff', shorts: '#1e293b', socks: '#1e293b', pattern: 'solid', gkColor: '#ca8a04' },
  },
  crystalpalace: {
    home: { primary: '#1b458f', secondary: '#c4122e', accent: '#ffffff', shorts: '#1b458f', socks: '#1b458f', pattern: 'stripes', gkColor: '#ca8a04' },
    away: { primary: '#ffffff', secondary: '#1b458f', accent: '#c4122e', shorts: '#1b458f', socks: '#ffffff', pattern: 'sash', gkColor: '#16a34a' },
  },
  brentford: {
    home: { primary: '#e30613', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#e30613', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#3f2e21', secondary: '#facc15', accent: '#ffffff', shorts: '#3f2e21', socks: '#3f2e21', pattern: 'solid', gkColor: '#16a34a' },
  },
  bournemouth: {
    home: { primary: '#da291c', secondary: '#111111', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#16a34a' },
    away: { primary: '#0f172a', secondary: '#38bdf8', accent: '#d4af37', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#ca8a04' },
  },
  wolves: {
    home: { primary: '#fdb913', secondary: '#231f20', accent: '#ffffff', shorts: '#231f20', socks: '#fdb913', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#111827', secondary: '#fdb913', accent: '#ffffff', shorts: '#111827', socks: '#111827', pattern: 'solid', gkColor: '#16a34a' },
  },
  leeds: {
    home: { primary: '#ffffff', secondary: '#1d428a', accent: '#ffcd00', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#0f766e' },
    away: { primary: '#00285e', secondary: '#ffcd00', accent: '#ffffff', shorts: '#00285e', socks: '#00285e', pattern: 'solid', gkColor: '#dc2626' },
  },
  leicester: {
    home: { primary: '#003090', secondary: '#fdbe11', accent: '#ffffff', shorts: '#ffffff', socks: '#003090', pattern: 'solid', gkColor: '#dc2626' },
    away: { primary: '#111827', secondary: '#fdbe11', accent: '#38bdf8', shorts: '#111827', socks: '#111827', pattern: 'solid', gkColor: '#16a34a' },
  },
  sunderland: {
    home: { primary: '#eb172b', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#eb172b', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#0f172a', secondary: '#38bdf8', accent: '#ffffff', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#ca8a04' },
  },

  // === LALIGA ===
  realmadrid: {
    home: { primary: '#ffffff', secondary: '#0f172a', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#0f172a', secondary: '#38bdf8', accent: '#ffffff', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#16a34a' },
    third: { primary: '#f97316', secondary: '#0f172a', accent: '#ffffff', shorts: '#0f172a', socks: '#f97316', pattern: 'solid', gkColor: '#1e293b' },
  },
  barcelona: {
    home: { primary: '#004d98', secondary: '#a50044', accent: '#edbb00', shorts: '#004d98', socks: '#004d98', pattern: 'stripes', gkColor: '#16a34a' },
    away: { primary: '#111827', secondary: '#004d98', accent: '#a50044', shorts: '#111827', socks: '#111827', pattern: 'solid', gkColor: '#0284c7' },
    third: { primary: '#f5e1a4', secondary: '#004d98', accent: '#a50044', shorts: '#0f172a', socks: '#f5e1a4', pattern: 'sash', gkColor: '#ea580c' },
  },
  atleticomadrid: {
    home: { primary: '#cb3524', secondary: '#ffffff', accent: '#1b365d', shorts: '#1b365d', socks: '#cb3524', pattern: 'stripes', gkColor: '#111827' },
    away: { primary: '#1b365d', secondary: '#cb3524', accent: '#ffffff', shorts: '#1b365d', socks: '#1b365d', pattern: 'solid', gkColor: '#16a34a' },
  },
  athleticbilbao: {
    home: { primary: '#ee2523', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#111827', secondary: '#ee2523', accent: '#ffffff', shorts: '#111827', socks: '#111827', pattern: 'solid', gkColor: '#16a34a' },
  },
  villarreal: {
    home: { primary: '#fbe100', secondary: '#005187', accent: '#005187', shorts: '#fbe100', socks: '#fbe100', pattern: 'solid', gkColor: '#dc2626' },
    away: { primary: '#6d1d3a', secondary: '#fbe100', accent: '#ffffff', shorts: '#6d1d3a', socks: '#6d1d3a', pattern: 'solid', gkColor: '#0284c7' },
  },
  realsociedad: {
    home: { primary: '#0067b1', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#0067b1', pattern: 'stripes', gkColor: '#16a34a' },
    away: { primary: '#0f172a', secondary: '#38bdf8', accent: '#ffffff', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#ca8a04' },
  },
  realbetis: {
    home: { primary: '#00954c', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#00954c', pattern: 'stripes', gkColor: '#1e293b' },
    away: { primary: '#155e75', secondary: '#ffffff', accent: '#d4af37', shorts: '#155e75', socks: '#155e75', pattern: 'solid', gkColor: '#ca8a04' },
  },
  sevilla: {
    home: { primary: '#ffffff', secondary: '#d4001f', accent: '#d4af37', shorts: '#ffffff', socks: '#111111', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#d4001f', secondary: '#ffffff', accent: '#d4af37', shorts: '#d4001f', socks: '#d4001f', pattern: 'solid', gkColor: '#0f172a' },
  },
  valencia: {
    home: { primary: '#ffffff', secondary: '#111111', accent: '#ff6600', shorts: '#111111', socks: '#ffffff', pattern: 'solid', gkColor: '#047857' },
    away: { primary: '#ff6600', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#ff6600', pattern: 'solid', gkColor: '#0284c7' },
  },
  girona: {
    home: { primary: '#cd122d', secondary: '#ffffff', accent: '#111111', shorts: '#cd122d', socks: '#cd122d', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#0f172a', secondary: '#cd122d', accent: '#fbbf24', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#16a34a' },
  },
  celtavigo: {
    home: { primary: '#8ac3ee', secondary: '#ffffff', accent: '#d4001f', shorts: '#ffffff', socks: '#8ac3ee', pattern: 'solid', gkColor: '#1e293b' },
    away: { primary: '#002d62', secondary: '#8ac3ee', accent: '#ffffff', shorts: '#002d62', socks: '#002d62', pattern: 'solid', gkColor: '#ca8a04' },
  },
  osasuna: {
    home: { primary: '#d91a21', secondary: '#0a1f44', accent: '#d4af37', shorts: '#0a1f44', socks: '#0a1f44', pattern: 'solid', gkColor: '#16a34a' },
    away: { primary: '#f8fafc', secondary: '#d91a21', accent: '#0a1f44', shorts: '#0a1f44', socks: '#f8fafc', pattern: 'solid', gkColor: '#0284c7' },
  },
  mallorca: {
    home: { primary: '#e20613', secondary: '#111111', accent: '#facc15', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#ffffff', secondary: '#e20613', accent: '#111111', shorts: '#111111', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
  },
  espanyol: {
    home: { primary: '#007fc8', secondary: '#ffffff', accent: '#facc15', shorts: '#007fc8', socks: '#007fc8', pattern: 'stripes', gkColor: '#dc2626' },
    away: { primary: '#1e293b', secondary: '#007fc8', accent: '#facc15', shorts: '#1e293b', socks: '#1e293b', pattern: 'solid', gkColor: '#16a34a' },
  },

  // === SERIE A ITÁLIA ===
  intermilan: {
    home: { primary: '#010e80', secondary: '#111111', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#f59e0b' },
    away: { primary: '#ffffff', secondary: '#010e80', accent: '#38bdf8', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
    third: { primary: '#0f172a', secondary: '#0284c7', accent: '#f97316', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#dc2626' },
  },
  napoli: {
    home: { primary: '#12a0d7', secondary: '#ffffff', accent: '#003a70', shorts: '#ffffff', socks: '#12a0d7', pattern: 'solid', gkColor: '#111827' },
    away: { primary: '#f5efe6', secondary: '#003a70', accent: '#12a0d7', shorts: '#003a70', socks: '#f5efe6', pattern: 'solid', gkColor: '#ca8a04' },
  },
  acmilan: {
    home: { primary: '#fb090b', secondary: '#111111', accent: '#ffffff', shorts: '#ffffff', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#ffffff', secondary: '#fb090b', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
    third: { primary: '#1e293b', secondary: '#fb090b', accent: '#facc15', shorts: '#1e293b', socks: '#1e293b', pattern: 'solid', gkColor: '#ca8a04' },
  },
  juventus: {
    home: { primary: '#ffffff', secondary: '#111111', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'stripes', gkColor: '#16a34a' },
    away: { primary: '#7dd3fc', secondary: '#ffffff', accent: '#0f172a', shorts: '#0f172a', socks: '#7dd3fc', pattern: 'solid', gkColor: '#dc2626' },
    third: { primary: '#090d16', secondary: '#d4af37', accent: '#ffffff', shorts: '#090d16', socks: '#090d16', pattern: 'solid', gkColor: '#0284c7' },
  },
  atalanta: {
    home: { primary: '#1e71b8', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#ca8a04' },
    away: { primary: '#ffffff', secondary: '#1e71b8', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#16a34a' },
  },
  roma: {
    home: { primary: '#8e1f2f', secondary: '#f0bc42', accent: '#ffffff', shorts: '#8e1f2f', socks: '#8e1f2f', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#f8f5ec', secondary: '#8e1f2f', accent: '#f0bc42', shorts: '#8e1f2f', socks: '#f8f5ec', pattern: 'solid', gkColor: '#16a34a' },
  },
  lazio: {
    home: { primary: '#87d8f7', secondary: '#ffffff', accent: '#002d62', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
    away: { primary: '#002d62', secondary: '#87d8f7', accent: '#ffffff', shorts: '#002d62', socks: '#002d62', pattern: 'solid', gkColor: '#ca8a04' },
  },
  fiorentina: {
    home: { primary: '#482e92', secondary: '#ffffff', accent: '#d4af37', shorts: '#482e92', socks: '#482e92', pattern: 'solid', gkColor: '#16a34a' },
    away: { primary: '#ffffff', secondary: '#482e92', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#0284c7' },
  },
  bologna: {
    home: { primary: '#a21c26', secondary: '#1a2f48', accent: '#ffffff', shorts: '#ffffff', socks: '#1a2f48', pattern: 'stripes', gkColor: '#ca8a04' },
    away: { primary: '#ffffff', secondary: '#a21c26', accent: '#1a2f48', shorts: '#1a2f48', socks: '#ffffff', pattern: 'sash', gkColor: '#16a34a' },
  },
  torino: {
    home: { primary: '#8a1e03', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#8a1e03', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#ffffff', secondary: '#8a1e03', accent: '#111111', shorts: '#8a1e03', socks: '#ffffff', pattern: 'sash', gkColor: '#16a34a' },
  },
  como: {
    home: { primary: '#0055a4', secondary: '#ffffff', accent: '#38bdf8', shorts: '#0055a4', socks: '#0055a4', pattern: 'solid', gkColor: '#f59e0b' },
    away: { primary: '#ffffff', secondary: '#0055a4', accent: '#38bdf8', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
  },
  genoa: {
    home: { primary: '#ad1d25', secondary: '#03284f', accent: '#facc15', shorts: '#03284f', socks: '#03284f', pattern: 'half', gkColor: '#16a34a' },
    away: { primary: '#ffffff', secondary: '#ad1d25', accent: '#03284f', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#0284c7' },
  },

  // === BUNDESLIGA ===
  bayern: {
    home: { primary: '#dc052d', secondary: '#ffffff', accent: '#ffffff', shorts: '#dc052d', socks: '#dc052d', pattern: 'solid', gkColor: '#16a34a' },
    away: { primary: '#f8fafc', secondary: '#dc052d', accent: '#111827', shorts: '#111827', socks: '#f8fafc', pattern: 'band', gkColor: '#0284c7' },
    third: { primary: '#0f172a', secondary: '#dc052d', accent: '#facc15', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#ca8a04' },
  },
  leverkusen: {
    home: { primary: '#e32221', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#ffffff', secondary: '#e32221', accent: '#111111', shorts: '#111111', socks: '#ffffff', pattern: 'sash', gkColor: '#16a34a' },
  },
  dortmund: {
    home: { primary: '#fde100', secondary: '#111111', accent: '#111111', shorts: '#111111', socks: '#fde100', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#111111', secondary: '#fde100', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#16a34a' },
  },
  rbleipzig: {
    home: { primary: '#ffffff', secondary: '#dd0741', accent: '#001f4d', shorts: '#dd0741', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
    away: { primary: '#001f4d', secondary: '#dd0741', accent: '#ffffff', shorts: '#001f4d', socks: '#001f4d', pattern: 'solid', gkColor: '#ca8a04' },
  },
  stuttgart: {
    home: { primary: '#ffffff', secondary: '#e32219', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#0284c7' },
    away: { primary: '#e32219', secondary: '#ffffff', accent: '#111111', shorts: '#e32219', socks: '#e32219', pattern: 'band', gkColor: '#16a34a' },
  },
  frankfurt: {
    home: { primary: '#111111', secondary: '#e1000f', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#ca8a04' },
    away: { primary: '#ffffff', secondary: '#111111', accent: '#e1000f', shorts: '#111111', socks: '#ffffff', pattern: 'solid', gkColor: '#0284c7' },
  },
  gladbach: {
    home: { primary: '#ffffff', secondary: '#111111', accent: '#008c45', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#005a2b', secondary: '#ffffff', accent: '#111111', shorts: '#005a2b', socks: '#005a2b', pattern: 'solid', gkColor: '#ca8a04' },
  },
  werderbremen: {
    home: { primary: '#1d9053', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#1d9053', pattern: 'solid', gkColor: '#1e293b' },
    away: { primary: '#0f172a', secondary: '#1d9053', accent: '#ffffff', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#ca8a04' },
  },
  wolfsburg: {
    home: { primary: '#65b32e', secondary: '#ffffff', accent: '#004d25', shorts: '#65b32e', socks: '#65b32e', pattern: 'solid', gkColor: '#b91c1c' },
    away: { primary: '#003a1c', secondary: '#65b32e', accent: '#ffffff', shorts: '#003a1c', socks: '#003a1c', pattern: 'solid', gkColor: '#0284c7' },
  },
  schalke04: {
    home: { primary: '#004d9d', secondary: '#ffffff', accent: '#ffffff', shorts: '#ffffff', socks: '#004d9d', pattern: 'solid', gkColor: '#ca8a04' },
    away: { primary: '#ffffff', secondary: '#004d9d', accent: '#111111', shorts: '#004d9d', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
  },

  // === LIGUE 1 ===
  psg: {
    home: { primary: '#002c5f', secondary: '#da291c', accent: '#ffffff', shorts: '#002c5f', socks: '#002c5f', pattern: 'band', gkColor: '#16a34a' },
    away: { primary: '#f8fafc', secondary: '#002c5f', accent: '#da291c', shorts: '#f8fafc', socks: '#f8fafc', pattern: 'sash', gkColor: '#0284c7' },
    third: { primary: '#1e293b', secondary: '#ef4444', accent: '#ffffff', shorts: '#1e293b', socks: '#1e293b', pattern: 'solid', gkColor: '#ca8a04' },
  },
  marseille: {
    home: { primary: '#ffffff', secondary: '#2faee0', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
    away: { primary: '#0c2340', secondary: '#2faee0', accent: '#ffffff', shorts: '#0c2340', socks: '#0c2340', pattern: 'solid', gkColor: '#ca8a04' },
  },
  monaco: {
    home: { primary: '#e51b22', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'sash', gkColor: '#0284c7' },
    away: { primary: '#0b2239', secondary: '#d4af37', accent: '#e51b22', shorts: '#0b2239', socks: '#0b2239', pattern: 'solid', gkColor: '#16a34a' },
  },
  lyon: {
    home: { primary: '#ffffff', secondary: '#004494', accent: '#da291c', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#ca8a04' },
    away: { primary: '#002b5c', secondary: '#da291c', accent: '#ffffff', shorts: '#002b5c', socks: '#002b5c', pattern: 'solid', gkColor: '#16a34a' },
  },
  lille: {
    home: { primary: '#e01e13', secondary: '#1c2b59', accent: '#ffffff', shorts: '#1c2b59', socks: '#e01e13', pattern: 'solid', gkColor: '#16a34a' },
    away: { primary: '#f8fafc', secondary: '#1c2b59', accent: '#e01e13', shorts: '#1c2b59', socks: '#f8fafc', pattern: 'solid', gkColor: '#0284c7' },
  },
  nice: {
    home: { primary: '#d40000', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#ffffff', secondary: '#d40000', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#16a34a' },
  },
  lens: {
    home: { primary: '#e30613', secondary: '#ffed00', accent: '#111111', shorts: '#111111', socks: '#e30613', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#111827', secondary: '#ffed00', accent: '#e30613', shorts: '#111827', socks: '#111827', pattern: 'sash', gkColor: '#16a34a' },
  },
  rennes: {
    home: { primary: '#e1000f', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#16a34a' },
    away: { primary: '#f8fafc', secondary: '#111111', accent: '#e1000f', shorts: '#111111', socks: '#f8fafc', pattern: 'band', gkColor: '#0284c7' },
  },

  // === PORTUGAL, HOLANDA & RESTO DA EUROPA ===
  benfica: {
    home: { primary: '#e30613', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#e30613', pattern: 'solid', gkColor: '#0f172a' },
    away: { primary: '#111111', secondary: '#e30613', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#0284c7' },
  },
  porto: {
    home: { primary: '#00428c', secondary: '#ffffff', accent: '#facc15', shorts: '#00428c', socks: '#00428c', pattern: 'stripes', gkColor: '#ca8a04' },
    away: { primary: '#f97316', secondary: '#00428c', accent: '#ffffff', shorts: '#00428c', socks: '#f97316', pattern: 'solid', gkColor: '#16a34a' },
  },
  sporting: {
    home: { primary: '#008057', secondary: '#ffffff', accent: '#facc15', shorts: '#111111', socks: '#008057', pattern: 'hoops', gkColor: '#1e293b' },
    away: { primary: '#111111', secondary: '#008057', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#0284c7' },
  },
  braga: {
    home: { primary: '#c8102e', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#c8102e', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#0f172a', secondary: '#d4af37', accent: '#c8102e', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#16a34a' },
  },
  psv: {
    home: { primary: '#ed1c24', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#ed1c24', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#0f172a', secondary: '#38bdf8', accent: '#ed1c24', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#ca8a04' },
  },
  ajax: {
    home: { primary: '#ffffff', secondary: '#d2122e', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#0284c7' },
    away: { primary: '#0f172a', secondary: '#38bdf8', accent: '#d2122e', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#16a34a' },
  },
  feyenoord: {
    home: { primary: '#ee1c25', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#111111', pattern: 'half', gkColor: '#0284c7' },
    away: { primary: '#0a3622', secondary: '#34d399', accent: '#ffffff', shorts: '#0a3622', socks: '#0a3622', pattern: 'solid', gkColor: '#ca8a04' },
  },
  celtic: {
    home: { primary: '#018749', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'hoops', gkColor: '#1e293b' },
    away: { primary: '#111827', secondary: '#018749', accent: '#d4af37', shorts: '#111827', socks: '#111827', pattern: 'solid', gkColor: '#ca8a04' },
  },
  rangers: {
    home: { primary: '#1b458f', secondary: '#ffffff', accent: '#c8102e', shorts: '#ffffff', socks: '#111111', pattern: 'solid', gkColor: '#ca8a04' },
    away: { primary: '#ffffff', secondary: '#1b458f', accent: '#c8102e', shorts: '#1b458f', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
  },
  galatasaray: {
    home: { primary: '#a90432', secondary: '#fdb912', accent: '#111111', shorts: '#ffffff', socks: '#a90432', pattern: 'half', gkColor: '#0284c7' },
    away: { primary: '#ffffff', secondary: '#a90432', accent: '#fdb912', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
  },
  fenerbahce: {
    home: { primary: '#ffed00', secondary: '#002d72', accent: '#ffffff', shorts: '#002d72', socks: '#002d72', pattern: 'stripes', gkColor: '#16a34a' },
    away: { primary: '#002d72', secondary: '#ffed00', accent: '#ffffff', shorts: '#002d72', socks: '#002d72', pattern: 'solid', gkColor: '#ca8a04' },
  },
  besiktas: {
    home: { primary: '#ffffff', secondary: '#111111', accent: '#e30a17', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#111111', secondary: '#ffffff', accent: '#e30a17', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#16a34a' },
  },

  // === AMÉRICA DO SUL ===
  riverplate: {
    home: { primary: '#ffffff', secondary: '#eb172b', accent: '#111111', shorts: '#111111', socks: '#ffffff', pattern: 'sash', gkColor: '#0284c7' },
    away: { primary: '#eb172b', secondary: '#ffffff', accent: '#111111', shorts: '#eb172b', socks: '#eb172b', pattern: 'sash', gkColor: '#16a34a' },
    third: { primary: '#111111', secondary: '#eb172b', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'sash', gkColor: '#ca8a04' },
  },
  bocajuniors: {
    home: { primary: '#003876', secondary: '#f3b21b', accent: '#ffffff', shorts: '#003876', socks: '#003876', pattern: 'band', gkColor: '#16a34a' },
    away: { primary: '#f3b21b', secondary: '#003876', accent: '#ffffff', shorts: '#003876', socks: '#f3b21b', pattern: 'band', gkColor: '#dc2626' },
    third: { primary: '#ffffff', secondary: '#003876', accent: '#f3b21b', shorts: '#003876', socks: '#ffffff', pattern: 'band', gkColor: '#0284c7' },
  },
  racingclub: {
    home: { primary: '#56b4e9', secondary: '#ffffff', accent: '#003876', shorts: '#003876', socks: '#ffffff', pattern: 'stripes', gkColor: '#1e293b' },
    away: { primary: '#002c6c', secondary: '#56b4e9', accent: '#ffffff', shorts: '#002c6c', socks: '#002c6c', pattern: 'solid', gkColor: '#ca8a04' },
  },
  independiente: {
    home: { primary: '#d2122e', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#d2122e', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#ffffff', secondary: '#d2122e', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'sash', gkColor: '#16a34a' },
  },
  sanlorenzo: {
    home: { primary: '#002c6c', secondary: '#d2122e', accent: '#ffffff', shorts: '#002c6c', socks: '#002c6c', pattern: 'stripes', gkColor: '#ca8a04' },
    away: { primary: '#ffffff', secondary: '#002c6c', accent: '#d2122e', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#16a34a' },
  },
  estudiantes: {
    home: { primary: '#d2122e', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#d2122e', pattern: 'stripes', gkColor: '#16a34a' },
    away: { primary: '#111111', secondary: '#d2122e', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'sash', gkColor: '#0284c7' },
  },
  velez: {
    home: { primary: '#ffffff', secondary: '#004b93', accent: '#004b93', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#1e293b' },
    away: { primary: '#004b93', secondary: '#ffffff', accent: '#ffffff', shorts: '#004b93', socks: '#004b93', pattern: 'band', gkColor: '#ca8a04' },
  },
  penarol: {
    home: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#111111', secondary: '#facc15', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'band', gkColor: '#16a34a' },
  },
  nacionaluru: {
    home: { primary: '#ffffff', secondary: '#003893', accent: '#d2122e', shorts: '#003893', socks: '#003893', pattern: 'band', gkColor: '#16a34a' },
    away: { primary: '#003893', secondary: '#ffffff', accent: '#d2122e', shorts: '#003893', socks: '#003893', pattern: 'solid', gkColor: '#ca8a04' },
  },
  atleticonacional: {
    home: { primary: '#007a33', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#007a33', pattern: 'stripes', gkColor: '#1e293b' },
    away: { primary: '#064e3b', secondary: '#10b981', accent: '#ffffff', shorts: '#064e3b', socks: '#064e3b', pattern: 'solid', gkColor: '#ca8a04' },
  },
  colocolo: {
    home: { primary: '#ffffff', secondary: '#111111', accent: '#d2122e', shorts: '#111111', socks: '#ffffff', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#111111', secondary: '#ffffff', accent: '#d2122e', shorts: '#ffffff', socks: '#111111', pattern: 'solid', gkColor: '#16a34a' },
  },

  // === MLS, LIGA MX, ÁFRICA & ÁSIA ===
  intermiami: {
    home: { primary: '#f7b5cd', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#f7b5cd', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#111111', secondary: '#f7b5cd', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#ca8a04' },
  },
  america_mex: {
    home: { primary: '#facc15', secondary: '#002d62', accent: '#d2122e', shorts: '#002d62', socks: '#facc15', pattern: 'solid', gkColor: '#16a34a' },
    away: { primary: '#002d62', secondary: '#facc15', accent: '#d2122e', shorts: '#002d62', socks: '#002d62', pattern: 'solid', gkColor: '#ca8a04' },
  },
  chivas: {
    home: { primary: '#d2122e', secondary: '#ffffff', accent: '#002d62', shorts: '#002d62', socks: '#ffffff', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#ffffff', secondary: '#002d62', accent: '#d2122e', shorts: '#002d62', socks: '#ffffff', pattern: 'band', gkColor: '#16a34a' },
  },
  alhilal: {
    home: { primary: '#0047a0', secondary: '#ffffff', accent: '#38bdf8', shorts: '#0047a0', socks: '#0047a0', pattern: 'solid', gkColor: '#ca8a04' },
    away: { primary: '#ffffff', secondary: '#0047a0', accent: '#38bdf8', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
  },
  alnassr: {
    home: { primary: '#facc15', secondary: '#003893', accent: '#ffffff', shorts: '#003893', socks: '#facc15', pattern: 'solid', gkColor: '#16a34a' },
    away: { primary: '#003893', secondary: '#facc15', accent: '#ffffff', shorts: '#003893', socks: '#003893', pattern: 'solid', gkColor: '#ca8a04' },
  },
  alittihad: {
    home: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
    away: { primary: '#111111', secondary: '#facc15', accent: '#ffffff', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#16a34a' },
  },
  alahlisaudi: {
    home: { primary: '#007a3d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#007a3d', pattern: 'solid', gkColor: '#1e293b' },
    away: { primary: '#0f172a', secondary: '#007a3d', accent: '#d4af37', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#ca8a04' },
  },
  alahly: {
    home: { primary: '#d2122e', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#d2122e', pattern: 'solid', gkColor: '#16a34a' },
    away: { primary: '#0f172a', secondary: '#d2122e', accent: '#facc15', shorts: '#0f172a', socks: '#0f172a', pattern: 'solid', gkColor: '#0284c7' },
  },

  // === SELEÇÕES NACIONAIS (COPA DO MUNDO FIFA — TITULAR E RESERVA OFICIAIS) ===
  sel_bra: {
    home: { primary: '#facc15', secondary: '#009c3b', accent: '#002776', shorts: '#002776', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
    away: { primary: '#003893', secondary: '#facc15', accent: '#009c3b', shorts: '#ffffff', socks: '#003893', pattern: 'solid', gkColor: '#111827' },
  },
  sel_arg: {
    home: { primary: '#75aadb', secondary: '#ffffff', accent: '#facc15', shorts: '#111827', socks: '#ffffff', pattern: 'stripes', gkColor: '#16a34a' },
    away: { primary: '#0f2454', secondary: '#75aadb', accent: '#facc15', shorts: '#0f2454', socks: '#0f2454', pattern: 'solid', gkColor: '#dc2626' },
  },
  sel_fra: {
    home: { primary: '#002654', secondary: '#ffffff', accent: '#ed2939', shorts: '#ffffff', socks: '#ed2939', pattern: 'solid', gkColor: '#facc15' },
    away: { primary: '#ffffff', secondary: '#002654', accent: '#ed2939', shorts: '#002654', socks: '#ffffff', pattern: 'stripes', gkColor: '#16a34a' },
  },
  sel_esp: {
    home: { primary: '#aa151b', secondary: '#f1bf00', accent: '#0038a8', shorts: '#0038a8', socks: '#aa151b', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#fef08a', secondary: '#aa151b', accent: '#0038a8', shorts: '#0038a8', socks: '#fef08a', pattern: 'solid', gkColor: '#16a34a' },
  },
  sel_eng: {
    home: { primary: '#ffffff', secondary: '#002366', accent: '#ce1124', shorts: '#002366', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
    away: { primary: '#3b0764', secondary: '#facc15', accent: '#ffffff', shorts: '#3b0764', socks: '#3b0764', pattern: 'solid', gkColor: '#0284c7' },
  },
  sel_ger: {
    home: { primary: '#ffffff', secondary: '#111111', accent: '#dd0000', shorts: '#111111', socks: '#ffffff', pattern: 'band', gkColor: '#0284c7' },
    away: { primary: '#a21caf', secondary: '#0f172a', accent: '#ffffff', shorts: '#0f172a', socks: '#a21caf', pattern: 'solid', gkColor: '#16a34a' },
  },
  sel_por: {
    home: { primary: '#da291c', secondary: '#006600', accent: '#ffcc00', shorts: '#006600', socks: '#da291c', pattern: 'half', gkColor: '#1e293b' },
    away: { primary: '#f8fafc', secondary: '#003893', accent: '#da291c', shorts: '#003893', socks: '#f8fafc', pattern: 'solid', gkColor: '#ca8a04' },
  },
  sel_ned: {
    home: { primary: '#ff6600', secondary: '#ffffff', accent: '#21468b', shorts: '#ff6600', socks: '#ff6600', pattern: 'solid', gkColor: '#0f172a' },
    away: { primary: '#0f2454', secondary: '#ff6600', accent: '#ffffff', shorts: '#0f2454', socks: '#0f2454', pattern: 'solid', gkColor: '#16a34a' },
  },
  sel_ita: {
    home: { primary: '#0066cc', secondary: '#ffffff', accent: '#009246', shorts: '#ffffff', socks: '#0066cc', pattern: 'solid', gkColor: '#eab308' },
    away: { primary: '#ffffff', secondary: '#0066cc', accent: '#009246', shorts: '#0066cc', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
  },
  sel_uru: {
    home: { primary: '#56a0d3', secondary: '#ffffff', accent: '#facc15', shorts: '#111827', socks: '#111827', pattern: 'solid', gkColor: '#eab308' },
    away: { primary: '#ffffff', secondary: '#56a0d3', accent: '#0f172a', shorts: '#111827', socks: '#ffffff', pattern: 'band', gkColor: '#16a34a' },
  },
  sel_col: {
    home: { primary: '#fcd116', secondary: '#003893', accent: '#ce1126', shorts: '#003893', socks: '#ce1126', pattern: 'solid', gkColor: '#0f172a' },
    away: { primary: '#111827', secondary: '#f97316', accent: '#fcd116', shorts: '#111827', socks: '#111827', pattern: 'solid', gkColor: '#0284c7' },
  },
  sel_bel: {
    home: { primary: '#8b1e24', secondary: '#ffd100', accent: '#111111', shorts: '#111111', socks: '#8b1e24', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#7dd3fc', secondary: '#ffffff', accent: '#1e293b', shorts: '#5b3a29', socks: '#7dd3fc', pattern: 'solid', gkColor: '#16a34a' },
  },
  sel_cro: {
    home: { primary: '#ff0000', secondary: '#ffffff', accent: '#171796', shorts: '#ffffff', socks: '#171796', pattern: 'hoops', gkColor: '#0f172a' },
    away: { primary: '#171796', secondary: '#ff0000', accent: '#ffffff', shorts: '#171796', socks: '#171796', pattern: 'sash', gkColor: '#16a34a' },
  },
  sel_jpn: {
    home: { primary: '#002366', secondary: '#ffffff', accent: '#e60026', shorts: '#002366', socks: '#002366', pattern: 'solid', gkColor: '#f59e0b' },
    away: { primary: '#ffffff', secondary: '#e60026', accent: '#002366', shorts: '#002366', socks: '#ffffff', pattern: 'solid', gkColor: '#16a34a' },
  },
  sel_usa: {
    home: { primary: '#ffffff', secondary: '#002868', accent: '#bf0a30', shorts: '#002868', socks: '#ffffff', pattern: 'band', gkColor: '#f59e0b' },
    away: { primary: '#002868', secondary: '#bf0a30', accent: '#ffffff', shorts: '#002868', socks: '#002868', pattern: 'sash', gkColor: '#16a34a' },
  },
  sel_mex: {
    home: { primary: '#006847', secondary: '#ffffff', accent: '#ce1126', shorts: '#ffffff', socks: '#ce1126', pattern: 'solid', gkColor: '#111827' },
    away: { primary: '#f5f0e6', secondary: '#006847', accent: '#ce1126', shorts: '#006847', socks: '#f5f0e6', pattern: 'solid', gkColor: '#0284c7' },
  },
  sel_mar: {
    home: { primary: '#c1272d', secondary: '#006233', accent: '#ffffff', shorts: '#006233', socks: '#c1272d', pattern: 'solid', gkColor: '#1e293b' },
    away: { primary: '#ffffff', secondary: '#c1272d', accent: '#006233', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#0284c7' },
  },
  sel_kor: {
    home: { primary: '#cd2e3a', secondary: '#0047a0', accent: '#ffffff', shorts: '#0047a0', socks: '#cd2e3a', pattern: 'solid', gkColor: '#0284c7' },
    away: { primary: '#111111', secondary: '#cd2e3a', accent: '#0047a0', shorts: '#111111', socks: '#111111', pattern: 'solid', gkColor: '#16a34a' },
  },
};

export function resolveClubKitColors(
  clubId: string,
  baseColors: ClubColors,
  choice: KitChoice = 'home'
): ClubColors {
  const preset = CLUB_KIT_PRESETS[clubId]?.[choice];
  if (preset) return preset;

  if (choice === 'home') return baseColors;

  if (choice === 'away') {
    const pLower = baseColors.primary.toLowerCase();
    const isLightPrimary =
      pLower === '#ffffff' ||
      pLower === '#f8fafc' ||
      pLower === '#f5f5f5' ||
      pLower === '#f5f0dc' ||
      pLower === '#f5f0e6';
    const isYellowPrimary = pLower === '#facc15' || pLower === '#fbe100' || pLower === '#ffcd00' || pLower === '#fedd00' || pLower === '#fde100';
    const awayPrimary = isLightPrimary
      ? (baseColors.secondary.toLowerCase() !== '#ffffff' ? '#0f172a' : '#111827')
      : isYellowPrimary
      ? baseColors.secondary
      : '#f8fafc';
    const awaySecondary = isLightPrimary || isYellowPrimary ? baseColors.primary : baseColors.primary;
    return {
      primary: awayPrimary,
      secondary: awaySecondary,
      accent: baseColors.accent === awayPrimary ? baseColors.primary : baseColors.accent,
      shorts: isLightPrimary ? '#0f172a' : baseColors.primary,
      socks: awayPrimary,
      pattern: baseColors.pattern === 'solid' ? 'band' : baseColors.pattern,
      gkColor: baseColors.gkColor === '#f59e0b' ? '#0ea5e9' : '#f59e0b',
    };
  }

  // Third / Alternative kit
  return {
    primary: '#0f172a',
    secondary: baseColors.accent === '#ffffff' ? baseColors.primary : baseColors.accent,
    accent: baseColors.primary,
    shorts: '#020617',
    socks: baseColors.accent === '#ffffff' ? baseColors.primary : baseColors.accent,
    pattern: baseColors.pattern === 'hoops' ? 'stripes' : 'sash',
    gkColor: '#ec4899',
  };
}

export function getClubKitColors(club: Club, choice: KitChoice = 'home'): ClubColors {
  const customVariant = club.customKits?.[choice];
  if (customVariant) {
    return {
      primary: customVariant.primary,
      secondary: customVariant.secondary,
      accent: customVariant.accent,
      shorts: customVariant.shorts,
      socks: customVariant.socks,
      pattern: customVariant.pattern,
      gkColor: customVariant.gkColor,
    };
  }
  return resolveClubKitColors(club.id, club.colors, choice);
}

export type BroadcastCategory = 'TV Aberta' | 'Pay-Per-View' | 'TV Fechada' | 'Streaming';

export type BroadcastSurfaceVariant =
  | 'tv_aberta_classic'
  | 'tv_aberta_retro'
  | 'ppv_premiere'
  | 'ppv_ultra'
  | 'ppv_noir'
  | 'cable_navy'
  | 'stream_bold';

export interface BroadcastProfile {
  id: BroadcastStyle;
  name: string;
  category: BroadcastCategory;
  badgeText: string;
  shortLabel: string;
  surfaceVariant: BroadcastSurfaceVariant;
  headerBg: string;
  panelText: string;
  secondaryBg: string;
  accentBg: string;
  accentText: string;
  clockBg: string;
  clockText: string;
  clockSubText: string;
  borderColor: string;
  tagline: string;
  narratorStyle: string;
}

export const BROADCAST_PROFILES: Record<BroadcastStyle, BroadcastProfile> = {
  tv_aberta: {
    id: 'tv_aberta',
    name: 'TV Aberta Clássica (Estilo Globo)',
    category: 'TV Aberta',
    badgeText: 'TV ABERTA',
    shortLabel: 'TV Clássica',
    surfaceVariant: 'tv_aberta_classic',
    headerBg: '#f8fafc',
    panelText: '#0f172a',
    secondaryBg: '#e2e8f0',
    accentBg: '#eab308',
    accentText: '#0f172a',
    clockBg: '#0f172a',
    clockText: '#ffffff',
    clockSubText: '#facc15',
    borderColor: '#cbd5e1',
    tagline: 'Placar claro nacional de domingo em rede aberta',
    narratorStyle: 'Bordões clássicos da TV aberta brasileira',
  },
  tv_domingo: {
    id: 'tv_domingo',
    name: 'TV Aberta Domingão (Verde & Ouro)',
    category: 'TV Aberta',
    badgeText: 'FUTEBOL TV',
    shortLabel: 'Domingão',
    surfaceVariant: 'tv_aberta_retro',
    headerBg: '#fffdf5',
    panelText: '#0c1a36',
    secondaryBg: '#eff6ff',
    accentBg: '#1d4ed8',
    accentText: '#ffffff',
    clockBg: '#172554',
    clockText: '#ffffff',
    clockSubText: '#fde047',
    borderColor: '#93c5fd',
    tagline: 'Grafismo editorial clássico das tardes de domingo na TV aberta',
    narratorStyle: 'Narração popular vibrante de grande audiência nacional',
  },
  premiere: {
    id: 'premiere',
    name: 'Premiere FC (Pay-Per-View)',
    category: 'Pay-Per-View',
    badgeText: 'PREMIERE',
    shortLabel: 'Premiere PPV',
    surfaceVariant: 'ppv_premiere',
    headerBg: '#09150f',
    panelText: '#f8fafc',
    secondaryBg: '#112219',
    accentBg: '#16a34a',
    accentText: '#ffffff',
    clockBg: '#050b08',
    clockText: '#ffffff',
    clockSubText: '#4ade80',
    borderColor: 'rgba(74, 222, 128, 0.28)',
    tagline: 'Placar escuro oficial de estádio no pay-per-view',
    narratorStyle: 'Narração técnica e vibrante de estádio cheio',
  },
  ppv_ultra: {
    id: 'ppv_ultra',
    name: 'PPV Arena 4K (Pay-Per-View UHD)',
    category: 'Pay-Per-View',
    badgeText: 'PPV · 4K',
    shortLabel: 'PPV 4K',
    surfaceVariant: 'ppv_ultra',
    headerBg: '#0b0e14',
    panelText: '#f8fafc',
    secondaryBg: '#161b26',
    accentBg: '#f59e0b',
    accentText: '#090b10',
    clockBg: '#111622',
    clockText: '#ffffff',
    clockSubText: '#fbbf24',
    borderColor: 'rgba(245, 158, 11, 0.35)',
    tagline: 'Grafismo metálico escuro com cápsula de placar central e faixas dos clubes',
    narratorStyle: 'Transmissão premium de arena com foco no espetáculo',
  },
  ppv_noir: {
    id: 'ppv_noir',
    name: 'PPV Clássico Noir (Pay-Per-View VIP)',
    category: 'Pay-Per-View',
    badgeText: 'PPV VIP',
    shortLabel: 'PPV Noir',
    surfaceVariant: 'ppv_noir',
    headerBg: '#0e0a0e',
    panelText: '#ffffff',
    secondaryBg: '#1a121b',
    accentBg: '#dc2626',
    accentText: '#ffffff',
    clockBg: '#070507',
    clockText: '#ffffff',
    clockSubText: '#f87171',
    borderColor: 'rgba(248, 113, 113, 0.32)',
    tagline: 'Visual noturno exclusivo de grandes decisões e clássicos PPV',
    narratorStyle: 'Narração intensa e dramática de noite decisiva',
  },
  sportv: {
    id: 'sportv',
    name: 'SporTV HD (Canal Campeão)',
    category: 'TV Fechada',
    badgeText: 'SPORTV',
    shortLabel: 'SporTV',
    surfaceVariant: 'cable_navy',
    headerBg: '#081422',
    panelText: '#f8fafc',
    secondaryBg: '#0f2238',
    accentBg: '#2563eb',
    accentText: '#ffffff',
    clockBg: '#050d17',
    clockText: '#ffffff',
    clockSubText: '#60a5fa',
    borderColor: 'rgba(96, 165, 250, 0.28)',
    tagline: 'Análise tática e estatísticas em tempo real',
    narratorStyle: 'Comentários táticos detalhados e leitura de jogo',
  },
  caze_stream: {
    id: 'caze_stream',
    name: 'Live Stream BR (Estilo CazéTV)',
    category: 'Streaming',
    badgeText: 'LIVE BR',
    shortLabel: 'Stream BR',
    surfaceVariant: 'stream_bold',
    headerBg: '#160b1d',
    panelText: '#ffffff',
    secondaryBg: '#241330',
    accentBg: '#f97316',
    accentText: '#090d16',
    clockBg: '#0d0612',
    clockText: '#ffffff',
    clockSubText: '#fb923c',
    borderColor: 'rgba(251, 146, 60, 0.34)',
    tagline: 'Resenha, energia da torcida e futebol raiz',
    narratorStyle: 'Narração descontraída, popular e cheia de adrenalina',
  },
};
