import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Gamepad2,
  GraduationCap,
  Monitor,
  Play,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  Tablet,
  Trophy,
  X,
} from 'lucide-react';
import {
  ALL_TUTORIAL_ACTIONS,
  TUTORIAL_CURRICULUM,
  TutorialActionType,
  getTutorialControlPrompt,
} from '../data/tutorialCurriculum';
import {
  ConsoleButtonScheme,
  ControlBindings,
  ControlDeviceProfile,
} from '../types/football';

interface FootballTutorialModalProps {
  open: boolean;
  onClose: () => void;
  deviceProfile: ControlDeviceProfile;
  onChangeDeviceProfile?: (profile: ControlDeviceProfile) => void;
  bindings: ControlBindings;
  consoleScheme?: ConsoleButtonScheme;
  completedActions: TutorialActionType[];
  onResetProgress?: () => void;
  onLaunchPracticeMatch?: () => void;
  inMatch?: boolean;
  onOpenLivePitchHud?: () => void;
}

export const FootballTutorialModal: React.FC<FootballTutorialModalProps> = ({
  open,
  onClose,
  deviceProfile,
  onChangeDeviceProfile,
  bindings,
  consoleScheme,
  completedActions,
  onResetProgress,
  onLaunchPracticeMatch,
  inMatch = false,
  onOpenLivePitchHud,
}) => {
  const [activeIdx, setActiveIdx] = useState<number>(0);

  const completedSet = useMemo(() => new Set(completedActions), [completedActions]);
  const totalCount = ALL_TUTORIAL_ACTIONS.length;
  const doneCount = ALL_TUTORIAL_ACTIONS.filter((a) => completedSet.has(a)).length;
  const pct = Math.round((doneCount / Math.max(1, totalCount)) * 100);

  if (!open) return null;

  const activeModule = TUTORIAL_CURRICULUM[activeIdx] ?? TUTORIAL_CURRICULUM[0];
  const moduleDoneCount = activeModule.actions.filter((a) => completedSet.has(a.action)).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 animate-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Academia de Comandos — Tutorial Interativo"
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-hidden rounded-xl border border-emerald-500/35 bg-[#07100c] text-slate-100 shadow-2xl flex flex-col animate-modal-panel">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0b1812] px-4 sm:px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-400/15 text-amber-300">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
                Academia de Campo · Padrão Profissional
              </p>
              <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-tight text-white">
                Tutorial Interativo de Jogo
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Device layout quick switch */}
            {onChangeDeviceProfile && (
              <div className="flex items-center rounded-md border border-white/15 bg-[#060d0a] p-0.5">
                {(
                  [
                    ['desktop', Monitor, 'PC'],
                    ['console', Gamepad2, 'Console'],
                    ['mobile', Smartphone, 'Celular'],
                    ['tablet', Tablet, 'Tablet'],
                  ] as const
                ).map(([pid, Icon, label]) => {
                  const active = deviceProfile === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => onChangeDeviceProfile(pid)}
                      className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span className="hidden sm:inline">{label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Fechar tutorial"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Global progress bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#09140f] px-4 sm:px-6 py-2.5">
          <div className="flex items-center gap-3 flex-1 min-w-[200px]">
            <span className="text-xs font-bold text-slate-200 whitespace-nowrap">
              Progresso dos Fundamentos: {doneCount}/{totalCount}
            </span>
            <div className="h-2 flex-1 max-w-xs overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="font-mono-tabular text-xs font-extrabold text-emerald-400">
              {pct}%
            </span>
          </div>

          {onResetProgress && doneCount > 0 && (
            <button
              type="button"
              onClick={onResetProgress}
              className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-amber-300 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reiniciar Checklist
            </button>
          )}
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 md:grid-cols-12 overflow-y-auto">
          {/* Left Rail: 5 Drill Modules */}
          <div className="border-b md:border-b-0 md:border-r border-white/10 bg-[#08120e] p-3 sm:p-4 md:col-span-5 space-y-2">
            {TUTORIAL_CURRICULUM.map((mod, idx) => {
              const modDone = mod.actions.filter((a) => completedSet.has(a.action)).length;
              const modTotal = mod.actions.length;
              const allDone = modDone === modTotal;
              const isSelected = idx === activeIdx;

              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`w-full text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-emerald-400/70 bg-emerald-950/55'
                      : 'border-white/10 bg-[#0b1812] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`font-mono-tabular text-xs font-black px-1.5 py-0.5 rounded ${
                          allDone
                            ? 'bg-emerald-500 text-slate-950'
                            : isSelected
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {mod.number}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-white">
                        {mod.title}
                      </span>
                    </div>
                    <span
                      className={`font-mono-tabular text-[11px] font-bold ${
                        allDone ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {modDone}/{modTotal}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400 line-clamp-2">
                    {mod.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Pane: Active Drill Steps + Control Mapping + Pro Coach Tip */}
          <div className="p-4 sm:p-6 md:col-span-7 flex flex-col justify-between gap-4 bg-[#07100c]">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                    Módulo {activeModule.number} · {moduleDoneCount}/{activeModule.actions.length}{' '}
                    concluídos
                  </span>
                  <h3 className="mt-0.5 font-display text-xl font-extrabold text-white">
                    {activeModule.title}
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {activeModule.subtitle}
                  </p>
                </div>
              </div>

              {/* Action Checklist & Adaptive Controls */}
              <div className="space-y-2.5">
                {activeModule.actions.map((step) => {
                  const done = completedSet.has(step.action);
                  const controlPrompt = getTutorialControlPrompt(
                    step.controlToken,
                    deviceProfile,
                    bindings,
                    consoleScheme
                  );
                  return (
                    <div
                      key={step.action}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 ${
                        done
                          ? 'border-emerald-500/45 bg-emerald-950/35'
                          : 'border-white/12 bg-[#0c1a14]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="h-4 w-4 text-slate-500 shrink-0" />
                        )}
                        <span
                          className={`text-xs sm:text-sm font-semibold ${
                            done ? 'text-emerald-200' : 'text-slate-100'
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>

                      <span className="rounded border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 font-mono-tabular text-[11px] font-extrabold text-amber-300 whitespace-nowrap">
                        {controlPrompt}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Tactical Coach Pro Tip */}
              <div className="rounded-lg border border-sky-400/30 bg-sky-950/25 p-3.5">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-sky-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Leitura de Jogo
                </div>
                <p className="mt-1 text-xs text-slate-200 leading-relaxed">
                  {activeModule.coachTip}
                </p>
              </div>
            </div>

            {/* Footer Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeIdx === 0}
                  onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                  className="flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={activeIdx === TUTORIAL_CURRICULUM.length - 1}
                  onClick={() =>
                    setActiveIdx((i) => Math.min(TUTORIAL_CURRICULUM.length - 1, i + 1))
                  }
                  className="flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                >
                  Próximo
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!inMatch && onLaunchPracticeMatch && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLaunchPracticeMatch();
                    }}
                    className="flex items-center gap-2 rounded-md bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-slate-950 cursor-pointer shadow-lg"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Treinar em Campo Agora
                  </button>
                )}
                {inMatch && onOpenLivePitchHud && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenLivePitchHud();
                      onClose();
                    }}
                    className="flex items-center gap-2 rounded-md bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-slate-950 cursor-pointer"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Ativar Guia na Tela do Jogo
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md border border-white/15 bg-[#0e1e17] hover:bg-[#152a21] px-4 py-2 text-xs font-bold text-slate-100 cursor-pointer"
                >
                  {inMatch ? 'Voltar ao Jogo' : 'Entendi'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface MatchTutorialDockProps {
  visible: boolean;
  onDismiss: () => void;
  onOpenFullModal: () => void;
  deviceProfile: ControlDeviceProfile;
  bindings: ControlBindings;
  consoleScheme?: ConsoleButtonScheme;
  completedActions: TutorialActionType[];
}

export const MatchTutorialDock: React.FC<MatchTutorialDockProps> = ({
  visible,
  onDismiss,
  onOpenFullModal,
  deviceProfile,
  bindings,
  consoleScheme,
  completedActions,
}) => {
  const [manualIdx, setManualIdx] = useState<number | null>(null);
  const completedSet = useMemo(() => new Set(completedActions), [completedActions]);

  const firstIncompleteIdx = useMemo(() => {
    const idx = TUTORIAL_CURRICULUM.findIndex((m) =>
      m.actions.some((a) => !completedSet.has(a.action))
    );
    return idx === -1 ? TUTORIAL_CURRICULUM.length - 1 : idx;
  }, [completedSet]);

  if (!visible) return null;

  const activeIdx = manualIdx ?? firstIncompleteIdx;
  const activeMod = TUTORIAL_CURRICULUM[activeIdx] ?? TUTORIAL_CURRICULUM[0];
  const allCompleted = ALL_TUTORIAL_ACTIONS.every((a) => completedSet.has(a));
  const doneTotal = ALL_TUTORIAL_ACTIONS.filter((a) => completedSet.has(a)).length;

  return (
    <div className="pointer-events-auto w-[300px] sm:w-[335px] rounded-xl border border-emerald-400/45 bg-[#07100c]/95 text-slate-100 shadow-2xl overflow-hidden">
      {/* Top strip */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0b1b14] px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          {allCompleted ? (
            <Trophy className="h-4 w-4 text-amber-400 shrink-0" />
          ) : (
            <GraduationCap className="h-4 w-4 text-emerald-400 shrink-0" />
          )}
          <span className="truncate text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
            {allCompleted
              ? 'Tutorial Completo!'
              : `Tutorial ${activeMod.number}/05 · ${activeMod.title}`}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="font-mono-tabular text-[10px] font-bold text-amber-300 mr-1">
            {doneTotal}/{ALL_TUTORIAL_ACTIONS.length}
          </span>
          <button
            type="button"
            onClick={onOpenFullModal}
            className="rounded px-1.5 py-0.5 text-[10px] font-bold text-sky-300 hover:bg-white/10 cursor-pointer"
            title="Abrir guia completo de controles"
          >
            Guia
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            title="Ocultar painel do tutorial"
            aria-label="Ocultar tutorial"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Checklist items */}
      <div className="p-2.5 space-y-1.5">
        {allCompleted ? (
          <div className="rounded-lg border border-amber-400/35 bg-amber-400/10 p-2.5 text-xs text-amber-200">
            <p className="font-bold">Parabéns! Todos os fundamentos dominados em campo.</p>
            <p className="mt-1 text-[11px] text-slate-300">
              Você pode reabrir este guia a qualquer momento no botão Tutorial no topo.
            </p>
          </div>
        ) : (
          <>
            {activeMod.actions.map((step) => {
              const done = completedSet.has(step.action);
              const prompt = getTutorialControlPrompt(
                step.controlToken,
                deviceProfile,
                bindings,
                consoleScheme
              );
              return (
                <div
                  key={step.action}
                  className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-[11px] ${
                    done
                      ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
                      : 'border-white/10 bg-[#0b1712] text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    )}
                    <span className="truncate font-semibold">{step.label}</span>
                  </div>
                  <span className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 font-mono-tabular text-[10px] font-extrabold text-amber-300 shrink-0">
                    {prompt}
                  </span>
                </div>
              );
            })}

            {/* Module pager */}
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setManualIdx(
                      (activeIdx - 1 + TUTORIAL_CURRICULUM.length) %
                        TUTORIAL_CURRICULUM.length
                    )
                  }
                  className="rounded border border-white/10 bg-white/5 p-1 text-slate-300 hover:bg-white/10 cursor-pointer"
                  title="Módulo anterior"
                >
                  <ChevronLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setManualIdx((activeIdx + 1) % TUTORIAL_CURRICULUM.length)
                  }
                  className="rounded border border-white/10 bg-white/5 p-1 text-slate-300 hover:bg-white/10 cursor-pointer"
                  title="Próximo módulo"
                >
                  <ChevronRight className="h-3 w-3" />
                </button>
                {manualIdx !== null && (
                  <button
                    type="button"
                    onClick={() => setManualIdx(null)}
                    className="ml-1 text-[10px] font-semibold text-emerald-400 hover:underline cursor-pointer"
                  >
                    Auto
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onDismiss}
                className="text-[10px] font-semibold text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Ocultar
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
