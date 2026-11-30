import { decodeTrace } from "@/features/history/lib/decodeTrace";
import { getRunStatsEvents, getRunTrace } from "@/shared/lib/api";
import type { RunRecord } from "@/shared/types/ipc";
import { useEffect, useMemo, useState } from "react";
import {
  getCachedSample,
  isKnownSkipped,
  putSample,
} from "../lib/sampleCache";
import {
  summarizeRunForSensFinder,
  type SensFinderSample,
} from "../lib/sensFinder";

/** Newest runs considered per scope; enough history without hours of work. */
export const MAX_RUNS_ANALYZED = 500;
/** Publish progress after this many newly analysed runs. */
const PUBLISH_EVERY = 4;

export type SensFinderSamplesState = {
  samples: SensFinderSample[];
  /** Runs in scope considered for analysis (capped). */
  total: number;
  /** Runs still waiting to be analysed. */
  pending: number;
  running: boolean;
  failed: number;
};

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Turns runs into finder samples in the background. Cached samples are used
 * immediately; the rest are analysed one at a time, newest first, so the UI
 * stays responsive and new runs are picked up as they arrive.
 */
export function useSensFinderSamples(
  runs: RunRecord[],
): SensFinderSamplesState {
  const candidates = useMemo(() => {
    const seen = new Set<string>();
    return [...runs]
      .filter((run) => {
        if (!run.filePath || seen.has(run.filePath)) return false;
        seen.add(run.filePath);
        return Number(run.stats?.summary?.cm360 ?? 0) > 0;
      })
      .sort(
        (a, b) =>
          Date.parse(String(b.stats?.summary?.datePlayed ?? "")) -
            Date.parse(String(a.stats?.summary?.datePlayed ?? "")) || 0,
      )
      .slice(0, MAX_RUNS_ANALYZED);
  }, [runs]);

  const candidateKey = useMemo(
    () => candidates.map((run) => run.filePath).join("\n"),
    [candidates],
  );

  const [version, setVersion] = useState(0);
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const missing = candidates.filter(
      (run) =>
        !getCachedSample(run.filePath) && !isKnownSkipped(run.filePath),
    );
    if (missing.length === 0) {
      setRunning(false);
      return;
    }

    setRunning(true);
    void (async () => {
      let sincePublish = 0;
      let failures = 0;
      for (const run of missing) {
        if (cancelled) return;
        try {
          const [events, encoded] = await Promise.all([
            getRunStatsEvents(run.filePath),
            getRunTrace(run.filePath),
          ]);
          if (cancelled) return;
          const points = encoded ? decodeTrace(encoded) : [];
          putSample(
            run.filePath,
            summarizeRunForSensFinder(run, events, points),
          );
        } catch {
          // A run that cannot be read is retried next time the page opens.
          failures++;
        }
        sincePublish++;
        if (sincePublish >= PUBLISH_EVERY) {
          sincePublish = 0;
          setVersion((value) => value + 1);
        }
        await yieldToBrowser();
      }
      if (cancelled) return;
      setFailed(failures);
      setVersion((value) => value + 1);
      setRunning(false);
    })();

    return () => {
      cancelled = true;
    };
    // candidateKey captures the identity of the candidate list.
  }, [candidateKey]);

  return useMemo(() => {
    const samples: SensFinderSample[] = [];
    let pending = 0;
    for (const run of candidates) {
      const sample = getCachedSample(run.filePath);
      if (sample) samples.push(sample);
      else if (!isKnownSkipped(run.filePath)) pending++;
    }
    return {
      samples,
      total: candidates.length,
      pending,
      running,
      failed,
    };
    // version is the signal that the cache changed.
  }, [candidates, version, running, failed]);
}
