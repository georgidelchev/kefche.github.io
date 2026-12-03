// The installed app's colours (Phase 16, SPEC §16): the header's surface for
// the browser's bar (`theme-color`) and the page background for the splash
// screen, in both themes. They copy `--surface` and `--bg` from
// packages/ui/src/tokens.css; change them together.
export const THEME_COLOR = { light: "#ffffff", dark: "#161b2e" } as const;
export const BACKGROUND_COLOR = { light: "#f7f8fc", dark: "#0e1220" } as const;
