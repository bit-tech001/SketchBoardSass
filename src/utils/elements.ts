import type {
  ElementType,
  ExcalidrawElement,
  FontFamilyId,
  FreedrawElement,
  ImageElement,
  LinearElement,
  ShapeElement,
  TextElement,
  ToolDefaults,
} from '../types/excalidraw';

export const DEFAULT_TOOL_STYLE: ToolDefaults = {
  strokeColor: '#1e1e1e',
  backgroundColor: 'transparent',
  fillStyle: 'hachure',
  strokeWidth: 2,
  strokeStyle: 'solid',
  roughness: 1,
  opacity: 100,
  roundness: { type: 3 },
  fontSize: 20,
  fontFamily: 1,
  textAlign: 'left',
  startArrowhead: null,
  endArrowhead: 'arrow',
};

let idCounter = 0;

export function generateId(): string {
  idCounter += 1;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 12);
  }
  return `el_${Date.now().toString(36)}_${idCounter.toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2147483647) + 1;
}

export function getFontCssFamily(fontFamily: FontFamilyId): string {
  switch (fontFamily) {
    case 1:
      return '"Patrick Hand", "Caveat", "Comic Sans MS", cursive';
    case 2:
      return '"DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    case 3:
      return '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  }
}

export function estimateTextMetrics(
  text: string,
  fontSize: number,
  fontFamily: FontFamilyId,
  lineHeight = 1.25
): { width: number; height: number } {
  const lines = text.split('\n');
  const avgCharFactor = fontFamily === 1 ? 0.52 : fontFamily === 3 ? 0.61 : 0.56;
  let maxWidth = 0;
  for (const line of lines) {
    const w = Math.max(line.length * fontSize * avgCharFactor, fontSize * 0.6);
    if (w > maxWidth) maxWidth = w;
  }
  return {
    width: Math.max(12, Math.ceil(maxWidth + 4)),
    height: Math.max(fontSize * lineHeight, Math.ceil(lines.length * fontSize * lineHeight)),
  };
}

export function createElement(
  type: ElementType,
  x: number,
  y: number,
  defaults: ToolDefaults = DEFAULT_TOOL_STYLE,
  overrides: Partial<ExcalidrawElement> = {}
): ExcalidrawElement {
  const base = {
    id: generateId(),
    x,
    y,
    width: 0,
    height: 0,
    angle: 0,
    strokeColor: defaults.strokeColor,
    backgroundColor: defaults.backgroundColor,
    fillStyle: defaults.fillStyle,
    strokeWidth: defaults.strokeWidth,
    strokeStyle: defaults.strokeStyle,
    roughness: defaults.roughness,
    opacity: defaults.opacity,
    seed: randomSeed(),
    roundness: type === 'diamond' || type === 'rectangle' || type === 'arrow' || type === 'line'
      ? defaults.roundness
      : null,
    groupIds: [],
    locked: false,
    isDeleted: false,
    version: 1,
  };

  if (type === 'rectangle' || type === 'diamond' || type === 'ellipse') {
    return {
      ...base,
      type,
      ...(overrides as Partial<ShapeElement>),
    };
  }

  if (type === 'arrow' || type === 'line') {
    return {
      ...base,
      type,
      points: [[0, 0], [0, 0]],
      startArrowhead: type === 'arrow' ? defaults.startArrowhead : null,
      endArrowhead: type === 'arrow' ? defaults.endArrowhead : null,
      startBinding: null,
      endBinding: null,
      ...(overrides as Partial<LinearElement>),
    };
  }

  if (type === 'freedraw') {
    return {
      ...base,
      type: 'freedraw',
      points: [[0, 0]],
      pressures: [0.5],
      roundness: null,
      ...(overrides as Partial<FreedrawElement>),
    };
  }

  if (type === 'text') {
    const text = (overrides as Partial<TextElement>).text ?? '';
    const fontSize = (overrides as Partial<TextElement>).fontSize ?? defaults.fontSize;
    const fontFamily = (overrides as Partial<TextElement>).fontFamily ?? defaults.fontFamily;
    const metrics = estimateTextMetrics(text || ' ', fontSize, fontFamily);
    return {
      ...base,
      type: 'text',
      text,
      fontSize,
      fontFamily,
      textAlign: defaults.textAlign,
      lineHeight: 1.25,
      width: metrics.width,
      height: metrics.height,
      roundness: null,
      ...(overrides as Partial<TextElement>),
    };
  }

  return {
    ...base,
    type: 'image',
    dataUrl: '',
    naturalWidth: 100,
    naturalHeight: 100,
    roundness: null,
    ...(overrides as Partial<ImageElement>),
  };
}

export function cloneElement<T extends ExcalidrawElement>(el: T): T {
  return JSON.parse(JSON.stringify(el)) as T;
}

export function cloneElements(elements: ExcalidrawElement[]): ExcalidrawElement[] {
  return elements.map(cloneElement);
}

export function duplicateElements(
  allElements: ExcalidrawElement[],
  selectedIds: Set<string>,
  offset = 24
): { nextElements: ExcalidrawElement[]; newIds: string[] } {
  const groupIdMap = new Map<string, string>();
  const duplicates: ExcalidrawElement[] = [];
  const newIds: string[] = [];

  for (const el of allElements) {
    if (!selectedIds.has(el.id) || el.isDeleted) continue;
    const copy = cloneElement(el);
    copy.id = generateId();
    copy.seed = randomSeed();
    copy.x += offset;
    copy.y += offset;
    copy.locked = false;
    copy.groupIds = copy.groupIds.map((gid) => {
      if (!groupIdMap.has(gid)) {
        groupIdMap.set(gid, generateId());
      }
      return groupIdMap.get(gid)!;
    });
    if (copy.type === 'arrow' || copy.type === 'line') {
      copy.startBinding = null;
      copy.endBinding = null;
    }
    duplicates.push(copy);
    newIds.push(copy.id);
  }

  return {
    nextElements: [...allElements, ...duplicates],
    newIds,
  };
}

export function reorderElements(
  elements: ExcalidrawElement[],
  selectedIds: Set<string>,
  direction: 'front' | 'back' | 'forward' | 'backward'
): ExcalidrawElement[] {
  if (selectedIds.size === 0) return elements;
  const arr = [...elements];

  if (direction === 'front') {
    const unselected = arr.filter((el) => !selectedIds.has(el.id));
    const selected = arr.filter((el) => selectedIds.has(el.id));
    return [...unselected, ...selected];
  }

  if (direction === 'back') {
    const selected = arr.filter((el) => selectedIds.has(el.id));
    const unselected = arr.filter((el) => !selectedIds.has(el.id));
    return [...selected, ...unselected];
  }

  if (direction === 'forward') {
    for (let i = arr.length - 2; i >= 0; i -= 1) {
      if (selectedIds.has(arr[i].id) && !selectedIds.has(arr[i + 1].id)) {
        const tmp = arr[i];
        arr[i] = arr[i + 1];
        arr[i + 1] = tmp;
      }
    }
    return arr;
  }

  // backward
  for (let i = 1; i < arr.length; i += 1) {
    if (selectedIds.has(arr[i].id) && !selectedIds.has(arr[i - 1].id)) {
      const tmp = arr[i];
      arr[i] = arr[i - 1];
      arr[i - 1] = tmp;
    }
  }
  return arr;
}

export function groupSelectedElements(
  elements: ExcalidrawElement[],
  selectedIds: Set<string>
): ExcalidrawElement[] {
  if (selectedIds.size < 2) return elements;
  const newGroupId = generateId();
  return elements.map((el) =>
    selectedIds.has(el.id)
      ? { ...el, groupIds: [...el.groupIds, newGroupId], version: el.version + 1 }
      : el
  );
}

export function ungroupSelectedElements(
  elements: ExcalidrawElement[],
  selectedIds: Set<string>
): ExcalidrawElement[] {
  const outermostGroups = new Set<string>();
  for (const el of elements) {
    if (selectedIds.has(el.id) && el.groupIds.length > 0) {
      outermostGroups.add(el.groupIds[el.groupIds.length - 1]);
    }
  }
  if (outermostGroups.size === 0) return elements;
  return elements.map((el) => {
    if (!selectedIds.has(el.id)) return el;
    const nextGroups = el.groupIds.filter((gid) => !outermostGroups.has(gid));
    return { ...el, groupIds: nextGroups, version: el.version + 1 };
  });
}

export function getSelectionWithGroups(
  elements: ExcalidrawElement[],
  clickedElement: ExcalidrawElement
): string[] {
  if (clickedElement.groupIds.length === 0) {
    return [clickedElement.id];
  }
  const topGroupId = clickedElement.groupIds[clickedElement.groupIds.length - 1];
  return elements
    .filter((el) => !el.isDeleted && el.groupIds.includes(topGroupId))
    .map((el) => el.id);
}
