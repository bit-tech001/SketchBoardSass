import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  CreditCard,
  FolderKanban,
  LayoutTemplate,
  LogOut,
  Menu,
  PenTool,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BillingCycle,
  BoardCategory,
  CloudBoard,
  PlanTier,
  UserProfileRecord,
} from '../lib/boards';
import { buildSampleDiagram } from '../data/library';
import type { ExcalidrawElement } from '../types/excalidraw';
import { createElement, DEFAULT_TOOL_STYLE } from '../utils/elements';
import { renderElementsToOffscreenCanvas } from '../utils/renderer';

interface WorkspaceDashboardProps {
  userProfile: UserProfileRecord;
  boards: CloudBoard[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onCreateBoard: (
    title: string,
    category: BoardCategory,
    initialElements?: ExcalidrawElement[]
  ) => Promise<void>;
  onOpenBoard: (board: CloudBoard) => void;
  onRenameBoard: (boardId: string, newTitle: string) => Promise<void>;
  onToggleStar: (boardId: string, starred: boolean) => Promise<void>;
  onDuplicateBoard: (board: CloudBoard) => Promise<void>;
  onDeleteBoard: (boardId: string) => Promise<void>;
  onChangePlan: (plan: PlanTier, billingCycle: BillingCycle) => Promise<void>;
  onOpenLocalCanvas: () => void;
  onBackToLanding: () => void;
  onSignOut: () => void;
}

type DashboardTab = 'all' | 'starred' | 'templates' | 'billing';

const BoardThumbnail: React.FC<{ board: CloudBoard }> = ({ board }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const dest = canvasRef.current;
    if (!dest) return;
    const ctx = dest.getContext('2d');
    if (!ctx) return;
    dest.width = 420;
    dest.height = 240;

    if (board.elements.length === 0) {
      ctx.fillStyle = board.appState.theme === 'dark' ? '#18181f' : '#fafafe';
      ctx.fillRect(0, 0, 420, 240);
      return;
    }

    const offscreen = renderElementsToOffscreenCanvas(board.elements, {
      backgroundColor: board.appState.canvasBackgroundColor || '#ffffff',
      theme: board.appState.theme || 'light',
      padding: 20,
      scale: 1,
    });

    ctx.fillStyle =
      board.appState.theme === 'dark' ? '#121212' : board.appState.canvasBackgroundColor || '#ffffff';
    ctx.fillRect(0, 0, 420, 240);

    const scale = Math.min(390 / offscreen.width, 210 / offscreen.height, 1.5);
    const dw = offscreen.width * scale;
    const dh = offscreen.height * scale;
    ctx.drawImage(offscreen, (420 - dw) / 2, (240 - dh) / 2, dw, dh);
  }, [board.elements, board.appState]);

  if (board.elements.length === 0) {
    return (
      <div className="w-full h-36 bg-[#fafafe] border-b border-[#e7e7ee] flex items-center justify-center text-xs text-[#868694]">
        Empty canvas
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-36 object-cover border-b border-[#e7e7ee] block"
    />
  );
};

function formatRelativeTime(ms: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ms).toLocaleDateString();
}

function buildWireframeTemplate(): ExcalidrawElement[] {
  return [
    createElement('rectangle', 80, 70, { ...DEFAULT_TOOL_STYLE, backgroundColor: '#f8f9fa', fillStyle: 'solid' }, { width: 520, height: 340 }),
    createElement('line', 80, 118, DEFAULT_TOOL_STYLE, { points: [[0, 0], [520, 0]], width: 520, height: 0 }),
    createElement('text', 104, 84, { ...DEFAULT_TOOL_STYLE, fontSize: 18, fontFamily: 2 }, { text: 'Dashboard Wireframe', width: 180, height: 24 }),
    createElement('rectangle', 105, 140, { ...DEFAULT_TOOL_STYLE, strokeColor: '#1971c2', backgroundColor: '#a5d8ff', fillStyle: 'hachure' }, { width: 130, height: 240 }),
    createElement('rectangle', 255, 140, { ...DEFAULT_TOOL_STYLE, strokeColor: '#2f9e44', backgroundColor: '#b2f2bb', fillStyle: 'hachure' }, { width: 320, height: 105 }),
    createElement('rectangle', 255, 265, { ...DEFAULT_TOOL_STYLE, strokeColor: '#f08c00', backgroundColor: '#ffec99', fillStyle: 'hachure' }, { width: 320, height: 115 }),
  ];
}

export const WorkspaceDashboard: React.FC<WorkspaceDashboardProps> = ({
  userProfile,
  boards,
  loading,
  error,
  onRefresh,
  onCreateBoard,
  onOpenBoard,
  onRenameBoard,
  onToggleStar,
  onDuplicateBoard,
  onDeleteBoard,
  onChangePlan,
  onOpenLocalCanvas,
  onBackToLanding,
  onSignOut,
}) => {
  const [tab, setTab] = useState<DashboardTab>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | BoardCategory>('All');
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<BoardCategory>('Architecture');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingBoardId, setEditingBoardId] = useState<string | null>(null);
  const [editingTitleVal, setEditingTitleVal] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const filteredBoards = useMemo(() => {
    return boards.filter((b) => {
      if (tab === 'starred' && !b.starred) return false;
      if (categoryFilter !== 'All' && b.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!b.title.toLowerCase().includes(q) && !b.category.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [boards, tab, categoryFilter, search]);

  const freeLimitReached = userProfile.plan === 'free' && boards.length >= 3;

  const handleSubmitNewBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || creating) return;
    setCreating(true);
    try {
      await onCreateBoard(newTitle.trim(), newCategory);
      setNewTitle('');
      setCreateModalOpen(false);
    } finally {
      setCreating(false);
    }
  };

  const navItems: { id: DashboardTab; label: string; icon: React.ReactNode }[] = [
    { id: 'all', label: 'All Boards', icon: <FolderKanban className="w-4 h-4" /> },
    { id: 'starred', label: 'Starred', icon: <Star className="w-4 h-4" /> },
    { id: 'templates', label: 'Templates', icon: <LayoutTemplate className="w-4 h-4" /> },
    { id: 'billing', label: 'Plan & Billing', icon: <CreditCard className="w-4 h-4" /> },
  ];

  const breadcrumbLabel =
    tab === 'all'
      ? 'All Boards'
      : tab === 'starred'
        ? 'Starred'
        : tab === 'templates'
          ? 'Templates'
          : 'Plan & Billing';

  return (
    <div
      data-testid="workspace-dashboard"
      className="min-h-screen bg-[#f8f9fb] text-[#1b1b1f] flex"
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[248px] shrink-0 bg-white border-r border-[#e7e7ee] flex-col justify-between p-4">
        <div className="space-y-6">
          <div className="px-2 pt-1 flex items-center justify-between">
            <button
              type="button"
              onClick={onBackToLanding}
              className="font-display text-lg font-bold tracking-tight text-[#1b1b1f] hover:text-[#6965db] transition-colors cursor-pointer"
            >
              SketchBoard
            </button>
          </div>

          <nav aria-label="Workspace sections" className="space-y-1">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#e0dfff] text-[#4b46b5]'
                      : 'text-[#525260] hover:bg-[#f4f4f8] hover:text-[#1b1b1f]'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-[#e7e7ee]">
            <button
              type="button"
              onClick={onOpenLocalCanvas}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#525260] hover:bg-[#f4f4f8] hover:text-[#1b1b1f] transition-colors cursor-pointer"
            >
              <PenTool className="w-4 h-4 text-[#6965db]" />
              Free Scratchpad
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-[#e7e7ee] space-y-3">
          <div className="px-2 space-y-0.5">
            <div className="text-xs font-semibold text-[#1b1b1f] truncate">
              {userProfile.displayName}
            </div>
            <div className="text-[11px] text-[#6e6e7c] truncate">
              {userProfile.email}
            </div>
            <div className="text-[11px] font-medium text-[#6965db] capitalize pt-0.5">
              {userProfile.plan} plan · {boards.length} boards
            </div>
          </div>
          <button
            type="button"
            data-testid="signout-btn"
            onClick={onSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#525260] hover:bg-[#f4f4f8] hover:text-[#1b1b1f] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full p-4 flex flex-col justify-between z-10">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-bold">SketchBoard</span>
                <button
                  type="button"
                  aria-label="Close navigation"
                  onClick={() => setMobileNavOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-[#f4f4f8] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium cursor-pointer ${
                      tab === item.id
                        ? 'bg-[#e0dfff] text-[#4b46b5]'
                        : 'text-[#525260]'
                    }`}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#525260] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Workspace Header */}
        <header className="h-16 bg-white border-b border-[#e7e7ee] px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open workspace menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-[#f4f4f8] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm font-medium text-[#6e6e7c] truncate">
              Workspace <span className="mx-1.5">/</span>{' '}
              <span className="text-[#1b1b1f] font-semibold">{breadcrumbLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              data-testid="new-board-btn"
              onClick={() => {
                if (freeLimitReached) {
                  setTab('billing');
                } else {
                  setCreateModalOpen(true);
                }
              }}
              className="px-4 py-2 rounded-xl bg-[#6965db] hover:bg-[#5753d0] text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {freeLimitReached ? 'Upgrade for more boards' : 'New board'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-6xl w-full mx-auto space-y-6">
          {error && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-4 text-sm text-red-700"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={onRefresh}
                className="px-3 py-1 rounded-lg bg-white border border-red-200 text-xs font-medium cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {(tab === 'all' || tab === 'starred') && (
            <>
              {/* Search & Filter Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative max-w-xs w-full">
                  <Search className="w-4 h-4 text-[#868694] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    aria-label="Search boards"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search boards..."
                    className="w-full h-9 pl-9 pr-3 rounded-xl bg-white border border-[#e7e7ee] text-sm text-[#1b1b1f] placeholder:text-[#868694] focus:border-[#6965db] outline-none"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#efeff5] overflow-x-auto">
                  {(['All', 'Architecture', 'Wireframe', 'Flowchart', 'General'] as const).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          categoryFilter === cat
                            ? 'bg-white text-[#1b1b1f] shadow-xs'
                            : 'text-[#5c5c6a] hover:text-[#1b1b1f]'
                        }`}
                      >
                        {cat}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Loading Skeleton */}
              {loading && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="rounded-2xl border border-[#e7e7ee] bg-white overflow-hidden animate-pulse"
                    >
                      <div className="h-36 bg-[#f0f0f6]" />
                      <div className="p-4 space-y-2">
                        <div className="h-4 w-2/3 bg-[#ececf3] rounded" />
                        <div className="h-3 w-1/2 bg-[#f3f3f8] rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Empty State */}
              {!loading && filteredBoards.length === 0 && (
                <div className="rounded-2xl border border-[#e7e7ee] bg-white p-12 text-center space-y-4">
                  <div className="space-y-1.5">
                    <h2 className="font-display text-lg font-semibold text-[#1b1b1f]">
                      {boards.length === 0
                        ? 'Your cloud workspace is empty'
                        : 'No matching boards found'}
                    </h2>
                    <p className="text-sm text-[#5c5c6a] max-w-md mx-auto">
                      {boards.length === 0
                        ? 'Create a blank board or start with a sample system architecture diagram.'
                        : 'Try clearing your search or switching category filters.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setCreateModalOpen(true)}
                      className="px-4 py-2 rounded-xl bg-[#6965db] hover:bg-[#5753d0] text-white text-sm font-medium cursor-pointer"
                    >
                      Create first board
                    </button>
                    {boards.length === 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onCreateBoard(
                            'Request Routing Sketch',
                            'Architecture',
                            buildSampleDiagram()
                          )
                        }
                        className="px-4 py-2 rounded-xl border border-[#e7e7ee] hover:bg-[#f5f5f9] text-sm font-medium text-[#1b1b1f] cursor-pointer"
                      >
                        Create from sample architecture
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Populated Grid */}
              {!loading && filteredBoards.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredBoards.map((board) => (
                    <article
                      key={board.id}
                      className="rounded-2xl border border-[#e7e7ee] bg-white overflow-hidden hover:border-[#6965db]/60 transition-colors flex flex-col justify-between"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenBoard(board)}
                        className="text-left cursor-pointer w-full block"
                      >
                        <BoardThumbnail board={board} />
                      </button>

                      <div className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          {editingBoardId === board.id ? (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                if (editingTitleVal.trim()) {
                                  await onRenameBoard(board.id, editingTitleVal.trim());
                                }
                                setEditingBoardId(null);
                              }}
                              className="flex-1"
                            >
                              <input
                                type="text"
                                autoFocus
                                value={editingTitleVal}
                                onChange={(e) => setEditingTitleVal(e.target.value)}
                                onBlur={async () => {
                                  if (editingTitleVal.trim()) {
                                    await onRenameBoard(board.id, editingTitleVal.trim());
                                  }
                                  setEditingBoardId(null);
                                }}
                                className="w-full px-2 py-0.5 rounded border border-[#6965db] text-sm font-semibold outline-none"
                              />
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBoardId(board.id);
                                setEditingTitleVal(board.title);
                              }}
                              title="Click to rename"
                              className="text-left font-semibold text-sm text-[#1b1b1f] hover:text-[#6965db] truncate cursor-pointer"
                            >
                              {board.title}
                            </button>
                          )}

                          <button
                            type="button"
                            aria-label={board.starred ? `Unstar ${board.title}` : `Star ${board.title}`}
                            onClick={() => onToggleStar(board.id, !board.starred)}
                            className={`p-1 rounded-lg cursor-pointer transition-colors shrink-0 ${
                              board.starred
                                ? 'text-amber-500'
                                : 'text-[#9e9eae] hover:text-[#1b1b1f]'
                            }`}
                          >
                            <Star
                              className="w-4 h-4"
                              fill={board.starred ? 'currentColor' : 'none'}
                            />
                          </button>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-[#6e6e7c]">
                          <span>{board.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {board.elementCount} items
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeTime(board.updatedAtMs)}</span>
                        </div>

                        {confirmDeleteId === board.id ? (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteBoard(board.id);
                                setConfirmDeleteId(null);
                              }}
                              className="flex-1 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="flex-1 py-1.5 rounded-lg border border-[#e7e7ee] text-xs font-medium cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between pt-1">
                            <button
                              type="button"
                              onClick={() => onOpenBoard(board)}
                              className="px-3 py-1.5 rounded-lg bg-[#f1f0ff] hover:bg-[#e0dfff] text-[#4b46b5] text-xs font-medium cursor-pointer transition-colors"
                            >
                              Open board
                            </button>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                aria-label={`Duplicate ${board.title}`}
                                title="Duplicate"
                                disabled={freeLimitReached}
                                onClick={() => onDuplicateBoard(board)}
                                className="p-1.5 rounded-lg text-[#6e6e7c] hover:text-[#1b1b1f] hover:bg-[#f4f4f8] disabled:opacity-40 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${board.title}`}
                                title="Delete"
                                onClick={() => setConfirmDeleteId(board.id)}
                                className="p-1.5 rounded-lg text-[#6e6e7c] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Templates Tab */}
          {tab === 'templates' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                {
                  title: 'Blank Canvas',
                  cat: 'General' as BoardCategory,
                  desc: 'Start fresh on an open infinite canvas.',
                  elements: [] as ExcalidrawElement[],
                },
                {
                  title: 'System Architecture Flow',
                  cat: 'Architecture' as BoardCategory,
                  desc: 'Client, Auth gateway, API service, and cache datastore.',
                  elements: buildSampleDiagram(),
                },
                {
                  title: 'SaaS Dashboard Wireframe',
                  cat: 'Wireframe' as BoardCategory,
                  desc: 'Low-fidelity browser frame with sidebar and content panels.',
                  elements: buildWireframeTemplate(),
                },
              ].map((tpl) => (
                <div
                  key={tpl.title}
                  className="rounded-2xl border border-[#e7e7ee] bg-white p-6 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-1.5">
                    <div className="text-xs text-[#6965db] font-medium">{tpl.cat}</div>
                    <h3 className="font-display text-base font-semibold text-[#1b1b1f]">
                      {tpl.title}
                    </h3>
                    <p className="text-sm text-[#525260]">{tpl.desc}</p>
                  </div>
                  <button
                    type="button"
                    disabled={freeLimitReached}
                    onClick={() => onCreateBoard(tpl.title, tpl.cat, tpl.elements)}
                    className="w-full py-2 px-4 rounded-xl bg-[#6965db] hover:bg-[#5753d0] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    {freeLimitReached ? 'Plan limit reached' : 'Use template'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Plan & Billing Tab */}
          {tab === 'billing' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#e7e7ee] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs text-[#6e6e7c]">Current subscription</div>
                  <div className="font-display text-xl font-bold capitalize text-[#1b1b1f]">
                    {userProfile.plan} Workspace ({userProfile.billingCycle})
                  </div>
                  <div className="text-xs text-[#525260] font-mono tabular-nums">
                    {boards.length} / {userProfile.plan === 'free' ? '3' : 'Unlimited'} cloud
                    boards used
                  </div>
                </div>
                <div className="inline-flex items-center p-1 rounded-xl bg-[#f0f0f6]">
                  {(['monthly', 'annual'] as const).map((cycle) => (
                    <button
                      key={cycle}
                      type="button"
                      onClick={() => onChangePlan(userProfile.plan, cycle)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                        userProfile.billingCycle === cycle
                          ? 'bg-white text-[#1b1b1f] shadow-xs'
                          : 'text-[#5c5c6a]'
                      }`}
                    >
                      {cycle}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {(
                  [
                    {
                      id: 'free' as PlanTier,
                      name: 'Starter',
                      price: '$0',
                      limit: 'Up to 3 cloud boards',
                    },
                    {
                      id: 'pro' as PlanTier,
                      name: 'Pro Workspace',
                      price: userProfile.billingCycle === 'annual' ? '$9/mo' : '$12/mo',
                      limit: 'Unlimited cloud boards & 3x export',
                    },
                    {
                      id: 'team' as PlanTier,
                      name: 'Team Studio',
                      price: userProfile.billingCycle === 'annual' ? '$22/mo' : '$28/mo',
                      limit: 'Unlimited boards & shared kits',
                    },
                  ]
                ).map((tier) => {
                  const isCurrent = userProfile.plan === tier.id;
                  return (
                    <div
                      key={tier.id}
                      className={`rounded-2xl border bg-white p-6 flex flex-col justify-between space-y-5 ${
                        isCurrent ? 'border-2 border-[#6965db]' : 'border-[#e7e7ee]'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <h3 className="font-display text-base font-semibold text-[#1b1b1f]">
                          {tier.name}
                        </h3>
                        <div className="text-2xl font-bold font-mono tabular-nums">
                          {tier.price}
                        </div>
                        <p className="text-xs text-[#525260]">{tier.limit}</p>
                      </div>
                      <button
                        type="button"
                        disabled={isCurrent}
                        onClick={() => onChangePlan(tier.id, userProfile.billingCycle)}
                        className={`w-full py-2 px-4 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                          isCurrent
                            ? 'bg-[#e0dfff] text-[#4b46b5] cursor-default'
                            : 'bg-[#1b1b1f] hover:bg-[#32323a] text-white'
                        }`}
                      >
                        {isCurrent ? 'Current plan' : `Switch to ${tier.name}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Create New Board Modal */}
      {createModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create new board"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !creating) setCreateModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSubmitNewBoard}
            className="w-full max-w-md rounded-2xl bg-white border border-[#e7e7ee] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#1b1b1f]">
                New cloud board
              </h2>
              <button
                type="button"
                aria-label="Close create board dialog"
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#f4f4f8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="board-title-input"
                className="block text-xs font-medium text-[#525260]"
              >
                Board title
              </label>
              <input
                id="board-title-input"
                type="text"
                required
                autoFocus
                maxLength={120}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Payment Gateway Architecture"
                className="w-full h-10 px-3 rounded-xl border border-[#e7e7ee] text-sm focus:border-[#6965db] outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="board-category-select"
                className="block text-xs font-medium text-[#525260]"
              >
                Category
              </label>
              <select
                id="board-category-select"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as BoardCategory)}
                className="w-full h-10 px-3 rounded-xl border border-[#e7e7ee] text-sm bg-white focus:border-[#6965db] outline-none"
              >
                <option value="Architecture">Architecture</option>
                <option value="Wireframe">Wireframe</option>
                <option value="Flowchart">Flowchart</option>
                <option value="General">General</option>
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#e7e7ee] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating || !newTitle.trim()}
                className="px-4 py-2 rounded-xl bg-[#6965db] hover:bg-[#5753d0] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {creating ? 'Creating...' : 'Create board'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
