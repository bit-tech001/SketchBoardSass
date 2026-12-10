export type ToolType =
  | 'hand'
  | 'selection'
  | 'rectangle'
  | 'diamond'
  | 'ellipse'
  | 'arrow'
  | 'line'
  | 'freedraw'
  | 'text'
  | 'image'
  | 'eraser';

export type ElementType =
  | 'rectangle'
  | 'diamond'
  | 'ellipse'
  | 'arrow'
  | 'line'
  | 'freedraw'
  | 'text'
  | 'image';

export type FillStyle = 'hachure' | 'cross-hatch' | 'solid';
export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type Arrowhead = 'arrow' | 'triangle' | 'bar' | 'dot' | null;
export type FontFamilyId = 1 | 2 | 3; // 1 = Hand-drawn, 2 = Normal, 3 = Code
export type TextAlign = 'left' | 'center' | 'right';

export interface PointBinding {
  elementId: string;
  focus: number;
  gap: number;
}

export interface Roundness {
  type: 2 | 3; // 2 = proportional, 3 = adaptive
  value?: number;
}

export interface BaseElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number; // radians
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: number; // 1 | 2 | 4
  strokeStyle: StrokeStyle;
  roughness: number; // 0 | 1 | 2
  opacity: number; // 0..100
  seed: number;
  roundness: Roundness | null;
  groupIds: string[];
  locked: boolean;
  isDeleted: boolean;
  version: number;
}

export interface ShapeElement extends BaseElement {
  type: 'rectangle' | 'diamond' | 'ellipse';
}

export interface LinearElement extends BaseElement {
  type: 'arrow' | 'line';
  points: [number, number][];
  startArrowhead: Arrowhead;
  endArrowhead: Arrowhead;
  startBinding: PointBinding | null;
  endBinding: PointBinding | null;
}

export interface FreedrawElement extends BaseElement {
  type: 'freedraw';
  points: [number, number][];
  pressures: number[];
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: FontFamilyId;
  textAlign: TextAlign;
  lineHeight: number;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  dataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
}

export type ExcalidrawElement =
  | ShapeElement
  | LinearElement
  | FreedrawElement
  | TextElement
  | ImageElement;

export interface ToolDefaults {
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  roughness: number;
  opacity: number;
  roundness: Roundness | null;
  fontSize: number;
  fontFamily: FontFamilyId;
  textAlign: TextAlign;
  startArrowhead: Arrowhead;
  endArrowhead: Arrowhead;
}

export interface ViewportState {
  scrollX: number;
  scrollY: number;
  zoom: number;
}

export interface AppPreferences {
  theme: 'light' | 'dark';
  canvasBackgroundColor: string;
  gridMode: boolean;
  snapToObjects: boolean;
  zenMode: boolean;
  toolLocked: boolean;
}

export interface LibraryItem {
  id: string;
  name: string;
  elements: ExcalidrawElement[];
  createdAt: number;
  isBuiltIn?: boolean;
}

export type HandleType =
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'
  | 'rotation'
  | 'point-start'
  | 'point-end';

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export interface SnapGuide {
  axis: 'x' | 'y';
  position: number;
  start: number;
  end: number;
}
