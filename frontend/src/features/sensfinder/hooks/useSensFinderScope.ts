import { useBenchmarks, useStore } from "@/shared/hooks";
import { usePersistedState } from "@/shared/hooks/usePersistedState";
import { getKovaaksPlaylists } from "@/shared/lib/api";
import { getScenarioName } from "@/shared/lib/scenarios";
import { STORAGE_KEYS } from "@/shared/lib/storageKeys";
import type { KovaaksPlaylist, RunRecord } from "@/shared/types/ipc";
import { useEffect, useMemo, useState } from "react";
import { matchesScenarioScope, toScenarioSet } from "../lib/sensFinder";

export type SensFinderScopeKind = "all" | "playlist" | "benchmark" | "scenario";

export type SensFinderScope = { kind: SensFinderScopeKind; id: string };

export type SensFinderScopeOption = { id: string; label: string };

const DEFAULT_SCOPE: SensFinderScope = { kind: "all", id: "" };

function isScope(value: unknown): value is SensFinderScope {
  if (!value || typeof value !== "object") return false;
  const scope = value as Partial<SensFinderScope>;
  return (
    (scope.kind === "all" ||
      scope.kind === "playlist" ||
      scope.kind === "benchmark" ||
      scope.kind === "scenario") &&
    typeof scope.id === "string"
  );
}

/**
 * Chooses which runs feed the finder: every scenario, any Kovaak's training
 * pack saved on disk, a benchmark, or one scenario.
 */
export function useSensFinderScope() {
  const sessions = useStore((state) => state.sessions);
  const { benchmarks, getProgress, loadProgress } = useBenchmarks();
  const [stored, setScope] = usePersistedState<SensFinderScope>(
    STORAGE_KEYS.sensFinderScope,
    DEFAULT_SCOPE,
  );
  const scope = isScope(stored) ? stored : DEFAULT_SCOPE;

  const [playlists, setPlaylists] = useState<KovaaksPlaylist[]>([]);
  const [playlistsLoaded, setPlaylistsLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    getKovaaksPlaylists()
      .then((list) => {
        if (!cancelled) setPlaylists(list);
      })
      .catch(() => {
        if (!cancelled) setPlaylists([]);
      })
      .finally(() => {
        if (!cancelled) setPlaylistsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allRuns = useMemo<RunRecord[]>(
    () => sessions.flatMap((session) => session.items),
    [sessions],
  );

  const scenarioOptions = useMemo<SensFinderScopeOption[]>(() => {
    const counts = new Map<string, number>();
    for (const run of allRuns) {
      const name = getScenarioName(run).trim();
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name]) => ({ id: name, label: name }));
  }, [allRuns]);

  const playlistOptions = useMemo<SensFinderScopeOption[]>(
    () =>
      playlists.map((playlist) => ({
        id: playlist.fileName,
        label: playlist.name,
      })),
    [playlists],
  );

  const benchmarkOptions = useMemo<SensFinderScopeOption[]>(
    () =>
      benchmarks.flatMap((benchmark) =>
        benchmark.difficulties.map((difficulty) => ({
          id: String(difficulty.kovaaksBenchmarkId),
          label:
            benchmark.difficulties.length > 1
              ? `${benchmark.benchmarkName} · ${difficulty.difficultyName}`
              : benchmark.benchmarkName,
        })),
      ),
    [benchmarks],
  );

  const benchmarkId = scope.kind === "benchmark" ? Number(scope.id) : NaN;
  const benchmarkProgress = Number.isFinite(benchmarkId)
    ? getProgress(benchmarkId)
    : undefined;
  useEffect(() => {
    if (Number.isFinite(benchmarkId) && !benchmarkProgress) {
      void loadProgress(benchmarkId);
    }
  }, [benchmarkId, benchmarkProgress, loadProgress]);

  const scenarioSet = useMemo<Set<string> | null>(() => {
    switch (scope.kind) {
      case "all":
        return null;
      case "scenario":
        return toScenarioSet([scope.id]);
      case "playlist": {
        const playlist = playlists.find((item) => item.fileName === scope.id);
        return toScenarioSet(playlist?.scenarios ?? []);
      }
      case "benchmark": {
        const names =
          benchmarkProgress?.categories.flatMap((category) =>
            category.groups.flatMap((group) =>
              group.scenarios.map((scenario) => scenario.name),
            ),
          ) ?? [];
        return toScenarioSet(names);
      }
    }
  }, [benchmarkProgress, playlists, scope.id, scope.kind]);

  const runs = useMemo(
    () =>
      allRuns.filter((run) =>
        matchesScenarioScope(getScenarioName(run), scenarioSet),
      ),
    [allRuns, scenarioSet],
  );

  return {
    scope,
    setScope,
    runs,
    scenarioCount: scenarioSet?.size ?? null,
    options: {
      playlist: playlistOptions,
      benchmark: benchmarkOptions,
      scenario: scenarioOptions,
    } satisfies Record<Exclude<SensFinderScopeKind, "all">, SensFinderScopeOption[]>,
    playlistsLoaded,
  };
}
