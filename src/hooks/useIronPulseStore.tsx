import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveExerciseLog,
  ActiveWorkoutSession,
  AppState,
  CompletedWorkout,
  ManualRecoveryCheckIn,
  MealLog,
  NavTab,
  ToastMessage,
  UserProfile,
  WorkoutRoutine,
} from '../types';
import { storageService, type LoadStateResult } from '../services/storage';
import {
  buildHabitHistory,
  calculateDailyTargets,
  calculateMuscleReadiness,
  calculateReadinessScore,
  calculateStreakStats,
  getDayNutritionTotals,
  getLastSessionSetsForExercise,
  getLocalDateKey,
} from '../services/calculations';
import { useRestTimerActions } from './useRestTimer';

const VALID_TABS: NavTab[] = ['today', 'workout', 'fuel', 'consistency', 'recovery'];

function readTabFromHash(): NavTab {
  if (typeof window === 'undefined') return 'today';
  const raw = window.location.hash.replace(/^#/, '').toLowerCase() as NavTab;
  return VALID_TABS.includes(raw) ? raw : 'today';
}

export function completeOnboardingState(
  prev: AppState,
  profileData: Omit<UserProfile, 'targets' | 'onboardingCompleted' | 'createdAt'>
): AppState {
  const targets = calculateDailyTargets({
    weightKg: profileData.weightKg,
    heightCm: profileData.heightCm,
    age: profileData.age,
    sex: profileData.sex,
    goal: profileData.goal,
    activityLevel: profileData.activityLevel,
  });
  return {
    ...prev,
    profile: {
      ...prev.profile,
      ...profileData,
      targets,
      onboardingCompleted: true,
      createdAt: prev.profile.createdAt || getLocalDateKey(),
      geminiApiKey: prev.profile.geminiApiKey || profileData.geminiApiKey,
    },
  };
}

export function loadDemoDataIfStorageIsSafe(
  blockSaving: boolean,
  loadDemoData: () => AppState
): AppState | null {
  return blockSaving ? null : loadDemoData();
}

export function preserveExistingGeminiApiKey(imported: AppState, prev: AppState): AppState {
  return {
    ...imported,
    profile: {
      ...imported.profile,
      geminiApiKey: imported.profile.geminiApiKey || prev.profile.geminiApiKey,
    },
  };
}

interface IronPulseContextValue {
  state: AppState;
  corruptionWarning: string | null;
  dismissCorruptionWarning: () => void;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  todayKey: string;
  todayNutrition: ReturnType<typeof getDayNutritionTotals>;
  todayWaterMl: number;
  todaySteps: number;
  muscleReadiness: ReturnType<typeof calculateMuscleReadiness>;
  readiness: ReturnType<typeof calculateReadinessScore>;
  habitHistory: ReturnType<typeof buildHabitHistory>;
  streakStats: ReturnType<typeof calculateStreakStats>;
  toasts: ToastMessage[];
  showToast: (
    message: string,
    type?: ToastMessage['type'],
    action?: { label: string; onAction: () => void }
  ) => void;
  dismissToast: (id: string) => void;
  // Plate calculator modal
  plateCalcOpen: boolean;
  plateCalcInitialWeight: number;
  openPlateCalc: (initialWeightKg?: number) => void;
  closePlateCalc: () => void;
  // Profile & Settings
  updateProfile: (patch: Partial<UserProfile>, toastMsg?: string) => void;
  completeOnboarding: (profileData: Omit<UserProfile, 'targets' | 'onboardingCompleted' | 'createdAt'>) => void;
  loadDemoData: () => void;
  resetAllData: () => void;
  reRunOnboardingKeepHistory: () => void;
  importBackupJson: (rawJson: string) => void;
  // Hydration & Steps
  addWater: (ml: number) => void;
  addSteps: (steps: number) => void;
  setSteps: (steps: number) => void;
  // Meals
  logMeal: (meal: Omit<MealLog, 'id' | 'date' | 'timestamp'>) => void;
  deleteMeal: (id: string) => void;
  // Workouts
  startWorkout: (routine: WorkoutRoutine) => void;
  updateActiveWorkout: (updater: (prev: ActiveWorkoutSession) => ActiveWorkoutSession) => void;
  restoreActiveWorkout: (session: ActiveWorkoutSession) => void;
  finishActiveWorkout: () => void;
  cancelActiveWorkout: () => void;
  addCustomRoutine: (routine: Omit<WorkoutRoutine, 'id'>) => void;
  deleteCustomRoutine: (id: string) => void;
  // Recovery
  saveManualCheckIn: (checkIn: Omit<ManualRecoveryCheckIn, 'date'>) => void;
  simulateWearableSync: () => void;
}

const IronPulseContext = createContext<IronPulseContextValue | null>(null);

export const IronPulseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialLoadRef = useRef<LoadStateResult | null>(null);
  if (!initialLoadRef.current) {
    initialLoadRef.current = storageService.loadWithDiagnostics();
  }

  const [state, setState] = useState<AppState>(() => initialLoadRef.current!.state);
  const [corruptionWarning, setCorruptionWarning] = useState<string | null>(
    () => initialLoadRef.current!.corruptionWarning
  );
  const blockSavingRef = useRef<boolean>(Boolean(initialLoadRef.current?.blockSaving));
  const [activeTab, setActiveTabState] = useState<NavTab>(() => readTabFromHash());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [plateCalcOpen, setPlateCalcOpen] = useState(false);
  const [plateCalcInitialWeight, setPlateCalcInitialWeight] = useState(60);

  const { stopRestTimer } = useRestTimerActions();

  // Persist every state change cleanly unless corruption backup failed
  useEffect(() => {
    if (blockSavingRef.current) return;
    storageService.save(state);
  }, [state]);

  // Sync activeTab with URL hash (#today, #workout, #fuel, #consistency, #recovery)
  const setActiveTab = useCallback((tab: NavTab) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined' && window.location.hash !== `#${tab}`) {
      window.history.pushState(null, '', `#${tab}`);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.location.hash) {
      window.history.replaceState(null, '', `#${activeTab}`);
    }
    const onHashChange = () => {
      setActiveTabState(readTabFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onHashChange);
    };
  }, [activeTab]);

  // Toast helper (supports Undo action)
  const showToast = useCallback(
    (
      message: string,
      type: ToastMessage['type'] = 'success',
      action?: { label: string; onAction: () => void }
    ) => {
      const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        ...prev.slice(-2),
        { id, message, type, actionLabel: action?.label, onAction: action?.onAction },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, action ? 5500 : 3400);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissCorruptionWarning = useCallback(() => setCorruptionWarning(null), []);

  const openPlateCalc = useCallback((initialWeightKg = 60) => {
    setPlateCalcInitialWeight(initialWeightKg > 0 ? initialWeightKg : 60);
    setPlateCalcOpen(true);
  }, []);

  const closePlateCalc = useCallback(() => setPlateCalcOpen(false), []);

  // Derived today metrics
  const todayKey = getLocalDateKey();
  const todayNutrition = useMemo(() => getDayNutritionTotals(state.meals, todayKey), [state.meals, todayKey]);
  const todayWaterMl = state.waterByDate[todayKey] ?? 0;
  const todaySteps = state.stepsByDate[todayKey] ?? 0;
  const todayWearable = state.wearableByDate[todayKey];
  const todayCheckIn = state.manualCheckInByDate[todayKey];

  const muscleReadiness = useMemo(
    () => calculateMuscleReadiness(state.workouts, todayCheckIn?.soreMuscles ?? []),
    [state.workouts, todayCheckIn?.soreMuscles]
  );

  const readiness = useMemo(
    () =>
      calculateReadinessScore({
        wearableEnabled: state.profile.wearableEnabled,
        wearable: todayWearable,
        manualCheckIn: todayCheckIn,
        muscleReadiness,
      }),
    [state.profile.wearableEnabled, todayWearable, todayCheckIn, muscleReadiness]
  );

  const habitHistory = useMemo(() => buildHabitHistory(state, 90), [state]);
  const streakStats = useMemo(() => calculateStreakStats(habitHistory), [habitHistory]);

  // Actions
  const updateProfile = useCallback(
    (patch: Partial<UserProfile>, toastMsg?: string) => {
      setState((prev) => {
        const merged = { ...prev.profile, ...patch };
        const needsRecalc =
          patch.weightKg !== undefined ||
          patch.heightCm !== undefined ||
          patch.age !== undefined ||
          patch.sex !== undefined ||
          patch.goal !== undefined ||
          patch.activityLevel !== undefined;

        const targets = needsRecalc
          ? calculateDailyTargets({
              weightKg: merged.weightKg,
              heightCm: merged.heightCm,
              age: merged.age,
              sex: merged.sex,
              goal: merged.goal,
              activityLevel: merged.activityLevel,
            })
          : merged.targets;

        return {
          ...prev,
          profile: { ...merged, targets },
        };
      });
      if (toastMsg) showToast(toastMsg, 'success');
    },
    [showToast]
  );

  // Clean empty state for real users — NEVER seeds fake workouts, meals, or 100kg lifts!
  const completeOnboarding = useCallback(
    (profileData: Omit<UserProfile, 'targets' | 'onboardingCompleted' | 'createdAt'>) => {
      setState((prev) => completeOnboardingState(prev, profileData));
      setActiveTab('today');
      showToast(`Welcome, ${profileData.name}! Your clean profile is ready.`, 'success');
    },
    [setActiveTab, showToast]
  );
  const loadDemoData = useCallback(() => {
    const fresh = loadDemoDataIfStorageIsSafe(blockSavingRef.current, () =>
      storageService.loadDemoData(true)
    );
    if (!fresh) {
      showToast('Auto-save is paused due to a storage backup issue. Resolve recovery first.', 'error');
      return;
    }
    setState(fresh);
    stopRestTimer();
    setActiveTab('today');
    showToast('Loaded sample demo history (90d heatmap & 14d metrics).', 'info');
  }, [setActiveTab, showToast, stopRestTimer]);

  const resetAllData = useCallback(() => {
    const empty = storageService.resetAllData();
    setState(empty);
    stopRestTimer();
    setActiveTab('today');
    showToast('All local data cleared. Starting fresh.', 'info');
  }, [setActiveTab, showToast, stopRestTimer]);

  const reRunOnboardingKeepHistory = useCallback(() => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, onboardingCompleted: false },
    }));
    showToast('Update your profile & targets — history is kept safe.', 'info');
  }, [showToast]);

  const importBackupJson = useCallback(
    (rawJson: string) => {
      const imported = storageService.importJson(rawJson);
      setState((prev) => preserveExistingGeminiApiKey(imported, prev));
      stopRestTimer();
      blockSavingRef.current = false;
    setCorruptionWarning(null);
      showToast('Backup imported successfully!', 'success');
    },
    [showToast, stopRestTimer]
  );

  const addWater = useCallback(
    (ml: number) => {
      const key = getLocalDateKey();
      setState((prev) => {
        const nextVal = Math.max(0, (prev.waterByDate[key] ?? 0) + ml);
        return {
          ...prev,
          waterByDate: { ...prev.waterByDate, [key]: nextVal },
        };
      });
      showToast(ml > 0 ? `+${ml}ml water logged` : `Adjusted water ${ml}ml`, 'success');
    },
    [showToast]
  );

  const addSteps = useCallback(
    (steps: number) => {
      const key = getLocalDateKey();
      setState((prev) => {
        const nextVal = Math.max(0, (prev.stepsByDate[key] ?? 0) + steps);
        return {
          ...prev,
          stepsByDate: { ...prev.stepsByDate, [key]: nextVal },
        };
      });
      showToast(`+${steps.toLocaleString()} steps logged`, 'success');
    },
    [showToast]
  );

  const setSteps = useCallback((steps: number) => {
    const key = getLocalDateKey();
    setState((prev) => ({
      ...prev,
      stepsByDate: { ...prev.stepsByDate, [key]: Math.max(0, Math.round(steps)) },
    }));
  }, []);

  const logMeal = useCallback(
    (meal: Omit<MealLog, 'id' | 'date' | 'timestamp'>) => {
      const key = getLocalDateKey();
      const newMeal: MealLog = {
        ...meal,
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        date: key,
        timestamp: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        meals: [newMeal, ...prev.meals],
      }));
      showToast(`${meal.name} logged (+${meal.proteinG}g protein)`, 'success');
    },
    [showToast]
  );

  const deleteMeal = useCallback(
    (id: string) => {
      const target = state.meals.find((m) => m.id === id);
      setState((prev) => ({
        ...prev,
        meals: prev.meals.filter((m) => m.id !== id),
      }));
      showToast('Meal removed', 'info', target
        ? {
            label: 'Undo',
            onAction: () => {
              setState((prev) => ({
                ...prev,
                meals: [target, ...prev.meals],
              }));
            },
          }
        : undefined
      );
    },
    [state.meals, showToast]
  );

  const startWorkout = useCallback(
    (routine: WorkoutRoutine) => {
      const exercises: ActiveExerciseLog[] = routine.exercises.map((ex) => {
        const lastSets = getLastSessionSetsForExercise(state.workouts, ex.exerciseId);
        return {
          exerciseId: ex.exerciseId,
          name: ex.name,
          muscleGroup: ex.muscleGroup,
          secondaryMuscles: ex.secondaryMuscles,
          restSec: ex.restSec,
          sets: Array.from({ length: ex.targetSets }, (_, i) => {
            const ref = lastSets[i] ?? lastSets[0];
            return {
              id: `set_${ex.exerciseId}_${Date.now()}_${i}`,
              setNumber: i + 1,
              // Real beginners start at 0 kg (empty) instead of prefilled heavy numbers
              weightKg: ref?.weightKg ?? 0,
              reps: ref?.reps ?? (parseInt(ex.targetReps, 10) || 10),
              rpe: ref?.rpe ?? 8,
              completed: false,
            };
          }),
        };
      });

      const session: ActiveWorkoutSession = {
        id: `sess_${Date.now()}`,
        routineId: routine.id,
        routineName: routine.name,
        startedAt: new Date().toISOString(),
        exercises,
        notes: '',
      };

      setState((prev) => ({ ...prev, activeWorkout: session }));
      setActiveTab('workout');
      showToast(`Started: ${routine.name}`, 'success');
    },
    [state.workouts, setActiveTab, showToast]
  );

  const updateActiveWorkout = useCallback((updater: (prev: ActiveWorkoutSession) => ActiveWorkoutSession) => {
    setState((prev) => {
      if (!prev.activeWorkout) return prev;
      return { ...prev, activeWorkout: updater(prev.activeWorkout) };
    });
  }, []);

  const restoreActiveWorkout = useCallback((session: ActiveWorkoutSession) => {
    setState((prev) => ({ ...prev, activeWorkout: session }));
    showToast('Workout restored', 'success');
  }, [showToast]);

  const finishActiveWorkout = useCallback(() => {
    if (!state.activeWorkout) return;
    const session = state.activeWorkout;
    const finishedAt = new Date().toISOString();
    const durationSec = Math.max(60, Math.round((Date.now() - new Date(session.startedAt).getTime()) / 1000));

    let totalVolumeKg = 0;
    let totalSets = 0;
    for (const ex of session.exercises) {
      for (const s of ex.sets) {
        if (s.completed && !s.isWarmup) {
          totalSets += 1;
          totalVolumeKg += s.weightKg * s.reps;
        }
      }
    }

    if (totalSets === 0) {
      showToast('Check off at least one set before finishing!', 'warning');
      return;
    }

    const completed: CompletedWorkout = {
      id: `w_${Date.now()}`,
      date: getLocalDateKey(),
      routineId: session.routineId,
      routineName: session.routineName,
      startedAt: session.startedAt,
      finishedAt,
      durationSec,
      totalVolumeKg: Math.round(totalVolumeKg),
      totalSets,
      exercises: session.exercises,
      notes: session.notes,
    };

    setState((prev) => ({
      ...prev,
      activeWorkout: null,
      workouts: [completed, ...prev.workouts],
    }));
    stopRestTimer();
    showToast(`Workout saved! ${totalSets} sets • ${Math.round(totalVolumeKg).toLocaleString()} kg volume`, 'success');
  }, [state.activeWorkout, showToast, stopRestTimer]);

  const cancelActiveWorkout = useCallback(() => {
    const previousSession = state.activeWorkout;
    setState((prev) => ({ ...prev, activeWorkout: null }));
    stopRestTimer();
    showToast(
      'Active session discarded',
      'info',
      previousSession
        ? {
            label: 'Undo',
            onAction: () => {
              setState((prev) => ({ ...prev, activeWorkout: previousSession }));
            },
          }
        : undefined
    );
  }, [state.activeWorkout, showToast, stopRestTimer]);

  const addCustomRoutine = useCallback(
    (routine: Omit<WorkoutRoutine, 'id'>) => {
      const created: WorkoutRoutine = {
        ...routine,
        id: `custom_${Date.now()}`,
      };
      setState((prev) => ({
        ...prev,
        routines: [created, ...prev.routines],
      }));
      showToast(`Saved routine: ${created.name}`, 'success');
    },
    [showToast]
  );

  const deleteCustomRoutine = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        routines: prev.routines.filter((r) => r.id !== id),
      }));
      showToast('Routine deleted', 'info');
    },
    [showToast]
  );

  const saveManualCheckIn = useCallback(
    (checkIn: Omit<ManualRecoveryCheckIn, 'date'>) => {
      const key = getLocalDateKey();
      setState((prev) => ({
        ...prev,
        manualCheckInByDate: {
          ...prev.manualCheckInByDate,
          [key]: { ...checkIn, date: key },
        },
      }));
      showToast('Recovery check-in saved', 'success');
    },
    [showToast]
  );

  const simulateWearableSync = useCallback(() => {
    const key = getLocalDateKey();
    setState((prev) => {
      const current = prev.wearableByDate[key];
      const sleepHours = current?.sleepHours ?? 7.3;
      const nextHrv = current ? Math.max(48, Math.min(88, current.hrvMs + 2)) : 66;
      const nextHr = current ? Math.max(54, Math.min(82, current.heartRateBpm - 1)) : 64;
      return {
        ...prev,
        wearableByDate: {
          ...prev.wearableByDate,
          [key]: {
            date: key,
            heartRateBpm: nextHr,
            restingHrBpm: current?.restingHrBpm ?? 55,
            hrvMs: nextHrv,
            sleepHours,
            deepSleepHours: current?.deepSleepHours ?? Math.round(sleepHours * 0.22 * 10) / 10,
            remSleepHours: current?.remSleepHours ?? Math.round(sleepHours * 0.24 * 10) / 10,
            lightSleepHours: current?.lightSleepHours ?? Math.round(sleepHours * 0.54 * 10) / 10,
            activeCalories: (current?.activeCalories ?? 380) + 25,
            spo2Percent: current?.spo2Percent ?? 98,
            sourceName: 'Simulated Wearable Mode (Demo)',
          },
        },
      };
    });
    showToast('Simulated wearable sample updated (Demo mode)', 'info');
  }, [showToast]);

  const value: IronPulseContextValue = {
    state,
    corruptionWarning,
    dismissCorruptionWarning,
    activeTab,
    setActiveTab,
    todayKey,
    todayNutrition,
    todayWaterMl,
    todaySteps,
    muscleReadiness,
    readiness,
    habitHistory,
    streakStats,
    toasts,
    showToast,
    dismissToast,
    plateCalcOpen,
    plateCalcInitialWeight,
    openPlateCalc,
    closePlateCalc,
    updateProfile,
    completeOnboarding,
    loadDemoData,
    resetAllData,
    reRunOnboardingKeepHistory,
    importBackupJson,
    addWater,
    addSteps,
    setSteps,
    logMeal,
    deleteMeal,
    startWorkout,
    updateActiveWorkout,
    restoreActiveWorkout,
    finishActiveWorkout,
    cancelActiveWorkout,
    addCustomRoutine,
    deleteCustomRoutine,
    saveManualCheckIn,
    simulateWearableSync,
  };

  return <IronPulseContext.Provider value={value}>{children}</IronPulseContext.Provider>;
};

export function useIronPulse() {
  const ctx = useContext(IronPulseContext);
  if (!ctx) throw new Error('useIronPulse must be used within IronPulseProvider');
  return ctx;
}
