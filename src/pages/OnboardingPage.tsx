import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  Flame,
  Sparkles,
  Target,
  Watch,
  Zap,
} from 'lucide-react';
import {
  ActivityLevel,
  BiologicalSex,
  FitnessGoal,
  HeightUnit,
  ReminderTone,
  SplitType,
  WeightUnit,
} from '../types';
import { useIronPulse } from '../hooks/useIronPulseStore';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BrandLogo } from '../components/BrandLogo';
import {
  calculateDailyTargets,
  cmToFtIn,
  displayToKg,
  ftInToCm,
  kgToDisplay,
} from '../services/calculations';

const GOALS: { id: FitnessGoal; label: string; desc: string; badge: string }[] = [
  { id: 'hypertrophy', label: 'Hypertrophy', desc: 'Lean surplus (+250 kcal) to maximize muscle growth', badge: 'Build' },
  { id: 'fat_loss', label: 'Fat Loss', desc: 'Targeted deficit (−450 kcal) with high protein retention', badge: 'Cut' },
  { id: 'strength', label: 'Strength', desc: 'Fuel progressive overload & heavy compound lifts', badge: 'Power' },
];

const ACTIVITIES: { id: ActivityLevel; label: string; desc: string }[] = [
  { id: 'sedentary', label: 'Sedentary', desc: 'Desk job, light daily movement' },
  { id: 'light', label: 'Lightly Active', desc: '1–3 workouts / week' },
  { id: 'moderate', label: 'Moderate', desc: '3–5 gym sessions / week' },
  { id: 'active', label: 'Very Active', desc: '5–6 intense sessions / week' },
  { id: 'athlete', label: 'Athlete', desc: 'Two-a-days or heavy physical labor' },
];

const SPLITS: { id: SplitType; label: string; desc: string }[] = [
  { id: 'ppl', label: 'Push / Pull / Legs', desc: '3–6 days/wk • Classic hypertrophy split' },
  { id: 'upper_lower', label: 'Upper / Lower', desc: '4 days/wk • Balanced strength & recovery' },
  { id: 'custom', label: 'Custom Builder', desc: 'Design your own routines anytime' },
];

const TONES: { id: ReminderTone; label: string; sample: string }[] = [
  {
    id: 'hinglish_funny',
    label: 'Hinglish Funny',
    sample: '"Bhai protein kahan hai? Sirf roti-sabzi se biceps nahi banenge!"',
  },
  {
    id: 'strict_coach',
    label: 'Strict Coach',
    sample: '"No excuses. Hit 40g protein in your next meal or waste the session."',
  },
  {
    id: 'pure_english',
    label: 'Pure English',
    sample: '"Your protein is trailing target. A shake or eggs will close the gap."',
  },
];

export const OnboardingPage: React.FC = () => {
  const { completeOnboarding, loadDemoData, state, corruptionWarning } = useIronPulse();
  const [confirmDemoOpen, setConfirmDemoOpen] = useState(false);
  const [step, setStep] = useState(0);

  const [name, setName] = useState(state.profile.name || '');
  const [age, setAge] = useState(state.profile.age || 25);
  const [sex, setSex] = useState<BiologicalSex>(state.profile.sex || 'male');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(state.profile.weightUnit || 'kg');
  const [weightInput, setWeightInput] = useState(
    Math.round(kgToDisplay(state.profile.weightKg || 70, state.profile.weightUnit || 'kg') * 10) / 10
  );
  const [heightUnit, setHeightUnit] = useState<HeightUnit>(state.profile.heightUnit || 'cm');
  const [heightCm, setHeightCm] = useState(state.profile.heightCm || 175);
  const [goal, setGoal] = useState<FitnessGoal>(state.profile.goal || 'hypertrophy');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(state.profile.activityLevel || 'moderate');
  const [split, setSplit] = useState<SplitType>(state.profile.split || 'ppl');
  const [reminderTone, setReminderTone] = useState<ReminderTone>(state.profile.reminderTone || 'hinglish_funny');
  const [wearableEnabled, setWearableEnabled] = useState(Boolean(state.profile.wearableEnabled));

  const weightKg = useMemo(() => displayToKg(weightInput, weightUnit), [weightInput, weightUnit]);
  const ftIn = useMemo(() => cmToFtIn(heightCm), [heightCm]);

  const previewTargets = useMemo(
    () =>
      calculateDailyTargets({
        weightKg: Math.max(35, weightKg),
        heightCm: Math.max(120, heightCm),
        age: Math.max(14, age),
        sex,
        goal,
        activityLevel,
      }),
    [weightKg, heightCm, age, sex, goal, activityLevel]
  );

  const switchWeightUnit = (next: WeightUnit) => {
    if (next === weightUnit) return;
    setWeightInput(Math.round(kgToDisplay(displayToKg(weightInput, weightUnit), next) * 10) / 10);
    setWeightUnit(next);
  };

  const handleFinish = () => {
    completeOnboarding({
      name: name.trim() || 'Athlete',
      age: Math.max(14, Math.min(90, age)),
      sex,
      weightKg: Math.max(35, Math.min(220, weightKg)),
      weightUnit,
      heightCm: Math.max(120, Math.min(230, heightCm)),
      heightUnit,
      goal,
      activityLevel,
      split,
      reminderTone,
      wearableEnabled,
      defaultRestSec: 90,
    });
  };

  const totalSteps = 3;

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#F4F4F6] flex flex-col justify-between p-4 sm:p-8">
      {/* Header */}
      <div className="max-w-xl w-full mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={40} className="shrink-0 glow-lime" />
            <div>
              <div className="font-['Space_Grotesk'] font-bold text-lg leading-none">
                Kinetix
              </div>
              <div className="text-xs text-zinc-400 mt-1">Dynamic Target Calibration</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={Boolean(corruptionWarning && corruptionWarning.toLowerCase().includes('paused'))}
              onClick={() => {
                const hasData =
                  Boolean(state.activeWorkout) ||
                  state.workouts.length > 0 ||
                  state.meals.length > 0 ||
                  Object.keys(state.waterByDate ?? {}).length > 0 ||
                  Object.keys(state.stepsByDate ?? {}).length > 0 ||
                  Object.keys(state.manualCheckInByDate ?? {}).length > 0 ||
                  Object.keys(state.wearableByDate ?? {}).length > 0 ||
                  (state.routines ?? []).some((r) => r.id.startsWith('custom_'));
                if (hasData) setConfirmDemoOpen(true);
                else loadDemoData();
              }}
              className="pressable px-3 py-1.5 rounded-xl bg-[#141417] border border-white/[0.1] hover:border-[#38BDF8]/50 text-xs font-semibold text-[#38BDF8]"
            >
              Load Demo Data
            </button>
            <span className="text-xs font-semibold text-zinc-300">
              {step + 1}/{totalSteps}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="grid grid-cols-3 gap-2 mb-8">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i <= step ? 'bg-[#C8F558]' : 'bg-white/[0.08]'
              }`}
            />
          ))}
        </div>

        {/* Step 0: Profile & Body Metrics */}
        {step === 0 && (
          <div className="space-y-5 animate-slide-up">
            <div>
              <h1 className="font-['Space_Grotesk'] text-2xl sm:text-3xl font-bold tracking-tight">
                Build your athlete profile
              </h1>
              <p className="text-sm text-zinc-400 mt-1.5">
                We’ll use the Mifflin-St Jeor equation to calculate your exact calories, macros, water, and steps.
              </p>
            </div>

            <div className="surface-card p-5 space-y-4">
              <div>
                <label className="text-xs font-medium text-zinc-400">First Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full mt-1.5 px-4 py-3 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-white outline-none focus:border-[#C8F558] transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-zinc-400">Age</label>
                  <input
                    type="number"
                    min={14}
                    max={90}
                    value={age}
                    onChange={(e) => {
                      const value = e.currentTarget.valueAsNumber;
                      if (Number.isFinite(value) && value >= 14 && value <= 90) setAge(value);
                    }}
                    className="w-full mt-1.5 px-4 py-3 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-white font-semibold outline-none focus:border-[#C8F558]"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-zinc-400">Biological Sex</label>
                  <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                    {(['male', 'female'] as BiologicalSex[]).map((s) => (
                      <button
                        key={s}
                        onClick={() => setSex(s)}
                        className={`pressable py-3 rounded-xl text-sm font-semibold capitalize border ${
                          sex === s
                            ? 'bg-[#C8F558]/15 border-[#C8F558]/40 text-[#C8F558]'
                            : 'bg-[#0A0A0B] border-white/[0.08] text-zinc-400'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Weight */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-400">Current Weight</label>
                  <div className="flex rounded-lg bg-[#0A0A0B] p-0.5 border border-white/[0.06]">
                    {(['kg', 'lb'] as WeightUnit[]).map((u) => (
                      <button
                        key={u}
                        onClick={() => switchWeightUnit(u)}
                        className={`px-2.5 py-0.5 rounded-md text-xs font-semibold uppercase ${
                          weightUnit === u ? 'bg-[#C8F558] text-[#0A0A0B]' : 'text-zinc-400'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min={0.1}
                  step={0.5}
                  value={weightInput}
                  onChange={(e) => {
                    const value = e.currentTarget.valueAsNumber;
                    if (Number.isFinite(value) && value > 0) setWeightInput(value);
                  }}
                  className="w-full mt-1.5 px-4 py-3 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-white font-semibold outline-none focus:border-[#C8F558]"
                />
              </div>

              {/* Height */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-400">Height</label>
                  <div className="flex rounded-lg bg-[#0A0A0B] p-0.5 border border-white/[0.06]">
                    {(['cm', 'ft'] as HeightUnit[]).map((u) => (
                      <button
                        key={u}
                        onClick={() => setHeightUnit(u)}
                        className={`px-2.5 py-0.5 rounded-md text-xs font-semibold uppercase ${
                          heightUnit === u ? 'bg-[#C8F558] text-[#0A0A0B]' : 'text-zinc-400'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
                {heightUnit === 'cm' ? (
                  <input
                    type="number"
                    min={120}
                    max={230}
                    value={heightCm}
                    onChange={(e) => {
                      const value = e.currentTarget.valueAsNumber;
                      if (Number.isFinite(value) && value >= 120 && value <= 230) {
                        setHeightCm(value);
                      }
                    }}
                    className="w-full mt-1.5 px-4 py-3 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-white font-semibold outline-none focus:border-[#C8F558]"
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-3 mt-1.5">
                    <div className="relative">
                      <input
                        type="number"
                        min={4}
                        max={7}
                        value={ftIn.feet}
                        onChange={(e) => {
                          const value = e.currentTarget.valueAsNumber;
                          if (Number.isFinite(value) && value >= 4 && value <= 7) {
                            setHeightCm(ftInToCm(value, ftIn.inches));
                          }
                        }}
                        className="w-full px-4 py-3 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-white font-semibold outline-none focus:border-[#C8F558]"
                      />
                      <span className="absolute right-3 top-3.5 text-xs text-zinc-500">ft</span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={11}
                        value={ftIn.inches}
                        onChange={(e) => {
                          const value = e.currentTarget.valueAsNumber;
                          if (Number.isFinite(value) && value >= 0 && value <= 11) {
                            setHeightCm(ftInToCm(ftIn.feet, value));
                          }
                        }}
                        className="w-full px-4 py-3 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-white font-semibold outline-none focus:border-[#C8F558]"
                      />
                      <span className="absolute right-3 top-3.5 text-xs text-zinc-500">in</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 1: Goal & Activity */}
        {step === 1 && (
          <div className="space-y-5 animate-slide-up">
            <div>
              <h1 className="font-['Space_Grotesk'] text-2xl sm:text-3xl font-bold tracking-tight">
                Goal & training cadence
              </h1>
              <p className="text-sm text-zinc-400 mt-1.5">
                Pick your current phase so macros and step targets adapt automatically.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs uppercase tracking-wider text-zinc-400 font-semibold flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#C8F558]" /> Primary Goal
              </div>
              {GOALS.map((g) => (
                <button
                  key={g.id}
                  onClick={() => setGoal(g.id)}
                  className={`pressable w-full text-left p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                    goal === g.id
                      ? 'bg-[#C8F558]/10 border-[#C8F558]/40'
                      : 'bg-[#141417] border-white/[0.06] hover:border-white/[0.14]'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-white flex items-center gap-2">
                      {g.label}
                      <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/[0.08] text-zinc-300">
                        {g.badge}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">{g.desc}</p>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                      goal === g.id ? 'bg-[#C8F558] text-[#0A0A0B]' : 'border border-zinc-600'
                    }`}
                  >
                    {goal === g.id && <Check className="w-4 h-4 stroke-[3]" />}
                  </div>
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <div className="text-xs uppercase tracking-wider text-zinc-400 font-semibold flex items-center gap-1.5 pt-2">
                <Flame className="w-3.5 h-3.5 text-[#F59E0B]" /> Activity Level
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ACTIVITIES.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setActivityLevel(a.id)}
                    className={`pressable text-left p-3.5 rounded-2xl border ${
                      activityLevel === a.id
                        ? 'bg-[#38BDF8]/12 border-[#38BDF8]/40 text-white'
                        : 'bg-[#141417] border-white/[0.06] text-zinc-300'
                    }`}
                  >
                    <div className="text-sm font-semibold">{a.label}</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">{a.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Live Computed Targets Preview */}
            <div className="surface-card p-4 border-[#C8F558]/20">
              <div className="text-[11px] uppercase tracking-wider text-[#C8F558] font-semibold mb-2.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Live Target Preview (BMR {previewTargets.bmr} • TDEE {previewTargets.tdee})
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-[#0A0A0B]">
                  <div className="font-['Space_Grotesk'] font-bold text-base text-white">{previewTargets.calories}</div>
                  <div className="text-[10px] text-zinc-400">kcal</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#0A0A0B]">
                  <div className="font-['Space_Grotesk'] font-bold text-base text-[#C8F558]">{previewTargets.proteinG}g</div>
                  <div className="text-[10px] text-zinc-400">Protein</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#0A0A0B]">
                  <div className="font-['Space_Grotesk'] font-bold text-base text-[#38BDF8]">{(previewTargets.waterMl / 1000).toFixed(1)}L</div>
                  <div className="text-[10px] text-zinc-400">Water</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#0A0A0B]">
                  <div className="font-['Space_Grotesk'] font-bold text-base text-[#F59E0B]">{(previewTargets.steps / 1000).toFixed(1)}k</div>
                  <div className="text-[10px] text-zinc-400">Steps</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Split, Coach Tone & Watch */}
        {step === 2 && (
          <div className="space-y-5 animate-slide-up">
            <div>
              <h1 className="font-['Space_Grotesk'] text-2xl sm:text-3xl font-bold tracking-tight">
                Personalize your coach
              </h1>
              <p className="text-sm text-zinc-400 mt-1.5">
                Choose your workout split, reminder personality, and whether you use a smartwatch.
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs uppercase tracking-wider text-zinc-400 font-semibold flex items-center gap-1.5">
                <Dumbbell className="w-3.5 h-3.5 text-[#C8F558]" /> Workout Split
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {SPLITS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSplit(s.id)}
                    className={`pressable text-left p-3.5 rounded-2xl border ${
                      split === s.id
                        ? 'bg-[#C8F558]/12 border-[#C8F558]/40'
                        : 'bg-[#141417] border-white/[0.06]'
                    }`}
                  >
                    <div className="text-sm font-semibold text-white">{s.label}</div>
                    <div className="text-[11px] text-zinc-400 mt-1">{s.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs uppercase tracking-wider text-zinc-400 font-semibold">
                Reminder Style
              </div>
              {TONES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setReminderTone(t.id)}
                  className={`pressable w-full text-left p-4 rounded-2xl border ${
                    reminderTone === t.id
                      ? 'bg-[#C8F558]/10 border-[#C8F558]/40'
                      : 'bg-[#141417] border-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white text-sm">{t.label}</span>
                    {reminderTone === t.id && <Check className="w-4 h-4 text-[#C8F558]" />}
                  </div>
                  <p className="text-xs text-zinc-400 italic mt-1">{t.sample}</p>
                </button>
              ))}
            </div>

            <button
              onClick={() => setWearableEnabled((w) => !w)}
              className={`pressable w-full p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                wearableEnabled
                  ? 'bg-[#38BDF8]/10 border-[#38BDF8]/40'
                  : 'bg-[#141417] border-white/[0.06]'
              }`}
            >
              <div className="flex items-center gap-3 text-left">
                <div className="w-10 h-10 rounded-xl bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center">
                  <Watch className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">Simulated Wearable Mode (Demo)</div>
                  <div className="text-xs text-zinc-300">
                    {wearableEnabled
                      ? 'Demo vitals enabled — web apps cannot read Apple HealthKit directly'
                      : 'Off (Recommended) — use honest Manual Recovery Check-in'}
                  </div>
                </div>
              </div>
              <div
                className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                  wearableEnabled ? 'bg-[#38BDF8]' : 'bg-zinc-700'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform ${
                    wearableEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </button>
          </div>
        )}
      </div>

      {/* Footer Nav Buttons */}
      <div className="max-w-xl w-full mx-auto pt-8 flex items-center gap-3">
        {step > 0 && (
          <button
            onClick={() => setStep((s) => s - 1)}
            className="pressable px-5 py-3.5 rounded-2xl bg-[#141417] border border-white/[0.08] text-white font-semibold flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
        )}
        {step < totalSteps - 1 ? (
          <button
            onClick={() => setStep((s) => s + 1)}
            className="pressable flex-1 py-3.5 rounded-2xl bg-[#C8F558] text-[#0A0A0B] font-bold flex items-center justify-center gap-2 glow-lime"
          >
            Continue <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={handleFinish}
            className="pressable flex-1 py-3.5 rounded-2xl bg-[#C8F558] text-[#0A0A0B] font-bold flex items-center justify-center gap-2 glow-lime"
          >
            Launch Kinetix <Zap className="w-4 h-4 fill-[#0A0A0B]" />
          </button>
        )}
      </div>
      <ConfirmDialog
        open={confirmDemoOpen}
        title="Replace your data with demo data?"
        description="Loading demo data will overwrite your current workouts, meals, and logs."
        confirmLabel="Load Demo Data"
        onConfirm={() => {
          loadDemoData();
          setConfirmDemoOpen(false);
        }}
        onCancel={() => setConfirmDemoOpen(false)}
      />
    </div>
  );
};
