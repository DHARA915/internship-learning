import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State { hasError: boolean }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };
  static getDerivedStateFromError(): State { return { hasError: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error(error, info); }
  render() {
    if (this.state.hasError) {
      return (
        <div className="page-container py-20 text-center">
          <h1 className="text-2xl font-semibold">Something went wrong</h1>
          <button className="mt-4 rounded-lg bg-primary px-4 py-2 text-primary-foreground" onClick={() => location.reload()}>Reload</button>
        </div>
      );
    }
    return this.props.children;
  }
}
