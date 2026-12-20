// ArchCRM brand settings for the Atlassian Design System theme.
// This is the only place brand colors and the font are set; everything else reads ADS tokens.
import type { ThemeWithCustomOverrides } from '@atlaskit/tokens/custom-theme-overrides';

/** Atlassian blue, chosen for ArchCRM (style C). Body text is 14px, the ADS and Jira default. */
export const BRAND_COLOR = '#0C66E4';

export const FONT_FAMILY =
  '"IBM Plex Sans", ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

export const brandTheme: ThemeWithCustomOverrides = {
  light: 'light',
  dark: 'dark',
  typography: { id: 'UNSAFE-typography', overrides: { dynamicFontFamily: FONT_FAMILY, dynamicFontScale: 1 } },
  UNSAFE_themeOptions: { brandColor: BRAND_COLOR },
};
