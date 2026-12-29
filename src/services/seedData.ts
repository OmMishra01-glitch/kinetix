import {
  ActiveExerciseLog,
  AppState,
  CompletedWorkout,
  ManualRecoveryCheckIn,
  MealLog,
  UserProfile,
  WearableMetrics,
} from '../types';
import { DEFAULT_ROUTINES } from '../data/routines';
import { QUICK_MEAL_PRESETS } from '../data/sampleMeals';
import { calculateDailyTargets, getLocalDateKey, getOffsetDateKey } from './calculations';

// Deterministic pseudo-random helper so demo data feels natural & consistent
function seededRand(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function buildSeededWorkout(
  daysAgo: number,
  routineIdx: number,
  progressionFactor: number
): CompletedWorkout {
  const routine = DEFAULT_ROUTINES[routineIdx];
  const date = getOffsetDateKey(daysAgo);

  const exercises: ActiveExerciseLog[] = routine.exercises.map((ex, eIdx) => {
    // Realistic base weights (kg)
    const baseWeights: Record<string, number> = {
      bench_press: 70,
      incline_db_press: 26,
      ohp: 45,
      lateral_raise: 10,
      tricep_pushdown: 27.5,
      overhead_tricep: 22.5,
      pull_up: 10,
      barbell_row: 67.5,
      seated_cable_row: 55,
      face_pull: 20,
      ez_bar_curl: 30,
      hammer_curl: 14,
      squat: 95,
      rdl: 85,
      leg_press: 160,
      leg_curl: 45,
      standing_calf_raise: 70,
      hanging_leg_raise: 0,
      lat_pulldown: 60,
      bulgarian_split_squat: 18,
      leg_extension: 50,
      cable_crunch: 35,
    };

    const base = baseWeights[ex.exerciseId] ?? 30;
    const weightKg = base === 0 ? 0 : Math.round((base + progressionFactor * 2.5) * 2) / 2;
    const repsBase = parseInt(ex.targetReps, 10) || 8;

    return {
      exerciseId: ex.exerciseId,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      secondaryMuscles: ex.secondaryMuscles,
      restSec: ex.restSec,
      sets: Array.from({ length: ex.targetSets }, (_, sIdx) => ({
        id: `seed_${daysAgo}_${eIdx}_${sIdx}`,
        setNumber: sIdx + 1,
        weightKg,
        reps: Math.max(5, repsBase + (sIdx === 0 ? 2 : sIdx === ex.targetSets - 1 ? 0 : 1)),
        rpe: sIdx === ex.targetSets - 1 ? 9 : 8,
        completed: true,
        completedAt: `${date}T08:00:00.000Z`,
      })),
    };
  });

  const totalVolumeKg = exercises.reduce(
    (sum, ex) =>
      sum + ex.sets.reduce((sSum, s) => sSum + (s.completed ? s.weightKg * s.reps : 0), 0),
    0
  );
  const totalSets = exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0
  );

  return {
    id: `w_seed_${daysAgo}_${routine.id}`,
    date,
    routineId: routine.id,
    routineName: routine.name,
    startedAt: `${date}T07:15:00.000Z`,
    finishedAt: `${date}T08:12:00.000Z`,
    durationSec: 3200 + Math.round(seededRand(daysAgo * 7) * 800),
    totalVolumeKg: Math.round(totalVolumeKg),
    totalSets,
    exercises,
  };
}

export function createSeedState(onboardingCompleted = true): AppState {
  const weightKg = 76;
  const heightCm = 178;
  const age = 26;
  const targets = calculateDailyTargets({
    weightKg,
    heightCm,
    age,
    sex: 'male',
    goal: 'hypertrophy',
    activityLevel: 'moderate',
  });

  const profile: UserProfile = {
    name: 'Aarav',
    age,
    sex: 'male',
    weightKg,
    weightUnit: 'kg',
    heightCm,
    heightUnit: 'cm',
    goal: 'hypertrophy',
    activityLevel: 'moderate',
    split: 'ppl',
    reminderTone: 'hinglish_funny',
    wearableEnabled: true,
    geminiApiKey: '',
    defaultRestSec: 90,
    onboardingCompleted,
    createdAt: getOffsetDateKey(90),
    targets,
  };

  // Seed 90 days of workout consistency + detailed last 14 days
  const workouts: CompletedWorkout[] = [];
  const waterByDate: Record<string, number> = {};
  const stepsByDate: Record<string, number> = {};
  const wearableByDate: Record<string, WearableMetrics> = {};
  const manualCheckInByDate: Record<string, ManualRecoveryCheckIn> = {};
  const meals: MealLog[] = [];

  for (let d = 89; d >= 0; d--) {
    const date = getOffsetDateKey(d);
    const r = seededRand(d + 11);

    // 4-5 workouts per week pattern
    const isToday = d === 0;
    const isWorkoutDay = !isToday && (d % 7 === 1 || d % 7 === 2 || d % 7 === 4 || d % 7 === 5 || (r > 0.72 && d % 7 !== 0));

    if (isWorkoutDay) {
      const routineIdx = (90 - d) % 3; // Rotate PPL
      const progressionFactor = Math.floor((90 - d) / 21); // Gentle progressive overload!
      workouts.push(buildSeededWorkout(d, routineIdx, progressionFactor));
    }

    // Water & Steps
    if (isToday) {
      // Mid-day realistic progress so Today dashboard feels alive & interactive
      waterByDate[date] = 1750;
      stepsByDate[date] = 4320;
    } else {
      waterByDate[date] = Math.round((2100 + r * 1400) / 250) * 250;
      stepsByDate[date] = Math.round(5200 + r * 6200);
    }

    // Wearable metrics for past 14 days + today
    if (d <= 14) {
      const sleepHours = Math.round((6.2 + seededRand(d * 3 + 5) * 2.1) * 10) / 10;
      wearableByDate[date] = {
        date,
        heartRateBpm: Math.round(62 + seededRand(d * 5) * 14),
        restingHrBpm: Math.round(52 + seededRand(d * 9) * 8),
        hrvMs: Math.round(54 + seededRand(d * 13) * 24),
        sleepHours,
        deepSleepHours: Math.round(sleepHours * 0.22 * 10) / 10,
        remSleepHours: Math.round(sleepHours * 0.24 * 10) / 10,
        lightSleepHours: Math.round(sleepHours * 0.54 * 10) / 10,
        activeCalories: isToday ? 410 : Math.round(520 + seededRand(d * 17) * 380),
        spo2Percent: Math.round(97 + seededRand(d * 19) * 2),
        sourceName: 'Simulated Wearable Mode (Demo)',
      };
      manualCheckInByDate[date] = {
        date,
        sleepHours,
        energyLevel: sleepHours >= 7.2 ? 4 : 3,
        soreMuscles: d <= 2 ? ['quads', 'chest'] : [],
        stressLevel: 2,
      };
    }

    // Seed meals: rich for past 89 days (so heatmap is vibrant) and realistic partial day for today
    if (isToday) {
      const bfast = QUICK_MEAL_PRESETS[1]; // Eggs & toast
      const bCal = bfast.items.reduce((s, i) => s + i.calories, 0);
      const bP = bfast.items.reduce((s, i) => s + i.protein_g, 0);
      const bC = bfast.items.reduce((s, i) => s + i.carbs_g, 0);
      const bF = bfast.items.reduce((s, i) => s + i.fat_g, 0);
      meals.push({
        id: `m_today_bfast`,
        date,
        timestamp: `${date}T08:45:00.000Z`,
        category: 'breakfast',
        name: bfast.name,
        items: bfast.items,
        portionMultiplier: 1,
        oilLevel: 'normal',
        calories: bCal,
        proteinG: bP,
        carbsG: bC,
        fatG: bF,
        source: 'ai_scan',
      });

      const snack = QUICK_MEAL_PRESETS[5]; // Sprouts & curd
      meals.push({
        id: `m_today_snack`,
        date,
        timestamp: `${date}T11:30:00.000Z`,
        category: 'snacks',
        name: snack.name,
        items: snack.items,
        portionMultiplier: 1,
        oilLevel: 'low',
        calories: snack.items.reduce((s, i) => s + i.calories, 0),
        proteinG: snack.items.reduce((s, i) => s + i.protein_g, 0),
        carbsG: snack.items.reduce((s, i) => s + i.carbs_g, 0),
        fatG: snack.items.reduce((s, i) => s + i.fat_g, 0),
        source: 'quick_add',
      });
    } else {
      // Past day meal summary so heatmap & trends look genuinely alive
      const hitFactor = r > 0.25 ? 0.92 + (r - 0.25) * 0.25 : 0.65;
      const calories = Math.round(targets.calories * hitFactor);
      const proteinG = Math.round(targets.proteinG * (r > 0.3 ? 0.95 : 0.62));
      const carbsG = Math.round(targets.carbsG * hitFactor);
      const fatG = Math.round(targets.fatG * hitFactor);

      meals.push({
        id: `m_seed_${d}`,
        date,
        timestamp: `${date}T13:30:00.000Z`,
        category: 'lunch',
        name: d % 2 === 0 ? 'Dal, Roti, Paneer & Whey' : 'Chicken Rice Bowl & Eggs',
        items: d % 2 === 0 ? QUICK_MEAL_PRESETS[0].items : QUICK_MEAL_PRESETS[3].items,
        portionMultiplier: 1,
        oilLevel: 'normal',
        calories,
        proteinG,
        carbsG,
        fatG,
        source: 'ai_scan',
      });
    }
  }

  return {
    profile,
    routines: DEFAULT_ROUTINES,
    activeWorkout: null,
    workouts: workouts.sort((a, b) => b.date.localeCompare(a.date)),
    meals,
    waterByDate,
    stepsByDate,
    wearableByDate,
    manualCheckInByDate,
    notificationsEnabled: false,
    isDemoData: true,
  };
}

export function getTodayKey(): string {
  return getLocalDateKey();
}
