import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Database,
  Download,
  Flame,
  Heart,
  KeyRound,
  Moon,
  RefreshCw,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Trash2,
  Upload,
  Watch,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useIronPulse } from '../hooks/useIronPulseStore';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FitnessGoal, MuscleGroup, ReminderTone, WeightUnit } from '../types';
import { ALL_MUSCLES, MUSCLE_LABELS } from '../data/exercises';
import {
  displayToKg,
  formatShortDate,
  getContextualReminder,
  kgToDisplay,
} from '../services/calculations';
import { sendBrowserNotification } from '../services/notifications';
import { storageService } from '../services/storage';

export const RecoveryPage: React.FC = () => {
  const {
    state,
    todayKey,
    muscleReadiness,
    readiness,
    updateProfile,
    saveManualCheckIn,
    simulateWearableSync,
    loadDemoData,
    resetAllData,
    reRunOnboardingKeepHistory,
    importBackupJson,
    showToast,
    setActiveTab,
  } = useIronPulse();

  const wearable = state.wearableByDate[todayKey];
  const existingCheckIn = state.manualCheckInByDate[todayKey];
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [sleepHours, setSleepHours] = useState(existingCheckIn?.sleepHours ?? 7.2);
  const [energyLevel, setEnergyLevel] = useState(existingCheckIn?.energyLevel ?? 4);
  const [stressLevel, setStressLevel] = useState(existingCheckIn?.stressLevel ?? 2);
  const [soreMuscles, setSoreMuscles] = useState<MuscleGroup[]>(existingCheckIn?.soreMuscles ?? []);
  const [apiKeyDraft, setApiKeyDraft] = useState(state.profile.geminiApiKey ?? '');
  const [weightDraft, setWeightDraft] = useState(
    String(Math.round(kgToDisplay(state.profile.weightKg, state.profile.weightUnit) * 10) / 10)
  );
  const [confirmAction, setConfirmAction] = useState<'reset' | 'onboarding' | 'demo' | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    rawJson: string;
    workoutCount: number;
    mealCount: number;
  } | null>(null);
  const hasLoggedWorkouts = state.workouts.length > 0;

  const hrvTrend = useMemo(() => {
    return Object.values(state.wearableByDate)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14)
      .map((w) => ({
        date: formatShortDate(w.date),
        hrv: w.hrvMs,
        sleep: w.sleepHours,
      }));
  }, [state.wearableByDate]);

  const toggleSoreMuscle = (m: MuscleGroup) => {
    setSoreMuscles((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const handleSaveManual = () => {
    saveManualCheckIn({ sleepHours, energyLevel, soreMuscles, stressLevel });
  };

  const handleSaveWeight = () => {
    const num = Number(weightDraft);
    if (!Number.isFinite(num) || num <= 0) {
      showToast('Enter a valid body weight.', 'warning');
      return;
    }
    const kg = displayToKg(num, state.profile.weightUnit);
    updateProfile(
      { weightKg: Math.max(35, Math.min(220, kg)) },
      'Body weight updated — calories & macros recalculated (history preserved).'
    );
  };

  const handleExportData = () => {
    const json = storageService.exportJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kinetix-backup-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON exported!', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const counts = storageService.getImportCounts(text);
      setPendingImport({ rawJson: text, ...counts });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to import backup JSON.',
        'error'
      );
    }
  };

  const handlePreviewNotification = async () => {
    const { reminder } = getContextualReminder(state);
    const res = await sendBrowserNotification(reminder.title, reminder.message);
    showToast(`${reminder.title}: ${reminder.message}`, res.delivered ? 'success' : 'info');
  };

  const statusStyles = {
    fresh: { badge: 'bg-[#C8F558]/15 text-[#C8F558] border-[#C8F558]/30', bar: '#C8F558', label: 'Fresh' },
    recovering: { badge: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30', bar: '#F59E0B', label: 'Recovering' },
    fatigued: { badge: 'bg-[#F43F5E]/15 text-[#F43F5E] border-[#F43F5E]/30', bar: '#F43F5E', label: 'Fatigued' },
  };

  return (
    <div className="space-y-5 animate-slide-up">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-['Space_Grotesk'] text-2xl sm:text-3xl font-bold tracking-tight">
            Recovery & Settings
          </h1>
          <p className="text-sm text-zinc-300 mt-0.5">
            Recovery check-in, muscle fatigue map, profile edits & data backups.
          </p>
        </div>

        {/* Readiness Estimate Pill */}
        <div className="px-4 py-2 rounded-2xl bg-[#141417] border border-white/[0.08] flex items-center gap-2.5">
          <Activity className="w-4 h-4 text-[#38BDF8]" />
          <span className="text-xs text-zinc-300">Readiness (Est.)</span>
          <span className="font-['Space_Grotesk'] font-bold text-base text-[#C8F558]">
            {readiness.score !== null ? `${readiness.score}%` : '—'}
          </span>
        </div>
      </header>

      {/* Honest Wearable Mode Toggle Card */}
      <div className="surface-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center shrink-0">
            <Watch className="w-5 h-5" />
          </div>
          <div>
            <div className="font-semibold text-white flex flex-wrap items-center gap-2">
              Simulated Wearable Mode
              <span className="text-xs px-2 py-0.5 rounded-full bg-[#F59E0B]/15 text-[#F59E0B] font-semibold">
                Demo
              </span>
            </div>
            <div className="text-xs text-zinc-300 mt-0.5 max-w-md">
              Web browsers cannot read Apple HealthKit directly. Enable to preview simulated vitals until wrapped with Capacitor native HealthKit/Health Connect.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {state.profile.wearableEnabled && (
            <button
              onClick={simulateWearableSync}
              className="pressable px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#38BDF8]" /> Generate Sample
            </button>
          )}
          <button
            onClick={() =>
              updateProfile(
                { wearableEnabled: !state.profile.wearableEnabled },
                !state.profile.wearableEnabled
                  ? 'Simulated Wearable Mode (Demo) enabled'
                  : 'Switched to Manual Recovery Check-in'
              )
            }
            aria-label="Toggle Simulated Wearable Mode"
            className={`w-12 h-7 rounded-full p-0.5 transition-colors ${
              state.profile.wearableEnabled ? 'bg-[#38BDF8]' : 'bg-zinc-700'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-full bg-white transition-transform ${
                state.profile.wearableEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Conditional: Simulated Wearable Dashboard vs Manual Check-in */}
      {state.profile.wearableEnabled ? (
        wearable ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="surface-card p-4">
                <div className="text-xs text-zinc-300 flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-[#F43F5E]" /> Heart Rate (Demo)
                </div>
                <div className="font-['Space_Grotesk'] text-2xl font-bold text-white mt-1">
                  {wearable.heartRateBpm} <span className="text-xs text-zinc-400">bpm</span>
                </div>
                <div className="text-xs text-zinc-400 mt-0.5">Resting: {wearable.restingHrBpm} bpm</div>
              </div>

              <div className="surface-card p-4">
                <div className="text-xs text-zinc-300 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#38BDF8]" /> HRV (Demo)
                </div>
                <div className="font-['Space_Grotesk'] text-2xl font-bold text-[#38BDF8] mt-1">
                  {wearable.hrvMs} <span className="text-xs text-zinc-400">ms</span>
                </div>
                <div className="text-xs text-zinc-400 mt-0.5">SpO2: {wearable.spo2Percent}%</div>
              </div>

              <div className="surface-card p-4">
                <div className="text-xs text-zinc-300 flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5 text-[#C8F558]" /> Sleep (Demo)
                </div>
                <div className="font-['Space_Grotesk'] text-2xl font-bold text-white mt-1">
                  {wearable.sleepHours} <span className="text-xs text-zinc-400">hrs</span>
                </div>
                <div className="text-xs text-zinc-400 mt-0.5">
                  Deep {wearable.deepSleepHours}h • REM {wearable.remSleepHours}h
                </div>
              </div>

              <div className="surface-card p-4">
                <div className="text-xs text-zinc-300 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-[#F59E0B]" /> Active Burn (Demo)
                </div>
                <div className="font-['Space_Grotesk'] text-2xl font-bold text-white mt-1">
                  {wearable.activeCalories} <span className="text-xs text-zinc-400">kcal</span>
                </div>
                <div className="text-xs text-zinc-400 mt-0.5 truncate">{wearable.sourceName}</div>
              </div>
            </div>

            {hrvTrend.length > 1 && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="surface-card p-5 space-y-4">
                  <h3 className="font-['Space_Grotesk'] font-bold text-base text-white">
                    Sleep Stage Breakdown (Simulated)
                  </h3>
                  <div className="h-4 rounded-full overflow-hidden flex gap-0.5 bg-[#0A0A0B]">
                    <div
                      className="bg-[#38BDF8]"
                      style={{ width: `${(wearable.deepSleepHours / wearable.sleepHours) * 100}%` }}
                    />
                    <div
                      className="bg-[#C8F558]"
                      style={{ width: `${(wearable.remSleepHours / wearable.sleepHours) * 100}%` }}
                    />
                    <div
                      className="bg-zinc-600"
                      style={{ width: `${(wearable.lightSleepHours / wearable.sleepHours) * 100}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-3 rounded-xl bg-[#0A0A0B]/70 border border-white/[0.05]">
                      <span className="text-[#38BDF8] font-semibold">Deep</span>
                      <div className="text-base font-bold text-white mt-0.5">{wearable.deepSleepHours}h</div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0A0A0B]/70 border border-white/[0.05]">
                      <span className="text-[#C8F558] font-semibold">REM</span>
                      <div className="text-base font-bold text-white mt-0.5">{wearable.remSleepHours}h</div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0A0A0B]/70 border border-white/[0.05]">
                      <span className="text-zinc-300 font-semibold">Light</span>
                      <div className="text-base font-bold text-white mt-0.5">{wearable.lightSleepHours}h</div>
                    </div>
                  </div>
                </div>

                <div className="surface-card p-5">
                  <h3 className="font-['Space_Grotesk'] font-bold text-base text-white mb-3">
                    14-Day HRV Trend (ms • Demo)
                  </h3>
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={hrvTrend}>
                        <defs>
                          <linearGradient id="hrvGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis
                          dataKey="date"
                          tick={{ fill: '#A1A1AA', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          minTickGap={24}
                          interval="preserveStartEnd"
                        />
                        <YAxis hide domain={['dataMin - 8', 'dataMax + 8']} />
                        <Tooltip
                          contentStyle={{
                            background: '#1E1E24',
                            border: '1px solid rgba(255,255,255,0.1)',
                            borderRadius: 12,
                            fontSize: 12,
                            color: '#fff',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="hrv"
                          stroke="#38BDF8"
                          strokeWidth={2.5}
                          fill="url(#hrvGrad)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="surface-card p-6 text-center space-y-3">
            <p className="text-sm text-zinc-300">
              No simulated wearable sample for today yet. Click below to generate sample demo metrics.
            </p>
            <button
              onClick={simulateWearableSync}
              className="pressable px-4 py-2.5 rounded-xl bg-[#38BDF8] text-[#0A0A0B] text-xs font-bold"
            >
              Generate Sample Metrics (Demo)
            </button>
          </div>
        )
      ) : (
        /* Manual Recovery Check-In */
        <div className="surface-card p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#C8F558]" />
              <h2 className="font-['Space_Grotesk'] font-bold text-base text-white">
                Manual Recovery Check-In
              </h2>
            </div>
            {!existingCheckIn && (
              <span className="text-xs text-[#F59E0B] font-semibold">Not logged today</span>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-zinc-300">Last Night’s Sleep</span>
              <span className="font-bold text-[#38BDF8]">{sleepHours.toFixed(1)} hrs</span>
            </div>
            <input
              type="range"
              min={3}
              max={11}
              step={0.5}
              value={sleepHours}
              onChange={(e) => setSleepHours(Number(e.target.value))}
              className="iron-slider slider-cyan"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-xs text-zinc-300">Energy Level (1–5)</div>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    onClick={() => setEnergyLevel(n)}
                    className={`pressable flex-1 py-2.5 rounded-xl font-bold text-sm border ${
                      energyLevel === n
                        ? 'bg-[#C8F558] text-[#0A0A0B] border-[#C8F558]'
                        : 'bg-[#0A0A0B] border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs text-zinc-300">Stress Level (1–5)</div>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    onClick={() => setStressLevel(n)}
                    className={`pressable flex-1 py-2.5 rounded-xl font-bold text-sm border ${
                      stressLevel === n
                        ? 'bg-[#F59E0B] text-[#0A0A0B] border-[#F59E0B]'
                        : 'bg-[#0A0A0B] border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs text-zinc-300">Sore Muscles (tap to select)</div>
            <div className="flex flex-wrap gap-2">
              {ALL_MUSCLES.map((m) => {
                const active = soreMuscles.includes(m);
                return (
                  <button
                    key={m}
                    onClick={() => toggleSoreMuscle(m)}
                    className={`pressable px-3 py-1.5 rounded-full text-xs font-semibold border ${
                      active
                        ? 'bg-[#F43F5E]/20 border-[#F43F5E]/50 text-[#F43F5E]'
                        : 'bg-[#0A0A0B] border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    {MUSCLE_LABELS[m]}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={handleSaveManual}
            className="pressable w-full py-3 rounded-xl bg-[#C8F558] text-[#0A0A0B] font-bold text-sm"
          >
            Save Check-In & Compute Readiness Estimate
          </button>
        </div>
      )}

      {/* Visual Muscle Readiness Map */}
      <div className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-['Space_Grotesk'] font-bold text-base text-white">
              Muscle Readiness Map (Estimate)
            </h2>
            <p className="text-xs text-zinc-300">
              Rolling 7-day working sets and logged soreness
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span
              className={`px-2 py-0.5 rounded-full ${
                hasLoggedWorkouts
                  ? 'bg-[#C8F558]/15 text-[#C8F558]'
                  : 'bg-white/[0.08] text-zinc-300'
              }`}
            >
              {hasLoggedWorkouts ? 'Fresh' : 'No Data'}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#F59E0B]/15 text-[#F59E0B]">Recovering</span>
            <span className="px-2 py-0.5 rounded-full bg-[#F43F5E]/15 text-[#F43F5E]">Fatigued</span>
          </div>
        </div>

        {!hasLoggedWorkouts && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0A0A0B]/70 p-4">
            <p className="text-sm text-zinc-300">
              Log a workout to build your muscle recovery estimates.
            </p>
            <button
              onClick={() => setActiveTab('workout')}
              className="pressable rounded-xl bg-[#C8F558] px-3 py-2 text-xs font-bold text-[#0A0A0B]"
            >
              Start a workout
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {muscleReadiness.map((m) => {
            const st = statusStyles[m.status];
            return (
              <div
                key={m.muscle}
                className="p-3.5 rounded-2xl bg-[#0A0A0B]/75 border border-white/[0.06] space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-white">{m.label}</div>
                    <div className="text-xs text-zinc-400">
                      {m.setsLast7Days} sets / 7d •{' '}
                      {m.daysSinceTrained === null
                        ? 'No recent sets'
                        : m.daysSinceTrained === 0
                        ? 'Trained today'
                        : `${m.daysSinceTrained}d ago`}
                    </div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                        hasLoggedWorkouts ? st.badge : 'bg-white/[0.08] text-zinc-300 border-white/[0.12]'
                      }`}
                    >
                      {hasLoggedWorkouts ? st.label : 'No Data'}
                    </span>
                    <div className="font-['Space_Grotesk'] font-bold text-sm text-white mt-0.5">
                      {hasLoggedWorkouts ? `${m.readinessPct}%` : '—'}
                    </div>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: hasLoggedWorkouts ? `${m.readinessPct}%` : '0%',
                      backgroundColor: hasLoggedWorkouts ? st.bar : '#52525B',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Settings: Profile Edits (preserves history), API Key, Backups & Reset */}
      <div className="surface-card p-5 space-y-5">
        <div className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-[#C8F558]" />
          <h2 className="font-['Space_Grotesk'] font-bold text-base text-white">
            Profile, Coach & Data Settings
          </h2>
        </div>

        {/* Live Body Weight Edit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-[#0A0A0B]/70 border border-white/[0.06] space-y-2">
            <label className="text-xs font-semibold text-zinc-300 block">
              Body Weight ({state.profile.weightUnit}) — recalculates targets
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min={state.profile.weightUnit === 'kg' ? 35 : 77}
                max={state.profile.weightUnit === 'kg' ? 220 : 485}
                step={0.5}
                value={weightDraft}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  const numericValue = Number(value);
                  if (
                    value === '' ||
                    (Number.isFinite(numericValue) && numericValue > 0)
                  ) {
                    setWeightDraft(value);
                  }
                }}
                className="flex-1 px-3 py-2 rounded-xl bg-[#141417] border border-white/[0.08] text-sm font-bold text-white outline-none focus:border-[#C8F558]"
              />
              <button
                onClick={handleSaveWeight}
                className="pressable px-4 py-2 rounded-xl bg-[#C8F558] text-[#0A0A0B] text-xs font-bold"
              >
                Save
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#0A0A0B]/70 border border-white/[0.06] space-y-2">
            <span className="text-xs font-semibold text-zinc-300 block">Weight Display Unit</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(['kg', 'lb'] as WeightUnit[]).map((u) => (
                <button
                  key={u}
                  onClick={() => {
                    updateProfile({ weightUnit: u }, `Switched units to ${u.toUpperCase()}`);
                    setWeightDraft(String(Math.round(kgToDisplay(state.profile.weightKg, u) * 10) / 10));
                  }}
                  className={`py-2 rounded-xl text-xs font-bold uppercase ${
                    state.profile.weightUnit === u
                      ? 'bg-[#C8F558] text-[#0A0A0B]'
                      : 'bg-[#141417] text-zinc-300 border border-white/[0.08]'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Goal Switcher */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-zinc-300">Primary Goal (keeps history)</span>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'hypertrophy', label: 'Hypertrophy' },
              { id: 'fat_loss', label: 'Fat Loss' },
              { id: 'strength', label: 'Strength' },
            ] as { id: FitnessGoal; label: string }[]).map((g) => (
              <button
                key={g.id}
                onClick={() => updateProfile({ goal: g.id }, `Goal updated to ${g.label}`)}
                className={`pressable py-2.5 px-3 rounded-xl text-xs font-semibold border ${
                  state.profile.goal === g.id
                    ? 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#38BDF8]'
                    : 'bg-[#0A0A0B] border-white/[0.08] text-zinc-300'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Reminder Tone + Preview */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-300">Reminder Personality</span>
            <button
              onClick={handlePreviewNotification}
              className="pressable px-3 py-1.5 rounded-xl bg-[#C8F558] text-[#0A0A0B] text-xs font-bold flex items-center gap-1.5"
            >
              <Bell className="w-3.5 h-3.5" /> Preview Reminder
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {([
              { id: 'hinglish_funny', label: 'Hinglish Funny' },
              { id: 'strict_coach', label: 'Strict Coach' },
              { id: 'pure_english', label: 'Pure English' },
            ] as { id: ReminderTone; label: string }[]).map((tone) => (
              <button
                key={tone.id}
                onClick={() => updateProfile({ reminderTone: tone.id }, `Tone set to ${tone.label}`)}
                className={`pressable py-2.5 px-3 rounded-xl text-xs font-semibold border ${
                  state.profile.reminderTone === tone.id
                    ? 'bg-[#C8F558]/15 border-[#C8F558]/40 text-[#C8F558]'
                    : 'bg-[#0A0A0B] border-white/[0.08] text-zinc-300'
                }`}
              >
                {tone.label}
              </button>
            ))}
          </div>
        </div>

        {/* Gemini API Key */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-[#38BDF8]" /> Gemini Vision API Key (Stored Locally)
          </label>
          <div className="flex gap-2">
            <input
              type="password"
              value={apiKeyDraft}
              onChange={(e) => setApiKeyDraft(e.target.value)}
              placeholder="Paste key for live food photo scanning"
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-xs text-white outline-none focus:border-[#38BDF8]"
            />
            <button
              onClick={() => updateProfile({ geminiApiKey: apiKeyDraft.trim() }, 'Gemini API key updated')}
              className="pressable px-4 py-2.5 rounded-xl bg-[#38BDF8] text-[#0A0A0B] text-xs font-bold"
            >
              Save
            </button>
          </div>
        </div>

        {/* Data Backup: Export / Import JSON */}
        <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
          <div className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-[#C8F558]" /> Data Backup (JSON)
          </div>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={handleExportData}
              className="pressable flex-1 min-w-[150px] py-2.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#C8F558]" /> Export Data
            </button>
            <button
              onClick={() => importInputRef.current?.click()}
              className="pressable flex-1 min-w-[150px] py-2.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5 text-[#38BDF8]" /> Import Data
            </button>
          </div>
        </div>

        {/* Protected Demo & Destructive Controls */}
        <div className="flex flex-wrap gap-2.5 pt-2 border-t border-white/[0.06]">
          <button
            onClick={() => setConfirmAction('demo')}
            className="pressable flex-1 min-w-[150px] py-2.5 px-4 rounded-xl bg-[#38BDF8]/12 hover:bg-[#38BDF8]/20 border border-[#38BDF8]/30 text-xs font-semibold text-[#38BDF8] flex items-center justify-center gap-1.5"
          >
            <Database className="w-3.5 h-3.5" /> Load Demo Data
          </button>
          <button
            onClick={() => setConfirmAction('onboarding')}
            className="pressable flex-1 min-w-[150px] py-2.5 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#F59E0B]" /> Re-run Onboarding
          </button>
          <button
            onClick={() => setConfirmAction('reset')}
            className="pressable flex-1 min-w-[150px] py-2.5 px-4 rounded-xl bg-[#F43F5E]/12 hover:bg-[#F43F5E]/20 border border-[#F43F5E]/35 text-xs font-semibold text-[#F43F5E] flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" /> Reset All Data
          </button>
        </div>
      </div>

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        open={confirmAction === 'demo'}
        title="Load Sample Demo Data?"
        description="This replaces your current local workouts, meals, and metrics with 90 days of sample history so you can preview charts and heatmaps. Export your data first if you want to keep it."
        confirmLabel="Load Demo Data"
        destructive={false}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          setConfirmAction(null);
          loadDemoData();
        }}
      />
      <ConfirmDialog
        open={confirmAction === 'onboarding'}
        title="Re-run Onboarding?"
        description="You can update your body stats, goal, split, and reminder tone. Your existing workout and meal history will be preserved."
        confirmLabel="Open Onboarding"
        destructive={false}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          setConfirmAction(null);
          reRunOnboardingKeepHistory();
        }}
      />
      <ConfirmDialog
        open={confirmAction === 'reset'}
        title="Reset All Local Data?"
        description="This permanently clears your saved workouts, meals, hydration, steps, and settings from this browser. Export a JSON backup first if you might need this data later."
        confirmLabel="Permanently Reset"
        destructive={true}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          setConfirmAction(null);
          resetAllData();
        }}
      />
      <ConfirmDialog
        open={pendingImport !== null}
        title="Replace Existing Data?"
        description={
          pendingImport
            ? `Replace ${state.workouts.length} workouts and ${state.meals.length} meals with ${pendingImport.workoutCount} workouts and ${pendingImport.mealCount} meals?`
            : ''
        }
        confirmLabel="Replace Data"
        onCancel={() => setPendingImport(null)}
        onConfirm={() => {
          if (!pendingImport) return;
          setPendingImport(null);
          importBackupJson(pendingImport.rawJson);
        }}
      />
    </div>
  );
};
