import { useCallback, useEffect, useRef, useState } from 'react';
import { DiagramCanvas, type CanvasHandle } from './components/Canvas/DiagramCanvas';
import { CodeEditor, type CodeEditorHandle } from './components/Editor/CodeEditor';
import { TopBar } from './components/Header/TopBar';
import { HistoryModal } from './components/Modals/HistoryModal';
import { ShortcutsModal } from './components/Modals/ShortcutsModal';
import { selectIsDirty, useEditorStore } from './store/useEditorStore';

export function App() {
  const hydrated = useEditorStore((s) => s.hydrated);
  const editorVisible = useEditorStore((s) => s.editorVisible);
  const toast = useEditorStore((s) => s.toast);
  const hydrate = useEditorStore((s) => s.hydrate);
  const saveCurrentDiagram = useEditorStore((s) => s.saveCurrentDiagram);
  const toggleEditorVisible = useEditorStore((s) => s.toggleEditorVisible);
  const togglePanMode = useEditorStore((s) => s.togglePanMode);
  const setSelectedItem = useEditorStore((s) => s.setSelectedItem);
  const setModal = useEditorStore((s) => s.setModal);
  const showToast = useEditorStore((s) => s.showToast);

  const editorRef = useRef<CodeEditorHandle | null>(null);
  const canvasRef = useRef<CanvasHandle | null>(null);

  const [editorWidth, setEditorWidth] = useState(36);
  const [draggingSplit, setDraggingSplit] = useState(false);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (selectIsDirty(useEditorStore.getState())) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Splitter drag
  useEffect(() => {
    if (!draggingSplit) return;
    const onMove = (e: MouseEvent) => {
      const pct = Math.min(72, Math.max(20, (e.clientX / window.innerWidth) * 100));
      setEditorWidth(pct);
    };
    const onUp = () => {
      setDraggingSplit(false);
      document.body.style.cursor = '';
    };
    document.body.style.cursor = 'col-resize';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
    };
  }, [draggingSplit]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      const inEditor = Boolean(document.activeElement?.closest('.cm-editor'));
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || inEditor;

      if (e.key === 'Escape') {
        setSelectedItem(null);
        setModal(null);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveCurrentDiagram();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleEditorVisible();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        canvasRef.current?.zoomBy(1.18);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        canvasRef.current?.zoomBy(0.84);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        canvasRef.current?.resetZoom();
        return;
      }
      if (!isTyping && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        togglePanMode();
      } else if (!isTyping && e.shiftKey && e.key === '!') {
        e.preventDefault();
        canvasRef.current?.fitToView();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [saveCurrentDiagram, setModal, setSelectedItem, toggleEditorVisible, togglePanMode]);

  // Apply code changes from visual toolbar via CodeMirror transaction (preserves Ctrl+Z)
  const handleApplyVisualCode = useCallback(
    (nextCode: string, toastMsg?: string) => {
      if (editorRef.current) {
        editorRef.current.applyFullCode(nextCode, true);
      } else {
        useEditorStore.getState().setCode(nextCode);
      }
      setSelectedItem(null);
      if (toastMsg) showToast(toastMsg);
    },
    [setSelectedItem, showToast]
  );

  if (!hydrated) {
    return (
      <div className="h-full w-full flex items-center justify-center text-xs text-slate-400">
        正在加载 Mermaid Studio...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden">
      <TopBar getSvgElement={() => canvasRef.current?.getSvgElement() || null} />

      <div className="flex flex-1 min-h-0 w-full relative overflow-hidden">
        {editorVisible && (
          <>
            <CodeEditor widthPercent={editorWidth} editorRef={editorRef} />
            <div
              onMouseDown={() => setDraggingSplit(true)}
              title="拖动调整宽度"
              className={`splitter ${draggingSplit ? 'dragging' : ''}`}
            />
          </>
        )}

        <DiagramCanvas canvasRef={canvasRef} onApplyCode={handleApplyVisualCode} />
      </div>

      <HistoryModal />
      <ShortcutsModal />

      {/* Toast */}
      <div
        className={`pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-xl transition-opacity duration-200 ${
          toast ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {toast || ''}
      </div>
    </div>
  );
}

export default App;
