import { computeMouseTraceAnalysis } from "@/features/history/lib/mouseAnalysis";
import {
  getScenarioName,
  readRunAccuracy,
  readRunScore,
  readRunTimestamp,
} from "@/shared/lib/scenarios";
import type {
  MousePoint,
  RunRecord,
  RunStatsEvent,
} from "@/shared/types/ipc";

/*
 * Background sensitivity finder.
 *
 * Unlike `computeSuggestedSens` (an intentionally exaggerated *training*
 * sensitivity for one run), this estimates the sensitivity the player aims
 * best with, using every run they have already played. Nothing has to be
 * played specially: each run is reduced once to a small sample, and samples
 * from any mix of scenarios are pooled.
 *
 * Three independent signals are combined:
 *
 * 1. Flick balance. Each kill is classified as an overshoot or undershoot by
 *    the trace analysis. A sensitivity that is too fast produces mostly
 *    overshoots, one that is too slow mostly undershoots. The log-odds of
 *    overshooting is modelled as linear in ln(cm/360) and the finder solves for
 *    the cm/360 where overshoots and undershoots balance. When every run was
 *    played at one sensitivity the slope cannot be measured, so a prior slope
 *    is used and confidence is capped.
 *
 * 2. Performance. Within each scenario, scores are converted to standardised
 *    residuals after removing a practice trend, then a shared quadratic in
 *    ln(cm/360) is fitted across scenarios. Its peak is used only when the curve
 *    is clearly concave and the peak lies inside the range actually played.
 *    This signal also covers tracking scenarios, which produce no flick data.
 *
 * 3. On-target shots. Kills the trace analysis judged on target (neither an
 *    overshoot nor an undershoot) are good, so a higher on-target share is
 *    better. Per-run on-target log-odds are compared within each scenario after
 *    removing a practice trend, then a shared quadratic in ln(cm/360) is fitted;
 *    its peak counts only when it is clear and inside the played range. The
 *    on-target share at the current sensitivity also sets how readily a change
 *    is suggested: the more shots land on target, the larger a change must be
 *    before the finder recommends moving.
 *
 * All estimates live in ln(cm/360) space and are merged by inverse variance;
 * disagreement between them widens the final range.
 */

/**
 * Bump when `summarizeRunForSensFinder` or the trace analysis it relies on
 * changes, so cached samples are recomputed.
 */
export const SENS_FINDER_SAMPLE_VERSION = 2;

/** Compact, cacheable evidence extracted from one run. */
export type SensFinderSample = {
  v: number;
  filePath: string;
  scenario: string;
  ts: number;
  cm360: number;
  score: number;
  accuracy: number | null;
  /** Confidence- and magnitude-weighted overshoot evidence. */
  overshoot: number;
  /** Confidence- and magnitude-weighted undershoot evidence. */
  undershoot: number;
  /** Confidence-weighted on-target kills. */
  optimal: number;
  /** Kills that passed the confidence gate. */
  reliableKills: number;
  /** Reliable kills classified on target, overshoot and undershoot. */
  optimalKills: number;
  overshootKills: number;
  undershootKills: number;
  hasTrace: boolean;
};

export type SensFinderConfidence = "low" | "medium" | "high";
export type SensFinderDirection = "faster" | "slower" | "keep";
export type SensFinderInsufficientReason =
  | "noRuns"
  | "noSens"
  | "notEnoughData";

export type SensFinderEstimate = {
  cm360: number;
  low: number;
  high: number;
  /** Standard deviation of the estimate in ln(cm/360). */
  logSd: number;
};

export type SensFinderBucket = {
  cm360: number;
  runs: number;
  overshoot: number;
  undershoot: number;
  optimal: number;
  reliableKills: number;
  /** Smoothed overshoot share in [0, 1], null without flick evidence. */
  overshootShare: number | null;
  /** Share of reliable kills on target in [0, 1], null without kills. */
  optimalShare: number | null;
  /** Mean standardised score residual, null without performance data. */
  performance: number | null;
};

export type SensFinderCurvePoint = {
  cm360: number;
  overshootShare: number;
};

export type SensFinderEvidence = {
  runs: number;
  runsWithTrace: number;
  reliableKills: number;
  scenarios: number;
  distinctSens: number;
  /** Ratio between the fastest and slowest sensitivity played, as a percent. */
  sensSpreadPct: number;
  /** Share of all reliable kills on target, null without kills. */
  optimalShare: number | null;
  /** Share of reliable kills on target at the current sensitivity. */
  currentOptimalShare: number | null;
};

export type SensFinderResult = {
  status: "ok" | "insufficient";
  reason: SensFinderInsufficientReason | null;
  current: number | null;
  recommended: number | null;
  low: number | null;
  high: number | null;
  changePct: number | null;
  direction: SensFinderDirection | null;
  confidence: SensFinderConfidence | null;
  balance: SensFinderEstimate | null;
  performance: SensFinderEstimate | null;
  /** Peak of the on-target share curve, when clear. */
  optimal: SensFinderEstimate | null;
  /**
   * True when a high on-target share at the current sensitivity is what kept
   * the finder from recommending a change.
   */
  keptForOptimal: boolean;
  /** True when the balance slope came only from the prior (one sensitivity). */
  balanceUsesPriorSlope: boolean;
  /** True when an estimate had to be pulled back toward the played range. */
  extrapolated: boolean;
  buckets: SensFinderBucket[];
  curve: SensFinderCurvePoint[];
  evidence: SensFinderEvidence;
};

export type SensFinderOptions = {
  /**
   * Reference time for recency weighting (ms since epoch). Defaults to the
   * newest sample, so a break from training does not make all data look old.
   */
  now?: number;
  /** Recency half-life in days. Older runs count for less. */
  halfLifeDays?: number;
};

const MIN_KILL_CONFIDENCE = 0.5;
const DEFAULT_HALF_LIFE_DAYS = 45;
/** Bucket width in ln(cm/360); 0.02 groups sensitivities within about 2%. */
const BUCKET_LOG_WIDTH = 0.02;
/**
 * Prior slope of overshoot log-odds per unit of ln(cm/360). A value of -4 means
 * playing 25% faster moves a balanced player to roughly 70% overshoots.
 */
const PRIOR_BALANCE_SLOPE = -4;
const PRIOR_BALANCE_SLOPE_SD = 1.5;
/** The slope must stay clearly negative; flatter fits explode the solution. */
const MAX_BALANCE_SLOPE = -1;
/** Minimum weighted overshoot + undershoot evidence before balancing. */
const MIN_BALANCE_EVIDENCE = 12;
export const MIN_BALANCE_RELIABLE_KILLS = 30;
/** How far beyond the played range an estimate may reach (ln units, ~30%). */
const MAX_EXTRAPOLATION = Math.log(1.3);
const MIN_PERF_RUNS_PER_SCENARIO = 4;
const MIN_PERF_DISTINCT_BUCKETS = 3;
const MIN_PERF_SPREAD = Math.log(1.08);
/** Minimum relative change before suggesting a different sensitivity. */
const KEEP_THRESHOLD = 0.03;
/** Reliable kills a run needs before its on-target share is used. */
const MIN_OPTIMAL_KILLS_PER_RUN = 5;
const MIN_OPTIMAL_RUNS_PER_SCENARIO = 3;
/** Reliable kills at the current sensitivity before its on-target share counts. */
const MIN_CURRENT_OPTIMAL_KILLS = 20;
/**
 * On-target share where the keep threshold starts to widen, and the share at
 * which the extra margin is at its maximum.
 */
const OPTIMAL_KEEP_FROM = 0.45;
const OPTIMAL_KEEP_FULL = 0.8;
/** Largest extra change required when shots are mostly on target. */
const OPTIMAL_KEEP_EXTRA = 0.04;

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function normalizeScenario(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Reduce one run to a finder sample. Runs without a usable cm/360 return null.
 * Runs without a trace still contribute performance evidence.
 */
export function summarizeRunForSensFinder(
  run: RunRecord,
  events: RunStatsEvent[],
  points: MousePoint[],
): SensFinderSample | null {
  const summary = run.stats?.summary;
  const cm360 = Number(summary?.cm360 ?? 0);
  if (!summary || !finite(cm360) || cm360 <= 0) return null;

  let overshoot = 0;
  let undershoot = 0;
  let optimal = 0;
  let reliableKills = 0;
  let optimalKills = 0;
  let overshootKills = 0;
  let undershootKills = 0;

  const analysis =
    points.length > 1 && events.length > 0
      ? computeMouseTraceAnalysis(
          summary,
          events,
          points,
          run.performances?.header,
        )
      : null;

  if (analysis) {
    for (const kill of analysis.kills) {
      if (kill.classification === "unknown") continue;
      if (kill.confidence < MIN_KILL_CONFIDENCE) continue;
      reliableKills++;
      const radius = Math.max(kill.estRadius, 1);
      if (kill.classification === "overshoot") {
        overshootKills++;
        overshoot +=
          kill.confidence * clamp(kill.overshootPixels / radius, 0.5, 2.5);
      } else if (kill.classification === "undershoot") {
        undershootKills++;
        undershoot +=
          kill.confidence * clamp(kill.undershootPixels / radius, 0.5, 2.5);
      } else {
        optimalKills++;
        optimal += kill.confidence;
      }
    }
  }

  const score = readRunScore(run);
  return {
    v: SENS_FINDER_SAMPLE_VERSION,
    filePath: run.filePath,
    scenario: getScenarioName(run).trim(),
    ts: readRunTimestamp(run),
    cm360,
    score: finite(score) ? score : 0,
    accuracy: readRunAccuracy(run),
    overshoot: round(overshoot),
    undershoot: round(undershoot),
    optimal: round(optimal),
    reliableKills,
    optimalKills,
    overshootKills,
    undershootKills,
    hasTrace: points.length > 1,
  };
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function recencyWeight(ts: number, now: number, halfLifeDays: number): number {
  if (!finite(ts) || ts <= 0 || ts >= now) return 1;
  const ageDays = (now - ts) / 86_400_000;
  return Math.max(0.05, Math.pow(0.5, ageDays / halfLifeDays));
}

type WeightedSample = SensFinderSample & { x: number; w: number };

function bucketKey(x: number): number {
  return Math.round(x / BUCKET_LOG_WIDTH);
}

/** Pool samples from any mix of scenarios into one sensitivity estimate. */
export function computeSensFinder(
  samples: SensFinderSample[],
  options: SensFinderOptions = {},
): SensFinderResult {
  const valid = samples.filter(
    (sample) => finite(sample.cm360) && sample.cm360 > 0,
  );
  const now =
    options.now ??
    valid.reduce((latest, sample) => Math.max(latest, sample.ts || 0), 0);
  const halfLife = options.halfLifeDays ?? DEFAULT_HALF_LIFE_DAYS;

  const weighted: WeightedSample[] = valid.map((sample) => ({
    ...sample,
    x: Math.log(sample.cm360),
    w: recencyWeight(sample.ts, now || Date.now(), halfLife),
  }));

  const latest = [...weighted].sort((a, b) => b.ts - a.ts)[0];
  const current = latest ? latest.cm360 : null;
  const buckets = buildBuckets(weighted);
  const currentKey = current === null ? null : bucketKey(Math.log(current));
  const evidence = buildEvidence(weighted, buckets, currentKey);

  const empty = (reason: SensFinderInsufficientReason): SensFinderResult => ({
    status: "insufficient",
    reason,
    current,
    recommended: null,
    low: null,
    high: null,
    changePct: null,
    direction: null,
    confidence: null,
    balance: null,
    performance: null,
    optimal: null,
    keptForOptimal: false,
    balanceUsesPriorSlope: false,
    extrapolated: false,
    buckets: buckets.map((bucket) => bucket.view),
    curve: [],
    evidence,
  });

  if (samples.length === 0) return empty("noRuns");
  if (weighted.length === 0 || current === null) return empty("noSens");

  const xs = weighted.map((sample) => sample.x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const lowerBound = minX - MAX_EXTRAPOLATION;
  const upperBound = maxX + MAX_EXTRAPOLATION;

  const balanceFit = fitBalance(buckets, evidence.reliableKills);
  const performanceFit = fitPerformance(weighted, minX, maxX);
  const optimalFit = fitOptimal(weighted, minX, maxX);

  const estimates: Array<{ x: number; sd: number }> = [];
  let extrapolated = false;
  let balance: SensFinderEstimate | null = null;
  if (balanceFit) {
    const x = clamp(balanceFit.x, lowerBound, upperBound);
    if (x !== balanceFit.x) extrapolated = true;
    const sd = balanceFit.sd + Math.abs(balanceFit.x - x);
    balance = toEstimate(x, sd);
    estimates.push({ x, sd });
  }
  let performance: SensFinderEstimate | null = null;
  if (performanceFit) {
    performance = toEstimate(performanceFit.x, performanceFit.sd);
    estimates.push({ x: performanceFit.x, sd: performanceFit.sd });
  }
  let optimal: SensFinderEstimate | null = null;
  if (optimalFit) {
    optimal = toEstimate(optimalFit.x, optimalFit.sd);
    estimates.push({ x: optimalFit.x, sd: optimalFit.sd });
  }

  if (estimates.length === 0) return empty("notEnoughData");

  let precision = 0;
  let sum = 0;
  for (const estimate of estimates) {
    const p = 1 / (estimate.sd * estimate.sd);
    precision += p;
    sum += estimate.x * p;
  }
  let combinedX = sum / precision;
  let combinedSd = Math.sqrt(1 / precision);
  if (estimates.length > 1) {
    // Disagreement between the signals widens the range: add the spread of
    // the individual estimates around their mean.
    const mean =
      estimates.reduce((total, estimate) => total + estimate.x, 0) /
      estimates.length;
    const spread =
      estimates.reduce((total, estimate) => total + (estimate.x - mean) ** 2, 0) /
      estimates.length;
    combinedSd = Math.sqrt(combinedSd * combinedSd + spread);
  }
  combinedX = clamp(combinedX, lowerBound, upperBound);

  const combined = toEstimate(combinedX, combinedSd);
  const changeRatio = combined.cm360 / current - 1;
  const baseKeep = Math.max(KEEP_THRESHOLD, Math.min(0.08, combinedSd));
  // Mostly on-target shots at the current sensitivity are good: require a
  // larger change before recommending a move. A low on-target share adds no
  // margin, so the other signals decide.
  const keepThreshold = baseKeep + optimalKeepMargin(evidence.currentOptimalShare);
  const direction: SensFinderDirection =
    Math.abs(changeRatio) < keepThreshold
      ? "keep"
      : changeRatio < 0
        ? "faster"
        : "slower";
  const keptForOptimal =
    direction === "keep" && Math.abs(changeRatio) >= baseKeep;

  const usesPriorSlope = balanceFit?.usesPriorSlope ?? false;
  const confidence = gradeConfidence(combinedSd, {
    usesPriorSlope: usesPriorSlope && !performanceFit && !optimalFit,
    extrapolated,
    reliableKills: evidence.reliableKills,
    runs: evidence.runs,
  });

  return {
    status: "ok",
    reason: null,
    current,
    recommended: combined.cm360,
    low: combined.low,
    high: combined.high,
    changePct: changeRatio * 100,
    direction,
    confidence,
    balance,
    performance,
    optimal,
    keptForOptimal,
    balanceUsesPriorSlope: usesPriorSlope,
    extrapolated,
    buckets: buckets.map((bucket) => bucket.view),
    curve: balanceFit ? buildCurve(balanceFit, lowerBound, upperBound) : [],
    evidence,
  };
}

/** Extra change required before moving, from the current on-target share. */
export function optimalKeepMargin(share: number | null): number {
  if (share === null) return 0;
  const t = clamp(
    (share - OPTIMAL_KEEP_FROM) / (OPTIMAL_KEEP_FULL - OPTIMAL_KEEP_FROM),
    0,
    1,
  );
  return OPTIMAL_KEEP_EXTRA * t;
}

function toEstimate(x: number, sd: number): SensFinderEstimate {
  const spread = Math.max(sd, 0.02);
  return {
    cm360: Math.exp(x),
    low: Math.exp(x - spread),
    high: Math.exp(x + spread),
    logSd: sd,
  };
}

function gradeConfidence(
  sd: number,
  context: {
    usesPriorSlope: boolean;
    extrapolated: boolean;
    reliableKills: number;
    runs: number;
  },
): SensFinderConfidence {
  let grade: SensFinderConfidence =
    sd <= 0.06 ? "high" : sd <= 0.12 ? "medium" : "low";
  if (context.usesPriorSlope && grade === "high") grade = "medium";
  if (context.runs < 10 && grade === "high") grade = "medium";
  if (context.extrapolated) grade = "low";
  return grade;
}

type InternalBucket = {
  key: number;
  x: number;
  overshoot: number;
  undershoot: number;
  weight: number;
  view: SensFinderBucket;
};

function buildBuckets(samples: WeightedSample[]): InternalBucket[] {
  const groups = new Map<number, WeightedSample[]>();
  for (const sample of samples) {
    const key = bucketKey(sample.x);
    const group = groups.get(key);
    if (group) group.push(sample);
    else groups.set(key, [sample]);
  }

  const residuals = performanceResiduals(samples);
  const buckets: InternalBucket[] = [];
  for (const [key, group] of groups) {
    let weight = 0;
    let xSum = 0;
    let overshoot = 0;
    let undershoot = 0;
    let rawOptimal = 0;
    let reliableKills = 0;
    let rawOvershoot = 0;
    let rawUndershoot = 0;
    let optimalKills = 0;
    let classifiedKills = 0;
    let perfSum = 0;
    let perfWeight = 0;
    for (const sample of group) {
      weight += sample.w;
      xSum += sample.x * sample.w;
      overshoot += sample.overshoot * sample.w;
      undershoot += sample.undershoot * sample.w;
      rawOptimal += sample.optimal;
      rawOvershoot += sample.overshoot;
      rawUndershoot += sample.undershoot;
      reliableKills += sample.reliableKills;
      optimalKills += sample.optimalKills;
      classifiedKills += classifiedKillCount(sample);
      const residual = residuals.get(sample);
      if (residual !== undefined) {
        perfSum += residual * sample.w;
        perfWeight += sample.w;
      }
    }
    const x = weight > 0 ? xSum / weight : key * BUCKET_LOG_WIDTH;
    const flick = rawOvershoot + rawUndershoot;
    buckets.push({
      key,
      x,
      overshoot,
      undershoot,
      weight,
      view: {
        cm360: Math.exp(x),
        runs: group.length,
        overshoot: round(rawOvershoot),
        undershoot: round(rawUndershoot),
        optimal: round(rawOptimal),
        reliableKills,
        overshootShare:
          flick > 0 ? (rawOvershoot + 0.5) / (flick + 1) : null,
        optimalShare:
          classifiedKills > 0 ? optimalKills / classifiedKills : null,
        performance: perfWeight > 0 ? perfSum / perfWeight : null,
      },
    });
  }
  return buckets.sort((a, b) => a.x - b.x);
}

function classifiedKillCount(sample: SensFinderSample): number {
  return (
    (sample.optimalKills ?? 0) +
    (sample.overshootKills ?? 0) +
    (sample.undershootKills ?? 0)
  );
}

function buildEvidence(
  samples: WeightedSample[],
  buckets: InternalBucket[],
  currentKey: number | null,
): SensFinderEvidence {
  const scenarios = new Set(
    samples.map((sample) => normalizeScenario(sample.scenario)),
  );
  const xs = samples.map((sample) => sample.x);
  const spread = xs.length > 0 ? Math.max(...xs) - Math.min(...xs) : 0;
  let optimalKills = 0;
  let classified = 0;
  let currentOptimal = 0;
  let currentClassified = 0;
  for (const sample of samples) {
    const kills = classifiedKillCount(sample);
    optimalKills += sample.optimalKills ?? 0;
    classified += kills;
    if (currentKey !== null && bucketKey(sample.x) === currentKey) {
      currentOptimal += sample.optimalKills ?? 0;
      currentClassified += kills;
    }
  }
  return {
    runs: samples.length,
    runsWithTrace: samples.filter((sample) => sample.hasTrace).length,
    reliableKills: samples.reduce(
      (total, sample) => total + sample.reliableKills,
      0,
    ),
    scenarios: scenarios.size,
    distinctSens: buckets.length,
    sensSpreadPct: (Math.exp(spread) - 1) * 100,
    optimalShare: classified > 0 ? optimalKills / classified : null,
    currentOptimalShare:
      currentClassified >= MIN_CURRENT_OPTIMAL_KILLS
        ? currentOptimal / currentClassified
        : null,
  };
}

type BalanceFit = {
  x: number;
  sd: number;
  intercept: number;
  slope: number;
  center: number;
  usesPriorSlope: boolean;
};

/**
 * Weighted least squares on per-bucket overshoot log-odds with a Gaussian
 * prior on the slope, then solve for zero log-odds (a 50/50 balance).
 */
export function fitBalance(
  buckets: Array<Pick<InternalBucket, "x" | "overshoot" | "undershoot">>,
  reliableKills: number,
): BalanceFit | null {
  const usable = buckets.filter(
    (bucket) => bucket.overshoot + bucket.undershoot > 0,
  );
  const totalEvidence = usable.reduce(
    (total, bucket) => total + bucket.overshoot + bucket.undershoot,
    0,
  );
  if (
    usable.length === 0 ||
    totalEvidence < MIN_BALANCE_EVIDENCE ||
    reliableKills < MIN_BALANCE_RELIABLE_KILLS
  ) {
    return null;
  }

  const rows = usable.map((bucket) => {
    const o = bucket.overshoot + 0.5;
    const u = bucket.undershoot + 0.5;
    return {
      x: bucket.x,
      y: Math.log(o / u),
      // Inverse of the approximate variance of an empirical log-odds.
      w: 1 / (1 / o + 1 / u),
    };
  });

  const weightSum = rows.reduce((total, row) => total + row.w, 0);
  const center = rows.reduce((total, row) => total + row.x * row.w, 0) /
    weightSum;
  const intercept =
    rows.reduce((total, row) => total + row.y * row.w, 0) / weightSum;

  const priorPrecision = 1 / (PRIOR_BALANCE_SLOPE_SD * PRIOR_BALANCE_SLOPE_SD);
  let sxx = 0;
  let sxy = 0;
  for (const row of rows) {
    const dx = row.x - center;
    sxx += row.w * dx * dx;
    sxy += row.w * dx * (row.y - intercept);
  }
  const slopePrecision = sxx + priorPrecision;
  const slope = Math.min(
    MAX_BALANCE_SLOPE,
    (sxy + PRIOR_BALANCE_SLOPE * priorPrecision) / slopePrecision,
  );
  // With essentially one sensitivity the data says nothing about the slope.
  const usesPriorSlope = sxx < priorPrecision * 0.5;

  const x = center - intercept / slope;
  const varIntercept = 1 / weightSum;
  const varSlope = 1 / slopePrecision;
  const offset = x - center;
  const sd = Math.sqrt(
    (varIntercept + offset * offset * varSlope) / (slope * slope),
  );

  return { x, sd, intercept, slope, center, usesPriorSlope };
}

function buildCurve(
  fit: BalanceFit,
  lower: number,
  upper: number,
): SensFinderCurvePoint[] {
  const points: SensFinderCurvePoint[] = [];
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const x = lower + ((upper - lower) * i) / steps;
    const logOdds = fit.intercept + fit.slope * (x - fit.center);
    points.push({
      cm360: Math.exp(x),
      overshootShare: 1 / (1 + Math.exp(-logOdds)),
    });
  }
  return points;
}

/**
 * Standardised per-run score residuals. Each scenario's ln(score) is detrended
 * against practice (log of play order) and scaled by its own spread so very
 * different scenarios can share one sensitivity curve.
 */
function performanceResiduals(
  samples: WeightedSample[],
): Map<WeightedSample, number> {
  const byScenario = new Map<string, WeightedSample[]>();
  for (const sample of samples) {
    if (!finite(sample.score) || sample.score <= 0) continue;
    const key = normalizeScenario(sample.scenario);
    if (!key) continue;
    const group = byScenario.get(key);
    if (group) group.push(sample);
    else byScenario.set(key, [sample]);
  }

  const residuals = new Map<WeightedSample, number>();
  for (const group of byScenario.values()) {
    if (group.length < MIN_PERF_RUNS_PER_SCENARIO) continue;
    const ordered = [...group].sort((a, b) => a.ts - b.ts);
    const ys = ordered.map((sample) => Math.log(sample.score));
    const ts = ordered.map((_, index) => Math.log(1 + index));
    const detrended = removeLinearTrend(ys, ts);
    const mean = detrended.reduce((a, b) => a + b, 0) / detrended.length;
    const variance =
      detrended.reduce((total, value) => total + (value - mean) ** 2, 0) /
      Math.max(1, detrended.length - 1);
    const sd = Math.sqrt(variance);
    if (!(sd > 1e-6)) continue;
    ordered.forEach((sample, index) => {
      residuals.set(sample, (detrended[index] - mean) / sd);
    });
  }
  return residuals;
}

function removeLinearTrend(ys: number[], ts: number[]): number[] {
  const n = ys.length;
  const meanT = ts.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let stt = 0;
  let sty = 0;
  for (let i = 0; i < n; i++) {
    stt += (ts[i] - meanT) ** 2;
    sty += (ts[i] - meanT) * (ys[i] - meanY);
  }
  const slope = stt > 0 ? sty / stt : 0;
  return ys.map((y, i) => y - slope * (ts[i] - meanT));
}

type PerformanceFit = { x: number; sd: number };

/**
 * Fit residual = c + d·dx + e·dx² (dx = ln cm/360 − mean) across all scenarios
 * and return the peak when the curve is clearly concave and peaks inside the
 * played range.
 */
export function fitPerformance(
  samples: WeightedSample[],
  minX: number,
  maxX: number,
): PerformanceFit | null {
  if (maxX - minX < MIN_PERF_SPREAD) return null;
  const residuals = performanceResiduals(samples);
  const rows: Array<{ x: number; y: number; w: number }> = [];
  const keys = new Set<number>();
  for (const sample of samples) {
    const residual = residuals.get(sample);
    if (residual === undefined) continue;
    rows.push({ x: sample.x, y: residual, w: sample.w });
    keys.add(bucketKey(sample.x));
  }
  if (keys.size < MIN_PERF_DISTINCT_BUCKETS || rows.length < 8) return null;
  return fitQuadraticPeak(rows, minX, maxX);
}

/**
 * On-target share curve. Each run with enough reliable kills contributes the
 * log-odds of a kill landing on target. Within each scenario those values are
 * centred and detrended against practice, so only how the on-target share
 * moves with sensitivity remains; the shared quadratic's peak is the estimate.
 */
export function fitOptimal(
  samples: WeightedSample[],
  minX: number,
  maxX: number,
): PerformanceFit | null {
  if (maxX - minX < MIN_PERF_SPREAD) return null;

  const byScenario = new Map<string, WeightedSample[]>();
  for (const sample of samples) {
    if (classifiedKillCount(sample) < MIN_OPTIMAL_KILLS_PER_RUN) continue;
    const key = normalizeScenario(sample.scenario);
    if (!key) continue;
    const group = byScenario.get(key);
    if (group) group.push(sample);
    else byScenario.set(key, [sample]);
  }

  const rows: Array<{ x: number; y: number; w: number }> = [];
  const keys = new Set<number>();
  for (const group of byScenario.values()) {
    if (group.length < MIN_OPTIMAL_RUNS_PER_SCENARIO) continue;
    const ordered = [...group].sort((a, b) => a.ts - b.ts);
    const ys = ordered.map((sample) => {
      const n = classifiedKillCount(sample);
      return Math.log((sample.optimalKills + 0.5) / (n - sample.optimalKills + 0.5));
    });
    const ts = ordered.map((_, index) => Math.log(1 + index));
    const detrended = removeLinearTrend(ys, ts);
    const mean = detrended.reduce((a, b) => a + b, 0) / detrended.length;
    ordered.forEach((sample, index) => {
      const n = classifiedKillCount(sample);
      const p = (sample.optimalKills + 0.5) / (n + 1);
      // Binomial information of a log-odds: more kills, more weight.
      rows.push({
        x: sample.x,
        y: detrended[index] - mean,
        w: sample.w * n * p * (1 - p),
      });
      keys.add(bucketKey(sample.x));
    });
  }
  if (keys.size < MIN_PERF_DISTINCT_BUCKETS || rows.length < 8) return null;
  return fitQuadraticPeak(rows, minX, maxX);
}

/**
 * Weighted quadratic y = c + d·dx + e·dx² and its peak, returned only when the
 * curve is clearly concave and peaks near the played range.
 */
function fitQuadraticPeak(
  rows: Array<{ x: number; y: number; w: number }>,
  minX: number,
  maxX: number,
): PerformanceFit | null {
  const weightSum = rows.reduce((total, row) => total + row.w, 0);
  const center =
    rows.reduce((total, row) => total + row.x * row.w, 0) / weightSum;

  // Normal equations for [c, d, e].
  const xtx = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const xty = [0, 0, 0];
  for (const row of rows) {
    const dx = row.x - center;
    const basis = [1, dx, dx * dx];
    for (let i = 0; i < 3; i++) {
      xty[i] += row.w * basis[i] * row.y;
      for (let j = 0; j < 3; j++) xtx[i][j] += row.w * basis[i] * basis[j];
    }
  }
  const inverse = invert3(xtx);
  if (!inverse) return null;
  const beta = [0, 1, 2].map((i) =>
    inverse[i].reduce((total, value, j) => total + value * xty[j], 0),
  );

  let rss = 0;
  for (const row of rows) {
    const dx = row.x - center;
    const fitted = beta[0] + beta[1] * dx + beta[2] * dx * dx;
    rss += row.w * (row.y - fitted) ** 2;
  }
  // Weights are relative, so the residual variance is estimated from the
  // data: Cov(beta) = rss / (n - p) · (XᵀWX)⁻¹.
  const scale = rss / Math.max(1, rows.length - 3);

  const [, d, e] = beta;
  const varD = inverse[1][1] * scale;
  const varE = inverse[2][2] * scale;
  const covDE = inverse[1][2] * scale;
  if (!(e < 0) || !(varE > 0)) return null;
  // Require clear concavity: e at least two standard errors below zero.
  if (e / Math.sqrt(varE) > -2) return null;

  const peakOffset = -d / (2 * e);
  const x = center + peakOffset;
  const span = maxX - minX;
  if (x < minX - span * 0.1 || x > maxX + span * 0.1) return null;

  const gD = -1 / (2 * e);
  const gE = d / (2 * e * e);
  const variance = gD * gD * varD + gE * gE * varE + 2 * gD * gE * covDE;
  if (!(variance > 0)) return null;
  return { x, sd: Math.max(0.02, Math.sqrt(variance)) };
}

function invert3(m: number[][]): number[][] | null {
  const [a, b, c] = m[0];
  const [d, e, f] = m[1];
  const [g, h, i] = m[2];
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (!finite(det) || Math.abs(det) < 1e-12) return null;
  const inv = 1 / det;
  return [
    [A * inv, -(b * i - c * h) * inv, (b * f - c * e) * inv],
    [B * inv, (a * i - c * g) * inv, -(a * f - c * d) * inv],
    [C * inv, -(a * h - b * g) * inv, (a * e - b * d) * inv],
  ];
}

/** Scenario names a scope matches, compared case-insensitively. */
export function matchesScenarioScope(
  scenario: string,
  allowed: ReadonlySet<string> | null,
): boolean {
  if (!allowed) return true;
  return allowed.has(normalizeScenario(scenario));
}

export function toScenarioSet(names: Iterable<string>): Set<string> {
  const set = new Set<string>();
  for (const name of names) {
    const key = normalizeScenario(name);
    if (key) set.add(key);
  }
  return set;
}
