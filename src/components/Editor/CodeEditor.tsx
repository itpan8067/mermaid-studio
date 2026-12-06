import { useEffect, useRef } from 'react';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { AlertCircle, Code2, Copy, X } from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';
import { mermaidDarkHighlight, mermaidLanguage, mermaidLightHighlight } from './mermaidLang';

export interface CodeEditorHandle {
  applyFullCode: (nextCode: string, preserveUndo?: boolean) => void;
}

interface Props {
  widthPercent: number;
  editorRef: React.MutableRefObject<CodeEditorHandle | null>;
}

export function CodeEditor({ widthPercent, editorRef }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const themeCompartment = useRef(new Compartment());
  const isExternalUpdate = useRef(false);

  const code = useEditorStore((s) => s.code);
  const autoUpdate = useEditorStore((s) => s.autoUpdate);
  const darkMode = useEditorStore((s) => s.darkMode);
  const error = useEditorStore((s) => s.error);
  const setCode = useEditorStore((s) => s.setCode);
  const toggleAutoUpdate = useEditorStore((s) => s.toggleAutoUpdate);
  const triggerManualRender = useEditorStore((s) => s.triggerManualRender);
  const toggleEditorVisible = useEditorStore((s) => s.toggleEditorVisible);
  const showToast = useEditorStore((s) => s.showToast);

  useEffect(() => {
    if (!hostRef.current) return;

    const view = new EditorView({
      state: EditorState.create({
        doc: useEditorStore.getState().code,
        extensions: [
          lineNumbers(),
          highlightActiveLine(),
          history(),
          mermaidLanguage,
          themeCompartment.current.of(
            useEditorStore.getState().darkMode ? mermaidDarkHighlight : mermaidLightHighlight
          ),
          keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !isExternalUpdate.current) {
              setCode(update.state.doc.toString());
            }
          })
        ]
      }),
      parent: hostRef.current
    });

    viewRef.current = view;
    editorRef.current = {
      applyFullCode(nextCode: string, preserveUndo = true) {
        const cur = view.state.doc.toString();
        if (cur === nextCode) return;
        // Dispatch through CodeMirror transaction so Ctrl+Z cleanly reverts visual canvas edits
        view.dispatch({
          changes: { from: 0, to: cur.length, insert: nextCode },
          annotations: preserveUndo ? undefined : []
        });
      }
    };

    return () => {
      editorRef.current = null;
      view.destroy();
      viewRef.current = null;
    };
  }, [editorRef, setCode]);

  // Keep CodeMirror synced when store code changes externally (e.g., New/Open/Load)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const cur = view.state.doc.toString();
    if (cur !== code) {
      isExternalUpdate.current = true;
      view.dispatch({
        changes: { from: 0, to: cur.length, insert: code }
      });
      isExternalUpdate.current = false;
    }
  }, [code]);

  // Swap syntax highlight palette on dark mode toggle
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: themeCompartment.current.reconfigure(
        darkMode ? mermaidDarkHighlight : mermaidLightHighlight
      )
    });
  }, [darkMode]);

  const handleCopyCode = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToast('已复制 Mermaid 代码');
    } catch {
      showToast('复制失败，请手动复制');
    }
  };

  return (
    <section
      id="editor-panel"
      style={{ width: `${widthPercent}%` }}
      className="flex flex-col bg-[var(--bg-app)] border-r border-[var(--border-color)] shrink-0 min-w-[260px] max-w-[75vw]"
    >
      {/* Editor Header */}
      <div className="h-11 px-3 bg-[var(--bg-editor-header)] border-b border-[var(--border-color)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
          <Code2 className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          <span>Code</span>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Auto-Update Switch */}
          <button
            type="button"
            onClick={toggleAutoUpdate}
            className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]"
            title="切换自动渲染"
          >
            <span
              className={`w-9 h-5 rounded-full relative transition-colors inline-flex items-center ${
                autoUpdate ? 'bg-[#3b6978]' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full bg-white shadow transition-transform ${
                  autoUpdate ? 'translate-x-[19px]' : 'translate-x-[3px]'
                }`}
              />
            </span>
            <span className="hidden sm:inline">自动渲染</span>
          </button>

          {!autoUpdate && (
            <button
              type="button"
              onClick={() => triggerManualRender(false)}
              className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition"
            >
              渲染
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyCode}
            title="复制 Mermaid 代码"
            className="flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 text-xs font-medium transition"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>复制</span>
          </button>

          <button
            type="button"
            onClick={toggleEditorVisible}
            title="隐藏代码面板 (Ctrl+B)"
            className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* CodeMirror Container */}
      <div ref={hostRef} className="flex-1 min-h-0 w-full overflow-hidden select-text" />

      {/* Syntax Error Banner */}
      {error && (
        <div className="px-3 py-2 bg-rose-50 dark:bg-rose-950/60 border-t border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2 shrink-0">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="font-semibold">语法错误</div>
            <div className="font-mono text-[11px] break-words mt-0.5">{error}</div>
          </div>
        </div>
      )}
    </section>
  );
}
