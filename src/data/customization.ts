import {
  CoachSidelineStyle,
  CustomCoachOutfit,
  CustomCoachProfile,
  FcCelebrationStyle,
  FcPlayStyleId,
  RunningStyleId,
  ShootingStyleId,
  SquadPlayer,
  SquadPlayerOverride,
} from '../types/football';
import { computeOverallFromAttributes } from './careerUtils';

export const FC_PLAYSTYLES: {
  id: FcPlayStyleId;
  label: string;
  tag: string;
  desc: string;
  accentHex: string;
}[] = [
  {
    id: 'finesse_shot',
    label: 'Chute Colocado +',
    tag: 'COLOCADO',
    desc: 'Finalização com curva precisa no ângulo e precisão elevada.',
    accentHex: '#10b981',
  },
  {
    id: 'trivela',
    label: 'Trivela +',
    tag: 'TRIVELA',
    desc: 'Chute de três dedos com efeito lateral intenso fora da área.',
    accentHex: '#f59e0b',
  },
  {
    id: 'power_shot',
    label: 'Chute Potente +',
    tag: 'BOMBA',
    desc: 'Disparo explosivo com velocidade +12% e impacto no goleiro.',
    accentHex: '#ef4444',
  },
  {
    id: 'speed_dribbler',
    label: 'Velocista +',
    tag: 'VELOZ',
    desc: 'Passada explosiva em arrancadas com condução rápida em velocidade.',
    accentHex: '#38bdf8',
  },
  {
    id: 'incisive_pass',
    label: 'Passe Incisivo +',
    tag: 'MAESTRO',
    desc: 'Enfiadas de bola milimétricas que rasgam a defesa adversária.',
    accentHex: '#a78bfa',
  },
  {
    id: 'quick_step',
    label: 'Passo Rápido +',
    tag: 'ÁGIL',
    desc: 'Mudança de direção elétrica nos primeiros metros do drible.',
    accentHex: '#22d3ee',
  },
  {
    id: 'aerial_fortress',
    label: 'Fortaleza Aérea +',
    tag: 'XERIFE',
    desc: 'Imposição física nos duelos, corpo firme e recuperação de bola.',
    accentHex: '#fb923c',
  },
  {
    id: 'chip_shot',
    label: 'Cavadinha +',
    tag: 'CAVADA',
    desc: 'Toque sutil por cima do goleiro em situações de 1x1.',
    accentHex: '#fde047',
  },
];

export const RUNNING_STYLES: { id: RunningStyleId; label: string; desc: string }[] = [
  { id: 'explosivo', label: 'Explosivo', desc: 'Tronco inclinado e braços rápidos no arranque' },
  { id: 'elegante', label: 'Elegante', desc: 'Passada longa, tronco ereto e equilíbrio clássico' },
  { id: 'potente', label: 'Potente', desc: 'Passada larga e braços firmes de imposição física' },
  { id: 'agil', label: 'Ágil / Baixo', desc: 'Centro de gravidade baixo e passadas curtas velozes' },
];

export const SHOOTING_STYLES: { id: ShootingStyleId; label: string; desc: string }[] = [
  { id: 'colocado', label: 'Chute Colocado', desc: 'Curva aberta no canto com giro do tronco' },
  { id: 'bomba', label: 'Bomba Direta', desc: 'Armada potente com follow-through de força' },
  { id: 'trivela', label: 'Trivela / Curva', desc: 'Batida inclinada com efeito acentuado' },
  { id: 'cavadinha', label: 'Cavadinha Sutil', desc: 'Finalização alta por cobertura' },
];

export const COACH_OUTFIT_OPTIONS: { id: CustomCoachOutfit; label: string; desc: string }[] = [
  { id: 'terno_executivo', label: 'Terno Executivo', desc: 'Paletó, camisa social e gravata do clube' },
  { id: 'agasalho_clube', label: 'Agasalho Oficial', desc: 'Conjunto esportivo oficial de beira de campo' },
  { id: 'social_esportivo', label: 'Social Esportivo', desc: 'Blazer moderno com calça slim' },
  { id: 'jaqueta_bone', label: 'Jaqueta & Boné', desc: 'Estilo treinador moderno com boné do clube' },
];

export const COACH_SIDELINE_STYLES: { id: CoachSidelineStyle; label: string; desc: string }[] = [
  { id: 'motivador', label: 'Motivador', desc: 'Gestos largos, incentivo constante e vibração' },
  { id: 'pressao_total', label: 'Pressão Intensa', desc: 'Sobe a linha com as mãos e cobra marcação' },
  { id: 'estrategista', label: 'Estrategista', desc: 'Analisa a prancheta tática e aponta posicionamento' },
  { id: 'elegante', label: 'Clássico Calmo', desc: 'Postura serena na área técnica' },
];

export const DEFAULT_COACH_PROFILE: CustomCoachProfile = {
  name: 'Renato Gaúcho BR',
  nationalityState: 'RJ',
  outfit: 'terno_executivo',
  suitColor: '#0f172a',
  accentColor: '#10b981',
  skinTone: '#c68b59',
  hairStyle: 'fade',
  hairColor: '#1c1917',
  beardStyle: 'stubble',
  glasses: false,
  cap: false,
  heightCm: 180,
  buildType: 'atletico',
  sidelineStyle: 'motivador',
  preferredFormation: '4-3-3',
};

export interface CelebrationOption {
  id: FcCelebrationStyle;
  label: string;
  inspiredBy: string;
  category: 'viral' | 'brasil' | 'mundial';
  tag: string;
  desc: string;
}

export const CELEBRATION_CATALOG: CelebrationOption[] = [
  {
    id: 'passinho_jamal',
    label: 'Passinho do Jamal',
    inspiredBy: 'Viral BR / Brega Funk',
    category: 'viral',
    tag: 'VIRAL BR',
    desc: 'Molejo rápido nos pés, giro de quadril e braços marcando o ritmo viral dos gramados.',
  },
  {
    id: 'griddy',
    label: 'The Griddy',
    inspiredBy: 'Viral Mundial / Pulisic',
    category: 'viral',
    tag: 'TREND',
    desc: 'Passos alternados saltitantes com braços balançando e óculos com as mãos.',
  },
  {
    id: 'paqueta_dance',
    label: 'Dancinha do Paquetá',
    inspiredBy: 'Lucas Paquetá',
    category: 'brasil',
    tag: 'SAMBA',
    desc: 'Swing leve nos ombros com passinho animado e mãos balançando na frente.',
  },
  {
    id: 'baila_vini',
    label: 'Baila Vini Jr.',
    inspiredBy: 'Vinícius Júnior',
    category: 'brasil',
    tag: 'BAILA',
    desc: 'Ginga brasileira com pisada ritmada, ombro solto e braços abertos para a torcida.',
  },
  {
    id: 'gabigol_flex',
    label: 'Muque do Artilheiro',
    inspiredBy: 'Gabigol / Fla',
    category: 'brasil',
    tag: 'CLÁSSICA',
    desc: 'Base firme de frente para a arquibancada exibindo o duplo bíceps.',
  },
  {
    id: 'pigeon_dance',
    label: 'Dança do Pombo',
    inspiredBy: 'Richarlison',
    category: 'brasil',
    tag: 'VIRAL BR',
    desc: 'Cabeça no ritmo do pombo com cotovelos abertos e passinhos laterais.',
  },
  {
    id: 'cold_palmer',
    label: 'Tá Frio (Ice Cold)',
    inspiredBy: 'Cole Palmer',
    category: 'viral',
    tag: 'GELADO',
    desc: 'Braços cruzados esfregando os ombros sinalizando sangue frio na decisão.',
  },
  {
    id: 'mbappe_arms',
    label: 'Braços Cruzados',
    inspiredBy: 'Kylian Mbappé',
    category: 'mundial',
    tag: 'ICÔNICA',
    desc: 'Postura imponente com braços cruzados e olhar confiante para a câmera.',
  },
  {
    id: 'siuuu',
    label: 'Siuuu!',
    inspiredBy: 'Cristiano Ronaldo',
    category: 'mundial',
    tag: 'LENDÁRIA',
    desc: 'Salto explosivo com abertura total dos braços e brado no ar.',
  },
  {
    id: 'jump_dance',
    label: 'Braços Abertos (Hey Jude)',
    inspiredBy: 'Jude Bellingham',
    category: 'mundial',
    tag: 'MUNDIAL',
    desc: 'Salto firme abrindo os dois braços diante da torcida em êxtase.',
  },
  {
    id: 'knee_slide',
    label: 'Deslizada no Gramado',
    inspiredBy: 'Drogba / Estrelas',
    category: 'mundial',
    tag: 'CLÁSSICA',
    desc: 'Deslizada longa de joelhos levantando grama e abrindo os braços.',
  },
  {
    id: 'motorbike',
    label: 'Acelerando a Moto',
    inspiredBy: 'Ousmane Dembélé',
    category: 'viral',
    tag: 'ESTILO',
    desc: 'Inclina o corpo como numa moto e acelera o punho direito com força.',
  },
  {
    id: 'balance',
    label: 'Equilíbrio (Aviãozinho)',
    inspiredBy: 'Bruno Fernandes',
    category: 'mundial',
    tag: 'TÉCNICA',
    desc: 'Perna levantada e braços abertos em asa mantendo o equilíbrio.',
  },
  {
    id: 'predator',
    label: 'Garra do Predador',
    inspiredBy: 'Haaland / Cavani',
    category: 'mundial',
    tag: 'FEROZ',
    desc: 'Postura agachada intensa com garras prontas após estufar a rede.',
  },
  {
    id: 'nap',
    label: 'Hora da Soneca',
    inspiredBy: 'Stephen Curry / Estrelas',
    category: 'viral',
    tag: 'NIGHT NIGHT',
    desc: 'Mãos juntas ao lado do rosto mandando o adversário dormir cedo.',
  },
  {
    id: 'shhh',
    label: 'Silêncio (Shhh)',
    inspiredBy: 'Arshavin / Silenciando',
    category: 'mundial',
    tag: 'PROVOCAÇÃO',
    desc: 'Dedos nos lábios pedindo silêncio ao estádio rival durante a corrida.',
  },
  {
    id: 'fist_pump',
    label: 'Soco no Ar',
    inspiredBy: 'Clássica do Futebol',
    category: 'mundial',
    tag: 'RAÇA',
    desc: 'Explosão pura socando o ar em direção à arquibancada.',
  },
];

export const COACH_STORAGE_KEY = 'fsm_br_coach_profile_v1';
export const SQUAD_OVERRIDES_STORAGE_KEY = 'fsm_br_squad_overrides_v1';
export const PREF_CELEBRATION_STORAGE_KEY = 'fsm_br_preferred_celebration_v1';

export function loadPreferredCelebration(): FcCelebrationStyle | 'auto' {
  try {
    const raw = localStorage.getItem(PREF_CELEBRATION_STORAGE_KEY);
    if (!raw || raw === 'auto') return 'auto';
    if (CELEBRATION_CATALOG.some((c) => c.id === raw)) {
      return raw as FcCelebrationStyle;
    }
  } catch {
    // ignore
  }
  return 'auto';
}

export function savePreferredCelebration(style: FcCelebrationStyle | 'auto') {
  try {
    localStorage.setItem(PREF_CELEBRATION_STORAGE_KEY, style);
  } catch {
    // ignore
  }
}

export function getSquadPlayerKey(clubId: string, player: Pick<SquadPlayer, 'id' | 'number' | 'name'>, index: number): string {
  return player.id ? `${clubId}::${player.id}` : `${clubId}::slot-${index}::${player.name.toLowerCase()}`;
}

export function inferDefaultFcPlayStyle(player: SquadPlayer): FcPlayStyleId {
  if (player.fcPlayStyle) return player.fcPlayStyle;
  if (player.position === 'ZAG' || player.position === 'GOL') return 'aerial_fortress';
  if (player.position === 'MEI') return 'incisive_pass';
  if (player.position === 'VOL') return 'incisive_pass';
  if ((player.pace ?? 75) >= 85) return 'speed_dribbler';
  if ((player.shooting ?? 75) >= 82) return 'finesse_shot';
  return 'quick_step';
}

export function squadPlayerToOverride(
  clubId: string,
  player: SquadPlayer,
  index: number
): SquadPlayerOverride {
  const bType =
    player.bodyType ??
    (player.buildScale && player.buildScale >= 1.08
      ? 'forte'
      : player.buildScale && player.buildScale <= 0.94
      ? 'esguio'
      : player.position === 'ZAG' || player.position === 'GOL'
      ? 'forte'
      : 'atletico');
  const heightCm = player.heightCm ?? (player.heightScale ? Math.round(player.heightScale * 178) : 179);
  const weightKg =
    player.weightKg ??
    (bType === 'esguio' ? 67 : bType === 'forte' ? 88 : bType === 'musculoso' ? 81 : 75);
  const muscleTone =
    player.muscleTone ??
    (bType === 'musculoso' ? 88 : bType === 'forte' ? 76 : bType === 'atletico' ? 70 : 54);
  return {
    clubId,
    playerKey: getSquadPlayerKey(clubId, player, index),
    originalName: player.name,
    name: player.name,
    number: player.number,
    position: player.position,
    preferredFoot: player.preferredFoot ?? 'Direito',
    skinTone: player.skinTone,
    hairStyle: player.hairStyle ?? 'short',
    hairColor: player.hairColor,
    beardStyle: player.beardStyle ?? 'none',
    bootColor: player.bootColor ?? '#10b981',
    heightCm: Math.max(162, Math.min(202, heightCm)),
    weightKg: Math.max(58, Math.min(106, weightKg)),
    muscleTone: Math.max(20, Math.min(100, muscleTone)),
    buildType: bType,
    fcPlayStyle: inferDefaultFcPlayStyle(player),
    runningStyle: player.runningStyle ?? (player.position === 'ATA' ? 'explosivo' : 'elegante'),
    shootingStyle: player.shootingStyle ?? (player.position === 'ATA' ? 'colocado' : 'bomba'),
    celebrationStyle: player.celebrationStyle,
    skillMoves: player.skillMoves ?? (player.position === 'ATA' || player.position === 'MEI' ? 4 : 3),
    weakFoot: player.weakFoot ?? 4,
    workRateAtt: player.workRateAtt ?? (player.position === 'ZAG' || player.position === 'GOL' ? 'Médio' : 'Alto'),
    workRateDef: player.workRateDef ?? (player.position === 'ZAG' || player.position === 'VOL' ? 'Alto' : 'Médio'),
    attributes: {
      pace: player.pace,
      shooting: player.shooting,
      passing: player.passing,
      dribbling: player.dribbling ?? Math.max(55, player.passing - 2),
      defending: player.defending ?? (player.position === 'ZAG' || player.position === 'VOL' ? player.rating + 2 : 52),
      physical: player.physical ?? Math.max(58, player.rating - 2),
    },
  };
}

export function overrideToSquadPlayer(base: SquadPlayer, ov: SquadPlayerOverride): SquadPlayer {
  const newOvr = computeOverallFromAttributes(ov.attributes, ov.position);
  const weightKg = ov.weightKg ?? (ov.buildType === 'esguio' ? 67 : ov.buildType === 'forte' ? 88 : ov.buildType === 'musculoso' ? 81 : 75);
  const muscleTone = ov.muscleTone ?? (ov.buildType === 'musculoso' ? 88 : ov.buildType === 'forte' ? 76 : ov.buildType === 'atletico' ? 70 : 54);
  const baseBuildScale =
    ov.buildType === 'esguio'
      ? 0.9
      : ov.buildType === 'forte'
      ? 1.14
      : ov.buildType === 'musculoso'
      ? 1.1
      : 1.0;
  const buildScale = Number(
    Math.max(0.84, Math.min(1.24, baseBuildScale + ((weightKg - 75) / 100) * 0.35)).toFixed(3)
  );
  const heightScale = Math.max(0.9, Math.min(1.15, ov.heightCm / 178));
  return {
    ...base,
    name: ov.name.trim() || base.name,
    number: ov.number,
    position: ov.position,
    rating: newOvr,
    pace: ov.attributes.pace,
    shooting: ov.attributes.shooting,
    passing: ov.attributes.passing,
    dribbling: ov.attributes.dribbling,
    defending: ov.attributes.defending,
    physical: ov.attributes.physical,
    preferredFoot: ov.preferredFoot,
    skinTone: ov.skinTone,
    hairStyle: ov.hairStyle,
    hairColor: ov.hairColor,
    beardStyle: ov.beardStyle,
    bootColor: ov.bootColor,
    heightCm: ov.heightCm,
    weightKg,
    muscleTone,
    heightScale,
    buildScale,
    bodyType: ov.buildType,
    fcPlayStyle: ov.fcPlayStyle,
    runningStyle: ov.runningStyle,
    shootingStyle: ov.shootingStyle,
    celebrationStyle: ov.celebrationStyle,
    skillMoves: ov.skillMoves,
    weakFoot: ov.weakFoot,
    workRateAtt: ov.workRateAtt,
    workRateDef: ov.workRateDef,
  };
}

export function applySquadOverrides(
  clubId: string,
  baseSquad: SquadPlayer[],
  overrides: Record<string, SquadPlayerOverride> | undefined
): SquadPlayer[] {
  if (!overrides) return baseSquad;
  return baseSquad.map((p, idx) => {
    const key = getSquadPlayerKey(clubId, p, idx);
    const ov = overrides[key];
    return ov ? overrideToSquadPlayer(p, ov) : p;
  });
}
