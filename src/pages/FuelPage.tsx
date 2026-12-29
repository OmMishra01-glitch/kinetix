import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Droplet,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Utensils,
  X,
} from 'lucide-react';
import { useIronPulse } from '../hooks/useIronPulseStore';
import { MealCategory, OilLevel, ScannedFoodItem } from '../types';
import {
  analyzeFoodImage,
  FoodScanError,
  getConfiguredGeminiModel,
  runDemoFoodScan,
} from '../services/aiFoodScanner';
import { computeAdjustedMacros, OIL_FAT_DELTA_G } from '../services/calculations';
import { QUICK_MEAL_PRESETS } from '../data/sampleMeals';

const CATEGORIES: { id: MealCategory; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'post_workout', label: 'Post-Workout' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
];

const OIL_OPTIONS: { id: OilLevel; label: string; desc: string }[] = [
  { id: 'low', label: 'Low Oil', desc: `${OIL_FAT_DELTA_G.low}g fat (${OIL_FAT_DELTA_G.low * 9} kcal)` },
  { id: 'normal', label: 'Normal', desc: 'Baseline (+0g)' },
  { id: 'heavy', label: 'Restaurant-Heavy', desc: `+${OIL_FAT_DELTA_G.heavy}g oil (+${OIL_FAT_DELTA_G.heavy * 9} kcal)` },
];

const setNonNegativeInput = (
  value: string,
  setValue: React.Dispatch<React.SetStateAction<string>>
) => {
  if (value === '') {
    setValue('');
    return;
  }
  const numericValue = Number(value);
  if (Number.isFinite(numericValue) && numericValue >= 0) setValue(value);
};

export const FuelPage: React.FC = () => {
  const { state, todayKey, todayNutrition, logMeal, deleteMeal, showToast, setActiveTab } =
    useIronPulse();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [hint, setHint] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [detectedName, setDetectedName] = useState('');
  const [detectedItems, setDetectedItems] = useState<ScannedFoodItem[]>([]);
  const [scanSource, setScanSource] = useState<'gemini_live' | 'demo_simulator' | 'manual'>('manual');
  const [scanSourceNote, setScanSourceNote] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [category, setCategory] = useState<MealCategory>('lunch');
  const [portionMultiplier, setPortionMultiplier] = useState(1.0);
  const [oilLevel, setOilLevel] = useState<OilLevel>('normal');

  // Manual Meal Entry form state
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [manualProtein, setManualProtein] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualFat, setManualFat] = useState('');
  const [manualCategory, setManualCategory] = useState<MealCategory>('lunch');

  const activeModel = getConfiguredGeminiModel();

  const adjusted = useMemo(
    () => computeAdjustedMacros(detectedItems, portionMultiplier, oilLevel),
    [detectedItems, portionMultiplier, oilLevel]
  );

  const runLiveScan = async (file: File) => {
    setScanning(true);
    setScanError(null);
    setScanSourceNote('');
    setPreviewUrl(URL.createObjectURL(file));

    try {
      const result = await analyzeFoodImage({
        file,
        hint,
        apiKey: state.profile.geminiApiKey,
      });
      setDetectedName(result.mealName);
      setDetectedItems(result.items);
      setCategory(result.suggestedCategory);
      setPortionMultiplier(1.0);
      setOilLevel('normal');
      setScanSource(result.source);
      setScanSourceNote(result.note);
      setEditingIdx(null);
      showToast('Meal scanned live — verify items before logging.', 'success');
    } catch (err) {
      const message =
        err instanceof FoodScanError
          ? err.message
          : 'Live AI food scan failed. Please retry or log the meal manually.';
      setScanError(message);
      setDetectedItems([]);
      setScanSourceNote('');
      showToast('Live scan failed — check error notice above.', 'error');
    } finally {
      setScanning(false);
    }
  };

  const handleDemoScan = async () => {
    setScanning(true);
    setScanError(null);
    setPreviewUrl(null);
    try {
      const result = await runDemoFoodScan(hint);
      setDetectedName(result.mealName);
      setDetectedItems(result.items);
      setCategory(result.suggestedCategory);
      setPortionMultiplier(1.0);
      setOilLevel('normal');
      setScanSource('demo_simulator');
      setScanSourceNote(result.note);
      setEditingIdx(null);
      showToast('Demo sample loaded — not a live AI scan.', 'info');
    } finally {
      setScanning(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void runLiveScan(file);
    }
    e.target.value = '';
  };

  const updateDetectedItem = (
    idx: number,
    patch: Partial<ScannedFoodItem>
  ) => {
    setDetectedItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const removeDetectedItem = (idx: number) => {
    setDetectedItems((prev) => prev.filter((_, i) => i !== idx));
    if (editingIdx === idx) setEditingIdx(null);
  };

  const addBlankDetectedItem = () => {
    const nextIdx = detectedItems.length;
    setDetectedItems((prev) => [
      ...prev,
      {
        item: 'New Item',
        estimated_weight_g: 100,
        katori_or_unit: '1 serving',
        calories: 150,
        protein_g: 10,
        carbs_g: 15,
        fat_g: 5,
        confidence: 1,
      },
    ]);
    setEditingIdx(nextIdx);
  };

  const handleLogDetectedMeal = () => {
    if (detectedItems.length === 0) return;
    logMeal({
      name: detectedName.trim() || 'Logged Meal',
      category,
      items: detectedItems,
      portionMultiplier,
      oilLevel,
      calories: adjusted.calories,
      proteinG: adjusted.proteinG,
      carbsG: adjusted.carbsG,
      fatG: adjusted.fatG,
      source: scanSource === 'gemini_live' ? 'ai_scan' : scanSource === 'manual' ? 'manual' : 'quick_add',
    });
    setDetectedItems([]);
    setDetectedName('');
    setPreviewUrl(null);
    setHint('');
    setScanSourceNote('');
    setEditingIdx(null);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const values = [manualCalories, manualProtein, manualCarbs, manualFat].map((value) =>
      value.trim() === '' ? 0 : Number(value)
    );
    if (values.some((value) => !Number.isFinite(value) || value < 0)) {
      showToast('Enter zero or a positive number for each nutrition field.', 'warning');
      return;
    }
    const [rawKcal, rawProtein, rawCarbs, rawFat] = values;
    const kcal = Math.round(rawKcal);
    const p = Math.round(rawProtein);
    const c = Math.round(rawCarbs);
    const f = Math.round(rawFat);
    const title = manualName.trim() || 'Custom Meal';

    if (kcal === 0 && p === 0 && c === 0 && f === 0) {
      showToast('Enter calories or macros before logging.', 'warning');
      return;
    }

    const computedKcal = kcal > 0 ? kcal : p * 4 + c * 4 + f * 9;

    logMeal({
      name: title,
      category: manualCategory,
      items: [
        {
          item: title,
          estimated_weight_g: 100,
          katori_or_unit: '1 serving',
          calories: computedKcal,
          protein_g: p,
          carbs_g: c,
          fat_g: f,
          confidence: 1,
        },
      ],
      portionMultiplier: 1,
      oilLevel: 'normal',
      calories: computedKcal,
      proteinG: p,
      carbsG: c,
      fatG: f,
      source: 'manual',
    });

    setManualName('');
    setManualCalories('');
    setManualProtein('');
    setManualCarbs('');
    setManualFat('');
    setShowManualForm(false);
  };

  const loadPreset = (presetIdx: number) => {
    const p = QUICK_MEAL_PRESETS[presetIdx];
    setScanError(null);
    setDetectedName(p.name);
    setDetectedItems(p.items.map((i) => ({ ...i })));
    setCategory(p.category);
    setPortionMultiplier(1.0);
    setOilLevel('normal');
    setPreviewUrl(null);
    setScanSource('manual');
    setEditingIdx(null);
    setScanSourceNote('Loaded meal preset — edit items, portion, or oil before logging.');
  };

  const todayMeals = useMemo(
    () => state.meals.filter((m) => m.date === todayKey),
    [state.meals, todayKey]
  );
  const { targets } = state.profile;

  return (
    <div className="space-y-5 animate-slide-up">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-['Space_Grotesk'] text-2xl sm:text-3xl font-bold tracking-tight">
            AI Fuel & Scanner
          </h1>
          <p className="text-sm text-zinc-300 mt-0.5">
            Live Gemini Vision ({activeModel}), demo presets, or direct manual entry.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3.5 py-2 rounded-2xl bg-[#141417] border border-white/[0.08] flex items-center gap-3 text-xs">
            <span>
              <strong className="text-white">{todayNutrition.calories}</strong>
              <span className="text-zinc-400"> / {targets.calories} kcal</span>
            </span>
            <span className="w-px h-3.5 bg-white/[0.1]" />
            <span>
              <strong className="text-[#C8F558]">{todayNutrition.proteinG}g</strong>
              <span className="text-zinc-400"> / {targets.proteinG}g P</span>
            </span>
          </div>
          <button
            onClick={() => setShowManualForm((v) => !v)}
            className="pressable px-3.5 py-2 rounded-xl bg-[#C8F558] text-[#0A0A0B] text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Manual Entry
          </button>
        </div>
      </header>

      {/* Manual Meal Entry Form */}
      {showManualForm && (
        <form
          onSubmit={handleManualSubmit}
          className="surface-card p-5 border-[#C8F558]/30 space-y-4 animate-slide-up"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-['Space_Grotesk'] font-bold text-base text-white">
              Add Meal Manually
            </h2>
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              aria-label="Close manual entry"
              className="text-zinc-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="Meal name (e.g., Paneer Bhurji & 2 Rotis)"
              className="px-3.5 py-2.5 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-sm text-white outline-none focus:border-[#C8F558]"
            />
            <select
              value={manualCategory}
              onChange={(e) => setManualCategory(e.target.value as MealCategory)}
              className="px-3.5 py-2.5 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-sm text-white outline-none focus:border-[#C8F558]"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="space-y-1 text-xs text-zinc-300">
              Calories (kcal)
              <input
                type="number"
                min={0}
                value={manualCalories}
                onChange={(e) => setNonNegativeInput(e.target.value, setManualCalories)}
                placeholder="Auto from macros"
                className="w-full px-3 py-2 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-sm text-white outline-none focus:border-[#C8F558]"
              />
            </label>
            <label className="space-y-1 text-xs text-zinc-300">
              Protein (g)
              <input
                type="number"
                min={0}
                value={manualProtein}
                onChange={(e) => setNonNegativeInput(e.target.value, setManualProtein)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-sm text-white outline-none focus:border-[#C8F558]"
              />
            </label>
            <label className="space-y-1 text-xs text-zinc-300">
              Carbs (g)
              <input
                type="number"
                min={0}
                value={manualCarbs}
                onChange={(e) => setNonNegativeInput(e.target.value, setManualCarbs)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-sm text-white outline-none focus:border-[#C8F558]"
              />
            </label>
            <label className="space-y-1 text-xs text-zinc-300">
              Fat (g)
              <input
                type="number"
                min={0}
                value={manualFat}
                onChange={(e) => setNonNegativeInput(e.target.value, setManualFat)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-sm text-white outline-none focus:border-[#C8F558]"
              />
            </label>
          </div>

          <button
            type="submit"
            className="pressable w-full py-3 rounded-xl bg-[#C8F558] text-[#0A0A0B] text-sm font-bold"
          >
            Log Manual Meal
          </button>
        </form>
      )}

      {/* AI Vision Scan Box */}
      <div className="surface-card p-5 space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Clear Honest Error Banner (never silent fallback) */}
        {scanError && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-[#F43F5E]/12 border border-[#F43F5E]/40 flex items-start gap-3"
          >
            <AlertCircle className="w-5 h-5 text-[#F43F5E] shrink-0 mt-0.5" />
            <div className="text-xs text-zinc-100 leading-relaxed flex-1">
              <strong className="text-[#F43F5E] block mb-0.5">Live AI Scan Failed</strong>
              {scanError}
              <div className="flex flex-wrap gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('recovery')}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white font-semibold"
                >
                  Open API Settings
                </button>
                <button
                  type="button"
                  onClick={() => setShowManualForm(true)}
                  className="px-2.5 py-1 rounded-lg bg-[#C8F558]/15 text-[#C8F558] font-semibold"
                >
                  Enter Manually
                </button>
              </div>
            </div>
          </div>
        )}

        <div
          onClick={() => !scanning && fileInputRef.current?.click()}
          className={`relative rounded-2xl border-2 border-dashed transition-all cursor-pointer overflow-hidden ${
            scanning
              ? 'border-[#C8F558]/70 bg-[#C8F558]/5'
              : 'border-white/[0.14] hover:border-[#38BDF8]/60 bg-[#0A0A0B]/70'
          } p-6 sm:p-8 flex flex-col items-center justify-center text-center min-h-[180px]`}
        >
          {scanning && (
            <div className="absolute inset-x-0 h-1 bg-[#C8F558] shadow-[0_0_20px_#C8F558] animate-scan-beam pointer-events-none" />
          )}

          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Meal preview"
              className="w-36 h-36 object-cover rounded-2xl border border-white/[0.1] mb-3"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center mb-3">
              <Camera className="w-7 h-7" />
            </div>
          )}

          <div className="font-['Space_Grotesk'] font-bold text-base sm:text-lg text-white">
            {scanning ? 'Analyzing meal...' : 'Snap or Upload Meal Photo'}
          </div>
          <p className="text-xs text-zinc-300 mt-1 max-w-md">
            Uses live Gemini Vision ({activeModel}) when your API key is configured.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              disabled={scanning}
              className="pressable px-4 py-2 rounded-xl bg-[#38BDF8] text-[#0A0A0B] text-xs font-bold flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" /> Scan Photo (Live)
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void handleDemoScan();
              }}
              disabled={scanning}
              className="pressable px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-zinc-200 hover:border-[#C8F558]/40 text-xs font-bold flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C8F558]" /> Try Demo Scan
            </button>
          </div>
        </div>

        {/* Optional Hint Input */}
        <input
          type="text"
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          placeholder="Optional note for AI or demo match (e.g., 'chicken rice', 'dal roti', 'eggs toast')"
          className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A0B] border border-white/[0.08] text-sm text-white outline-none focus:border-[#38BDF8]"
        />

        {/* Status Note */}
        <div className="text-xs text-zinc-300 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#C8F558]" />
          {state.profile.geminiApiKey
            ? `Gemini Vision key set — model: ${activeModel}.`
            : `No Gemini API key set — real photo scans require a key in Recovery & Settings. Use "Try Demo Scan" or Manual Entry to test.`}
        </div>
      </div>

      {/* Micro-Adjustment & Inline Edit Review Panel */}
      {detectedItems.length > 0 && (
        <div className="surface-card p-5 border-[#C8F558]/30 space-y-5 animate-slide-up">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex-1 min-w-[200px]">
              <span
                className={`text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                  scanSource === 'gemini_live'
                    ? 'bg-[#C8F558]/15 text-[#C8F558]'
                    : scanSource === 'demo_simulator'
                    ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                    : 'bg-[#38BDF8]/15 text-[#38BDF8]'
                }`}
              >
                {scanSource === 'gemini_live'
                  ? 'Live Gemini Scan'
                  : scanSource === 'demo_simulator'
                  ? 'Demo Sample (Simulated)'
                  : 'Preset / Editable'}
              </span>
              <input
                type="text"
                value={detectedName}
                onChange={(e) => setDetectedName(e.target.value)}
                aria-label="Meal title"
                className="w-full mt-2 bg-transparent font-['Space_Grotesk'] font-bold text-xl text-white outline-none border-b border-transparent focus:border-[#C8F558]"
              />
              {scanSourceNote && <p className="text-xs text-zinc-300 mt-1">{scanSourceNote}</p>}
            </div>

            <div className="text-right">
              <div className="font-['Space_Grotesk'] text-2xl font-bold text-[#C8F558]">
                {adjusted.calories} kcal
              </div>
              <div className="text-xs text-zinc-200 font-medium">
                {adjusted.proteinG}g P • {adjusted.carbsG}g C • {adjusted.fatG}g F
              </div>
              {adjusted.addedOilG !== 0 && (
                <div className="text-xs text-[#F59E0B] font-semibold mt-0.5">
                  Oil delta: {adjusted.addedOilG > 0 ? '+' : ''}
                  {adjusted.addedOilG}g fat ({adjusted.addedOilCalories > 0 ? '+' : ''}
                  {adjusted.addedOilCalories} kcal)
                </div>
              )}
            </div>
          </div>

          {/* Editable Item Breakdown */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span className="font-semibold uppercase tracking-wider">Detected Items</span>
              <button
                type="button"
                onClick={addBlankDetectedItem}
                className="text-[#C8F558] font-semibold flex items-center gap-1 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item
              </button>
            </div>

            {detectedItems.map((it, idx) => {
              const isEditing = editingIdx === idx;
              return (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[#0A0A0B]/75 border border-white/[0.06] space-y-2"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={it.item}
                          onChange={(e) => updateDetectedItem(idx, { item: e.target.value })}
                          placeholder="Item name"
                          className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-[#141417] border border-white/[0.1] text-xs text-white"
                        />
                        <input
                          type="text"
                          value={it.katori_or_unit}
                          onChange={(e) => updateDetectedItem(idx, { katori_or_unit: e.target.value })}
                          placeholder="Unit (e.g. 1 katori)"
                          className="px-2.5 py-1.5 rounded-lg bg-[#141417] border border-white/[0.1] text-xs text-white"
                        />
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        <label className="text-xs text-zinc-400">
                          kcal
                          <input
                            type="number"
                            min={0}
                            value={it.calories}
                            onChange={(e) => {
                              const value = e.currentTarget.valueAsNumber;
                              if (Number.isFinite(value) && value >= 0) {
                                updateDetectedItem(idx, { calories: value });
                              }
                            }}
                            className="w-full mt-0.5 px-2 py-1 rounded-lg bg-[#141417] border border-white/[0.1] text-xs text-white"
                          />
                        </label>
                        <label className="text-xs text-zinc-400">
                          P (g)
                          <input
                            type="number"
                            min={0}
                            value={it.protein_g}
                            onChange={(e) => {
                              const value = e.currentTarget.valueAsNumber;
                              if (Number.isFinite(value) && value >= 0) {
                                updateDetectedItem(idx, { protein_g: value });
                              }
                            }}
                            className="w-full mt-0.5 px-2 py-1 rounded-lg bg-[#141417] border border-white/[0.1] text-xs text-white"
                          />
                        </label>
                        <label className="text-xs text-zinc-400">
                          C (g)
                          <input
                            type="number"
                            min={0}
                            value={it.carbs_g}
                            onChange={(e) => {
                              const value = e.currentTarget.valueAsNumber;
                              if (Number.isFinite(value) && value >= 0) {
                                updateDetectedItem(idx, { carbs_g: value });
                              }
                            }}
                            className="w-full mt-0.5 px-2 py-1 rounded-lg bg-[#141417] border border-white/[0.1] text-xs text-white"
                          />
                        </label>
                        <label className="text-xs text-zinc-400">
                          F (g)
                          <input
                            type="number"
                            min={0}
                            value={it.fat_g}
                            onChange={(e) => {
                              const value = e.currentTarget.valueAsNumber;
                              if (Number.isFinite(value) && value >= 0) {
                                updateDetectedItem(idx, { fat_g: value });
                              }
                            }}
                            className="w-full mt-0.5 px-2 py-1 rounded-lg bg-[#141417] border border-white/[0.1] text-xs text-white"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setEditingIdx(null)}
                          className="px-3 py-1 rounded-lg bg-[#C8F558] text-[#0A0A0B] text-xs font-bold"
                        >
                          Done Editing
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-white">{it.item}</div>
                        <div className="text-xs text-zinc-300">
                          {it.katori_or_unit} • ~{Math.round(it.estimated_weight_g * portionMultiplier)}g
                          {scanSource === 'gemini_live' && (
                            <span className="text-[#38BDF8] ml-1.5">
                              {Math.round(it.confidence * 100)}% conf
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div className="text-xs font-semibold text-zinc-200">
                          {Math.round(it.calories * portionMultiplier)} kcal •{' '}
                          <span className="text-[#C8F558]">
                            {Math.round(it.protein_g * portionMultiplier)}g P
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingIdx(idx)}
                          aria-label={`Edit ${it.item}`}
                          className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeDetectedItem(idx)}
                          aria-label={`Remove ${it.item}`}
                          className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-[#F43F5E]/20 text-zinc-300 hover:text-[#F43F5E]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Portion Multiplier Slider (0.5x to 2.0x) */}
          <div className="p-4 rounded-2xl bg-[#0A0A0B]/60 border border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                Portion Multiplier
              </span>
              <span className="font-['Space_Grotesk'] font-bold text-base text-[#C8F558]">
                {portionMultiplier.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={portionMultiplier}
              onChange={(e) => setPortionMultiplier(Number(e.target.value))}
              className="iron-slider"
            />
            <div className="flex justify-between text-xs text-zinc-400">
              <span>0.5×</span>
              <span>1.0×</span>
              <span>1.5×</span>
              <span>2.0×</span>
            </div>
          </div>

          {/* Transparent Oil / Ghee Toggle (Pure added oil fat grams × 9 kcal/g) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-200 flex items-center gap-1.5">
                <Droplet className="w-3.5 h-3.5 text-[#F59E0B]" /> Oil / Ghee Adjustment
              </div>
              <span className="text-xs text-[#F59E0B] font-semibold">
                {adjusted.addedOilG === 0
                  ? 'No oil added (+0 kcal)'
                  : `${adjusted.addedOilG > 0 ? '+' : ''}${adjusted.addedOilG}g fat • ${
                      adjusted.addedOilCalories > 0 ? '+' : ''
                    }${adjusted.addedOilCalories} kcal`}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {OIL_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setOilLevel(opt.id)}
                  className={`pressable p-3 rounded-xl border text-left ${
                    oilLevel === opt.id
                      ? 'bg-[#F59E0B]/15 border-[#F59E0B]/45 text-white'
                      : 'bg-[#0A0A0B]/60 border-white/[0.06] text-zinc-300 hover:text-white'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="text-xs opacity-80 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Meal Category Pills */}
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className={`pressable px-3 py-1.5 rounded-full text-xs font-semibold border ${
                  category === cat.id
                    ? 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#38BDF8]'
                    : 'bg-[#0A0A0B] border-white/[0.06] text-zinc-300'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <button
            onClick={handleLogDetectedMeal}
            className="pressable w-full py-3.5 rounded-2xl bg-[#C8F558] text-[#0A0A0B] font-bold text-sm flex items-center justify-center gap-2 glow-lime"
          >
            <CheckCircle2 className="w-4 h-4" /> Log Meal ({adjusted.calories} kcal • {adjusted.proteinG}g P)
          </button>
        </div>
      )}

      {/* Quick Presets (Indian & Gym Meals) */}
      <div className="space-y-3">
        <h2 className="font-['Space_Grotesk'] font-bold text-base text-white flex items-center gap-2">
          <Utensils className="w-4 h-4 text-[#C8F558]" /> Quick Indian & Fitness Presets
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {QUICK_MEAL_PRESETS.map((preset, idx) => {
            const pCal = preset.items.reduce((s, i) => s + i.calories, 0);
            const pProt = preset.items.reduce((s, i) => s + i.protein_g, 0);
            return (
              <button
                key={preset.id}
                onClick={() => loadPreset(idx)}
                className="pressable surface-card p-3.5 text-left hover:border-[#C8F558]/35 flex flex-col justify-between gap-2"
              >
                <div>
                  <span className="text-xs font-semibold text-[#38BDF8] uppercase tracking-wider">
                    {preset.tag}
                  </span>
                  <div className="text-sm font-semibold text-white mt-0.5">{preset.name}</div>
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-zinc-300">
                    {pCal} kcal • <strong className="text-[#C8F558]">{pProt}g P</strong>
                  </span>
                  <Plus className="w-4 h-4 text-zinc-300" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Today's Logged Meals */}
      <div className="surface-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-['Space_Grotesk'] font-bold text-base text-white">
            Logged Today ({todayMeals.length})
          </h2>
          <span className="text-xs text-zinc-300">
            C: {todayNutrition.carbsG}g • F: {todayNutrition.fatG}g
          </span>
        </div>

        {todayMeals.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm text-zinc-300">No meals logged today yet.</p>
            <div className="mt-3 flex justify-center gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="pressable rounded-xl bg-[#38BDF8] px-3 py-2 text-xs font-bold text-[#0A0A0B]"
              >
                Scan a meal
              </button>
              <button
                onClick={() => setShowManualForm(true)}
                className="pressable rounded-xl bg-white/[0.08] px-3 py-2 text-xs font-bold text-white"
              >
                Add manually
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {todayMeals.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#0A0A0B]/70 border border-white/[0.06]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white truncate">{m.name}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 capitalize shrink-0">
                      {m.category.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-300 mt-0.5">
                    {m.proteinG}g P • {m.carbsG}g C • {m.fatG}g F
                    {m.portionMultiplier !== 1 ? ` • ${m.portionMultiplier.toFixed(1)}×` : ''}
                    {m.oilLevel !== 'normal' ? ` • ${m.oilLevel} oil` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-['Space_Grotesk'] font-bold text-sm text-[#C8F558]">
                    {m.calories}
                  </span>
                  <button
                    onClick={() => deleteMeal(m.id)}
                    className="text-zinc-400 hover:text-[#F43F5E] transition-colors"
                    aria-label={`Delete ${m.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
