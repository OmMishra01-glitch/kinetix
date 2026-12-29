import { AppState, UserProfile } from '../types';
import { DEFAULT_ROUTINES } from '../data/routines';
import { calculateDailyTargets, getLocalDateKey } from './calculations';
import { createSeedState } from './seedData';

const STORAGE_KEY = 'ironpulse_ai_state_v1';
const CORRUPT_BACKUP_PREFIX = 'ironpulse_corrupt_backup_';

export interface LoadStateResult {
  state: AppState;
  corruptionWarning: string | null;
  blockSaving: boolean;
}

export function createEmptyState(
  profileOverrides?: Partial<Omit<UserProfile, 'targets'>> & {
    targets?: UserProfile['targets'];
  }
): AppState {
  const weightKg = profileOverrides?.weightKg ?? 70;
  const heightCm = profileOverrides?.heightCm ?? 175;
  const age = profileOverrides?.age ?? 25;
  const sex = profileOverrides?.sex ?? 'male';
  const goal = profileOverrides?.goal ?? 'hypertrophy';
  const activityLevel = profileOverrides?.activityLevel ?? 'moderate';

  const targets =
    profileOverrides?.targets ??
    calculateDailyTargets({ weightKg, heightCm, age, sex, goal, activityLevel });

  const profile: UserProfile = {
    name: profileOverrides?.name ?? '',
    age,
    sex,
    weightKg,
    weightUnit: profileOverrides?.weightUnit ?? 'kg',
    heightCm,
    heightUnit: profileOverrides?.heightUnit ?? 'cm',
    goal,
    activityLevel,
    split: profileOverrides?.split ?? 'ppl',
    reminderTone: profileOverrides?.reminderTone ?? 'hinglish_funny',
    wearableEnabled: profileOverrides?.wearableEnabled ?? false,
    geminiApiKey: profileOverrides?.geminiApiKey ?? '',
    defaultRestSec: profileOverrides?.defaultRestSec ?? 90,
    onboardingCompleted: profileOverrides?.onboardingCompleted ?? false,
    createdAt: profileOverrides?.createdAt ?? getLocalDateKey(),
    targets,
  };

  return {
    profile,
    routines: DEFAULT_ROUTINES,
    activeWorkout: null,
    workouts: [],
    meals: [],
    waterByDate: {},
    stepsByDate: {},
    wearableByDate: {},
    manualCheckInByDate: {},
    notificationsEnabled: false,
    isDemoData: false,
  };
}

function isValidStateShape(candidate: unknown): candidate is AppState {
  if (!candidate || typeof candidate !== 'object') return false;
  const d = candidate as Record<string, unknown>;
  if (!Array.isArray(d.workouts) || !Array.isArray(d.meals)) return false;

  const profile = d.profile as Record<string, unknown> | null | undefined;
  if (profile != null) {
    if (typeof profile !== 'object' || typeof profile.goal !== 'string' || profile.goal.trim() === '') {
      return false;
    }
  }

  const targets = profile?.targets as Record<string, unknown> | null | undefined;
  if (targets != null) {
    const keys = ['calories', 'proteinG', 'carbsG', 'fatG'];
    if (
      typeof targets !== 'object' ||
      !keys.every((k) => typeof targets[k] === 'number' && Number.isFinite(targets[k]))
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Clean persistence layer abstracted away from React components.
 * Protects user data against silent overwrites on JSON corruption.
 */
export const storageService = {
  loadWithDiagnostics(): LoadStateResult {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch {
      return {
        state: createEmptyState(),
        corruptionWarning: 'Browser storage is unavailable. Changes will not persist across reloads.',
        blockSaving: true,
      };
    }

    if (!raw) {
      return { state: createEmptyState(), corruptionWarning: null, blockSaving: false };
    }

    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!isValidStateShape(parsed)) {
        throw new Error('Saved data did not match the expected IronPulse schema.');
      }
      return {
        state: {
          ...parsed,
          wearableByDate: parsed.wearableByDate ?? {},
          manualCheckInByDate: parsed.manualCheckInByDate ?? {},
          notificationsEnabled: Boolean(parsed.notificationsEnabled),
        },
        corruptionWarning: null,
        blockSaving: false,
      };
    } catch (err) {
      const backupKey = `${CORRUPT_BACKUP_PREFIX}${Date.now()}`;
      let backupSaved = false;
      try {
        localStorage.setItem(backupKey, raw);
        backupSaved = true;
      } catch {
        // Backup write failed (quota/permissions) — block auto-save to protect original raw data
      }
      console.error('[IronPulse Storage] Corrupted state detected. Backup saved:', backupSaved, backupKey, err);
      return {
        state: createEmptyState(),
        corruptionWarning: backupSaved
          ? `Saved data could not be loaded and was safely backed up to "${backupKey}" instead of being erased.`
          : 'Saved data could not be loaded and backup failed. Auto-save is paused so your original data is not overwritten.',
        blockSaving: !backupSaved,
      };
    }
  },

  load(): AppState {
    return this.loadWithDiagnostics().state;
  },

  save(state: AppState): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('[IronPulse Storage] Failed to persist state:', err);
    }
  },

  loadDemoData(keepOnboardingDone = true): AppState {
    const fresh = createSeedState(keepOnboardingDone);
    fresh.isDemoData = true;
    this.save(fresh);
    return fresh;
  },

  resetAllData(): AppState {
    const empty = createEmptyState({ onboardingCompleted: false });
    this.save(empty);
    return empty;
  },

  exportJson(state: AppState): string {
    const sanitized: AppState = {
      ...state,
      profile: state.profile ? { ...state.profile, geminiApiKey: '' } : state.profile,
    };
    return JSON.stringify(sanitized, null, 2);
  },

  importJson(rawJson: string): AppState {
    const parsed = JSON.parse(rawJson) as { state?: unknown } | unknown;
    const candidate =
      parsed && typeof parsed === 'object' && 'state' in parsed
        ? (parsed as { state: unknown }).state
        : parsed;
    if (!isValidStateShape(candidate)) {
      throw new Error('Invalid IronPulse backup file. Make sure it was exported from IronPulse AI.');
    }
    const normalized: AppState = {
      ...candidate,
      wearableByDate: candidate.wearableByDate ?? {},
      manualCheckInByDate: candidate.manualCheckInByDate ?? {},
      notificationsEnabled: Boolean(candidate.notificationsEnabled),
    };
    this.save(normalized);
    return normalized;
  },

  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  },
};
