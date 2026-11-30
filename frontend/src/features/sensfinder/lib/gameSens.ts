/*
 * cm/360 → in-game sensitivity for games with a linear "sens × yaw" formula.
 * Yaw values (degrees per mouse count at sensitivity 1) mirror
 * internal/constants/defaults.go, which sources them from Kovaak's own
 * FovSensConfig.json. Keys match Kovaak's "Sens Scale" names so the user's
 * current Kovaak's scale can be converted too.
 */
export const GAME_YAWS: ReadonlyArray<{
  scale: string;
  label: string;
  yaw: number;
}> = [
  { scale: "Counter-Strike", label: "Counter-Strike 2", yaw: 0.022 },
  { scale: "Apex Legends", label: "Apex Legends", yaw: 0.022 },
  { scale: "Valorant", label: "Valorant", yaw: 0.06996 },
  { scale: "Overwatch", label: "Overwatch 2", yaw: 0.0066 },
  { scale: "Call of Duty", label: "Call of Duty", yaw: 0.0066 },
  { scale: "Marvel Rivals", label: "Marvel Rivals", yaw: 0.0175 },
  { scale: "Destiny 2", label: "Destiny 2", yaw: 0.0066 },
  { scale: "The FINALS", label: "The FINALS", yaw: 0.001 },
  { scale: "Deadlock", label: "Deadlock", yaw: 0.044 },
];

const EXTRA_KOVAAKS_SCALES: Record<string, number> = {
  "Quake/Source": 0.022,
  "Quake Champions": 0.022,
  CSGO: 0.022,
  Halo: 0.022222,
  UE4: 0.07,
  Fragpunk: 0.05555,
};

/** In-game sensitivity for a linear yaw, or null for unusable input. */
export function sensForYaw(
  cm360: number,
  dpi: number,
  yaw: number,
): number | null {
  if (!(cm360 > 0) || !(dpi > 0) || !(yaw > 0)) return null;
  const value = (360 * 2.54) / (cm360 * dpi * yaw);
  return Number.isFinite(value) ? value : null;
}

/**
 * The value to type into Kovaak's for a target cm/360 in the player's current
 * "Sens Scale", or null when that scale is not a supported linear one.
 */
export function kovaaksSensForScale(
  cm360: number,
  dpi: number,
  scale: string,
): number | null {
  if (!(cm360 > 0)) return null;
  if (scale === "cm/360") return cm360;
  if (scale === "in/360") return cm360 / 2.54;
  const yaw =
    GAME_YAWS.find((game) => game.scale === scale)?.yaw ??
    EXTRA_KOVAAKS_SCALES[scale];
  return yaw ? sensForYaw(cm360, dpi, yaw) : null;
}
