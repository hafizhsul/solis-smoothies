export const DESIGN_WIDTH = 1440;
export const DESIGN_HEIGHT = 900;
export const SHEET_SIZE = 2048;
export const TRANSITION_DURATION_MS = 970;

export const LAYER_PARALLAX = {
  word: 0.4,
  shadow: 0.3,
  bottle: 0.15,
  fruit: 0.55,
  corner: 0.75,
} as const;

export type LayerName = keyof typeof LAYER_PARALLAX;

export const COVER_TABLE: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0.031, 0.006],
  [0.134, 0.012],
  [0.206, 0.023],
  [0.278, 0.047],
  [0.34, 0.07],
  [0.412, 0.105],
  [0.485, 0.158],
  [0.546, 0.246],
  [0.583, 0.55],
  [0.62, 0.825],
  [0.69, 0.9],
  [0.79, 0.94],
  [0.85, 0.956],
  [0.93, 0.975],
  [1, 1],
];

export function isMobileViewport(vw: number, vh: number): boolean {
  return vw <= 820 || vh > vw;
}

export function computeViewportScale(vw: number, vh: number): {
  isMobile: boolean;
  u: number;
  fy: number;
} {
  const isMobile = isMobileViewport(vw, vh);
  if (isMobile) {
    const u = Math.max(0.1, Math.min(vw / 640, (vh - 200) / 620));
    return { isMobile: true, u, fy: 8 };
  }
  const u = Math.max(0.1, Math.min(vw / DESIGN_WIDTH, vh / DESIGN_HEIGHT));
  return { isMobile: false, u, fy: 0 };
}

export function computeSpriteCrop(
  box: readonly [number, number, number, number],
  targetWidth: number
): {
  scale: number;
  width: number;
  height: number;
  bgSize: number;
  bgX: number;
  bgY: number;
} {
  const [bx, by, bw, bh] = box;
  const scale = targetWidth / bw;
  return {
    scale,
    width: targetWidth,
    height: bh * scale,
    bgSize: SHEET_SIZE * scale,
    bgX: -bx * scale,
    bgY: -by * scale,
  };
}

export function computeWordMetrics(
  rawInkAt100: number,
  charCount: number,
  isMobile: boolean,
  vw: number,
  u: number
): {
  fontSize: number;
  letterSpacingEm: number;
  baseline: number;
  top: number;
} {
  const defaultSize = 445;
  const wideLs = 0.005;
  const tightLs = -0.035;
  const gaps = Math.max(0, charCount - 1);

  const inkPerEmWide = rawInkAt100 / 100 + gaps * wideLs;
  const inkPerEmTight = rawInkAt100 / 100 + gaps * tightLs;

  const isLongWord = inkPerEmWide * defaultSize > 1330;
  let letterSpacingEm = isLongWord ? tightLs : wideLs;
  let fontSize: number;

  if (isMobile) {
    const visibleTarget = Math.min(DESIGN_WIDTH, vw / u) * 0.92;
    const inkPerEm = isLongWord ? inkPerEmTight : inkPerEmWide;
    fontSize = Math.min(defaultSize, visibleTarget / inkPerEm);
  } else if (isLongWord) {
    letterSpacingEm = tightLs;
    fontSize = Math.min(defaultSize, 1400 / inkPerEmTight);
  } else {
    letterSpacingEm = wideLs;
    fontSize = defaultSize;
  }

  const baseline = 403.5 + (0.698 * fontSize) / 2;
  const top = baseline - 0.85 * fontSize;
  return { fontSize, letterSpacingEm, baseline, top };
}

export function coverProgress(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  for (let i = 0; i < COVER_TABLE.length - 1; i++) {
    const [t0, c0] = COVER_TABLE[i];
    const [t1, c1] = COVER_TABLE[i + 1];
    if (t >= t0 && t <= t1) {
      const k = (t - t0) / (t1 - t0);
      const s = k * k * (3 - 2 * k);
      return c0 + (c1 - c0) * s;
    }
  }
  return 1;
}

export function incomingEaseK(t: number): number {
  const clamped = Math.max(0, Math.min(1, (t - 0.5) / 0.42));
  return clamped * (2 - clamped);
}

export function computeTransitionFrame(
  t: number,
  dir: 1 | -1,
  frameWidth: number
): {
  coverage: number;
  outgoingDriftX: number;
  incomingOffsetByLayer: Record<LayerName, number>;
  done: boolean;
} {
  const c = coverProgress(Math.min(1, t));
  const k = incomingEaseK(t);
  const outgoingDriftX = -dir * c * 0.14 * frameWidth;
  const incomingOffsetByLayer: Record<LayerName, number> = {
    word: dir * (1 - k) * LAYER_PARALLAX.word * frameWidth,
    shadow: dir * (1 - k) * LAYER_PARALLAX.shadow * frameWidth,
    bottle: dir * (1 - k) * LAYER_PARALLAX.bottle * frameWidth,
    fruit: dir * (1 - k) * LAYER_PARALLAX.fruit * frameWidth,
    corner: dir * (1 - k) * LAYER_PARALLAX.corner * frameWidth,
  };
  return {
    coverage: c,
    outgoingDriftX,
    incomingOffsetByLayer,
    done: t >= 1 && k >= 1,
  };
}

export function resolveSlideStep(
  currentIndex: number,
  count: number,
  action: { type: 'next' } | { type: 'prev' } | { type: 'tab'; target: number }
): { target: number; dir: 1 | -1 } | null {
  if (action.type === 'next') {
    return { target: (currentIndex + 1) % count, dir: 1 };
  }
  if (action.type === 'prev') {
    return { target: (currentIndex - 1 + count) % count, dir: -1 };
  }
  if (action.target === currentIndex || action.target < 0 || action.target >= count) {
    return null;
  }
  return { target: action.target, dir: action.target > currentIndex ? 1 : -1 };
}
