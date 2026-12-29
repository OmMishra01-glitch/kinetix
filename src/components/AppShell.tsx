import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  HeartPulse,
  LayoutDashboard,
  X,
} from 'lucide-react';
import { NavTab } from '../types';
import { useIronPulse } from '../hooks/useIronPulseStore';
import { BrandLogo } from './BrandLogo';
import { RouteErrorBoundary, RouteLoadingFallback } from './RouteErrorBoundary';

interface NavItem {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'today', label: 'Today', shortLabel: 'Today', icon: LayoutDashboard },
  { id: 'workout', label: 'Workout', shortLabel: 'Workout', icon: Dumbbell },
  { id: 'fuel', label: 'AI Fuel', shortLabel: 'AI Fuel', icon: Camera },
  { id: 'consistency', label: 'Consistency', shortLabel: 'Streaks', icon: Flame },
  { id: 'recovery', label: 'Recovery & Watch', shortLabel: 'Recovery', icon: HeartPulse },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeTab,
    setActiveTab,
    state,
    streakStats,
    readiness,
    corruptionWarning,
    dismissCorruptionWarning,
  } = useIronPulse();
  const [collapsed, setCollapsed] = useState(false);

  const hasActiveWorkout = Boolean(state.activeWorkout);
  const readinessBarColor =
    readiness.color === 'lime'
      ? '#C8F558'
      : readiness.color === 'cyan'
      ? '#38BDF8'
      : readiness.color === 'amber'
      ? '#F59E0B'
      : readiness.color === 'coral'
      ? '#F43F5E'
      : '#52525B';

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#F4F4F6] flex flex-col lg:flex-row">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-[#0F0F12] border-r border-white/[0.06] transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="flex items-center justify-between px-4 h-18 border-b border-white/[0.06]">
          <button
            onClick={() => setActiveTab('today')}
            className="flex items-center gap-2.5 overflow-hidden text-left"
          >
            <BrandLogo size={36} className="shrink-0 glow-lime" />
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-['Space_Grotesk'] font-bold text-base leading-none tracking-tight text-white">
                  Kinetix
                </div>
                <div className="text-[11px] text-zinc-400 mt-1">Hybrid Athlete OS</div>
              </div>
            )}
          </button>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="w-7 h-7 rounded-lg bg-[#1A1A1F] hover:bg-[#25252C] flex items-center justify-center text-zinc-400 hover:text-white transition-colors shrink-0"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                title={collapsed ? item.label : undefined}
                className={`pressable w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium relative ${
                  isActive
                    ? 'bg-[#C8F558]/12 text-[#C8F558] border border-[#C8F558]/25'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-[#C8F558]' : ''}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {item.id === 'workout' && hasActiveWorkout && (
                  <span
                    className={`${
                      collapsed ? 'absolute top-2 right-2' : 'ml-auto'
                    } w-2 h-2 rounded-full bg-[#C8F558] animate-pulse`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Mini Athlete Status Card */}
        {!collapsed && (
          <div className="p-3 m-3 rounded-2xl bg-[#141417] border border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#38BDF8]" />
                Readiness (Est.)
              </span>
              <span className="font-semibold text-white">
                {readiness.score !== null ? `${readiness.score}%` : '—'}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${readiness.score ?? 0}%`,
                  backgroundColor: readinessBarColor,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-xs pt-0.5">
              <span className="text-zinc-300">Active Streak</span>
              <span className="font-semibold text-[#C8F558]">{streakStats.currentStreak} days</span>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-24 lg:pb-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6">
          {corruptionWarning && (
            <div
              role="alert"
              className="mb-4 p-4 rounded-2xl bg-[#F43F5E]/12 border border-[#F43F5E]/40 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-[#F43F5E] shrink-0 mt-0.5" />
                <div className="text-xs text-zinc-100 leading-relaxed">
                  <strong className="text-[#F43F5E] block mb-0.5">Data Recovery Notice</strong>
                  {corruptionWarning}
                </div>
              </div>
              <button
                onClick={dismissCorruptionWarning}
                aria-label="Dismiss warning"
                className="text-zinc-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {state.isDemoData && (
            <div className="mb-4 px-3.5 py-2 rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 text-xs text-[#38BDF8] flex items-center justify-between gap-2">
              <span>Viewing sample Demo Data (simulated history & wearable metrics).</span>
              <button
                onClick={() => setActiveTab('recovery')}
                className="font-semibold underline whitespace-nowrap"
              >
                Manage Data
              </button>
            </div>
          )}
          <RouteErrorBoundary key={activeTab}>
            <React.Suspense fallback={<RouteLoadingFallback />}>{children}</React.Suspense>
          </RouteErrorBoundary>
        </div>
      </main>

      {/* Mobile Persistent Bottom Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0F0F13]/92 backdrop-blur-xl border-t border-white/[0.08] pb-safe"
        aria-label="Primary Navigation"
      >
        <div className="grid grid-cols-5 px-2 pt-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className="pressable flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl relative"
              >
                <div
                  className={`relative flex items-center justify-center w-10 h-7 rounded-full transition-colors ${
                    isActive ? 'bg-[#C8F558]/15 text-[#C8F558]' : 'text-zinc-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {item.id === 'workout' && hasActiveWorkout && (
                    <span className="absolute -top-0.5 right-1 w-2 h-2 rounded-full bg-[#C8F558] animate-pulse ring-2 ring-[#0F0F13]" />
                  )}
                </div>
                <span
                  className={`text-xs font-medium leading-tight ${
                    isActive ? 'text-[#C8F558]' : 'text-zinc-400'
                  }`}
                >
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
