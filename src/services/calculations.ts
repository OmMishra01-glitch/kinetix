import {
  ActivityLevel,
  AppState,
  BiologicalSex,
  CompletedWorkout,
  DailyHabits,
  DailyTargets,
  FitnessGoal,
  ManualRecoveryCheckIn,
  MealLog,
  MuscleGroup,
  MuscleReadiness,
  OilLevel,
  ReminderTone,
  ReminderTrigger,
  ScannedFoodItem,
  WearableMetrics,
  WeightUnit,
} from '../types';
import { ALL_MUSCLES, MUSCLE_LABELS } from '../data/exercises';
import { pickReminder } from '../data/reminders';

// ========================
// Date Helpers
// ========================
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getOffsetDateKey(daysAgo: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return getLocalDateKey(d);
}

export function daysBetweenDateKeys(olderKey: string, newerKey: string): number {
  const [y1, m1, d1] = olderKey.split('-').map(Number);
  const [y2, m2, d2] = newerKey.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.max(0, Math.round((t2 - t1) / 86400000));
}

export function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// ========================
// Unit Conversion
// ========================
export const KG_TO_LB = 2.20462;

export function kgToDisplay(kg: number, unit: WeightUnit): number {
  return unit === 'lb' ? Math.round(kg * KG_TO_LB * 10) / 10 : Math.round(kg * 10) / 10;
}

export function displayToKg(val: number, unit: WeightUnit): number {
  return unit === 'lb' ? Math.round((val / KG_TO_LB) * 100) / 100 : Math.round(val * 100) / 100;
}

export function cmToFtIn(cm: number): { feet: number; inches: number } {
  const totalInches = cm / 2.54;
  let feet = Math.floor(totalInches / 12);
  let inches = Math.round(totalInches - feet * 12);
  if (inches === 12) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
}

export function ftInToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * 2.54);
}

// ========================
// BMR / TDEE / Macros (Mifflin-St Jeor)
// ========================
const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  athlete: 1.9,
};

export function calculateDailyTargets(params: {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: BiologicalSex;
  goal: FitnessGoal;
  activityLevel: ActivityLevel;
}): DailyTargets {
  const { weightKg, heightCm, age, sex, goal, activityLevel } = params;

  // Mifflin-St Jeor Equation
  const sexOffset = sex === 'male' ? 5 : -161;
  const bmr = Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset);
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[activityLevel]);

  let calories = tdee;
  let proteinPerKg = 2.0;
  let fatRatio = 0.25;
  let steps = 9000;

  if (goal === 'hypertrophy') {
    calories = tdee + 250;
    proteinPerKg = 2.0;
    fatRatio = 0.25;
    steps = 8500;
  } else if (goal === 'fat_loss') {
    calories = Math.max(bmr, tdee - 450);
    proteinPerKg = 2.2;
    fatRatio = 0.24;
    steps = 11000;
  } else if (goal === 'strength') {
    calories = tdee + 150;
    proteinPerKg = 1.9;
    fatRatio = 0.27;
    steps = 8000;
  }

  const proteinG = Math.round(weightKg * proteinPerKg);
  const fatG = Math.round((calories * fatRatio) / 9);
  const carbsG = Math.max(50, Math.round((calories - proteinG * 4 - fatG * 9) / 4));
  const waterMl = Math.round((weightKg * 38 + (goal === 'fat_loss' ? 300 : 200)) / 50) * 50;

  return { bmr, tdee, calories, proteinG, carbsG, fatG, waterMl, steps };
}

// ========================
// Meal Macro Recalculation (Single Transparent Oil Delta — No Double Counting)
// ========================
export const OIL_FAT_DELTA_G: Record<OilLevel, number> = {
  low: -3, // Minimal oil cooking relative to standard baseline
  normal: 0, // Baseline balanced home tadka
  heavy: 12, // ~1 tbsp extra ghee/oil/butter (restaurant style)
};

export interface AdjustedMacrosResult {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  addedOilG: number;
  addedOilCalories: number;
}

export function computeAdjustedMacros(
  items: ScannedFoodItem[],
  portionMultiplier: number,
  oilLevel: OilLevel
): AdjustedMacrosResult {
  let baseCal = 0;
  let baseP = 0;
  let baseC = 0;
  let baseF = 0;

  for (const item of items) {
    baseCal += item.calories;
    baseP += item.protein_g;
    baseC += item.carbs_g;
    baseF += item.fat_g;
  }

  const proteinG = Math.round(baseP * portionMultiplier);
  const carbsG = Math.round(baseC * portionMultiplier);
  const scaledFatG = baseF * portionMultiplier;
  const scaledCal = baseCal * portionMultiplier;

  // Single transparent oil adjustment: pure added/reduced fat grams × 9 kcal/g
  const rawOilDeltaG = items.length > 0 ? Math.round(OIL_FAT_DELTA_G[oilLevel] * portionMultiplier) : 0;
  const addedOilG = Math.max(-Math.round(scaledFatG), rawOilDeltaG);
  const addedOilCalories = addedOilG * 9;

  const fatG = Math.max(0, Math.round(scaledFatG + addedOilG));
  const calories = Math.max(0, Math.round(scaledCal + addedOilCalories));

  return { calories, proteinG, carbsG, fatG, addedOilG, addedOilCalories };
}

export function getDayNutritionTotals(meals: MealLog[], dateKey: string) {
  const dayMeals = meals.filter((m) => m.date === dateKey);
  return dayMeals.reduce(
    (acc, m) => ({
      calories: acc.calories + m.calories,
      proteinG: acc.proteinG + m.proteinG,
      carbsG: acc.carbsG + m.carbsG,
      fatG: acc.fatG + m.fatG,
      count: acc.count + 1,
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, count: 0 }
  );
}

// ========================
// Readiness Score Estimate (0–100%, Honest Empty State)
// ========================
export interface ReadinessResult {
  score: number | null;
  hasData: boolean;
  label: string;
  color: 'lime' | 'cyan' | 'amber' | 'coral' | 'neutral';
  source: 'wearable_demo' | 'manual_checkin' | 'none';
}

export function calculateReadinessScore(params: {
  wearableEnabled: boolean;
  wearable?: WearableMetrics;
  manualCheckIn?: ManualRecoveryCheckIn;
  muscleReadiness: MuscleReadiness[];
}): ReadinessResult {
  const { wearableEnabled, wearable, manualCheckIn, muscleReadiness } = params;

  const hasWearable = Boolean(wearableEnabled && wearable);
  const hasManual = Boolean(manualCheckIn);

  if (!hasWearable && !hasManual) {
    return {
      score: null,
      hasData: false,
      label: 'No Data — Log check-in',
      color: 'neutral',
      source: 'none',
    };
  }

  let score = 0;
  let source: ReadinessResult['source'] = 'manual_checkin';

  if (hasWearable && wearable) {
    source = 'wearable_demo';
    const sleepScore = Math.min(100, (wearable.sleepHours / 8) * 100);
    const hrvScore = Math.min(100, Math.max(35, ((wearable.hrvMs - 30) / 55) * 100));
    const rhrScore = Math.min(100, Math.max(35, ((78 - wearable.restingHrBpm) / 28) * 100));
    score = Math.round(sleepScore * 0.42 + hrvScore * 0.35 + rhrScore * 0.23);
  } else if (manualCheckIn) {
    source = 'manual_checkin';
    const sleepScore = Math.min(100, (manualCheckIn.sleepHours / 8) * 100);
    const energyScore = (manualCheckIn.energyLevel / 5) * 100;
    const sorenessPenalty = Math.min(25, manualCheckIn.soreMuscles.length * 6);
    const stressPenalty = Math.max(0, (manualCheckIn.stressLevel - 2) * 5);
    score = Math.round(sleepScore * 0.45 + energyScore * 0.45 + 10 - sorenessPenalty - stressPenalty);
  }

  // Slight blend with muscular fatigue
  const avgMuscle =
    muscleReadiness.length > 0
      ? muscleReadiness.reduce((sum, m) => sum + m.readinessPct, 0) / muscleReadiness.length
      : 85;
  score = Math.round(score * 0.8 + avgMuscle * 0.2);
  score = Math.max(25, Math.min(99, score));

  if (score >= 82) return { score, hasData: true, label: 'Primed to PR (Est.)', color: 'lime', source };
  if (score >= 68) return { score, hasData: true, label: 'Ready to Train (Est.)', color: 'cyan', source };
  if (score >= 52) return { score, hasData: true, label: 'Moderate Fatigue (Est.)', color: 'amber', source };
  return { score, hasData: true, label: 'Prioritize Recovery (Est.)', color: 'coral', source };
}

// ========================
// Rolling 7-Day Muscle Readiness
// ========================
export function calculateMuscleReadiness(
  workouts: CompletedWorkout[],
  soreMuscles: MuscleGroup[] = []
): MuscleReadiness[] {
  const todayKey = getLocalDateKey();
  const setsMap: Record<MuscleGroup, number> = {
    chest: 0,
    back: 0,
    shoulders: 0,
    quads: 0,
    hamstrings: 0,
    glutes: 0,
    biceps: 0,
    triceps: 0,
    core: 0,
    calves: 0,
  };
  const lastTrainedMap: Partial<Record<MuscleGroup, number>> = {};

  for (const w of workouts) {
    const diff = daysBetweenDateKeys(w.date, todayKey);
    if (diff > 10) continue;

    for (const ex of w.exercises) {
      const doneSets = ex.sets.filter((s) => s.completed && !s.isWarmup).length;
      if (doneSets === 0) continue;

      if (diff <= 6) {
        setsMap[ex.muscleGroup] += doneSets;
        if (ex.secondaryMuscles) {
          for (const sec of ex.secondaryMuscles) {
            setsMap[sec] += Math.round(doneSets * 0.5);
          }
        }
      }

      const prevMin = lastTrainedMap[ex.muscleGroup];
      if (prevMin === undefined || diff < prevMin) {
        lastTrainedMap[ex.muscleGroup] = diff;
      }
      if (ex.secondaryMuscles) {
        for (const sec of ex.secondaryMuscles) {
          const secPrev = lastTrainedMap[sec];
          if (secPrev === undefined || diff < secPrev) {
            lastTrainedMap[sec] = diff;
          }
        }
      }
    }
  }

  return ALL_MUSCLES.map((muscle) => {
    const setsLast7Days = setsMap[muscle];
    const daysSinceTrained = lastTrainedMap[muscle] ?? null;
    const isSore = soreMuscles.includes(muscle);

    // Base recovery curve from recency + weekly volume
    let readinessPct = 96;
    if (daysSinceTrained === 0) readinessPct = 52;
    else if (daysSinceTrained === 1) readinessPct = 66;
    else if (daysSinceTrained === 2) readinessPct = 80;
    else if (daysSinceTrained === 3) readinessPct = 90;

    if (setsLast7Days >= 16) readinessPct -= 16;
    else if (setsLast7Days >= 12) readinessPct -= 10;
    else if (setsLast7Days >= 8) readinessPct -= 4;

    if (isSore) readinessPct -= 18;
    readinessPct = Math.max(20, Math.min(99, Math.round(readinessPct)));

    let status: MuscleReadiness['status'] = 'fresh';
    if (readinessPct < 58) status = 'fatigued';
    else if (readinessPct < 78) status = 'recovering';

    return {
      muscle,
      label: MUSCLE_LABELS[muscle],
      setsLast7Days,
      daysSinceTrained,
      status,
      readinessPct,
    };
  });
}

// ========================
// Progressive Overload Lookup
// ========================
export function getPreviousBestForExercise(
  workouts: CompletedWorkout[],
  exerciseId: string
): { weightKg: number; reps: number; date: string; est1RM: number } | null {
  let best: { weightKg: number; reps: number; date: string; est1RM: number } | null = null;

  for (const w of workouts) {
    const ex = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex) continue;
    for (const s of ex.sets) {
      if (!s.completed || s.isWarmup || s.weightKg <= 0 || s.reps <= 0) continue;
      // Epley formula for estimated 1RM
      const est1RM = Math.round(s.weightKg * (1 + s.reps / 30));
      if (!best || est1RM > best.est1RM) {
        best = { weightKg: s.weightKg, reps: s.reps, date: w.date, est1RM };
      }
    }
  }
  return best;
}

export function getLastSessionSetsForExercise(
  workouts: CompletedWorkout[],
  exerciseId: string
): { weightKg: number; reps: number; rpe: number }[] {
  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date));
  for (const w of sorted) {
    const ex = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (ex) {
      const done = ex.sets.filter((s) => s.completed && !s.isWarmup);
      if (done.length > 0) {
        return done.map((s) => ({ weightKg: s.weightKg, reps: s.reps, rpe: s.rpe }));
      }
    }
  }
  return [];
}

// ========================
// Plate Calculator
// ========================
export interface PlateBreakdown {
  plateWeight: number;
  count: number;
  color: string;
}

const KG_PLATES: { weight: number; color: string }[] = [
  { weight: 25, color: '#F43F5E' },
  { weight: 20, color: '#38BDF8' },
  { weight: 15, color: '#F59E0B' },
  { weight: 10, color: '#C8F558' },
  { weight: 5, color: '#E4E4E7' },
  { weight: 2.5, color: '#A1A1AA' },
  { weight: 1.25, color: '#52525B' },
];

const LB_PLATES: { weight: number; color: string }[] = [
  { weight: 45, color: '#38BDF8' },
  { weight: 35, color: '#F59E0B' },
  { weight: 25, color: '#C8F558' },
  { weight: 10, color: '#E4E4E7' },
  { weight: 5, color: '#A1A1AA' },
  { weight: 2.5, color: '#52525B' },
];

export function calculatePlatesPerSide(
  targetWeight: number,
  barWeight: number,
  unit: WeightUnit
): { plates: PlateBreakdown[]; perSide: number; remainder: number } {
  const platesList = unit === 'kg' ? KG_PLATES : LB_PLATES;
  const rawPerSide = (targetWeight - barWeight) / 2;
  if (rawPerSide <= 0) {
    return { plates: [], perSide: 0, remainder: 0 };
  }

  let remaining = Math.round(rawPerSide * 100) / 100;
  const breakdown: PlateBreakdown[] = [];

  for (const plate of platesList) {
    const count = Math.floor(remaining / plate.weight + 0.0001);
    if (count > 0) {
      breakdown.push({ plateWeight: plate.weight, count, color: plate.color });
      remaining = Math.round((remaining - count * plate.weight) * 100) / 100;
    }
  }

  return { plates: breakdown, perSide: Math.round(rawPerSide * 100) / 100, remainder: remaining };
}

// ========================
// Habit & Consistency Matrix (90 days)
// ========================
export function buildHabitHistory(state: AppState, days = 90): DailyHabits[] {
  const targets = state.profile.targets;
  const result: DailyHabits[] = [];
  const workoutDates = new Set(state.workouts.map((w) => w.date));

  for (let i = days - 1; i >= 0; i--) {
    const date = getOffsetDateKey(i);
    const nutrition = getDayNutritionTotals(state.meals, date);
    const waterMl = state.waterByDate[date] ?? 0;
    const steps = state.stepsByDate[date] ?? 0;
    const workoutDone = workoutDates.has(date);
    const proteinHit = nutrition.proteinG >= targets.proteinG * 0.85;
    const caloriesHit =
      nutrition.calories >= targets.calories * 0.8 && nutrition.calories <= targets.calories * 1.15;
    const stepsHit = steps >= targets.steps * 0.85;
    const waterHit = waterMl >= targets.waterMl * 0.85;

    const score =
      (workoutDone ? 1 : 0) +
      (proteinHit ? 1 : 0) +
      (caloriesHit ? 1 : 0) +
      (stepsHit ? 1 : 0) +
      (waterHit ? 1 : 0);

    result.push({
      date,
      waterMl,
      steps,
      workoutDone,
      proteinHit,
      caloriesHit,
      stepsHit,
      waterHit,
      score,
    });
  }

  return result;
}

export function calculateStreakStats(habits: DailyHabits[]): {
  currentStreak: number;
  longestStreak: number;
  missedYesterday: boolean;
  avgScore30Days: number;
  totalWorkouts90: number;
} {
  if (habits.length === 0) {
    return { currentStreak: 0, longestStreak: 0, missedYesterday: false, avgScore30Days: 0, totalWorkouts90: 0 };
  }

  // A day counts toward consistency if score >= 2 (or workout done)
  const isConsistent = (h: DailyHabits) => h.score >= 3 || h.workoutDone;

  let currentStreak = 0;
  // Start from today (if today isn't done yet, check from yesterday so streak isn't broken mid-day)
  const lastIdx = habits.length - 1;
  let startIdx = lastIdx;
  if (!isConsistent(habits[lastIdx]) && lastIdx > 0) {
    startIdx = lastIdx - 1;
  }
  for (let i = startIdx; i >= 0; i--) {
    if (isConsistent(habits[i])) currentStreak++;
    else break;
  }

  let longestStreak = 0;
  let running = 0;
  for (const h of habits) {
    if (isConsistent(h)) {
      running++;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  const yesterday = habits.length >= 2 ? habits[habits.length - 2] : null;
  const missedYesterday = yesterday ? !isConsistent(yesterday) : false;

  const last30 = habits.slice(-30);
  const avgScore30Days =
    last30.length > 0 ? Math.round((last30.reduce((s, h) => s + h.score, 0) / last30.length) * 10) / 10 : 0;

  const totalWorkouts90 = habits.filter((h) => h.workoutDone).length;

  return { currentStreak, longestStreak, missedYesterday, avgScore30Days, totalWorkouts90 };
}

// ========================
// Contextual Smart Reminder Selector
// ========================
export function getContextualReminder(state: AppState, toneOverride?: ReminderTone) {
  const tone = toneOverride ?? state.profile.reminderTone;
  const todayKey = getLocalDateKey();
  const hour = new Date().getHours();
  const targets = state.profile.targets;
  const nutrition = getDayNutritionTotals(state.meals, todayKey);
  const waterMl = state.waterByDate[todayKey] ?? 0;
  const steps = state.stepsByDate[todayKey] ?? 0;
  const workedOutToday = state.workouts.some((w) => w.date === todayKey);

  const yesterdayKey = getOffsetDateKey(1);
  const missedYesterday =
    !state.workouts.some((w) => w.date === yesterdayKey) &&
    (state.stepsByDate[yesterdayKey] ?? 0) < targets.steps * 0.5;

  let trigger: ReminderTrigger = 'water_check';

  if (hour >= 22 || hour < 5) {
    trigger = 'late_night_sleep';
  } else if (workedOutToday && nutrition.proteinG < targets.proteinG * 0.85) {
    trigger = 'post_workout_recovery';
  } else if (hour >= 18 && steps < targets.steps * 0.55) {
    trigger = 'steps_evening';
  } else if (hour >= 14 && nutrition.proteinG < targets.proteinG * 0.55) {
    trigger = 'protein_lagging';
  } else if (waterMl < targets.waterMl * 0.55 && hour >= 11) {
    trigger = 'water_check';
  } else if (missedYesterday && !workedOutToday) {
    trigger = 'missed_yesterday';
  } else if (!workedOutToday && hour < 12) {
    trigger = 'morning_workout';
  } else if (steps < targets.steps * 0.7) {
    trigger = 'steps_evening';
  } else {
    trigger = 'water_check';
  }

  // Deterministic per hour so it feels fresh without jittering every render
  const seed = hour + new Date().getDate();
  return { trigger, reminder: pickReminder(trigger, tone, seed) };
}
