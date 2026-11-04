import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State { failed: boolean }

/** Menangkap galat render pada satu halaman agar sidebar tetap berfungsi. Galat hanya dicatat ke konsol. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo): void { console.error('Galat halaman:', error, info.componentStack); }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="grid min-h-0 flex-1 place-items-center p-8">
        <div role="alert" className="max-w-md rounded-2xl border border-line bg-surface p-8 text-center shadow-lg">
          <h1 className="mb-2 text-xl">Terjadi kesalahan pada halaman ini</h1>
          <p className="mb-5 text-fg-muted">Data Anda aman. Coba muat ulang halaman ini; menu di sebelah kiri tetap bisa dipakai.</p>
          <button type="button" onClick={() => this.setState({ failed: false })} className="min-h-[44px] rounded-md bg-primary px-6 font-semibold text-on-primary hover:bg-primary-hover">Muat ulang halaman</button>
        </div>
      </main>
    );
  }
}
