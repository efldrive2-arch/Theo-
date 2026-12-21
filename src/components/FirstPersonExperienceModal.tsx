import React, { useEffect, useRef, useState } from 'react';
import {
  Bus,
  Compass,
  DoorOpen,
  Eye,
  Footprints,
  Music,
  Plane,
  RotateCcw,
  Shield,
  Trophy,
  X,
} from 'lucide-react';
import {
  FirstPersonScene3D,
  FirstPersonSceneConfig,
  FirstPersonTravelStage,
} from '../engine/FirstPersonScene3D';
import { audioSynth } from '../engine/audioSynth';
import {
  BRAZIL_NATIONAL_ANTHEMS,
  getClubAnthem,
  getStateAnthem,
} from '../data/clubCulture';
import { Club, FirstPersonSceneMode } from '../types/football';
import { ClubCrest } from './ClubCrest';
import { ImmersiveAnthemPanel } from './ImmersiveAnthemPanel';

interface FirstPersonExperienceModalProps {
  open: boolean;
  initialMode: FirstPersonSceneMode;
  club: Club;
  opponentClub?: Club | null;
  playerName: string;
  playerSkinTone?: string;
  playerNumber?: number;
  homeGoals?: number;
  awayGoals?: number;
  isUserHome?: boolean;
  originLabel?: string;
  destinationLabel?: string;
  ticketCode?: string;
  passportNumber?: string;
  birthCountryName?: string;
  sportsNationalityName?: string;
  coachName?: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
}

const SCENE_METADATA: Record<
  FirstPersonSceneMode,
  {
    shortLabel: string;
    title: string;
    subtitle: string;
    speechLine: (club: Club, opp?: Club | null, hg?: number, ag?: number, isHome?: boolean) => string;
  }
> = {
  airplane: {
    shortLabel: 'No Avião',
    title: 'Voo Fretado da Delegação (1ª Pessoa)',
    subtitle: 'Viagem Internacional / Mundial com Passaporte e Passagem Aérea em mãos',
    speechLine: (club) =>
      `Comissário: "Senhores atletas do ${club.shortName}, iniciando aproximação para o torneio internacional. Mantenham os passaportes prontos."`,
  },
  bus: {
    shortLabel: 'No Ônibus',
    title: 'Ônibus Oficial da Equipe (1ª Pessoa)',
    subtitle: 'Deslocamento Rodoviário Interestadual rumo ao Estádio',
    speechLine: (club, opp) =>
      `Concentração total no ônibus do ${club.shortName} chegando para enfrentar o ${opp?.shortName ?? 'adversário'}!`,
  },
  tunnel: {
    shortLabel: 'Indo para o Campo',
    title: 'Túnel dos Jogadores · Entrada em Campo (1ª Pessoa)',
    subtitle: 'Caminhando com o elenco rumo ao gramado iluminado',
    speechLine: (club) =>
      `Capitão: "Foco total na saída do túnel, ${club.shortName}! A torcida já está pulsando lá fora!"`,
  },
  locker_halftime: {
    shortLabel: 'Vestiário (Intervalo)',
    title: 'Vestiário no Intervalo · 1º Tempo (1ª Pessoa)',
    subtitle: 'Hidratação e preleção tática do técnico para o 2º tempo',
    speechLine: (club, opp, hg = 0, ag = 0, isHome = true) => {
      const ug = isHome ? hg : ag;
      const og = isHome ? ag : hg;
      if (ug > og) {
        return `Técnico: "Excelente 1º tempo (${ug} x ${og})! Mantenham a marcação alta no ${opp?.shortName ?? 'rival'} na volta."`;
      }
      if (ug < og) {
        return `Técnico: "Estamos perdendo por ${ug} x ${og}, mas falta um tempo inteiro! Acelerem o passe pelas pontas!"`;
      }
      return `Técnico: "Jogo empatado (${ug} x ${og}). Ajustem a linha defensiva no quadro e aproveitem os espaços!"`;
    },
  },
  locker_fulltime: {
    shortLabel: 'Vestiário (Fim de Jogo)',
    title: 'Vestiário Pós-Jogo · Encerramento (1ª Pessoa)',
    subtitle: 'Reação do elenco e discurso do técnico após o apito final',
    speechLine: (club, opp, hg = 0, ag = 0, isHome = true) => {
      const ug = isHome ? hg : ag;
      const og = isHome ? ag : hg;
      if (ug > og) {
        return `Elenco em festa: "Grande vitória do ${club.shortName} (${ug} x ${og}) contra o ${opp?.shortName ?? 'rival'}!"`;
      }
      if (ug < og) {
        return `Técnico: "Cabeça erguida, ${club.shortName}. Vamos corrigir os erros do ${ug} x ${og} já no próximo treino."`;
      }
      return `Técnico: "Ponto importante conquistado no ${ug} x ${og}. Recuperação muscular e foco na próxima rodada!"`;
    },
  },
};

export const FirstPersonExperienceModal: React.FC<FirstPersonExperienceModalProps> = ({
  open,
  initialMode,
  club,
  opponentClub = null,
  playerName,
  playerSkinTone,
  playerNumber,
  homeGoals = 1,
  awayGoals = 0,
  isUserHome = true,
  originLabel,
  destinationLabel,
  ticketCode,
  passportNumber,
  birthCountryName,
  sportsNationalityName,
  coachName,
  actionLabel,
  onAction,
  onClose,
}) => {
  const [mode, setMode] = useState<FirstPersonSceneMode>(initialMode);
  const [travelStage, setTravelStage] = useState<FirstPersonTravelStage>('boarding');
  const [anthemPanelOpen, setAnthemPanelOpen] = useState(false);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FirstPersonScene3D | null>(null);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    setMode(initialMode);
    setTravelStage('boarding');
  }, [initialMode, open]);

  useEffect(() => {
    if (!open || !mountRef.current) return;

    const cfg: FirstPersonSceneConfig = {
      mode: initialMode,
      travelStage: 'boarding',
      club,
      opponentClub,
      playerName,
      playerSkinTone,
      playerNumber,
      homeGoals,
      awayGoals,
      isUserHome,
      originLabel,
      destinationLabel,
      ticketCode,
      passportNumber,
      birthCountryName,
      sportsNationalityName,
      coachName,
    };

    const sceneEngine = new FirstPersonScene3D(mountRef.current, cfg);
    engineRef.current = sceneEngine;

    return () => {
      audioSynth.stopTravelAmbience();
      sceneEngine.dispose();
      engineRef.current = null;
    };
  }, [
    open,
    club,
    opponentClub,
    playerName,
    playerSkinTone,
    playerNumber,
    homeGoals,
    awayGoals,
    isUserHome,
    originLabel,
    destinationLabel,
    ticketCode,
    passportNumber,
    birthCountryName,
    sportsNationalityName,
    coachName,
    initialMode,
  ]);

  useEffect(() => {
    if (!open || !engineRef.current) return;
    engineRef.current.setMode(mode);
    engineRef.current.setTravelStage(travelStage);

    let timer: number | null = null;
    if (mode === 'airplane' || mode === 'bus' || mode === 'tunnel') {
      if (mode === 'airplane' || mode === 'bus') {
        audioSynth.playBoardingPassScan();
        if (travelStage === 'boarding') {
          timer = window.setTimeout(() => {
            setTravelStage('enroute');
            engineRef.current?.setTravelStage('enroute');
            audioSynth.playCabinChime();
          }, 3400);
        }
      }
      audioSynth.startTravelAmbience(mode);
      if (mode === 'tunnel') {
        const mixer = audioSynth.getMixerSettings();
        if (mixer.anthemsEnabled && mixer.autoPlayAnthemOnIntro && mixer.anthemVolume > 0.01) {
          const targetClub =
            mixer.introAnthemMode === 'club_away' && opponentClub ? opponentClub : club;
          const anthem =
            mixer.introAnthemMode === 'national'
              ? BRAZIL_NATIONAL_ANTHEMS[0]
              : mixer.introAnthemMode === 'state'
              ? getStateAnthem(club.state)
              : getClubAnthem(targetClub);
          void audioSynth.playRealAnthem({
            audioKey: anthem.audioKey ?? anthem.id,
            query: anthem.title,
            melodyHz: anthem.melodyHz,
            bpm: anthem.bpm,
            fallbackNational: anthem.category === 'nacional',
            preferSynth: anthem.preferSynth,
            meta: {
              title: anthem.title,
              subtitle: anthem.subtitle || anthem.chantName || targetClub.name,
              clubId: anthem.category === 'clube' ? targetClub.id : null,
              lyrics: anthem.lyrics,
            },
          });
        }
      }
    } else {
      audioSynth.stopTravelAmbience();
    }

    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [mode, open, travelStage, club, opponentClub]);

  if (!open) return null;

  const meta = SCENE_METADATA[mode];

  return (
    <div className="fixed inset-0 z-50 bg-[#05080b] flex flex-col">
      {/* Top Context Strip (solid surface, zero backdrop-blur over WebGL) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#091015] border-b border-white/12">
        <div className="flex items-center gap-3 min-w-0">
          <ClubCrest club={club} size={36} />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0">
                <Eye className="w-3 h-3" />
                Visão 1ª Pessoa
              </span>
              <h2 className="font-display font-extrabold text-base sm:text-lg text-white truncate">
                {meta.title}
              </h2>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {meta.subtitle}
              {passportNumber ? ` · Passaporte ${passportNumber}` : ''}
              {ticketCode ? ` · Bilhete ${ticketCode}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(mode === 'airplane' || mode === 'bus') && (
            <button
              type="button"
              onClick={() =>
                setTravelStage((s) => {
                  const next = s === 'boarding' ? 'enroute' : 'boarding';
                  if (next === 'boarding') audioSynth.playBoardingPassScan();
                  else audioSynth.playCabinChime();
                  return next;
                })
              }
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#101a21] hover:bg-[#172630] border border-amber-400/35 text-xs font-semibold text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              {travelStage === 'boarding' ? 'Ir para Poltrona' : 'Rever Embarque'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setAnthemPanelOpen((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              anthemPanelOpen
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-[#101a21] hover:bg-[#172630] border-emerald-500/35 text-emerald-300'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            Painel de Hinos
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.resetLook()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#101a21] hover:bg-[#172630] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
            Centralizar Olhar
          </button>
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={() => {
                audioSynth.stopTravelAmbience();
                onAction();
              }}
              className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              {actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              audioSynth.stopTravelAmbience();
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#182128] hover:bg-rose-950 border border-white/15 text-xs font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" />
            Fechar
          </button>
        </div>
      </div>

      {/* Interactive 3D First-Person Viewport */}
      <div
        className="relative flex-1 min-h-0 overflow-hidden select-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          const dy = e.clientY - dragRef.current.lastY;
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
          engineRef.current?.updateLookDelta(dx, dy);
        }}
        onPointerUp={(e) => {
          dragRef.current.active = false;
          try {
            (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
      >
        <div ref={mountRef} className="w-full h-full" />

        {/* Subtle Look-Around Hint Overlay (solid high-contrast box, no blur) */}
        <div className="pointer-events-none absolute top-4 left-4 bg-[#070d11]/95 border border-white/15 rounded-lg px-3 py-2 text-[11px] text-slate-200 flex items-center gap-2">
          <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Arraste a tela ou use W A S D / Setas para olhar ao redor</span>
        </div>

        {/* Floating Immersive Club Anthem Audio Panel */}
        {anthemPanelOpen && (
          <div
            className="absolute top-4 right-4 z-20"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerMove={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
          >
            <ImmersiveAnthemPanel
              homeClub={club}
              awayClub={opponentClub}
              contextLabel={
                mode === 'tunnel' ? 'Túnel · Entrada em Campo 3D' : `${meta.shortLabel} · 1ª Pessoa`
              }
              variant="floating"
              defaultAcousticPreset={mode === 'tunnel' ? 'tunel_eco' : undefined}
              onClose={() => setAnthemPanelOpen(false)}
            />
          </div>
        )}

        {/* Live Squad / Coach Dialogue Strip */}
        <div className="pointer-events-none absolute bottom-4 inset-x-4 flex justify-center">
          <div className="max-w-2xl w-full bg-[#070d11]/95 border border-emerald-500/35 rounded-xl px-4 py-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-emerald-400 mb-1">
              <span>{club.name} · #{playerNumber ?? 10} {playerName}</span>
              {birthCountryName && sportsNationalityName && (
                <span className="text-amber-300 font-mono-tabular">
                  Origem: {birthCountryName} · Reg.: {sportsNationalityName}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm font-medium text-white leading-snug">
              {meta.speechLine(club, opponentClub, homeGoals, awayGoals, isUserHome)}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom First-Person Scene Selector Bar */}
      <div className="bg-[#091015] border-t border-white/12 px-4 py-3 flex flex-wrap items-center justify-center gap-2">
        {(
          [
            ['airplane', Plane, 'No Avião'],
            ['bus', Bus, 'No Ônibus'],
            ['tunnel', Footprints, 'Indo para o Campo'],
            ['locker_halftime', Shield, 'Vestiário (Intervalo)'],
            ['locker_fulltime', Trophy, 'Vestiário (Fim de Jogo)'],
          ] as [FirstPersonSceneMode, typeof Plane, string][]
        ).map(([sceneId, Icon, label]) => {
          const active = mode === sceneId;
          return (
            <button
              key={sceneId}
              type="button"
              onClick={() => setMode(sceneId)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-[#0f1820] hover:bg-[#16232e] text-slate-200 border-white/12'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          );
        })}
        <div className="hidden md:flex items-center gap-1.5 pl-2 text-[11px] text-slate-400">
          <DoorOpen className="w-3.5 h-3.5 text-emerald-400" />
          <span>Alterne entre viagem, túnel e vestiário a qualquer momento</span>
        </div>
      </div>
    </div>
  );
};
