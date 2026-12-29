import { describe, expect, it, vi } from 'vitest';
import {
  buildHabitHistory,
  calculateDailyTargets,
  calculatePlatesPerSide,
  calculateReadinessScore,
  calculateStreakStats,
  computeAdjustedMacros,
  getOffsetDateKey,
  OIL_FAT_DELTA_G,
} from '../calculations';
import { createEmptyState, storageService } from '../storage';
import { matchDemoPresetByHint } from '../aiFoodScanner';
import { ScannedFoodItem } from '../../types';
import {
  completeOnboardingState,
  loadDemoDataIfStorageIsSafe,
  preserveExistingGeminiApiKey,
} from '../../hooks/useIronPulseStore';

describe('Mifflin-St Jeor BMR / TDEE / Macro Engine', () => {
  it('computes male hypertrophy targets accurately', () => {
    const res = calculateDailyTargets({
      weightKg: 76,
      heightCm: 178,
      age: 26,
      sex: 'male',
      goal: 'hypertrophy',
      activityLevel: 'moderate',
    });

    // BMR = 10*76 + 6.25*178 - 5*26 + 5 = 760 + 1112.5 - 130 + 5 = 1747.5 -> 1748
    expect(res.bmr).toBe(1748);
    expect(res.tdee).toBe(Math.round(1748 * 1.55));
    expect(res.calories).toBe(res.tdee + 250);
    expect(res.proteinG).toBe(Math.round(76 * 2.0));
  });

  it('computes female fat loss targets with higher protein ratio and BMR floor', () => {
    const res = calculateDailyTargets({
      weightKg: 60,
      heightCm: 165,
      age: 28,
      sex: 'female',
      goal: 'fat_loss',
      activityLevel: 'light',
    });

    // BMR = 600 + 1031.25 - 140 - 161 = 1330.25 -> 1330
    expect(res.bmr).toBe(1330);
    expect(res.calories).toBeGreaterThanOrEqual(res.bmr);
    expect(res.proteinG).toBe(Math.round(60 * 2.2));
    expect(res.steps).toBe(11000);
  });
});

describe('Oil Adjustment Math (No Double Counting)', () => {
  const sampleItems: ScannedFoodItem[] = [
    {
      item: 'Dal Tadka',
      estimated_weight_g: 200,
      katori_or_unit: '1 katori',
      calories: 200,
      protein_g: 12,
      carbs_g: 28,
      fat_g: 5,
      confidence: 0.9,
    },
    {
      item: 'Roti',
      estimated_weight_g: 90,
      katori_or_unit: '3 rotis',
      calories: 250,
      protein_g: 9,
      carbs_g: 50,
      fat_g: 2,
      confidence: 0.95,
    },
  ];

  it('applies zero delta for normal baseline', () => {
    const res = computeAdjustedMacros(sampleItems, 1.0, 'normal');
    expect(res.calories).toBe(450);
    expect(res.fatG).toBe(7);
    expect(res.addedOilG).toBe(0);
    expect(res.addedOilCalories).toBe(0);
  });

  it('adds exact fat grams × 9 kcal/g for restaurant-heavy oil without any extra multiplier', () => {
    const res = computeAdjustedMacros(sampleItems, 1.0, 'heavy');
    expect(res.addedOilG).toBe(OIL_FAT_DELTA_G.heavy); // +12g
    expect(res.addedOilCalories).toBe(OIL_FAT_DELTA_G.heavy * 9); // +108 kcal
    expect(res.fatG).toBe(7 + 12);
    expect(res.calories).toBe(450 + 108); // NO double-counting multiplier!
  });

  it('scales cleanly with portion multiplier and clamps low-oil fat reduction', () => {
    const heavy = computeAdjustedMacros(sampleItems, 1.5, 'heavy');
    expect(heavy.addedOilG).toBe(Math.round(OIL_FAT_DELTA_G.heavy * 1.5));
    expect(heavy.addedOilCalories).toBe(heavy.addedOilG * 9);
    expect(heavy.calories).toBe(Math.round(450 * 1.5 + heavy.addedOilCalories));

    const low = computeAdjustedMacros(
      [{ ...sampleItems[0], fat_g: 1, calories: 100 }],
      1.0,
      'low'
    );
    // Clamped so fat never goes negative
    expect(low.fatG).toBe(0);
    expect(low.addedOilG).toBe(-1);
    expect(low.calories).toBe(91);
  });
});

describe('Plate Calculator Rounding & Units', () => {
  it('matches 77.5 kg on a 20 kg bar with zero remainder', () => {
    const res = calculatePlatesPerSide(77.5, 20, 'kg');
    expect(res.perSide).toBe(28.75);
    expect(res.remainder).toBe(0);
    expect(res.plates.map((p) => `${p.count}x${p.plateWeight}`)).toEqual([
      '1x25',
      '1x2.5',
      '1x1.25',
    ]);
  });

  it('calculates lb plates accurately on a 45 lb barbell', () => {
    const res = calculatePlatesPerSide(225, 45, 'lb');
    expect(res.perSide).toBe(90);
    expect(res.remainder).toBe(0);
    expect(res.plates).toEqual([{ plateWeight: 45, count: 2, color: '#38BDF8' }]);
  });

  it('handles weight at or below empty bar', () => {
    const res = calculatePlatesPerSide(20, 20, 'kg');
    expect(res.plates).toEqual([]);
    expect(res.perSide).toBe(0);
  });
});

describe('Readiness Empty-State Honesty', () => {
  it('returns null score and No Data label when neither wearable nor manual check-in exists', () => {
    const res = calculateReadinessScore({
      wearableEnabled: false,
      wearable: undefined,
      manualCheckIn: undefined,
      muscleReadiness: [],
    });
    expect(res.hasData).toBe(false);
    expect(res.score).toBeNull();
    expect(res.label).toBe('No Data — Log check-in');
    expect(res.source).toBe('none');
  });

  it('does not invent a score when wearable is enabled without data', () => {
    const res = calculateReadinessScore({
      wearableEnabled: true,
      wearable: undefined,
      manualCheckIn: undefined,
      muscleReadiness: [],
    });
    expect(res.hasData).toBe(false);
    expect(res.score).toBeNull();
  });

  it('computes an Estimate score when manual check-in is logged', () => {
    const res = calculateReadinessScore({
      wearableEnabled: false,
      manualCheckIn: {
        date: getOffsetDateKey(0),
        sleepHours: 8,
        energyLevel: 5,
        soreMuscles: [],
        stressLevel: 1,
      },
      muscleReadiness: [],
    });
    expect(res.hasData).toBe(true);
    expect(res.score).toBeGreaterThanOrEqual(80);
    expect(res.label).toContain('(Est.)');
    expect(res.source).toBe('manual_checkin');
  });
});

describe('Consistency Streak & Heatmap Logic', () => {
  it('computes 0 streak and clean empty metrics for a brand-new user', () => {
    const state = createEmptyState({ onboardingCompleted: true });
    const history = buildHabitHistory(state, 90);
    const stats = calculateStreakStats(history);
    expect(history).toHaveLength(90);
    expect(stats.currentStreak).toBe(0);
    expect(stats.longestStreak).toBe(0);
    expect(stats.totalWorkouts90).toBe(0);
  });

  it('tracks multi-day streaks and missed-yesterday alert', () => {
    const state = createEmptyState({ onboardingCompleted: true });
    const day2 = getOffsetDateKey(2);
    const day3 = getOffsetDateKey(3);
    const day4 = getOffsetDateKey(4);
    for (const d of [day2, day3, day4]) {
      state.waterByDate[d] = state.profile.targets.waterMl;
      state.stepsByDate[d] = state.profile.targets.steps;
      state.workouts.push({
        id: `w_${d}`,
        date: d,
        routineId: 'ppl_push',
        routineName: 'Push',
        startedAt: `${d}T08:00:00Z`,
        finishedAt: `${d}T09:00:00Z`,
        durationSec: 3600,
        totalVolumeKg: 5000,
        totalSets: 12,
        exercises: [],
      });
    }
    const history = buildHabitHistory(state, 10);
    const stats = calculateStreakStats(history);
    expect(stats.longestStreak).toBe(3);
    expect(stats.missedYesterday).toBe(true);
    expect(stats.currentStreak).toBe(0);
    expect(stats.totalWorkouts90).toBe(3);
  });
});

describe('Demo Food Keyword Matcher Ordering', () => {
  it('matches specific multi-word "chicken rice" before single-word "rice"', () => {
    const match = matchDemoPresetByHint('grilled chicken rice bowl');
    expect(match.label.toLowerCase()).toContain('chicken');
  });

  it('matches "chole rice" cleanly', () => {
    const match = matchDemoPresetByHint('chole rice lunch');
    expect(match.label.toLowerCase()).toContain('chole');
  });
});

describe('Backup Import Schema Validation', () => {
  it.each([
    { workouts: [], meals: [] },
    { ...createEmptyState(), profile: null },
    { ...createEmptyState(), waterByDate: undefined },
  ])('rejects a broken backup', (bad) => {
    expect(() => storageService.importJson(JSON.stringify(bad))).toThrow('Invalid');
  });

  it('returns validated incoming workout and meal counts without importing', () => {
    const backup = createEmptyState();
    backup.workouts.push({
      id: 'workout-1',
      date: '2026-01-01',
      routineId: 'routine-1',
      routineName: 'Workout',
      startedAt: '2026-01-01T08:00:00Z',
      finishedAt: '2026-01-01T09:00:00Z',
      durationSec: 3600,
      totalVolumeKg: 0,
      totalSets: 0,
      exercises: [],
    });
    backup.meals.push({
      id: 'meal-1',
      date: '2026-01-01',
      timestamp: '2026-01-01T12:00:00Z',
      category: 'lunch',
      name: 'Lunch',
      items: [],
      portionMultiplier: 1,
      oilLevel: 'normal',
      calories: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
      source: 'manual',
    });

    const saveSpy = vi.spyOn(storageService, 'save').mockImplementation(() => {});
    try {
      expect(storageService.getImportCounts(JSON.stringify(backup))).toEqual({
        workoutCount: 1,
        mealCount: 1,
      });
      expect(saveSpy).not.toHaveBeenCalled();
    } finally {
      saveSpy.mockRestore();
    }
  });

  it('rejects invalid backups when retrieving import counts', () => {
    expect(() => storageService.getImportCounts(JSON.stringify({}))).toThrow('Invalid');
  });

  it.each([
    { wearableByDate: [], manualCheckInByDate: 'invalid' },
    { wearableByDate: 'invalid', manualCheckInByDate: 42 },
    { wearableByDate: null, manualCheckInByDate: true },
  ])('normalizes non-object date maps while importing', (invalidMaps) => {
    const imported = storageService.importJson(
      JSON.stringify({ ...createEmptyState(), ...invalidMaps })
    );

    expect(imported.wearableByDate).toEqual({});
    expect(imported.manualCheckInByDate).toEqual({});
  });

  it('normalizes non-object date maps while loading persisted state', () => {
    vi.stubGlobal('localStorage', {
      getItem: () =>
        JSON.stringify({
          ...createEmptyState(),
          wearableByDate: [],
          manualCheckInByDate: 'invalid',
        }),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    });

    try {
      const loaded = storageService.loadWithDiagnostics();

      expect(loaded.corruptionWarning).toBeNull();
      expect(loaded.state.wearableByDate).toEqual({});
      expect(loaded.state.manualCheckInByDate).toEqual({});
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('preserves an existing Gemini API key when an exported backup has a blank key', () => {
    const existing = createEmptyState();
    existing.profile.geminiApiKey = 'existing-key';
    const imported = storageService.importJson(storageService.exportJson(existing));
    const restored = preserveExistingGeminiApiKey(imported, existing);

    expect(imported.profile.geminiApiKey).toBe('');
    expect(restored.profile.geminiApiKey).toBe('existing-key');
  });

  it('preserves workout history and an active workout during onboarding', () => {
    const existing = createEmptyState();
    existing.workouts.push({
      id: 'workout-1',
      date: '2026-01-01',
      routineId: 'routine-1',
      routineName: 'Workout',
      startedAt: '2026-01-01T08:00:00Z',
      finishedAt: '2026-01-01T09:00:00Z',
      durationSec: 3600,
      totalVolumeKg: 0,
      totalSets: 0,
      exercises: [],
    });
    existing.activeWorkout = {
      id: 'active-1',
      routineId: 'custom_existing',
      routineName: 'Existing Routine',
      startedAt: '2026-01-01T08:00:00Z',
      exercises: [],
      notes: '',
    };
    existing.routines.push({
      id: 'custom_existing',
      name: 'Existing Routine',
      tag: 'Custom',
      splitType: 'custom',
      estimatedMinutes: 30,
      exercises: [],
    });
    existing.profile.geminiApiKey = 'existing-key';

    const updated = completeOnboardingState(existing, {
      name: 'Updated Athlete',
      age: 25,
      sex: 'male',
      weightKg: 70,
      weightUnit: 'kg',
      heightCm: 175,
      heightUnit: 'cm',
      goal: 'hypertrophy',
      activityLevel: 'moderate',
      split: 'ppl',
      reminderTone: 'hinglish_funny',
      wearableEnabled: false,
      defaultRestSec: 90,
      geminiApiKey: '',
    });

    expect(updated.workouts).toEqual(existing.workouts);
    expect(updated.activeWorkout).toEqual(existing.activeWorkout);
    expect(updated.routines).toEqual(existing.routines);
    expect(updated.profile.geminiApiKey).toBe('existing-key');
  });

  it('saves an API key provided during first-time onboarding', () => {
    const firstTime = createEmptyState();
    expect(firstTime.profile.geminiApiKey).toBe('');

    const updated = completeOnboardingState(firstTime, {
      name: 'New Athlete',
      age: 25,
      sex: 'male',
      weightKg: 70,
      weightUnit: 'kg',
      heightCm: 175,
      heightUnit: 'cm',
      goal: 'hypertrophy',
      activityLevel: 'moderate',
      split: 'ppl',
      reminderTone: 'hinglish_funny',
      wearableEnabled: false,
      defaultRestSec: 90,
      geminiApiKey: 'first-time-key',
    });

    expect(updated.profile.geminiApiKey).toBe('first-time-key');
  });

  it('does not load or save demo data when storage saving is blocked', () => {
    const loadDemoData = vi.fn(() => storageService.loadDemoData());

    expect(loadDemoDataIfStorageIsSafe(true, loadDemoData)).toBeNull();
    expect(loadDemoData).not.toHaveBeenCalled();
  });
});
