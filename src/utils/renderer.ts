import rough from 'roughjs';
import getStroke from 'perfect-freehand';
import type {
  Arrowhead,
  ExcalidrawElement,
  FreedrawElement,
  LinearElement,
  SnapGuide,
  TextElement,
  ViewportState,
} from '../types/excalidraw';
import { adaptColorForTheme } from './color';
import { getFontCssFamily } from './elements';
import {
  getCommonBounds,
  getSelectionHandlePositions,
  getUnrotatedElementBounds,
  rotatePoint,
} from './geometry';

const imageCache = new Map<string, HTMLImageElement>();

function getStrokeDash(strokeStyle: ExcalidrawElement['strokeStyle'], strokeWidth: number): number[] | undefined {
  if (strokeStyle === 'dashed') {
    return [strokeWidth * 3 + 4, strokeWidth * 2 + 4];
  }
  if (strokeStyle === 'dotted') {
    return [Math.max(1.5, strokeWidth), strokeWidth * 2 + 2];
  }
  return undefined;
}

export function buildRoundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  if (radius <= 0) {
    return `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`;
  }
  return [
    `M ${x + radius} ${y}`,
    `L ${x + w - radius} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + radius}`,
    `L ${x + w} ${y + h - radius}`,
    `Q ${x + w} ${y + h} ${x + w - radius} ${y + h}`,
    `L ${x + radius} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - radius}`,
    `L ${x} ${y + radius}`,
    `Q ${x} ${y} ${x + radius} ${y}`,
    'Z',
  ].join(' ');
}

export function buildDiamondPath(x: number, y: number, w: number, h: number, rounded: boolean): string {
  const topX = x + w / 2;
  const topY = y;
  const rightX = x + w;
  const rightY = y + h / 2;
  const bottomX = x + w / 2;
  const bottomY = y + h;
  const leftX = x;
  const leftY = y + h / 2;

  if (!rounded) {
    return `M ${topX} ${topY} L ${rightX} ${rightY} L ${bottomX} ${bottomY} L ${leftX} ${leftY} Z`;
  }

  const f = 0.14;
  const lerp = (ax: number, ay: number, bx: number, by: number, t: number): [number, number] => [
    ax + (bx - ax) * t,
    ay + (by - ay) * t,
  ];

  const [t1x, t1y] = lerp(topX, topY, leftX, leftY, f);
  const [t2x, t2y] = lerp(topX, topY, rightX, rightY, f);
  const [r1x, r1y] = lerp(rightX, rightY, topX, topY, f);
  const [r2x, r2y] = lerp(rightX, rightY, bottomX, bottomY, f);
  const [b1x, b1y] = lerp(bottomX, bottomY, rightX, rightY, f);
  const [b2x, b2y] = lerp(bottomX, bottomY, leftX, leftY, f);
  const [l1x, l1y] = lerp(leftX, leftY, bottomX, bottomY, f);
  const [l2x, l2y] = lerp(leftX, leftY, topX, topY, f);

  return [
    `M ${t2x} ${t2y}`,
    `L ${r1x} ${r1y}`,
    `Q ${rightX} ${rightY} ${r2x} ${r2y}`,
    `L ${b1x} ${b1y}`,
    `Q ${bottomX} ${bottomY} ${b2x} ${b2y}`,
    `L ${l1x} ${l1y}`,
    `Q ${leftX} ${leftY} ${l2x} ${l2y}`,
    `L ${t1x} ${t1y}`,
    `Q ${topX} ${topY} ${t2x} ${t2y}`,
    'Z',
  ].join(' ');
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  fromX: number,
  fromY: number,
  type: Arrowhead,
  strokeWidth: number,
  color: string
) {
  if (!type) return;
  const angle = Math.atan2(tipY - fromY, tipX - fromX);
  const size = Math.max(10, strokeWidth * 4 + 6);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (type === 'arrow') {
    const spread = Math.PI / 6;
    ctx.beginPath();
    ctx.moveTo(
      tipX - size * Math.cos(angle - spread),
      tipY - size * Math.sin(angle - spread)
    );
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(
      tipX - size * Math.cos(angle + spread),
      tipY - size * Math.sin(angle + spread)
    );
    ctx.stroke();
  } else if (type === 'triangle') {
    const spread = Math.PI / 6.5;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(
      tipX - size * Math.cos(angle - spread),
      tipY - size * Math.sin(angle - spread)
    );
    ctx.lineTo(
      tipX - size * Math.cos(angle + spread),
      tipY - size * Math.sin(angle + spread)
    );
    ctx.closePath();
    ctx.fill();
  } else if (type === 'bar') {
    const perp = angle + Math.PI / 2;
    const half = size * 0.55;
    ctx.beginPath();
    ctx.moveTo(tipX + half * Math.cos(perp), tipY + half * Math.sin(perp));
    ctx.lineTo(tipX - half * Math.cos(perp), tipY - half * Math.sin(perp));
    ctx.stroke();
  } else if (type === 'dot') {
    ctx.beginPath();
    ctx.arc(tipX, tipY, Math.max(3.5, strokeWidth * 1.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function getFreehandSvgPath(points: [number, number][], strokeWidth: number): string {
  if (points.length === 0) return '';
  const outline = getStroke(points, {
    size: strokeWidth * 2.5 + 2,
    thinning: 0.48,
    smoothing: 0.55,
    streamline: 0.45,
    simulatePressure: true,
  });
  if (outline.length === 0) return '';
  const d: string[] = [];
  const [x0, y0] = outline[0];
  d.push(`M ${x0.toFixed(2)} ${y0.toFixed(2)}`);
  for (let i = 1; i < outline.length; i += 1) {
    const [x1, y1] = outline[i - 1];
    const [x2, y2] = outline[i];
    const mx = ((x1 + x2) / 2).toFixed(2);
    const my = ((y1 + y2) / 2).toFixed(2);
    d.push(`Q ${x1.toFixed(2)} ${y1.toFixed(2)} ${mx} ${my}`);
  }
  d.push('Z');
  return d.join(' ');
}

function renderSingleElement(
  ctx: CanvasRenderingContext2D,
  rc: ReturnType<typeof rough.canvas>,
  el: ExcalidrawElement,
  theme: 'light' | 'dark',
  onImageLoad?: () => void
) {
  if (el.isDeleted) return;

  const strokeColor = adaptColorForTheme(el.strokeColor, theme);
  const bgColor =
    el.backgroundColor === 'transparent'
      ? 'transparent'
      : adaptColorForTheme(el.backgroundColor, theme);

  const b = getUnrotatedElementBounds(el);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity / 100));

  if (el.angle !== 0) {
    ctx.translate(b.cx, b.cy);
    ctx.rotate(el.angle);
    ctx.translate(-b.cx, -b.cy);
  }

  const dash = getStrokeDash(el.strokeStyle, el.strokeWidth);
  const roughOpts = {
    seed: el.seed,
    stroke: strokeColor,
    strokeWidth: el.strokeWidth,
    roughness: el.roughness,
    fill: bgColor === 'transparent' ? undefined : bgColor,
    fillStyle: el.fillStyle,
    fillWeight: el.strokeWidth * 0.65,
    hachureGap: Math.max(4, el.strokeWidth * 2.5 + 2),
    strokeLineDash: dash,
    disableMultiStroke: el.strokeStyle !== 'solid' || el.roughness === 0,
  };

  if (el.type === 'rectangle') {
    const w = Math.abs(el.width);
    const h = Math.abs(el.height);
    const x = Math.min(el.x, el.x + el.width);
    const y = Math.min(el.y, el.y + el.height);
    if (w > 0.5 && h > 0.5) {
      if (el.roundness) {
        const radius = Math.min(32, Math.min(w, h) * 0.25);
        rc.path(buildRoundedRectPath(x, y, w, h, radius), roughOpts);
      } else {
        rc.rectangle(x, y, w, h, roughOpts);
      }
    }
  } else if (el.type === 'ellipse') {
    const w = Math.abs(el.width);
    const h = Math.abs(el.height);
    const x = Math.min(el.x, el.x + el.width);
    const y = Math.min(el.y, el.y + el.height);
    if (w > 0.5 && h > 0.5) {
      rc.ellipse(x + w / 2, y + h / 2, w, h, {
        ...roughOpts,
        curveStepCount: 24,
      });
    }
  } else if (el.type === 'diamond') {
    const w = Math.abs(el.width);
    const h = Math.abs(el.height);
    const x = Math.min(el.x, el.x + el.width);
    const y = Math.min(el.y, el.y + el.height);
    if (w > 0.5 && h > 0.5) {
      rc.path(buildDiamondPath(x, y, w, h, Boolean(el.roundness)), roughOpts);
    }
  } else if (el.type === 'arrow' || el.type === 'line') {
    const linear = el as LinearElement;
    const pts: [number, number][] = linear.points.map(([px, py]) => [
      linear.x + px,
      linear.y + py,
    ]);
    if (pts.length >= 2) {
      if (linear.roundness && pts.length > 2) {
        rc.curve(pts, {
          ...roughOpts,
          fill: undefined,
        });
      } else {
        rc.linearPath(pts, {
          ...roughOpts,
          fill: undefined,
        });
      }
      if (linear.startArrowhead) {
        drawArrowhead(
          ctx,
          pts[0][0],
          pts[0][1],
          pts[1][0],
          pts[1][1],
          linear.startArrowhead,
          linear.strokeWidth,
          strokeColor
        );
      }
      if (linear.endArrowhead) {
        const last = pts.length - 1;
        drawArrowhead(
          ctx,
          pts[last][0],
          pts[last][1],
          pts[last - 1][0],
          pts[last - 1][1],
          linear.endArrowhead,
          linear.strokeWidth,
          strokeColor
        );
      }
    }
  } else if (el.type === 'freedraw') {
    const fd = el as FreedrawElement;
    if (fd.points.length === 1) {
      ctx.fillStyle = strokeColor;
      ctx.beginPath();
      ctx.arc(fd.x + fd.points[0][0], fd.y + fd.points[0][1], fd.strokeWidth * 1.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (fd.points.length > 1) {
      const absPts: [number, number][] = fd.points.map(([px, py]) => [fd.x + px, fd.y + py]);
      const pathStr = getFreehandSvgPath(absPts, fd.strokeWidth);
      if (pathStr) {
        const p2d = new Path2D(pathStr);
        ctx.fillStyle = strokeColor;
        ctx.fill(p2d);
      }
    }
  } else if (el.type === 'text') {
    const te = el as TextElement;
    ctx.font = `${te.fontSize}px ${getFontCssFamily(te.fontFamily)}`;
    ctx.fillStyle = strokeColor;
    ctx.textBaseline = 'top';
    const lines = te.text.split('\n');
    const lineHeightPx = te.fontSize * te.lineHeight;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      let drawX = te.x;
      if (te.textAlign === 'center') {
        ctx.textAlign = 'center';
        drawX = te.x + te.width / 2;
      } else if (te.textAlign === 'right') {
        ctx.textAlign = 'right';
        drawX = te.x + te.width;
      } else {
        ctx.textAlign = 'left';
      }
      ctx.fillText(line, drawX, te.y + i * lineHeightPx);
    }
  } else if (el.type === 'image') {
    let img = imageCache.get(el.dataUrl);
    if (!img && el.dataUrl) {
      img = new Image();
      img.onload = () => onImageLoad?.();
      img.src = el.dataUrl;
      imageCache.set(el.dataUrl, img);
    }
    if (img && img.complete && img.naturalWidth > 0) {
      const x = Math.min(el.x, el.x + el.width);
      const y = Math.min(el.y, el.y + el.height);
      ctx.drawImage(img, x, y, Math.abs(el.width), Math.abs(el.height));
    } else {
      ctx.strokeStyle = strokeColor;
      ctx.strokeRect(el.x, el.y, el.width, el.height);
    }
  }

  ctx.restore();
}

export interface RenderSceneParams {
  canvas: HTMLCanvasElement;
  elements: ExcalidrawElement[];
  selectedIds: Set<string>;
  editingTextId: string | null;
  viewport: ViewportState;
  theme: 'light' | 'dark';
  canvasBg: string;
  gridMode: boolean;
  marquee: { x: number; y: number; width: number; height: number } | null;
  snapGuides: SnapGuide[];
  bindingHighlightId: string | null;
  eraserTrail: [number, number][];
  onImageLoad?: () => void;
}

export function renderScene({
  canvas,
  elements,
  selectedIds,
  editingTextId,
  viewport,
  theme,
  canvasBg,
  gridMode,
  marquee,
  snapGuides,
  bindingHighlightId,
  eraserTrail,
  onImageLoad,
}: RenderSceneParams): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const cssW = canvas.clientWidth || canvas.width / dpr;
  const cssH = canvas.clientHeight || canvas.height / dpr;

  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  }

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. Background
  ctx.fillStyle = canvasBg;
  ctx.fillRect(0, 0, cssW, cssH);

  // 2. Grid mode (20px scene grid)
  if (gridMode) {
    const gridSize = 20 * viewport.zoom;
    if (gridSize >= 6) {
      const offsetX = ((viewport.scrollX * viewport.zoom) % gridSize + gridSize) % gridSize;
      const offsetY = ((viewport.scrollY * viewport.zoom) % gridSize + gridSize) % gridSize;
      ctx.strokeStyle =
        theme === 'dark' ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.055)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = offsetX; x < cssW; x += gridSize) {
        ctx.moveTo(Math.round(x) + 0.5, 0);
        ctx.lineTo(Math.round(x) + 0.5, cssH);
      }
      for (let y = offsetY; y < cssH; y += gridSize) {
        ctx.moveTo(0, Math.round(y) + 0.5);
        ctx.lineTo(cssW, Math.round(y) + 0.5);
      }
      ctx.stroke();
    }
  }

  // 3. Apply scene camera transform
  ctx.scale(viewport.zoom, viewport.zoom);
  ctx.translate(viewport.scrollX, viewport.scrollY);

  const rc = rough.canvas(canvas);

  // 4. Render elements
  for (const el of elements) {
    if (el.isDeleted) continue;
    if (el.id === editingTextId) continue;
    renderSingleElement(ctx, rc, el, theme, onImageLoad);
  }

  // 5. Render binding highlight when dragging arrow near bindable shape
  if (bindingHighlightId) {
    const target = elements.find((e) => e.id === bindingHighlightId && !e.isDeleted);
    if (target) {
      const b = getUnrotatedElementBounds(target);
      ctx.save();
      if (target.angle) {
        ctx.translate(b.cx, b.cy);
        ctx.rotate(target.angle);
        ctx.translate(-b.cx, -b.cy);
      }
      ctx.strokeStyle = 'rgba(105, 101, 219, 0.55)';
      ctx.lineWidth = 4 / viewport.zoom;
      ctx.strokeRect(
        b.minX - 6 / viewport.zoom,
        b.minY - 6 / viewport.zoom,
        b.width + 12 / viewport.zoom,
        b.height + 12 / viewport.zoom
      );
      ctx.restore();
    }
  }

  // 6. Render snap alignment guides
  if (snapGuides.length > 0) {
    ctx.save();
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.setLineDash([4 / viewport.zoom, 4 / viewport.zoom]);
    for (const guide of snapGuides) {
      ctx.beginPath();
      if (guide.axis === 'x') {
        ctx.moveTo(guide.position, guide.start);
        ctx.lineTo(guide.position, guide.end);
      } else {
        ctx.moveTo(guide.start, guide.position);
        ctx.lineTo(guide.end, guide.position);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Render selection bounds & handles
  const selectedElements = elements.filter(
    (e) => selectedIds.has(e.id) && !e.isDeleted && e.id !== editingTextId
  );

  if (selectedElements.length > 0) {
    const single = selectedElements.length === 1 ? selectedElements[0] : null;
    const isLinearTwoPoint =
      single &&
      (single.type === 'arrow' || single.type === 'line') &&
      single.points.length === 2;

    if (selectedElements.length > 1) {
      // Subtle individual outlines for multi-selection
      ctx.save();
      ctx.strokeStyle = 'rgba(105, 101, 219, 0.35)';
      ctx.lineWidth = 1 / viewport.zoom;
      for (const el of selectedElements) {
        const b = getUnrotatedElementBounds(el);
        ctx.save();
        if (el.angle) {
          ctx.translate(b.cx, b.cy);
          ctx.rotate(el.angle);
          ctx.translate(-b.cx, -b.cy);
        }
        ctx.strokeRect(b.minX - 2 / viewport.zoom, b.minY - 2 / viewport.zoom, b.width + 4 / viewport.zoom, b.height + 4 / viewport.zoom);
        ctx.restore();
      }
      ctx.restore();
    }

    if (isLinearTwoPoint && single) {
      const b = getUnrotatedElementBounds(single);
      const p0 = rotatePoint(
        single.x + single.points[0][0],
        single.y + single.points[0][1],
        b.cx,
        b.cy,
        single.angle
      );
      const p1 = rotatePoint(
        single.x + single.points[1][0],
        single.y + single.points[1][1],
        b.cx,
        b.cy,
        single.angle
      );
      ctx.save();
      for (const [hx, hy] of [p0, p1]) {
        ctx.beginPath();
        ctx.arc(hx, hy, 5 / viewport.zoom, 0, Math.PI * 2);
        ctx.fillStyle = theme === 'dark' ? '#232329' : '#ffffff';
        ctx.fill();
        ctx.lineWidth = 1.5 / viewport.zoom;
        ctx.strokeStyle = '#6965db';
        ctx.stroke();
      }
      ctx.restore();
    } else {
      const bounds = single
        ? getUnrotatedElementBounds(single)
        : getCommonBounds(selectedElements);
      const angle = single ? single.angle : 0;

      if (bounds) {
        const pad = 6 / viewport.zoom;
        const anyLocked = selectedElements.some((e) => e.locked);
        ctx.save();
        if (angle !== 0) {
          ctx.translate(bounds.cx, bounds.cy);
          ctx.rotate(angle);
          ctx.translate(-bounds.cx, -bounds.cy);
        }
        ctx.strokeStyle = anyLocked ? '#868e96' : '#6965db';
        ctx.lineWidth = 1.25 / viewport.zoom;
        if (anyLocked) {
          ctx.setLineDash([4 / viewport.zoom, 4 / viewport.zoom]);
        }
        ctx.strokeRect(
          bounds.minX - pad,
          bounds.minY - pad,
          bounds.width + pad * 2,
          bounds.height + pad * 2
        );
        ctx.restore();

        if (!anyLocked) {
          const handles = getSelectionHandlePositions(bounds, angle, viewport.zoom);
          const topCenter = handles.n;
          const rotHandle = handles.rotation;

          ctx.save();
          ctx.strokeStyle = '#6965db';
          ctx.lineWidth = 1.25 / viewport.zoom;
          ctx.beginPath();
          ctx.moveTo(topCenter[0], topCenter[1]);
          ctx.lineTo(rotHandle[0], rotHandle[1]);
          ctx.stroke();

          // Rotation circle handle
          ctx.beginPath();
          ctx.arc(rotHandle[0], rotHandle[1], 4.5 / viewport.zoom, 0, Math.PI * 2);
          ctx.fillStyle = theme === 'dark' ? '#232329' : '#ffffff';
          ctx.fill();
          ctx.stroke();

          // 8 resize square handles
          const boxSize = 8 / viewport.zoom;
          const boxKeys: Array<keyof typeof handles> = [
            'nw',
            'n',
            'ne',
            'e',
            'se',
            's',
            'sw',
            'w',
          ];
          for (const key of boxKeys) {
            const [hx, hy] = handles[key];
            ctx.save();
            ctx.translate(hx, hy);
            ctx.rotate(angle);
            ctx.fillStyle = theme === 'dark' ? '#232329' : '#ffffff';
            ctx.strokeStyle = '#6965db';
            ctx.lineWidth = 1.5 / viewport.zoom;
            ctx.fillRect(-boxSize / 2, -boxSize / 2, boxSize, boxSize);
            ctx.strokeRect(-boxSize / 2, -boxSize / 2, boxSize, boxSize);
            ctx.restore();
          }
          ctx.restore();
        }
      }
    }
  }

  // 8. Marquee selection box
  if (marquee) {
    ctx.save();
    ctx.fillStyle = 'rgba(105, 101, 219, 0.1)';
    ctx.strokeStyle = '#6965db';
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.fillRect(marquee.x, marquee.y, marquee.width, marquee.height);
    ctx.strokeRect(marquee.x, marquee.y, marquee.width, marquee.height);
    ctx.restore();
  }

  // 9. Eraser trail
  if (eraserTrail.length > 1) {
    ctx.save();
    ctx.strokeStyle = theme === 'dark' ? 'rgba(255,120,120,0.45)' : 'rgba(224,49,49,0.35)';
    ctx.lineWidth = 10 / viewport.zoom;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(eraserTrail[0][0], eraserTrail[0][1]);
    for (let i = 1; i < eraserTrail.length; i += 1) {
      ctx.lineTo(eraserTrail[i][0], eraserTrail[i][1]);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function renderElementsToOffscreenCanvas(
  elements: ExcalidrawElement[],
  options: {
    backgroundColor: string | null;
    theme: 'light' | 'dark';
    padding?: number;
    scale?: number;
  }
): HTMLCanvasElement {
  const active = elements.filter((e) => !e.isDeleted);
  const pad = options.padding ?? 24;
  const scale = options.scale ?? 2;
  const bounds = getCommonBounds(active) ?? {
    minX: 0,
    minY: 0,
    maxX: 400,
    maxY: 300,
    width: 400,
    height: 300,
    cx: 200,
    cy: 150,
  };

  const width = Math.max(100, Math.ceil(bounds.width + pad * 2));
  const height = Math.max(100, Math.ceil(bounds.height + pad * 2));

  const offscreen = document.createElement('canvas');
  offscreen.width = width * scale;
  offscreen.height = height * scale;

  const ctx = offscreen.getContext('2d');
  if (!ctx) return offscreen;

  ctx.scale(scale, scale);
  if (options.backgroundColor) {
    ctx.fillStyle = options.backgroundColor;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.translate(-bounds.minX + pad, -bounds.minY + pad);

  const rc = rough.canvas(offscreen);
  for (const el of active) {
    renderSingleElement(ctx, rc, el, options.theme);
  }

  return offscreen;
}
