import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Group,
  Lock,
  Trash2,
  Ungroup,
  Unlock,
} from 'lucide-react';
import type {
  Arrowhead,
  ExcalidrawElement,
  FillStyle,
  FontFamilyId,
  StrokeStyle,
  TextAlign,
  ToolDefaults,
  ToolType,
} from '../types/excalidraw';
import {
  EXTENDED_FILL_PALETTE,
  EXTENDED_STROKE_PALETTE,
  FILL_PALETTE,
  STROKE_PALETTE,
} from '../utils/color';

interface PropertiesPanelProps {
  activeTool: ToolType;
  selectedElements: ExcalidrawElement[];
  toolDefaults: ToolDefaults;
  onUpdateStyle: (patch: Partial<ToolDefaults>) => void;
  onReorder: (dir: 'front' | 'back' | 'forward' | 'backward') => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onToggleGroup: () => void;
  onToggleLockElements: () => void;
}

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-[11px] font-medium text-[#5c5c6a] dark:text-[#a2a2b3] mb-1.5">
    {children}
  </div>
);

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  activeTool,
  selectedElements,
  toolDefaults,
  onUpdateStyle,
  onReorder,
  onDuplicate,
  onDelete,
  onToggleGroup,
  onToggleLockElements,
}) => {
  const [strokePickerOpen, setStrokePickerOpen] = useState(false);
  const [fillPickerOpen, setFillPickerOpen] = useState(false);

  const hasSelection = selectedElements.length > 0;
  const isDrawingTool =
    activeTool === 'rectangle' ||
    activeTool === 'diamond' ||
    activeTool === 'ellipse' ||
    activeTool === 'arrow' ||
    activeTool === 'line' ||
    activeTool === 'freedraw' ||
    activeTool === 'text';

  if (!hasSelection && !isDrawingTool) {
    return null;
  }

  const refEl = selectedElements[0];

  const currentStrokeColor = refEl ? refEl.strokeColor : toolDefaults.strokeColor;
  const currentBgColor = refEl ? refEl.backgroundColor : toolDefaults.backgroundColor;
  const currentFillStyle = refEl ? refEl.fillStyle : toolDefaults.fillStyle;
  const currentStrokeWidth = refEl ? refEl.strokeWidth : toolDefaults.strokeWidth;
  const currentStrokeStyle = refEl ? refEl.strokeStyle : toolDefaults.strokeStyle;
  const currentRoughness = refEl ? refEl.roughness : toolDefaults.roughness;
  const currentOpacity = refEl ? refEl.opacity : toolDefaults.opacity;
  const currentRoundness = refEl ? refEl.roundness : toolDefaults.roundness;

  const hasShape = hasSelection
    ? selectedElements.some(
        (e) => e.type === 'rectangle' || e.type === 'diamond' || e.type === 'ellipse'
      )
    : activeTool === 'rectangle' || activeTool === 'diamond' || activeTool === 'ellipse';

  const hasText = hasSelection
    ? selectedElements.some((e) => e.type === 'text')
    : activeTool === 'text';

  const hasLinear = hasSelection
    ? selectedElements.some((e) => e.type === 'arrow' || e.type === 'line')
    : activeTool === 'arrow' || activeTool === 'line';

  const hasEdgeOption = hasSelection
    ? selectedElements.some(
        (e) =>
          e.type === 'rectangle' ||
          e.type === 'diamond' ||
          e.type === 'arrow' ||
          e.type === 'line'
      )
    : activeTool === 'rectangle' ||
      activeTool === 'diamond' ||
      activeTool === 'arrow' ||
      activeTool === 'line';

  const linearEl = selectedElements.find(
    (e) => e.type === 'arrow' || e.type === 'line'
  );
  const currentStartArrowhead =
    linearEl && (linearEl.type === 'arrow' || linearEl.type === 'line')
      ? linearEl.startArrowhead
      : toolDefaults.startArrowhead;
  const currentEndArrowhead =
    linearEl && (linearEl.type === 'arrow' || linearEl.type === 'line')
      ? linearEl.endArrowhead
      : activeTool === 'line'
        ? null
        : toolDefaults.endArrowhead;

  const textEl = selectedElements.find((e) => e.type === 'text');
  const currentFontFamily: FontFamilyId =
    textEl && textEl.type === 'text' ? textEl.fontFamily : toolDefaults.fontFamily;
  const currentFontSize =
    textEl && textEl.type === 'text' ? textEl.fontSize : toolDefaults.fontSize;
  const currentTextAlign: TextAlign =
    textEl && textEl.type === 'text' ? textEl.textAlign : toolDefaults.textAlign;

  const canGroup = selectedElements.length > 1;
  const hasGroup = selectedElements.some((e) => e.groupIds.length > 0);
  const anyLocked = selectedElements.some((e) => e.locked);

  const btnBase =
    'h-8 rounded-lg flex items-center justify-center border transition-colors cursor-pointer text-xs font-medium';
  const btnInactive =
    'bg-[#f5f5f9] dark:bg-[#2c2c35] border-transparent text-[#27272e] dark:text-[#dcdce4] hover:bg-[#ebebfa] dark:hover:bg-[#383747]';
  const btnActive =
    'bg-[#e0dfff] dark:bg-[#403e6a] border-[#6965db]/30 text-[#4b46b5] dark:text-[#c7c5ff]';

  return (
    <aside
      aria-label="Element properties"
      data-testid="properties-panel"
      className="fixed top-[72px] left-3.5 z-20 w-[212px] max-h-[calc(100vh-146px)] overflow-y-auto thin-scroll rounded-xl bg-white/95 dark:bg-[#232329]/95 backdrop-blur-sm border border-[#e7e7ee] dark:border-[#343440] shadow-[0_2px_10px_rgba(0,0,0,0.07)] p-3 space-y-3.5"
    >
      {/* Stroke Color */}
      <div className="relative">
        <SectionLabel>Stroke</SectionLabel>
        <div className="flex items-center gap-1.5">
          {STROKE_PALETTE.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Stroke color ${color}`}
              onClick={() => onUpdateStyle({ strokeColor: color })}
              className={`w-6 h-6 rounded-md border transition-transform cursor-pointer ${
                currentStrokeColor.toLowerCase() === color.toLowerCase()
                  ? 'ring-2 ring-[#6965db] ring-offset-1 dark:ring-offset-[#232329] scale-105'
                  : 'border-black/15 dark:border-white/20 hover:scale-105'
              }`}
              style={{ backgroundColor: color }}
            />
          ))}
          <div className="w-px h-5 bg-[#e7e7ee] dark:bg-[#343440] mx-0.5" />
          <button
            type="button"
            aria-label="More stroke colors"
            onClick={() => {
              setStrokePickerOpen((v) => !v);
              setFillPickerOpen(false);
            }}
            className="w-6 h-6 rounded-md border border-black/20 dark:border-white/25 cursor-pointer shrink-0"
            style={{ backgroundColor: currentStrokeColor }}
            title="Custom stroke color"
          />
        </div>
        {strokePickerOpen && (
          <div className="mt-2 p-2 rounded-lg bg-[#f8f8fc] dark:bg-[#1b1b20] border border-[#e7e7ee] dark:border-[#343440] grid grid-cols-5 gap-1.5">
            {EXTENDED_STROKE_PALETTE.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Pick stroke ${color}`}
                onClick={() => {
                  onUpdateStyle({ strokeColor: color });
                  setStrokePickerOpen(false);
                }}
                className="w-6 h-6 rounded border border-black/15 dark:border-white/20 cursor-pointer hover:scale-110 transition-transform"
                style={{ backgroundColor: color }}
              />
            ))}
            <input
              type="color"
              aria-label="Custom stroke hex color"
              value={currentStrokeColor.startsWith('#') ? currentStrokeColor : '#1e1e1e'}
              onChange={(e) => onUpdateStyle({ strokeColor: e.target.value })}
              className="col-span-5 w-full h-7 rounded cursor-pointer border-0 bg-transparent mt-1"
            />
          </div>
        )}
      </div>

      {/* Background Fill */}
      {hasShape && (
        <div className="relative">
          <SectionLabel>Background</SectionLabel>
          <div className="flex items-center gap-1.5">
            {FILL_PALETTE.map((color) => {
              const isTransparent = color === 'transparent';
              return (
                <button
                  key={color}
                  type="button"
                  aria-label={`Background ${color}`}
                  onClick={() => onUpdateStyle({ backgroundColor: color })}
                  className={`w-6 h-6 rounded-md border transition-transform cursor-pointer relative overflow-hidden ${
                    currentBgColor.toLowerCase() === color.toLowerCase()
                      ? 'ring-2 ring-[#6965db] ring-offset-1 dark:ring-offset-[#232329] scale-105'
                      : 'border-black/15 dark:border-white/20 hover:scale-105'
                  }`}
                  style={{
                    backgroundColor: isTransparent ? 'transparent' : color,
                    backgroundImage: isTransparent
                      ? 'linear-gradient(45deg, #ddd 25%, transparent 25%), linear-gradient(-45deg, #ddd 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ddd 75%), linear-gradient(-45deg, transparent 75%, #ddd 75%)'
                      : undefined,
                    backgroundSize: isTransparent ? '8px 8px' : undefined,
                    backgroundPosition: isTransparent ? '0 0, 0 4px, 4px -4px, -4px 0' : undefined,
                  }}
                />
              );
            })}
            <div className="w-px h-5 bg-[#e7e7ee] dark:bg-[#343440] mx-0.5" />
            <button
              type="button"
              aria-label="More background colors"
              onClick={() => {
                setFillPickerOpen((v) => !v);
                setStrokePickerOpen(false);
              }}
              className="w-6 h-6 rounded-md border border-black/20 dark:border-white/25 cursor-pointer shrink-0"
              style={{
                backgroundColor:
                  currentBgColor === 'transparent' ? '#ffffff' : currentBgColor,
              }}
              title="Custom background color"
            />
          </div>
          {fillPickerOpen && (
            <div className="mt-2 p-2 rounded-lg bg-[#f8f8fc] dark:bg-[#1b1b20] border border-[#e7e7ee] dark:border-[#343440] grid grid-cols-5 gap-1.5">
              {EXTENDED_FILL_PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Pick background ${color}`}
                  onClick={() => {
                    onUpdateStyle({ backgroundColor: color });
                    setFillPickerOpen(false);
                  }}
                  className="w-6 h-6 rounded border border-black/15 dark:border-white/20 cursor-pointer hover:scale-110 transition-transform"
                  style={{
                    backgroundColor: color === 'transparent' ? '#ffffff' : color,
                  }}
                />
              ))}
              <input
                type="color"
                aria-label="Custom background hex color"
                value={currentBgColor.startsWith('#') ? currentBgColor : '#a5d8ff'}
                onChange={(e) => onUpdateStyle({ backgroundColor: e.target.value })}
                className="col-span-5 w-full h-7 rounded cursor-pointer border-0 bg-transparent mt-1"
              />
            </div>
          )}
        </div>
      )}

      {/* Fill Style */}
      {hasShape && currentBgColor !== 'transparent' && (
        <div>
          <SectionLabel>Fill</SectionLabel>
          <div className="grid grid-cols-3 gap-1.5">
            {(['hachure', 'cross-hatch', 'solid'] as FillStyle[]).map((style) => (
              <button
                key={style}
                type="button"
                aria-label={`Fill style ${style}`}
                aria-pressed={currentFillStyle === style}
                title={style}
                onClick={() => onUpdateStyle({ fillStyle: style })}
                className={`${btnBase} ${currentFillStyle === style ? btnActive : btnInactive}`}
              >
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none">
                  <rect
                    x="2.5"
                    y="2.5"
                    width="15"
                    height="15"
                    rx="2"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    fill={style === 'solid' ? 'currentColor' : 'none'}
                    fillOpacity={style === 'solid' ? 0.35 : 0}
                  />
                  {style === 'hachure' && (
                    <path
                      d="M4 10L10 4M4 16L16 4M10 16L16 10"
                      stroke="currentColor"
                      strokeWidth="1.3"
                    />
                  )}
                  {style === 'cross-hatch' && (
                    <path
                      d="M4 10L10 4M4 16L16 4M10 16L16 10M4 10L10 16M4 4L16 16M10 4L16 10"
                      stroke="currentColor"
                      strokeWidth="1.1"
                    />
                  )}
                </svg>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Stroke Width & Stroke Style */}
      {!hasText && (
        <>
          <div>
            <SectionLabel>Stroke width</SectionLabel>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { val: 1, label: 'Thin', h: 1.5 },
                { val: 2, label: 'Bold', h: 2.5 },
                { val: 4, label: 'Extra bold', h: 4 },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  aria-label={`Stroke width ${opt.label}`}
                  aria-pressed={currentStrokeWidth === opt.val}
                  title={opt.label}
                  onClick={() => onUpdateStyle({ strokeWidth: opt.val })}
                  className={`${btnBase} ${currentStrokeWidth === opt.val ? btnActive : btnInactive}`}
                >
                  <span
                    className="w-5 rounded-full bg-current"
                    style={{ height: `${opt.h}px` }}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <SectionLabel>Stroke style</SectionLabel>
            <div className="grid grid-cols-3 gap-1.5">
              {(['solid', 'dashed', 'dotted'] as StrokeStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  aria-label={`Stroke style ${style}`}
                  aria-pressed={currentStrokeStyle === style}
                  title={style}
                  onClick={() => onUpdateStyle({ strokeStyle: style })}
                  className={`${btnBase} ${currentStrokeStyle === style ? btnActive : btnInactive}`}
                >
                  <svg className="w-5 h-3" viewBox="0 0 24 6">
                    <line
                      x1="2"
                      y1="3"
                      x2="22"
                      y2="3"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeDasharray={
                        style === 'dashed'
                          ? '5 4'
                          : style === 'dotted'
                            ? '1.5 4'
                            : undefined
                      }
                    />
                  </svg>
                </button>
              ))}
            </div>
          </div>

          <div>
            <SectionLabel>Sloppiness</SectionLabel>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { val: 0, label: 'Architect', d: 'M2 10 L18 10' },
                { val: 1, label: 'Artist', d: 'M2 11 Q 6 8, 10 10 T 18 9' },
                { val: 2, label: 'Cartoonist', d: 'M2 12 Q 5 6, 9 11 T 18 8' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  aria-label={`Sloppiness ${opt.label}`}
                  aria-pressed={currentRoughness === opt.val}
                  title={opt.label}
                  onClick={() => onUpdateStyle({ roughness: opt.val })}
                  className={`${btnBase} ${currentRoughness === opt.val ? btnActive : btnInactive}`}
                >
                  <svg className="w-5 h-4" viewBox="0 0 20 18" fill="none">
                    <path
                      d={opt.d}
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Edges */}
      {hasEdgeOption && (
        <div>
          <SectionLabel>Edges</SectionLabel>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-label="Sharp edges"
              aria-pressed={!currentRoundness}
              onClick={() => onUpdateStyle({ roundness: null })}
              className={`${btnBase} ${!currentRoundness ? btnActive : btnInactive}`}
            >
              Sharp
            </button>
            <button
              type="button"
              aria-label="Rounded edges"
              aria-pressed={Boolean(currentRoundness)}
              onClick={() => onUpdateStyle({ roundness: { type: 3 } })}
              className={`${btnBase} ${currentRoundness ? btnActive : btnInactive}`}
            >
              Rounded
            </button>
          </div>
        </div>
      )}

      {/* Arrowheads */}
      {hasLinear && (
        <div>
          <SectionLabel>Arrowheads</SectionLabel>
          <div className="grid grid-cols-2 gap-1.5">
            <select
              aria-label="Start arrowhead"
              value={currentStartArrowhead ?? 'none'}
              onChange={(e) =>
                onUpdateStyle({
                  startArrowhead:
                    e.target.value === 'none' ? null : (e.target.value as Arrowhead),
                })
              }
              className="h-8 rounded-lg px-2 text-xs bg-[#f5f5f9] dark:bg-[#2c2c35] text-[#1b1b1f] dark:text-[#e3e3e8] border border-transparent focus:border-[#6965db] outline-none"
            >
              <option value="none">Start: None</option>
              <option value="arrow">Start: Arrow</option>
              <option value="triangle">Start: Triangle</option>
              <option value="bar">Start: Bar</option>
              <option value="dot">Start: Dot</option>
            </select>
            <select
              aria-label="End arrowhead"
              value={currentEndArrowhead ?? 'none'}
              onChange={(e) =>
                onUpdateStyle({
                  endArrowhead:
                    e.target.value === 'none' ? null : (e.target.value as Arrowhead),
                })
              }
              className="h-8 rounded-lg px-2 text-xs bg-[#f5f5f9] dark:bg-[#2c2c35] text-[#1b1b1f] dark:text-[#e3e3e8] border border-transparent focus:border-[#6965db] outline-none"
            >
              <option value="none">End: None</option>
              <option value="arrow">End: Arrow</option>
              <option value="triangle">End: Triangle</option>
              <option value="bar">End: Bar</option>
              <option value="dot">End: Dot</option>
            </select>
          </div>
        </div>
      )}

      {/* Text Options */}
      {hasText && (
        <>
          <div>
            <SectionLabel>Font family</SectionLabel>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 1 as FontFamilyId, label: 'Hand', cls: 'font-hand text-sm' },
                { id: 2 as FontFamilyId, label: 'Sans', cls: 'text-xs' },
                { id: 3 as FontFamilyId, label: 'Code', cls: 'font-code text-xs' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-label={`Font ${f.label}`}
                  aria-pressed={currentFontFamily === f.id}
                  onClick={() => onUpdateStyle({ fontFamily: f.id })}
                  className={`${btnBase} ${f.cls} ${currentFontFamily === f.id ? btnActive : btnInactive}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <SectionLabel>Font size</SectionLabel>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { val: 16, label: 'S' },
                { val: 20, label: 'M' },
                { val: 28, label: 'L' },
                { val: 36, label: 'XL' },
              ].map((s) => (
                <button
                  key={s.val}
                  type="button"
                  aria-label={`Font size ${s.label}`}
                  aria-pressed={currentFontSize === s.val}
                  onClick={() => onUpdateStyle({ fontSize: s.val })}
                  className={`${btnBase} ${currentFontSize === s.val ? btnActive : btnInactive}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <SectionLabel>Text align</SectionLabel>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { val: 'left', icon: <AlignLeft className="w-3.5 h-3.5" /> },
                  { val: 'center', icon: <AlignCenter className="w-3.5 h-3.5" /> },
                  { val: 'right', icon: <AlignRight className="w-3.5 h-3.5" /> },
                ] as { val: TextAlign; icon: React.ReactNode }[]
              ).map((a) => (
                <button
                  key={a.val}
                  type="button"
                  aria-label={`Align ${a.val}`}
                  aria-pressed={currentTextAlign === a.val}
                  onClick={() => onUpdateStyle({ textAlign: a.val })}
                  className={`${btnBase} ${currentTextAlign === a.val ? btnActive : btnInactive}`}
                >
                  {a.icon}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Opacity */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <SectionLabel>Opacity</SectionLabel>
          <span className="text-[11px] font-mono tabular-nums text-[#5c5c6a] dark:text-[#a2a2b3]">
            {currentOpacity}
          </span>
        </div>
        <input
          type="range"
          min={10}
          max={100}
          step={5}
          aria-label="Opacity"
          value={currentOpacity}
          onChange={(e) => onUpdateStyle({ opacity: Number(e.target.value) })}
          className="w-full accent-[#6965db] cursor-pointer h-1.5"
        />
      </div>

      {/* Layers & Actions (when elements selected) */}
      {hasSelection && (
        <>
          <div>
            <SectionLabel>Layers</SectionLabel>
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                aria-label="Send to back"
                title="Send to back"
                onClick={() => onReorder('back')}
                className={`${btnBase} ${btnInactive}`}
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Send backward"
                title="Send backward"
                onClick={() => onReorder('backward')}
                className={`${btnBase} ${btnInactive}`}
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Bring forward"
                title="Bring forward"
                onClick={() => onReorder('forward')}
                className={`${btnBase} ${btnInactive}`}
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Bring to front"
                title="Bring to front"
                onClick={() => onReorder('front')}
                className={`${btnBase} ${btnInactive}`}
              >
                <ArrowUpToLine className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <SectionLabel>Actions</SectionLabel>
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                aria-label="Duplicate selection"
                title="Duplicate — Ctrl+D"
                onClick={onDuplicate}
                className={`${btnBase} ${btnInactive}`}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Delete selection"
                title="Delete — Del"
                onClick={onDelete}
                className={`${btnBase} ${btnInactive} hover:text-red-600 dark:hover:text-red-400`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              {(canGroup || hasGroup) && (
                <button
                  type="button"
                  aria-label={hasGroup ? 'Ungroup elements' : 'Group elements'}
                  title={hasGroup ? 'Ungroup — Ctrl+Shift+G' : 'Group — Ctrl+G'}
                  onClick={onToggleGroup}
                  className={`${btnBase} ${btnInactive}`}
                >
                  {hasGroup ? <Ungroup className="w-3.5 h-3.5" /> : <Group className="w-3.5 h-3.5" />}
                </button>
              )}
              <button
                type="button"
                aria-label={anyLocked ? 'Unlock selection' : 'Lock selection'}
                title={anyLocked ? 'Unlock' : 'Lock'}
                onClick={onToggleLockElements}
                className={`${btnBase} ${anyLocked ? btnActive : btnInactive}`}
              >
                {anyLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </>
      )}
    </aside>
  );
};
