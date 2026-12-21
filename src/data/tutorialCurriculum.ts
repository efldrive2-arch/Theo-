import { ControlBindings, ControlDeviceProfile, ConsoleButtonScheme } from '../types/football';

export type TutorialActionType =
  | 'move'
  | 'sprint'
  | 'pass'
  | 'through'
  | 'shield'
  | 'trap'
  | 'skill'
  | 'duel'
  | 'shoot'
  | 'finesse'
  | 'tackle'
  | 'goal'
  | 'celebrate';

export interface TutorialStepAction {
  action: TutorialActionType;
  label: string;
  controlToken: TutorialActionType;
}

export interface TutorialDrillModule {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  coachTip: string;
  actions: TutorialStepAction[];
}

export const TUTORIAL_SEEN_STORAGE_KEY = 'fsm_br_tutorial_seen_v1';
export const TUTORIAL_COMPLETED_ACTIONS_KEY = 'fsm_br_tutorial_actions_v1';

export const TUTORIAL_CURRICULUM: TutorialDrillModule[] = [
  {
    id: 'movement_sprint',
    number: '01',
    title: 'Movimentação & Arrancada',
    subtitle: 'Controle o ritmo com a bola dominada antes de acelerar no espaço vazio.',
    coachTip:
      'Dica Pro: Evite segurar a Arrancada o tempo todo perto da marcação. Solte o sprint ao mudar de direção para manter a bola colada no pé.',
    actions: [
      { action: 'move', label: 'Correr e conduzir a bola pelo gramado', controlToken: 'move' },
      { action: 'sprint', label: 'Acelerar na arrancada em espaço aberto', controlToken: 'sprint' },
    ],
  },
  {
    id: 'passing_vision',
    number: '02',
    title: 'Passe Curto & Lançamento',
    subtitle: 'Trabalhe a posse de bola e quebre a linha defensiva com passes em profundidade.',
    coachTip:
      'Dica Pro: Use o Passe Curto para girar o jogo rápido e acione o Lançamento (Enfiada) quando o atacante apontar nas costas do zagueiro.',
    actions: [
      { action: 'pass', label: 'Tocar a bola para um companheiro', controlToken: 'pass' },
      { action: 'through', label: 'Enfiar passe em profundidade na corrida', controlToken: 'through' },
    ],
  },
  {
    id: 'dribble_duel',
    number: '03',
    title: 'Proteção, Drible & Corpo',
    subtitle: 'Proteja a posse com o tronco, aplique elástico/pedalada e vença no ombro.',
    coachTip:
      'Dica Pro: Ao receber pressionado, ative a Proteção de Corpo para girar sobre o marcador. No 1 contra 1, use o Drible Curto para abrir ângulo de chute.',
    actions: [
      { action: 'trap', label: 'Dominar a bola com controle orientado', controlToken: 'trap' },
      { action: 'shield', label: 'Proteger a bola com o corpo (Shield)', controlToken: 'shield' },
      { action: 'skill', label: 'Aplicar drible/finta no adversário', controlToken: 'skill' },
      { action: 'duel', label: 'Disputar dividida de corpo no ataque', controlToken: 'duel' },
    ],
  },
  {
    id: 'finishing_finesse',
    number: '04',
    title: 'Finalização & Chute Colocado',
    subtitle: 'Dosagem de força na barra de chute e efeito colocado no canto do goleiro.',
    coachTip:
      'Dica Pro: Segure o Chute por um instante para calibrar a força sem isolar. Use o Chute Colocado na meia-lua para buscar a gaveta com curva.',
    actions: [
      { action: 'shoot', label: 'Finalizar no gol (barra de potência)', controlToken: 'shoot' },
      { action: 'finesse', label: 'Executar chute colocado com curva', controlToken: 'finesse' },
    ],
  },
  {
    id: 'defense_celebration',
    number: '05',
    title: 'Desarme, Gol & Comemoração',
    subtitle: 'Recupere a bola na marcação firme, marque o gol e comemore com estilo.',
    coachTip:
      'Dica Pro: Dê o bote no momento em que o atacante adiantar a bola. Quando marcar, escolha sua comemoração viral ou dance o Passinho do Jamal!',
    actions: [
      { action: 'tackle', label: 'Desarmar ou trocar para marcador mais próximo', controlToken: 'tackle' },
      { action: 'goal', label: 'Marcar um gol na partida', controlToken: 'goal' },
      { action: 'celebrate', label: 'Escolher e ativar comemoração após gol', controlToken: 'celebrate' },
    ],
  },
];

export const ALL_TUTORIAL_ACTIONS: TutorialActionType[] = TUTORIAL_CURRICULUM.flatMap((m) =>
  m.actions.map((a) => a.action)
);

function prettyKey(code: string): string {
  const c = (code || '').trim();
  if (!c) return '?';
  if (c.startsWith('Key')) return c.slice(3).toUpperCase();
  if (c.startsWith('Digit')) return c.slice(5);
  if (c === 'Space') return 'ESPAÇO';
  if (c === 'ShiftLeft' || c === 'ShiftRight') return 'SHIFT';
  if (c === 'ControlLeft' || c === 'ControlRight') return 'CTRL';
  if (c === 'ArrowUp') return '↑';
  if (c === 'ArrowDown') return '↓';
  if (c === 'ArrowLeft') return '←';
  if (c === 'ArrowRight') return '→';
  return c.toUpperCase();
}

export function getTutorialControlPrompt(
  token: TutorialStepAction['controlToken'],
  profile: ControlDeviceProfile,
  bindings: ControlBindings,
  consoleScheme?: ConsoleButtonScheme
): string {
  if (profile === 'console') {
    const scheme = consoleScheme || {
      pass: '✕ / A',
      through: '△ / Y',
      shoot: '◯ / B',
      sprint: 'R2 / RT',
      switchPlayer: 'L1 / LB',
      skillMove: 'R1 / RS',
      finesse: 'R1 + ◯',
    };
    switch (token) {
      case 'move':
        return 'Analógico L';
      case 'sprint':
        return scheme.sprint;
      case 'pass':
        return `${scheme.pass}`;
      case 'through':
        return scheme.through;
      case 'shield':
        return 'L2 / LT';
      case 'trap':
        return 'R1 / RB';
      case 'skill':
        return scheme.skillMove;
      case 'duel':
        return 'R3 / L2+R2';
      case 'shoot':
        return scheme.shoot;
      case 'finesse':
        return scheme.finesse;
      case 'tackle':
        return `${scheme.shoot} / ${scheme.switchPlayer}`;
      case 'goal':
        return `${scheme.shoot} (Na área)`;
      case 'celebrate':
        return 'Menu Comemoração / R1';
    }
  }

  if (profile === 'mobile' || profile === 'tablet') {
    switch (token) {
      case 'move':
        return 'Analógico Virtual';
      case 'sprint':
        return 'Botão CORRER';
      case 'pass':
        return 'Botão PASSE';
      case 'through':
        return 'Botão ENFIADA';
      case 'shield':
        return 'Botão PROTEGER';
      case 'trap':
        return 'Botão DOMINAR';
      case 'skill':
        return 'Botão DRIBLE';
      case 'duel':
        return 'Botão DUELO';
      case 'shoot':
        return 'Botão CHUTE';
      case 'finesse':
        return 'Botão COLOCADO';
      case 'tackle':
        return 'BOTE / TROCAR';
      case 'goal':
        return 'CHUTE / COLOCADO no Gol';
      case 'celebrate':
        return 'Seletor de Comemoração';
    }
  }

  // Desktop keyboard bindings
  switch (token) {
    case 'move':
      return `${prettyKey(bindings.up)}/${prettyKey(bindings.left)}/${prettyKey(bindings.down)}/${prettyKey(bindings.right)} ou Setas`;
    case 'sprint':
      return prettyKey(bindings.sprint);
    case 'pass':
      return prettyKey(bindings.pass);
    case 'through':
      return prettyKey(bindings.through);
    case 'shield':
      return prettyKey(bindings.shield || 'KeyC');
    case 'trap':
      return prettyKey(bindings.trap || 'KeyE');
    case 'skill':
      return prettyKey(bindings.skill || 'KeyR');
    case 'duel':
      return prettyKey(bindings.bodyDuel || 'KeyG');
    case 'shoot':
      return prettyKey(bindings.shoot);
    case 'finesse':
      return `${prettyKey(bindings.shield || 'KeyC')} + ${prettyKey(bindings.shoot)} ou Botão Colocado`;
    case 'tackle':
      return `${prettyKey(bindings.shoot)} (Bote) / ${prettyKey(bindings.pass)} (Trocar)`;
    case 'goal':
      return `${prettyKey(bindings.shoot)} na direção do gol`;
    case 'celebrate':
      return 'Botão Comemorar / Barra de Estilo';
  }
}

export function loadCompletedTutorialActions(): TutorialActionType[] {
  try {
    const raw = localStorage.getItem(TUTORIAL_COMPLETED_ACTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is TutorialActionType => ALL_TUTORIAL_ACTIONS.includes(x));
  } catch {
    return [];
  }
}

export function saveCompletedTutorialActions(actions: TutorialActionType[]) {
  try {
    localStorage.setItem(TUTORIAL_COMPLETED_ACTIONS_KEY, JSON.stringify(actions));
  } catch {
    // ignore storage errors
  }
}

export function hasSeenTutorial(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markTutorialSeen() {
  try {
    localStorage.setItem(TUTORIAL_SEEN_STORAGE_KEY, '1');
  } catch {
    // ignore storage errors
  }
}
