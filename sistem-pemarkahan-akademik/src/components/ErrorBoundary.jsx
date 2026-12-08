import { Component } from 'react';

/** Elak skrin putih: ralat paparan dipaparkan dengan butang pulih. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    // Selepas versi baharu dipasang, cebisan lama mungkin tiada — muat semula sekali secara automatik
    const msg = String(error?.message || '');
    if (/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i.test(msg)) {
      try {
        if (!sessionStorage.getItem('spa_chunk_reload')) {
          sessionStorage.setItem('spa_chunk_reload', '1');
          window.location.reload();
        }
      } catch {
        /* abaikan */
      }
    }
    // eslint-disable-next-line no-console
    console.error('[SPA] ralat paparan:', error);
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="relative z-10 grid min-h-[50vh] place-items-center p-4">
        <div className="glass-card max-w-md rounded-3xl p-7 text-center">
          <h2 className="text-lg font-bold text-ink">Maaf, berlaku ralat paparan</h2>
          <p className="mt-1 text-sm text-ink-mute">Data anda selamat. Cuba kembali ke halaman utama atau muat semula aplikasi.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                window.location.hash = '#/';
                this.setState({ error: null });
              }}
            >
              Halaman utama
            </button>
            <button type="button" className="btn btn-wine" onClick={() => window.location.reload()}>
              Muat semula
            </button>
          </div>
        </div>
      </div>
    );
  }
}
