import { plural } from "../../plural";
import type { SensFinderMessages } from "../en/sensFinder";

/** Nederlandse vertalingen voor de sensitivity-zoeker. */
export const sensFinder: SensFinderMessages = {
  page: {
    title: "Sens-zoeker",
    subtitle:
      "Vindt de sensitivity waarmee je het best mikt op basis van de runs die je al hebt gespeeld. Geen speciale test nodig: blijf trainen en de schatting wordt bijgewerkt.",
    loadingHistory: "Rungeschiedenis laden…",
  },
  scope: {
    label: "Analyseren",
    all: "Alle scenario's",
    playlist: "Trainingspakket",
    benchmark: "Benchmark",
    scenario: "Scenario",
    choose: "Kies…",
    noPlaylists:
      "Er zijn geen Kovaak's-trainingspakketten gevonden in je installatiemap. Controleer het Kovaak's-installatiepad in Instellingen.",
    noBenchmarkScenarios: "Benchmarkscenario's laden…",
    scenarioCount: plural({
      one: "1 scenario in deze selectie",
      other: "{count} scenario's in deze selectie",
    }),
  },
  progress: {
    analyzing: "Runs worden op de achtergrond geanalyseerd… {done} van {total}",
    done: plural({ one: "1 run geanalyseerd", other: "{count} runs geanalyseerd" }),
    failed: plural({
      one: "1 run kon niet worden gelezen en wordt later opnieuw geprobeerd.",
      other: "{count} runs konden niet worden gelezen en worden later opnieuw geprobeerd.",
    }),
  },
  result: {
    title: "Aanbevolen sensitivity",
    range: "Waarschijnlijk bereik {low}–{high} cm/360",
    current: "Huidig {value} cm/360",
    faster: "{pct}% sneller",
    slower: "{pct}% langzamer",
    keep: "Houd je huidige sensitivity",
    confidenceLow: "Lage betrouwbaarheid",
    confidenceMedium: "Gemiddelde betrouwbaarheid",
    confidenceHigh: "Hoge betrouwbaarheid",
    copy: "Kopieer {value}",
    kovaaks: "In Kovaak's ({scale}): {value}",
    priorSlopeNote:
      "Al deze runs gebruikten ongeveer dezelfde sensitivity, dus de grootte van de wijziging is geschat. Speel wat runs op de voorgestelde sensitivity om het nauwkeuriger te maken.",
    extrapolatedNote:
      "Je beste sensitivity ligt mogelijk buiten wat je hebt gespeeld. Ga er in stappen naartoe en laat de zoeker opnieuw controleren.",
    stepNote:
      "Pas in kleine stappen aan (ongeveer 5–10% per keer) en geef elke stap een paar sessies voordat je oordeelt.",
    keptForOptimalNote:
      "{pct}% van je betrouwbare kills op deze sensitivity zat raak, dus zo'n kleine wijziging is het niet waard.",
  },
  insufficient: {
    noRuns: "Nog geen runs in deze selectie. Speel wat scenario's en kom terug.",
    noSens: "Deze runs registreren geen sensitivity, dus er valt niets te schatten.",
    notEnoughData:
      "Nog niet genoeg betrouwbare gegevens. Blijf trainen met muistracking aan: flicks hebben ongeveer {needed} betrouwbare kills nodig (je hebt er {have}), en schattingen op basis van scores hebben runs op een paar verschillende sensitivities nodig.",
  },
  evidence: {
    title: "Gegevens",
    runs: "Gebruikte runs",
    runsWithTrace: "Met muisspoor",
    reliableKills: "Betrouwbare kills",
    scenarios: "Scenario's",
    distinctSens: "Gespeelde sensitivities",
    spread: "Spreiding in sensitivity",
    balanceSignal: "Flickbalans",
    performanceSignal: "Scorecurve",
    signalUnavailable: "Niet genoeg gegevens",
    performanceNeedsSpread: "Heeft runs op meerdere sensitivities nodig",
    optimalShare: "Raak geplaatste kills",
    currentOptimalShare: "Raak op huidige sens",
    optimalSignal: "Raak-curve",
  },
  chart: {
    title: "Schotresultaten per sensitivity",
    description:
      "Punten: aandeel betrouwbare missers dat doorschoot. Ruiten: aandeel betrouwbare kills dat raak zat. De passende lijn kruist 50% waar overshoots en undershoots in balans zijn.",
    xAxis: "cm/360",
    overshootShare: "Aandeel overshoot",
    fitted: "Berekende balans",
    recommended: "Aanbevolen",
    tooltipRuns: plural({ one: "1 run", other: "{count} runs" }),
    empty: "Nog geen flickgegevens. Runs hebben een muisspoor en kill-events nodig.",
    optimalShare: "Aandeel raak",
  },
  games: {
    title: "In je games",
    description: "Dezelfde cm/360 bij {dpi} DPI (uit je laatste run).",
    noDpi: "Je runs registreren geen DPI, dus waarden in games kunnen niet worden berekend.",
    game: "Game",
    value: "Sensitivity",
  },
  about: {
    title: "Hoe het werkt",
    flick:
      "Flickbalans: bij elke kill wordt gekeken of je doorschoot of tekortschoot. Een te snelle sensitivity laat je vaker doorschieten, een te langzame vaker tekortschieten. De zoeker zoekt de sensitivity waarbij die twee in balans zijn.",
    performance:
      "Scorecurve: scores per scenario worden vergeleken nadat je verbetering in de tijd eruit is gehaald, zodat heel verschillende scenario's, tracking inbegrepen, één curve kunnen delen. De piek telt alleen als die duidelijk is.",
    pooling:
      "Runs uit elk scenario in de selectie worden samengevoegd, en recente runs tellen zwaarder dan oude.",
    limits:
      "Beperkingen: Kovaak's registreert geen doelposities, dus flickfouten worden alleen uit de muisbeweging afgeleid. Zie het resultaat als richtlijn, niet als eindantwoord.",
    optimal:
      "Rake schoten: kills die geen overshoot of undershoot waren tellen als goed. De zoeker zoekt de sensitivity waarop de meeste kills raak zijn, en hoe meer er raak zijn op je huidige sensitivity, hoe groter een wijziging moet zijn voordat hij die voorstelt.",
  },
};
