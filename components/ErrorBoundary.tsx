"use client";

import React from "react";

type Props = {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  section?: string;
};

type State = { err: Error | null };

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { err: null };

  static getDerivedStateFromError(err: Error): State {
    return { err };
  }

  componentDidCatch(err: Error, info: React.ErrorInfo): void {
    // eslint-disable-next-line no-console
    console.error(`[ErrorBoundary${this.props.section ? `:${this.props.section}` : ""}]`, err, info);
  }

  reset = () => this.setState({ err: null });

  render() {
    if (this.state.err) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="mx-auto max-w-3xl px-6 py-10 text-center">
          <p className="text-sm font-semibold text-rose-600">
            Something went wrong rendering this section.
          </p>
          <p className="mt-2 text-xs text-ink-800/60 break-words">
            {this.state.err.message}
          </p>
          <button
            onClick={this.reset}
            className="mt-4 rounded-md bg-ink-900 text-white px-4 py-2 text-xs font-medium hover:bg-ink-800"
          >
            Reload section
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
