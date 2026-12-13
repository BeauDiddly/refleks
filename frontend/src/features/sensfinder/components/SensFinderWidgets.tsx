import { formatNumber } from "@/features/benchmarks/lib/detailFormatting";
import { Widget } from "@/shared/components";
import type { ChartConfig } from "@/shared/components/ui/chart";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/shared/components/ui/chart";
import { useChartAnimation } from "@/shared/hooks";
import {
  CHART_SERIES_COLORS,
  CHART_STYLE,
  cn,
  useI18n,
  type MessageKey,
} from "@/shared/lib";
import { Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  Scatter,
  XAxis,
  YAxis,
} from "recharts";
import { GAME_YAWS, kovaaksSensForScale, sensForYaw } from "../lib/gameSens";
import {
  MIN_BALANCE_RELIABLE_KILLS,
  type SensFinderConfidence,
  type SensFinderResult,
} from "../lib/sensFinder";

const CONFIDENCE_LABELS: Record<SensFinderConfidence, MessageKey> = {
  low: "sensFinder.result.confidenceLow",
  medium: "sensFinder.result.confidenceMedium",
  high: "sensFinder.result.confidenceHigh",
};

const CONFIDENCE_CLASSES: Record<SensFinderConfidence, string> = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-secondary text-foreground",
  high: "bg-primary/15 text-primary",
};

function cm(value: number | null | undefined): string {
  return formatNumber(value ?? null, 2);
}

export function RecommendationWidget({
  result,
  kovaaksScale,
  dpi,
}: {
  result: SensFinderResult;
  kovaaksScale: string | null;
  dpi: number | null;
}) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  if (result.status !== "ok" || result.recommended === null) {
    const message =
      result.reason === "noRuns"
        ? t("sensFinder.insufficient.noRuns")
        : result.reason === "noSens"
          ? t("sensFinder.insufficient.noSens")
          : t("sensFinder.insufficient.notEnoughData", {
              needed: MIN_BALANCE_RELIABLE_KILLS,
              have: result.evidence.reliableKills,
            });
    return (
      <Widget title={t("sensFinder.result.title")}>
        <p className="mt-2 rounded-xl bg-muted-strong p-4 text-sm text-muted-foreground">
          {message}
        </p>
      </Widget>
    );
  }

  const recommended = result.recommended;
  const pct = Math.abs(Math.round(result.changePct ?? 0));
  const directionLabel =
    result.direction === "keep"
      ? t("sensFinder.result.keep")
      : result.direction === "faster"
        ? t("sensFinder.result.faster", { pct })
        : t("sensFinder.result.slower", { pct });
  const kovaaksValue =
    kovaaksScale && kovaaksScale !== "cm/360"
      ? kovaaksSensForScale(recommended, dpi ?? 0, kovaaksScale)
      : null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(recommended.toFixed(2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable; the value stays visible on screen.
    }
  };

  return (
    <Widget title={t("sensFinder.result.title")}>
      <div className="mt-2 flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-3xl font-semibold tabular-nums text-foreground">
            {cm(recommended)}
          </span>
          <span className="text-sm text-muted-foreground">cm/360</span>
          <button
            type="button"
            onClick={handleCopy}
            title={t("sensFinder.result.copy", {
              value: recommended.toFixed(2),
            })}
            aria-label={t("sensFinder.result.copy", {
              value: recommended.toFixed(2),
            })}
            className="inline-flex h-6 w-6 items-center justify-center self-center rounded text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
          {result.confidence && (
            <span
              className={cn(
                "self-center rounded-full px-2 py-0.5 text-[0.6875rem] font-medium",
                CONFIDENCE_CLASSES[result.confidence],
              )}
            >
              {t(CONFIDENCE_LABELS[result.confidence])}
            </span>
          )}
        </div>

        <div className="grid gap-1 text-sm">
          <p className="font-medium text-foreground">{directionLabel}</p>
          <p className="text-muted-foreground">
            {t("sensFinder.result.current", { value: cm(result.current) })}
            {" · "}
            {t("sensFinder.result.range", {
              low: cm(result.low),
              high: cm(result.high),
            })}
          </p>
          {kovaaksValue !== null && kovaaksScale && (
            <p className="text-muted-foreground">
              {t("sensFinder.result.kovaaks", {
                scale: kovaaksScale,
                value: formatNumber(kovaaksValue, 3),
              })}
            </p>
          )}
        </div>

        <ul className="grid gap-1 text-xs text-muted-foreground">
          {result.keptForOptimal &&
            result.evidence.currentOptimalShare !== null && (
              <li>
                {t("sensFinder.result.keptForOptimalNote", {
                  pct: Math.round(result.evidence.currentOptimalShare * 100),
                })}
              </li>
            )}
          {result.extrapolated && <li>{t("sensFinder.result.extrapolatedNote")}</li>}
          {result.balanceUsesPriorSlope &&
            !result.performance &&
            !result.optimal && (
            <li>{t("sensFinder.result.priorSlopeNote")}</li>
          )}
          {result.direction !== "keep" && <li>{t("sensFinder.result.stepNote")}</li>}
        </ul>
      </div>
    </Widget>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg bg-secondary px-3 py-2">
      <div className="text-[0.6875rem] text-muted-foreground">{label}</div>
      <div className="text-sm font-medium tabular-nums text-foreground">
        {value}
      </div>
    </div>
  );
}

export function EvidenceWidget({ result }: { result: SensFinderResult }) {
  const { t } = useI18n();
  const { evidence } = result;
  const signal = (estimate: SensFinderResult["balance"]) =>
    estimate
      ? `${cm(estimate.cm360)} cm/360`
      : t("sensFinder.evidence.signalUnavailable");

  return (
    <Widget title={t("sensFinder.evidence.title")}>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label={t("sensFinder.evidence.runs")} value={evidence.runs} />
        <Stat
          label={t("sensFinder.evidence.runsWithTrace")}
          value={evidence.runsWithTrace}
        />
        <Stat
          label={t("sensFinder.evidence.reliableKills")}
          value={evidence.reliableKills}
        />
        <Stat
          label={t("sensFinder.evidence.scenarios")}
          value={evidence.scenarios}
        />
        <Stat
          label={t("sensFinder.evidence.distinctSens")}
          value={evidence.distinctSens}
        />
        <Stat
          label={t("sensFinder.evidence.spread")}
          value={`${formatNumber(evidence.sensSpreadPct, 0)}%`}
        />
        <Stat
          label={t("sensFinder.evidence.optimalShare")}
          value={
            evidence.optimalShare === null
              ? t("common.missingValue")
              : `${formatNumber(evidence.optimalShare * 100, 0)}%`
          }
        />
        <Stat
          label={t("sensFinder.evidence.currentOptimalShare")}
          value={
            evidence.currentOptimalShare === null
              ? t("common.missingValue")
              : `${formatNumber(evidence.currentOptimalShare * 100, 0)}%`
          }
        />
      </div>
      <div className="mt-3 grid gap-1 text-xs">
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">
            {t("sensFinder.evidence.balanceSignal")}
          </span>
          <span className="font-medium text-foreground">
            {signal(result.balance)}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">
            {t("sensFinder.evidence.performanceSignal")}
          </span>
          <span className="text-right font-medium text-foreground">
            {result.performance
              ? signal(result.performance)
              : evidence.distinctSens < 3
                ? t("sensFinder.evidence.performanceNeedsSpread")
                : t("sensFinder.evidence.signalUnavailable")}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">
            {t("sensFinder.evidence.optimalSignal")}
          </span>
          <span className="text-right font-medium text-foreground">
            {result.optimal
              ? signal(result.optimal)
              : evidence.distinctSens < 3
                ? t("sensFinder.evidence.performanceNeedsSpread")
                : t("sensFinder.evidence.signalUnavailable")}
          </span>
        </div>
      </div>
    </Widget>
  );
}

type BucketPoint = { x: number; share: number; runs: number };
type OptimalPoint = { x: number; optimal: number; runs: number };
type CurvePoint = { x: number; fitted: number };

export function BalanceChartWidget({ result }: { result: SensFinderResult }) {
  const { t } = useI18n();
  const points: BucketPoint[] = result.buckets
    .filter((bucket) => bucket.overshootShare !== null)
    .map((bucket) => ({
      x: bucket.cm360,
      share: (bucket.overshootShare ?? 0) * 100,
      runs: bucket.runs,
    }));
  const optimalPoints: OptimalPoint[] = result.buckets
    .filter((bucket) => bucket.optimalShare !== null)
    .map((bucket) => ({
      x: bucket.cm360,
      optimal: (bucket.optimalShare ?? 0) * 100,
      runs: bucket.runs,
    }));

  return (
    <Widget
      title={t("sensFinder.chart.title")}
      description={t("sensFinder.chart.description")}
    >
      {points.length === 0 && optimalPoints.length === 0 ? (
        <p className="mt-2 rounded-xl bg-muted-strong p-4 text-sm text-muted-foreground">
          {t("sensFinder.chart.empty")}
        </p>
      ) : (
        <div className="mt-2 h-64">
          <BalanceChart
            result={result}
            points={points}
            optimalPoints={optimalPoints}
          />
        </div>
      )}
    </Widget>
  );
}

function BalanceChart({
  result,
  points,
  optimalPoints,
}: {
  result: SensFinderResult;
  points: BucketPoint[];
  optimalPoints: OptimalPoint[];
}) {
  const { t } = useI18n();
  const { ref, animationProps, revealed } = useChartAnimation();
  const curve: CurvePoint[] = result.curve.map((point) => ({
    x: point.cm360,
    fitted: point.overshootShare * 100,
  }));
  const xs = [
    ...points.map((point) => point.x),
    ...optimalPoints.map((point) => point.x),
    ...curve.map((point) => point.x),
    ...(result.recommended ? [result.recommended] : []),
  ];
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const pad = Math.max((maxX - minX) * 0.05, 0.5);
  const config: ChartConfig = {
    share: {
      label: t("sensFinder.chart.overshootShare"),
      color: CHART_SERIES_COLORS.scoreHistory,
    },
    optimal: {
      label: t("sensFinder.chart.optimalShare"),
      color: CHART_SERIES_COLORS.accuracy,
    },
    fitted: {
      label: t("sensFinder.chart.fitted"),
      color: CHART_SERIES_COLORS.neutral,
    },
  };

  return (
    <ChartContainer ref={ref} config={config} className="aspect-auto h-full w-full">
      <ComposedChart
        key={revealed ? "revealed" : "hidden"}
        margin={{ top: 12, right: 12, left: 0, bottom: 4 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="x"
          type="number"
          domain={[Math.max(0, minX - pad), maxX + pad]}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(value) => formatNumber(value, 1)}
        />
        <YAxis
          type="number"
          domain={[0, 100]}
          ticks={[0, 25, 50, 75, 100]}
          tickLine={false}
          axisLine={false}
          width={40}
          tickFormatter={(value) => `${value}%`}
        />
        <ReferenceLine
          y={50}
          stroke="var(--muted-foreground)"
          strokeDasharray={CHART_STYLE.referenceDash}
        />
        {result.recommended !== null && (
          <ReferenceLine
            x={result.recommended}
            stroke="var(--primary)"
            strokeDasharray={CHART_STYLE.referenceDash}
            label={{
              value: t("sensFinder.chart.recommended"),
              position: "insideTopRight",
              fill: "var(--muted-foreground)",
              fontSize: 11,
            }}
          />
        )}
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => {
                const x = Number(payload?.[0]?.payload?.x);
                return Number.isFinite(x) ? `${formatNumber(x, 2)} cm/360` : null;
              }}
              formatter={(value, name, item) => {
                const runs = (item?.payload as BucketPoint | undefined)?.runs;
                return (
                  <div className="grid gap-0.5 text-popover-foreground/75">
                    <span>
                      {config[String(name)]?.label}:{" "}
                      <span className="font-medium text-popover-foreground">
                        {formatNumber(Number(value), 0)}%
                      </span>
                    </span>
                    {name !== "fitted" && runs !== undefined && (
                      <span>{t("sensFinder.chart.tooltipRuns", { count: runs })}</span>
                    )}
                  </div>
                );
              }}
            />
          }
        />
        {curve.length > 0 && (
          <Line
            data={curve}
            dataKey="fitted"
            name="fitted"
            type="monotone"
            dot={false}
            stroke="var(--color-fitted)"
            strokeWidth={CHART_STYLE.lineSecondaryWidth}
            isAnimationActive={false}
          />
        )}
        <Scatter
          data={points}
          dataKey="share"
          name="share"
          fill="var(--color-share)"
          {...animationProps}
        />
        <Scatter
          data={optimalPoints}
          dataKey="optimal"
          name="optimal"
          fill="var(--color-optimal)"
          shape="diamond"
          {...animationProps}
        />
      </ComposedChart>
    </ChartContainer>
  );
}

export function GameSensWidget({
  cm360,
  dpi,
}: {
  cm360: number;
  dpi: number | null;
}) {
  const { t } = useI18n();
  return (
    <Widget
      title={t("sensFinder.games.title")}
      description={
        dpi ? t("sensFinder.games.description", { dpi: formatNumber(dpi, 0) }) : undefined
      }
    >
      {!dpi ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {t("sensFinder.games.noDpi")}
        </p>
      ) : (
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="pb-1 font-normal">{t("sensFinder.games.game")}</th>
              <th className="pb-1 text-right font-normal">
                {t("sensFinder.games.value")}
              </th>
            </tr>
          </thead>
          <tbody>
            {GAME_YAWS.map((game) => (
              <tr key={game.scale} className="border-t border-border/50">
                <td className="py-1 text-foreground">{game.label}</td>
                <td className="py-1 text-right tabular-nums text-foreground">
                  {formatNumber(sensForYaw(cm360, dpi, game.yaw), 3)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Widget>
  );
}

export function AboutWidget() {
  const { t } = useI18n();
  return (
    <Widget title={t("sensFinder.about.title")}>
      <ul className="mt-2 grid list-disc gap-1.5 pl-4 text-xs text-muted-foreground">
        <li>{t("sensFinder.about.flick")}</li>
        <li>{t("sensFinder.about.performance")}</li>
        <li>{t("sensFinder.about.optimal")}</li>
        <li>{t("sensFinder.about.pooling")}</li>
        <li>{t("sensFinder.about.limits")}</li>
      </ul>
    </Widget>
  );
}
