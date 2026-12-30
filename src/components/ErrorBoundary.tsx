import { Component, type ReactNode } from 'react';

/** Last resort. Outside the app's own state, so it shows both languages. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="page">
        <h1>Shadow Dossier</h1>
        <p>This screen stopped working. Your saved progress is still in this browser.</p>
        <p lang="tr">Bu ekran çalışmayı durdurdu. Kayıtlı ilerlemen hâlâ bu tarayıcıda.</p>
        <button className="primary" onClick={() => { location.hash = '#/'; location.reload(); }}>Back to cases / Vakalara dön</button>
      </main>
    );
  }
}
