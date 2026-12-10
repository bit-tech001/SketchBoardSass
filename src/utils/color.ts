export const STROKE_PALETTE = [
  '#1e1e1e',
  '#e03131',
  '#2f9e44',
  '#1971c2',
  '#f08c00',
] as const;

export const EXTENDED_STROKE_PALETTE = [
  '#1e1e1e',
  '#343a40',
  '#495057',
  '#e03131',
  '#c2255c',
  '#9c36b5',
  '#6741d9',
  '#1971c2',
  '#0c8599',
  '#2f9e44',
  '#e8590c',
  '#f08c00',
  '#66a80f',
  '#862e9c',
  '#ffffff',
] as const;

export const FILL_PALETTE = [
  'transparent',
  '#ffc9c9',
  '#b2f2bb',
  '#a5d8ff',
  '#ffec99',
] as const;

export const EXTENDED_FILL_PALETTE = [
  'transparent',
  '#f8f9fa',
  '#e9ecef',
  '#ffc9c9',
  '#fcc2d7',
  '#eebefa',
  '#d0bfff',
  '#a5d8ff',
  '#99e9f2',
  '#b2f2bb',
  '#d8f5a2',
  '#ffec99',
  '#ffd8a8',
  '#e5dbff',
  '#1e1e1e',
] as const;

export const LIGHT_CANVAS_BACKGROUNDS = [
  '#ffffff',
  '#f8f9fa',
  '#f5faff',
  '#fffce8',
  '#fdf8f6',
] as const;

export const DARK_CANVAS_BACKGROUNDS = [
  '#121212',
  '#16171d',
  '#131820',
  '#1c1a14',
  '#1b1518',
] as const;

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return [r, g, b];
  }
  return null;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) =>
    ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (v: number) =>
    Math.round(v * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

/**
 * Adapts a stored light-mode color for dark mode rendering (similar to Excalidraw's
 * perceptual lightness inversion that preserves hue).
 */
export function adaptColorForTheme(color: string, theme: 'light' | 'dark'): string {
  if (!color || color === 'transparent' || theme === 'light') {
    return color;
  }
  const rgb = parseHex(color);
  if (!rgb) return color;
  const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  // Invert lightness while keeping colorful hues vivid
  const invertedL = Math.max(10, Math.min(94, 100 - l));
  return hslToHex(h, s, invertedL);
}

export function getCanvasBgForTheme(bg: string, theme: 'light' | 'dark'): string {
  if (theme === 'light') {
    return DARK_CANVAS_BACKGROUNDS.includes(bg as (typeof DARK_CANVAS_BACKGROUNDS)[number])
      ? '#ffffff'
      : bg;
  }
  const idx = LIGHT_CANVAS_BACKGROUNDS.indexOf(
    bg as (typeof LIGHT_CANVAS_BACKGROUNDS)[number]
  );
  if (idx !== -1) {
    return DARK_CANVAS_BACKGROUNDS[idx];
  }
  if (DARK_CANVAS_BACKGROUNDS.includes(bg as (typeof DARK_CANVAS_BACKGROUNDS)[number])) {
    return bg;
  }
  return adaptColorForTheme(bg, 'dark');
}
