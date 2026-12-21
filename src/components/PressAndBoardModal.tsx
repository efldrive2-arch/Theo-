import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Camera,
  CheckCircle2,
  Flame,
  Mic,
  RotateCcw,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  PressBoardChoice,
  PressBoardOutcomeSummary,
  PressBoardQuestion,
  PressBoardSessionPayload,
} from '../data/pressAndBoardUtils';
import { audioSynth } from '../engine/audioSynth';
import {
  PressBoardCameraPreset,
  PressBoardScene3D,
} from '../engine/PressBoardScene3D';
import { PressBoardRoomType } from '../types/football';
import { ClubCrest } from './ClubCrest';

interface PressAndBoardModalProps {
  open: boolean;
  payload: PressBoardSessionPayload | null;
  initialRoom?: PressBoardRoomType;
  currentMorale: number;
  currentBoardConfidence: number;
  currentChemistry: number;
  coachName?: string;
  playerName?: string;
  confirmLabel?: string;
  skipLabel?: string;
  onComplete: (summary: PressBoardOutcomeSummary) => void;
  onSkip: () => void;
}

export const PressAndBoardModal: React.FC<PressAndBoardModalProps> = ({
  open,
  payload,
  initialRoom = 'press',
  currentMorale,
  currentBoardConfidence,
  currentChemistry,
  coachName,
  playerName,
  confirmLabel,
  skipLabel = 'Pular',
  onComplete,
  onSkip,
}) => {
  const [activeRoom, setActiveRoom] = useState<PressBoardRoomType>(initialRoom);
  const [cameraPreset, setCameraPreset] = useState<PressBoardCameraPreset>('desk');
  const [selectedByQuestion, setSelectedByQuestion] = useState<Record<string, PressBoardChoice>>({});
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(() => audioSynth.isMuted());
  const cueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sceneMountRef = useRef<HTMLDivElement | null>(null);
  const sceneEngineRef = useRef<PressBoardScene3D | null>(null);
  const dragLookRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    if (open) {
      setActiveRoom(initialRoom);
      setCameraPreset('desk');
      setSelectedByQuestion({});
      setIsAudioMuted(audioSynth.isMuted());
    }
  }, [open, initialRoom, payload?.timing, payload?.opponentClub.id]);

  // Mount & maintain 3D Press Conference / Executive Boardroom Scene
  useEffect(() => {
    if (!open || !payload || !sceneMountRef.current) {
      if (sceneEngineRef.current) {
        sceneEngineRef.current.dispose();
        sceneEngineRef.current = null;
      }
      return;
    }

    const scene = new PressBoardScene3D(sceneMountRef.current, {
      room: activeRoom,
      club: payload.club,
      opponentClub: payload.opponentClub,
      competitionName: payload.competition.shortName || payload.competition.name,
      timing: payload.timing,
      importanceLabel: payload.importanceLabel,
      coachName,
      playerName,
    });
    sceneEngineRef.current = scene;

    const ambientFlashTimer = window.setInterval(() => {
      if (sceneEngineRef.current) {
        sceneEngineRef.current.triggerFlashBurst(Math.random() > 0.55 ? 2 : 1);
      }
    }, 3400);

    return () => {
      window.clearInterval(ambientFlashTimer);
      scene.dispose();
      if (sceneEngineRef.current === scene) {
        sceneEngineRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, payload?.club.id, payload?.opponentClub.id, payload?.timing, coachName, playerName]);

  useEffect(() => {
    if (sceneEngineRef.current && open) {
      sceneEngineRef.current.setRoom(activeRoom);
      sceneEngineRef.current.setCameraPreset(cameraPreset);
    }
  }, [activeRoom, open, cameraPreset]);

  useEffect(() => {
    if (cueTimerRef.current) {
      clearTimeout(cueTimerRef.current);
      cueTimerRef.current = null;
    }

    if (!open || !payload) {
      audioSynth.stopPressBoardAmbience();
      return;
    }

    audioSynth.startPressBoardAmbience(activeRoom);
    audioSynth.playMicPowerOn();

    if (activeRoom === 'press') {
      cueTimerRef.current = setTimeout(() => {
        audioSynth.playCameraFlashBurst(3);
        sceneEngineRef.current?.triggerFlashBurst(4);
      }, 210);
    }

    return () => {
      if (cueTimerRef.current) {
        clearTimeout(cueTimerRef.current);
        cueTimerRef.current = null;
      }
      audioSynth.stopPressBoardAmbience();
    };
  }, [open, activeRoom, payload]);

  const summary = useMemo<PressBoardOutcomeSummary>(() => {
    if (!payload) {
      return {
        roomUsed: 'press',
        timing: 'pre_match',
        moraleDelta: 0,
        chemistryDelta: 0,
        boardDelta: 0,
        fanDelta: 0,
        pressTension: false,
        grantWinBonus: false,
        headlines: [],
        reactions: [],
      };
    }

    const allQuestions = [...payload.pressQuestions, ...payload.boardQuestions];
    let moraleDelta = 0;
    let chemistryDelta = 0;
    let boardDelta = 0;
    let fanDelta = 0;
    let pressTension = false;
    let grantWinBonus = false;
    let usedPress = false;
    let usedBoard = false;
    const headlines: string[] = [];
    const reactions: string[] = [];

    for (const q of allQuestions) {
      const choice = selectedByQuestion[q.id];
      if (!choice) continue;
      if (q.room === 'press') usedPress = true;
      if (q.room === 'board') usedBoard = true;
      moraleDelta += choice.moraleDelta;
      chemistryDelta += choice.chemistryDelta;
      boardDelta += choice.boardDelta;
      fanDelta += choice.fanDelta;
      if (choice.pressTension) pressTension = true;
      if (choice.offerWinBonus) grantWinBonus = true;
      headlines.push(choice.headline);
      reactions.push(choice.reactionNote);
    }

    return {
      roomUsed: usedPress && usedBoard ? 'both' : usedBoard ? 'board' : 'press',
      timing: payload.timing,
      moraleDelta,
      chemistryDelta,
      boardDelta,
      fanDelta,
      pressTension,
      grantWinBonus,
      headlines,
      reactions,
    };
  }, [payload, selectedByQuestion]);

  if (!open || !payload) return null;

  const activeQuestions: PressBoardQuestion[] =
    activeRoom === 'press' ? payload.pressQuestions : payload.boardQuestions;

  const pressAnsweredCount = payload.pressQuestions.filter((q) => Boolean(selectedByQuestion[q.id])).length;
  const boardAnsweredCount = payload.boardQuestions.filter((q) => Boolean(selectedByQuestion[q.id])).length;
  const totalAnswered = pressAnsweredCount + boardAnsweredCount;

  const projectedMorale = Math.max(20, Math.min(100, currentMorale + summary.moraleDelta));
  const projectedBoard = Math.max(12, Math.min(100, currentBoardConfidence + summary.boardDelta));
  const projectedChem = Math.max(45, Math.min(100, currentChemistry + summary.chemistryDelta));

  const formatDelta = (val: number) => (val > 0 ? `+${val}%` : `${val}%`);
  const isPostMatch = payload.timing === 'post_match';
  const userGoals = payload.isUserHome ? (payload.homeGoals ?? 0) : (payload.awayGoals ?? 0);
  const oppGoals = payload.isUserHome ? (payload.awayGoals ?? 0) : (payload.homeGoals ?? 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#0a1116] border border-white/15 rounded-2xl overflow-hidden shadow-2xl my-auto">
        {/* Header Bar */}
        <div
          className={`px-5 sm:px-6 py-4 border-b border-white/12 ${
            activeRoom === 'press' ? 'bg-[#0e1720]' : 'bg-[#0b1914]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <ClubCrest club={payload.club} size={42} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-amber-300">
                  <span>{isPostMatch ? 'Pós-Jogo Decisivo' : 'Pré-Jogo Decisivo'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{payload.importanceLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-300">{payload.competition.shortName}</span>
                </div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white truncate">
                  {activeRoom === 'press'
                    ? 'Sala de Entrevista Coletiva'
                    : 'Reunião com a Diretoria do Clube'}
                </h2>
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-400 mt-0.5">
                  <span>
                    {payload.club.shortName} vs {payload.opponentClub.shortName}
                  </span>
                  {isPostMatch && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular font-bold text-white">
                        Placar: {payload.club.shortName} {userGoals} x {oppGoals}{' '}
                        {payload.opponentClub.shortName}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const nextMuted = !isAudioMuted;
                  audioSynth.setMuted(nextMuted);
                  setIsAudioMuted(nextMuted);
                  if (!nextMuted && open) {
                    audioSynth.startPressBoardAmbience(activeRoom);
                    audioSynth.playMicPowerOn();
                  }
                }}
                aria-label={isAudioMuted ? 'Ativar efeitos sonoros' : 'Silenciar efeitos sonoros'}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141f26] hover:bg-[#1c2c36] border border-white/15 text-xs font-semibold text-slate-300 cursor-pointer whitespace-nowrap shrink-0"
              >
                {isAudioMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
                )}
                {isAudioMuted ? 'Som mudo' : 'Som ativo'}
              </button>

              <button
                type="button"
                onClick={() => {
                  audioSynth.stopPressBoardAmbience();
                  onSkip();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141f26] hover:bg-[#1c2c36] border border-white/15 text-xs font-semibold text-slate-300 cursor-pointer whitespace-nowrap shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                {skipLabel}
              </button>
            </div>
          </div>

          {/* Rivalry & Tactical Telemetry Context Strip */}
          {(payload.rivalry?.isRivalry || (payload.tacticalInsights && payload.tacticalInsights.length > 0)) && (
            <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-white/10 text-[11px]">
              {payload.rivalry?.isRivalry && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-rose-500/15 border border-rose-400/35 text-rose-200 font-bold">
                  <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>{payload.rivalry.derbyName}</span>
                  {payload.rivalry.establishedYear && (
                    <span className="text-rose-300/80 font-mono-tabular">
                      · desde {payload.rivalry.establishedYear}
                    </span>
                  )}
                </div>
              )}
              {payload.tacticalInsights?.map((chip) => (
                <div
                  key={`${chip.label}-${chip.value}`}
                  className={`flex items-center gap-1 px-2 py-1 rounded border font-mono-tabular ${
                    chip.tone === 'positive'
                      ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                      : chip.tone === 'warning'
                      ? 'bg-amber-500/10 border-amber-400/30 text-amber-200'
                      : 'bg-[#070d11] border-white/12 text-slate-300'
                  }`}
                >
                  <Target className="w-3 h-3 shrink-0 opacity-75" />
                  <span className="text-slate-400">{chip.label}:</span>
                  <strong className="text-white">{chip.value}</strong>
                </div>
              ))}
            </div>
          )}

          {/* Live Morale / Board / Chemistry Gauges */}
          <div className="grid grid-cols-3 gap-3 mt-4 pt-3 border-t border-white/10 text-xs">
            <div className="bg-[#070d11] border border-white/10 rounded-lg px-3 py-2">
              <div className="flex items-center justify-between text-slate-400 text-[11px]">
                <span className="flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
                  Moral do Clube
                </span>
                {summary.moraleDelta !== 0 && (
                  <span
                    className={`font-mono-tabular font-bold ${
                      summary.moraleDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatDelta(summary.moraleDelta)}
                  </span>
                )}
              </div>
              <div className="font-mono-tabular font-extrabold text-base text-white mt-0.5">
                {projectedMorale}%
              </div>
            </div>

            <div className="bg-[#070d11] border border-white/10 rounded-lg px-3 py-2">
              <div className="flex items-center justify-between text-slate-400 text-[11px]">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Diretoria
                </span>
                {summary.boardDelta !== 0 && (
                  <span
                    className={`font-mono-tabular font-bold ${
                      summary.boardDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatDelta(summary.boardDelta)}
                  </span>
                )}
              </div>
              <div className="font-mono-tabular font-extrabold text-base text-white mt-0.5">
                {projectedBoard}%
              </div>
            </div>

            <div className="bg-[#070d11] border border-white/10 rounded-lg px-3 py-2">
              <div className="flex items-center justify-between text-slate-400 text-[11px]">
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  Química
                </span>
                {summary.chemistryDelta !== 0 && (
                  <span
                    className={`font-mono-tabular font-bold ${
                      summary.chemistryDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatDelta(summary.chemistryDelta)}
                  </span>
                )}
              </div>
              <div className="font-mono-tabular font-extrabold text-base text-white mt-0.5">
                {projectedChem}%
              </div>
            </div>
          </div>

          {/* Room Switcher Segmented Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-[#070c10] rounded-lg border border-white/10 mt-3">
            <button
              type="button"
              onClick={() => setActiveRoom('press')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                activeRoom === 'press'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              Entrevista Coletiva ({pressAnsweredCount}/{payload.pressQuestions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveRoom('board')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                activeRoom === 'board'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              Reunião com a Diretoria ({boardAnsweredCount}/{payload.boardQuestions.length})
            </button>
          </div>
        </div>

        {/* Interactive 3D Press Auditorium & Executive Boardroom Stage */}
        <div className="relative h-52 sm:h-60 w-full bg-[#060c11] border-b border-white/12 select-none">
          <div
            ref={sceneMountRef}
            onPointerDown={(e) => {
              dragLookRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!dragLookRef.current.active) return;
              const dx = e.clientX - dragLookRef.current.lastX;
              const dy = e.clientY - dragLookRef.current.lastY;
              dragLookRef.current.lastX = e.clientX;
              dragLookRef.current.lastY = e.clientY;
              sceneEngineRef.current?.updateLookDelta(dx, dy);
            }}
            onPointerUp={(e) => {
              dragLookRef.current.active = false;
              try {
                (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            onPointerCancel={() => {
              dragLookRef.current.active = false;
            }}
            className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
          />

          <div className="pointer-events-none absolute top-2.5 left-3 px-2.5 py-1 rounded-md bg-[#081016]/95 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            {activeRoom === 'press' ? (
              <>
                <Camera className="w-3 h-3" />
                Coletiva 3D · Arraste para Olhar a Sala
              </>
            ) : (
              <>
                <Briefcase className="w-3 h-3 text-emerald-300" />
                Sala Executiva 3D · Arraste para Olhar
              </>
            )}
          </div>

          <div className="absolute bottom-2.5 right-3 flex flex-wrap items-center gap-1 bg-[#081016]/95 border border-white/15 rounded-lg p-1">
            {(
              [
                ['desk', 'Bancada'],
                ['audience', activeRoom === 'press' ? 'Imprensa' : 'Diretoria'],
                ['wide', 'Geral'],
              ] as [PressBoardCameraPreset, string][]
            ).map(([pid, label]) => (
              <button
                key={pid}
                type="button"
                onClick={() => {
                  setCameraPreset(pid);
                  sceneEngineRef.current?.resetLook();
                }}
                className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                  cameraPreset === pid
                    ? activeRoom === 'press'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => sceneEngineRef.current?.resetLook()}
              title="Centralizar câmera"
              className="p-1 rounded text-slate-300 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Questions & Choices Body */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[42vh] overflow-y-auto">
          {activeQuestions.map((question, qIdx) => {
            const chosen = selectedByQuestion[question.id];
            return (
              <div
                key={question.id}
                className="rounded-xl bg-[#070c10] border border-white/10 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {question.category && (
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                          question.category === 'rivalidade'
                            ? 'bg-rose-500/15 border-rose-400/35 text-rose-300'
                            : question.category === 'tatica'
                            ? 'bg-sky-500/15 border-sky-400/35 text-sky-300'
                            : question.category === 'destaque'
                            ? 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                            : question.category === 'diretoria'
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                            : 'bg-white/5 border-white/15 text-slate-300'
                        }`}
                      >
                        {question.category === 'rivalidade'
                          ? 'Rivalidade'
                          : question.category === 'tatica'
                          ? 'Análise Tática'
                          : question.category === 'destaque'
                          ? 'Destaque'
                          : question.category === 'diretoria'
                          ? 'Diretoria'
                          : 'Pós-Jogo'}
                      </span>
                    )}
                    <span className="font-bold text-white">{question.speakerName}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-400">{question.speakerRole}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-slate-400">
                    {question.contextTag && (
                      <span className="text-slate-300 font-semibold">{question.contextTag}</span>
                    )}
                    <span>
                      Pauta {qIdx + 1}/{activeQuestions.length}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-slate-100 leading-relaxed font-medium">
                  “{question.prompt}”
                </p>

                <div className="grid grid-cols-1 gap-2">
                  {question.choices.map((choice) => {
                    const isSelected = chosen?.id === choice.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() => {
                          setSelectedByQuestion((prev) => ({
                            ...prev,
                            [question.id]: choice,
                          }));
                          const mood =
                            choice.pressTension || choice.boardDelta < 0
                              ? 'tense'
                              : choice.moraleDelta >= 4 || choice.boardDelta >= 3
                                ? 'positive'
                                : 'neutral';
                          sceneEngineRef.current?.triggerReaction(mood);

                          if (activeRoom === 'press') {
                            const bursts =
                              choice.tone === 'audacioso' || choice.tone === 'positivo' ? 4 : 2;
                            audioSynth.playCameraFlashBurst(bursts);
                            sceneEngineRef.current?.triggerFlashBurst(bursts + 1);
                            audioSynth.playPressMurmurReaction(mood);
                          } else {
                            if (choice.boardDelta >= 3 || choice.moraleDelta >= 5) {
                              audioSynth.playBoardApplause('polite');
                            } else {
                              audioSynth.playPressMurmurReaction(
                                choice.boardDelta < 0 ? 'tense' : 'neutral'
                              );
                            }
                          }
                        }}
                        className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? activeRoom === 'press'
                              ? 'bg-amber-400/15 border-amber-400 text-white'
                              : 'bg-emerald-500/15 border-emerald-400 text-white'
                            : 'bg-[#0b1318] border-white/10 hover:border-white/25 text-slate-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-xs flex items-center gap-1.5">
                            {isSelected && (
                              <CheckCircle2
                                className={`w-3.5 h-3.5 ${
                                  activeRoom === 'press' ? 'text-amber-400' : 'text-emerald-400'
                                }`}
                              />
                            )}
                            {choice.label}
                          </span>
                          <div className="flex items-center gap-2 text-[11px] font-mono-tabular">
                            <span
                              className={
                                choice.moraleDelta >= 0 ? 'text-sky-300' : 'text-rose-300'
                              }
                            >
                              Moral {formatDelta(choice.moraleDelta)}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span
                              className={
                                choice.boardDelta >= 0 ? 'text-emerald-300' : 'text-amber-300'
                              }
                            >
                              Diretoria {formatDelta(choice.boardDelta)}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 italic">{choice.quote}</p>
                      </button>
                    );
                  })}
                </div>

                {chosen && (
                  <div className="rounded-lg bg-[#0d171d] border border-white/10 px-3 py-2 text-xs text-slate-200">
                    <span className="font-semibold text-emerald-300">Repercussão imediata: </span>
                    {chosen.reactionNote}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer CTA */}
        <div className="px-5 sm:px-6 py-4 bg-[#080e12] border-t border-white/12 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            {totalAnswered === 0 ? (
              <span>Escolha ao menos uma resposta na coletiva ou diretoria para influenciar a moral.</span>
            ) : (
              <span>
                {totalAnswered} resposta(s) registrada(s) ·{' '}
                <strong className="text-white">
                  Moral {formatDelta(summary.moraleDelta)} · Diretoria {formatDelta(summary.boardDelta)}
                </strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeRoom === 'press' && boardAnsweredCount === 0 && (
              <button
                type="button"
                onClick={() => setActiveRoom('board')}
                className="px-3.5 py-2.5 rounded-lg bg-[#111c23] hover:bg-[#192833] border border-white/15 text-xs font-bold text-emerald-300 cursor-pointer whitespace-nowrap"
              >
                Ir para Reunião com a Diretoria
              </button>
            )}
            <button
              type="button"
              disabled={totalAnswered === 0}
              onClick={() => {
                audioSynth.stopPressBoardAmbience();
                if (summary.boardDelta >= 2 || summary.moraleDelta >= 4) {
                  if (activeRoom === 'board' || summary.roomUsed === 'board' || summary.roomUsed === 'both') {
                    audioSynth.playBoardApplause('enthusiastic');
                  } else {
                    audioSynth.playCameraFlashBurst(4);
                  }
                }
                onComplete(summary);
              }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-slate-500 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
            >
              {confirmLabel ??
                (isPostMatch ? 'Confirmar e Aplicar Moral' : 'Confirmar e Seguir')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
