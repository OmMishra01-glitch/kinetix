import React from 'react';

interface RouteErrorBoundaryProps {
  children: React.ReactNode;
}

interface RouteErrorBoundaryState {
  hasError: boolean;
}

export class RouteErrorBoundary extends React.Component<
  RouteErrorBoundaryProps,
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RouteErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[Kinetix] Page failed to load:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="surface-card mx-auto max-w-xl space-y-4 p-8 text-center"
        >
          <div>
            <h2 className="font-['Space_Grotesk'] text-lg font-bold text-white">
              This screen couldn’t be loaded
            </h2>
            <p className="mt-1 text-sm text-zinc-300">
              Your saved data is unchanged. Reload Kinetix to try again.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="pressable rounded-xl bg-[#C8F558] px-4 py-2.5 text-sm font-bold text-[#0A0A0B]"
          >
            Reload Kinetix
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export const RouteLoadingFallback: React.FC = () => (
  <div role="status" aria-label="Loading page" className="animate-pulse space-y-4">
    <div className="h-8 w-48 rounded-xl bg-white/[0.08]" />
    <div className="h-28 rounded-2xl bg-white/[0.06]" />
    <div className="h-48 rounded-2xl bg-white/[0.06]" />
  </div>
);
