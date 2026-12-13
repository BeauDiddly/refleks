import { plural } from "../../plural";
import type { SensFinderMessages } from "../en/sensFinder";

/** Traducciones al español del buscador de sensibilidad. */
export const sensFinder: SensFinderMessages = {
  page: {
    title: "Buscador de sensibilidad",
    subtitle:
      "Encuentra la sensibilidad con la que mejor apuntas a partir de las partidas que ya jugaste. No hace falta ninguna prueba especial: sigue entrenando y la estimación se actualiza.",
    loadingHistory: "Cargando historial de partidas…",
  },
  scope: {
    label: "Analizar",
    all: "Todos los escenarios",
    playlist: "Pack de entrenamiento",
    benchmark: "Benchmark",
    scenario: "Escenario",
    choose: "Elegir…",
    noPlaylists:
      "No se encontraron packs de entrenamiento de Kovaak's en tu carpeta de instalación. Revisa la ruta de Kovaak's en Ajustes.",
    noBenchmarkScenarios: "Cargando escenarios del benchmark…",
    scenarioCount: plural({
      one: "1 escenario en esta selección",
      other: "{count} escenarios en esta selección",
    }),
  },
  progress: {
    analyzing: "Analizando partidas en segundo plano… {done} de {total}",
    done: plural({
      one: "1 partida analizada",
      other: "{count} partidas analizadas",
    }),
    failed: plural({
      one: "No se pudo leer 1 partida; se reintentará más tarde.",
      other: "No se pudieron leer {count} partidas; se reintentará más tarde.",
    }),
  },
  result: {
    title: "Sensibilidad recomendada",
    range: "Rango probable {low}–{high} cm/360",
    current: "Actual {value} cm/360",
    faster: "{pct}% más rápida",
    slower: "{pct}% más lenta",
    keep: "Mantén tu sensibilidad actual",
    confidenceLow: "Confianza baja",
    confidenceMedium: "Confianza media",
    confidenceHigh: "Confianza alta",
    copy: "Copiar {value}",
    kovaaks: "En Kovaak's ({scale}): {value}",
    priorSlopeNote:
      "Todas estas partidas usaron casi la misma sensibilidad, así que el tamaño del cambio es estimado. Juega algunas partidas con la sensibilidad sugerida para afinarlo.",
    extrapolatedNote:
      "Tu mejor sensibilidad podría estar fuera de lo que has jugado. Acércate a ella por pasos y deja que el buscador vuelva a comprobarlo.",
    stepNote:
      "Cambia en pasos pequeños (un 5–10% cada vez) y dale a cada paso unas cuantas sesiones antes de juzgarlo.",
    keptForOptimalNote:
      "El {pct}% de tus kills fiables con esta sensibilidad fueron precisas, así que no merece la pena un cambio tan pequeño.",
  },
  insufficient: {
    noRuns:
      "Aún no hay partidas en esta selección. Juega algunos escenarios y vuelve.",
    noSens:
      "Estas partidas no registran una sensibilidad, así que no se puede estimar nada.",
    notEnoughData:
      "Todavía no hay suficientes datos fiables. Sigue entrenando con el seguimiento del ratón activado: los flicks necesitan unas {needed} kills fiables (tienes {have}) y la estimación por puntuación necesita partidas con varias sensibilidades distintas.",
  },
  evidence: {
    title: "Datos",
    runs: "Partidas usadas",
    runsWithTrace: "Con trazado del ratón",
    reliableKills: "Kills fiables",
    scenarios: "Escenarios",
    distinctSens: "Sensibilidades jugadas",
    spread: "Variación de sensibilidad",
    balanceSignal: "Equilibrio de flicks",
    performanceSignal: "Curva de puntuación",
    signalUnavailable: "Datos insuficientes",
    performanceNeedsSpread: "Necesita partidas con varias sensibilidades",
    optimalShare: "Kills precisas",
    currentOptimalShare: "Precisas con la sens actual",
    optimalSignal: "Curva de precisión",
  },
  chart: {
    title: "Resultados de disparo por sensibilidad",
    description:
      "Puntos: proporción de errores fiables que se pasaron. Rombos: proporción de kills fiables que fueron precisas. La línea ajustada cruza el 50% donde se equilibran overshoots y undershoots.",
    xAxis: "cm/360",
    overshootShare: "Proporción de overshoot",
    fitted: "Equilibrio ajustado",
    recommended: "Recomendada",
    tooltipRuns: plural({ one: "1 partida", other: "{count} partidas" }),
    empty:
      "Aún no hay datos de flicks. Las partidas necesitan un trazado del ratón y eventos de kills.",
    optimalShare: "Proporción precisa",
  },
  games: {
    title: "En tus juegos",
    description: "Mismo cm/360 a {dpi} DPI (de tu última partida).",
    noDpi:
      "Tus partidas no registran los DPI, así que no se pueden calcular los valores en el juego.",
    game: "Juego",
    value: "Sensibilidad",
  },
  about: {
    title: "Cómo funciona",
    flick:
      "Equilibrio de flicks: en cada kill se comprueba si te pasaste o te quedaste corto. Una sensibilidad demasiado rápida hace que te pases más; una demasiado lenta, que te quedes corto. El buscador busca la sensibilidad donde ambos se equilibran.",
    performance:
      "Curva de puntuación: las puntuaciones de cada escenario se comparan tras descontar tu mejora con el tiempo, así que escenarios muy distintos, incluido el tracking, pueden compartir una curva. Su pico solo cuenta cuando está claro.",
    pooling:
      "Se combinan las partidas de cualquier escenario de la selección, y las recientes cuentan más que las antiguas.",
    limits:
      "Límites: Kovaak's no registra la posición de los objetivos, así que los errores de flick se deducen solo del movimiento del ratón. Toma el resultado como una guía, no como una respuesta definitiva.",
    optimal:
      "Disparos precisos: las kills que no fueron ni overshoot ni undershoot cuentan como buenas. El buscador busca la sensibilidad con la que más kills son precisas y, cuantas más lo sean con tu sensibilidad actual, mayor tiene que ser un cambio para sugerirlo.",
  },
};
