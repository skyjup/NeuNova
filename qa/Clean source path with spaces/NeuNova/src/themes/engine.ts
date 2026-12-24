import type { Settings } from '../types/domain';
export const THEMES = [
  {
    id: 'midnight',
    name: 'Midnight',
    background: '#0c0c10',
    surface: '#141319',
    accent: '#b69af6',
    border: '#27252e',
    text: '#eeecf4',
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    background: '#080909',
    surface: '#121414',
    accent: '#b6c8bb',
    border: '#272c29',
    text: '#eef0ee',
  },
  {
    id: 'celestial',
    name: 'Celestial',
    background: '#0b111c',
    surface: '#111d2b',
    accent: '#95bffa',
    border: '#263244',
    text: '#e9eff8',
  },
  {
    id: 'violet',
    name: 'Violet',
    background: '#140e20',
    surface: '#20162e',
    accent: '#c4a2ff',
    border: '#3a2a4c',
    text: '#f3edfa',
  },
  {
    id: 'light',
    name: 'Light',
    background: '#f7f6fa',
    surface: '#ffffff',
    accent: '#7149bb',
    border: '#e3dfeb',
    text: '#252032',
  },
  {
    id: 'custom',
    name: 'Custom',
    background: '#0c0c10',
    surface: '#15141b',
    accent: '#ad8bfa',
    border: '#28252f',
    text: '#eeecf4',
  },
] as const;
export function applyTheme(settings: Settings) {
  const selected =
    settings.theme === 'custom' ? settings.customTheme : THEMES.find((t) => t.id === settings.theme)!;
  const custom = settings.customTheme;
  const root = document.documentElement;
  for (const [key, value] of Object.entries(selected))
    if (['background', 'surface', 'accent', 'border', 'text'].includes(key))
      root.style.setProperty(`--${key}`, String(value));
  root.style.setProperty('--secondary', custom.secondary);
  root.style.setProperty('--font-size', `${custom.fontSize}px`);
  root.style.setProperty('--radius', `${custom.radius}px`);
  root.style.setProperty(
    '--font-family',
    custom.font === 'Inter' ? 'Inter, system-ui, sans-serif' : custom.font,
  );
  root.style.setProperty('--wallpaper-intensity', String(custom.intensity));
  root.style.setProperty('--surface-opacity', String(custom.transparency));
  root.style.setProperty('--blur', `${custom.blur}px`);
  root.dataset.theme = settings.theme;
  root.dataset.motion = custom.animation;
  root.dataset.chat = custom.chatStyle;
  root.style.colorScheme = settings.theme === 'light' ? 'light' : 'dark';
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(custom.wallpaper))
    root.style.setProperty('--wallpaper', `url("${custom.wallpaper}")`);
  else root.style.setProperty('--wallpaper', 'none');
}
