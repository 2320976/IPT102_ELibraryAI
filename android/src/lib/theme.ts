import { useMemo } from "react";
import { useColorScheme } from "react-native";

/** Same blue palette as the website (web/src/app/globals.css). Light is a blue-tinted white, dark a blue-tinted black. */
export const palettes = {
  light: {
    paper: "#f3f7fd",
    card: "#fbfdff",
    ink: "#0f1b2e",
    muted: "#50617a",
    line: "#d3dfef",
    accent: "#1d5fd6",
    accentInk: "#ffffff",
    danger: "#b3261e",
    warn: "#8a4b08",
  },
  dark: {
    paper: "#0a1220",
    card: "#111b2e",
    ink: "#e9f0fb",
    muted: "#9fb0c9",
    line: "#223149",
    accent: "#6ea8ff",
    accentInk: "#06101f",
    danger: "#ff8a80",
    warn: "#f0b45a",
  },
} as const;

export type Theme = { [K in keyof typeof palettes.light]: string };

export function useTheme(): Theme & { scheme: "light" | "dark" } {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return { ...palettes[scheme], scheme };
}

/** Builds a screen's StyleSheet from the current palette, once per scheme change. */
export function useStyles<T>(make: (theme: Theme) => T): T {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => make(palettes[scheme]), [scheme]);
}
