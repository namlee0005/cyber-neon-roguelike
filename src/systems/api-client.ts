export interface ScoreEntry {
  rank:      number;
  name:      string;
  score:     number;
  level:     number;
  createdAt: string;
}

export interface SubmitPayload {
  name:  string;
  score: number;
  level: number;
}

const API_BASE = import.meta.env.DEV
  ? "http://localhost:8787/api"
  : "/api";

const LOCAL_KEY = "cn_local_leaderboard";
const IS_LOCAL  = import.meta.env.DEV && !import.meta.env.VITE_USE_REMOTE_API;

// ── Local dev fallback (no Worker needed) ──────────────────────────────────

function localGetTop10(): ScoreEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    const entries: Omit<ScoreEntry, "rank">[] = raw ? JSON.parse(raw) : [];
    return entries
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((e, i) => ({ ...e, rank: i + 1 }));
  } catch { return []; }
}

function localSubmit(payload: SubmitPayload): ScoreEntry {
  const raw     = localStorage.getItem(LOCAL_KEY);
  const entries: Omit<ScoreEntry, "rank">[] = raw ? JSON.parse(raw) : [];
  const entry   = { ...payload, createdAt: new Date().toISOString() };
  entries.push(entry);
  localStorage.setItem(LOCAL_KEY, JSON.stringify(entries.slice(-100)));
  const rank = entries.filter(e => e.score >= payload.score).length;
  return { ...entry, rank };
}

// ── Remote API ─────────────────────────────────────────────────────────────

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`API ${path} → ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

// ── Public surface ─────────────────────────────────────────────────────────

export async function fetchLeaderboard(): Promise<ScoreEntry[]> {
  if (IS_LOCAL) return localGetTop10();
  return apiFetch<ScoreEntry[]>("/leaderboard");
}

export async function submitScore(payload: SubmitPayload): Promise<ScoreEntry> {
  // Client-side guard — server re-validates
  if (!payload.name.trim() || payload.score < 0 || payload.level < 1) {
    throw new Error("Invalid score payload");
  }
  if (IS_LOCAL) return localSubmit(payload);
  return apiFetch<ScoreEntry>("/scores", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}