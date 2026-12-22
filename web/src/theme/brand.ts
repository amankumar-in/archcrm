// ArchCRM brand settings for the Atlassian Design System theme.
// This is the only place brand colors and the font are set; everything else reads ADS tokens.
import type { ThemeWithCustomOverrides } from '@atlaskit/tokens/custom-theme-overrides';

/** ArchCRM blue. The rest of the look (fonts, sizes, colours, shapes) is set in src/styles/theme.css. */
export const BRAND_COLOR = '#0C66E4';

export const FONT_FAMILY =
  '"Figtree Variable", Figtree, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const brandTheme: ThemeWithCustomOverrides = {
  light: 'light',
  dark: 'dark',
  typography: { id: 'UNSAFE-typography', overrides: { dynamicFontFamily: FONT_FAMILY, dynamicFontScale: 1 } },
  UNSAFE_themeOptions: { brandColor: BRAND_COLOR },
};
