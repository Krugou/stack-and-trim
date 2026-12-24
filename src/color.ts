export type RGB = readonly [number, number, number];

/** OKLCH stops (lightness, chroma, hue): muted, evenly bright, and looping. */
const STOPS: readonly RGB[] = [
  [0.82, 0.075, 54], // sand
  [0.75, 0.1, 35], // clay
  [0.69, 0.1, 5], // rose
  [0.65, 0.09, 320], // mauve
  [0.67, 0.09, 270], // periwinkle
  [0.72, 0.08, 225], // haze blue
  [0.77, 0.075, 180], // sea glass
  [0.81, 0.075, 125], // sage
];
const LEVELS_PER_STOP = 12;

const toLab = ([l, c, h]: RGB): RGB => {
  const a = (h * Math.PI) / 180;
  return [l, c * Math.cos(a), c * Math.sin(a)];
};
const LAB_STOPS = STOPS.map(toLab);

export const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Block colour in OKLab at a (possibly fractional) tower level. */
export function paletteAt(level: number): RGB {
  const at = Math.max(0, level) / LEVELS_PER_STOP;
  const i = Math.floor(at);
  return mix(LAB_STOPS[i % LAB_STOPS.length]!, LAB_STOPS[(i + 1) % LAB_STOPS.length]!, at - i);
}

/** Darken (or lighten) without draining the hue. */
export const shade = ([l, a, b]: RGB, k: number): RGB => [l * k, a * k ** 0.4, b * k ** 0.4];

export function css([L, A, B]: RGB, alpha = 1): string {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const channel = (v: number) => {
    const c = Math.min(1, Math.max(0, v));
    return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  };
  const r = channel(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  const g = channel(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  const b = channel(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return `rgba(${r},${g},${b},${alpha})`;
}
