import rough from 'roughjs';
import type {
  Arrowhead,
  ExcalidrawElement,
  FreedrawElement,
  LinearElement,
  TextElement,
} from '../types/excalidraw';
import { adaptColorForTheme } from './color';
import { getFontCssFamily } from './elements';
import { getCommonBounds, getUnrotatedElementBounds } from './geometry';
import {
  buildDiamondPath,
  buildRoundedRectPath,
  getFreehandSvgPath,
} from './renderer';

export interface ExcalidrawFilePayload {
  type: 'excalidraw';
  version: 2;
  source: string;
  elements: ExcalidrawElement[];
  appState: {
    viewBackgroundColor: string;
    gridSize: number | null;
  };
}

export function serializeExcalidrawFile(
  elements: ExcalidrawElement[],
  canvasBackgroundColor: string,
  gridMode: boolean
): string {
  const payload: ExcalidrawFilePayload = {
    type: 'excalidraw',
    version: 2,
    source: 'https://sketchboard.local',
    elements: elements.filter((e) => !e.isDeleted),
    appState: {
      viewBackgroundColor: canvasBackgroundColor,
      gridSize: gridMode ? 20 : null,
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function parseExcalidrawFile(rawJson: string): {
  elements: ExcalidrawElement[];
  viewBackgroundColor?: string;
  gridMode?: boolean;
} {
  const parsed = JSON.parse(rawJson) as Partial<ExcalidrawFilePayload>;
  if (!parsed || !Array.isArray(parsed.elements)) {
    throw new Error('Invalid .excalidraw file: missing elements array.');
  }

  const normalized: ExcalidrawElement[] = [];
  for (const item of parsed.elements) {
    if (!item || typeof item !== 'object' || !item.type || item.isDeleted) continue;
    const allowed = [
      'rectangle',
      'diamond',
      'ellipse',
      'arrow',
      'line',
      'freedraw',
      'text',
      'image',
    ];
    if (!allowed.includes(item.type)) continue;
    const defaults = {
      strokeColor: '#1e1e1e',
      backgroundColor: 'transparent',
      fillStyle: 'hachure' as const,
      strokeWidth: 2,
      strokeStyle: 'solid' as const,
      roughness: 1,
      opacity: 100,
      seed: 1,
      angle: 0,
      roundness: null,
      groupIds: [] as string[],
      locked: false,
      isDeleted: false,
      version: 1,
    };
    normalized.push(Object.assign({}, defaults, item) as ExcalidrawElement);
  }

  return {
    elements: normalized,
    viewBackgroundColor: parsed.appState?.viewBackgroundColor,
    gridMode: typeof parsed.appState?.gridSize === 'number' && parsed.appState.gridSize > 0,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createArrowheadSvg(
  tipX: number,
  tipY: number,
  fromX: number,
  fromY: number,
  type: Arrowhead,
  strokeWidth: number,
  color: string
): string {
  if (!type) return '';
  const angle = Math.atan2(tipY - fromY, tipX - fromX);
  const size = Math.max(10, strokeWidth * 4 + 6);
  if (type === 'arrow') {
    const spread = Math.PI / 6;
    const x1 = tipX - size * Math.cos(angle - spread);
    const y1 = tipY - size * Math.sin(angle - spread);
    const x2 = tipX - size * Math.cos(angle + spread);
    const y2 = tipY - size * Math.sin(angle + spread);
    return `<path d="M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${tipX.toFixed(2)} ${tipY.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" />`;
  }
  if (type === 'triangle') {
    const spread = Math.PI / 6.5;
    const x1 = tipX - size * Math.cos(angle - spread);
    const y1 = tipY - size * Math.sin(angle - spread);
    const x2 = tipX - size * Math.cos(angle + spread);
    const y2 = tipY - size * Math.sin(angle + spread);
    return `<polygon points="${tipX.toFixed(2)},${tipY.toFixed(2)} ${x1.toFixed(2)},${y1.toFixed(2)} ${x2.toFixed(2)},${y2.toFixed(2)}" fill="${color}" />`;
  }
  if (type === 'bar') {
    const perp = angle + Math.PI / 2;
    const half = size * 0.55;
    return `<line x1="${(tipX + half * Math.cos(perp)).toFixed(2)}" y1="${(tipY + half * Math.sin(perp)).toFixed(2)}" x2="${(tipX - half * Math.cos(perp)).toFixed(2)}" y2="${(tipY - half * Math.sin(perp)).toFixed(2)}" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" />`;
  }
  if (type === 'dot') {
    return `<circle cx="${tipX.toFixed(2)}" cy="${tipY.toFixed(2)}" r="${Math.max(3.5, strokeWidth * 1.6)}" fill="${color}" />`;
  }
  return '';
}

export function exportElementsToSvg(
  elements: ExcalidrawElement[],
  options: {
    backgroundColor: string | null;
    theme: 'light' | 'dark';
    padding?: number;
  }
): string {
  const active = elements.filter((e) => !e.isDeleted);
  const pad = options.padding ?? 24;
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
  const offsetX = -bounds.minX + pad;
  const offsetY = -bounds.minY + pad;

  const svgDoc = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgDoc.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svgDoc.setAttribute('width', String(width));
  svgDoc.setAttribute('height', String(height));
  svgDoc.setAttribute('viewBox', `0 0 ${width} ${height}`);

  if (options.backgroundColor) {
    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('x', '0');
    bgRect.setAttribute('y', '0');
    bgRect.setAttribute('width', String(width));
    bgRect.setAttribute('height', String(height));
    bgRect.setAttribute('fill', options.backgroundColor);
    svgDoc.appendChild(bgRect);
  }

  const rs = rough.svg(svgDoc);
  const serializer = new XMLSerializer();

  const innerParts: string[] = [];

  for (const el of active) {
    const strokeColor = adaptColorForTheme(el.strokeColor, options.theme);
    const bgColor =
      el.backgroundColor === 'transparent'
        ? 'transparent'
        : adaptColorForTheme(el.backgroundColor, options.theme);

    const b = getUnrotatedElementBounds(el);
    const cx = b.cx + offsetX;
    const cy = b.cy + offsetY;
    const deg = (el.angle * 180) / Math.PI;
    const transformAttr = el.angle !== 0 ? ` transform="rotate(${deg.toFixed(2)} ${cx.toFixed(2)} ${cy.toFixed(2)})"` : '';
    const opacityAttr = el.opacity < 100 ? ` opacity="${(el.opacity / 100).toFixed(2)}"` : '';

    const roughOpts = {
      seed: el.seed,
      stroke: strokeColor,
      strokeWidth: el.strokeWidth,
      roughness: el.roughness,
      fill: bgColor === 'transparent' ? undefined : bgColor,
      fillStyle: el.fillStyle,
      fillWeight: el.strokeWidth * 0.65,
      hachureGap: Math.max(4, el.strokeWidth * 2.5 + 2),
      strokeLineDash:
        el.strokeStyle === 'dashed'
          ? [el.strokeWidth * 3 + 4, el.strokeWidth * 2 + 4]
          : el.strokeStyle === 'dotted'
            ? [Math.max(1.5, el.strokeWidth), el.strokeWidth * 2 + 2]
            : undefined,
    };

    let content = '';
    if (el.type === 'rectangle') {
      const w = Math.abs(el.width);
      const h = Math.abs(el.height);
      const x = Math.min(el.x, el.x + el.width) + offsetX;
      const y = Math.min(el.y, el.y + el.height) + offsetY;
      const node = el.roundness
        ? rs.path(buildRoundedRectPath(x, y, w, h, Math.min(32, Math.min(w, h) * 0.25)), roughOpts)
        : rs.rectangle(x, y, w, h, roughOpts);
      content = serializer.serializeToString(node);
    } else if (el.type === 'ellipse') {
      const w = Math.abs(el.width);
      const h = Math.abs(el.height);
      const x = Math.min(el.x, el.x + el.width) + offsetX;
      const y = Math.min(el.y, el.y + el.height) + offsetY;
      const node = rs.ellipse(x + w / 2, y + h / 2, w, h, roughOpts);
      content = serializer.serializeToString(node);
    } else if (el.type === 'diamond') {
      const w = Math.abs(el.width);
      const h = Math.abs(el.height);
      const x = Math.min(el.x, el.x + el.width) + offsetX;
      const y = Math.min(el.y, el.y + el.height) + offsetY;
      const node = rs.path(buildDiamondPath(x, y, w, h, Boolean(el.roundness)), roughOpts);
      content = serializer.serializeToString(node);
    } else if (el.type === 'arrow' || el.type === 'line') {
      const linear = el as LinearElement;
      const pts: [number, number][] = linear.points.map(([px, py]) => [
        linear.x + px + offsetX,
        linear.y + py + offsetY,
      ]);
      if (pts.length >= 2) {
        const node =
          linear.roundness && pts.length > 2
            ? rs.curve(pts, { ...roughOpts, fill: undefined })
            : rs.linearPath(pts, { ...roughOpts, fill: undefined });
        content = serializer.serializeToString(node);
        if (linear.startArrowhead) {
          content += createArrowheadSvg(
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
          content += createArrowheadSvg(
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
      const absPts: [number, number][] = fd.points.map(([px, py]) => [
        fd.x + px + offsetX,
        fd.y + py + offsetY,
      ]);
      const d = getFreehandSvgPath(absPts, fd.strokeWidth);
      if (d) {
        content = `<path d="${d}" fill="${strokeColor}" />`;
      }
    } else if (el.type === 'text') {
      const te = el as TextElement;
      const lines = te.text.split('\n');
      const lineH = te.fontSize * te.lineHeight;
      const font = escapeXml(getFontCssFamily(te.fontFamily));
      const anchor = te.textAlign === 'center' ? 'middle' : te.textAlign === 'right' ? 'end' : 'start';
      const baseX =
        te.x +
        offsetX +
        (te.textAlign === 'center' ? te.width / 2 : te.textAlign === 'right' ? te.width : 0);
      content = lines
        .map(
          (line, idx) =>
            `<text x="${baseX.toFixed(2)}" y="${(te.y + offsetY + idx * lineH + te.fontSize * 0.85).toFixed(2)}" font-family="${font}" font-size="${te.fontSize}" fill="${strokeColor}" text-anchor="${anchor}">${escapeXml(line)}</text>`
        )
        .join('');
    } else if (el.type === 'image') {
      content = `<image href="${escapeXml(el.dataUrl)}" x="${(el.x + offsetX).toFixed(2)}" y="${(el.y + offsetY).toFixed(2)}" width="${Math.abs(el.width).toFixed(2)}" height="${Math.abs(el.height).toFixed(2)}" />`;
    }

    innerParts.push(`<g${transformAttr}${opacityAttr}>${content}</g>`);
  }

  const baseSvg = serializer.serializeToString(svgDoc);
  return baseSvg.replace('</svg>', `${innerParts.join('')}</svg>`);
}
