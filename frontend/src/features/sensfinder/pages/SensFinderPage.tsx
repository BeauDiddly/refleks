import { Loading } from "@/shared/components";
import { useStore } from "@/shared/hooks";
import { useI18n } from "@/shared/lib";
import { useMemo } from "react";
import {
  AboutWidget,
  BalanceChartWidget,
  EvidenceWidget,
  GameSensWidget,
  RecommendationWidget,
} from "../components/SensFinderWidgets";
import { SensFinderScopePicker } from "../components/SensFinderScopePicker";
import { useSensFinderSamples } from "../hooks/useSensFinderSamples";
import { useSensFinderScope } from "../hooks/useSensFinderScope";
import { computeSensFinder } from "../lib/sensFinder";

export function SensFinderPage() {
  const { t } = useI18n();
  const sessions = useStore((state) => state.sessions);
  const runHydration = useStore((state) => state.runHydration);
  const { scope, setScope, runs, scenarioCount, options, playlistsLoaded } =
    useSensFinderScope();
  const samplesState = useSensFinderSamples(runs);

  const result = useMemo(
    () => computeSensFinder(samplesState.samples),
    [samplesState.samples],
  );

  // DPI and Kovaak's sens scale come from the newest run in scope.
  const latestRun = useMemo(() => {
    let latest = null as (typeof runs)[number] | null;
    let latestTs = -Infinity;
    for (const run of runs) {
      const ts = Date.parse(String(run.stats?.summary?.datePlayed ?? ""));
      const value = Number.isFinite(ts) ? ts : 0;
      if (value > latestTs) {
        latestTs = value;
        latest = run;
      }
    }
    return latest;
  }, [runs]);
  const dpi = Number(latestRun?.stats?.summary?.dpi ?? 0) || null;
  const kovaaksScale = latestRun?.stats?.summary?.sensScale?.trim() || null;

  if (sessions.length === 0 && runHydration.loading) {
    return <Loading label={t("sensFinder.page.loadingHistory")} />;
  }

  const analyzed = samplesState.total - samplesState.pending;

  return (
    <div className="flex-1 overflow-auto text-sm">
      <div className="grid min-w-0 gap-4 p-5">
        <header className="flex flex-col gap-3">
          <div>
            <h1 className="text-lg font-semibold text-foreground">
              {t("sensFinder.page.title")}
            </h1>
            <p className="max-w-3xl text-sm text-muted-foreground">
              {t("sensFinder.page.subtitle")}
            </p>
          </div>
          <SensFinderScopePicker
            scope={scope}
            onChange={setScope}
            options={options}
            playlistsLoaded={playlistsLoaded}
            scenarioCount={scenarioCount}
          />
          <div className="text-xs text-muted-foreground" aria-live="polite">
            {samplesState.running ? (
              <div className="flex max-w-md flex-col gap-1">
                <span>
                  {t("sensFinder.progress.analyzing", {
                    done: analyzed,
                    total: samplesState.total,
                  })}
                </span>
                <div className="h-1 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full bg-primary transition-[width]"
                    style={{
                      width: `${
                        samplesState.total > 0
                          ? (analyzed / samplesState.total) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <>
                {samplesState.total > 0 &&
                  t("sensFinder.progress.done", { count: analyzed })}
                {samplesState.failed > 0 && (
                  <span className="ml-2">
                    {t("sensFinder.progress.failed", {
                      count: samplesState.failed,
                    })}
                  </span>
                )}
              </>
            )}
          </div>
        </header>

        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
          <RecommendationWidget
            result={result}
            kovaaksScale={kovaaksScale}
            dpi={dpi}
          />
          <EvidenceWidget result={result} />
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <BalanceChartWidget result={result} />
          </div>
          {result.recommended !== null ? (
            <GameSensWidget cm360={result.recommended} dpi={dpi} />
          ) : (
            <AboutWidget />
          )}
        </div>

        {result.recommended !== null && <AboutWidget />}
      </div>
    </div>
  );
}
