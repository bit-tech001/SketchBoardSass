import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSnapDelta,
  elementsInMarquee,
  getElementAtPosition,
  getElementBounds,
  hitTestElement,
  normalizeRect,
  sceneToScreen,
  screenToScene,
  syncBoundLinearElements,
} from './geometry';
import {
  createElement,
  DEFAULT_TOOL_STYLE,
  duplicateElements,
  groupSelectedElements,
  reorderElements,
  ungroupSelectedElements,
} from './elements';
import {
  createHistoryState,
  pushHistory,
  redoHistory,
  undoHistory,
} from './history';
import { adaptColorForTheme } from './color';
import { parseExcalidrawFile, serializeExcalidrawFile } from './export';

test('screenToScene and sceneToScreen are inverses', () => {
  const viewport = { scrollX: 120, scrollY: -45, zoom: 1.5 };
  const rect = { left: 10, top: 20 };
  const scene = screenToScene(310, 220, rect, viewport);
  const back = sceneToScreen(scene.x, scene.y, viewport);
  assert.ok(Math.abs(back.x - (310 - rect.left)) < 1e-6);
  assert.ok(Math.abs(back.y - (220 - rect.top)) < 1e-6);
});

test('normalizeRect handles negative drag directions', () => {
  const r = normalizeRect(200, 150, 50, 30);
  assert.deepEqual(r, { x: 50, y: 30, width: 150, height: 120 });
});

test('hitTestElement detects rectangle edges and filled interiors accurately', () => {
  const unfilled = createElement('rectangle', 100, 100, DEFAULT_TOOL_STYLE, {
    width: 120,
    height: 80,
  });
  // Inside unfilled rectangle center should miss, edge should hit
  assert.equal(hitTestElement(unfilled, 160, 140, 1), false);
  assert.equal(hitTestElement(unfilled, 100, 140, 1), true);

  const filled = createElement(
    'rectangle',
    100,
    100,
    { ...DEFAULT_TOOL_STYLE, backgroundColor: '#a5d8ff' },
    { width: 120, height: 80 }
  );
  assert.equal(hitTestElement(filled, 160, 140, 1), true);
});

test('hitTestElement respects rotated shapes', () => {
  const rect = createElement('rectangle', 100, 100, {
    ...DEFAULT_TOOL_STYLE,
    backgroundColor: '#ffc9c9',
  }, {
    width: 200,
    height: 40,
    angle: Math.PI / 2,
  });
  const b = getElementBounds(rect);
  // Center is (200, 120), rotated 90 deg -> spans y from 20 to 220, x from 180 to 220
  assert.ok(Math.abs(b.cx - 200) < 1e-6);
  assert.ok(Math.abs(b.cy - 120) < 1e-6);
  assert.equal(hitTestElement(rect, 200, 40, 1), true);
  assert.equal(hitTestElement(rect, 120, 120, 1), false);
});

test('getElementAtPosition picks top-most z-order element', () => {
  const bottom = createElement('rectangle', 0, 0, {
    ...DEFAULT_TOOL_STYLE,
    backgroundColor: '#ffc9c9',
  }, { width: 100, height: 100 });
  const top = createElement('ellipse', 20, 20, {
    ...DEFAULT_TOOL_STYLE,
    backgroundColor: '#b2f2bb',
  }, { width: 60, height: 60 });
  const picked = getElementAtPosition([bottom, top], 50, 50, 1);
  assert.equal(picked?.id, top.id);
});

test('elementsInMarquee finds intersecting elements', () => {
  const a = createElement('rectangle', 10, 10, DEFAULT_TOOL_STYLE, { width: 40, height: 40 });
  const b = createElement('rectangle', 300, 300, DEFAULT_TOOL_STYLE, { width: 40, height: 40 });
  const hits = elementsInMarquee([a, b], { x: 0, y: 0, width: 60, height: 60 });
  assert.deepEqual(hits.map((e) => e.id), [a.id]);
});

test('computeSnapDelta aligns centers and edges within threshold', () => {
  const stationary = createElement('rectangle', 100, 100, DEFAULT_TOOL_STYLE, {
    width: 100,
    height: 100,
  });
  const moving = createElement('rectangle', 103, 250, DEFAULT_TOOL_STYLE, {
    width: 100,
    height: 80,
  });
  const { dx, guides } = computeSnapDelta(getElementBounds(moving), [stationary], 6);
  assert.equal(dx, -3);
  assert.ok(guides.some((g) => g.axis === 'x' && g.position === 100));
});

test('syncBoundLinearElements updates arrow endpoints when bound shape moves', () => {
  const boxA = createElement('rectangle', 0, 0, DEFAULT_TOOL_STYLE, { width: 100, height: 60 });
  const boxB = createElement('rectangle', 250, 0, DEFAULT_TOOL_STYLE, { width: 100, height: 60 });
  const arrow = createElement('arrow', 106, 30, DEFAULT_TOOL_STYLE, {
    points: [[0, 0], [138, 0]],
    width: 138,
    height: 0,
    startBinding: { elementId: boxA.id, focus: 0, gap: 6 },
    endBinding: { elementId: boxB.id, focus: 0, gap: 6 },
  });

  // Move boxB down by 100px
  const movedB = { ...boxB, y: 100 };
  const next = syncBoundLinearElements([boxA, movedB, arrow], new Set([movedB.id]));
  const updatedArrow = next[2];
  assert.equal(updatedArrow.type, 'arrow');
  if (updatedArrow.type === 'arrow') {
    const endAbsY = updatedArrow.y + updatedArrow.points[1][1];
    assert.ok(endAbsY > 90);
  }
});

test('history push, undo, redo preserve immutability and clear future on branch', () => {
  const r1 = createElement('rectangle', 0, 0, DEFAULT_TOOL_STYLE, { width: 50, height: 50 });
  const r2 = createElement('ellipse', 80, 0, DEFAULT_TOOL_STYLE, { width: 50, height: 50 });

  let hist = createHistoryState([]);
  hist = pushHistory(hist, [r1]);
  hist = pushHistory(hist, [r1, r2]);
  assert.equal(hist.present.length, 2);

  hist = undoHistory(hist);
  assert.equal(hist.present.length, 1);
  assert.equal(hist.present[0].id, r1.id);

  hist = redoHistory(hist);
  assert.equal(hist.present.length, 2);

  hist = undoHistory(hist);
  const r3 = createElement('diamond', 10, 10, DEFAULT_TOOL_STYLE, { width: 40, height: 40 });
  hist = pushHistory(hist, [r1, r3]);
  assert.equal(hist.future.length, 0);
  assert.equal(hist.present[1].id, r3.id);
});

test('duplicate, reorder, group, and ungroup elements work cleanly', () => {
  const e1 = createElement('rectangle', 0, 0, DEFAULT_TOOL_STYLE, { width: 40, height: 40 });
  const e2 = createElement('ellipse', 50, 0, DEFAULT_TOOL_STYLE, { width: 40, height: 40 });
  const e3 = createElement('diamond', 100, 0, DEFAULT_TOOL_STYLE, { width: 40, height: 40 });

  const grouped = groupSelectedElements([e1, e2, e3], new Set([e1.id, e2.id]));
  assert.equal(grouped[0].groupIds.length, 1);
  assert.equal(grouped[0].groupIds[0], grouped[1].groupIds[0]);
  assert.equal(grouped[2].groupIds.length, 0);

  const ungrouped = ungroupSelectedElements(grouped, new Set([e1.id, e2.id]));
  assert.equal(ungrouped[0].groupIds.length, 0);

  const broughtFront = reorderElements([e1, e2, e3], new Set([e1.id]), 'front');
  assert.deepEqual(broughtFront.map((e) => e.id), [e2.id, e3.id, e1.id]);

  const { nextElements, newIds } = duplicateElements([e1, e2], new Set([e1.id]), 20);
  assert.equal(nextElements.length, 3);
  assert.equal(newIds.length, 1);
  assert.equal(nextElements[2].x, 20);
});

test('adaptColorForTheme keeps light colors unchanged and inverts dark strokes in dark mode', () => {
  assert.equal(adaptColorForTheme('#1e1e1e', 'light'), '#1e1e1e');
  assert.equal(adaptColorForTheme('transparent', 'dark'), 'transparent');
  const darkInverted = adaptColorForTheme('#1e1e1e', 'dark');
  assert.notEqual(darkInverted, '#1e1e1e');
  // Lightness should be high (> 80%)
  const r = parseInt(darkInverted.slice(1, 3), 16);
  assert.ok(r > 200);
});

test('serializeExcalidrawFile and parseExcalidrawFile roundtrip cleanly', () => {
  const rect = createElement('rectangle', 15, 25, DEFAULT_TOOL_STYLE, { width: 120, height: 70 });
  const json = serializeExcalidrawFile([rect], '#f8f9fa', true);
  const parsed = parseExcalidrawFile(json);
  assert.equal(parsed.elements.length, 1);
  assert.equal(parsed.elements[0].id, rect.id);
  assert.equal(parsed.viewBackgroundColor, '#f8f9fa');
  assert.equal(parsed.gridMode, true);
});
