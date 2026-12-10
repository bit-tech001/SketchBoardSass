import React, { useEffect, useRef } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { LibraryItem } from '../types/excalidraw';
import { renderElementsToOffscreenCanvas } from '../utils/renderer';

interface LibraryDrawerProps {
  open: boolean;
  items: LibraryItem[];
  hasSelection: boolean;
  theme: 'light' | 'dark';
  onClose: () => void;
  onInsertItem: (item: LibraryItem) => void;
  onAddSelection: () => void;
  onDeleteItem: (id: string) => void;
}

const LibraryPreview: React.FC<{ item: LibraryItem; theme: 'light' | 'dark' }> = ({
  item,
  theme,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const offscreen = renderElementsToOffscreenCanvas(item.elements, {
      backgroundColor: null,
      theme,
      padding: 12,
      scale: 2,
    });
    const dest = canvasRef.current;
    if (!dest) return;
    const ctx = dest.getContext('2d');
    if (!ctx) return;
    dest.width = 180;
    dest.height = 120;
    ctx.clearRect(0, 0, 180, 120);
    const scale = Math.min(164 / offscreen.width, 104 / offscreen.height);
    const dw = offscreen.width * scale;
    const dh = offscreen.height * scale;
    ctx.drawImage(offscreen, (180 - dw) / 2, (120 - dh) / 2, dw, dh);
  }, [item, theme]);

  return <canvas ref={canvasRef} className="w-full h-[76px] object-contain" />;
};

export const LibraryDrawer: React.FC<LibraryDrawerProps> = ({
  open,
  items,
  hasSelection,
  theme,
  onClose,
  onInsertItem,
  onAddSelection,
  onDeleteItem,
}) => {
  if (!open) return null;

  return (
    <aside
      aria-label="Shape library"
      data-testid="library-drawer"
      className="fixed top-[72px] right-3.5 bottom-16 z-25 w-[264px] rounded-xl bg-white/95 dark:bg-[#232329]/95 backdrop-blur-sm border border-[#e7e7ee] dark:border-[#343440] shadow-[0_6px_24px_rgba(0,0,0,0.12)] flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#e7e7ee] dark:border-[#343440]">
        <h2 className="text-sm font-semibold text-[#1b1b1f] dark:text-[#f0f0f5]">
          Library
        </h2>
        <button
          type="button"
          aria-label="Close library"
          onClick={onClose}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#5c5c6a] dark:text-[#a2a2b3] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-[#e7e7ee] dark:border-[#343440]">
        <button
          type="button"
          disabled={!hasSelection}
          onClick={onAddSelection}
          className="w-full h-8 px-3 rounded-lg bg-[#e0dfff] hover:bg-[#d3d1ff] dark:bg-[#403e6a] dark:hover:bg-[#4d4a7d] disabled:opacity-40 text-[#4b46b5] dark:text-[#c7c5ff] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add selection to library
        </button>
      </div>

      <div className="flex-1 overflow-y-auto thin-scroll p-3 grid grid-cols-2 gap-2.5 content-start">
        {items.map((item) => (
          <div
            key={item.id}
            className="group relative rounded-xl border border-[#e7e7ee] dark:border-[#343440] bg-[#fafafe] dark:bg-[#1b1b20] hover:border-[#6965db] transition-colors overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onInsertItem(item)}
              className="w-full p-2 flex flex-col items-center gap-1 cursor-pointer text-left"
            >
              <LibraryPreview item={item} theme={theme} />
              <span className="text-[11px] font-medium text-[#3c3c48] dark:text-[#cfd0de] truncate w-full text-center">
                {item.name}
              </span>
            </button>
            {!item.isBuiltIn && (
              <button
                type="button"
                aria-label={`Remove ${item.name} from library`}
                onClick={() => onDeleteItem(item.id)}
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-white/90 dark:bg-[#232329]/90 text-red-500 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
      </div>
    </aside>
  );
};
