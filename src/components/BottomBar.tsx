import React from 'react';
import {
  BookOpen,
  Download,
  HelpCircle,
  Minus,
  Plus,
  Redo2,
  Undo2,
} from 'lucide-react';

interface BottomBarProps {
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  zenMode: boolean;
  libraryOpen: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleLibrary: () => void;
  onOpenExport: () => void;
  onOpenShortcuts: () => void;
  onExitZenMode: () => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({
  zoom,
  canUndo,
  canRedo,
  zenMode,
  libraryOpen,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onUndo,
  onRedo,
  onToggleLibrary,
  onOpenExport,
  onOpenShortcuts,
  onExitZenMode,
}) => {
  const surfaceClass =
    'bg-white/95 dark:bg-[#232329]/95 backdrop-blur-sm border border-[#e7e7ee] dark:border-[#343440] shadow-[0_1px_5px_rgba(0,0,0,0.08)] rounded-xl';
  const iconBtn =
    'w-9 h-9 flex items-center justify-center text-[#1b1b1f] dark:text-[#e3e3e8] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer';

  if (zenMode) {
    return (
      <div className="fixed bottom-4 right-4 z-30">
        <button
          type="button"
          onClick={onExitZenMode}
          className={`${surfaceClass} px-3.5 py-2 text-xs font-medium text-[#1b1b1f] dark:text-[#e3e3e8] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39] cursor-pointer`}
        >
          Exit Zen mode
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Top-right Export & Library actions */}
      <div className="fixed top-3.5 right-3.5 z-30 hidden sm:flex items-center gap-2">
        <button
          type="button"
          data-testid="open-export-btn"
          onClick={onOpenExport}
          className="h-10 px-3.5 rounded-xl bg-[#6965db] hover:bg-[#5753d0] text-white text-[13px] font-medium flex items-center gap-2 shadow-[0_1px_5px_rgba(105,101,219,0.3)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Export
        </button>
        <button
          type="button"
          data-testid="toggle-library-btn"
          aria-pressed={libraryOpen}
          onClick={onToggleLibrary}
          className={`h-10 px-3.5 rounded-xl text-[13px] font-medium flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            libraryOpen
              ? 'bg-[#e0dfff] text-[#4b46b5] dark:bg-[#403e6a] dark:text-[#c7c5ff] border border-[#6965db]/30'
              : `${surfaceClass} text-[#1b1b1f] dark:text-[#e3e3e8] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39]`
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Library
        </button>
      </div>

      {/* Bottom-left Zoom + Undo/Redo */}
      <div className="fixed bottom-3.5 left-3.5 z-30 flex items-center gap-2.5">
        <div className={`${surfaceClass} flex items-center overflow-hidden`}>
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out — Ctrl+-"
            onClick={onZoomOut}
            className={iconBtn}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            data-testid="zoom-reset-btn"
            aria-label="Reset zoom to 100%"
            title="Reset zoom to 100%"
            onClick={onResetZoom}
            className="h-9 px-2.5 text-xs font-mono tabular-nums text-[#1b1b1f] dark:text-[#e3e3e8] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39] transition-colors cursor-pointer min-w-[54px]"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in — Ctrl++"
            onClick={onZoomIn}
            className={iconBtn}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className={`${surfaceClass} flex items-center overflow-hidden`}>
          <button
            type="button"
            data-testid="undo-btn"
            aria-label="Undo"
            title="Undo — Ctrl+Z"
            disabled={!canUndo}
            onClick={onUndo}
            className={iconBtn}
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-[#e7e7ee] dark:bg-[#343440]" />
          <button
            type="button"
            data-testid="redo-btn"
            aria-label="Redo"
            title="Redo — Ctrl+Shift+Z"
            disabled={!canRedo}
            onClick={onRedo}
            className={iconBtn}
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom-right Help */}
      <div className="fixed bottom-3.5 right-3.5 z-30 flex items-center gap-2">
        <button
          type="button"
          data-testid="help-btn"
          aria-label="Keyboard shortcuts and help"
          title="Keyboard shortcuts — ?"
          onClick={onOpenShortcuts}
          className={`${surfaceClass} w-9 h-9 flex items-center justify-center text-[#1b1b1f] dark:text-[#e3e3e8] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39] transition-colors cursor-pointer`}
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
    </>
  );
};
