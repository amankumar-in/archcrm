// ArchCRM brand settings for the Atlassian Design System theme.
// This is the only place brand colors and the font are set; everything else reads ADS tokens.
import type { ThemeWithCustomOverrides } from '@atlaskit/tokens/custom-theme-overrides';

/** Atlassian blue, chosen for ArchCRM (style C). Type is compact: 13px body, as in the approved design. */
export const BRAND_COLOR = '#0C66E4';

export const FONT_FAMILY =
  '"IBM Plex Sans", ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

export const brandTheme: ThemeWithCustomOverrides = {
  light: 'light',
  dark: 'dark',
  typography: { id: 'UNSAFE-typography', overrides: { dynamicFontFamily: FONT_FAMILY, dynamicFontScale: 0.93 } },
  UNSAFE_themeOptions: { brandColor: BRAND_COLOR },
};
