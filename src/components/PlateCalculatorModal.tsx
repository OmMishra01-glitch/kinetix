import React, { useEffect, useRef, useState } from 'react';
import { Scale, X } from 'lucide-react';
import { useIronPulse } from '../hooks/useIronPulseStore';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { calculatePlatesPerSide, kgToDisplay } from '../services/calculations';

export const PlateCalculatorModal: React.FC = () => {
  const { plateCalcOpen, closePlateCalc, plateCalcInitialWeight, state } = useIronPulse();
  const unit = state.profile.weightUnit;
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(plateCalcOpen, dialogRef, closePlateCalc);

  const [targetWeight, setTargetWeight] = useState<number>(
    unit === 'kg' ? 60 : 135
  );
  const [barWeight, setBarWeight] = useState<number>(unit === 'kg' ? 20 : 45);

  useEffect(() => {
    if (plateCalcOpen) {
      const converted = kgToDisplay(plateCalcInitialWeight, unit);
      setTargetWeight(Math.round(converted * 2) / 2);
      setBarWeight(unit === 'kg' ? 20 : 45);
    }
  }, [plateCalcOpen, plateCalcInitialWeight, unit]);

  if (!plateCalcOpen) return null;

  const result = calculatePlatesPerSide(targetWeight, barWeight, unit);

  // Visual plate stack (expanded)
  const expandedPlates: { weight: number; color: string; heightPx: number; widthPx: number }[] = [];
  for (const p of result.plates) {
    for (let i = 0; i < p.count; i++) {
      const ratio = unit === 'kg' ? p.plateWeight / 25 : p.plateWeight / 45;
      expandedPlates.push({
        weight: p.plateWeight,
        color: p.color,
        heightPx: Math.round(44 + ratio * 66),
        widthPx: Math.round(14 + ratio * 12),
      });
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 safe-area-sheet"
      onClick={closePlateCalc}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Plate Calculator"
        tabIndex={-1}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#1E1E24] border border-white/[0.1] p-5 sm:p-6 shadow-2xl animate-slide-up outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#C8F558]/15 text-[#C8F558] flex items-center justify-center">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-['Space_Grotesk'] font-bold text-lg text-white leading-none">
                Plate Calculator
              </h3>
              <p className="text-xs text-zinc-400 mt-1">Exact plates needed per side</p>
            </div>
          </div>
          <button
            onClick={closePlateCalc}
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-zinc-300"
            aria-label="Close plate calculator"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Target & Bar Inputs */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="p-3 rounded-2xl bg-[#141417] border border-white/[0.06]">
            <label className="text-[11px] uppercase tracking-wider text-zinc-400 font-medium">
              Target ({unit})
            </label>
            <input
              type="number"
              min={0}
              step={unit === 'kg' ? 2.5 : 5}
              value={targetWeight}
              onChange={(e) => {
                const value = e.currentTarget.valueAsNumber;
                if (Number.isFinite(value) && value >= 0) setTargetWeight(value);
              }}
              className="w-full mt-1 bg-transparent font-['Space_Grotesk'] text-2xl font-bold text-white outline-none"
            />
          </div>

          <div className="p-3 rounded-2xl bg-[#141417] border border-white/[0.06]">
            <label className="text-[11px] uppercase tracking-wider text-zinc-400 font-medium">
              Bar Weight ({unit})
            </label>
            <div className="flex items-center gap-2 mt-1.5">
              {(unit === 'kg' ? [20, 15] : [45, 35]).map((bw) => (
                <button
                  key={bw}
                  onClick={() => setBarWeight(bw)}
                  className={`pressable flex-1 py-1.5 rounded-lg text-sm font-bold ${
                    barWeight === bw
                      ? 'bg-[#C8F558] text-[#0A0A0B]'
                      : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                  }`}
                >
                  {bw}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Quick Preset Chips */}
        <div className="flex flex-wrap gap-1.5 mb-5">
          {(unit === 'kg' ? [40, 60, 80, 100, 120, 140] : [95, 135, 185, 225, 275, 315]).map((preset) => (
            <button
              key={preset}
              onClick={() => setTargetWeight(preset)}
              className={`pressable px-2.5 py-1 rounded-lg text-xs font-semibold ${
                targetWeight === preset
                  ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/40'
                  : 'bg-[#141417] text-zinc-400 border border-white/[0.06] hover:text-white'
              }`}
            >
              {preset} {unit}
            </button>
          ))}
        </div>

        {/* Visual Barbell Sleeve Preview */}
        <div className="rounded-2xl bg-[#0A0A0B] border border-white/[0.06] p-5 mb-4">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-3">
            <span>Per side load</span>
            <span className="font-bold text-[#C8F558]">
              {result.perSide} {unit} / side
            </span>
          </div>

          <div className="h-32 flex items-center justify-center relative overflow-x-auto">
            {/* Bar shaft */}
            <div className="h-3.5 w-16 bg-zinc-500 rounded-l-md shrink-0" />
            {/* Collar */}
            <div className="h-9 w-3 bg-zinc-300 rounded-sm shrink-0" />
            {/* Loaded Plates */}
            <div className="flex items-center gap-1 mx-0.5">
              {expandedPlates.length === 0 ? (
                <span className="text-xs text-zinc-500 px-3">Empty bar</span>
              ) : (
                expandedPlates.map((p, idx) => (
                  <div
                    key={idx}
                    className="rounded-md flex items-center justify-center shrink-0 shadow-md border border-black/40"
                    style={{
                      backgroundColor: p.color,
                      height: `${p.heightPx}px`,
                      width: `${p.widthPx}px`,
                    }}
                    title={`${p.weight} ${unit}`}
                  >
                    <span className="text-[9px] font-extrabold text-[#0A0A0B] -rotate-90 whitespace-nowrap">
                      {p.weight}
                    </span>
                  </div>
                ))
              )}
            </div>
            {/* Sleeve end */}
            <div className="h-4 flex-1 min-w-8 bg-zinc-600 rounded-r-md" />
          </div>
        </div>

        {/* Exact Breakdown Pills */}
        {result.plates.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {result.plates.map((p) => (
              <div
                key={p.plateWeight}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#141417] border border-white/[0.08]"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                <span className="text-xs font-bold text-white">
                  {p.count} × {p.plateWeight} {unit}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-zinc-400 text-center">
            Target weight is at or below bar weight ({barWeight} {unit}).
          </p>
        )}

        {result.remainder > 0 && (
          <p className="text-xs text-[#F59E0B] mt-3">
            Note: {result.remainder} {unit} per side cannot be matched with standard plates.
          </p>
        )}
      </div>
    </div>
  );
};
