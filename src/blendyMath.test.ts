import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSpriteCrop,
  computeTransitionFrame,
  computeViewportScale,
  computeWordMetrics,
  coverProgress,
  incomingEaseK,
  isMobileViewport,
  resolveSlideStep,
} from './blendyMath';

test('viewport scale matches desktop, mobile, and short landscape rules', () => {
  const desktop = computeViewportScale(1440, 900);
  assert.equal(desktop.isMobile, false);
  assert.equal(desktop.u, 1);
  assert.equal(desktop.fy, 0);

  const phone = computeViewportScale(390, 844);
  assert.equal(phone.isMobile, true);
  assert.equal(phone.fy, 8);
  assert.ok(Math.abs(phone.u - 390 / 640) < 1e-9);

  const shortLandscape = computeViewportScale(844, 390);
  assert.equal(shortLandscape.isMobile, false);
  assert.equal(shortLandscape.fy, 0);
  assert.ok(Math.abs(shortLandscape.u - 390 / 900) < 1e-9);

  assert.equal(isMobileViewport(820, 900), true);
  assert.equal(isMobileViewport(820, 600), true);
  assert.equal(isMobileViewport(821, 900), true);
  assert.equal(isMobileViewport(900, 900), false);
});

test('sprite cropping computes exact dimensions and offsets for Berry bottle', () => {
  const crop = computeSpriteCrop([233, 60, 598, 917], 372);
  const s = 372 / 598;
  assert.equal(crop.width, 372);
  assert.ok(Math.abs(crop.height - 917 * s) < 1e-9);
  assert.ok(Math.abs(crop.bgSize - 2048 * s) < 1e-9);
  assert.ok(Math.abs(crop.bgX - -233 * s) < 1e-9);
  assert.ok(Math.abs(crop.bgY - -60 * s) < 1e-9);
});

test('word sizing matches cap-line top positions and long-word tracking', () => {
  const berry = computeWordMetrics(265, 5, false, 1440, 1);
  assert.equal(berry.fontSize, 445);
  assert.equal(berry.letterSpacingEm, 0.005);
  assert.equal(Math.round(berry.top), 181);

  const banana = computeWordMetrics(394, 6, false, 1440, 1);
  assert.equal(banana.letterSpacingEm, -0.035);
  assert.equal(Math.round(banana.fontSize), 372);
  assert.equal(Math.round(banana.top), 217);

  const strawberry = computeWordMetrics(576, 10, false, 1440, 1);
  assert.equal(strawberry.letterSpacingEm, -0.035);
  assert.equal(Math.round(strawberry.fontSize), 257);
  assert.equal(Math.round(strawberry.top), 275);

  const mobileBerry = computeWordMetrics(265, 5, true, 390, 390 / 640);
  const expectedVisible = 640 * 0.92;
  const inkWidth = mobileBerry.fontSize * (265 / 100 + 4 * 0.005);
  assert.ok(Math.abs(inkWidth - expectedVisible) < 1e-6);
});

test('coverage table smoothstep interpolation is monotonic and hits knots exactly', () => {
  assert.equal(coverProgress(0), 0);
  assert.equal(coverProgress(0.546), 0.246);
  assert.equal(coverProgress(0.583), 0.55);
  assert.equal(coverProgress(0.62), 0.825);
  assert.equal(coverProgress(1), 1);

  let prev = -1;
  for (let i = 0; i <= 100; i++) {
    const val = coverProgress(i / 100);
    assert.ok(val >= prev, `non-monotonic at t=${i / 100}`);
    prev = val;
  }
});

test('parallax transition starts B halfway through and finishes cleanly', () => {
  assert.equal(incomingEaseK(0), 0);
  assert.equal(incomingEaseK(0.5), 0);
  assert.ok(incomingEaseK(0.71) > 0.7 && incomingEaseK(0.71) < 0.8);
  assert.equal(incomingEaseK(0.92), 1);

  const mid = computeTransitionFrame(0.62, 1, 1440);
  assert.ok(mid.outgoingDriftX < 0);
  assert.ok(mid.incomingOffsetByLayer.corner > mid.incomingOffsetByLayer.fruit);
  assert.ok(mid.incomingOffsetByLayer.fruit > mid.incomingOffsetByLayer.word);
  assert.ok(mid.incomingOffsetByLayer.word > mid.incomingOffsetByLayer.shadow);
  assert.ok(mid.incomingOffsetByLayer.shadow > mid.incomingOffsetByLayer.bottle);
  assert.equal(mid.done, false);

  const end = computeTransitionFrame(1, 1, 1440);
  assert.equal(end.done, true);
  assert.equal(end.incomingOffsetByLayer.word, 0);
  assert.equal(end.incomingOffsetByLayer.corner, 0);
});

test('slide navigation wraps forward/backward and resolves tab direction', () => {
  assert.deepEqual(resolveSlideStep(3, 4, { type: 'next' }), { target: 0, dir: 1 });
  assert.deepEqual(resolveSlideStep(0, 4, { type: 'prev' }), { target: 3, dir: -1 });
  assert.deepEqual(resolveSlideStep(0, 4, { type: 'tab', target: 2 }), { target: 2, dir: 1 });
  assert.deepEqual(resolveSlideStep(3, 4, { type: 'tab', target: 1 }), { target: 1, dir: -1 });
  assert.equal(resolveSlideStep(2, 4, { type: 'tab', target: 2 }), null);
});
