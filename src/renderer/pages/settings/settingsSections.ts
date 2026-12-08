export type SettingsSection =
  | 'general'
  | 'shortcuts'
  | 'providers'
  | 'mcp'
  | 'kb'
  | 'skills'
  | 'sub-agents'
  | 'plugins'
  | 'accounts'
  | 'video-canvas'
  | 'video-runtime'
  | 'agent'
  | 'usage-stats'
  | 'desktop-pet'
  | 'about';

export const VALID_SECTIONS: SettingsSection[] = [
  'general',
  'shortcuts',
  'providers',
  'mcp',
  'kb',
  'skills',
  'sub-agents',
  'plugins',
  'accounts',
  'video-canvas',
  'video-runtime',
  'agent',
  'usage-stats',
  'desktop-pet',
  'about',
];

export const HAMUNA_GITHUB_URL = 'https://github.com/hamuna/HamunaAgent';
export const HAMUNA_RELEASES_URL = `${HAMUNA_GITHUB_URL}/releases`;

export const PLAYWRIGHT_DEVICE_PRESETS = [
  'iPhone 15 Pro',
  'iPhone 15',
  'iPhone SE',
  'iPad Pro 11',
  'Pixel 7',
  'Galaxy S23',
];
