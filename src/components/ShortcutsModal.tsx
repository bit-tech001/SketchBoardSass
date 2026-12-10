import React from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SECTIONS = [
  {
    title: 'Tools',
    items: [
      ['Selection', 'V or 1'],
      ['Rectangle', 'R or 2'],
      ['Diamond', 'D or 3'],
      ['Ellipse', 'O or 4'],
      ['Arrow', 'A or 5'],
      ['Line', 'L or 6'],
      ['Draw (Freedraw)', 'P or 7'],
      ['Text', 'T or 8'],
      ['Insert image', '9'],
      ['Eraser', 'E or 0'],
      ['Hand (Pan)', 'H or Space + Drag'],
      ['Keep tool active', 'Q'],
    ],
  },
  {
    title: 'Editing & Canvas',
    items: [
      ['Undo', 'Ctrl + Z'],
      ['Redo', 'Ctrl + Shift + Z'],
      ['Duplicate', 'Ctrl + D'],
      ['Select all', 'Ctrl + A'],
      ['Group / Ungroup', 'Ctrl + G / Ctrl + Shift + G'],
      ['Delete selected', 'Delete or Backspace'],
      ['Zoom in / out', 'Ctrl + + / Ctrl + -'],
      ['Reset zoom', 'Ctrl + 0'],
      ['Toggle Grid', "Ctrl + '"],
      ['Zen mode', 'Alt + Z'],
    ],
  },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#232329] border border-[#e7e7ee] dark:border-[#343440] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e7e7ee] dark:border-[#343440]">
          <h2 className="text-base font-semibold text-[#1b1b1f] dark:text-[#f0f0f5]">
            Keyboard shortcuts
          </h2>
          <button
            type="button"
            aria-label="Close shortcuts dialog"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5c5c6a] dark:text-[#a2a2b3] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-6 max-h-[70vh] overflow-y-auto thin-scroll">
          {SECTIONS.map((sec) => (
            <div key={sec.title} className="space-y-2.5">
              <h3 className="text-xs font-semibold text-[#6965db]">{sec.title}</h3>
              <div className="space-y-1.5">
                {sec.items.map(([label, key]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between text-[13px] py-1 border-b border-[#f0f0f6] dark:border-[#2e2e38] last:border-0"
                  >
                    <span className="text-[#27272e] dark:text-[#dcdce4]">{label}</span>
                    <kbd className="px-2 py-0.5 rounded bg-[#f5f5f9] dark:bg-[#1b1b20] border border-[#e7e7ee] dark:border-[#343440] text-[11px] font-mono text-[#5c5c6a] dark:text-[#a2a2b3] whitespace-nowrap">
                      {key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
