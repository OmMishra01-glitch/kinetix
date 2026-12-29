export type NavTab = 'today' | 'workout' | 'fuel' | 'consistency' | 'recovery';

export type FitnessGoal = 'hypertrophy' | 'fat_loss' | 'strength';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'athlete';

export type SplitType = 'ppl' | 'upper_lower' | 'custom';

export type ReminderTone = 'hinglish_funny' | 'strict_coach' | 'pure_english';

export type WeightUnit = 'kg' | 'lb';

export type HeightUnit = 'cm' | 'ft';

export type BiologicalSex = 'male' | 'female';

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'biceps'
  | 'triceps'
  | 'core'
  | 'calves';

export interface DailyTargets {
  bmr: number;
  tdee: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  steps: number;
}

export interface UserProfile {
  name: string;
  age: number;
  sex: BiologicalSex;
  weightKg: number;
  weightUnit: WeightUnit;
  heightCm: number;
  heightUnit: HeightUnit;
  goal: FitnessGoal;
  activityLevel: ActivityLevel;
  split: SplitType;
  reminderTone: ReminderTone;
  wearableEnabled: boolean;
  geminiApiKey?: string;
  defaultRestSec: number;
  onboardingCompleted: boolean;
  createdAt: string;
  targets: DailyTargets;
}

export interface ExerciseTemplate {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles?: MuscleGroup[];
  equipment: 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight';
  defaultSets: number;
  defaultReps: string;
  defaultRestSec: number;
}

export interface WorkoutRoutine {
  id: string;
  name: string;
  tag: string;
  splitType: SplitType;
  estimatedMinutes: number;
  exercises: {
    exerciseId: string;
    name: string;
    muscleGroup: MuscleGroup;
    secondaryMuscles?: MuscleGroup[];
    targetSets: number;
    targetReps: string;
    restSec: number;
  }[];
}

export interface WorkoutSetLog {
  id: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  rpe: number;
  completed: boolean;
  isWarmup?: boolean;
  completedAt?: string;
}

export interface ActiveExerciseLog {
  exerciseId: string;
  name: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles?: MuscleGroup[];
  restSec: number;
  sets: WorkoutSetLog[];
}

export interface ActiveWorkoutSession {
  id: string;
  routineId: string;
  routineName: string;
  startedAt: string;
  exercises: ActiveExerciseLog[];
  notes: string;
}

export interface CompletedWorkout {
  id: string;
  date: string; // YYYY-MM-DD
  routineId: string;
  routineName: string;
  startedAt: string;
  finishedAt: string;
  durationSec: number;
  totalVolumeKg: number;
  totalSets: number;
  exercises: ActiveExerciseLog[];
  notes?: string;
}

export type MealCategory = 'breakfast' | 'lunch' | 'post_workout' | 'dinner' | 'snacks';

export type OilLevel = 'low' | 'normal' | 'heavy';

export interface ScannedFoodItem {
  item: string;
  estimated_weight_g: number;
  katori_or_unit: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  confidence: number;
}

export interface MealLog {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: string;
  category: MealCategory;
  name: string;
  items: ScannedFoodItem[];
  portionMultiplier: number;
  oilLevel: OilLevel;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  source: 'ai_scan' | 'manual' | 'quick_add';
  imagePreviewUrl?: string;
}

export interface WearableMetrics {
  date: string;
  heartRateBpm: number;
  restingHrBpm: number;
  hrvMs: number;
  sleepHours: number;
  deepSleepHours: number;
  remSleepHours: number;
  lightSleepHours: number;
  activeCalories: number;
  spo2Percent: number;
  sourceName: string;
}

export interface ManualRecoveryCheckIn {
  date: string;
  sleepHours: number;
  energyLevel: number; // 1-5
  soreMuscles: MuscleGroup[];
  stressLevel: number; // 1-5
}

export interface DailyHabits {
  date: string; // YYYY-MM-DD
  waterMl: number;
  steps: number;
  workoutDone: boolean;
  proteinHit: boolean;
  caloriesHit: boolean;
  stepsHit: boolean;
  waterHit: boolean;
  score: number; // 0-5
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

export interface AppState {
  profile: UserProfile;
  routines: WorkoutRoutine[];
  activeWorkout: ActiveWorkoutSession | null;
  workouts: CompletedWorkout[];
  meals: MealLog[];
  waterByDate: Record<string, number>;
  stepsByDate: Record<string, number>;
  wearableByDate: Record<string, WearableMetrics>;
  manualCheckInByDate: Record<string, ManualRecoveryCheckIn>;
  notificationsEnabled: boolean;
  isDemoData?: boolean;
}

export type ReminderTrigger =
  | 'morning_workout'
  | 'protein_lagging'
  | 'steps_evening'
  | 'water_check'
  | 'late_night_sleep'
  | 'missed_yesterday'
  | 'post_workout_recovery';

export interface ReminderItem {
  id: string;
  trigger: ReminderTrigger;
  tone: ReminderTone;
  title: string;
  message: string;
}

export interface MuscleReadiness {
  muscle: MuscleGroup;
  label: string;
  setsLast7Days: number;
  daysSinceTrained: number | null;
  status: 'fresh' | 'recovering' | 'fatigued';
  readinessPct: number;
}
