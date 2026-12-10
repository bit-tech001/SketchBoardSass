import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FileJson, X } from 'lucide-react';
import type { ExcalidrawElement } from '../types/excalidraw';
import { getCanvasBgForTheme } from '../utils/color';
import { exportElementsToSvg, serializeExcalidrawFile } from '../utils/export';
import { renderElementsToOffscreenCanvas } from '../utils/renderer';

interface ExportModalProps {
  open: boolean;
  elements: ExcalidrawElement[];
  selectedIds: Set<string>;
  theme: 'light' | 'dark';
  canvasBackgroundColor: string;
  gridMode: boolean;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  elements,
  selectedIds,
  theme,
  canvasBackgroundColor,
  gridMode,
  onClose,
}) => {
  const [withBackground, setWithBackground] = useState(true);
  const [exportDark, setExportDark] = useState(theme === 'dark');
  const [onlySelected, setOnlySelected] = useState(false);
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const hasSelection = selectedIds.size > 0;

  useEffect(() => {
    if (open) {
      setExportDark(theme === 'dark');
      setOnlySelected(false);
    }
  }, [open, theme]);

  const targetElements =
    onlySelected && hasSelection
      ? elements.filter((e) => !e.isDeleted && selectedIds.has(e.id))
      : elements.filter((e) => !e.isDeleted);

  const exportTheme = exportDark ? 'dark' : 'light';
  const effectiveBg = withBackground
    ? getCanvasBgForTheme(canvasBackgroundColor, exportTheme)
    : null;

  useEffect(() => {
    if (!open) return;
    const offscreen = renderElementsToOffscreenCanvas(targetElements, {
      backgroundColor: effectiveBg,
      theme: exportTheme,
      padding: 24,
      scale: 1,
    });
    setPreviewUrl(offscreen.toDataURL('image/png'));
  }, [open, targetElements.length, effectiveBg, exportTheme]);

  if (!open) return null;

  const triggerDownload = (href: string, filename: string) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadPng = () => {
    const offscreen = renderElementsToOffscreenCanvas(targetElements, {
      backgroundColor: effectiveBg,
      theme: exportTheme,
      padding: 28,
      scale,
    });
    triggerDownload(offscreen.toDataURL('image/png'), 'sketchboard.png');
  };

  const handleDownloadSvg = () => {
    const svgString = exportElementsToSvg(targetElements, {
      backgroundColor: effectiveBg,
      theme: exportTheme,
      padding: 28,
    });
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, 'sketchboard.svg');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadJson = () => {
    const json = serializeExcalidrawFile(
      targetElements,
      canvasBackgroundColor,
      gridMode
    );
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, 'sketchboard.excalidraw');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyPng = async () => {
    try {
      const offscreen = renderElementsToOffscreenCanvas(targetElements, {
        backgroundColor: effectiveBg,
        theme: exportTheme,
        padding: 28,
        scale,
      });
      const blob = await new Promise<Blob | null>((resolve) =>
        offscreen.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob && navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      // Clipboard API may be blocked in non-HTTPS contexts
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export image"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#232329] border border-[#e7e7ee] dark:border-[#343440] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e7e7ee] dark:border-[#343440]">
          <h2 className="text-base font-semibold text-[#1b1b1f] dark:text-[#f0f0f5]">
            Export image
          </h2>
          <button
            type="button"
            aria-label="Close export modal"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5c5c6a] dark:text-[#a2a2b3] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Live Preview */}
          <div
            className="md:col-span-7 rounded-xl border border-[#e7e7ee] dark:border-[#343440] flex items-center justify-center p-4 min-h-[240px] max-h-[320px] overflow-hidden"
            style={{
              backgroundImage: !withBackground
                ? 'linear-gradient(45deg, #e9e9ef 25%, transparent 25%), linear-gradient(-45deg, #e9e9ef 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e9e9ef 75%), linear-gradient(-45deg, transparent 75%, #e9e9ef 75%)'
                : undefined,
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
              backgroundColor: withBackground ? effectiveBg ?? '#ffffff' : '#f8f9fa',
            }}
          >
            {targetElements.length === 0 ? (
              <p className="text-sm text-[#868694]">Canvas is empty</p>
            ) : (
              previewUrl && (
                <img
                  src={previewUrl}
                  alt="Drawing export preview"
                  className="max-w-full max-h-[260px] object-contain rounded"
                />
              )
            )}
          </div>

          {/* Options */}
          <div className="md:col-span-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <label className="flex items-center justify-between text-sm text-[#1b1b1f] dark:text-[#e3e3e8] cursor-pointer">
                <span>Background</span>
                <input
                  type="checkbox"
                  checked={withBackground}
                  onChange={(e) => setWithBackground(e.target.checked)}
                  className="w-4 h-4 accent-[#6965db] rounded cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between text-sm text-[#1b1b1f] dark:text-[#e3e3e8] cursor-pointer">
                <span>Dark mode</span>
                <input
                  type="checkbox"
                  checked={exportDark}
                  onChange={(e) => setExportDark(e.target.checked)}
                  className="w-4 h-4 accent-[#6965db] rounded cursor-pointer"
                />
              </label>

              {hasSelection && (
                <label className="flex items-center justify-between text-sm text-[#1b1b1f] dark:text-[#e3e3e8] cursor-pointer">
                  <span>Only selected</span>
                  <input
                    type="checkbox"
                    checked={onlySelected}
                    onChange={(e) => setOnlySelected(e.target.checked)}
                    className="w-4 h-4 accent-[#6965db] rounded cursor-pointer"
                  />
                </label>
              )}

              <div>
                <div className="text-xs font-medium text-[#5c5c6a] dark:text-[#a2a2b3] mb-1.5">
                  Scale
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 2, 3] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setScale(s)}
                      className={`h-8 rounded-lg text-xs font-mono font-medium cursor-pointer transition-colors ${
                        scale === s
                          ? 'bg-[#e0dfff] text-[#4b46b5] dark:bg-[#403e6a] dark:text-[#c7c5ff]'
                          : 'bg-[#f5f5f9] dark:bg-[#2c2c35] text-[#1b1b1f] dark:text-[#e3e3e8]'
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="download-png-btn"
                  disabled={targetElements.length === 0}
                  onClick={handleDownloadPng}
                  className="h-9 px-3 rounded-lg bg-[#6965db] hover:bg-[#5753d0] disabled:opacity-40 text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  PNG
                </button>
                <button
                  type="button"
                  data-testid="download-svg-btn"
                  disabled={targetElements.length === 0}
                  onClick={handleDownloadSvg}
                  className="h-9 px-3 rounded-lg bg-[#e0dfff] hover:bg-[#d2d0ff] dark:bg-[#403e6a] dark:hover:bg-[#4b497d] disabled:opacity-40 text-[#4b46b5] dark:text-[#c7c5ff] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  SVG
                </button>
              </div>

              <button
                type="button"
                disabled={targetElements.length === 0}
                onClick={handleCopyPng}
                className="w-full h-9 px-3 rounded-lg border border-[#e7e7ee] dark:border-[#343440] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39] disabled:opacity-40 text-[#1b1b1f] dark:text-[#e3e3e8] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied PNG' : 'Copy PNG to clipboard'}
              </button>

              <button
                type="button"
                onClick={handleDownloadJson}
                className="w-full h-9 px-3 rounded-lg border border-[#e7e7ee] dark:border-[#343440] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39] text-[#1b1b1f] dark:text-[#e3e3e8] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5" />
                Save as .excalidraw
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
