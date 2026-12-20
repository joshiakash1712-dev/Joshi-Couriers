import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };
  declare props: Readonly<ErrorBoundaryProps>;

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application render error:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-[#F6F8FB] dark:bg-[#060B16] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-[#0B1221] border border-slate-200 dark:border-slate-800/90 rounded-xl p-6 sm:p-8 text-center shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 text-[#9A5200] dark:text-[#FBBF24] flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-xl font-bold tracking-tight text-[#0B1324] dark:text-white">
              Something went wrong
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Please reload the page to continue booking or tracking your parcels on the Jalna to Partur corridor.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full py-3 px-4 rounded-lg bg-[#0B3D91] hover:bg-[#082F70] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer min-h-[44px] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload Page</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
