// Laporan pemantau KPM (dihasilkan GitHub Action mingguan — scripts/kpm-watch.mjs).
// Dibaca dari repositori GitHub (terkini) dan salinan yang dibina bersama aplikasi.
import { useCallback, useEffect, useState } from 'react';

const REPO = import.meta.env.VITE_KPM_WATCH_REPO || 'geniusdigitaldeveloper-stack/website-developer';
const BRANCH = import.meta.env.VITE_KPM_WATCH_BRANCH || 'claude/eloquent-cori-fd5b4o';
const REMOTE = import.meta.env.VITE_KPM_WATCH_URL || `https://raw.githubusercontent.com/${REPO}/${BRANCH}/sistem-pemarkahan-akademik/public/kpm-watch.json`;
const LOCAL = './kpm-watch.json';
const RUNS = `https://api.github.com/repos/${REPO}/actions/workflows/kpm-watch.yml/runs?per_page=1`;
export const WORKFLOW_URL = `https://github.com/${REPO}/actions/workflows/kpm-watch.yml`;
const CACHE_KEY = 'spa:kpm-watch';
const TTL = 30 * 60 * 1000;

async function getJson(url) {
  const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json();
  if (!j || j.schema !== 1) throw new Error('Format laporan tidak dikenali');
  return j;
}

export async function fetchWatchReport({ force = false } = {}) {
  if (!force) {
    try {
      const c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (c && Date.now() - c.at < TTL && c.report) return c.report;
    } catch {
      /* abaikan */
    }
  }
  const results = await Promise.allSettled([getJson(REMOTE).then((r) => ({ ...r, _from: 'github' })), getJson(LOCAL).then((r) => ({ ...r, _from: 'aplikasi' }))]);
  const ok = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (!ok.length) throw new Error('Laporan pemantau KPM tidak dapat dimuatkan (semak sambungan internet).');
  ok.sort((a, b) => (Date.parse(b.checkedAt || 0) || 0) - (Date.parse(a.checkedAt || 0) || 0));
  const report = ok[0];
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), report }));
  } catch {
    /* abaikan */
  }
  return report;
}

/** Larian terakhir aliran kerja GitHub (awam). Pulangkan null jika tidak tersedia. */
export async function fetchLastRun() {
  try {
    const res = await fetch(RUNS, { headers: { accept: 'application/vnd.github+json' } });
    if (!res.ok) return null;
    const j = await res.json();
    const r = j?.workflow_runs?.[0];
    return r ? { at: r.run_started_at || r.created_at, status: r.status, conclusion: r.conclusion, url: r.html_url } : null;
  } catch {
    return null;
  }
}

export function useKpmWatch(enabled) {
  const [state, setState] = useState({ report: null, loading: false, error: '' });
  const load = useCallback(async (force = false) => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const report = await fetchWatchReport({ force });
      setState({ report, loading: false, error: '' });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e?.message || 'Ralat memuat laporan' }));
    }
  }, []);
  useEffect(() => {
    if (enabled) load(false);
  }, [enabled, load]);
  return { ...state, reload: () => load(true) };
}
