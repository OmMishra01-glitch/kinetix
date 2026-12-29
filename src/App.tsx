import React, { useEffect } from 'react';
import { RestTimerProvider } from './hooks/useRestTimer';
import { IronPulseProvider, useIronPulse } from './hooks/useIronPulseStore';
import { AppShell } from './components/AppShell';
import { ToastContainer } from './components/ToastContainer';
import { RestTimerFloating } from './components/RestTimerFloating';
import { PlateCalculatorModal } from './components/PlateCalculatorModal';
import { OnboardingPage } from './pages/OnboardingPage';
import { TodayPage } from './pages/TodayPage';
import { WorkoutPage } from './pages/WorkoutPage';
import { FuelPage } from './pages/FuelPage';
import { ConsistencyPage } from './pages/ConsistencyPage';
import { RecoveryPage } from './pages/RecoveryPage';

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
        <OnboardingPage />
        <ToastContainer />
      </>
    );
  }

  return (
    <>
      {warningBanner}
      <AppShell>
      {activeTab === 'today' && <TodayPage />}
      {activeTab === 'workout' && <WorkoutPage />}
      {activeTab === 'fuel' && <FuelPage />}
      {activeTab === 'consistency' && <ConsistencyPage />}
      {activeTab === 'recovery' && <RecoveryPage />}

      <RestTimerFloating />
      <PlateCalculatorModal />
      <ToastContainer />
    </AppShell>
    </>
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
