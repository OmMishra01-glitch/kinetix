import React, { Suspense, lazy, useEffect } from 'react';
import { RestTimerProvider } from './hooks/useRestTimer';
import { IronPulseProvider, useIronPulse } from './hooks/useIronPulseStore';
import { AppShell } from './components/AppShell';
import { ToastContainer } from './components/ToastContainer';
import { RestTimerFloating } from './components/RestTimerFloating';
import { RouteErrorBoundary, RouteLoadingFallback } from './components/RouteErrorBoundary';

const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((module) => ({ default: module.OnboardingPage }))
);
const TodayPage = lazy(() =>
  import('./pages/TodayPage').then((module) => ({ default: module.TodayPage }))
);
const WorkoutPage = lazy(() =>
  import('./pages/WorkoutPage').then((module) => ({ default: module.WorkoutPage }))
);
const FuelPage = lazy(() =>
  import('./pages/FuelPage').then((module) => ({ default: module.FuelPage }))
);
const ConsistencyPage = lazy(() =>
  import('./pages/ConsistencyPage').then((module) => ({ default: module.ConsistencyPage }))
);
const RecoveryPage = lazy(() =>
  import('./pages/RecoveryPage').then((module) => ({ default: module.RecoveryPage }))
);
const PlateCalculatorModal = lazy(() =>
  import('./components/PlateCalculatorModal').then((module) => ({
    default: module.PlateCalculatorModal,
  }))
);

const IronPulseRouter: React.FC = () => {
  const { state, activeTab, corruptionWarning } = useIronPulse();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab, state.profile.onboardingCompleted]);

  const warningBanner = corruptionWarning ? (
    <div
      role="alert"
      className="w-full px-4 py-3 bg-amber-500/15 border-b border-amber-400/40 text-amber-200 text-xs sm:text-sm"
    >
      {corruptionWarning}
    </div>
  ) : null;

  if (!state.profile.onboardingCompleted) {
    return (
      <>
        {warningBanner}
        <RouteErrorBoundary>
          <Suspense fallback={<RouteLoadingFallback />}>
            <OnboardingPage />
          </Suspense>
        </RouteErrorBoundary>
        <ToastContainer />
      </>
    );
  }

  return (
    <AppShell>
      {activeTab === 'today' && <TodayPage />}
      {activeTab === 'workout' && <WorkoutPage />}
      {activeTab === 'fuel' && <FuelPage />}
      {activeTab === 'consistency' && <ConsistencyPage />}
      {activeTab === 'recovery' && <RecoveryPage />}

      <RestTimerFloating />
      <RouteErrorBoundary>
        <Suspense fallback={null}>
          <PlateCalculatorModal />
        </Suspense>
      </RouteErrorBoundary>
      <ToastContainer />
    </AppShell>
  );
};

export function App() {
  return (
    <RestTimerProvider>
      <IronPulseProvider>
        <IronPulseRouter />
      </IronPulseProvider>
    </RestTimerProvider>
  );
}

export default App;
