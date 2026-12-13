import { plural } from "../../plural";
import type { SensFinderMessages } from "../en/sensFinder";

/** 感度ファインダーの日本語訳。 */
export const sensFinder: SensFinderMessages = {
  page: {
    title: "感度ファインダー",
    subtitle:
      "これまでのプレイから、最もエイムしやすい感度を見つけます。特別なテストは不要で、練習を続けるだけで推定が更新されます。",
    loadingHistory: "プレイ履歴を読み込み中…",
  },
  scope: {
    label: "分析対象",
    all: "すべてのシナリオ",
    playlist: "トレーニングパック",
    benchmark: "ベンチマーク",
    scenario: "シナリオ",
    choose: "選択…",
    noPlaylists:
      "インストールフォルダーに Kovaak's のトレーニングパックが見つかりませんでした。設定で Kovaak's のインストール先を確認してください。",
    noBenchmarkScenarios: "ベンチマークのシナリオを読み込み中…",
    scenarioCount: plural({
      one: "この選択には1シナリオ",
      other: "この選択には{count}シナリオ",
    }),
  },
  progress: {
    analyzing: "バックグラウンドでプレイを分析中… {done} / {total}",
    done: plural({ one: "1プレイを分析済み", other: "{count}プレイを分析済み" }),
    failed: plural({
      one: "1プレイを読み込めませんでした。後で再試行します。",
      other: "{count}プレイを読み込めませんでした。後で再試行します。",
    }),
  },
  result: {
    title: "おすすめの感度",
    range: "想定範囲 {low}–{high} cm/360",
    current: "現在 {value} cm/360",
    faster: "{pct}% 速く",
    slower: "{pct}% 遅く",
    keep: "現在の感度のままで問題ありません",
    confidenceLow: "信頼度: 低",
    confidenceMedium: "信頼度: 中",
    confidenceHigh: "信頼度: 高",
    copy: "{value} をコピー",
    kovaaks: "Kovaak's（{scale}）: {value}",
    priorSlopeNote:
      "これらのプレイはほぼ同じ感度だったため、変更幅は推定値です。おすすめの感度で何回かプレイすると精度が上がります。",
    extrapolatedNote:
      "最適な感度はこれまでプレイした範囲の外にあるかもしれません。少しずつ近づけて、ファインダーに再確認させてください。",
    stepNote:
      "変更は小さく（1回あたり約5–10%）行い、それぞれ数セッション試してから判断してください。",
    keptForOptimalNote:
      "この感度では信頼できるキルの{pct}%が狙い通りだったため、この程度の小さな変更はおすすめしません。",
  },
  insufficient: {
    noRuns: "この選択にはまだプレイがありません。シナリオをいくつかプレイしてから戻ってきてください。",
    noSens: "これらのプレイには感度が記録されていないため、推定できません。",
    notEnoughData:
      "信頼できるデータがまだ足りません。マウストラッキングを有効にして練習を続けてください。フリックには信頼できるキルが約{needed}回必要で（現在{have}回）、スコアによる推定には複数の感度でのプレイが必要です。",
  },
  evidence: {
    title: "根拠",
    runs: "使用したプレイ",
    runsWithTrace: "マウス軌跡あり",
    reliableKills: "信頼できるキル",
    scenarios: "シナリオ",
    distinctSens: "プレイした感度の数",
    spread: "感度の幅",
    balanceSignal: "フリックのバランス",
    performanceSignal: "スコア曲線",
    signalUnavailable: "データ不足",
    performanceNeedsSpread: "複数の感度でのプレイが必要です",
    optimalShare: "狙い通りのキル",
    currentOptimalShare: "現在の感度で狙い通り",
    optimalSignal: "狙い通り率の曲線",
  },
  chart: {
    title: "感度ごとのショット結果",
    description:
      "点: 信頼できるミスのうちオーバーシュートした割合。ひし形: 信頼できるキルのうち狙い通りだった割合。近似線が50%と交わる点で、オーバーシュートとアンダーシュートが釣り合います。",
    xAxis: "cm/360",
    overshootShare: "オーバーシュートの割合",
    fitted: "近似したバランス",
    recommended: "おすすめ",
    tooltipRuns: plural({ one: "1プレイ", other: "{count}プレイ" }),
    empty: "フリックのデータがまだありません。マウス軌跡とキルイベントのあるプレイが必要です。",
    optimalShare: "狙い通りの割合",
  },
  games: {
    title: "各ゲームでの値",
    description: "{dpi} DPI での同じ cm/360（最新のプレイより）。",
    noDpi: "プレイに DPI が記録されていないため、ゲーム内の値を計算できません。",
    game: "ゲーム",
    value: "感度",
  },
  about: {
    title: "仕組み",
    flick:
      "フリックのバランス: 各キルでオーバーシュートかアンダーシュートかを判定します。感度が速すぎるとオーバーシュートが増え、遅すぎるとアンダーシュートが増えます。両者が釣り合う感度を探します。",
    performance:
      "スコア曲線: 時間による上達分を除いてからシナリオごとにスコアを比較するので、トラッキングを含む全く異なるシナリオでも一つの曲線にまとめられます。ピークははっきりしている場合のみ使われます。",
    pooling:
      "選択範囲内のどのシナリオのプレイもまとめて使い、最近のプレイほど重視します。",
    limits:
      "制限: Kovaak's はターゲットの位置を記録しないため、フリックの誤差はマウスの動きだけから推定しています。結果は目安として扱ってください。",
    optimal:
      "狙い通りのショット: オーバーシュートでもアンダーシュートでもないキルを良いショットとして数えます。最も多くのキルが狙い通りになる感度を探し、現在の感度で狙い通りの割合が高いほど、変更を提案するのに必要な変化幅が大きくなります。",
  },
};
