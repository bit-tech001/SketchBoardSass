import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  EyeOff,
  FolderOpen,
  Grid3X3,
  Image as ImageIcon,
  LogIn,
  Magnet,
  Menu,
  Moon,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import type { AppPreferences } from '../types/excalidraw';
import { DARK_CANVAS_BACKGROUNDS, LIGHT_CANVAS_BACKGROUNDS } from '../utils/color';

interface CanvasMenuProps {
  preferences: AppPreferences;
  isAuthenticated: boolean;
  onOpenFile: () => void;
  onSaveFile: () => void;
  onOpenExport: () => void;
  onLoadSample: () => void;
  onResetCanvas: () => void;
  onUpdatePrefs: (patch: Partial<AppPreferences>) => void;
  onNavigateHomeOrWorkspace: () => void;
  onOpenAuth: () => void;
}

export const CanvasMenu: React.FC<CanvasMenuProps> = ({
  preferences,
  isAuthenticated,
  onOpenFile,
  onSaveFile,
  onOpenExport,
  onLoadSample,
  onResetCanvas,
  onUpdatePrefs,
  onNavigateHomeOrWorkspace,
  onOpenAuth,
}) => {
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      return;
    }
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const swatches =
    preferences.theme === 'dark' ? DARK_CANVAS_BACKGROUNDS : LIGHT_CANVAS_BACKGROUNDS;

  const rowClass =
    'w-full flex items-center justify-between px-3 py-2 text-[13px] rounded-lg text-[#1b1b1f] dark:text-[#e3e3e8] hover:bg-[#f1f0ff] dark:hover:bg-[#2e2d39] transition-colors cursor-pointer text-left';

  return (
    <div ref={menuRef} className="fixed top-3.5 left-3.5 z-30">
      <button
        type="button"
        data-testid="main-menu-btn"
        aria-label="Main menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-10 h-10 rounded-xl bg-white/95 dark:bg-[#232329]/95 backdrop-blur-sm border border-[#e7e7ee] dark:border-[#343440] shadow-[0_1px_5px_rgba(0,0,0,0.08)] flex items-center justify-center text-[#1b1b1f] dark:text-[#e3e3e8] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39] transition-colors cursor-pointer"
      >
        <Menu className="w-4 h-4" />
      </button>

      {open && (
        <div
          role="menu"
          className="mt-2 w-[252px] rounded-xl bg-white dark:bg-[#232329] border border-[#e7e7ee] dark:border-[#343440] shadow-[0_8px_28px_rgba(0,0,0,0.14)] p-1.5 space-y-0.5"
        >
          <button
            type="button"
            className={rowClass}
            onClick={() => {
              setOpen(false);
              onNavigateHomeOrWorkspace();
            }}
          >
            <span className="flex items-center gap-2.5">
              <ArrowLeft className="w-4 h-4 text-[#6965db]" />
              {isAuthenticated ? 'Back to Workspace' : 'Back to Home'}
            </span>
          </button>

          {!isAuthenticated && (
            <button
              type="button"
              className={rowClass}
              onClick={() => {
                setOpen(false);
                onOpenAuth();
              }}
            >
              <span className="flex items-center gap-2.5">
                <LogIn className="w-4 h-4 text-[#6965db]" />
                Sign in to save boards
              </span>
            </button>
          )}

          <div className="h-px bg-[#e7e7ee] dark:bg-[#343440] my-1.5" />

          <button
            type="button"
            className={rowClass}
            onClick={() => {
              setOpen(false);
              onOpenFile();
            }}
          >
            <span className="flex items-center gap-2.5">
              <FolderOpen className="w-4 h-4 text-[#6965db]" />
              Open
            </span>
            <span className="text-[11px] font-mono text-[#868694]">Ctrl+O</span>
          </button>

          <button
            type="button"
            className={rowClass}
            onClick={() => {
              setOpen(false);
              onSaveFile();
            }}
          >
            <span className="flex items-center gap-2.5">
              <Download className="w-4 h-4 text-[#6965db]" />
              Save to .excalidraw
            </span>
            <span className="text-[11px] font-mono text-[#868694]">Ctrl+S</span>
          </button>

          <button
            type="button"
            className={rowClass}
            onClick={() => {
              setOpen(false);
              onOpenExport();
            }}
          >
            <span className="flex items-center gap-2.5">
              <ImageIcon className="w-4 h-4 text-[#6965db]" />
              Export image...
            </span>
            <span className="text-[11px] font-mono text-[#868694]">Ctrl+E</span>
          </button>

          <button
            type="button"
            className={rowClass}
            onClick={() => {
              setOpen(false);
              onLoadSample();
            }}
          >
            <span className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[#6965db]" />
              Load sample diagram
            </span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              className={`${rowClass} text-red-600 dark:text-red-400`}
              onClick={() => setConfirmReset(true)}
            >
              <span className="flex items-center gap-2.5">
                <Trash2 className="w-4 h-4" />
                Reset the canvas
              </span>
            </button>
          ) : (
            <div className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 space-y-2">
              <p className="text-xs text-red-700 dark:text-red-300">
                Clear the entire canvas?
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onResetCanvas();
                    setConfirmReset(false);
                    setOpen(false);
                  }}
                  className="flex-1 py-1 rounded bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 py-1 rounded bg-white dark:bg-[#2c2c35] text-xs font-medium border border-[#e7e7ee] dark:border-[#343440] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="h-px bg-[#e7e7ee] dark:bg-[#343440] my-1.5" />

          <button
            type="button"
            className={rowClass}
            onClick={() => onUpdatePrefs({ gridMode: !preferences.gridMode })}
          >
            <span className="flex items-center gap-2.5">
              <Grid3X3 className="w-4 h-4" />
              Grid
            </span>
            <span className="text-xs font-medium text-[#6965db]">
              {preferences.gridMode ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className={rowClass}
            onClick={() => onUpdatePrefs({ snapToObjects: !preferences.snapToObjects })}
          >
            <span className="flex items-center gap-2.5">
              <Magnet className="w-4 h-4" />
              Snap to objects
            </span>
            <span className="text-xs font-medium text-[#6965db]">
              {preferences.snapToObjects ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className={rowClass}
            onClick={() => {
              onUpdatePrefs({ zenMode: !preferences.zenMode });
              setOpen(false);
            }}
          >
            <span className="flex items-center gap-2.5">
              <EyeOff className="w-4 h-4" />
              Zen mode
            </span>
            <span className="text-[11px] font-mono text-[#868694]">Alt+Z</span>
          </button>

          <button
            type="button"
            data-testid="toggle-theme-btn"
            className={rowClass}
            onClick={() =>
              onUpdatePrefs({
                theme: preferences.theme === 'dark' ? 'light' : 'dark',
              })
            }
          >
            <span className="flex items-center gap-2.5">
              {preferences.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
              {preferences.theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </span>
          </button>

          <div className="h-px bg-[#e7e7ee] dark:bg-[#343440] my-1.5" />

          <div className="px-3 py-1.5">
            <div className="text-[11px] font-medium text-[#5c5c6a] dark:text-[#a2a2b3] mb-2">
              Canvas background
            </div>
            <div className="flex items-center gap-2">
              {swatches.map((bg) => (
                <button
                  key={bg}
                  type="button"
                  aria-label={`Canvas background ${bg}`}
                  onClick={() => onUpdatePrefs({ canvasBackgroundColor: bg })}
                  className={`w-6 h-6 rounded-md border cursor-pointer transition-transform hover:scale-110 ${
                    preferences.canvasBackgroundColor.toLowerCase() === bg.toLowerCase()
                      ? 'ring-2 ring-[#6965db] ring-offset-1 dark:ring-offset-[#232329]'
                      : 'border-black/15 dark:border-white/20'
                  }`}
                  style={{ backgroundColor: bg }}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
