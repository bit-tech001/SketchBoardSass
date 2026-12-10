import type { ExcalidrawElement } from '../types/excalidraw';
import { cloneElements } from './elements';

export interface HistoryState {
  past: ExcalidrawElement[][];
  present: ExcalidrawElement[];
  future: ExcalidrawElement[][];
}

const MAX_HISTORY = 100;

export function createHistoryState(initial: ExcalidrawElement[] = []): HistoryState {
  return {
    past: [],
    present: cloneElements(initial),
    future: [],
  };
}

export function pushHistory(
  state: HistoryState,
  nextElements: ExcalidrawElement[]
): HistoryState {
  const nextPast = [...state.past, cloneElements(state.present)];
  if (nextPast.length > MAX_HISTORY) {
    nextPast.shift();
  }
  return {
    past: nextPast,
    present: cloneElements(nextElements),
    future: [],
  };
}

export function undoHistory(state: HistoryState): HistoryState {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  const nextPast = state.past.slice(0, -1);
  return {
    past: nextPast,
    present: cloneElements(previous),
    future: [cloneElements(state.present), ...state.future],
  };
}

export function redoHistory(state: HistoryState): HistoryState {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  const nextFuture = state.future.slice(1);
  return {
    past: [...state.past, cloneElements(state.present)],
    present: cloneElements(next),
    future: nextFuture,
  };
}
