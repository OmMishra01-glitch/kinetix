import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Circle,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Plus,
  Utensils,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useIronPulse } from '../hooks/useIronPulseStore';
import { formatShortDate, getDayNutritionTotals } from '../services/calculations';
import { DailyHabits } from '../types';

function getHeatColor(score: number): string {
  if (score <= 0) return '#1B1B20';
  if (score === 1) return '#27351B';
  if (score === 2) return '#415E24';
  if (score === 3) return '#6F9E2F';
  if (score === 4) return '#9FD33E';
  return '#C8F558';
}

export const ConsistencyPage: React.FC = () => {
  const { state, habitHistory, streakStats, todaySteps, addSteps } = useIronPulse();
  const [selectedDay, setSelectedDay] = useState<DailyHabits>(
    () => habitHistory[habitHistory.length - 1]
  );

  // Sync selectedDay if today's live metrics update
  const activeDayData = useMemo(() => {
    return habitHistory.find((h) => h.date === selectedDay?.date) ?? habitHistory[habitHistory.length - 1];
  }, [habitHistory, selectedDay]);

  const last14Chart = useMemo(() => {
    return habitHistory.slice(-14).map((h) => {
      const nut = getDayNutritionTotals(state.meals, h.date);
      return {
        date: formatShortDate(h.date),
        steps: h.steps,
        protein: nut.proteinG,
        score: h.score,
      };
    });
  }, [habitHistory, state.meals]);

  // Organize 90 days into columns of 7 days (GitHub-style matrix)
  const columns = useMemo(() => {
    const cols: DailyHabits[][] = [];
    for (let i = 0; i < habitHistory.length; i += 7) {
      cols.push(habitHistory.slice(i, i + 7));
    }
    return cols;
  }, [habitHistory]);

  return (
    <div className="space-y-5 animate-slide-up">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-['Space_Grotesk'] text-2xl sm:text-3xl font-bold tracking-tight">
            Consistency Matrix
          </h1>
          <p className="text-sm text-zinc-400 mt-0.5">
            90-day habit heatmap powered by workouts, protein, calories, steps & water.
          </p>
        </div>

        <button
          onClick={() => addSteps(1000)}
          className="pressable px-3.5 py-2.5 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/35 text-[#F59E0B] text-xs font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Log 1,000 Steps
        </button>
      </header>

      {/* Anti-Fragile "Never Miss Twice" Alert */}
      {streakStats.missedYesterday && (
        <div className="p-4 rounded-2xl bg-[#F59E0B]/10 border border-[#F59E0B]/35 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-[#F59E0B]">Never Miss Twice Alert</div>
            <p className="text-xs text-zinc-200 mt-0.5">
              Yesterday was a recovery/missed day. Hit at least 3 of your 5 habits today (or complete a workout) to keep your momentum anti-fragile!
            </p>
          </div>
        </div>
      )}

      {/* Streak KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="surface-card p-4">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Flame className="w-4 h-4 text-[#C8F558]" /> Current Streak
          </div>
          <div className="font-['Space_Grotesk'] text-3xl font-bold text-[#C8F558] mt-1">
            {streakStats.currentStreak}
            <span className="text-xs font-medium text-zinc-400 ml-1">days</span>
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Award className="w-4 h-4 text-[#38BDF8]" /> Longest Streak
          </div>
          <div className="font-['Space_Grotesk'] text-3xl font-bold text-white mt-1">
            {streakStats.longestStreak}
            <span className="text-xs font-medium text-zinc-400 ml-1">days</span>
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Dumbbell className="w-4 h-4 text-[#F43F5E]" /> Workouts (90d)
          </div>
          <div className="font-['Space_Grotesk'] text-3xl font-bold text-white mt-1">
            {streakStats.totalWorkouts90}
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Footprints className="w-4 h-4 text-[#F59E0B]" /> Avg Habit Score
          </div>
          <div className="font-['Space_Grotesk'] text-3xl font-bold text-white mt-1">
            {streakStats.avgScore30Days}
            <span className="text-xs font-medium text-zinc-400 ml-1">/ 5</span>
          </div>
        </div>
      </div>

      {/* GitHub-Style 90-Day Heatmap */}
      <div className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-['Space_Grotesk'] font-bold text-base text-white">
              90-Day Habit Heatmap
            </h2>
            <p className="text-xs text-zinc-400">Tap any square to inspect that day’s 5 habits</p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-zinc-300">
            <span>Less</span>
            {[0, 1, 2, 3, 4, 5].map((lv) => (
              <span
                key={lv}
                className="w-3 h-3 rounded-[3px]"
                style={{ backgroundColor: getHeatColor(lv) }}
              />
            ))}
            <span>More</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="inline-flex gap-1.5">
            {columns.map((col, colIdx) => (
              <div key={colIdx} className="flex flex-col gap-1.5">
                {col.map((day) => {
                  const isSelected = activeDayData?.date === day.date;
                  return (
                    <button
                      key={day.date}
                      onClick={() => setSelectedDay(day)}
                      title={`${formatShortDate(day.date)}: ${day.score}/5 habits`}
                      className={`w-5 h-5 sm:w-6 sm:h-6 rounded-md transition-transform hover:scale-110 ${
                        isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141417]' : ''
                      }`}
                      style={{ backgroundColor: getHeatColor(day.score) }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Selected Day Drilldown */}
        {activeDayData && (
          <div className="p-4 rounded-2xl bg-[#0A0A0B]/75 border border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-sm text-white">
                {formatShortDate(activeDayData.date)}
              </div>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#C8F558]/15 text-[#C8F558]">
                {activeDayData.score} / 5 Habits Hit
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                { label: 'Workout', hit: activeDayData.workoutDone, icon: Dumbbell },
                { label: 'Protein', hit: activeDayData.proteinHit, icon: Utensils },
                { label: 'Calories', hit: activeDayData.caloriesHit, icon: Flame },
                { label: `${activeDayData.steps.toLocaleString()} steps`, hit: activeDayData.stepsHit, icon: Footprints },
                { label: `${(activeDayData.waterMl / 1000).toFixed(1)}L water`, hit: activeDayData.waterHit, icon: Droplets },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs ${
                      item.hit
                        ? 'bg-[#C8F558]/10 border-[#C8F558]/30 text-white'
                        : 'bg-[#141417] border-white/[0.05] text-zinc-400'
                    }`}
                  >
                    {item.hit ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#C8F558] shrink-0" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <Icon className="w-3 h-3 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 14-Day Steps & Protein Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="surface-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-['Space_Grotesk'] font-bold text-base text-white">14-Day Steps</h3>
              <p className="text-xs text-zinc-400">
                Today: {todaySteps.toLocaleString()} / {state.profile.targets.steps.toLocaleString()}
              </p>
            </div>
            <Footprints className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last14Chart}>
                <XAxis dataKey="date" tick={{ fill: '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={20} interval="preserveStartEnd" />
                <YAxis hide />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    background: '#1E1E24',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 12,
                    fontSize: 12,
                    color: '#fff',
                  }}
                />
                <Bar dataKey="steps" fill="#F59E0B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-['Space_Grotesk'] font-bold text-base text-white">14-Day Protein (g)</h3>
              <p className="text-xs text-zinc-400">
                Target: {state.profile.targets.proteinG}g daily
              </p>
            </div>
            <Utensils className="w-4 h-4 text-[#C8F558]" />
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last14Chart}>
                <XAxis dataKey="date" tick={{ fill: '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={20} interval="preserveStartEnd" />
                <YAxis hide />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    background: '#1E1E24',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 12,
                    fontSize: 12,
                    color: '#fff',
                  }}
                />
                <Bar dataKey="protein" fill="#C8F558" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
