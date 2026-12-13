import { plural } from "../../plural";
import type { SensFinderMessages } from "../en/sensFinder";

/** 灵敏度查找器的简体中文翻译。 */
export const sensFinder: SensFinderMessages = {
  page: {
    title: "灵敏度查找",
    subtitle:
      "根据你已经玩过的记录，找出你瞄得最准的灵敏度。无需专门测试：继续训练，估算会自动更新。",
    loadingHistory: "正在加载记录…",
  },
  scope: {
    label: "分析范围",
    all: "所有场景",
    playlist: "训练包",
    benchmark: "基准训练",
    scenario: "场景",
    choose: "选择…",
    noPlaylists:
      "在安装文件夹中未找到 Kovaak's 训练包。请在设置中检查 Kovaak's 的安装路径。",
    noBenchmarkScenarios: "正在加载基准训练场景…",
    scenarioCount: plural({
      one: "此范围内有 1 个场景",
      other: "此范围内有 {count} 个场景",
    }),
  },
  progress: {
    analyzing: "正在后台分析记录… {done} / {total}",
    done: plural({ one: "已分析 1 条记录", other: "已分析 {count} 条记录" }),
    failed: plural({
      one: "有 1 条记录无法读取，稍后会重试。",
      other: "有 {count} 条记录无法读取，稍后会重试。",
    }),
  },
  result: {
    title: "推荐灵敏度",
    range: "可能范围 {low}–{high} cm/360",
    current: "当前 {value} cm/360",
    faster: "快 {pct}%",
    slower: "慢 {pct}%",
    keep: "保持当前灵敏度",
    confidenceLow: "置信度低",
    confidenceMedium: "置信度中",
    confidenceHigh: "置信度高",
    copy: "复制 {value}",
    kovaaks: "在 Kovaak's 中（{scale}）：{value}",
    priorSlopeNote:
      "这些记录几乎都使用同一灵敏度，因此调整幅度是估算的。用推荐的灵敏度玩几局，可以让结果更准确。",
    extrapolatedNote:
      "你的最佳灵敏度可能超出了你玩过的范围。请逐步靠近，并让查找器重新检查。",
    stepNote:
      "请小幅调整（每次约 5–10%），每一步都玩几次训练后再做判断。",
    keptForOptimalNote:
      "在此灵敏度下，你 {pct}% 的可靠击杀都精准命中，因此不值得做这么小的调整。",
  },
  insufficient: {
    noRuns: "此范围内还没有记录。先玩几个场景再回来。",
    noSens: "这些记录没有保存灵敏度，因此无法估算。",
    notEnoughData:
      "可靠数据还不够。请开启鼠标追踪继续训练：甩枪分析需要约 {needed} 次可靠击杀（目前 {have} 次），基于分数的估算需要在几种不同灵敏度下的记录。",
  },
  evidence: {
    title: "依据",
    runs: "使用的记录",
    runsWithTrace: "含鼠标轨迹",
    reliableKills: "可靠击杀",
    scenarios: "场景",
    distinctSens: "玩过的灵敏度",
    spread: "灵敏度跨度",
    balanceSignal: "甩枪平衡",
    performanceSignal: "分数曲线",
    signalUnavailable: "数据不足",
    performanceNeedsSpread: "需要在多种灵敏度下的记录",
    optimalShare: "精准击杀",
    currentOptimalShare: "当前灵敏度下精准",
    optimalSignal: "精准率曲线",
  },
  chart: {
    title: "各灵敏度的射击结果",
    description:
      "圆点：可靠失误中过冲的比例。菱形：可靠击杀中精准命中的比例。拟合线与 50% 相交处，即过冲与不足达到平衡。",
    xAxis: "cm/360",
    overshootShare: "过冲比例",
    fitted: "拟合平衡",
    recommended: "推荐",
    tooltipRuns: plural({ one: "1 条记录", other: "{count} 条记录" }),
    empty: "还没有甩枪数据。记录需要包含鼠标轨迹和击杀事件。",
    optimalShare: "精准比例",
  },
  games: {
    title: "在你的游戏中",
    description: "{dpi} DPI 下相同的 cm/360（来自最近一条记录）。",
    noDpi: "你的记录没有保存 DPI，因此无法计算游戏内数值。",
    game: "游戏",
    value: "灵敏度",
  },
  about: {
    title: "工作原理",
    flick:
      "甩枪平衡：检查每次击杀是过冲还是不足。灵敏度太快会更多过冲，太慢会更多不足。查找器寻找两者平衡时的灵敏度。",
    performance:
      "分数曲线：先去除你随时间的进步，再比较各场景的分数，因此差异很大的场景（包括跟枪）也能合成一条曲线。只有峰值明确时才会采用。",
    pooling:
      "合并范围内所有场景的记录，越近的记录权重越高。",
    limits:
      "局限：Kovaak's 不记录目标位置，因此甩枪误差只能从鼠标移动推断。请把结果当作参考，而不是最终答案。",
    optimal:
      "精准射击：既非过冲也非不足的击杀算作好的射击。查找器寻找精准击杀最多的灵敏度；当前灵敏度下精准比例越高，建议调整所需的幅度就越大。",
  },
};
