import React from 'react';
import { BellRing, Plus, SkipForward, Timer, X } from 'lucide-react';
import { useRestTimerActions, useRestTimerState } from '../hooks/useRestTimer';
import { formatDuration } from '../services/calculations';

export const RestTimerFloating: React.FC = () => {
  const restTimer = useRestTimerState();
  const { adjustRestTimer, stopRestTimer, startRestTimer } = useRestTimerActions();

  if (!restTimer.active && !restTimer.justCompleted) return null;

  const pct = restTimer.totalSec > 0 ? (restTimer.remainingSec / restTimer.totalSec) * 100 : 0;

  return (
    <div className="fixed bottom-24 lg:bottom-6 right-4 left-4 sm:left-auto z-50 sm:w-80 safe-area-floating animate-slide-up">
      <div
        className={`rounded-2xl p-3.5 bg-[#1E1E24]/95 backdrop-blur-xl border shadow-2xl shadow-black/60 ${
          restTimer.justCompleted
            ? 'border-[#C8F558] animate-pulse-ring'
            : 'border-[#38BDF8]/40'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            {restTimer.justCompleted ? (
              <BellRing className="w-4 h-4 text-[#C8F558]" />
            ) : (
              <Timer className="w-4 h-4 text-[#38BDF8]" />
            )}
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
              {restTimer.justCompleted ? 'Rest Complete — Lift!' : restTimer.label}
            </span>
          </div>
          <button
            onClick={stopRestTimer}
            className="text-zinc-300 hover:text-white transition-colors"
            aria-label="Close rest timer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div
            className={`font-['Space_Grotesk'] text-3xl font-bold tabular-nums tracking-tight ${
              restTimer.justCompleted ? 'text-[#C8F558]' : 'text-white'
            }`}
          >
            {restTimer.justCompleted ? '00:00' : formatDuration(restTimer.remainingSec)}
          </div>

          <div className="flex items-center gap-1.5">
            {!restTimer.justCompleted ? (
              <>
                <button
                  onClick={() => adjustRestTimer(15)}
                  className="pressable px-2.5 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> 15s
                </button>
                <button
                  onClick={stopRestTimer}
                  className="pressable px-2.5 py-1.5 rounded-xl bg-[#C8F558] text-[#0A0A0B] text-xs font-bold flex items-center gap-1"
                >
                  <SkipForward className="w-3.5 h-3.5" /> Skip
                </button>
              </>
            ) : (
              <button
                onClick={() => startRestTimer(60, 'Bonus Rest')}
                className="pressable px-3 py-1.5 rounded-xl bg-[#C8F558] text-[#0A0A0B] text-xs font-bold"
              >
                +60s More
              </button>
            )}
          </div>
        </div>

        {!restTimer.justCompleted && (
          <div className="mt-2.5 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#C8F558] transition-all duration-300"
              style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
