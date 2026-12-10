import React from 'react';
import {
  ArrowRight,
  Circle,
  Diamond,
  Eraser,
  Hand,
  Image as ImageIcon,
  Lock,
  Minus,
  MousePointer2,
  Pencil,
  Square,
  Type,
  Unlock,
} from 'lucide-react';
import type { ToolType } from '../types/excalidraw';

interface TopToolbarProps {
  activeTool: ToolType;
  toolLocked: boolean;
  onSelectTool: (tool: ToolType) => void;
  onToggleLock: () => void;
  onPickImage: () => void;
}

interface ToolButtonDef {
  id: ToolType;
  label: string;
  shortcut: string;
  keyHint: string;
  icon: React.ReactNode;
}

const TOOLS: ToolButtonDef[] = [
  {
    id: 'hand',
    label: 'Hand (panning tool)',
    shortcut: 'H',
    keyHint: '',
    icon: <Hand className="w-4 h-4" />,
  },
  {
    id: 'selection',
    label: 'Selection',
    shortcut: 'V or 1',
    keyHint: '1',
    icon: <MousePointer2 className="w-4 h-4" />,
  },
  {
    id: 'rectangle',
    label: 'Rectangle',
    shortcut: 'R or 2',
    keyHint: '2',
    icon: <Square className="w-4 h-4" />,
  },
  {
    id: 'diamond',
    label: 'Diamond',
    shortcut: 'D or 3',
    keyHint: '3',
    icon: <Diamond className="w-4 h-4" />,
  },
  {
    id: 'ellipse',
    label: 'Ellipse',
    shortcut: 'O or 4',
    keyHint: '4',
    icon: <Circle className="w-4 h-4" />,
  },
  {
    id: 'arrow',
    label: 'Arrow',
    shortcut: 'A or 5',
    keyHint: '5',
    icon: <ArrowRight className="w-4 h-4" />,
  },
  {
    id: 'line',
    label: 'Line',
    shortcut: 'L or 6',
    keyHint: '6',
    icon: <Minus className="w-4 h-4" />,
  },
  {
    id: 'freedraw',
    label: 'Draw',
    shortcut: 'P or 7',
    keyHint: '7',
    icon: <Pencil className="w-4 h-4" />,
  },
  {
    id: 'text',
    label: 'Text',
    shortcut: 'T or 8',
    keyHint: '8',
    icon: <Type className="w-4 h-4" />,
  },
  {
    id: 'image',
    label: 'Insert image',
    shortcut: '9',
    keyHint: '9',
    icon: <ImageIcon className="w-4 h-4" />,
  },
  {
    id: 'eraser',
    label: 'Eraser',
    shortcut: 'E or 0',
    keyHint: '0',
    icon: <Eraser className="w-4 h-4" />,
  },
];

export const TopToolbar: React.FC<TopToolbarProps> = ({
  activeTool,
  toolLocked,
  onSelectTool,
  onToggleLock,
  onPickImage,
}) => {
  return (
    <nav
      aria-label="Drawing tools"
      className="fixed top-3.5 left-16 right-3.5 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-30 sm:max-w-[calc(100vw-280px)] md:max-w-none overflow-x-auto thin-scroll"
    >
      <div className="flex items-center gap-0.5 px-1.5 py-1 rounded-xl bg-white/95 dark:bg-[#232329]/95 backdrop-blur-sm border border-[#e7e7ee] dark:border-[#343440] shadow-[0_2px_8px_rgba(0,0,0,0.08)]">
        <button
          type="button"
          onClick={onToggleLock}
          aria-label="Keep selected tool active after drawing"
          aria-pressed={toolLocked}
          title="Keep selected tool active after drawing — Q"
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
            toolLocked
              ? 'bg-[#e0dfff] text-[#4b46b5] dark:bg-[#403e6a] dark:text-[#c7c5ff]'
              : 'text-[#1b1b1f] dark:text-[#e3e3e8] hover:bg-[#f1f0ff] dark:hover:bg-[#2e2d39]'
          }`}
        >
          {toolLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
        </button>

        <div className="w-px h-5 bg-[#e7e7ee] dark:bg-[#343440] mx-1 shrink-0" aria-hidden="true" />

        {TOOLS.map((tool) => {
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              data-testid={`tool-${tool.id}`}
              aria-label={`${tool.label} (${tool.shortcut})`}
              aria-pressed={isActive}
              title={`${tool.label} — ${tool.shortcut}`}
              onClick={() => {
                if (tool.id === 'image') {
                  onPickImage();
                } else {
                  onSelectTool(tool.id);
                }
              }}
              className={`w-9 h-9 rounded-lg flex items-center justify-center relative shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#e0dfff] text-[#4b46b5] dark:bg-[#403e6a] dark:text-[#c7c5ff]'
                  : 'text-[#1b1b1f] dark:text-[#e3e3e8] hover:bg-[#f5f5f9] dark:hover:bg-[#2e2d39]'
              }`}
            >
              {tool.icon}
              {tool.keyHint && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0.5 right-1 text-[9px] leading-none font-mono tabular-nums ${
                    isActive
                      ? 'text-[#4b46b5] dark:text-[#c7c5ff]'
                      : 'text-[#868694] dark:text-[#7c7c8b]'
                  }`}
                >
                  {tool.keyHint}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
