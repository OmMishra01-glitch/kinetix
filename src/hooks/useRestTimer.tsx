import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { playRestCompleteChime } from '../services/notifications';

export interface RestTimerState {
  active: boolean;
  totalSec: number;
  remainingSec: number;
  endsAt: number | null;
  label: string;
  justCompleted: boolean;
}

interface RestTimerActions {
  startRestTimer: (seconds: number, label?: string) => void;
  adjustRestTimer: (deltaSec: number) => void;
  stopRestTimer: () => void;
}

const IDLE_TIMER: RestTimerState = {
  active: false,
  totalSec: 90,
  remainingSec: 0,
  endsAt: null,
  label: 'Rest',
  justCompleted: false,
};

const RestTimerStateContext = createContext<RestTimerState | null>(null);
const RestTimerActionsContext = createContext<RestTimerActions | null>(null);

export const RestTimerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [restTimer, setRestTimer] = useState<RestTimerState>(IDLE_TIMER);
  const completedRef = useRef(false);

  const syncRemaining = useCallback(() => {
    setRestTimer((prev) => {
      if (!prev.active || prev.endsAt === null) return prev;
      const remaining = Math.max(0, Math.ceil((prev.endsAt - Date.now()) / 1000));
      if (remaining <= 0) {
        if (!completedRef.current) {
          completedRef.current = true;
          playRestCompleteChime();
        }
        return {
          ...prev,
          active: false,
          endsAt: null,
          remainingSec: 0,
          justCompleted: true,
        };
      }
      if (remaining === prev.remainingSec) return prev;
      return { ...prev, remainingSec: remaining };
    });
  }, []);

  // Drift-proof interval based on wall-clock endsAt timestamp
  useEffect(() => {
    if (!restTimer.active || restTimer.endsAt === null) return;
    const id = window.setInterval(syncRemaining, 250);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncRemaining();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [restTimer.active, restTimer.endsAt, syncRemaining]);

  // Auto-hide completion pulse after 4.5s
  useEffect(() => {
    if (!restTimer.justCompleted) return;
    const timeout = window.setTimeout(() => {
      setRestTimer((prev) => (prev.justCompleted ? { ...prev, justCompleted: false } : prev));
    }, 4500);
    return () => window.clearTimeout(timeout);
  }, [restTimer.justCompleted]);

  const startRestTimer = useCallback((seconds: number, label = 'Rest') => {
    const safeSec = Math.max(10, Math.round(seconds));
    completedRef.current = false;
    setRestTimer({
      active: true,
      totalSec: safeSec,
      remainingSec: safeSec,
      endsAt: Date.now() + safeSec * 1000,
      label,
      justCompleted: false,
    });
  }, []);

  const adjustRestTimer = useCallback((deltaSec: number) => {
    setRestTimer((prev) => {
      const baseEndsAt = prev.active && prev.endsAt !== null ? prev.endsAt : Date.now();
      const nextEndsAt = baseEndsAt + deltaSec * 1000;
      const nextRemaining = Math.max(0, Math.ceil((nextEndsAt - Date.now()) / 1000));
      if (nextRemaining <= 0) {
        return IDLE_TIMER;
      }
      completedRef.current = false;
      return {
        ...prev,
        active: true,
        endsAt: nextEndsAt,
        remainingSec: nextRemaining,
        totalSec: Math.max(prev.totalSec, nextRemaining),
        justCompleted: false,
      };
    });
  }, []);

  const stopRestTimer = useCallback(() => {
    completedRef.current = false;
    setRestTimer(IDLE_TIMER);
  }, []);

  const actions = useMemo(
    () => ({ startRestTimer, adjustRestTimer, stopRestTimer }),
    [startRestTimer, adjustRestTimer, stopRestTimer]
  );

  return (
    <RestTimerActionsContext.Provider value={actions}>
      <RestTimerStateContext.Provider value={restTimer}>{children}</RestTimerStateContext.Provider>
    </RestTimerActionsContext.Provider>
  );
};

export function useRestTimerState() {
  const ctx = useContext(RestTimerStateContext);
  if (!ctx) throw new Error('useRestTimerState must be used within RestTimerProvider');
  return ctx;
}

export function useRestTimerActions() {
  const ctx = useContext(RestTimerActionsContext);
  if (!ctx) throw new Error('useRestTimerActions must be used within RestTimerProvider');
  return ctx;
}
