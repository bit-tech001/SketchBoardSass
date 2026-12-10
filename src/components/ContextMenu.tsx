import React, { useEffect, useRef } from 'react';

interface ContextMenuProps {
  x: number;
  y: number;
  hasSelection: boolean;
  canGroup: boolean;
  hasGroup: boolean;
  anyLocked: boolean;
  onClose: () => void;
  onDuplicate: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onSelectAll: () => void;
  onReorder: (dir: 'front' | 'back' | 'forward' | 'backward') => void;
  onToggleGroup: () => void;
  onToggleLock: () => void;
  onDelete: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  x,
  y,
  hasSelection,
  canGroup,
  hasGroup,
  anyLocked,
  onClose,
  onDuplicate,
  onCopy,
  onPaste,
  onSelectAll,
  onReorder,
  onToggleGroup,
  onToggleLock,
  onDelete,
}) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [onClose]);

  const itemClass =
    'w-full flex items-center justify-between px-3 py-1.5 text-[13px] rounded-lg text-[#1b1b1f] dark:text-[#e3e3e8] hover:bg-[#f1f0ff] dark:hover:bg-[#2e2d39] cursor-pointer text-left';

  const left = Math.min(x, window.innerWidth - 220);
  const top = Math.min(y, window.innerHeight - 320);

  return (
    <div
      ref={ref}
      role="menu"
      style={{ left, top }}
      className="fixed z-40 w-[206px] rounded-xl bg-white dark:bg-[#232329] border border-[#e7e7ee] dark:border-[#343440] shadow-[0_8px_24px_rgba(0,0,0,0.16)] p-1.5 space-y-0.5"
    >
      {hasSelection ? (
        <>
          <button
            type="button"
            className={itemClass}
            onClick={() => {
              onCopy();
              onClose();
            }}
          >
            <span>Copy</span>
            <span className="text-[11px] font-mono text-[#868694]">Ctrl+C</span>
          </button>
          <button
            type="button"
            className={itemClass}
            onClick={() => {
              onDuplicate();
              onClose();
            }}
          >
            <span>Duplicate</span>
            <span className="text-[11px] font-mono text-[#868694]">Ctrl+D</span>
          </button>
          <div className="h-px bg-[#e7e7ee] dark:bg-[#343440] my-1" />
          <button
            type="button"
            className={itemClass}
            onClick={() => {
              onReorder('front');
              onClose();
            }}
          >
            <span>Bring to front</span>
          </button>
          <button
            type="button"
            className={itemClass}
            onClick={() => {
              onReorder('forward');
              onClose();
            }}
          >
            <span>Bring forward</span>
          </button>
          <button
            type="button"
            className={itemClass}
            onClick={() => {
              onReorder('backward');
              onClose();
            }}
          >
            <span>Send backward</span>
          </button>
          <button
            type="button"
            className={itemClass}
            onClick={() => {
              onReorder('back');
              onClose();
            }}
          >
            <span>Send to back</span>
          </button>
          {(canGroup || hasGroup) && (
            <>
              <div className="h-px bg-[#e7e7ee] dark:bg-[#343440] my-1" />
              <button
                type="button"
                className={itemClass}
                onClick={() => {
                  onToggleGroup();
                  onClose();
                }}
              >
                <span>{hasGroup ? 'Ungroup' : 'Group'}</span>
                <span className="text-[11px] font-mono text-[#868694]">
                  {hasGroup ? 'Ctrl+Shift+G' : 'Ctrl+G'}
                </span>
              </button>
            </>
          )}
          <button
            type="button"
            className={itemClass}
            onClick={() => {
              onToggleLock();
              onClose();
            }}
          >
            <span>{anyLocked ? 'Unlock' : 'Lock'}</span>
          </button>
          <div className="h-px bg-[#e7e7ee] dark:bg-[#343440] my-1" />
          <button
            type="button"
            className={`${itemClass} text-red-600 dark:text-red-400`}
            onClick={() => {
              onDelete();
              onClose();
            }}
          >
            <span>Delete</span>
            <span className="text-[11px] font-mono opacity-70">Del</span>
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            className={itemClass}
            onClick={() => {
              onPaste();
              onClose();
            }}
          >
            <span>Paste</span>
            <span className="text-[11px] font-mono text-[#868694]">Ctrl+V</span>
          </button>
          <button
            type="button"
            className={itemClass}
            onClick={() => {
              onSelectAll();
              onClose();
            }}
          >
            <span>Select all</span>
            <span className="text-[11px] font-mono text-[#868694]">Ctrl+A</span>
          </button>
        </>
      )}
    </div>
  );
};
