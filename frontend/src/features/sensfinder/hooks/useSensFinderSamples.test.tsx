// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RunRecord } from "@/shared/types/ipc";
import {
  flushSampleCache,
  getCachedSample,
  resetSampleCacheForTests,
} from "../lib/sampleCache";
import { useSensFinderSamples } from "./useSensFinderSamples";

const api = vi.hoisted(() => ({
  getRunStatsEvents: vi.fn(),
  getRunTrace: vi.fn(),
}));
vi.mock("@/shared/lib/api", () => api);

function run(name: string, cm360: number, date: string): RunRecord {
  return {
    filePath: `/runs/${name}.refleks`,
    fileName: `${name} - Challenge - x Stats.csv`,
    stats: { summary: { cm360, score: 100, datePlayed: date } },
  } as unknown as RunRecord;
}

describe("useSensFinderSamples", () => {
  beforeEach(() => {
    localStorage.clear();
    resetSampleCacheForTests();
    api.getRunStatsEvents.mockReset().mockResolvedValue([]);
    api.getRunTrace.mockReset().mockResolvedValue("");
  });
  afterEach(() => cleanup());

  it("analyses each run once and skips runs without a sensitivity", async () => {
    const runs = [
      run("A", 40, "2026-05-01T10:00:00Z"),
      run("B", 0, "2026-05-02T10:00:00Z"),
      run("C", 35, "2026-05-03T10:00:00Z"),
    ];
    const { result, rerender } = renderHook(
      ({ items }) => useSensFinderSamples(items),
      { initialProps: { items: runs } },
    );

    await waitFor(() => expect(result.current.running).toBe(false));
    expect(result.current.total).toBe(2);
    expect(result.current.pending).toBe(0);
    expect(result.current.samples.map((s) => s.cm360).sort()).toEqual([
      35, 40,
    ]);
    expect(api.getRunTrace).toHaveBeenCalledTimes(2);

    // Cached samples are reused instead of re-reading the run files.
    rerender({ items: [...runs] });
    await waitFor(() => expect(result.current.running).toBe(false));
    expect(api.getRunTrace).toHaveBeenCalledTimes(2);
  });

  it("persists samples so a reload does not re-analyse runs", async () => {
    const runs = [run("A", 40, "2026-05-01T10:00:00Z")];
    const { result } = renderHook(() => useSensFinderSamples(runs));
    await waitFor(() => expect(result.current.samples).toHaveLength(1));
    flushSampleCache();

    resetSampleCacheForTests();
    expect(getCachedSample("/runs/A.refleks")?.cm360).toBe(40);
  });

  it("counts unreadable runs as pending and failed", async () => {
    api.getRunTrace.mockRejectedValue(new Error("locked"));
    const { result } = renderHook(() =>
      useSensFinderSamples([run("A", 40, "2026-05-01T10:00:00Z")]),
    );
    await waitFor(() => expect(result.current.running).toBe(false));
    expect(result.current.failed).toBe(1);
    expect(result.current.pending).toBe(1);
    expect(result.current.samples).toHaveLength(0);
  });
});
