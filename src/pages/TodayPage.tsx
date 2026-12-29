import React, { useMemo, useState } from 'react';
import {
  Activity,
  Camera,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Plus,
  RefreshCw,
  Scale,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useIronPulse } from '../hooks/useIronPulseStore';
import { ProgressRing } from '../components/ProgressRing';
import { getContextualReminder, kgToDisplay } from '../services/calculations';
import { REMINDER_BANK } from '../data/reminders';

export const TodayPage: React.FC = () => {
  const {
    state,
    todayKey,
    todayNutrition,
    todayWaterMl,
    todaySteps,
    readiness,
    streakStats,
    addWater,
    addSteps,
    setActiveTab,
    startWorkout,
    openPlateCalc,
  } = useIronPulse();

  const [reminderSeed, setReminderSeed] = useState(0);
  const { targets, name, reminderTone, weightUnit } = state.profile;

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const contextual = useMemo(() => getContextualReminder(state), [state]);
  const activeReminder = useMemo(() => {
    if (reminderSeed === 0) return contextual.reminder;
    const pool = REMINDER_BANK.filter((r) => r.tone === reminderTone);
    return pool[reminderSeed % pool.length] ?? contextual.reminder;
  }, [contextual.reminder, reminderSeed, reminderTone]);

  const caloriesRemaining = Math.max(0, targets.calories - todayNutrition.calories);
  const proteinPct = Math.min(100, Math.round((todayNutrition.proteinG / targets.proteinG) * 100));
  const waterPct = Math.min(100, Math.round((todayWaterMl / targets.waterMl) * 100));
  const stepsPct = Math.min(100, Math.round((todaySteps / targets.steps) * 100));

  const readinessColorHex =
    readiness.color === 'lime'
      ? '#C8F558'
      : readiness.color === 'cyan'
      ? '#38BDF8'
      : readiness.color === 'amber'
      ? '#F59E0B'
      : readiness.color === 'coral'
      ? '#F43F5E'
      : '#27272E';

  const readinessTextClass = readiness.hasData ? 'text-[#0A0A0B]' : 'text-zinc-200';

  const suggestedRoutine =
    state.routines.find((r) => r.splitType === state.profile.split) ?? state.routines[0];

  const todayMeals = useMemo(
    () => state.meals.filter((m) => m.date === todayKey),
    [state.meals, todayKey]
  );

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Top Bar: Greeting + Dynamic Readiness Badge */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-zinc-400 font-medium">
            <span className="inline-flex items-center gap-1 text-[#C8F558]">
              <Flame className="w-3.5 h-3.5 fill-[#C8F558]" /> {streakStats.currentStreak}-day streak
            </span>
            <span>•</span>
            <span className="capitalize">{state.profile.goal.replace('_', ' ')} phase</span>
          </div>
          <h1 className="font-['Space_Grotesk'] text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            {greeting}, {name}
          </h1>
        </div>

        <button
          onClick={() => setActiveTab('recovery')}
          className="pressable flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#141417] border border-white/[0.08] hover:border-white/[0.18]"
        >
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center font-['Space_Grotesk'] font-bold text-sm ${readinessTextClass}`}
            style={{ backgroundColor: readinessColorHex }}
          >
            {readiness.score !== null ? `${readiness.score}%` : '—'}
          </div>
          <div className="text-left">
            <div className="text-xs uppercase tracking-wider text-zinc-300 font-semibold">
              Readiness
            </div>
            <div className="text-xs font-semibold text-white">{readiness.label}</div>
          </div>
        </button>
      </header>

      {/* Contextual Bilingual Reminder Banner */}
      <div className="surface-card p-4 border-[#C8F558]/20 bg-gradient-to-r from-[#141417] via-[#171A12] to-[#141417] flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#C8F558]/15 text-[#C8F558] flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#C8F558] uppercase tracking-wider">
                {activeReminder.title}
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 capitalize">
                {reminderTone.replace('_', ' ')}
              </span>
            </div>
            <p className="text-sm text-zinc-200 mt-1 leading-relaxed">
              {activeReminder.message}
            </p>
          </div>
        </div>
        <button
          onClick={() => setReminderSeed((s) => s + 1)}
          className="pressable p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white shrink-0"
          aria-label="Refresh coach reminder"
          title="Open notification tone settings"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Quick Actions Row */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <button
          onClick={() => {
            if (state.activeWorkout) setActiveTab('workout');
            else startWorkout(suggestedRoutine);
          }}
          className="pressable p-3.5 sm:p-4 rounded-2xl bg-[#C8F558] text-[#0A0A0B] text-left flex flex-col justify-between gap-3 glow-lime"
        >
          <div className="w-9 h-9 rounded-xl bg-[#0A0A0B]/15 flex items-center justify-center">
            <Dumbbell className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-xs sm:text-sm leading-tight">
              {state.activeWorkout ? 'Resume Workout' : "Start Today's Workout"}
            </div>
            <div className="text-[10px] sm:text-xs opacity-75 mt-0.5 truncate">
              {state.activeWorkout ? state.activeWorkout.routineName : suggestedRoutine.tag}
            </div>
          </div>
        </button>

        <button
          onClick={() => setActiveTab('fuel')}
          className="pressable p-3.5 sm:p-4 rounded-2xl bg-[#141417] border border-white/[0.08] hover:border-[#38BDF8]/40 text-left flex flex-col justify-between gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-xs sm:text-sm text-white leading-tight">Scan Food (AI)</div>
            <div className="text-[10px] sm:text-xs text-zinc-400 mt-0.5">Vision macros</div>
          </div>
        </button>

        <button
          onClick={() => addSteps(1000)}
          className="pressable p-3.5 sm:p-4 rounded-2xl bg-[#141417] border border-white/[0.08] hover:border-[#F59E0B]/40 text-left flex flex-col justify-between gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center">
            <Footprints className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-xs sm:text-sm text-white leading-tight">Log Walk</div>
            <div className="text-[10px] sm:text-xs text-zinc-400 mt-0.5">+1,000 steps</div>
          </div>
        </button>
      </div>

      {/* Main Energy & Macro Ring Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Calories Ring Card */}
        <div className="surface-card p-5 flex items-center justify-between gap-4">
          <div className="space-y-3 flex-1 min-w-0">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                Calories Remaining
              </span>
              <div className="font-['Space_Grotesk'] text-3xl font-bold text-white mt-0.5">
                {caloriesRemaining.toLocaleString()}
                <span className="text-sm font-medium text-zinc-500 ml-1">kcal left</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-[#0A0A0B]/70 border border-white/[0.05]">
                <span className="text-zinc-400">Eaten</span>
                <div className="font-bold text-white mt-0.5 whitespace-nowrap">
                  {todayNutrition.calories.toLocaleString()} kcal
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0A0A0B]/70 border border-white/[0.05]">
                <span className="text-zinc-400">Target</span>
                <div className="font-bold text-[#C8F558] mt-0.5 whitespace-nowrap">
                  {targets.calories.toLocaleString()} kcal
                </div>
              </div>
            </div>
          </div>

          <ProgressRing
            value={todayNutrition.calories}
            max={targets.calories}
            size={116}
            strokeWidth={10}
            color="#C8F558"
          >
            <div className="font-['Space_Grotesk'] text-xl font-bold text-white leading-none">
              {Math.min(100, Math.round((todayNutrition.calories / targets.calories) * 100))}%
            </div>
            <div className="text-[10px] text-zinc-400 mt-1">Fuel</div>
          </ProgressRing>
        </div>

        {/* Protein & Macros Card */}
        <div className="surface-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                Protein Priority
              </span>
              <div className="font-['Space_Grotesk'] text-2xl font-bold text-white mt-0.5">
                {todayNutrition.proteinG}g
                <span className="text-sm font-medium text-zinc-500"> / {targets.proteinG}g</span>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                proteinPct >= 85
                  ? 'bg-[#C8F558]/15 text-[#C8F558]'
                  : 'bg-[#F59E0B]/15 text-[#F59E0B]'
              }`}
            >
              {proteinPct}%
            </span>
          </div>

          <div className="h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#C8F558] transition-all duration-500"
              style={{ width: `${proteinPct}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-zinc-400">Carbs</span>
                <span className="font-semibold text-white">
                  {todayNutrition.carbsG}/{targets.carbsG}g
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#38BDF8] transition-all duration-500"
                  style={{ width: `${Math.min(100, (todayNutrition.carbsG / targets.carbsG) * 100)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-zinc-400">Fats</span>
                <span className="font-semibold text-white">
                  {todayNutrition.fatG}/{targets.fatG}g
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#F43F5E] transition-all duration-500"
                  style={{ width: `${Math.min(100, (todayNutrition.fatG / targets.fatG) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hydration & Steps Interactive Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Water Card */}
        <div className="surface-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center">
                <Droplets className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-zinc-400 font-medium">Hydration</div>
                <div className="font-['Space_Grotesk'] text-xl font-bold text-white">
                  {(todayWaterMl / 1000).toFixed(2)}L
                  <span className="text-xs font-medium text-zinc-500 ml-1">
                    / {(targets.waterMl / 1000).toFixed(1)}L
                  </span>
                </div>
              </div>
            </div>
            <span className="text-xs font-bold text-[#38BDF8]">{waterPct}%</span>
          </div>

          <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#38BDF8] transition-all duration-500"
              style={{ width: `${waterPct}%` }}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => addWater(250)}
              className="pressable flex-1 py-2.5 rounded-xl bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 border border-[#38BDF8]/30 text-[#38BDF8] text-xs font-bold flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> 250ml
            </button>
            <button
              onClick={() => addWater(500)}
              className="pressable flex-1 py-2.5 rounded-xl bg-[#38BDF8] text-[#0A0A0B] text-xs font-bold flex items-center justify-center gap-1 glow-cyan"
            >
              <Plus className="w-3.5 h-3.5" /> 500ml
            </button>
          </div>
        </div>

        {/* Steps Card */}
        <div className="surface-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center">
                <Footprints className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-zinc-400 font-medium">Daily Steps</div>
                <div className="font-['Space_Grotesk'] text-xl font-bold text-white">
                  {todaySteps.toLocaleString()}
                  <span className="text-xs font-medium text-zinc-500 ml-1">
                    / {targets.steps.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
            <span className="text-xs font-bold text-[#F59E0B]">{stepsPct}%</span>
          </div>

          <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#F59E0B] transition-all duration-500"
              style={{ width: `${stepsPct}%` }}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => addSteps(500)}
              className="pressable flex-1 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-white text-xs font-bold flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> 500 steps
            </button>
            <button
              onClick={() => addSteps(2000)}
              className="pressable flex-1 py-2.5 rounded-xl bg-[#F59E0B]/20 hover:bg-[#F59E0B]/30 border border-[#F59E0B]/35 text-[#F59E0B] text-xs font-bold flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> 2k Walk
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Utility Strip: Recent Meals + Plate Calc & Last Session */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="surface-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-['Space_Grotesk'] font-bold text-base text-white">Today's Meals</h2>
            <button
              onClick={() => setActiveTab('fuel')}
              className="text-xs font-semibold text-[#C8F558] flex items-center gap-0.5 hover:underline"
            >
              Log Meal <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {todayMeals.length === 0 ? (
            <p className="text-xs text-zinc-400 py-4 text-center">
              No meals logged today yet. Snap a photo in AI Fuel!
            </p>
          ) : (
            <div className="space-y-2">
              {todayMeals.slice(0, 3).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[#0A0A0B]/70 border border-white/[0.04]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{m.name}</div>
                    <div className="text-[11px] text-zinc-400 capitalize">
                      {m.category.replace('_', ' ')} • {m.proteinG}g protein
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#C8F558] shrink-0 ml-2">
                    {m.calories} kcal
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-['Space_Grotesk'] font-bold text-base text-white">Training Snapshot</h2>
              <button
                onClick={() => openPlateCalc(60)}
                className="pressable text-xs font-semibold text-[#38BDF8] flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#38BDF8]/10 border border-[#38BDF8]/25"
              >
                <Scale className="w-3.5 h-3.5" /> Plate Calc
              </button>
            </div>
            {state.workouts[0] ? (
              <div className="p-3 rounded-xl bg-[#0A0A0B]/70 border border-white/[0.05] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-300">Last Session</span>
                  <span className="text-xs text-[#C8F558] font-semibold">
                    {state.workouts[0].totalSets} sets
                  </span>
                </div>
                <div className="text-sm font-semibold text-white">{state.workouts[0].routineName}</div>
                <div className="text-xs text-zinc-300">
                  Volume:{' '}
                  <span className="text-white font-semibold">
                    {Math.round(kgToDisplay(state.workouts[0].totalVolumeKg, weightUnit)).toLocaleString()} {weightUnit}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#0A0A0B]/70 border border-white/[0.05] text-xs text-zinc-300 text-center">
                No workouts logged yet. Start your first session to track progressive overload!
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-300 pt-1">
            <span className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#38BDF8]" />
              {state.profile.wearableEnabled ? 'Simulated Wearable (Demo)' : 'Manual Check-in Mode'}
            </span>
            <span className="flex items-center gap-1 text-[#C8F558] font-semibold">
              <Zap className="w-3.5 h-3.5" /> {streakStats.totalWorkouts90} sessions / 90d
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
