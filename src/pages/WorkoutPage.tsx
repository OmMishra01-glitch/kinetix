import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Clock,
  Dumbbell,
  History,
  Play,
  Plus,
  Scale,
  Timer,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useIronPulse } from '../hooks/useIronPulseStore';
import { useRestTimerActions } from '../hooks/useRestTimer';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { EXERCISE_LIBRARY, MUSCLE_LABELS } from '../data/exercises';
import {
  displayToKg,
  formatDuration,
  formatShortDate,
  getLastSessionSetsForExercise,
  getPreviousBestForExercise,
  kgToDisplay,
} from '../services/calculations';
import { ExerciseTemplate, SplitType, WorkoutRoutine } from '../types';

export const WorkoutPage: React.FC = () => {
  const {
    state,
    startWorkout,
    updateActiveWorkout,
    finishActiveWorkout,
    cancelActiveWorkout,
    addCustomRoutine,
    deleteCustomRoutine,
    openPlateCalc,
    showToast,
  } = useIronPulse();
  const { startRestTimer } = useRestTimerActions();

  const unit = state.profile.weightUnit;
  const [subTab, setSubTab] = useState<'routines' | 'history'>('routines');
  const [splitFilter, setSplitFilter] = useState<'all' | SplitType>('all');
  // Null = Auto (uses each exercise's prescribed ex.restSec, e.g. 150s for Squats)
  const [restOverride, setRestOverride] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [builderOpen, setBuilderOpen] = useState(false);

  // Mid-workout Add / Swap exercise picker modal
  const [pickerMode, setPickerMode] = useState<{ kind: 'add' } | { kind: 'swap'; exIdx: number } | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');

  // Custom routine builder state
  const [routineName, setRoutineName] = useState('');
  const [selectedExIds, setSelectedExIds] = useState<string[]>(['bench_press', 'barbell_row', 'squat']);

  const builderRef = useRef<HTMLDivElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap(builderOpen, builderRef, () => setBuilderOpen(false));
  useFocusTrap(Boolean(pickerMode), pickerRef, () => setPickerMode(null));

  // Live session elapsed timer
  useEffect(() => {
    if (!state.activeWorkout) {
      setElapsedSec(0);
      return;
    }
    const tick = () => {
      const startMs = new Date(state.activeWorkout!.startedAt).getTime();
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [state.activeWorkout]);

  const handleSaveCustomRoutine = () => {
    if (!routineName.trim() || selectedExIds.length === 0) return;
    const exercises = selectedExIds
      .map((id) => EXERCISE_LIBRARY.find((e) => e.id === id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .map((ex) => ({
        exerciseId: ex.id,
        name: ex.name,
        muscleGroup: ex.muscleGroup,
        secondaryMuscles: ex.secondaryMuscles,
        targetSets: ex.defaultSets,
        targetReps: ex.defaultReps,
        restSec: ex.defaultRestSec,
      }));

    addCustomRoutine({
      name: routineName.trim(),
      tag: 'Custom',
      splitType: 'custom',
      estimatedMinutes: Math.max(25, exercises.length * 10),
      exercises,
    });
    setRoutineName('');
    setBuilderOpen(false);
  };

  // ========================
  // ACTIVE WORKOUT VIEW
  // ========================
  if (state.activeWorkout) {
    const session = state.activeWorkout;
    const completedSets = session.exercises.reduce(
      (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
      0
    );
    const totalSets = session.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
    const liveVolumeKg = session.exercises.reduce(
      (sum, ex) =>
        sum + ex.sets.reduce((sSum, s) => sSum + (s.completed ? s.weightKg * s.reps : 0), 0),
      0
    );

    // Decide whether to launch the rest timer OUTSIDE the React state updater
    const toggleSetDone = (exIdx: number, setIdx: number) => {
      const targetEx = session.exercises[exIdx];
      const targetSet = targetEx?.sets[setIdx];
      if (!targetEx || !targetSet) return;

      const nextDone = !targetSet.completed;
      const prescribedRest = restOverride ?? targetEx.restSec;

      updateActiveWorkout((prev) => ({
        ...prev,
        exercises: prev.exercises.map((ex, i) =>
          i !== exIdx
            ? ex
            : {
                ...ex,
                sets: ex.sets.map((s, j) =>
                  j !== setIdx
                    ? s
                    : {
                        ...s,
                        completed: nextDone,
                        completedAt: nextDone ? new Date().toISOString() : undefined,
                      }
                ),
              }
        ),
      }));

      if (nextDone) {
        startRestTimer(prescribedRest, `Rest • ${targetEx.name.split(' ').slice(0, 2).join(' ')}`);
      }
    };

    const updateSetField = (
      exIdx: number,
      setIdx: number,
      field: 'weightKg' | 'reps' | 'rpe',
      value: number
    ) => {
      updateActiveWorkout((prev) => ({
        ...prev,
        exercises: prev.exercises.map((ex, i) =>
          i !== exIdx
            ? ex
            : {
                ...ex,
                sets: ex.sets.map((s, j) => (j !== setIdx ? s : { ...s, [field]: value })),
              }
        ),
      }));
    };

    const addSet = (exIdx: number) => {
      updateActiveWorkout((prev) => ({
        ...prev,
        exercises: prev.exercises.map((ex, i) => {
          if (i !== exIdx) return ex;
          const last = ex.sets[ex.sets.length - 1];
          return {
            ...ex,
            sets: [
              ...ex.sets,
              {
                id: `set_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                setNumber: ex.sets.length + 1,
                weightKg: last?.weightKg ?? 0,
                reps: last?.reps ?? 10,
                rpe: last?.rpe ?? 8,
                completed: false,
              },
            ],
          };
        }),
      }));
    };

    const removeSet = (exIdx: number, setIdx: number) => {
      const targetEx = session.exercises[exIdx];
      if (!targetEx || targetEx.sets.length <= 1) return;
      const removedSet = targetEx.sets[setIdx];

      updateActiveWorkout((prev) => ({
        ...prev,
        exercises: prev.exercises.map((ex, i) => {
          if (i !== exIdx || ex.sets.length <= 1) return ex;
          const filtered = ex.sets
            .filter((_, j) => j !== setIdx)
            .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
          return { ...ex, sets: filtered };
        }),
      }));

      if (removedSet) {
        showToast(`Removed Set ${removedSet.setNumber} from ${targetEx.name}`, 'info', {
          label: 'Undo',
          onAction: () => {
            updateActiveWorkout((prev) => ({
              ...prev,
              exercises: prev.exercises.map((ex, i) => {
                if (i !== exIdx) return ex;
                const nextSets = [...ex.sets];
                nextSets.splice(Math.min(setIdx, nextSets.length), 0, removedSet);
                return {
                  ...ex,
                  sets: nextSets.map((s, idx) => ({ ...s, setNumber: idx + 1 })),
                };
              }),
            }));
          },
        });
      }
    };

    const applyPickerExercise = (template: ExerciseTemplate) => {
      const lastSets = getLastSessionSetsForExercise(state.workouts, template.id);
      const newExercise = {
        exerciseId: template.id,
        name: template.name,
        muscleGroup: template.muscleGroup,
        secondaryMuscles: template.secondaryMuscles,
        restSec: template.defaultRestSec,
        sets: Array.from({ length: template.defaultSets }, (_, i) => {
          const ref = lastSets[i] ?? lastSets[0];
          return {
            id: `set_${template.id}_${Date.now()}_${i}`,
            setNumber: i + 1,
            weightKg: ref?.weightKg ?? 0,
            reps: ref?.reps ?? (parseInt(template.defaultReps, 10) || 10),
            rpe: ref?.rpe ?? 8,
            completed: false,
          };
        }),
      };

      if (pickerMode?.kind === 'swap') {
        const swapIdx = pickerMode.exIdx;
        const previousExercise = state.activeWorkout?.exercises[swapIdx];
        const workoutId = state.activeWorkout?.id;
        updateActiveWorkout((prev) => ({
          ...prev,
          exercises: prev.exercises.map((ex, i) => (i === swapIdx ? newExercise : ex)),
        }));
        showToast(`Swapped in ${template.name}`, 'success', {
          label: 'Undo',
          onAction: () => {
            if (!previousExercise || !workoutId) return;
            updateActiveWorkout((prev) => {
              if (prev.id !== workoutId) return prev;
              return {
                ...prev,
                exercises: prev.exercises.map((ex, i) =>
                  i === swapIdx ? previousExercise : ex
                ),
              };
            });
          },
        });
      } else {
        updateActiveWorkout((prev) => ({
          ...prev,
          exercises: [...prev.exercises, newExercise],
        }));
        showToast(`Added ${template.name} to workout`, 'success');
      }

      setPickerMode(null);
      setPickerSearch('');
    };

    const filteredLibrary = EXERCISE_LIBRARY.filter(
      (e) =>
        e.name.toLowerCase().includes(pickerSearch.toLowerCase()) ||
        MUSCLE_LABELS[e.muscleGroup].toLowerCase().includes(pickerSearch.toLowerCase())
    );

    return (
      <div className="space-y-4 animate-slide-up">
        {/* Sticky Active Session Header */}
        <div className="sticky top-0 z-20 -mx-4 px-4 sm:mx-0 sm:px-5 py-3.5 sm:rounded-2xl bg-[#0F0F12]/95 backdrop-blur-xl border-b sm:border border-white/[0.08] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[#C8F558] font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#C8F558] animate-pulse" />
                LIVE SESSION • <Clock className="w-3.5 h-3.5" />
                <span className="tabular-nums font-mono">{formatDuration(elapsedSec)}</span>
              </div>
              <h1 className="font-['Space_Grotesk'] text-lg sm:text-xl font-bold text-white truncate mt-0.5">
                {session.routineName}
              </h1>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={cancelActiveWorkout}
                className="pressable p-2 rounded-xl bg-white/[0.06] hover:bg-[#F43F5E]/20 text-zinc-300 hover:text-[#F43F5E]"
                title="Discard session (with Undo)"
                aria-label="Discard session"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                onClick={finishActiveWorkout}
                className="pressable px-4 py-2 rounded-xl bg-[#C8F558] text-[#0A0A0B] text-xs sm:text-sm font-bold glow-lime"
              >
                Finish
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3">
              <span className="text-zinc-300">
                Sets: <strong className="text-white">{completedSets}/{totalSets}</strong>
              </span>
              <span className="text-zinc-300">
                Volume:{' '}
                <strong className="text-[#C8F558]">
                  {Math.round(kgToDisplay(liveVolumeKg, unit)).toLocaleString()} {unit}
                </strong>
              </span>
            </div>

            {/* Rest Override Selector (Auto uses per-exercise ex.restSec) */}
            <div className="flex items-center gap-1 flex-wrap">
              <Timer className="w-3.5 h-3.5 text-[#38BDF8] mr-0.5" />
              <button
                onClick={() => setRestOverride(null)}
                title="Use each exercise's default rest time (e.g. 150s for Squats)"
                className={`pressable px-2 py-0.5 rounded-md font-semibold ${
                  restOverride === null
                    ? 'bg-[#38BDF8] text-[#0A0A0B]'
                    : 'bg-white/[0.06] text-zinc-300 hover:text-white'
                }`}
              >
                Auto
              </button>
              {[60, 90, 120].map((sec) => (
                <button
                  key={sec}
                  onClick={() => setRestOverride(sec)}
                  className={`pressable px-2 py-0.5 rounded-md font-semibold ${
                    restOverride === sec
                      ? 'bg-[#38BDF8] text-[#0A0A0B]'
                      : 'bg-white/[0.06] text-zinc-300 hover:text-white'
                  }`}
                >
                  {sec}s
                </button>
              ))}
              <button
                onClick={() => openPlateCalc(session.exercises[0]?.sets[0]?.weightKg || 60)}
                className="pressable ml-1 px-2 py-0.5 rounded-md bg-white/[0.08] text-white font-semibold flex items-center gap-1"
              >
                <Scale className="w-3 h-3 text-[#C8F558]" /> Plates
              </button>
            </div>
          </div>
        </div>

        {/* Exercise Cards */}
        <div className="space-y-4">
          {session.exercises.map((ex, exIdx) => {
            const best = getPreviousBestForExercise(state.workouts, ex.exerciseId);
            const lastSets = getLastSessionSetsForExercise(state.workouts, ex.exerciseId);
            const activeRestSec = restOverride ?? ex.restSec;

            return (
              <div key={`${ex.exerciseId}_${exIdx}`} className="surface-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-['Space_Grotesk'] font-bold text-base text-white">
                        {ex.name}
                      </h3>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-white/[0.07] text-zinc-200">
                        {MUSCLE_LABELS[ex.muscleGroup]}
                      </span>
                      <span className="text-xs text-[#38BDF8] font-medium">
                        {activeRestSec}s rest
                      </span>
                    </div>
                    {best ? (
                      <div className="flex items-center gap-1.5 text-xs text-[#C8F558] mt-1">
                        <Trophy className="w-3.5 h-3.5" />
                        <span>
                          Best: {kgToDisplay(best.weightKg, unit)} {unit} × {best.reps} (est. 1RM{' '}
                          {Math.round(kgToDisplay(best.est1RM, unit))} {unit})
                        </span>
                      </div>
                    ) : (
                      <div className="text-xs text-zinc-400 mt-1">
                        First time logging this exercise — enter your working weight.
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setPickerMode({ kind: 'swap', exIdx })}
                      className="pressable px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 flex items-center gap-1"
                      title="Swap exercise"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5 text-[#F59E0B]" /> Swap
                    </button>
                    <button
                      onClick={() => openPlateCalc(ex.sets[0]?.weightKg || 60)}
                      className="pressable px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 flex items-center gap-1"
                    >
                      <Scale className="w-3.5 h-3.5 text-[#38BDF8]" /> Plates
                    </button>
                  </div>
                </div>

                {/* Set Logging Table Header */}
                <div className="grid grid-cols-[2.2rem_1fr_4.4rem_3.6rem_3.6rem_2.6rem] gap-1.5 sm:gap-2 px-1 text-xs uppercase tracking-wider text-zinc-400 font-semibold">
                  <span>Set</span>
                  <span>Prev</span>
                  <span className="text-center">{unit}</span>
                  <span className="text-center">Reps</span>
                  <span className="text-center">RPE</span>
                  <span className="text-center">Done</span>
                </div>

                <div className="space-y-2">
                  {ex.sets.map((s, setIdx) => {
                    const prev = lastSets[setIdx] ?? lastSets[0];
                    return (
                      <div
                        key={s.id}
                        className={`grid grid-cols-[2.2rem_1fr_4.4rem_3.6rem_3.6rem_2.6rem] gap-1.5 sm:gap-2 items-center p-1.5 rounded-xl transition-colors ${
                          s.completed
                            ? 'bg-[#C8F558]/10 border border-[#C8F558]/25'
                            : 'bg-[#0A0A0B]/70 border border-white/[0.05]'
                        }`}
                      >
                        <button
                          onClick={() => removeSet(exIdx, setIdx)}
                          title="Tap to remove set (with Undo)"
                          className="h-9 rounded-lg bg-white/[0.05] text-xs font-bold text-zinc-200 hover:bg-[#F43F5E]/20 hover:text-[#F43F5E] transition-colors"
                        >
                          {s.setNumber}
                        </button>

                        <span className="text-xs text-zinc-300 truncate">
                          {prev ? `${kgToDisplay(prev.weightKg, unit)}×${prev.reps}` : '—'}
                        </span>

                        <input
                          type="number"
                          min={0}
                          step={unit === 'kg' ? 2.5 : 5}
                          placeholder="0"
                          value={s.weightKg === 0 ? '' : kgToDisplay(s.weightKg, unit)}
                          onChange={(e) => {
                            const value = e.currentTarget.valueAsNumber;
                            if (e.currentTarget.value === '') {
                              updateSetField(exIdx, setIdx, 'weightKg', 0);
                            } else if (Number.isFinite(value) && value >= 0) {
                              updateSetField(exIdx, setIdx, 'weightKg', displayToKg(value, unit));
                            }
                          }}
                          className="w-full h-9 rounded-lg bg-[#141417] border border-white/[0.08] text-center text-sm font-bold text-white outline-none focus:border-[#C8F558]"
                        />

                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={s.reps}
                          onChange={(e) => {
                            const value = e.currentTarget.valueAsNumber;
                            if (Number.isFinite(value) && value >= 0 && value <= 100) {
                              updateSetField(exIdx, setIdx, 'reps', value);
                            }
                          }}
                          className="w-full h-9 rounded-lg bg-[#141417] border border-white/[0.08] text-center text-sm font-bold text-white outline-none focus:border-[#C8F558]"
                        />

                        <select
                          value={s.rpe}
                          onChange={(e) =>
                            updateSetField(exIdx, setIdx, 'rpe', Number(e.target.value))
                          }
                          aria-label="RPE rating"
                          className="w-full h-9 rounded-lg bg-[#141417] border border-white/[0.08] text-center text-xs font-semibold text-zinc-100 outline-none focus:border-[#38BDF8] leading-9 py-0 appearance-none cursor-pointer"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => (
                            <option key={val} value={val}>
                              {val}
                            </option>
                          ))}
                        </select>

                        <button
                          onClick={() => toggleSetDone(exIdx, setIdx)}
                          aria-label={`Mark set ${s.setNumber} complete`}
                          className={`pressable h-9 w-9 mx-auto rounded-lg flex items-center justify-center border ${
                            s.completed
                              ? 'bg-[#C8F558] border-[#C8F558] text-[#0A0A0B]'
                              : 'bg-[#141417] border-white/[0.12] text-zinc-400 hover:border-[#C8F558]/60'
                          }`}
                        >
                          <Check className="w-4 h-4 stroke-[3]" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <button
                  onClick={() => addSet(exIdx)}
                  className="pressable w-full py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-dashed border-white/[0.12] text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Set
                </button>
              </div>
            );
          })}
        </div>

        {/* Add Exercise Mid-Workout Button */}
        <button
          onClick={() => setPickerMode({ kind: 'add' })}
          className="pressable w-full py-3.5 rounded-2xl bg-[#141417] border border-dashed border-[#C8F558]/40 hover:bg-[#C8F558]/10 text-sm font-bold text-[#C8F558] flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" /> Add Exercise to Session
        </button>

        {/* Add / Swap Exercise Picker Modal */}
        {pickerMode && (
          <div
            className="fixed inset-0 z-[78] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 safe-area-sheet"
            onClick={() => setPickerMode(null)}
          >
            <div
              ref={pickerRef}
              role="dialog"
              aria-modal="true"
              aria-label={pickerMode.kind === 'swap' ? 'Swap Exercise' : 'Add Exercise'}
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[82vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#1E1E24] border border-white/[0.1] p-5 sm:p-6 animate-slide-up gap-3 outline-none"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-['Space_Grotesk'] font-bold text-lg text-white">
                  {pickerMode.kind === 'swap' ? 'Swap Exercise' : 'Add Exercise'}
                </h3>
                <button
                  onClick={() => setPickerMode(null)}
                  aria-label="Close exercise picker"
                  className="w-8 h-8 rounded-full bg-white/[0.06] flex items-center justify-center text-zinc-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Search by exercise or muscle group..."
                className="w-full px-4 py-2.5 rounded-xl bg-[#141417] border border-white/[0.08] text-sm text-white outline-none focus:border-[#C8F558]"
              />
              <div className="overflow-y-auto space-y-2 pr-1">
                {filteredLibrary.map((ex) => (
                  <button
                    key={ex.id}
                    onClick={() => applyPickerExercise(ex)}
                    className="pressable w-full text-left p-3 rounded-xl bg-[#141417] border border-white/[0.06] hover:border-[#C8F558]/40 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">{ex.name}</div>
                      <div className="text-xs text-zinc-400">
                        {MUSCLE_LABELS[ex.muscleGroup]} • {ex.defaultSets}×{ex.defaultReps} • {ex.defaultRestSec}s rest
                      </div>
                    </div>
                    <Plus className="w-4 h-4 text-[#C8F558]" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ========================
  // ROUTINE PICKER & HISTORY
  // ========================
  const filteredRoutines = useMemo(
    () => state.routines.filter((r) => splitFilter === 'all' || r.splitType === splitFilter),
    [state.routines, splitFilter]
  );

  return (
    <div className="space-y-5 animate-slide-up">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-['Space_Grotesk'] text-2xl sm:text-3xl font-bold tracking-tight">
            Workout Engine
          </h1>
          <p className="text-sm text-zinc-300 mt-0.5">
            Progressive overload tracking, auto-rest timer & plate math.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => openPlateCalc(60)}
            className="pressable px-3.5 py-2.5 rounded-xl bg-[#141417] border border-white/[0.08] text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Scale className="w-4 h-4 text-[#38BDF8]" /> Plate Calc
          </button>
          <button
            onClick={() => setBuilderOpen(true)}
            className="pressable px-3.5 py-2.5 rounded-xl bg-[#C8F558] text-[#0A0A0B] text-xs font-bold flex items-center gap-1.5 glow-lime"
          >
            <Plus className="w-4 h-4" /> New Routine
          </button>
        </div>
      </header>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setSubTab('routines')}
          className={`pressable px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 ${
            subTab === 'routines' ? 'bg-white/[0.1] text-white' : 'text-zinc-300 hover:text-white'
          }`}
        >
          <Dumbbell className="w-4 h-4" /> Splits & Routines
        </button>
        <button
          onClick={() => setSubTab('history')}
          className={`pressable px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 ${
            subTab === 'history' ? 'bg-white/[0.1] text-white' : 'text-zinc-300 hover:text-white'
          }`}
        >
          <History className="w-4 h-4" /> History ({state.workouts.length})
        </button>
      </div>

      {subTab === 'routines' ? (
        <>
          <div className="flex flex-wrap gap-2">
            {([
              { id: 'all', label: 'All Splits' },
              { id: 'ppl', label: 'Push / Pull / Legs' },
              { id: 'upper_lower', label: 'Upper / Lower' },
              { id: 'custom', label: 'Custom' },
            ] as const).map((f) => (
              <button
                key={f.id}
                onClick={() => setSplitFilter(f.id)}
                className={`pressable px-3 py-1.5 rounded-full text-xs font-semibold border ${
                  splitFilter === f.id
                    ? 'bg-[#C8F558]/15 border-[#C8F558]/40 text-[#C8F558]'
                    : 'bg-[#141417] border-white/[0.06] text-zinc-300 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredRoutines.length === 0 && (
              <div className="surface-card p-8 text-center md:col-span-2">
                <p className="text-sm text-zinc-300">
                  {state.routines.length === 0
                    ? 'No routines yet. Create one to start your training.'
                    : 'No routines match this split.'}
                </p>
                <button
                  onClick={() =>
                    state.routines.length === 0 ? setBuilderOpen(true) : setSplitFilter('all')
                  }
                  className="pressable mt-3 rounded-xl bg-[#C8F558] px-4 py-2 text-xs font-bold text-[#0A0A0B]"
                >
                  {state.routines.length === 0 ? 'Create your first routine' : 'Show all routines'}
                </button>
              </div>
            )}
            {filteredRoutines.map((routine: WorkoutRoutine) => (
              <div
                key={routine.id}
                className="surface-card p-5 flex flex-col justify-between gap-4 hover:border-white/[0.14] transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#C8F558]/15 text-[#C8F558]">
                        {routine.tag}
                      </span>
                      <span className="text-xs text-zinc-300">~{routine.estimatedMinutes} min</span>
                    </div>
                    {routine.splitType === 'custom' && (
                      <button
                        onClick={() => deleteCustomRoutine(routine.id)}
                        className="text-zinc-400 hover:text-[#F43F5E]"
                        aria-label="Delete routine"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <h3 className="font-['Space_Grotesk'] font-bold text-lg text-white mt-2">
                    {routine.name}
                  </h3>
                  <div className="mt-3 space-y-1">
                    {routine.exercises.slice(0, 4).map((ex) => (
                      <div key={ex.exerciseId} className="text-xs text-zinc-300 flex justify-between">
                        <span className="truncate">{ex.name}</span>
                        <span className="text-zinc-400 shrink-0 ml-2">
                          {ex.targetSets} × {ex.targetReps}
                        </span>
                      </div>
                    ))}
                    {routine.exercises.length > 4 && (
                      <div className="text-xs text-zinc-400 pt-0.5">
                        +{routine.exercises.length - 4} more exercises
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => startWorkout(routine)}
                  className="pressable w-full py-3 rounded-xl bg-[#C8F558] text-[#0A0A0B] font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-[#0A0A0B]" /> Start Session
                </button>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="space-y-3">
          {state.workouts.length === 0 ? (
            <div className="surface-card p-8 text-center">
              <p className="text-sm text-zinc-300">
                No workouts logged yet. Start a session to build your training history.
              </p>
              <button
                onClick={() => setSubTab('routines')}
                className="pressable mt-3 rounded-xl bg-[#C8F558] px-4 py-2 text-xs font-bold text-[#0A0A0B]"
              >
                Browse routines
              </button>
            </div>
          ) : (
            state.workouts.slice(0, 14).map((w) => (
              <div key={w.id} className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-zinc-300">{formatShortDate(w.date)}</div>
                  <div className="font-semibold text-white mt-0.5">{w.routineName}</div>
                  <div className="text-xs text-zinc-300 mt-1">
                    {w.exercises.length} exercises • {w.totalSets} sets • {Math.round(w.durationSec / 60)} min
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs uppercase tracking-wider text-zinc-400">Total Volume</div>
                  <div className="font-['Space_Grotesk'] font-bold text-lg text-[#C8F558]">
                    {Math.round(kgToDisplay(w.totalVolumeKg, unit)).toLocaleString()} {unit}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Custom Routine Builder Modal */}
      {builderOpen && (
        <div
          className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 safe-area-sheet"
          onClick={() => setBuilderOpen(false)}
        >
          <div
            ref={builderRef}
            role="dialog"
            aria-modal="true"
            aria-label="Custom Routine Builder"
            tabIndex={-1}
            className="w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#1E1E24] border border-white/[0.1] p-5 sm:p-6 animate-slide-up space-y-4 outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-['Space_Grotesk'] font-bold text-lg text-white">
                Custom Routine Builder
              </h3>
              <button
                onClick={() => setBuilderOpen(false)}
                aria-label="Close builder"
                className="w-8 h-8 rounded-full bg-white/[0.06] flex items-center justify-center text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-300">Routine Name</label>
              <input
                type="text"
                value={routineName}
                onChange={(e) => setRoutineName(e.target.value)}
                placeholder="e.g., Arms & Shoulders Pump"
                className="w-full mt-1.5 px-4 py-3 rounded-xl bg-[#141417] border border-white/[0.08] text-white outline-none focus:border-[#C8F558]"
              />
            </div>

            <div>
              <div className="text-xs font-medium text-zinc-300 mb-2">
                Select Exercises ({selectedExIds.length} picked)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                {EXERCISE_LIBRARY.map((ex) => {
                  const selected = selectedExIds.includes(ex.id);
                  return (
                    <button
                      key={ex.id}
                      onClick={() =>
                        setSelectedExIds((prev) =>
                          prev.includes(ex.id)
                            ? prev.filter((id) => id !== ex.id)
                            : [...prev, ex.id]
                        )
                      }
                      className={`pressable text-left p-3 rounded-xl border text-xs ${
                        selected
                          ? 'bg-[#C8F558]/15 border-[#C8F558]/40 text-white'
                          : 'bg-[#141417] border-white/[0.06] text-zinc-200'
                      }`}
                    >
                      <div className="font-semibold truncate">{ex.name}</div>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        {MUSCLE_LABELS[ex.muscleGroup]} • {ex.defaultSets}×{ex.defaultReps}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              onClick={handleSaveCustomRoutine}
              disabled={!routineName.trim() || selectedExIds.length === 0}
              className="pressable w-full py-3.5 rounded-xl bg-[#C8F558] disabled:opacity-40 text-[#0A0A0B] font-bold text-sm"
            >
              Save Custom Routine
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
