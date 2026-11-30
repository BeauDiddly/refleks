import { STORAGE_KEYS } from "@/shared/lib/storageKeys";
import {
  SENS_FINDER_SAMPLE_VERSION,
  type SensFinderSample,
} from "./sensFinder";

/*
 * Per-viewer cache of run samples so each trace is analysed once. It is a
 * convenience only: when storage is unavailable or cleared, samples are simply
 * recomputed from the run files on disk.
 */

/** Cap on cached samples; older runs fall out first. */
export const MAX_CACHED_SAMPLES = 3000;

type StoredCache = {
  v: number;
  samples: SensFinderSample[];
  /** Runs analysed that could not produce a sample (no cm/360). */
  skipped: string[];
};

let memory: Map<string, SensFinderSample> | null = null;
let skipped: Set<string> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function load(): void {
  if (memory && skipped) return;
  memory = new Map();
  skipped = new Set();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.sensFinderSamples);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<StoredCache>;
    if (parsed?.v !== SENS_FINDER_SAMPLE_VERSION) return;
    for (const sample of parsed.samples ?? []) {
      if (sample && typeof sample.filePath === "string") {
        memory.set(sample.filePath, sample);
      }
    }
    for (const path of parsed.skipped ?? []) {
      if (typeof path === "string") skipped.add(path);
    }
  } catch {
    // Unreadable cache: start fresh.
  }
}

export function getCachedSample(
  filePath: string,
): SensFinderSample | undefined {
  load();
  return memory!.get(filePath);
}

export function isKnownSkipped(filePath: string): boolean {
  load();
  return skipped!.has(filePath);
}

export function putSample(
  filePath: string,
  sample: SensFinderSample | null,
): void {
  load();
  if (sample) memory!.set(filePath, sample);
  else skipped!.add(filePath);
  scheduleSave();
}

function scheduleSave(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushSampleCache();
  }, 1000);
}

export function flushSampleCache(): void {
  if (!memory || !skipped) return;
  const samples = [...memory.values()]
    .sort((a, b) => b.ts - a.ts)
    .slice(0, MAX_CACHED_SAMPLES);
  const keep = new Set(samples.map((sample) => sample.filePath));
  for (const key of [...memory.keys()]) {
    if (!keep.has(key)) memory.delete(key);
  }
  const skippedList = [...skipped].slice(-MAX_CACHED_SAMPLES);
  const payload: StoredCache = {
    v: SENS_FINDER_SAMPLE_VERSION,
    samples,
    skipped: skippedList,
  };
  try {
    localStorage.setItem(
      STORAGE_KEYS.sensFinderSamples,
      JSON.stringify(payload),
    );
  } catch {
    // Quota or blocked storage: the in-memory cache still serves this session.
  }
}

/** Test helper: forget everything held in memory. */
export function resetSampleCacheForTests(): void {
  memory = null;
  skipped = null;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
}
