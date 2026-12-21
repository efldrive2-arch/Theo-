import { BroadcastStyle, CommentaryLine, CommentaryLineType, TacticalMentality } from '../types/football';
import { audioSynth, AudioEngineStatus } from './audioSynth';

export type CommentaryEventType =
  | 'intro'
  | 'kickoff'
  | 'pass'
  | 'tackle'
  | 'foul'
  | 'yellow_card'
  | 'red_card'
  | 'shot_wide'
  | 'shot_on_target'
  | 'save'
  | 'post'
  | 'corner'
  | 'goal'
  | 'sub'
  | 'tactics'
  | 'chant'
  | 'momentum'
  | 'halftime'
  | 'fulltime';

export interface EventContext {
  playerName?: string;
  playerInName?: string;
  clubName?: string;
  clubShortName?: string;
  opponentName?: string;
  opponentShortName?: string;
  teamSide?: 'home' | 'away';
  homeScore?: number;
  awayScore?: number;
  stadiumName?: string;
  chantTitle?: string;
  half?: 1 | 2;
  clockSeconds?: number;
  halfDurationSeconds?: number;
  secondYellow?: boolean;
  shotPower?: number;
  shotDistanceMeters?: number;
  homePossession?: number;
  homeShots?: number;
  awayShots?: number;
  homeShotsOnTarget?: number;
  awayShotsOnTarget?: number;
  homeFouls?: number;
  awayFouls?: number;
  homeSaves?: number;
  awaySaves?: number;
  teamYellowCards?: number;
  mentality?: TacticalMentality;
  tacticalSummary?: string;
}

type MatchDurationPhase =
  | 'pre'
  | 'abertura'
  | 'primeiro_tempo'
  | 'acrescimos_1t'
  | 'reinicio_2t'
  | 'segundo_tempo'
  | 'reta_final'
  | 'minutos_decisivos';

interface GameStateAnalysis {
  durationPhase: MatchDurationPhase;
  half: 1 | 2;
  clockLabel: string;
  scoreLabel: string;
  teamSide: 'home' | 'away';
  teamScore: number;
  oppScore: number;
  scoreDiff: number;
  isTied: boolean;
  isLateMatch: boolean;
  isCrunchTime: boolean;
  isEndOfFirstHalf: boolean;
  totalFouls: number;
  teamFouls: number;
  totalShots: number;
  teamShots: number;
  oppShots: number;
  teamPossession: number;
  stateSummaryTag: string;
}

export class MatchCommentaryEngine {
  private style: BroadcastStyle;
  private speechEnabled = true;
  private aiNarrationEnabled = true;
  private lastSpokenAt = 0;
  private lastAiMinorAt = 0;
  private inFlightAiCount = 0;
  private disposed = false;
  private recentPicks: Record<string, number> = {};
  private unsubscribeAudioStatus: (() => void) | null = null;
  private onSpeakStateChange?: (speaking: boolean, text: string) => void;
  private onLineUpdated?: (line: CommentaryLine) => void;
  private onAiError?: (message: string | null) => void;

  constructor(
    style: BroadcastStyle = 'premiere',
    onSpeakStateChange?: (speaking: boolean, text: string) => void,
    onLineUpdated?: (line: CommentaryLine) => void,
    onAiError?: (message: string | null) => void
  ) {
    this.style = style;
    this.onSpeakStateChange = onSpeakStateChange;
    this.onLineUpdated = onLineUpdated;
    this.onAiError = onAiError;

    // Reconnect automatically to any ongoing narration state in the singleton audioSynth
    // so screen transitions or component reloads stay synchronized without interrupting audio.
    this.unsubscribeAudioStatus = audioSynth.subscribeStatus((status: AudioEngineStatus) => {
      if (this.disposed) return;
      this.onSpeakStateChange?.(status.narrationSpeaking, status.narrationText);
      this.onAiError?.(status.lastError);
    });
  }

  public setStyle(style: BroadcastStyle) {
    this.style = style;
  }

  public setAiNarrationEnabled(enabled: boolean) {
    this.aiNarrationEnabled = enabled;
    if (enabled) {
      this.onAiError?.(null);
      void audioSynth.reconnectAudio();
    } else {
      audioSynth.stopNarration();
    }
  }

  public isAiNarrationEnabled(): boolean {
    return this.aiNarrationEnabled;
  }

  public setVoiceRateScale(scale: number) {
    audioSynth.setNarrationRate(scale);
  }

  public setPreferredVoiceUri(uri: string | null) {
    audioSynth.setPreferredVoiceUri(uri);
  }

  public getAvailablePtVoices(): SpeechSynthesisVoice[] {
    return audioSynth.getAvailablePtVoices();
  }

  public setSpeechEnabled(enabled: boolean) {
    this.speechEnabled = enabled;
    if (!enabled) {
      audioSynth.stopNarration();
    }
  }

  public isSpeechEnabled(): boolean {
    return this.speechEnabled;
  }

  public async testNarratorVoice() {
    if (!this.speechEnabled) this.speechEnabled = true;
    const sample =
      this.style === 'tv_aberta' || this.style === 'tv_domingo'
        ? 'Atenção Brasil! Voz do narrador calibrada e pronta para a emoção do futebol brasileiro!'
        : this.style === 'caze_stream'
        ? 'Fala galera! Microfone estourando de energia aqui na transmissão ao vivo!'
        : this.style === 'ppv_ultra' || this.style === 'ppv_noir'
        ? 'Transmissão Pay-Per-View calibrada! Tudo pronto para o grande espetáculo na arena!'
        : 'Microfone testado! Narração esportiva em tempo real ativada para todos os lances capitais!';

    if (this.aiNarrationEnabled) {
      await audioSynth.narrateWithAi({
        eventType: 'intro',
        minute: 1,
        broadcastStyle: this.style,
        clubName: 'Seleção Brasileira',
        opponentName: 'Clássico Nacional',
        stadiumName: 'Maracanã',
        homeScore: 0,
        awayScore: 0,
        withAudio: true,
        fallbackText: sample,
        highEnergy: true,
        speechEnabled: true,
      });
      return;
    }

    audioSynth.speakPtBr(sample, true);
  }

  private pick(key: string, list: string[]): string {
    if (list.length === 0) return '';
    if (list.length === 1) return list[0];
    const lastIdx = this.recentPicks[key] ?? -1;
    let idx = Math.floor(Math.random() * list.length);
    if (idx === lastIdx) {
      idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    }
    this.recentPicks[key] = idx;
    return list[idx];
  }

  private analyzeGameState(type: CommentaryEventType, minute: number, ctx: EventContext): GameStateAnalysis {
    const half: 1 | 2 = ctx.half ?? (minute > 45 ? 2 : 1);
    const homeScore = ctx.homeScore ?? 0;
    const awayScore = ctx.awayScore ?? 0;
    const teamSide: 'home' | 'away' = ctx.teamSide ?? 'home';
    const teamScore = teamSide === 'home' ? homeScore : awayScore;
    const oppScore = teamSide === 'home' ? awayScore : homeScore;
    const scoreDiff = teamScore - oppScore;
    const isTied = scoreDiff === 0;

    let durationPhase: MatchDurationPhase = 'primeiro_tempo';
    if (type === 'intro') {
      durationPhase = 'pre';
    } else if (half === 1) {
      if (minute <= 12) durationPhase = 'abertura';
      else if (minute >= 39) durationPhase = 'acrescimos_1t';
      else durationPhase = 'primeiro_tempo';
    } else {
      if (minute <= 58) durationPhase = 'reinicio_2t';
      else if (minute >= 85) durationPhase = 'minutos_decisivos';
      else if (minute >= 75) durationPhase = 'reta_final';
      else durationPhase = 'segundo_tempo';
    }

    const isLateMatch = half === 2 && minute >= 75;
    const isCrunchTime = half === 2 && minute >= 84;
    const isEndOfFirstHalf = half === 1 && minute >= 39;

    const homeFouls = ctx.homeFouls ?? 0;
    const awayFouls = ctx.awayFouls ?? 0;
    const homeShots = ctx.homeShots ?? 0;
    const awayShots = ctx.awayShots ?? 0;
    const homePossession = ctx.homePossession ?? 50;

    const teamFouls = teamSide === 'home' ? homeFouls : awayFouls;
    const totalFouls = homeFouls + awayFouls;
    const teamShots = teamSide === 'home' ? homeShots : awayShots;
    const oppShots = teamSide === 'home' ? awayShots : homeShots;
    const teamPossession = teamSide === 'home' ? homePossession : 100 - homePossession;

    const clockLabel =
      type === 'intro' ? 'PRÉ' : `${String(minute).padStart(2, '0')}' · ${half === 1 ? '1ºT' : '2ºT'}`;
    const scoreLabel = `${homeScore}-${awayScore}`;

    let stateSummaryTag = scoreLabel;
    if (isCrunchTime) {
      stateSummaryTag = isTied ? `Empate ${scoreLabel} · Reta Final` : `${scoreLabel} · Min. Finais`;
    } else if (isLateMatch) {
      stateSummaryTag = `${scoreLabel} · Reta Final`;
    } else if (isEndOfFirstHalf) {
      stateSummaryTag = `${scoreLabel} · Fim do 1ºT`;
    } else if (isTied && homeScore === 0) {
      stateSummaryTag = '0-0';
    } else if (isTied) {
      stateSummaryTag = `Empate ${scoreLabel}`;
    }

    return {
      durationPhase,
      half,
      clockLabel,
      scoreLabel,
      teamSide,
      teamScore,
      oppScore,
      scoreDiff,
      isTied,
      isLateMatch,
      isCrunchTime,
      isEndOfFirstHalf,
      totalFouls,
      teamFouls,
      totalShots: homeShots + awayShots,
      teamShots,
      oppShots,
      teamPossession,
      stateSummaryTag,
    };
  }

  public generateLine(
    type: CommentaryEventType,
    minute: number,
    ctx: EventContext
  ): CommentaryLine {
    const p = ctx.playerName || 'o camisa 10';
    const club = ctx.clubName || 'o time';
    const opp = ctx.opponentName || 'o adversário';
    const stad = ctx.stadiumName || 'estádio lotado';
    const state = this.analyzeGameState(type, minute, ctx);

    let text = '';
    let level: CommentaryLineType = 'info';
    let importance: CommentaryLine['importance'] = 'low';

    if (type === 'intro') {
      const durationInfo = ctx.halfDurationSeconds
        ? ` (${Math.round((ctx.halfDurationSeconds * 2) / 60 * 10) / 10} min de bola rolando)`
        : '';
      if (this.style === 'tv_aberta' || this.style === 'tv_domingo') {
        text = `Alô amigos! Emoção pura direto do ${stad}! Tudo pronto para ${club} e ${opp}${durationInfo}!`;
      } else if (this.style === 'sportv') {
        text = `Bem-vindos ao Canal Campeão! Transmissão ao vivo do ${stad} para ${club} x ${opp}.`;
      } else if (this.style === 'caze_stream') {
        text = `Fala galera! Casa lotada no ${stad}! Bora acompanhar ${club} contra ${opp} minuto a minuto!`;
      } else if (this.style === 'ppv_ultra') {
        text = `Sinal 4K UHD no ar! Bem-vindos ao PPV Arena direto do ${stad} para ${club} x ${opp}!`;
      } else if (this.style === 'ppv_noir') {
        text = `Noite exclusiva de Pay-Per-View! A bola vai rolar no ${stad} para o clássico ${club} e ${opp}!`;
      } else {
        text = `Boa noite, torcedor! Premiere no ar direto do ${stad} para ${club} e ${opp}!`;
      }
      importance = 'medium';
    } else if (type === 'kickoff') {
      if (state.half === 2) {
        if (state.isTied) {
          text = this.pick('ko2t', [
            `Bola rolando para o 2º tempo! Tudo igual (${state.scoreLabel}) entre ${club} e ${opp} no ${stad}!`,
            `Começa a etapa final no ${stad}! ${club} e ${opp} têm 45 minutos para desempatar o duelo.`,
          ]);
        } else if (state.scoreDiff > 0) {
          text = `Apita o árbitro para o 2º tempo! ${club} vai administrando a vantagem de ${state.scoreLabel} sobre o ${opp}.`;
        } else {
          text = `Recomeça a partida! O ${club} volta pressionado buscando reverter o placar (${state.scoreLabel}) contra o ${opp}!`;
        }
      } else {
        text = this.pick(
          'ko1t',
          this.style === 'tv_aberta' || this.style === 'tv_domingo'
            ? [
                `Apita o árbitro! Autoriza o jogo! Haja coração no ${stad} para ${club} x ${opp}!`,
                `Rola a bola! Começa o espetáculo entre ${club} e ${opp}!`,
              ]
            : [
                `Autoriza o árbitro, bola rolando no ${stad} para ${club} e ${opp}!`,
                `Começa a partida! ${club} e ${opp} em busca da vitória.`,
              ]
        );
      }
      importance = 'medium';
    } else if (type === 'goal') {
      level = 'goal';
      importance = 'high';
      const prevDiff = (state.teamScore - 1) - state.oppScore;
      const newDiff = state.scoreDiff;

      if (newDiff === 0) {
        text = this.pick('goal_eq', [
          `GOOOOOOL DO ${club.toUpperCase()}! TUDO IGUAL NO ${stad.toUpperCase()}! ${p} empata aos ${minute}' (${state.scoreLabel})!`,
          `GOL DE EMPATE DO ${club.toUpperCase()}! ${p} deixa tudo igual (${state.scoreLabel}) aos ${minute} minutos!`,
        ]);
      } else if (prevDiff === 0 && state.oppScore > 0) {
        text = this.pick('goal_ahead', [
          `GOOOOOOL! NA FRENTE OUTRA VEZ! ${p} coloca o ${club} em vantagem (${state.scoreLabel}) aos ${minute}'!`,
          `VIRADA NO PLACAR! ${p} marca para o ${club} aos ${minute} minutos e faz ${state.scoreLabel}!`,
        ]);
      } else if (state.isCrunchTime && newDiff === 1) {
        text = `GOOOOOOL DECISIVO NA RETA FINAL! ${p} explode o ${stad} aos ${minute}' e coloca o ${club} na frente (${state.scoreLabel})!`;
      } else if (newDiff >= 2) {
        text = `GOOOOOOL DO ${club.toUpperCase()}! ${p} amplia a vantagem aos ${minute}' e faz ${state.scoreLabel}!`;
      } else {
        text = this.pick('goal_open', [
          `GOOOOOOL DO ${club.toUpperCase()}! ${p} abre o placar aos ${minute} minutos no ${stad}!`,
          `É REDE! ${p} manda para o fundo do gol aos ${minute}' e coloca o ${club} na frente (${state.scoreLabel})!`,
        ]);
      }
    } else if (type === 'shot_on_target') {
      level = 'shot_on_target';
      importance = 'medium';
      const powerWord = (ctx.shotPower ?? 0.7) > 0.84 ? 'solta uma bomba' : 'bate colocado';
      const distStr = ctx.shotDistanceMeters ? ` de ${Math.round(ctx.shotDistanceMeters)}m` : '';
      if (state.isLateMatch && state.scoreDiff < 0) {
        text = this.pick('sot_chase', [
          `CHUTE NO ALVO! ${p} ${powerWord}${distStr} tentando recolocar o ${club} no jogo aos ${minute}'!`,
          `PRESSÃO DO ${club.toUpperCase()}! ${p} acerta a direção do gol${distStr} buscando o empate!`,
        ]);
      } else if (state.isLateMatch && state.isTied) {
        text = `PERIGO IMINENTE! ${p} ${powerWord} no canto aos ${minute}' buscando o gol da vitória do ${club}!`;
      } else {
        text = this.pick('sot_std', [
          `NO ALVO! ${p} ${powerWord}${distStr} e exige atenção máxima do goleiro do ${opp}!`,
          `FINALIZAÇÃO CERTA! ${p} bate firme na direção do gol para o ${club} (${state.teamShots} finalizações).`,
          `${p} encontra espaço${distStr} e manda no alvo a favor do ${club}!`,
        ]);
      }
    } else if (type === 'shot_wide') {
      level = 'shot';
      importance = 'low';
      const distStr = ctx.shotDistanceMeters ? ` de ${Math.round(ctx.shotDistanceMeters)}m` : '';
      if (state.isLateMatch && state.scoreDiff <= 0) {
        text = this.pick('sw_late', [
          `PASSOU PERTO! ${p} finaliza${distStr} aos ${minute}' e desperdiça grande chance de mudar o ${state.scoreLabel}!`,
          `QUASE! ${p} arrisca para o ${club} na reta final, mas a bola sai tirando tinta da trave!`,
        ]);
      } else {
        text = this.pick('sw_std', [
          `${p} arrisca o chute${distStr} para o ${club}, mas a bola sai pela linha de fundo.`,
          `Finalização para fora! ${p} tenta surpreender de longe e manda por cima da meta do ${opp}.`,
          `Bateu de primeira! ${p} solta o pé para o ${club}, mas erra o alvo por pouco.`,
        ]);
      }
    } else if (type === 'save') {
      level = 'save';
      importance = 'high';
      if (state.isLateMatch && state.scoreDiff >= 0 && state.scoreDiff <= 1) {
        text = this.pick('save_clutch', [
          `MILAGRE DE ${p.toUpperCase()}! Defesa salvadora aos ${minute}' segurando o ${state.scoreLabel} para o ${club}!`,
          `SALVOU O ${club.toUpperCase()}! ${p} voa na bola nos minutos finais e evita o gol do ${opp}!`,
        ]);
      } else if (state.isTied && state.teamScore === 0) {
        text = `DEFESAÇA DE ${p}! O paredão do ${club} garante o 0 a 0 no placar aos ${minute}'!`;
      } else {
        text = this.pick('save_std', [
          `DEFENDE ${p.toUpperCase()}! Grande intervenção evitando o gol do ${opp}!`,
          `ESPALMA ${p}! Reflexo rápido do goleiro salvando o ${club} aos ${minute}'!`,
        ]);
      }
    } else if (type === 'post') {
      level = 'save';
      importance = 'high';
      text = state.isLateMatch
        ? `NO POSTE AOS ${minute}'! A bola explode na trave e quase muda o placar (${state.scoreLabel}) no ${stad}!`
        : `NA TRAVE! Que pancada! A bola explode no ferro e assusta o ${stad}!`;
    } else if (type === 'corner') {
      level = 'corner';
      importance = 'medium';
      text = state.isLateMatch
        ? `ESCANTEIO PERIGOSO AOS ${minute}'! O ${club} sobe todo para a área com ${p} na bola!`
        : `ESCANTEIO PARA O ${club.toUpperCase()}! ${p} ajeita a bola para levantar na área.`;
    } else if (type === 'tackle') {
      level = 'tackle';
      importance = 'low';
      text = this.pick('tackle', [
        `Desarme preciso de ${p}, recuperando a posse para o ${club}!`,
        `Corte providencial de ${p}! O ${club} retoma o controle da bola aos ${minute}'.`,
        `Na bola! ${p} trava o ataque do ${opp} e sai jogando com categoria.`,
      ]);
    } else if (type === 'foul') {
      level = 'foul';
      importance = 'medium';
      if (state.isLateMatch && state.scoreDiff < 0) {
        text = this.pick('foul_late_lose', [
          `Falta de ${p} (${club}) aos ${minute}'! Nervos à flor da pele correndo atrás do ${state.scoreLabel}.`,
          `Parou na falta! ${p} derruba o marcador na pressa do ${club} para recuperar a bola.`,
        ]);
      } else if (state.totalFouls >= 6) {
        text = this.pick('foul_tense', [
          `Mais uma falta! ${p} chega atrasado e já são ${state.totalFouls} infrações em um jogo muito truncado.`,
          `Falta dura de ${p} (${club})! O árbitro chama a atenção com o clima quente em campo.`,
        ]);
      } else if (state.durationPhase === 'abertura') {
        text = `Falta cometida por ${p} (${club}) neste início intenso de partida no ${stad}.`;
      } else {
        text = this.pick('foul_std', [
          `Falta marcada! ${p} chega firme demais e o árbitro paralisa o ataque do ${opp}.`,
          `Infração de ${p} (${club}) no meio-campo aos ${minute}', interrompendo a transição do ${opp}.`,
          `O árbitro apita falta após entrada de ${p} pelo ${club}.`,
        ]);
      }
    } else if (type === 'yellow_card') {
      level = 'yellow_card';
      importance = 'high';
      if (state.isLateMatch) {
        text = this.pick('yc_late', [
          `CARTÃO AMARELO para ${p} (${club}) aos ${minute}'! Entrada dura na reta final de jogo.`,
          `AMARELOU! ${p} recebe o cartão aos ${minute}' tentando matar o contra-ataque do ${opp}.`,
        ]);
      } else if (state.teamFouls >= 3) {
        text = `CARTÃO AMARELO para ${p} (${club})! Pela sequência de faltas (${state.teamFouls} do time), o árbitro pune!`;
      } else {
        text = this.pick('yc_std', [
          `CARTÃO AMARELO para ${p} (${club})! Jogador fica pendurado aos ${minute}' de partida.`,
          `PINTADO DE AMARELO! ${p} exagera na força e leva a advertência do árbitro.`,
        ]);
      }
    } else if (type === 'red_card') {
      level = 'red_card';
      importance = 'high';
      if (ctx.secondYellow) {
        text = `EXPULSO! Segundo cartão amarelo e VERMELHO para ${p} aos ${minute}'! O ${club} fica com um a menos!`;
      } else {
        text = `CARTÃO VERMELHO DIRETO! ${p} (${club}) está expulso aos ${minute}'! Drama no ${stad} com placa ${state.scoreLabel}!`;
      }
    } else if (type === 'sub') {
      level = 'sub';
      importance = 'medium';
      const subContext = state.isLateMatch
        ? state.scoreDiff > 0
          ? 'para fechar espaços e segurar a vantagem'
          : 'buscando fôlego novo para ir para cima'
        : 'renovando as pernas em campo';
      text = `Alteração no ${club} aos ${minute}': sai ${p}, entra ${ctx.playerInName || 'novo reforço'}, ${subContext}.`;
    } else if (type === 'tactics') {
      level = 'tactics';
      importance = 'medium';
      text =
        ctx.tacticalSummary ??
        `Ajuste tático no ${club} aos ${minute}'! O técnico mexe no posicionamento da equipe (${state.scoreLabel}).`;
    } else if (type === 'chant') {
      level = 'chant';
      importance = 'low';
      text = `ARREPIA A ARQUIBANCADA! A torcida do ${club} canta alto no ${stad}: "${ctx.chantTitle || 'Cântico Oficial'}"!`;
    } else if (type === 'momentum') {
      level = 'info';
      importance = 'low';
      if (state.isCrunchTime) {
        if (state.isTied) {
          text = `Minutos finais de pura tensão no ${stad}! ${state.scoreLabel} no placar e ${state.totalShots} chutes até aqui — qualquer erro pode decidir!`;
        } else {
          const leader = (ctx.homeScore ?? 0) > (ctx.awayScore ?? 0) ? club : opp;
          const trailer = (ctx.homeScore ?? 0) > (ctx.awayScore ?? 0) ? opp : club;
          text = `Reta decisiva (${minute}')! ${leader} se fecha para garantir o ${state.scoreLabel} enquanto ${trailer} se lança ao ataque!`;
        }
      } else if (state.isEndOfFirstHalf) {
        text = `Reta final do 1º tempo (${minute}'): posse dividida (${state.teamPossession}% para o ${club}) e ${state.totalFouls} faltas marcadas.`;
      } else if (state.teamPossession >= 58) {
        text = `Domínio territorial do ${club} (${state.teamPossession}% de posse) pressionando o ${opp} aos ${minute}'!`;
      } else if (state.totalFouls >= 5 && state.totalShots <= 3) {
        text = `Duelo muito físico e estudado aos ${minute}': já são ${state.totalFouls} faltas e poucas brechas para finalizar.`;
      } else {
        text = `Panorama aos ${minute}': ${club} ${state.scoreLabel} ${opp} · ${state.teamShots} finalizações contra ${state.oppShots} do adversário.`;
      }
    } else if (type === 'halftime') {
      text = `Fim do primeiro tempo no ${stad}! ${club} ${ctx.homeScore ?? 0} x ${ctx.awayScore ?? 0} ${opp} (${state.totalShots} chutes no 1ºT).`;
      importance = 'high';
    } else if (type === 'fulltime') {
      const hs = ctx.homeScore ?? 0;
      const as = ctx.awayScore ?? 0;
      const resultStr =
        hs === as
          ? `Empate em ${hs} x ${as}!`
          : hs > as
          ? `Vitória do ${club} por ${hs} x ${as}!`
          : `Triunfo do ${opp} por ${as} x ${hs}!`;
      text = `FIM DE JOGO NO ${stad.toUpperCase()}! ${resultStr}`;
      importance = 'high';
    } else {
      text = `${p} domina e distribui o jogo para o ${club} aos ${minute}'.`;
    }

    const line: CommentaryLine = {
      id: `cm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      minute,
      half: state.half,
      clockLabel: state.clockLabel,
      text,
      type: level,
      teamSide: state.teamSide,
      teamShort: ctx.clubShortName || club,
      playerName: ctx.playerName,
      gameStateLabel: state.stateSummaryTag,
      importance,
      isAi: false,
    };

    const isMajorEvent =
      level === 'goal' ||
      level === 'save' ||
      level === 'corner' ||
      level === 'shot_on_target' ||
      type === 'yellow_card' ||
      type === 'red_card' ||
      type === 'kickoff' ||
      type === 'halftime' ||
      type === 'fulltime' ||
      type === 'sub' ||
      type === 'intro';

    const canCallAiMinor =
      !isMajorEvent &&
      type !== 'chant' &&
      type !== 'momentum' &&
      this.inFlightAiCount === 0 &&
      Date.now() - this.lastAiMinorAt > 9000;

    if (this.aiNarrationEnabled && type !== 'chant' && type !== 'momentum' && (isMajorEvent || canCallAiMinor)) {
      if (!isMajorEvent) this.lastAiMinorAt = Date.now();
      const wantsAudio = this.speechEnabled && isMajorEvent;
      void this.triggerAiNarration(line, type, minute, ctx, wantsAudio);
      return line;
    }

    const highEnergy = level === 'goal' || level === 'save' || type === 'red_card';
    const allowSpeak =
      !this.aiNarrationEnabled &&
      type !== 'chant' &&
      type !== 'momentum' &&
      this.speechEnabled &&
      (isMajorEvent || Date.now() - this.lastSpokenAt > 2800);

    if (allowSpeak) {
      this.lastSpokenAt = Date.now();
      audioSynth.speakPtBr(text, highEnergy);
    }

    return line;
  }

  private async triggerAiNarration(
    baseLine: CommentaryLine,
    type: CommentaryEventType,
    minute: number,
    ctx: EventContext,
    withAudio: boolean
  ) {
    this.inFlightAiCount++;
    try {
      const highEnergy =
        type === 'goal' || type === 'save' || type === 'post' || type === 'red_card';

      await audioSynth.narrateWithAi(
        {
          eventType: type,
          minute,
          broadcastStyle: this.style,
          clubName: ctx.clubName || 'Clube',
          opponentName: ctx.opponentName || 'Adversário',
          playerName: ctx.playerName,
          playerInName: ctx.playerInName,
          stadiumName: ctx.stadiumName,
          homeScore: ctx.homeScore ?? 0,
          awayScore: ctx.awayScore ?? 0,
          chantTitle: ctx.chantTitle,
          withAudio,
          fallbackText: baseLine.text,
          highEnergy,
          speechEnabled: this.speechEnabled,
        },
        (resolved) => {
          if (this.disposed || !resolved.text) return;
          const aiLine: CommentaryLine = {
            ...baseLine,
            text: resolved.text,
            isAi: Boolean(resolved.isAi),
          };
          this.onLineUpdated?.(aiLine);
        }
      );
    } finally {
      this.inFlightAiCount = Math.max(0, this.inFlightAiCount - 1);
    }
  }

  /**
   * Unsubscribes local UI callbacks when the viewport unmounts without stopping
   * ongoing AI narration or speech in audioSynth (survives screen transitions & reloads).
   */
  public dispose() {
    this.disposed = true;
    this.unsubscribeAudioStatus?.();
    this.unsubscribeAudioStatus = null;
    this.onSpeakStateChange = undefined;
    this.onLineUpdated = undefined;
    this.onAiError = undefined;
  }
}
