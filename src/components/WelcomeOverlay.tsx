import React from 'react';
import { FolderOpen, HelpCircle, Sparkles } from 'lucide-react';

interface WelcomeOverlayProps {
  onOpenFile: () => void;
  onLoadSample: () => void;
  onOpenShortcuts: () => void;
}

export const WelcomeOverlay: React.FC<WelcomeOverlayProps> = ({
  onOpenFile,
  onLoadSample,
  onOpenShortcuts,
}) => {
  return (
    <div
      data-testid="welcome-overlay"
      className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center px-6"
    >
      <div className="max-w-md w-full text-center space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center justify-center gap-2.5 text-[#6965db]">
            <svg className="w-8 h-8" viewBox="0 0 36 36" fill="none">
              <rect
                x="4"
                y="6"
                width="20"
                height="20"
                rx="4"
                stroke="currentColor"
                strokeWidth="2.4"
                transform="rotate(-4 14 16)"
              />
              <circle
                cx="23"
                cy="21"
                r="8"
                stroke="currentColor"
                strokeWidth="2.4"
                fill="currentColor"
                fillOpacity="0.14"
              />
            </svg>
            <h1 className="text-4xl font-bold tracking-tight text-[#1b1b1f] dark:text-[#f0f0f5] font-hand">
              SketchBoard
            </h1>
          </div>
          <p className="text-sm text-[#6e6e7c] dark:text-[#9c9cac]">
            All your drawings are saved locally in your browser. Pick any tool above and start sketching.
          </p>
        </div>

        <div className="pointer-events-auto inline-flex flex-col gap-1.5 text-left w-full max-w-[280px] mx-auto">
          <button
            type="button"
            onClick={onOpenFile}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/85 dark:bg-[#232329]/85 hover:bg-[#f1f0ff] dark:hover:bg-[#2e2d39] border border-[#e7e7ee] dark:border-[#343440] text-sm text-[#1b1b1f] dark:text-[#e3e3e8] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <FolderOpen className="w-4 h-4 text-[#6965db]" />
              Open .excalidraw file
            </span>
            <span className="text-[11px] font-mono text-[#868694]">Ctrl+O</span>
          </button>

          <button
            type="button"
            data-testid="welcome-sample-btn"
            onClick={onLoadSample}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/85 dark:bg-[#232329]/85 hover:bg-[#f1f0ff] dark:hover:bg-[#2e2d39] border border-[#e7e7ee] dark:border-[#343440] text-sm text-[#1b1b1f] dark:text-[#e3e3e8] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[#6965db]" />
              Load sample diagram
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenShortcuts}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/85 dark:bg-[#232329]/85 hover:bg-[#f1f0ff] dark:hover:bg-[#2e2d39] border border-[#e7e7ee] dark:border-[#343440] text-sm text-[#1b1b1f] dark:text-[#e3e3e8] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <HelpCircle className="w-4 h-4 text-[#6965db]" />
              Keyboard shortcuts
            </span>
            <span className="text-[11px] font-mono text-[#868694]">?</span>
          </button>
        </div>

        <p className="font-hand text-base text-[#868694] dark:text-[#7c7c8b]">
          Tip: Double-click anywhere for text · Hold Space + drag to pan
        </p>
      </div>
    </div>
  );
};
