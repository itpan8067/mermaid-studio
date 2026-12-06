import { Clock, X } from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';

function formatTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function HistoryModal() {
  const modal = useEditorStore((s) => s.modal);
  const diagrams = useEditorStore((s) => s.diagrams);
  const currentId = useEditorStore((s) => s.currentId);
  const code = useEditorStore((s) => s.code);
  const title = useEditorStore((s) => s.title);
  const setModal = useEditorStore((s) => s.setModal);
  const saveCurrentDiagram = useEditorStore((s) => s.saveCurrentDiagram);
  const openSavedDiagram = useEditorStore((s) => s.openSavedDiagram);
  const deleteSavedDiagram = useEditorStore((s) => s.deleteSavedDiagram);
  const clearSavedDiagrams = useEditorStore((s) => s.clearSavedDiagrams);

  if (modal !== 'history') return null;

  return (
    <div
      className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4"
      onClick={() => setModal(null)}
    >
      <div
        className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100">历史图表</h3>
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 font-mono">
              {diagrams.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void saveCurrentDiagram()}
              className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition"
            >
              保存当前
            </button>
            <button
              type="button"
              onClick={() => setModal(null)}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-3 overflow-y-auto flex-1 space-y-2 text-xs text-slate-700 dark:text-slate-200">
          {diagrams.length === 0 ? (
            <div className="py-10 text-center text-slate-400">
              暂无已保存的图表，点击顶部「保存」按钮即可存档
            </div>
          ) : (
            diagrams.map((item) => {
              const lineCount = item.code.split('\n').length;
              const preview = item.code.split('\n').slice(0, 2).join('  ').slice(0, 90);
              const isCurrent = item.id === currentId;
              const isDirty = isCurrent && (item.code !== code || item.title !== title);
              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl border transition ${
                    isCurrent
                      ? 'border-blue-300 dark:border-blue-600 bg-blue-50/30 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold truncate">{item.title || 'Untitled'}</span>
                      {isCurrent && (
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] shrink-0 ${
                            isDirty
                              ? 'bg-amber-50 text-amber-600 border-amber-200'
                              : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                          }`}
                        >
                          {isDirty ? '当前 · 未保存修改' : '当前打开'}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {formatTime(item.updatedAt)}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate mb-2 bg-slate-50 dark:bg-slate-900/60 px-2 py-1 rounded">
                    {preview}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">{lineCount} 行代码</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openSavedDiagram(item.id)}
                        className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-900 dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-[11px] font-medium transition"
                      >
                        {isCurrent ? '重新加载' : '打开'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteSavedDiagram(item.id)}
                        className="px-2 py-1 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950 text-slate-400 hover:text-rose-600 text-[11px] transition"
                      >
                        删除
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
          <span>数据存储于本地 IndexedDB，无 5MB 限制</span>
          <button
            type="button"
            onClick={() => void clearSavedDiagrams()}
            className="text-rose-500 hover:text-rose-600 font-medium"
          >
            清空列表
          </button>
        </div>
      </div>
    </div>
  );
}
