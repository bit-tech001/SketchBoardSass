import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowLeft } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BottomBar } from './components/BottomBar';
import { CanvasMenu } from './components/CanvasMenu';
import { ContextMenu } from './components/ContextMenu';
import { ExportModal } from './components/ExportModal';
import { LandingPage } from './components/LandingPage';
import { LibraryDrawer } from './components/LibraryDrawer';
import { PropertiesPanel } from './components/PropertiesPanel';
import { ShortcutsModal } from './components/ShortcutsModal';
import { TopToolbar } from './components/TopToolbar';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import { WhiteboardCanvas } from './components/WhiteboardCanvas';
import { WorkspaceDashboard } from './components/WorkspaceDashboard';
import { BUILTIN_LIBRARY_ITEMS, buildSampleDiagram } from './data/library';
import {
  type BillingCycle,
  type BoardCategory,
  type CloudBoard,
  createCloudBoard,
  deleteCloudBoard,
  ensureUserProfile,
  listUserBoards,
  type PlanTier,
  saveCloudBoardContent,
  updateCloudBoardMeta,
  updateUserPlan,
  type UserProfileRecord,
} from './lib/boards';
import { auth, logOut } from './lib/firebase';
import type {
  AppPreferences,
  ExcalidrawElement,
  LibraryItem,
  ToolDefaults,
  ToolType,
  ViewportState,
} from './types/excalidraw';
import {
  cloneElements,
  createElement,
  DEFAULT_TOOL_STYLE,
  duplicateElements,
  estimateTextMetrics,
  generateId,
  groupSelectedElements,
  randomSeed,
  reorderElements,
  ungroupSelectedElements,
} from './utils/elements';
import { parseExcalidrawFile, serializeExcalidrawFile } from './utils/export';
import { getCommonBounds } from './utils/geometry';
import {
  createHistoryState,
  type HistoryState,
  pushHistory,
  redoHistory,
  undoHistory,
} from './utils/history';

const STORAGE_SCENE_KEY = 'sketchboard_scene_v1';
const STORAGE_PREFS_KEY = 'sketchboard_prefs_v1';
const STORAGE_LIB_KEY = 'sketchboard_library_v1';

const DEFAULT_PREFS: AppPreferences = {
  theme: 'light',
  canvasBackgroundColor: '#ffffff',
  gridMode: false,
  snapToObjects: true,
  zenMode: false,
  toolLocked: false,
};

type AppView = 'landing' | 'dashboard' | 'editor';

function getInitialView(): AppView {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return 'editor';
    }
  }
  return 'landing';
}

function loadInitialScene(): ExcalidrawElement[] {
  try {
    const raw = localStorage.getItem(STORAGE_SCENE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ExcalidrawElement[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialPrefs(): AppPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<AppPreferences>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

function loadCustomLibrary(): LibraryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_LIB_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LibraryItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<AppView>(getInitialView);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [boards, setBoards] = useState<CloudBoard[]>([]);
  const [boardsLoading, setBoardsLoading] = useState(false);
  const [boardsError, setBoardsError] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<PlanTier>('free');
  const [pendingBilling, setPendingBilling] = useState<BillingCycle>('monthly');

  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [activeBoardTitle, setActiveBoardTitle] = useState<string>('Untitled Board');
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const [history, setHistory] = useState<HistoryState>(() =>
    createHistoryState(loadInitialScene())
  );
  const [liveElements, setLiveElements] = useState<ExcalidrawElement[]>(
    () => history.present
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeTool, setActiveTool] = useState<ToolType>('selection');
  const [toolDefaults, setToolDefaults] = useState<ToolDefaults>(DEFAULT_TOOL_STYLE);
  const [viewport, setViewport] = useState<ViewportState>({
    scrollX: 0,
    scrollY: 0,
    zoom: 1,
  });
  const [preferences, setPreferences] = useState<AppPreferences>(loadInitialPrefs);
  const [customLibrary, setCustomLibrary] = useState<LibraryItem[]>(loadCustomLibrary);
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);

  const [exportOpen, setExportOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  const clipboardRef = useRef<ExcalidrawElement[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const skipNextCloudSaveRef = useRef(false);

  const refreshCloudWorkspace = useCallback(
    async (user: User, planOverride?: PlanTier, billingOverride?: BillingCycle) => {
      setBoardsLoading(true);
      setBoardsError(null);
      try {
        const profile = await ensureUserProfile(
          user,
          planOverride || 'free',
          billingOverride || 'monthly'
        );
        setUserProfile(profile);
        const list = await listUserBoards(user.uid);
        setBoards(list);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to load workspace boards.';
        setBoardsError(msg.startsWith('{') ? 'Could not connect to cloud workspace.' : msg);
      } finally {
        setBoardsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void refreshCloudWorkspace(user, pendingPlan, pendingBilling);
      } else {
        setUserProfile(null);
        setBoards([]);
        setActiveBoardId(null);
      }
    });
    return unsub;
  }, [refreshCloudWorkspace, pendingPlan, pendingBilling]);

  // Sync dark class on html element ONLY in editor view
  useEffect(() => {
    const root = document.documentElement;
    if (view === 'editor' && preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [view, preferences.theme]);

  // Persist local scratchpad scene when NOT editing a cloud board
  useEffect(() => {
    if (activeBoardId !== null) return;
    try {
      localStorage.setItem(
        STORAGE_SCENE_KEY,
        JSON.stringify(history.present.filter((e) => !e.isDeleted))
      );
    } catch {
      // ignore quota errors
    }
  }, [history.present, activeBoardId]);

  // Debounced cloud auto-save when editing a cloud board
  useEffect(() => {
    if (!activeBoardId || !firebaseUser) return;
    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }

    setCloudSyncStatus('saving');
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    const elementsSnapshot = history.present.filter((e) => !e.isDeleted);
    const appStateSnapshot = {
      canvasBackgroundColor: preferences.canvasBackgroundColor,
      gridMode: preferences.gridMode,
      theme: preferences.theme,
    };
    const targetBoardId = activeBoardId;

    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await saveCloudBoardContent(targetBoardId, elementsSnapshot, appStateSnapshot);
        setBoards((prev) =>
          prev.map((b) =>
            b.id === targetBoardId
              ? {
                  ...b,
                  elements: elementsSnapshot,
                  elementCount: elementsSnapshot.length,
                  appState: appStateSnapshot,
                  updatedAtMs: Date.now(),
                }
              : b
          )
        );
        setCloudSyncStatus('saved');
      } catch {
        setCloudSyncStatus('error');
      }
    }, 1200);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [
    activeBoardId,
    firebaseUser,
    history.present,
    preferences.canvasBackgroundColor,
    preferences.gridMode,
    preferences.theme,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(preferences));
    } catch {
      // ignore
    }
  }, [preferences]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LIB_KEY, JSON.stringify(customLibrary));
    } catch {
      // ignore
    }
  }, [customLibrary]);

  const openLocalScratchpad = useCallback(() => {
    setActiveBoardId(null);
    setCloudSyncStatus('idle');
    const localEls = loadInitialScene();
    setHistory(createHistoryState(localEls));
    setLiveElements(localEls);
    setSelectedIds(new Set());
    setViewport({ scrollX: 0, scrollY: 0, zoom: 1 });
    setWelcomeDismissed(localEls.length > 0);
    setView('editor');
  }, []);

  const openCloudBoard = useCallback((board: CloudBoard) => {
    skipNextCloudSaveRef.current = true;
    setActiveBoardId(board.id);
    setActiveBoardTitle(board.title);
    setCloudSyncStatus('saved');
    setHistory(createHistoryState(board.elements));
    setLiveElements(board.elements);
    setSelectedIds(new Set());
    setPreferences((p) => ({
      ...p,
      canvasBackgroundColor: board.appState.canvasBackgroundColor || '#ffffff',
      gridMode: board.appState.gridMode,
      theme: board.appState.theme || 'light',
    }));
    setViewport({ scrollX: 0, scrollY: 0, zoom: 1 });
    setWelcomeDismissed(board.elements.length > 0);
    setView('editor');
  }, []);

  const commitElements = useCallback((nextElements: ExcalidrawElement[]) => {
    const cleaned = nextElements.filter((e) => !e.isDeleted);
    setLiveElements(cleaned);
    setHistory((prev) => pushHistory(prev, cleaned));
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      const next = undoHistory(prev);
      setLiveElements(next.present);
      setSelectedIds(new Set());
      return next;
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      const next = redoHistory(prev);
      setLiveElements(next.present);
      setSelectedIds(new Set());
      return next;
    });
  }, []);

  const handleUpdateStyle = useCallback(
    (patch: Partial<ToolDefaults>) => {
      setToolDefaults((prev) => ({ ...prev, ...patch }));
      if (selectedIds.size === 0) return;

      const updated = liveElements.map((el) => {
        if (!selectedIds.has(el.id)) return el;
        const next = { ...el, ...patch, version: el.version + 1 } as ExcalidrawElement;
        if (next.type === 'text') {
          const m = estimateTextMetrics(
            next.text,
            next.fontSize,
            next.fontFamily,
            next.lineHeight
          );
          next.width = m.width;
          next.height = m.height;
        }
        return next;
      });
      commitElements(updated);
    },
    [selectedIds, liveElements, commitElements]
  );

  const handleDuplicate = useCallback(() => {
    if (selectedIds.size === 0) return;
    const { nextElements, newIds } = duplicateElements(liveElements, selectedIds, 24);
    commitElements(nextElements);
    setSelectedIds(new Set(newIds));
  }, [selectedIds, liveElements, commitElements]);

  const handleDelete = useCallback(() => {
    if (selectedIds.size === 0) return;
    const next = liveElements.filter((el) => !selectedIds.has(el.id));
    commitElements(next);
    setSelectedIds(new Set());
  }, [selectedIds, liveElements, commitElements]);

  const handleCopy = useCallback(() => {
    if (selectedIds.size === 0) return;
    clipboardRef.current = cloneElements(
      liveElements.filter((el) => selectedIds.has(el.id))
    );
  }, [selectedIds, liveElements]);

  const handlePaste = useCallback(() => {
    if (clipboardRef.current.length === 0) return;
    const { nextElements, newIds } = duplicateElements(
      [...liveElements, ...clipboardRef.current.map((e) => ({ ...e }))],
      new Set(clipboardRef.current.map((e) => e.id)),
      28
    );
    const copies = nextElements.slice(liveElements.length + clipboardRef.current.length);
    commitElements([...liveElements, ...copies]);
    setSelectedIds(new Set(newIds));
  }, [liveElements, commitElements]);

  const handleReorder = useCallback(
    (dir: 'front' | 'back' | 'forward' | 'backward') => {
      const next = reorderElements(liveElements, selectedIds, dir);
      commitElements(next);
    },
    [liveElements, selectedIds, commitElements]
  );

  const handleToggleGroup = useCallback(() => {
    const selected = liveElements.filter((e) => selectedIds.has(e.id));
    const hasGroup = selected.some((e) => e.groupIds.length > 0);
    const next = hasGroup
      ? ungroupSelectedElements(liveElements, selectedIds)
      : groupSelectedElements(liveElements, selectedIds);
    commitElements(next);
  }, [liveElements, selectedIds, commitElements]);

  const handleToggleLockElements = useCallback(() => {
    const selected = liveElements.filter((e) => selectedIds.has(e.id));
    const anyLocked = selected.some((e) => e.locked);
    const next = liveElements.map((el) =>
      selectedIds.has(el.id) ? { ...el, locked: !anyLocked } : el
    );
    commitElements(next);
  }, [liveElements, selectedIds, commitElements]);

  const handleSaveFile = useCallback(() => {
    const json = serializeExcalidrawFile(
      liveElements,
      preferences.canvasBackgroundColor,
      preferences.gridMode
    );
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBoardId ? activeBoardTitle.toLowerCase().replace(/\s+/g, '-') : 'drawing'}.excalidraw`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [liveElements, preferences.canvasBackgroundColor, preferences.gridMode, activeBoardId, activeBoardTitle]);

  const insertImageDataUrl = useCallback(
    (dataUrl: string) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 420;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(40, Math.round(img.naturalWidth * scale));
        const h = Math.max(40, Math.round(img.naturalHeight * scale));
        const cx = window.innerWidth / 2 / viewport.zoom - viewport.scrollX - w / 2;
        const cy = window.innerHeight / 2 / viewport.zoom - viewport.scrollY - h / 2;
        const created = createElement('image', cx, cy, toolDefaults, {
          width: w,
          height: h,
          dataUrl,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        });
        commitElements([...liveElements, created]);
        setSelectedIds(new Set([created.id]));
        setActiveTool('selection');
        setWelcomeDismissed(true);
      };
      img.src = dataUrl;
    },
    [viewport, toolDefaults, liveElements, commitElements]
  );

  const handleInsertLibraryItem = useCallback(
    (item: LibraryItem) => {
      const b = getCommonBounds(item.elements);
      const centerX = window.innerWidth / 2 / viewport.zoom - viewport.scrollX;
      const centerY = window.innerHeight / 2 / viewport.zoom - viewport.scrollY;
      const dx = b ? centerX - b.cx : centerX;
      const dy = b ? centerY - b.cy : centerY;
      const groupId = generateId();

      const clones = cloneElements(item.elements).map((el) => ({
        ...el,
        id: generateId(),
        seed: randomSeed(),
        x: el.x + dx,
        y: el.y + dy,
        groupIds: [...el.groupIds, groupId],
      }));
      commitElements([...liveElements, ...clones]);
      setSelectedIds(new Set(clones.map((c) => c.id)));
      setActiveTool('selection');
      setWelcomeDismissed(true);
    },
    [viewport, liveElements, commitElements]
  );

  const handleAddSelectionToLibrary = useCallback(() => {
    const selected = liveElements.filter((e) => selectedIds.has(e.id));
    if (selected.length === 0) return;
    const b = getCommonBounds(selected);
    const normalized = cloneElements(selected).map((el) => ({
      ...el,
      x: el.x - (b?.minX ?? 0),
      y: el.y - (b?.minY ?? 0),
    }));
    const nextItem: LibraryItem = {
      id: generateId(),
      name: `Custom ${customLibrary.length + 1}`,
      elements: normalized,
      createdAt: Date.now(),
    };
    setCustomLibrary((prev) => [nextItem, ...prev]);
  }, [liveElements, selectedIds, customLibrary.length]);

  const handleLoadSample = useCallback(() => {
    const sample = buildSampleDiagram();
    commitElements(sample);
    setViewport({ scrollX: 40, scrollY: 40, zoom: 1 });
    setSelectedIds(new Set());
    setWelcomeDismissed(true);
  }, [commitElements]);

  // Global keyboard shortcuts (active only in editor view)
  useEffect(() => {
    if (view !== 'editor') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicate();
        return;
      }
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(new Set(liveElements.map((el) => el.id)));
        setActiveTool('selection');
        return;
      }
      if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCopy();
        return;
      }
      if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handlePaste();
        return;
      }
      if (mod && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        handleToggleGroup();
        return;
      }
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveFile();
        return;
      }
      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }
      if (mod && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setExportOpen(true);
        return;
      }
      if (mod && e.key === "'") {
        e.preventDefault();
        setPreferences((p) => ({ ...p, gridMode: !p.gridMode }));
        return;
      }
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setViewport((v) => ({ ...v, zoom: Math.min(5, v.zoom * 1.15) }));
        return;
      }
      if (mod && e.key === '-') {
        e.preventDefault();
        setViewport((v) => ({ ...v, zoom: Math.max(0.1, v.zoom / 1.15) }));
        return;
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        setViewport((v) => ({ ...v, zoom: 1 }));
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setPreferences((p) => ({ ...p, zenMode: !p.zenMode }));
        return;
      }

      if (mod || e.altKey) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDelete();
        return;
      }
      if (e.key === 'Escape') {
        setSelectedIds(new Set());
        setExportOpen(false);
        setShortcutsOpen(false);
        setContextMenu(null);
        return;
      }
      if (e.key === '?') {
        setShortcutsOpen((v) => !v);
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'q') {
        setPreferences((p) => ({ ...p, toolLocked: !p.toolLocked }));
      } else if (key === 'h') {
        setActiveTool('hand');
      } else if (key === 'v' || key === '1') {
        setActiveTool('selection');
      } else if (key === 'r' || key === '2') {
        setActiveTool('rectangle');
      } else if (key === 'd' || key === '3') {
        setActiveTool('diamond');
      } else if (key === 'o' || key === '4') {
        setActiveTool('ellipse');
      } else if (key === 'a' || key === '5') {
        setActiveTool('arrow');
      } else if (key === 'l' || key === '6') {
        setActiveTool('line');
      } else if (key === 'p' || key === '7') {
        setActiveTool('freedraw');
      } else if (key === 't' || key === '8') {
        setActiveTool('text');
      } else if (key === '9') {
        imageInputRef.current?.click();
      } else if (key === 'e' || key === '0') {
        setActiveTool('eraser');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    view,
    liveElements,
    handleUndo,
    handleRedo,
    handleDuplicate,
    handleCopy,
    handlePaste,
    handleToggleGroup,
    handleSaveFile,
    handleDelete,
  ]);

  // Paste image from system clipboard in editor
  useEffect(() => {
    if (view !== 'editor') return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                insertImageDataUrl(reader.result);
              }
            };
            reader.readAsDataURL(file);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [view, insertImageDataUrl]);

  const selectedElements = liveElements.filter((el) => selectedIds.has(el.id));
  const showWelcome =
    !welcomeDismissed && liveElements.filter((e) => !e.isDeleted).length === 0;

  if (view === 'landing') {
    return (
      <>
        <LandingPage
          isAuthenticated={Boolean(firebaseUser)}
          userEmail={firebaseUser?.email}
          onStartFreeCanvas={openLocalScratchpad}
          onOpenAuth={(plan = 'free', billing = 'monthly') => {
            setPendingPlan(plan);
            setPendingBilling(billing);
            setAuthModalOpen(true);
          }}
          onOpenDashboard={() => setView('dashboard')}
        />
        <AuthModal
          open={authModalOpen}
          selectedPlan={pendingPlan}
          selectedBilling={pendingBilling}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={() => {
            setAuthModalOpen(false);
            setView('dashboard');
          }}
          onContinueLocal={openLocalScratchpad}
        />
      </>
    );
  }

  if (view === 'dashboard') {
    if (!authReady) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f8f9fb] text-sm text-[#5c5c6a]">
          Loading workspace...
        </div>
      );
    }

    if (!firebaseUser || !userProfile) {
      return (
        <>
          <LandingPage
            isAuthenticated={false}
            onStartFreeCanvas={openLocalScratchpad}
            onOpenAuth={(plan = 'free', billing = 'monthly') => {
              setPendingPlan(plan);
              setPendingBilling(billing);
              setAuthModalOpen(true);
            }}
            onOpenDashboard={() => setAuthModalOpen(true)}
          />
          <AuthModal
            open={true}
            selectedPlan={pendingPlan}
            selectedBilling={pendingBilling}
            onClose={() => setView('landing')}
            onSuccess={() => setView('dashboard')}
            onContinueLocal={openLocalScratchpad}
          />
        </>
      );
    }

    return (
      <WorkspaceDashboard
        userProfile={userProfile}
        boards={boards}
        loading={boardsLoading}
        error={boardsError}
        onRefresh={() => refreshCloudWorkspace(firebaseUser)}
        onCreateBoard={async (title, category, initialElements = []) => {
          const created = await createCloudBoard(
            firebaseUser.uid,
            title,
            category,
            initialElements,
            {
              canvasBackgroundColor: '#ffffff',
              gridMode: false,
              theme: 'light',
            }
          );
          setBoards((prev) => [created, ...prev]);
          openCloudBoard(created);
        }}
        onOpenBoard={openCloudBoard}
        onRenameBoard={async (boardId, newTitle) => {
          await updateCloudBoardMeta(boardId, { title: newTitle });
          setBoards((prev) =>
            prev.map((b) =>
              b.id === boardId ? { ...b, title: newTitle, updatedAtMs: Date.now() } : b
            )
          );
        }}
        onToggleStar={async (boardId, starred) => {
          await updateCloudBoardMeta(boardId, { starred });
          setBoards((prev) =>
            prev.map((b) => (b.id === boardId ? { ...b, starred } : b))
          );
        }}
        onDuplicateBoard={async (board) => {
          const copy = await createCloudBoard(
            firebaseUser.uid,
            `${board.title} (Copy)`,
            board.category,
            board.elements,
            board.appState
          );
          setBoards((prev) => [copy, ...prev]);
        }}
        onDeleteBoard={async (boardId) => {
          await deleteCloudBoard(boardId);
          setBoards((prev) => prev.filter((b) => b.id !== boardId));
        }}
        onChangePlan={async (plan, billingCycle) => {
          await updateUserPlan(firebaseUser.uid, plan, billingCycle);
          setUserProfile((prev) =>
            prev ? { ...prev, plan, billingCycle } : null
          );
        }}
        onOpenLocalCanvas={openLocalScratchpad}
        onBackToLanding={() => setView('landing')}
        onSignOut={async () => {
          await logOut();
          setView('landing');
        }}
      />
    );
  }

  // Editor View
  return (
    <main
      className="relative w-full h-screen overflow-hidden select-none"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (!file) return;
        if (file.type.startsWith('image/')) {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') insertImageDataUrl(reader.result);
          };
          reader.readAsDataURL(file);
        } else if (file.name.endsWith('.excalidraw') || file.name.endsWith('.json')) {
          file.text().then((text) => {
            try {
              const parsed = parseExcalidrawFile(text);
              commitElements(parsed.elements);
              if (parsed.viewBackgroundColor) {
                setPreferences((p) => ({
                  ...p,
                  canvasBackgroundColor: parsed.viewBackgroundColor!,
                  gridMode: parsed.gridMode ?? p.gridMode,
                }));
              }
              setWelcomeDismissed(true);
            } catch {
              // ignore malformed file
            }
          });
        }
      }}
    >
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".excalidraw,.json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          file.text().then((text) => {
            try {
              const parsed = parseExcalidrawFile(text);
              commitElements(parsed.elements);
              if (parsed.viewBackgroundColor) {
                setPreferences((p) => ({
                  ...p,
                  canvasBackgroundColor: parsed.viewBackgroundColor!,
                  gridMode: parsed.gridMode ?? p.gridMode,
                }));
              }
              setSelectedIds(new Set());
              setWelcomeDismissed(true);
            } catch {
              // ignore invalid JSON
            }
          });
          e.target.value = '';
        }}
      />

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              insertImageDataUrl(reader.result);
            }
          };
          reader.readAsDataURL(file);
          e.target.value = '';
        }}
      />

      {/* Interactive Infinite Canvas */}
      <WhiteboardCanvas
        elements={liveElements}
        selectedIds={selectedIds}
        activeTool={activeTool}
        toolDefaults={toolDefaults}
        viewport={viewport}
        preferences={preferences}
        onPreviewElements={setLiveElements}
        onCommitElements={commitElements}
        onSelectIds={setSelectedIds}
        onChangeTool={setActiveTool}
        onChangeViewport={setViewport}
        onContextMenuOpen={(x, y) => setContextMenu({ x, y })}
        onFirstInteraction={() => setWelcomeDismissed(true)}
      />

      {/* Welcome Hint Overlay */}
      {showWelcome && (
        <WelcomeOverlay
          onOpenFile={() => fileInputRef.current?.click()}
          onLoadSample={handleLoadSample}
          onOpenShortcuts={() => setShortcutsOpen(true)}
        />
      )}

      {/* Chrome UI (hidden in Zen Mode) */}
      {!preferences.zenMode && (
        <>
          <CanvasMenu
            preferences={preferences}
            isAuthenticated={Boolean(firebaseUser)}
            onOpenFile={() => fileInputRef.current?.click()}
            onSaveFile={handleSaveFile}
            onOpenExport={() => setExportOpen(true)}
            onLoadSample={handleLoadSample}
            onResetCanvas={() => {
              commitElements([]);
              setSelectedIds(new Set());
              setWelcomeDismissed(false);
            }}
            onUpdatePrefs={(patch) =>
              setPreferences((prev) => ({ ...prev, ...patch }))
            }
            onNavigateHomeOrWorkspace={() =>
              setView(firebaseUser ? 'dashboard' : 'landing')
            }
            onOpenAuth={() => setAuthModalOpen(true)}
          />

          {/* Compact Cloud Board title bar on desktop when editing a cloud board */}
          {activeBoardId && (
            <div className="fixed top-3.5 left-16 z-25 hidden xl:flex items-center gap-2 h-10 px-3 rounded-xl bg-white/95 dark:bg-[#232329]/95 backdrop-blur-sm border border-[#e7e7ee] dark:border-[#343440] shadow-[0_1px_5px_rgba(0,0,0,0.08)]">
              <button
                type="button"
                onClick={() => setView('dashboard')}
                aria-label="Back to Workspace boards"
                className="p-1 rounded-lg text-[#5c5c6a] dark:text-[#a2a2b3] hover:text-[#1b1b1f] dark:hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <input
                type="text"
                aria-label="Board title"
                value={activeBoardTitle}
                maxLength={120}
                onChange={(e) => setActiveBoardTitle(e.target.value)}
                onBlur={async () => {
                  const clean = activeBoardTitle.trim() || 'Untitled Board';
                  setActiveBoardTitle(clean);
                  await updateCloudBoardMeta(activeBoardId, { title: clean });
                  setBoards((prev) =>
                    prev.map((b) =>
                      b.id === activeBoardId ? { ...b, title: clean } : b
                    )
                  );
                }}
                className="w-36 text-xs font-semibold bg-transparent text-[#1b1b1f] dark:text-[#e3e3e8] outline-none truncate"
              />
              <span className="text-[11px] text-[#868694] whitespace-nowrap">
                {cloudSyncStatus === 'saving'
                  ? 'Saving...'
                  : cloudSyncStatus === 'error'
                    ? 'Save failed'
                    : 'Saved'}
              </span>
            </div>
          )}

          <TopToolbar
            activeTool={activeTool}
            toolLocked={preferences.toolLocked}
            onSelectTool={setActiveTool}
            onToggleLock={() =>
              setPreferences((p) => ({ ...p, toolLocked: !p.toolLocked }))
            }
            onPickImage={() => imageInputRef.current?.click()}
          />

          <PropertiesPanel
            activeTool={activeTool}
            selectedElements={selectedElements}
            toolDefaults={toolDefaults}
            onUpdateStyle={handleUpdateStyle}
            onReorder={handleReorder}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            onToggleGroup={handleToggleGroup}
            onToggleLockElements={handleToggleLockElements}
          />
        </>
      )}

      <BottomBar
        zoom={viewport.zoom}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        zenMode={preferences.zenMode}
        libraryOpen={libraryOpen}
        onZoomIn={() =>
          setViewport((v) => ({ ...v, zoom: Math.min(5, v.zoom * 1.15) }))
        }
        onZoomOut={() =>
          setViewport((v) => ({ ...v, zoom: Math.max(0.1, v.zoom / 1.15) }))
        }
        onResetZoom={() => setViewport((v) => ({ ...v, zoom: 1 }))}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleLibrary={() => setLibraryOpen((v) => !v)}
        onOpenExport={() => setExportOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onExitZenMode={() => setPreferences((p) => ({ ...p, zenMode: false }))}
      />

      <LibraryDrawer
        open={libraryOpen && !preferences.zenMode}
        items={[...customLibrary, ...BUILTIN_LIBRARY_ITEMS]}
        hasSelection={selectedElements.length > 0}
        theme={preferences.theme}
        onClose={() => setLibraryOpen(false)}
        onInsertItem={handleInsertLibraryItem}
        onAddSelection={handleAddSelectionToLibrary}
        onDeleteItem={(id) =>
          setCustomLibrary((prev) => prev.filter((item) => item.id !== id))
        }
      />

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          hasSelection={selectedElements.length > 0}
          canGroup={selectedElements.length > 1}
          hasGroup={selectedElements.some((e) => e.groupIds.length > 0)}
          anyLocked={selectedElements.some((e) => e.locked)}
          onClose={() => setContextMenu(null)}
          onDuplicate={handleDuplicate}
          onCopy={handleCopy}
          onPaste={handlePaste}
          onSelectAll={() =>
            setSelectedIds(new Set(liveElements.map((el) => el.id)))
          }
          onReorder={handleReorder}
          onToggleGroup={handleToggleGroup}
          onToggleLock={handleToggleLockElements}
          onDelete={handleDelete}
        />
      )}

      <ExportModal
        open={exportOpen}
        elements={liveElements}
        selectedIds={selectedIds}
        theme={preferences.theme}
        canvasBackgroundColor={preferences.canvasBackgroundColor}
        gridMode={preferences.gridMode}
        onClose={() => setExportOpen(false)}
      />

      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <AuthModal
        open={authModalOpen}
        selectedPlan={pendingPlan}
        selectedBilling={pendingBilling}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setAuthModalOpen(false);
          setView('dashboard');
        }}
        onContinueLocal={openLocalScratchpad}
      />
    </main>
  );
}
