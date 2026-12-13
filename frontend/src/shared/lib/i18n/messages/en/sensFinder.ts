import { plural } from "../../plural";
import { WidenDeep } from "../types";

/**
 * Sens Finder strings: background sensitivity recommendation built from runs
 * the player has already played.
 */
export const sensFinder = {
  page: {
    title: "Sens Finder",
    subtitle:
      "Finds the sensitivity you aim best with from the runs you've already played. No special test needed: keep training and the estimate updates.",
    loadingHistory: "Loading run history…",
  },
  scope: {
    label: "Analyze",
    all: "All scenarios",
    playlist: "Training pack",
    benchmark: "Benchmark",
    scenario: "Scenario",
    choose: "Choose…",
    noPlaylists:
      "No Kovaak's training packs were found in your install folder. Check the Kovaak's install path in Settings.",
    noBenchmarkScenarios: "Loading benchmark scenarios…",
    scenarioCount: plural({
      one: "1 scenario in this selection",
      other: "{count} scenarios in this selection",
    }),
  },
  progress: {
    analyzing: "Analyzing runs in the background… {done} of {total}",
    done: plural({ one: "1 run analyzed", other: "{count} runs analyzed" }),
    failed: plural({
      one: "1 run could not be read and will be retried later.",
      other: "{count} runs could not be read and will be retried later.",
    }),
  },
  result: {
    title: "Recommended sensitivity",
    range: "Likely range {low}–{high} cm/360",
    current: "Current {value} cm/360",
    faster: "{pct}% faster",
    slower: "{pct}% slower",
    keep: "Keep your current sensitivity",
    confidenceLow: "Low confidence",
    confidenceMedium: "Medium confidence",
    confidenceHigh: "High confidence",
    copy: "Copy {value}",
    kovaaks: "In Kovaak's ({scale}): {value}",
    priorSlopeNote:
      "All of these runs used about the same sensitivity, so the size of the change is estimated. Play some runs at the suggested sensitivity to sharpen it.",
    extrapolatedNote:
      "Your best sensitivity may lie beyond what you've played. Move toward it in steps and let the finder re-check.",
    stepNote:
      "Change in small steps (about 5–10% at a time) and give each step a few sessions before judging it.",
    keptForOptimalNote:
      "{pct}% of your reliable kills at this sensitivity were on target, so a change this small isn't worth making.",
  },
  insufficient: {
    noRuns: "No runs in this selection yet. Play some scenarios and come back.",
    noSens: "These runs don't record a sensitivity, so nothing can be estimated.",
    notEnoughData:
      "Not enough reliable data yet. Keep training with mouse tracking on: flicking needs about {needed} reliable kills (you have {have}), and score-based estimates need runs at a few different sensitivities.",
  },
  evidence: {
    title: "Evidence",
    runs: "Runs used",
    runsWithTrace: "With mouse trace",
    reliableKills: "Reliable kills",
    scenarios: "Scenarios",
    distinctSens: "Sensitivities played",
    spread: "Sensitivity spread",
    balanceSignal: "Flick balance",
    performanceSignal: "Score curve",
    signalUnavailable: "Not enough data",
    performanceNeedsSpread:
      "Needs runs at several different sensitivities",
    optimalShare: "On-target kills",
    currentOptimalShare: "On target at current sens",
    optimalSignal: "On-target curve",
  },
  chart: {
    title: "Shot results by sensitivity",
    description:
      "Dots: share of reliable misses that overshot. Diamonds: share of reliable kills that landed on target. The fitted line crosses 50% where overshoots and undershoots balance.",
    xAxis: "cm/360",
    overshootShare: "Overshoot share",
    fitted: "Fitted balance",
    recommended: "Recommended",
    tooltipRuns: plural({ one: "1 run", other: "{count} runs" }),
    empty: "No flick data yet. Runs need a mouse trace and kill events.",
    optimalShare: "On-target share",
  },
  games: {
    title: "In your games",
    description: "Same cm/360 at {dpi} DPI (from your latest run).",
    noDpi: "Your runs don't record DPI, so in-game values can't be calculated.",
    game: "Game",
    value: "Sensitivity",
  },
  about: {
    title: "How it works",
    flick:
      "Flick balance: every kill is checked for overshooting or undershooting. Too fast a sensitivity makes you overshoot more, too slow makes you undershoot more. The finder looks for the sensitivity where the two balance.",
    performance:
      "Score curve: scores from each scenario are compared after removing your improvement over time, so very different scenarios, tracking included, can share one curve. Its peak counts only when it's clear.",
    pooling:
      "Runs from any scenario in the selection are pooled, and recent runs count more than old ones.",
    limits:
      "Limits: Kovaak's doesn't record target positions, so flick errors are inferred from mouse movement alone. Treat the result as a guide, not a final answer.",
    optimal:
      "On-target shots: kills that were neither an overshoot nor an undershoot count as good. The finder looks for the sensitivity where the most of your kills land on target, and the more shots land on target at your current sensitivity, the bigger a change has to be before it suggests one.",
  },
} as const;

export type SensFinderMessages = WidenDeep<typeof sensFinder>;
