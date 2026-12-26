import stylesheetText from './grok.css?inline';
import type { PresetThemeManifest } from './preset-theme';

export const grokThemeManifest = {
  id: 'grok',
  displayName: 'Grok',
  description: 'Grok-inspired stark black monochrome, flat canvas and pill-soft controls',
  stylesheetText,
} satisfies PresetThemeManifest;
