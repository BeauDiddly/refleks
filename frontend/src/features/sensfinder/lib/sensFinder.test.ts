import type { RunRecord } from "@/shared/types/ipc";
import { describe, expect, it } from "vitest";
import {
  SENS_FINDER_SAMPLE_VERSION,
  computeSensFinder,
  matchesScenarioScope,
  optimalKeepMargin,
  summarizeRunForSensFinder,
  toScenarioSet,
  type SensFinderSample,
} from "./sensFinder";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 10, 1);

let counter = 0;
function sample(overrides: Partial<SensFinderSample>): SensFinderSample {
  counter += 1;
  return {
    v: SENS_FINDER_SAMPLE_VERSION,
    filePath: `run-${counter}.refleks`,
    scenario: "Flick Scenario",
    ts: NOW - counter * 60_000,
    cm360: 40,
    score: 1000,
    accuracy: 80,
    overshoot: 0,
    undershoot: 0,
    optimal: 5,
    reliableKills: 20,
    optimalKills: 0,
    overshootKills: 0,
    undershootKills: 0,
    hasTrace: true,
    ...overrides,
  };
}

/** Flick evidence drawn from a logistic model balanced at `balanceCm`. */
function flickRuns(cm360: number, balanceCm: number, runs = 6) {
  const logOdds = -4 * (Math.log(cm360) - Math.log(balanceCm));
  const share = 1 / (1 + Math.exp(-logOdds));
  const evidence = 12;
  return Array.from({ length: runs }, () =>
    sample({
      cm360,
      overshoot: evidence * share,
      undershoot: evidence * (1 - share),
      score: 0,
    }),
  );
}

describe("computeSensFinder", () => {
  it("reports when there are no runs", () => {
    const result = computeSensFinder([], { now: NOW });
    expect(result.status).toBe("insufficient");
    expect(result.reason).toBe("noRuns");
  });

  it("needs enough flick evidence before recommending", () => {
    const result = computeSensFinder(
      [sample({ overshoot: 2, undershoot: 1, reliableKills: 4, score: 0 })],
      { now: NOW },
    );
    expect(result.status).toBe("insufficient");
    expect(result.reason).toBe("notEnoughData");
    expect(result.current).toBe(40);
  });

  it("suggests a slower sensitivity when one sens mostly overshoots", () => {
    const runs = Array.from({ length: 8 }, () =>
      sample({ overshoot: 7, undershoot: 3, score: 0 }),
    );
    const result = computeSensFinder(runs, { now: NOW });
    expect(result.status).toBe("ok");
    expect(result.direction).toBe("slower");
    expect(result.recommended!).toBeGreaterThan(40);
    expect(result.recommended!).toBeLessThan(40 * 1.3);
    expect(result.balanceUsesPriorSlope).toBe(true);
    expect(result.confidence).not.toBe("high");
  });

  it("suggests a faster sensitivity when one sens mostly undershoots", () => {
    const runs = Array.from({ length: 8 }, () =>
      sample({ overshoot: 2, undershoot: 8, score: 0 }),
    );
    const result = computeSensFinder(runs, { now: NOW });
    expect(result.direction).toBe("faster");
    expect(result.recommended!).toBeLessThan(40);
  });

  it("keeps a balanced sensitivity", () => {
    const runs = Array.from({ length: 8 }, () =>
      sample({ overshoot: 5, undershoot: 5, score: 0 }),
    );
    const result = computeSensFinder(runs, { now: NOW });
    expect(result.direction).toBe("keep");
    expect(result.recommended!).toBeCloseTo(40, 0);
  });

  it("finds the balance point across several sensitivities", () => {
    const runs = [30, 35, 45, 50].flatMap((cm) => flickRuns(cm, 41));
    const result = computeSensFinder(runs, { now: NOW });
    expect(result.status).toBe("ok");
    expect(result.balanceUsesPriorSlope).toBe(false);
    expect(result.recommended!).toBeGreaterThan(41 * 0.95);
    expect(result.recommended!).toBeLessThan(41 * 1.05);
    expect(result.low!).toBeLessThan(result.recommended!);
    expect(result.high!).toBeGreaterThan(result.recommended!);
    expect(result.evidence.distinctSens).toBe(4);
    expect(result.curve.length).toBeGreaterThan(0);
  });

  it("never extrapolates far beyond the sensitivities played", () => {
    const runs = Array.from({ length: 40 }, () =>
      sample({ overshoot: 20, undershoot: 0.1, score: 0 }),
    );
    const result = computeSensFinder(runs, { now: NOW });
    expect(result.recommended!).toBeLessThanOrEqual(40 * 1.3 + 1e-9);
    expect(result.extrapolated).toBe(true);
    expect(result.confidence).toBe("low");
  });

  it("pools score data from scenarios with very different scales", () => {
    const peak = Math.log(36);
    const runs: SensFinderSample[] = [];
    const sens = [28, 31, 34, 37, 40, 44, 48];
    for (const [scenario, base] of [
      ["Tracking A", 3000],
      ["Tracking B", 80],
    ] as const) {
      for (let repeat = 0; repeat < 4; repeat++) {
        for (const cm of sens) {
          const dx = Math.log(cm) - peak;
          const wobble = ((repeat * 7 + cm) % 5) * 0.004;
          runs.push(
            sample({
              scenario,
              cm360: cm,
              score: base * Math.exp(-3 * dx * dx + wobble),
              overshoot: 0,
              undershoot: 0,
              reliableKills: 0,
              hasTrace: false,
            }),
          );
        }
      }
    }
    const result = computeSensFinder(runs, { now: NOW });
    expect(result.status).toBe("ok");
    expect(result.balance).toBeNull();
    expect(result.performance).not.toBeNull();
    expect(result.recommended!).toBeGreaterThan(36 * 0.95);
    expect(result.recommended!).toBeLessThan(36 * 1.05);
    expect(result.evidence.scenarios).toBe(2);
  });

  it("finds the sensitivity with the most on-target shots", () => {
    const peak = Math.log(38);
    const runs: SensFinderSample[] = [];
    for (const scenario of ["Flick A", "Flick B"]) {
      for (let repeat = 0; repeat < 4; repeat++) {
        for (const cm of [28, 31, 34, 37, 40, 44, 48]) {
          const dx = Math.log(cm) - peak;
          const share = 1 / (1 + Math.exp(-(0.4 - 10 * dx * dx)));
          const kills = 40;
          const optimalKills = Math.round(kills * share);
          runs.push(
            sample({
              scenario,
              cm360: cm,
              score: 0,
              overshoot: 0,
              undershoot: 0,
              reliableKills: kills,
              optimalKills,
              overshootKills: Math.ceil((kills - optimalKills) / 2),
              undershootKills: Math.floor((kills - optimalKills) / 2),
            }),
          );
        }
      }
    }
    const result = computeSensFinder(runs, { now: NOW });
    expect(result.status).toBe("ok");
    expect(result.balance).toBeNull();
    expect(result.performance).toBeNull();
    expect(result.optimal).not.toBeNull();
    expect(result.recommended!).toBeGreaterThan(38 * 0.94);
    expect(result.recommended!).toBeLessThan(38 * 1.06);
    const best = result.buckets.reduce((a, b) =>
      (b.optimalShare ?? 0) > (a.optimalShare ?? 0) ? b : a,
    );
    expect(best.cm360).toBeCloseTo(37, 0);
  });

  it("holds a small change back when most shots are on target", () => {
    const build = (onTarget: number) =>
      Array.from({ length: 20 }, () =>
        sample({
          overshoot: 5.5,
          undershoot: 4.5,
          score: 0,
          reliableKills: 20,
          optimalKills: onTarget,
          overshootKills: Math.ceil((20 - onTarget) / 2),
          undershootKills: Math.floor((20 - onTarget) / 2),
        }),
      );

    const mostlyOff = computeSensFinder(build(4), { now: NOW });
    expect(mostlyOff.direction).toBe("slower");
    expect(mostlyOff.keptForOptimal).toBe(false);
    expect(mostlyOff.evidence.currentOptimalShare).toBeCloseTo(0.2, 5);

    const mostlyOn = computeSensFinder(build(17), { now: NOW });
    expect(mostlyOn.direction).toBe("keep");
    expect(mostlyOn.keptForOptimal).toBe(true);
    expect(mostlyOn.evidence.optimalShare).toBeCloseTo(0.85, 5);
    // The estimate itself is unchanged; only the bar for moving is higher.
    expect(mostlyOn.recommended).toBeCloseTo(mostlyOff.recommended!, 3);
  });

  it("scales the keep margin with the on-target share", () => {
    expect(optimalKeepMargin(null)).toBe(0);
    expect(optimalKeepMargin(0.2)).toBe(0);
    expect(optimalKeepMargin(0.45)).toBe(0);
    expect(optimalKeepMargin(0.625)).toBeCloseTo(0.02, 6);
    expect(optimalKeepMargin(0.95)).toBeCloseTo(0.04, 6);
  });

  it("weights recent runs more than old ones", () => {
    const old = Array.from({ length: 10 }, (_, i) =>
      sample({ ts: NOW - 400 * DAY - i, overshoot: 8, undershoot: 2, score: 0 }),
    );
    const recent = Array.from({ length: 10 }, (_, i) =>
      sample({ ts: NOW - i, overshoot: 2, undershoot: 8, score: 0 }),
    );
    const result = computeSensFinder([...old, ...recent], { now: NOW });
    expect(result.direction).toBe("faster");
  });
});

describe("summarizeRunForSensFinder", () => {
  function run(cm360: number): RunRecord {
    return {
      filePath: "/runs/a.refleks",
      fileName: "Air Pure Medium - Challenge - 2026.05.22-19.03.01 Stats.csv",
      stats: {
        summary: {
          cm360,
          score: 512,
          accuracy: 0.5,
          datePlayed: "2026-05-22T19:03:01Z",
        },
      },
    } as unknown as RunRecord;
  }

  it("skips runs without a known sensitivity", () => {
    expect(summarizeRunForSensFinder(run(0), [], [])).toBeNull();
  });

  it("keeps performance data for runs without a trace", () => {
    const result = summarizeRunForSensFinder(run(35.5), [], []);
    expect(result).toMatchObject({
      cm360: 35.5,
      score: 512,
      accuracy: 50,
      scenario: "Air Pure Medium",
      hasTrace: false,
      reliableKills: 0,
      optimalKills: 0,
      overshootKills: 0,
      undershootKills: 0,
    });
  });
});

describe("scenario scopes", () => {
  it("matches names case-insensitively", () => {
    const set = toScenarioSet([" 1w6ts Reload v2 ", ""]);
    expect(matchesScenarioScope("1W6TS reload V2", set)).toBe(true);
    expect(matchesScenarioScope("Other", set)).toBe(false);
    expect(matchesScenarioScope("Other", null)).toBe(true);
  });
});
