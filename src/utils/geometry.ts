import type {
  Bounds,
  ExcalidrawElement,
  HandleType,
  LinearElement,
  SnapGuide,
  ViewportState,
} from '../types/excalidraw';

export function screenToScene(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number },
  viewport: ViewportState
): { x: number; y: number } {
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  return {
    x: sx / viewport.zoom - viewport.scrollX,
    y: sy / viewport.zoom - viewport.scrollY,
  };
}

export function sceneToScreen(
  sceneX: number,
  sceneY: number,
  viewport: ViewportState
): { x: number; y: number } {
  return {
    x: (sceneX + viewport.scrollX) * viewport.zoom,
    y: (sceneY + viewport.scrollY) * viewport.zoom,
  };
}

export function rotatePoint(
  px: number,
  py: number,
  cx: number,
  cy: number,
  angle: number
): [number, number] {
  if (angle === 0) return [px, py];
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = px - cx;
  const dy = py - cy;
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
}

export function normalizeRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { x: number; y: number; width: number; height: number } {
  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  const maxX = Math.max(x1, x2);
  const maxY = Math.max(y1, y2);
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function getPointsBounds(
  points: [number, number][],
  offsetX = 0,
  offsetY = 0
): Bounds {
  if (points.length === 0) {
    return {
      minX: offsetX,
      minY: offsetY,
      maxX: offsetX,
      maxY: offsetY,
      width: 0,
      height: 0,
      cx: offsetX,
      cy: offsetY,
    };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [px, py] of points) {
    const x = offsetX + px;
    const y = offsetY + py;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const width = maxX - minX;
  const height = maxY - minY;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    cx: minX + width / 2,
    cy: minY + height / 2,
  };
}

export function getUnrotatedElementBounds(el: ExcalidrawElement): Bounds {
  if (el.type === 'arrow' || el.type === 'line' || el.type === 'freedraw') {
    return getPointsBounds(el.points, el.x, el.y);
  }
  const minX = Math.min(el.x, el.x + el.width);
  const minY = Math.min(el.y, el.y + el.height);
  const maxX = Math.max(el.x, el.x + el.width);
  const maxY = Math.max(el.y, el.y + el.height);
  const width = maxX - minX;
  const height = maxY - minY;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    cx: minX + width / 2,
    cy: minY + height / 2,
  };
}

export function getElementBounds(el: ExcalidrawElement): Bounds {
  const b = getUnrotatedElementBounds(el);
  if (!el.angle) return b;
  const corners: [number, number][] = [
    rotatePoint(b.minX, b.minY, b.cx, b.cy, el.angle),
    rotatePoint(b.maxX, b.minY, b.cx, b.cy, el.angle),
    rotatePoint(b.maxX, b.maxY, b.cx, b.cy, el.angle),
    rotatePoint(b.minX, b.maxY, b.cx, b.cy, el.angle),
  ];
  return getPointsBounds(corners);
}

export function getCommonBounds(elements: ExcalidrawElement[]): Bounds | null {
  const active = elements.filter((e) => !e.isDeleted);
  if (active.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of active) {
    const b = getElementBounds(el);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  const width = maxX - minX;
  const height = maxY - minY;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    cx: minX + width / 2,
    cy: minY + height / 2,
  };
}

export function distanceToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

export function hitTestElement(
  el: ExcalidrawElement,
  sceneX: number,
  sceneY: number,
  zoom = 1
): boolean {
  if (el.isDeleted) return false;
  const tolerance = Math.max(8, 10 / zoom) + el.strokeWidth / 2;
  const b = getUnrotatedElementBounds(el);
  const [lx, ly] = rotatePoint(sceneX, sceneY, b.cx, b.cy, -el.angle);

  if (el.type === 'text' || el.type === 'image') {
    return (
      lx >= b.minX - 6 &&
      lx <= b.maxX + 6 &&
      ly >= b.minY - 6 &&
      ly <= b.maxY + 6
    );
  }

  if (el.type === 'arrow' || el.type === 'line') {
    if (el.points.length < 2) return false;
    for (let i = 0; i < el.points.length - 1; i += 1) {
      const [x1, y1] = el.points[i];
      const [x2, y2] = el.points[i + 1];
      const dist = distanceToSegment(
        lx,
        ly,
        el.x + x1,
        el.y + y1,
        el.x + x2,
        el.y + y2
      );
      if (dist <= tolerance) return true;
    }
    return false;
  }

  if (el.type === 'freedraw') {
    if (el.points.length === 1) {
      return Math.hypot(lx - (el.x + el.points[0][0]), ly - (el.y + el.points[0][1])) <= tolerance;
    }
    for (let i = 0; i < el.points.length - 1; i += 1) {
      const [x1, y1] = el.points[i];
      const [x2, y2] = el.points[i + 1];
      if (
        distanceToSegment(lx, ly, el.x + x1, el.y + y1, el.x + x2, el.y + y2) <=
        tolerance
      ) {
        return true;
      }
    }
    return false;
  }

  const hasFill = el.backgroundColor !== 'transparent' && el.backgroundColor !== '';

  if (el.type === 'rectangle') {
    if (hasFill) {
      return (
        lx >= b.minX - tolerance / 2 &&
        lx <= b.maxX + tolerance / 2 &&
        ly >= b.minY - tolerance / 2 &&
        ly <= b.maxY + tolerance / 2
      );
    }
    const edges: [number, number, number, number][] = [
      [b.minX, b.minY, b.maxX, b.minY],
      [b.maxX, b.minY, b.maxX, b.maxY],
      [b.maxX, b.maxY, b.minX, b.maxY],
      [b.minX, b.maxY, b.minX, b.minY],
    ];
    return edges.some(([x1, y1, x2, y2]) => distanceToSegment(lx, ly, x1, y1, x2, y2) <= tolerance);
  }

  if (el.type === 'ellipse') {
    const rx = Math.max(1, b.width / 2);
    const ry = Math.max(1, b.height / 2);
    const nx = (lx - b.cx) / rx;
    const ny = (ly - b.cy) / ry;
    const normDist = Math.hypot(nx, ny);
    if (hasFill) {
      return normDist <= 1 + tolerance / Math.min(rx, ry);
    }
    const approxDistFromEdge = Math.abs(normDist - 1) * Math.min(rx, ry);
    return approxDistFromEdge <= tolerance;
  }

  if (el.type === 'diamond') {
    const rx = Math.max(1, b.width / 2);
    const ry = Math.max(1, b.height / 2);
    const manhattan = Math.abs(lx - b.cx) / rx + Math.abs(ly - b.cy) / ry;
    if (hasFill) {
      return manhattan <= 1 + tolerance / Math.min(rx, ry);
    }
    const edges: [number, number, number, number][] = [
      [b.cx, b.minY, b.maxX, b.cy],
      [b.maxX, b.cy, b.cx, b.maxY],
      [b.cx, b.maxY, b.minX, b.cy],
      [b.minX, b.cy, b.cx, b.minY],
    ];
    return edges.some(([x1, y1, x2, y2]) => distanceToSegment(lx, ly, x1, y1, x2, y2) <= tolerance);
  }

  return false;
}

export function getElementAtPosition(
  elements: ExcalidrawElement[],
  sceneX: number,
  sceneY: number,
  zoom = 1
): ExcalidrawElement | null {
  for (let i = elements.length - 1; i >= 0; i -= 1) {
    const el = elements[i];
    if (hitTestElement(el, sceneX, sceneY, zoom)) {
      return el;
    }
  }
  return null;
}

export function elementsInMarquee(
  elements: ExcalidrawElement[],
  marquee: { x: number; y: number; width: number; height: number }
): ExcalidrawElement[] {
  const mMaxX = marquee.x + marquee.width;
  const mMaxY = marquee.y + marquee.height;
  return elements.filter((el) => {
    if (el.isDeleted) return false;
    const b = getElementBounds(el);
    return !(
      b.maxX < marquee.x ||
      b.minX > mMaxX ||
      b.maxY < marquee.y ||
      b.minY > mMaxY
    );
  });
}

export function getSelectionHandlePositions(
  bounds: Bounds,
  angle: number,
  zoom: number
): Record<Exclude<HandleType, 'point-start' | 'point-end'>, [number, number]> {
  const pad = 6 / zoom;
  const rotOffset = 26 / zoom;
  const minX = bounds.minX - pad;
  const minY = bounds.minY - pad;
  const maxX = bounds.maxX + pad;
  const maxY = bounds.maxY + pad;
  const cx = bounds.cx;
  const cy = bounds.cy;

  return {
    nw: rotatePoint(minX, minY, cx, cy, angle),
    n: rotatePoint(cx, minY, cx, cy, angle),
    ne: rotatePoint(maxX, minY, cx, cy, angle),
    e: rotatePoint(maxX, cy, cx, cy, angle),
    se: rotatePoint(maxX, maxY, cx, cy, angle),
    s: rotatePoint(cx, maxY, cx, cy, angle),
    sw: rotatePoint(minX, maxY, cx, cy, angle),
    w: rotatePoint(minX, cy, cx, cy, angle),
    rotation: rotatePoint(cx, minY - rotOffset, cx, cy, angle),
  };
}

export function hitTestSelectionHandles(
  selectedElements: ExcalidrawElement[],
  sceneX: number,
  sceneY: number,
  zoom: number
): HandleType | null {
  if (selectedElements.length === 0) return null;
  const hitRadius = 9 / zoom;

  if (
    selectedElements.length === 1 &&
    (selectedElements[0].type === 'arrow' || selectedElements[0].type === 'line') &&
    selectedElements[0].points.length === 2
  ) {
    const el = selectedElements[0];
    const b = getUnrotatedElementBounds(el);
    const p0 = rotatePoint(el.x + el.points[0][0], el.y + el.points[0][1], b.cx, b.cy, el.angle);
    const p1 = rotatePoint(
      el.x + el.points[el.points.length - 1][0],
      el.y + el.points[el.points.length - 1][1],
      b.cx,
      b.cy,
      el.angle
    );
    if (Math.hypot(sceneX - p0[0], sceneY - p0[1]) <= hitRadius) return 'point-start';
    if (Math.hypot(sceneX - p1[0], sceneY - p1[1]) <= hitRadius) return 'point-end';
  }

  const single = selectedElements.length === 1 ? selectedElements[0] : null;
  const angle = single ? single.angle : 0;
  const bounds = single
    ? getUnrotatedElementBounds(single)
    : getCommonBounds(selectedElements);
  if (!bounds) return null;

  const handles = getSelectionHandlePositions(bounds, angle, zoom);
  const order: Exclude<HandleType, 'point-start' | 'point-end'>[] = [
    'rotation',
    'nw',
    'ne',
    'se',
    'sw',
    'n',
    'e',
    's',
    'w',
  ];
  for (const key of order) {
    const [hx, hy] = handles[key];
    if (Math.hypot(sceneX - hx, sceneY - hy) <= hitRadius) {
      return key;
    }
  }
  return null;
}

export function getSnapAnchorOnShape(
  target: ExcalidrawElement,
  fromX: number,
  fromY: number
): [number, number] {
  const b = getUnrotatedElementBounds(target);
  const [lx, ly] = rotatePoint(fromX, fromY, b.cx, b.cy, -target.angle);
  const dx = lx - b.cx;
  const dy = ly - b.cy;
  const hw = Math.max(1, b.width / 2);
  const hh = Math.max(1, b.height / 2);

  let ax = b.cx;
  let ay = b.cy;

  if (target.type === 'ellipse') {
    const angle = Math.atan2(dy / hh, dx / hw);
    ax = b.cx + Math.cos(angle) * (hw + 6);
    ay = b.cy + Math.sin(angle) * (hh + 6);
  } else if (target.type === 'diamond') {
    const denom = Math.abs(dx) / hw + Math.abs(dy) / hh || 1;
    const scale = (1 + 8 / Math.min(hw, hh)) / denom;
    ax = b.cx + dx * scale;
    ay = b.cy + dy * scale;
  } else {
    const sx = dx === 0 ? Infinity : hw / Math.abs(dx);
    const sy = dy === 0 ? Infinity : hh / Math.abs(dy);
    const t = Math.min(sx, sy);
    ax = b.cx + dx * t;
    ay = b.cy + dy * t;
    const len = Math.hypot(dx, dy) || 1;
    ax += (dx / len) * 6;
    ay += (dy / len) * 6;
  }

  return rotatePoint(ax, ay, b.cx, b.cy, target.angle);
}

export function findBindableShape(
  elements: ExcalidrawElement[],
  sceneX: number,
  sceneY: number,
  excludeIds: Set<string>
): ExcalidrawElement | null {
  for (let i = elements.length - 1; i >= 0; i -= 1) {
    const el = elements[i];
    if (el.isDeleted || excludeIds.has(el.id)) continue;
    if (el.type !== 'rectangle' && el.type !== 'diamond' && el.type !== 'ellipse') {
      continue;
    }
    const b = getElementBounds(el);
    const pad = 16;
    if (
      sceneX >= b.minX - pad &&
      sceneX <= b.maxX + pad &&
      sceneY >= b.minY - pad &&
      sceneY <= b.maxY + pad
    ) {
      return el;
    }
  }
  return null;
}

export function computeSnapDelta(
  movingBounds: Bounds,
  otherElements: ExcalidrawElement[],
  threshold = 6
): { dx: number; dy: number; guides: SnapGuide[] } {
  let bestDx = 0;
  let bestDy = 0;
  let minDistX = threshold + 1;
  let minDistY = threshold + 1;
  let matchedX: { pos: number; minY: number; maxY: number } | null = null;
  let matchedY: { pos: number; minX: number; maxX: number } | null = null;

  const movingXs = [movingBounds.minX, movingBounds.cx, movingBounds.maxX];
  const movingYs = [movingBounds.minY, movingBounds.cy, movingBounds.maxY];

  for (const el of otherElements) {
    if (el.isDeleted) continue;
    const b = getElementBounds(el);
    const targetXs = [b.minX, b.cx, b.maxX];
    const targetYs = [b.minY, b.cy, b.maxY];

    for (const mx of movingXs) {
      for (const tx of targetXs) {
        const d = Math.abs(tx - mx);
        if (d < minDistX) {
          minDistX = d;
          bestDx = tx - mx;
          matchedX = {
            pos: tx,
            minY: Math.min(movingBounds.minY, b.minY) - 16,
            maxY: Math.max(movingBounds.maxY, b.maxY) + 16,
          };
        }
      }
    }

    for (const my of movingYs) {
      for (const ty of targetYs) {
        const d = Math.abs(ty - my);
        if (d < minDistY) {
          minDistY = d;
          bestDy = ty - my;
          matchedY = {
            pos: ty,
            minX: Math.min(movingBounds.minX, b.minX) - 16,
            maxX: Math.max(movingBounds.maxX, b.maxX) + 16,
          };
        }
      }
    }
  }

  const guides: SnapGuide[] = [];
  if (matchedX) {
    guides.push({
      axis: 'x',
      position: matchedX.pos,
      start: matchedX.minY,
      end: matchedX.maxY,
    });
  }
  if (matchedY) {
    guides.push({
      axis: 'y',
      position: matchedY.pos,
      start: matchedY.minX,
      end: matchedY.maxX,
    });
  }

  return { dx: bestDx, dy: bestDy, guides };
}

export function syncBoundLinearElements(
  elements: ExcalidrawElement[],
  movedIds: Set<string>
): ExcalidrawElement[] {
  const byId = new Map(elements.map((e) => [e.id, e]));
  let changed = false;

  const updated = elements.map((el) => {
    if (el.type !== 'arrow' && el.type !== 'line') return el;
    const linear = el as LinearElement;
    if (linear.points.length < 2) return el;

    const startTarget = linear.startBinding ? byId.get(linear.startBinding.elementId) : null;
    const endTarget = linear.endBinding ? byId.get(linear.endBinding.elementId) : null;

    const needStartUpdate = startTarget && !startTarget.isDeleted && movedIds.has(startTarget.id);
    const needEndUpdate = endTarget && !endTarget.isDeleted && movedIds.has(endTarget.id);

    if (!needStartUpdate && !needEndUpdate) return el;

    changed = true;
    const absPoints: [number, number][] = linear.points.map(([px, py]) => [
      linear.x + px,
      linear.y + py,
    ]);

    const otherEnd = absPoints[absPoints.length - 1];
    const otherStart = absPoints[0];

    if (needStartUpdate && startTarget) {
      absPoints[0] = getSnapAnchorOnShape(startTarget, otherEnd[0], otherEnd[1]);
    }
    if (needEndUpdate && endTarget) {
      absPoints[absPoints.length - 1] = getSnapAnchorOnShape(
        endTarget,
        absPoints[0][0],
        absPoints[0][1]
      );
      if (needStartUpdate && startTarget) {
        absPoints[0] = getSnapAnchorOnShape(
          startTarget,
          absPoints[absPoints.length - 1][0],
          absPoints[absPoints.length - 1][1]
        );
      }
    } else if (needStartUpdate && startTarget) {
      absPoints[0] = getSnapAnchorOnShape(startTarget, otherStart[0] === absPoints[0][0] ? otherEnd[0] : otherStart[0], otherEnd[1]);
    }

    const originX = absPoints[0][0];
    const originY = absPoints[0][1];
    const relPoints: [number, number][] = absPoints.map(([ax, ay]) => [
      ax - originX,
      ay - originY,
    ]);
    const b = getPointsBounds(relPoints);

    return {
      ...linear,
      x: originX,
      y: originY,
      width: b.width,
      height: b.height,
      points: relPoints,
      version: linear.version + 1,
    };
  });

  return changed ? updated : elements;
}
