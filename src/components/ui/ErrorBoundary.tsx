import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ArrowLeft, RefreshCw, TriangleAlert } from 'lucide-react';
import { LogoMark } from './Logo';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Changing this key resets the boundary (e.g. route pathname). */
  resetKey?: string;
  title?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

/**
 * Catches render/lifecycle errors in the subtree and shows a branded recovery screen instead of
 * a blank page. Route-level boundaries are additionally keyed by pathname so navigation recovers.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep a console trace for debugging while the UI stays friendly.
    console.error('[Akari] Unhandled UI error:', error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: null });
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: null });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <section
        role="alert"
        className="mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col items-center justify-center px-4 py-16 text-center"
      >
        <div className="surface relative w-full px-6 py-12 sm:px-12">
          <div className="flex flex-col items-center">
            <LogoMark className="h-14 w-14" />
            <span className="mt-5 inline-flex items-center gap-2 rounded-md border border-ember-400/25 bg-ember-400/10 px-2.5 py-1 text-xs font-medium text-ember-300">
              <TriangleAlert aria-hidden="true" className="h-3.5 w-3.5" />
              A fuse blew on this page
            </span>
            <h1 className="mt-4 text-2xl font-semibold text-mist-50 sm:text-3xl">
              {this.props.title ?? 'This scene failed to render'}
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-mist-400">
              An unexpected error interrupted the page. Your list and watch history are safe — try rendering the page again or
              head back home.
            </p>
            {this.state.errorMessage && (
              <p className="mt-4 max-w-full overflow-hidden rounded-lg bg-black/40 px-3 py-2 font-mono text-[11px] break-words text-mist-500">
                {this.state.errorMessage}
              </p>
            )}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={this.handleRetry}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-iris-400 px-4 text-sm font-medium text-ink-950 transition hover:bg-iris-300"
              >
                <RefreshCw aria-hidden="true" className="h-4 w-4" />
                Try again
              </button>
              <a
                href="/"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/10 bg-ink-800 px-4 text-sm font-medium text-mist-100 transition hover:border-white/15 hover:bg-ink-700"
              >
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                Back to home
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  }
}
