import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppPreferences,
  ExcalidrawElement,
  FreedrawElement,
  HandleType,
  LinearElement,
  SnapGuide,
  TextElement,
  ToolDefaults,
  ToolType,
  ViewportState,
} from '../types/excalidraw';
import { adaptColorForTheme, getCanvasBgForTheme } from '../utils/color';
import {
  cloneElements,
  createElement,
  estimateTextMetrics,
  getFontCssFamily,
  getSelectionWithGroups,
} from '../utils/elements';
import {
  computeSnapDelta,
  elementsInMarquee,
  findBindableShape,
  getCommonBounds,
  getElementAtPosition,
  getElementBounds,
  getPointsBounds,
  getSnapAnchorOnShape,
  getUnrotatedElementBounds,
  hitTestElement,
  hitTestSelectionHandles,
  normalizeRect,
  rotatePoint,
  screenToScene,
  syncBoundLinearElements,
} from '../utils/geometry';
import { renderScene } from '../utils/renderer';

interface WhiteboardCanvasProps {
  elements: ExcalidrawElement[];
  selectedIds: Set<string>;
  activeTool: ToolType;
  toolDefaults: ToolDefaults;
  viewport: ViewportState;
  preferences: AppPreferences;
  onPreviewElements: (elements: ExcalidrawElement[]) => void;
  onCommitElements: (elements: ExcalidrawElement[]) => void;
  onSelectIds: (ids: Set<string>) => void;
  onChangeTool: (tool: ToolType) => void;
  onChangeViewport: (viewport: ViewportState) => void;
  onContextMenuOpen: (x: number, y: number) => void;
  onFirstInteraction: () => void;
}

type InteractionState =
  | { type: 'idle' }
  | {
      type: 'panning';
      startClientX: number;
      startClientY: number;
      origScrollX: number;
      origScrollY: number;
    }
  | {
      type: 'drawing-shape';
      elementId: string;
      startX: number;
      startY: number;
      snapshot: ExcalidrawElement[];
    }
  | {
      type: 'drawing-linear';
      elementId: string;
      startX: number;
      startY: number;
      startBindingId: string | null;
      snapshot: ExcalidrawElement[];
    }
  | {
      type: 'drawing-freedraw';
      elementId: string;
      originX: number;
      originY: number;
      snapshot: ExcalidrawElement[];
    }
  | {
      type: 'moving';
      startX: number;
      startY: number;
      moved: boolean;
      snapshot: ExcalidrawElement[];
      initialPositions: Map<string, { x: number; y: number }>;
    }
  | {
      type: 'resizing';
      handle: Exclude<HandleType, 'rotation' | 'point-start' | 'point-end'>;
      startX: number;
      startY: number;
      origBounds: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number; cx: number; cy: number };
      singleAngle: number;
      snapshot: ExcalidrawElement[];
    }
  | {
      type: 'rotating';
      cx: number;
      cy: number;
      startAngle: number;
      snapshot: ExcalidrawElement[];
      initialAngles: Map<string, number>;
    }
  | {
      type: 'dragging-endpoint';
      elementId: string;
      which: 'start' | 'end';
      snapshot: ExcalidrawElement[];
    }
  | {
      type: 'marquee';
      startX: number;
      startY: number;
      additive: boolean;
      prevSelected: Set<string>;
    }
  | {
      type: 'erasing';
      snapshot: ExcalidrawElement[];
      erasedIds: Set<string>;
    }
  | {
      type: 'pending-text';
      x: number;
      y: number;
    };

export const WhiteboardCanvas: React.FC<WhiteboardCanvasProps> = ({
  elements,
  selectedIds,
  activeTool,
  toolDefaults,
  viewport,
  preferences,
  onPreviewElements,
  onCommitElements,
  onSelectIds,
  onChangeTool,
  onChangeViewport,
  onContextMenuOpen,
  onFirstInteraction,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const interactionRef = useRef<InteractionState>({ type: 'idle' });
  const spaceHeldRef = useRef(false);
  const textOpenedAtRef = useRef(0);

  const [spaceHeld, setSpaceHeld] = useState(false);
  const [marquee, setMarquee] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [bindingHighlightId, setBindingHighlightId] = useState<string | null>(null);
  const [eraserTrail, setEraserTrail] = useState<[number, number][]>([]);
  const [cursorStyle, setCursorStyle] = useState<string>('default');
  const [editingText, setEditingText] = useState<{
    id: string;
    x: number;
    y: number;
    text: string;
    isNew: boolean;
  } | null>(null);
  const [renderTick, setRenderTick] = useState(0);

  const effectiveBg = getCanvasBgForTheme(
    preferences.canvasBackgroundColor,
    preferences.theme
  );

  // Track Spacebar for quick hand panning
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !editingText) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
          return;
        }
        e.preventDefault();
        if (!spaceHeldRef.current) {
          spaceHeldRef.current = true;
          setSpaceHeld(true);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceHeldRef.current = false;
        setSpaceHeld(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [editingText]);

  // Focus textarea when inline text editing starts
  useEffect(() => {
    if (editingText && textareaRef.current) {
      textOpenedAtRef.current = Date.now();
      const ta = textareaRef.current;
      requestAnimationFrame(() => {
        ta.focus();
        ta.selectionStart = ta.value.length;
        ta.selectionEnd = ta.value.length;
      });
    }
  }, [editingText?.id]);

  // Render scene on state updates or resize
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderScene({
      canvas,
      elements,
      selectedIds,
      editingTextId: editingText?.id ?? null,
      viewport,
      theme: preferences.theme,
      canvasBg: effectiveBg,
      gridMode: preferences.gridMode,
      marquee,
      snapGuides,
      bindingHighlightId,
      eraserTrail,
      onImageLoad: () => setRenderTick((t) => t + 1),
    });
  }, [
    elements,
    selectedIds,
    editingText?.id,
    viewport,
    preferences.theme,
    effectiveBg,
    preferences.gridMode,
    marquee,
    snapGuides,
    bindingHighlightId,
    eraserTrail,
    renderTick,
  ]);

  useEffect(() => {
    const raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [draw]);

  useEffect(() => {
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [draw]);

  const commitEditingText = useCallback(
    (override?: { id: string; text: string }) => {
      const activeEdit = editingText;
      if (!activeEdit) return;
      const value = (override?.text ?? activeEdit.text).replace(/\r\n/g, '\n');
      setEditingText(null);

      if (value.trim().length === 0) {
        if (!activeEdit.isNew) {
          const next = elements.filter((e) => e.id !== activeEdit.id);
          onCommitElements(next);
        }
        onSelectIds(new Set());
        return;
      }

      const existing = elements.find((e) => e.id === activeEdit.id) as
        | TextElement
        | undefined;
      const fontSize = existing?.fontSize ?? toolDefaults.fontSize;
      const fontFamily = existing?.fontFamily ?? toolDefaults.fontFamily;
      const metrics = estimateTextMetrics(value, fontSize, fontFamily);

      if (existing) {
        const next = elements.map((e) =>
          e.id === existing.id
            ? {
                ...existing,
                text: value,
                width: metrics.width,
                height: metrics.height,
                version: existing.version + 1,
              }
            : e
        );
        onCommitElements(next);
        onSelectIds(new Set([existing.id]));
      } else {
        const created = createElement('text', activeEdit.x, activeEdit.y, toolDefaults, {
          id: activeEdit.id,
          text: value,
          width: metrics.width,
          height: metrics.height,
        });
        onCommitElements([...elements, created]);
        onSelectIds(new Set([created.id]));
      }

      if (!preferences.toolLocked) {
        onChangeTool('selection');
      }
    },
    [
      editingText,
      elements,
      toolDefaults,
      preferences.toolLocked,
      onCommitElements,
      onSelectIds,
      onChangeTool,
    ]
  );

  const getScenePoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    return screenToScene(clientX, clientY, canvas.getBoundingClientRect(), viewport);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (editingText) {
      commitEditingText();
      return;
    }

    if (e.button === 2) return; // handled by contextmenu

    onFirstInteraction();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);

    // Pan with Middle mouse, Hand tool, or Spacebar
    if (e.button === 1 || activeTool === 'hand' || spaceHeldRef.current) {
      interactionRef.current = {
        type: 'panning',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origScrollX: viewport.scrollX,
        origScrollY: viewport.scrollY,
      };
      setCursorStyle('grabbing');
      return;
    }

    const pt = getScenePoint(e.clientX, e.clientY);

    if (activeTool === 'text') {
      e.preventDefault();
      interactionRef.current = { type: 'pending-text', x: pt.x, y: pt.y };
      return;
    }

    if (activeTool === 'eraser') {
      const snapshot = cloneElements(elements);
      const erasedIds = new Set<string>();
      const hit = getElementAtPosition(elements, pt.x, pt.y, viewport.zoom);
      if (hit && !hit.locked) {
        erasedIds.add(hit.id);
        onPreviewElements(
          elements.map((el) => (el.id === hit.id ? { ...el, isDeleted: true } : el))
        );
      }
      interactionRef.current = { type: 'erasing', snapshot, erasedIds };
      setEraserTrail([[pt.x, pt.y]]);
      return;
    }

    if (activeTool === 'rectangle' || activeTool === 'diamond' || activeTool === 'ellipse') {
      const snapshot = cloneElements(elements);
      const created = createElement(activeTool, pt.x, pt.y, toolDefaults);
      onPreviewElements([...elements, created]);
      onSelectIds(new Set());
      interactionRef.current = {
        type: 'drawing-shape',
        elementId: created.id,
        startX: pt.x,
        startY: pt.y,
        snapshot,
      };
      return;
    }

    if (activeTool === 'arrow' || activeTool === 'line') {
      const snapshot = cloneElements(elements);
      const bindTarget =
        activeTool === 'arrow'
          ? findBindableShape(elements, pt.x, pt.y, new Set())
          : null;
      const startPt: [number, number] = bindTarget
        ? getSnapAnchorOnShape(bindTarget, pt.x, pt.y)
        : [pt.x, pt.y];
      const created = createElement(activeTool, startPt[0], startPt[1], toolDefaults, {
        points: [[0, 0], [0, 0]],
        startBinding: bindTarget
          ? { elementId: bindTarget.id, focus: 0, gap: 6 }
          : null,
      });
      onPreviewElements([...elements, created]);
      onSelectIds(new Set());
      interactionRef.current = {
        type: 'drawing-linear',
        elementId: created.id,
        startX: startPt[0],
        startY: startPt[1],
        startBindingId: bindTarget?.id ?? null,
        snapshot,
      };
      return;
    }

    if (activeTool === 'freedraw') {
      const snapshot = cloneElements(elements);
      const created = createElement('freedraw', pt.x, pt.y, toolDefaults, {
        points: [[0, 0]],
        pressures: [e.pressure || 0.5],
      });
      onPreviewElements([...elements, created]);
      onSelectIds(new Set());
      interactionRef.current = {
        type: 'drawing-freedraw',
        elementId: created.id,
        originX: pt.x,
        originY: pt.y,
        snapshot,
      };
      return;
    }

    // Selection tool
    const selectedElements = elements.filter(
      (el) => selectedIds.has(el.id) && !el.isDeleted
    );
    const anyLocked = selectedElements.some((el) => el.locked);

    if (selectedElements.length > 0 && !anyLocked) {
      const handle = hitTestSelectionHandles(
        selectedElements,
        pt.x,
        pt.y,
        viewport.zoom
      );
      if (handle === 'point-start' || handle === 'point-end') {
        interactionRef.current = {
          type: 'dragging-endpoint',
          elementId: selectedElements[0].id,
          which: handle === 'point-start' ? 'start' : 'end',
          snapshot: cloneElements(elements),
        };
        return;
      }

      if (handle === 'rotation') {
        const single = selectedElements.length === 1 ? selectedElements[0] : null;
        const b = single
          ? getUnrotatedElementBounds(single)
          : getCommonBounds(selectedElements)!;
        const initialAngles = new Map<string, number>();
        for (const el of selectedElements) {
          initialAngles.set(el.id, el.angle);
        }
        interactionRef.current = {
          type: 'rotating',
          cx: b.cx,
          cy: b.cy,
          startAngle: Math.atan2(pt.y - b.cy, pt.x - b.cx),
          snapshot: cloneElements(elements),
          initialAngles,
        };
        return;
      }

      if (handle) {
        const single = selectedElements.length === 1 ? selectedElements[0] : null;
        const origBounds = single
          ? getUnrotatedElementBounds(single)
          : getCommonBounds(selectedElements)!;
        interactionRef.current = {
          type: 'resizing',
          handle,
          startX: pt.x,
          startY: pt.y,
          origBounds,
          singleAngle: single ? single.angle : 0,
          snapshot: cloneElements(elements),
        };
        return;
      }
    }

    // Hit test elements on canvas
    const hitEl = getElementAtPosition(elements, pt.x, pt.y, viewport.zoom);
    if (hitEl) {
      const groupIds = getSelectionWithGroups(elements, hitEl);
      let nextSelected: Set<string>;
      if (e.shiftKey) {
        nextSelected = new Set(selectedIds);
        const alreadySelected = groupIds.every((id) => nextSelected.has(id));
        for (const id of groupIds) {
          if (alreadySelected) nextSelected.delete(id);
          else nextSelected.add(id);
        }
      } else if (selectedIds.has(hitEl.id)) {
        nextSelected = new Set(selectedIds);
      } else {
        nextSelected = new Set(groupIds);
      }
      onSelectIds(nextSelected);

      const movingElements = elements.filter(
        (el) => nextSelected.has(el.id) && !el.isDeleted
      );
      if (movingElements.some((el) => el.locked)) {
        return;
      }

      const initialPositions = new Map<string, { x: number; y: number }>();
      for (const el of movingElements) {
        initialPositions.set(el.id, { x: el.x, y: el.y });
      }
      interactionRef.current = {
        type: 'moving',
        startX: pt.x,
        startY: pt.y,
        moved: false,
        snapshot: cloneElements(elements),
        initialPositions,
      };
      return;
    }

    // Empty canvas -> start marquee
    const prevSelected = e.shiftKey ? new Set(selectedIds) : new Set<string>();
    if (!e.shiftKey) {
      onSelectIds(new Set());
    }
    interactionRef.current = {
      type: 'marquee',
      startX: pt.x,
      startY: pt.y,
      additive: e.shiftKey,
      prevSelected,
    };
    setMarquee({ x: pt.x, y: pt.y, width: 0, height: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const state = interactionRef.current;

    if (state.type === 'idle') {
      if (activeTool === 'hand' || spaceHeldRef.current) {
        setCursorStyle('grab');
        return;
      }
      if (activeTool !== 'selection') {
        setCursorStyle('crosshair');
        return;
      }
      const pt = getScenePoint(e.clientX, e.clientY);
      const selectedElements = elements.filter(
        (el) => selectedIds.has(el.id) && !el.isDeleted
      );
      if (selectedElements.length > 0 && !selectedElements.some((el) => el.locked)) {
        const h = hitTestSelectionHandles(selectedElements, pt.x, pt.y, viewport.zoom);
        if (h === 'nw' || h === 'se') {
          setCursorStyle('nwse-resize');
          return;
        }
        if (h === 'ne' || h === 'sw') {
          setCursorStyle('nesw-resize');
          return;
        }
        if (h === 'n' || h === 's') {
          setCursorStyle('ns-resize');
          return;
        }
        if (h === 'e' || h === 'w') {
          setCursorStyle('ew-resize');
          return;
        }
        if (h === 'rotation' || h === 'point-start' || h === 'point-end') {
          setCursorStyle('grab');
          return;
        }
      }
      const hoverEl = getElementAtPosition(elements, pt.x, pt.y, viewport.zoom);
      setCursorStyle(hoverEl ? 'move' : 'default');
      return;
    }

    if (state.type === 'panning') {
      const dx = (e.clientX - state.startClientX) / viewport.zoom;
      const dy = (e.clientY - state.startClientY) / viewport.zoom;
      onChangeViewport({
        ...viewport,
        scrollX: state.origScrollX + dx,
        scrollY: state.origScrollY + dy,
      });
      return;
    }

    const pt = getScenePoint(e.clientX, e.clientY);

    if (state.type === 'drawing-shape') {
      let targetX = pt.x;
      let targetY = pt.y;
      if (e.shiftKey) {
        const dx = targetX - state.startX;
        const dy = targetY - state.startY;
        const size = Math.max(Math.abs(dx), Math.abs(dy));
        targetX = state.startX + Math.sign(dx || 1) * size;
        targetY = state.startY + Math.sign(dy || 1) * size;
      }
      const x1 = e.altKey ? state.startX - (targetX - state.startX) : state.startX;
      const y1 = e.altKey ? state.startY - (targetY - state.startY) : state.startY;
      const rect = normalizeRect(x1, y1, targetX, targetY);

      onPreviewElements(
        elements.map((el) =>
          el.id === state.elementId
            ? { ...el, x: rect.x, y: rect.y, width: rect.width, height: rect.height }
            : el
        )
      );
      return;
    }

    if (state.type === 'drawing-linear') {
      let endX = pt.x;
      let endY = pt.y;

      const currentEl = elements.find((el) => el.id === state.elementId) as
        | LinearElement
        | undefined;
      const bindTarget =
        currentEl?.type === 'arrow'
          ? findBindableShape(elements, pt.x, pt.y, new Set([state.elementId]))
          : null;

      setBindingHighlightId(bindTarget?.id ?? null);

      if (bindTarget) {
        const snapped = getSnapAnchorOnShape(bindTarget, state.startX, state.startY);
        endX = snapped[0];
        endY = snapped[1];
      } else if (e.shiftKey) {
        const dx = endX - state.startX;
        const dy = endY - state.startY;
        const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12);
        const dist = Math.hypot(dx, dy);
        endX = state.startX + Math.cos(angle) * dist;
        endY = state.startY + Math.sin(angle) * dist;
      }

      onPreviewElements(
        elements.map((el) => {
          if (el.id !== state.elementId || (el.type !== 'arrow' && el.type !== 'line')) {
            return el;
          }
          let startX = state.startX;
          let startY = state.startY;
          if (state.startBindingId) {
            const startTarget = elements.find((t) => t.id === state.startBindingId);
            if (startTarget) {
              const anchor = getSnapAnchorOnShape(startTarget, endX, endY);
              startX = anchor[0];
              startY = anchor[1];
            }
          }
          const pts: [number, number][] = [[0, 0], [endX - startX, endY - startY]];
          const b = getPointsBounds(pts);
          return {
            ...el,
            x: startX,
            y: startY,
            width: b.width,
            height: b.height,
            points: pts,
            endBinding: bindTarget
              ? { elementId: bindTarget.id, focus: 0, gap: 6 }
              : null,
          };
        })
      );
      return;
    }

    if (state.type === 'drawing-freedraw') {
      onPreviewElements(
        elements.map((el) => {
          if (el.id !== state.elementId || el.type !== 'freedraw') return el;
          const relX = pt.x - state.originX;
          const relY = pt.y - state.originY;
          const last = el.points[el.points.length - 1];
          if (last && Math.hypot(relX - last[0], relY - last[1]) < 1.5) {
            return el;
          }
          const nextPts: [number, number][] = [...el.points, [relX, relY]];
          const b = getPointsBounds(nextPts);
          return {
            ...el,
            points: nextPts,
            pressures: [...el.pressures, e.pressure || 0.5],
            width: b.width,
            height: b.height,
          };
        })
      );
      return;
    }

    if (state.type === 'moving') {
      let dx = pt.x - state.startX;
      let dy = pt.y - state.startY;

      if (Math.hypot(dx, dy) > 1.5) {
        state.moved = true;
      }

      if (e.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0;
        else dx = 0;
      }

      const movingIds = new Set(state.initialPositions.keys());
      let guides: SnapGuide[] = [];

      if (preferences.snapToObjects && !e.altKey) {
        const tempMoved = state.snapshot
          .filter((el) => movingIds.has(el.id))
          .map((el) => {
            const init = state.initialPositions.get(el.id)!;
            return { ...el, x: init.x + dx, y: init.y + dy };
          });
        const movingBounds = getCommonBounds(tempMoved);
        if (movingBounds) {
          const others = state.snapshot.filter((el) => !movingIds.has(el.id));
          const snap = computeSnapDelta(movingBounds, others, 6 / viewport.zoom);
          dx += snap.dx;
          dy += snap.dy;
          guides = snap.guides;
        }
      }
      setSnapGuides(guides);

      const movedElements = state.snapshot.map((el) => {
        const init = state.initialPositions.get(el.id);
        if (!init) return el;
        return {
          ...el,
          x: init.x + dx,
          y: init.y + dy,
          version: el.version + 1,
        };
      });

      onPreviewElements(syncBoundLinearElements(movedElements, movingIds));
      return;
    }

    if (state.type === 'resizing') {
      const ob = state.origBounds;
      const [localPtX, localPtY] = rotatePoint(
        pt.x,
        pt.y,
        ob.cx,
        ob.cy,
        -state.singleAngle
      );

      let newMinX = ob.minX;
      let newMinY = ob.minY;
      let newMaxX = ob.maxX;
      let newMaxY = ob.maxY;

      if (state.handle.includes('w')) newMinX = Math.min(localPtX, ob.maxX - 8);
      if (state.handle.includes('e')) newMaxX = Math.max(localPtX, ob.minX + 8);
      if (state.handle.includes('n')) newMinY = Math.min(localPtY, ob.maxY - 8);
      if (state.handle.includes('s')) newMaxY = Math.max(localPtY, ob.minY + 8);

      if (e.shiftKey && ob.width > 0 && ob.height > 0) {
        const ratio = ob.width / ob.height;
        const w = newMaxX - newMinX;
        const h = newMaxY - newMinY;
        if (w / h > ratio) {
          const targetH = w / ratio;
          if (state.handle.includes('n')) newMinY = newMaxY - targetH;
          else newMaxY = newMinY + targetH;
        } else {
          const targetW = h * ratio;
          if (state.handle.includes('w')) newMinX = newMaxX - targetW;
          else newMaxX = newMinX + targetW;
        }
      }

      const newW = Math.max(8, newMaxX - newMinX);
      const newH = Math.max(8, newMaxY - newMinY);
      const scaleX = ob.width > 0 ? newW / ob.width : 1;
      const scaleY = ob.height > 0 ? newH / ob.height : 1;

      const resized = state.snapshot.map((el) => {
        if (!selectedIds.has(el.id)) return el;
        const eb = getUnrotatedElementBounds(el);
        const relX = (eb.minX - ob.minX) * scaleX;
        const relY = (eb.minY - ob.minY) * scaleY;
        const nextX = newMinX + relX;
        const nextY = newMinY + relY;

        if (el.type === 'arrow' || el.type === 'line' || el.type === 'freedraw') {
          const scaledPoints = el.points.map(([px, py]): [number, number] => [
            px * scaleX,
            py * scaleY,
          ]);
          const pb = getPointsBounds(scaledPoints);
          return {
            ...el,
            x: nextX - pb.minX,
            y: nextY - pb.minY,
            width: pb.width,
            height: pb.height,
            points: scaledPoints,
            version: el.version + 1,
          };
        }

        if (el.type === 'text') {
          const nextFontSize = Math.max(10, Math.round(el.fontSize * ((scaleX + scaleY) / 2)));
          const m = estimateTextMetrics(el.text, nextFontSize, el.fontFamily, el.lineHeight);
          return {
            ...el,
            x: nextX,
            y: nextY,
            fontSize: nextFontSize,
            width: m.width,
            height: m.height,
            version: el.version + 1,
          };
        }

        return {
          ...el,
          x: nextX,
          y: nextY,
          width: Math.max(8, eb.width * scaleX),
          height: Math.max(8, eb.height * scaleY),
          version: el.version + 1,
        };
      });

      onPreviewElements(syncBoundLinearElements(resized, selectedIds));
      return;
    }

    if (state.type === 'rotating') {
      const curAngle = Math.atan2(pt.y - state.cy, pt.x - state.cx);
      let delta = curAngle - state.startAngle;
      if (e.shiftKey) {
        const snapStep = Math.PI / 12; // 15 deg
        delta = Math.round(delta / snapStep) * snapStep;
      }

      const rotated = state.snapshot.map((el) => {
        if (!selectedIds.has(el.id)) return el;
        const baseAngle = state.initialAngles.get(el.id) ?? 0;
        return {
          ...el,
          angle: baseAngle + delta,
          version: el.version + 1,
        };
      });
      onPreviewElements(rotated);
      return;
    }

    if (state.type === 'dragging-endpoint') {
      const bindTarget = findBindableShape(
        elements,
        pt.x,
        pt.y,
        new Set([state.elementId])
      );
      setBindingHighlightId(bindTarget?.id ?? null);

      const updated = elements.map((el) => {
        if (el.id !== state.elementId || (el.type !== 'arrow' && el.type !== 'line')) {
          return el;
        }
        const absPts: [number, number][] = el.points.map(([px, py]) => [
          el.x + px,
          el.y + py,
        ]);
        const anchorIdx = state.which === 'start' ? 0 : absPts.length - 1;
        const otherIdx = state.which === 'start' ? absPts.length - 1 : 0;
        const targetPt: [number, number] = bindTarget
          ? getSnapAnchorOnShape(bindTarget, absPts[otherIdx][0], absPts[otherIdx][1])
          : [pt.x, pt.y];

        absPts[anchorIdx] = targetPt;
        const originX = absPts[0][0];
        const originY = absPts[0][1];
        const relPts: [number, number][] = absPts.map(([ax, ay]) => [
          ax - originX,
          ay - originY,
        ]);
        const pb = getPointsBounds(relPts);
        return {
          ...el,
          x: originX,
          y: originY,
          width: pb.width,
          height: pb.height,
          points: relPts,
          startBinding:
            state.which === 'start'
              ? bindTarget
                ? { elementId: bindTarget.id, focus: 0, gap: 6 }
                : null
              : el.startBinding,
          endBinding:
            state.which === 'end'
              ? bindTarget
                ? { elementId: bindTarget.id, focus: 0, gap: 6 }
                : null
              : el.endBinding,
          version: el.version + 1,
        };
      });
      onPreviewElements(updated);
      return;
    }

    if (state.type === 'marquee') {
      const rect = normalizeRect(state.startX, state.startY, pt.x, pt.y);
      setMarquee(rect);
      const hits = elementsInMarquee(elements, rect);
      const nextSet = new Set(state.prevSelected);
      for (const h of hits) {
        for (const gid of getSelectionWithGroups(elements, h)) {
          nextSet.add(gid);
        }
      }
      onSelectIds(nextSet);
      return;
    }

    if (state.type === 'erasing') {
      setEraserTrail((prev) => [...prev.slice(-18), [pt.x, pt.y]]);
      let changed = false;
      for (const el of elements) {
        if (!el.isDeleted && !el.locked && !state.erasedIds.has(el.id)) {
          if (hitTestElement(el, pt.x, pt.y, viewport.zoom)) {
            state.erasedIds.add(el.id);
            changed = true;
          }
        }
      }
      if (changed) {
        onPreviewElements(
          elements.map((el) =>
            state.erasedIds.has(el.id) ? { ...el, isDeleted: true } : el
          )
        );
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    const state = interactionRef.current;
    interactionRef.current = { type: 'idle' };
    setMarquee(null);
    setSnapGuides([]);
    setBindingHighlightId(null);
    setEraserTrail([]);
    setCursorStyle(activeTool === 'hand' || spaceHeldRef.current ? 'grab' : activeTool === 'selection' ? 'default' : 'crosshair');

    if (state.type === 'pending-text') {
      const hit = getElementAtPosition(elements, state.x, state.y, viewport.zoom);
      if (hit && hit.type === 'text') {
        setEditingText({
          id: hit.id,
          x: hit.x,
          y: hit.y,
          text: hit.text,
          isNew: false,
        });
      } else {
        const newText = createElement('text', state.x, state.y, toolDefaults, { text: '' });
        setEditingText({
          id: newText.id,
          x: state.x,
          y: state.y,
          text: '',
          isNew: true,
        });
      }
      return;
    }

    if (state.type === 'drawing-shape') {
      const created = elements.find((el) => el.id === state.elementId);
      if (!created || (created.width < 4 && created.height < 4)) {
        onPreviewElements(state.snapshot);
        return;
      }
      onCommitElements(elements);
      onSelectIds(new Set([created.id]));
      if (!preferences.toolLocked) {
        onChangeTool('selection');
      }
      return;
    }

    if (state.type === 'drawing-linear') {
      const created = elements.find((el) => el.id === state.elementId) as
        | LinearElement
        | undefined;
      const dist = created
        ? Math.hypot(
            created.points[created.points.length - 1][0] - created.points[0][0],
            created.points[created.points.length - 1][1] - created.points[0][1]
          )
        : 0;
      if (!created || dist < 4) {
        onPreviewElements(state.snapshot);
        return;
      }
      onCommitElements(elements);
      onSelectIds(new Set([created.id]));
      if (!preferences.toolLocked) {
        onChangeTool('selection');
      }
      return;
    }

    if (state.type === 'drawing-freedraw') {
      const created = elements.find((el) => el.id === state.elementId) as
        | FreedrawElement
        | undefined;
      if (!created || created.points.length === 0) {
        onPreviewElements(state.snapshot);
        return;
      }
      // Normalize freedraw origin to bounding box top-left
      const b = getPointsBounds(created.points);
      const normalized = elements.map((el) => {
        if (el.id !== created.id || el.type !== 'freedraw') return el;
        return {
          ...el,
          x: state.originX + b.minX,
          y: state.originY + b.minY,
          width: Math.max(2, b.width),
          height: Math.max(2, b.height),
          points: el.points.map(([px, py]): [number, number] => [
            px - b.minX,
            py - b.minY,
          ]),
        };
      });
      onCommitElements(normalized);
      if (!preferences.toolLocked) {
        onSelectIds(new Set([created.id]));
        onChangeTool('selection');
      }
      return;
    }

    if (state.type === 'moving') {
      if (state.moved) {
        onCommitElements(elements);
      } else {
        onPreviewElements(state.snapshot);
      }
      return;
    }

    if (
      state.type === 'resizing' ||
      state.type === 'rotating' ||
      state.type === 'dragging-endpoint'
    ) {
      onCommitElements(elements);
      return;
    }

    if (state.type === 'erasing') {
      if (state.erasedIds.size > 0) {
        const remaining = elements.filter((el) => !el.isDeleted);
        onCommitElements(remaining);
        onSelectIds(new Set());
      } else {
        onPreviewElements(state.snapshot);
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getScenePoint(e.clientX, e.clientY);
    const hit = getElementAtPosition(elements, pt.x, pt.y, viewport.zoom);
    if (hit && hit.type === 'text') {
      setEditingText({
        id: hit.id,
        x: hit.x,
        y: hit.y,
        text: hit.text,
        isNew: false,
      });
      return;
    }

    if (hit && (hit.type === 'rectangle' || hit.type === 'diamond' || hit.type === 'ellipse')) {
      const b = getElementBounds(hit);
      const newText = createElement('text', b.cx - 40, b.cy - toolDefaults.fontSize * 0.65, {
        ...toolDefaults,
        textAlign: 'center',
      });
      setEditingText({
        id: newText.id,
        x: newText.x,
        y: newText.y,
        text: '',
        isNew: true,
      });
      return;
    }

    if (activeTool === 'selection' || activeTool === 'text') {
      const newText = createElement('text', pt.x, pt.y, toolDefaults, { text: '' });
      setEditingText({
        id: newText.id,
        x: pt.x,
        y: pt.y,
        text: '',
        isNew: true,
      });
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const pointerX = e.clientX - rect.left;
      const pointerY = e.clientY - rect.top;

      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      const nextZoom = Math.max(0.1, Math.min(5, viewport.zoom * factor));
      const sceneX = pointerX / viewport.zoom - viewport.scrollX;
      const sceneY = pointerY / viewport.zoom - viewport.scrollY;

      onChangeViewport({
        zoom: nextZoom,
        scrollX: pointerX / nextZoom - sceneX,
        scrollY: pointerY / nextZoom - sceneY,
      });
    } else {
      onChangeViewport({
        ...viewport,
        scrollX: viewport.scrollX - e.deltaX / viewport.zoom,
        scrollY: viewport.scrollY - e.deltaY / viewport.zoom,
      });
    }
  };

  const activeCount = elements.filter((e) => !e.isDeleted).length;
  const editingElement = editingText
    ? (elements.find((e) => e.id === editingText.id) as TextElement | undefined)
    : undefined;
  const editFontSize = (editingElement?.fontSize ?? toolDefaults.fontSize) * viewport.zoom;
  const editFontFamily = getFontCssFamily(
    editingElement?.fontFamily ?? toolDefaults.fontFamily
  );
  const editColor = adaptColorForTheme(
    editingElement?.strokeColor ?? toolDefaults.strokeColor,
    preferences.theme
  );

  return (
    <div className="relative w-full h-full overflow-hidden">
      <canvas
        ref={canvasRef}
        data-testid="whiteboard-canvas"
        data-element-count={activeCount}
        data-selected-count={selectedIds.size}
        data-tool={activeTool}
        data-theme={preferences.theme}
        style={{
          cursor: spaceHeld ? 'grab' : cursorStyle,
          touchAction: 'none',
        }}
        className="w-full h-full block"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        onContextMenu={(e) => {
          e.preventDefault();
          const pt = getScenePoint(e.clientX, e.clientY);
          const hit = getElementAtPosition(elements, pt.x, pt.y, viewport.zoom);
          if (hit && !selectedIds.has(hit.id)) {
            onSelectIds(new Set(getSelectionWithGroups(elements, hit)));
          }
          onContextMenuOpen(e.clientX, e.clientY);
        }}
      />

      {editingText && (
        <textarea
          ref={textareaRef}
          data-testid="canvas-text-editor"
          aria-label="Canvas text input"
          value={editingText.text}
          onChange={(e) =>
            setEditingText((prev) => (prev ? { ...prev, text: e.target.value } : null))
          }
          onBlur={() => {
            if (Date.now() - textOpenedAtRef.current < 80) {
              textareaRef.current?.focus();
              return;
            }
            commitEditingText();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
              e.preventDefault();
              commitEditingText();
            }
          }}
          rows={Math.max(1, editingText.text.split('\n').length)}
          style={{
            left: `${(editingText.x + viewport.scrollX) * viewport.zoom}px`,
            top: `${(editingText.y + viewport.scrollY) * viewport.zoom}px`,
            fontSize: `${editFontSize}px`,
            lineHeight: 1.25,
            fontFamily: editFontFamily,
            color: editColor,
            textAlign: editingElement?.textAlign ?? toolDefaults.textAlign,
            minWidth: `${Math.max(120, 120 * viewport.zoom)}px`,
          }}
          className="fixed z-40 bg-transparent border border-dashed border-[#6965db]/60 rounded px-0.5 py-0 outline-none resize-none overflow-hidden whitespace-pre"
          placeholder="Type here..."
        />
      )}
    </div>
  );
};
