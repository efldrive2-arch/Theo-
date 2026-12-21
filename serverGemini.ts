import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { BroadcastStyle } from './src/types/football.ts';

let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('Chave GEMINI_API_KEY não configurada no servidor (Settings > Secrets).'),
      { statusCode: 503 }
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export interface NarrateRequestPayload {
  eventType: string;
  minute: number;
  broadcastStyle: BroadcastStyle;
  clubName: string;
  opponentName: string;
  playerName?: string;
  playerInName?: string;
  stadiumName?: string;
  homeScore?: number;
  awayScore?: number;
  chantTitle?: string;
  withAudio?: boolean;
  language?: string;
}

const STYLE_PERSONAS: Record<BroadcastStyle, { role: string; voice: string; ttsStyle: string }> = {
  tv_aberta: {
    role: 'Narrador clássico de TV aberta brasileira (estilo emocionante, bordões épicos, energia máxima)',
    voice: 'Fenrir',
    ttsStyle: 'Passionate, energetic Brazilian football TV broadcaster in Portuguese',
  },
  tv_domingo: {
    role: 'Narrador tradicional das tardes de domingo na TV aberta brasileira (popular, empolgante, festa nacional)',
    voice: 'Fenrir',
    ttsStyle: 'Warm, classic Sunday afternoon Brazilian free-to-air football broadcaster in Portuguese',
  },
  caze_stream: {
    role: 'Narrador jovem de transmissão digital / live stream brasileira (gírias autênticas de futebol, vibração de torcedor, espontâneo)',
    voice: 'Puck',
    ttsStyle: 'High-energy, expressive young Brazilian football livestream commentator',
  },
  sportv: {
    role: 'Narrador esportivo analítico de canal fechado brasileiro (precisão tática, fluidez jornalística, emoção equilibrada)',
    voice: 'Charon',
    ttsStyle: 'Articulate, dramatic Brazilian sports channel anchor',
  },
  premiere: {
    role: 'Narrador oficial de pay-per-view do futebol brasileiro (imersão no estádio, ritmo intenso, foco na jogada)',
    voice: 'Fenrir',
    ttsStyle: 'Excited Brazilian stadium football play-by-play commentator',
  },
  ppv_ultra: {
    role: 'Narrador principal de transmissão Pay-Per-View 4K UHD (imersivo, cadenciado na construção e explosivo na finalização)',
    voice: 'Charon',
    ttsStyle: 'Crisp, premium Brazilian pay-per-view stadium commentator in Portuguese',
  },
  ppv_noir: {
    role: 'Narrador de grandes clássicos em transmissão Pay-Per-View exclusiva (tensão dramática, foco nos detalhes da arquibancada)',
    voice: 'Fenrir',
    ttsStyle: 'Dramatic, intense Brazilian big-match night pay-per-view commentator in Portuguese',
  },
};

const EVENT_DESCRIPTIONS: Record<string, string> = {
  intro: 'Abertura da transmissão antes da bola rolar no estádio.',
  kickoff: 'Apito inicial! Bola rolando no centro do gramado.',
  goal: 'GOOOOOL! Bola no fundo da rede! Comemoração explosiva!',
  save: 'Defesaça espetacular do goleiro salvando um gol certo!',
  post: 'Bola explode na trave! Quase gol!',
  corner: 'Escanteio perigoso marcado a favor do ataque.',
  shot_wide: 'Finalização perigosa que passa raspando a trave.',
  tackle: 'Desarme limpo e firme recuperando a posse de bola.',
  foul: 'Falta dura marcada pelo árbitro interrompendo a jogada.',
  yellow_card: 'Cartão amarelo aplicado pelo árbitro.',
  red_card: 'Cartão vermelho direto! Jogador expulso de campo!',
  sub: 'Substituição em campo anunciada pela comissão técnica.',
  chant: 'A torcida canta alto e faz a festa na arquibancada.',
  halftime: 'Fim do primeiro tempo!',
  fulltime: 'Apito final! Fim de jogo!',
  trophy_lift: 'Cerimônia oficial de premiação! Capitão e elenco erguem o troféu sob chuva de confetes!',
  pass: 'Troca de passes envolvente construindo a jogada no ataque.',
};

function isTransientError(err: unknown): boolean {
  const e = err as { status?: number; statusCode?: number; message?: string };
  const status = e?.status ?? e?.statusCode;
  if (status === 429 || status === 503 || status === 500) return true;
  const msg = String(e?.message || '');
  return /503|429|UNAVAILABLE|high demand|overloaded|RESOURCE_EXHAUSTED|try again later/i.test(msg);
}

function formatGeminiErrorMessage(err: unknown, fallback: string): string {
  const e = err as { message?: string };
  const raw = String(e?.message || '');
  if (!raw) return fallback;
  if (/API_KEY|api key|Chave GEMINI_API_KEY/i.test(raw)) {
    return 'Chave GEMINI_API_KEY não configurada ou inválida no servidor.';
  }
  if (isTransientError(err)) {
    return 'Serviço de IA temporariamente congestionado. Tente novamente em alguns segundos.';
  }
  return raw.startsWith('{') ? fallback : raw;
}

async function withTransientRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries && isTransientError(err)) {
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1) + Math.floor(Math.random() * 180)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function generateTextWithFallback(
  ai: GoogleGenAI,
  contents: string,
  systemInstruction: string
): Promise<string> {
  const models = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
  let lastErr: unknown;
  for (const model of models) {
    try {
      const res = await withTransientRetry(
        () =>
          ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction,
              thinkingConfig: model === 'gemini-4-hydrogen' ? { thinkingLevel: ThinkingLevel.LOW } : undefined,
            },
          }),
        1
      );
      const text = (res.text ?? '').trim().replace(/^["']|["']$/g, '');
      if (text) return text;
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err)) throw err;
    }
  }
  throw Object.assign(
    new Error(formatGeminiErrorMessage(lastErr, 'Falha ao gerar texto com IA.')),
    { statusCode: 503 }
  );
}

async function generateTtsWithFallback(
  ai: GoogleGenAI,
  text: string,
  style: string,
  voiceName: string
): Promise<{ data: string; mimeType: string }> {
  const models = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
  let lastErr: unknown;
  for (const model of models) {
    try {
      const res = await withTransientRetry(
        () =>
          ai.models.generateContent({
            model,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text,
                    speechMetadata: { style },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
            },
          }),
        1
      );
      const inline = res.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (inline?.data) {
        return { data: inline.data, mimeType: inline.mimeType || 'audio/wav' };
      }
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err)) throw err;
    }
  }
  throw Object.assign(
    new Error(formatGeminiErrorMessage(lastErr, 'Falha ao gerar voz com IA.')),
    { statusCode: 503 }
  );
}

export async function generateAiMatchNarration(
  payload: NarrateRequestPayload
): Promise<{ text: string; audioBase64: string | null; mimeType: string | null }> {
  const ai = getGeminiClient();
  const persona = STYLE_PERSONAS[payload.broadcastStyle] ?? STYLE_PERSONAS.premiere;
  const eventDesc = EVENT_DESCRIPTIONS[payload.eventType] ?? 'Lance importante em campo.';

  const prompt = [
    `Evento: ${eventDesc}`,
    `Minuto: ${payload.minute}'`,
    `Clube do lance: ${payload.clubName}`,
    `Adversário: ${payload.opponentName}`,
    `Estádio: ${payload.stadiumName || 'Estádio brasileiro'}`,
    `Placar momentâneo: ${payload.homeScore ?? 0} x ${payload.awayScore ?? 0}`,
    payload.playerName ? `Jogador principal: ${payload.playerName}` : '',
    payload.playerInName ? `Jogador que entra: ${payload.playerInName}` : '',
    payload.chantTitle ? `Cântico da torcida: ${payload.chantTitle}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const langNames: Record<string, string> = {
    pt: 'Português do Brasil',
    en: 'English',
    es: 'Español',
    fr: 'Français',
    it: 'Italiano',
    de: 'Deutsch',
  };
  const targetLang = langNames[payload.language || 'pt'] ?? 'Português do Brasil';
  const isPt = (payload.language || 'pt') === 'pt';

  const systemInstruction = isPt
    ? `Você é um ${persona.role}. Escreva apenas UMA frase curta e impactante de narração ao vivo em Português do Brasil (máximo 24 palavras, sem aspas, sem hashtags, sem emojis). Para gol, comece com GOOOOOOL! e cite o autor e o clube. Seja natural como rádio/TV brasileira.`
    : `You are a passionate live football broadcaster. Write ONLY ONE short, high-impact live play-by-play commentary sentence strictly in ${targetLang} (maximum 24 words, no quotes, no hashtags, no emojis). For goals, open with an explosive goal call citing the scorer and club.`;

  const text = await generateTextWithFallback(ai, prompt, systemInstruction);

  let audioBase64: string | null = null;
  let mimeType: string | null = null;

  if (payload.withAudio) {
    const isHighEnergy =
      payload.eventType === 'goal' ||
      payload.eventType === 'save' ||
      payload.eventType === 'red_card' ||
      payload.eventType === 'post';

    try {
      const tts = await generateTtsWithFallback(
        ai,
        text,
        isHighEnergy ? `${persona.ttsStyle}, shouting with peak goal/match excitement` : persona.ttsStyle,
        persona.voice
      );
      audioBase64 = tts.data;
      mimeType = tts.mimeType;
    } catch {
      // If TTS endpoint has a transient capacity spike, preserve the AI-generated narration text
      // so the client still updates commentary and speaks via local pt-BR synthesis instead of failing.
    }
  }

  return { text, audioBase64, mimeType };
}

export async function generateOpenWorldNpcReply(params: {
  npcName: string;
  npcRole: string;
  clubName: string;
  playerName: string;
  question: string;
  trainingGoals: number;
}): Promise<{ reply: string }> {
  const ai = getGeminiClient();

  const reply = await generateTextWithFallback(
    ai,
    `Jogador/Treinador "${params.playerName}" (${params.clubName}, ${params.trainingGoals} gols no treino hoje) disse: "${params.question}"`,
    `Você é ${params.npcName}, ${params.npcRole} do clube brasileiro ${params.clubName}, no complexo Cidade do Futebol (mundo aberto 3D). ` +
      `Responda em Português do Brasil de forma autêntica, calorosa e breve (2 a 3 frases, máximo 45 palavras, sem emojis).`
  );
  return { reply };
}

export async function generateAnthemNarrationOrRap(params: {
  clubName: string;
  anthemTitle: string;
  lyrics: string[];
  mode: 'narracao' | 'rap';
}): Promise<{ text: string; audioBase64: string; mimeType: string }> {
  const ai = getGeminiClient();
  const lyricsBlock = params.lyrics.join(' / ');

  const isRap = params.mode === 'rap';
  const systemInstruction = isRap
    ? `Você é um MC e torcedor fanático do futebol brasileiro. Crie um verso de RAP curto, ritmado e rimado (4 a 6 linhas, máximo 55 palavras, sem emojis, sem hashtags) homenageando o ${params.clubName} e incorporando trechos da letra oficial: "${lyricsBlock}". Ritmo forte de arquibancada.`
    : `Você é o maior narrador de futebol do Brasil em transmissão épica de estádio. Faça uma NARRAÇÃO emocionante e solene (3 a 4 frases curtas, máximo 55 palavras, sem emojis, sem hashtags) apresentando a entrada do ${params.clubName} e declamando os versos do hino "${params.anthemTitle}" (${lyricsBlock}) com emoção de decisão.`;

  const text = await generateTextWithFallback(
    ai,
    `Clube: ${params.clubName}\nHino: ${params.anthemTitle}\nVersos oficiais: ${lyricsBlock}`,
    systemInstruction
  );

  const tts = await generateTtsWithFallback(
    ai,
    text,
    isRap
      ? 'Rhythmic, punchy Brazilian hip-hop MC rap cadence in Portuguese with stadium energy'
      : 'Epic, dramatic Brazilian football radio stadium announcer narrating a club anthem in Portuguese',
    isRap ? 'Puck' : 'Fenrir'
  );

  return {
    text,
    audioBase64: tts.data,
    mimeType: tts.mimeType,
  };
}


