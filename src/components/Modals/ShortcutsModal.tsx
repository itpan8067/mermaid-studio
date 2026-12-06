import { X } from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';

const SHORTCUTS = [
  ['切换手型拖拽 / 箭头选择模式', 'H'],
  ['保存当前图表', 'Ctrl / ⌘ + S'],
  ['撤销 / 重做（含画布可视化编辑）', 'Ctrl / ⌘ + Z / Y'],
  ['显示 / 隐藏代码编辑面板', 'Ctrl / ⌘ + B'],
  ['放大画布', 'Ctrl / ⌘ + +'],
  ['缩小画布', 'Ctrl / ⌘ + -'],
  ['重置为 1:1 比例', 'Ctrl / ⌘ + 0'],
  ['适应画布居中', 'Shift + 1'],
  ['取消选中 / 关闭弹窗', 'Esc']
];

export function ShortcutsModal() {
  const modal = useEditorStore((s) => s.modal);
  const setModal = useEditorStore((s) => s.setModal);

  if (modal !== 'shortcuts') return null;

  return (
    <div
      className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4"
      onClick={() => setModal(null)}
    >
      <div
        className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100">快捷键列表</h3>
          <button
            type="button"
            onClick={() => setModal(null)}
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-2 text-xs text-slate-700 dark:text-slate-200">
          {SHORTCUTS.map(([desc, keys]) => (
            <div
              key={desc}
              className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-700/70 last:border-b-0"
            >
              <span>{desc}</span>
              <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 font-mono text-[11px]">
                {keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
