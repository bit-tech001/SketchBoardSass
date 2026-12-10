import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f8f9fa] dark:bg-[#121212] p-6">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#232329] border border-[#e7e7ee] dark:border-[#343440] p-6 space-y-4">
            <h1 className="text-lg font-semibold text-[#1b1b1f] dark:text-[#f0f0f5]">
              Something went wrong
            </h1>
            <p className="text-sm text-[#5c5c6a] dark:text-[#a2a2b3] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#6965db] hover:bg-[#5753d0] text-white text-sm font-medium cursor-pointer"
            >
              Reload application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
