import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bus,
  Compass,
  DoorOpen,
  Pause,
  Plane,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioSynth } from '../engine/audioSynth';
import {
  FirstPersonScene3D,
  FirstPersonSceneConfig,
  FirstPersonTravelStage,
} from '../engine/FirstPersonScene3D';
import { Club, Competition } from '../types/football';
import { ClubCrest } from './ClubCrest';

export interface FirstPersonTravelTransitionProps {
  mode: 'airplane' | 'bus';
  club: Club;
  opponentClub: Club;
  competition: Competition;
  stadiumName: string;
  playerName: string;
  playerNumber?: number;
  playerSkinTone?: string;
  passportNumber?: string;
  birthCountryName?: string;
  sportsNationalityName?: string;
  ticketCode?: string;
  originLabel: string;
  destinationLabel: string;
  onContinueToMatch: () => void;
  onCancel?: () => void;
}

const AUTO_ARRIVAL_SECONDS = 9;

export const FirstPersonTravelTransition: React.FC<FirstPersonTravelTransitionProps> = ({
  mode,
  club,
  opponentClub,
  competition,
  stadiumName,
  playerName,
  playerNumber = 10,
  playerSkinTone,
  passportNumber,
  birthCountryName,
  sportsNationalityName,
  ticketCode,
  originLabel,
  destinationLabel,
  onContinueToMatch,
  onCancel,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FirstPersonScene3D | null>(null);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const continuedRef = useRef(false);

  const [remainingSeconds, setRemainingSeconds] = useState<number>(AUTO_ARRIVAL_SECONDS);
  const [holdExplore, setHoldExplore] = useState<boolean>(false);
  const [travelStage, setTravelStage] = useState<FirstPersonTravelStage>('boarding');
  const [isMuted, setIsMuted] = useState<boolean>(() => audioSynth.isMuted());

  const triggerContinue = () => {
    if (continuedRef.current) return;
    continuedRef.current = true;
    audioSynth.stopTravelAmbience();
    onContinueToMatch();
  };

  useEffect(() => {
    if (!mountRef.current) return;

    const cfg: FirstPersonSceneConfig = {
      mode,
      travelStage: 'boarding',
      club,
      opponentClub,
      playerName,
      playerSkinTone,
      playerNumber,
      originLabel,
      destinationLabel,
      ticketCode,
      passportNumber,
      birthCountryName,
      sportsNationalityName,
      competitionName: competition.shortName || competition.name,
    };

    const sceneEngine = new FirstPersonScene3D(mountRef.current, cfg);
    engineRef.current = sceneEngine;

    audioSynth.playBoardingPassScan();
    audioSynth.startTravelAmbience(mode);

    const enrouteTimer = window.setTimeout(() => {
      setTravelStage('enroute');
      sceneEngine.setTravelStage('enroute');
      audioSynth.playCabinChime();
    }, 3400);

    return () => {
      window.clearTimeout(enrouteTimer);
      audioSynth.stopTravelAmbience();
      sceneEngine.dispose();
      engineRef.current = null;
    };
  }, [
    mode,
    club,
    opponentClub,
    competition.shortName,
    competition.name,
    playerName,
    playerSkinTone,
    playerNumber,
    originLabel,
    destinationLabel,
    ticketCode,
    passportNumber,
    birthCountryName,
    sportsNationalityName,
  ]);

  useEffect(() => {
    engineRef.current?.setTravelStage(travelStage);
  }, [travelStage]);

  useEffect(() => {
    if (holdExplore) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        const next = Math.max(0, +(prev - 0.1).toFixed(1));
        if (next <= 0) {
          window.clearInterval(timer);
          triggerContinue();
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdExplore]);

  const progressPct = Math.min(
    100,
    Math.max(0, ((AUTO_ARRIVAL_SECONDS - remainingSeconds) / AUTO_ARRIVAL_SECONDS) * 100)
  );
  const secondsCeil = Math.max(1, Math.ceil(remainingSeconds));
  const isAirplane = mode === 'airplane';
  const VehicleIcon = isAirplane ? Plane : Bus;

  return (
    <div className="fixed inset-0 z-50 bg-[#05080b] flex flex-col select-none">
      {/* Top Solid Header (zero backdrop-blur over WebGL) */}
      <div className="bg-[#091015] border-b border-white/12 px-4 sm:px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#101c24] border border-white/15 flex items-center justify-center shrink-0">
              <VehicleIcon className={`w-5 h-5 ${isAirplane ? 'text-sky-400' : 'text-emerald-400'}`} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display font-extrabold text-base sm:text-lg text-white truncate">
                  {isAirplane
                    ? travelStage === 'boarding'
                      ? 'Embarque no Portão · Avião da Delegação'
                      : 'Em Voo · Avião da Delegação'
                    : travelStage === 'boarding'
                      ? 'Embarque no CT · Ônibus Oficial do Clube'
                      : 'Na Estrada · Ônibus Oficial do Clube'}
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                <span className="text-amber-300 font-semibold">{competition.name}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {originLabel} → {destinationLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{stadiumName}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0d171e] border border-white/15">
              <button
                type="button"
                onClick={() => {
                  setTravelStage('boarding');
                  audioSynth.playBoardingPassScan();
                }}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  travelStage === 'boarding'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <DoorOpen className="w-3 h-3" />
                {isAirplane ? 'Portão / Ponte' : 'Subindo no Ônibus'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTravelStage('enroute');
                  audioSynth.playCabinChime();
                }}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  travelStage === 'enroute'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <VehicleIcon className="w-3 h-3" />
                {isAirplane ? 'Cabine em Voo' : 'Na Poltrona'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const nextMuted = !isMuted;
                audioSynth.setMuted(nextMuted);
                setIsMuted(nextMuted);
                if (!nextMuted) {
                  audioSynth.startTravelAmbience(mode);
                }
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#101a21] hover:bg-[#172630] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-300" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
              )}
              {isMuted ? 'Mudo' : 'Som'}
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.resetLook()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#101a21] hover:bg-[#172630] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
              Centralizar Olhar
            </button>
            <button
              type="button"
              onClick={() => setHoldExplore((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                holdExplore
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-[#101a21] hover:bg-[#172630] text-slate-200 border-white/15'
              }`}
            >
              {holdExplore ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {holdExplore ? 'Retomar Chegada' : 'Explorar Cabine'}
            </button>
            {onCancel && (
              <button
                type="button"
                onClick={() => {
                  audioSynth.stopTravelAmbience();
                  onCancel();
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#182128] hover:bg-[#222f39] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar
              </button>
            )}
          </div>
        </div>

        {/* Arrival Progress Bar */}
        <div className="mt-2.5 flex items-center gap-3">
          <div className="flex-1 h-1.5 rounded-sm bg-[#142029] overflow-hidden">
            <div
              className={`h-full transition-[width] duration-100 ${
                isAirplane ? 'bg-sky-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="text-[11px] font-mono-tabular text-slate-300 whitespace-nowrap shrink-0">
            {holdExplore
              ? 'Modo exploração livre'
              : travelStage === 'boarding'
                ? 'Embarcando delegação...'
                : `Desembarque em ${secondsCeil}s`}
          </span>
        </div>
      </div>

      {/* Interactive 3D First-Person Viewport */}
      <div
        ref={mountRef}
        onPointerDown={(e) => {
          dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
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
            (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        className="flex-1 w-full relative overflow-hidden cursor-grab active:cursor-grabbing touch-none"
      />

      {/* Bottom Solid Matchday Travel Strip */}
      <div className="bg-[#091015] border-t border-white/12 px-4 sm:px-6 py-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Matchup & Athlete Boarding Summary */}
          <div className="flex flex-wrap items-center gap-4 min-w-0">
            <div className="flex items-center gap-2.5 bg-[#0e1820] border border-white/10 rounded-lg px-3 py-2 shrink-0">
              <ClubCrest club={club} size={28} />
              <span className="font-display font-extrabold text-sm text-white">
                {club.shortName}
              </span>
              <span className="text-xs font-semibold text-slate-500">vs</span>
              <span className="font-display font-extrabold text-sm text-white">
                {opponentClub.shortName}
              </span>
              <ClubCrest club={opponentClub} size={28} />
            </div>

            <div className="min-w-0 text-xs text-slate-300 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-bold text-white">
                  #{playerNumber} {playerName}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-amber-300">
                  {ticketCode ?? (isAirplane ? 'VOO-MUNDIAL-26' : 'BUS-DELEGACAO')}
                </span>
                {passportNumber && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-sky-300">
                      Passaporte {passportNumber}
                    </span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>
                  Arraste a tela ou use W A S D / Setas para olhar o elenco no{' '}
                  {isAirplane ? 'avião' : 'ônibus'}
                </span>
              </div>
            </div>
          </div>

          {/* Primary CTA */}
          <div className="flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={triggerContinue}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              Chegar ao Estádio e Jogar
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
