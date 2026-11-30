import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components";
import { useI18n, type MessageKey } from "@/shared/lib";
import type {
  SensFinderScope,
  SensFinderScopeKind,
  SensFinderScopeOption,
} from "../hooks/useSensFinderScope";

const KIND_LABELS: Record<SensFinderScopeKind, MessageKey> = {
  all: "sensFinder.scope.all",
  playlist: "sensFinder.scope.playlist",
  benchmark: "sensFinder.scope.benchmark",
  scenario: "sensFinder.scope.scenario",
};

const KINDS: SensFinderScopeKind[] = ["all", "playlist", "benchmark", "scenario"];

type Props = {
  scope: SensFinderScope;
  onChange: (scope: SensFinderScope) => void;
  options: Record<Exclude<SensFinderScopeKind, "all">, SensFinderScopeOption[]>;
  playlistsLoaded: boolean;
  scenarioCount: number | null;
};

export function SensFinderScopePicker({
  scope,
  onChange,
  options,
  playlistsLoaded,
  scenarioCount,
}: Props) {
  const { t } = useI18n();
  const itemOptions = scope.kind === "all" ? [] : options[scope.kind];
  const selectedKnown = itemOptions.some((option) => option.id === scope.id);

  let hint: string | null = null;
  if (scope.kind === "playlist" && playlistsLoaded && itemOptions.length === 0) {
    hint = t("sensFinder.scope.noPlaylists");
  } else if (scope.kind === "benchmark" && selectedKnown && !scenarioCount) {
    hint = t("sensFinder.scope.noBenchmarkScenarios");
  } else if (scope.kind !== "all" && selectedKnown && scenarioCount) {
    hint = t("sensFinder.scope.scenarioCount", { count: scenarioCount });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">
          {t("sensFinder.scope.label")}
        </span>
        <Select
          value={scope.kind}
          onValueChange={(value) => {
            const kind = KINDS.find((item) => item === value) ?? "all";
            const first = kind === "all" ? "" : (options[kind][0]?.id ?? "");
            onChange({ kind, id: first });
          }}
        >
          <SelectTrigger className="h-8 w-auto min-w-[9rem] bg-secondary px-2 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {KINDS.map((kind) => (
              <SelectItem key={kind} value={kind}>
                {t(KIND_LABELS[kind])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {scope.kind !== "all" && itemOptions.length > 0 && (
          <Select
            value={selectedKnown ? scope.id : undefined}
            onValueChange={(id) => onChange({ kind: scope.kind, id })}
          >
            <SelectTrigger className="h-8 w-auto min-w-[12rem] max-w-[22rem] bg-secondary px-2 text-xs">
              <SelectValue placeholder={t("sensFinder.scope.choose")} />
            </SelectTrigger>
            <SelectContent className="max-h-80">
              {itemOptions.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
