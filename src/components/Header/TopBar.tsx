import { useEffect, useState } from 'react';
import {
  ClipboardCopy,
  Clock,
  Copy,
  Download,
  FileDown,
  FolderOpen,
  Keyboard,
  Menu,
  Moon,
  Plus,
  Save,
  Sun
} from 'lucide-react';
import { copyPngToClipboard, downloadPNG, downloadSVG } from '../../core/exporter/exporter';
import { openLocalMmdFile, saveLocalMmdFile } from '../../core/storage/localFile';
import { selectIsDirty, useEditorStore } from '../../store/useEditorStore';

interface Props {
  getSvgElement: () => SVGSVGElement | null;
}

export function TopBar({ getSvgElement }: Props) {
  const title = useEditorStore((s) => s.title);
  const code = useEditorStore((s) => s.code);
  const theme = useEditorStore((s) => s.theme);
  const darkMode = useEditorStore((s) => s.darkMode);
  const isDirty = useEditorStore(selectIsDirty);

  const setTitle = useEditorStore((s) => s.setTitle);
  const toggleDarkMode = useEditorStore((s) => s.toggleDarkMode);
  const newDiagram = useEditorStore((s) => s.newDiagram);
  const duplicateDiagram = useEditorStore((s) => s.duplicateDiagram);
  const saveCurrentDiagram = useEditorStore((s) => s.saveCurrentDiagram);
  const loadExternalDiagram = useEditorStore((s) => s.loadExternalDiagram);
  const setModal = useEditorStore((s) => s.setModal);
  const showToast = useEditorStore((s) => s.showToast);

  const [menu, setMenu] = useState<'main' | 'export' | null>(null);

  useEffect(() => {
    const close = () => setMenu(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  const handleOpenLocal = async () => {
    setMenu(null);
    const file = await openLocalMmdFile();
    if (file) loadExternalDiagram(file.name, file.content);
  };

  const handleExportLocalMmd = async () => {
    setMenu(null);
    const ok = await saveLocalMmdFile(code, title);
    if (ok) showToast('已导出本地 .mmd 文件');
  };

  const handleSvg = () => {
    setMenu(null);
    const ok = downloadSVG(getSvgElement(), title, theme, darkMode);
    showToast(ok ? 'SVG 已开始下载' : '当前没有可导出的图表');
  };

  const handlePng = async (scale: number, transparent = false) => {
    setMenu(null);
    const ok = await downloadPNG(getSvgElement(), title, theme, darkMode, scale, transparent);
    showToast(ok ? `PNG (${scale}x) 已开始下载` : 'PNG 导出失败，请尝试导出 SVG');
  };

  const handleCopyPng = async () => {
    setMenu(null);
    const ok = await copyPngToClipboard(getSvgElement(), theme, darkMode, 2);
    showToast(ok ? '已复制高清 PNG 到剪贴板' : '当前浏览器不支持复制图片，请使用下载 PNG');
  };

  return (
    <header className="h-14 bg-[var(--bg-header)] border-b border-[var(--border-color)] px-3 sm:px-4 flex items-center justify-between shrink-0 z-30">
      {/* Left: Menu + Editable Title */}
      <div className="flex items-center gap-2.5 min-w-0 relative" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setMenu(menu === 'main' ? null : 'main')}
          title="主菜单"
          className={`w-9 h-9 rounded-lg flex items-center justify-center transition shrink-0 ${
            menu === 'main'
              ? 'bg-[#9bc0c4] text-slate-900'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
          }`}
        >
          <Menu className="w-5 h-5" />
        </button>

        {menu === 'main' && (
          <div className="absolute left-0 top-12 w-64 bg-[#f5faf9] dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200/90 dark:border-slate-700 overflow-hidden z-50 text-slate-800 dark:text-slate-100 text-sm">
            <button
              type="button"
              onClick={() => {
                setMenu(null);
                newDiagram();
              }}
              className="w-full px-4 py-3.5 flex items-center gap-3 hover:bg-[#e7f2f1] dark:hover:bg-slate-700 transition text-left border-b border-slate-200/70 dark:border-slate-700"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="font-medium">新建图表</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenu(null);
                void duplicateDiagram();
              }}
              className="w-full px-4 py-3.5 flex items-center gap-3 hover:bg-[#e7f2f1] dark:hover:bg-slate-700 transition text-left border-b border-slate-200/70 dark:border-slate-700"
            >
              <Copy className="w-4 h-4 shrink-0" />
              <span className="font-medium">创建副本</span>
            </button>

            <button
              type="button"
              onClick={handleOpenLocal}
              className="w-full px-4 py-3.5 flex items-center gap-3 hover:bg-[#e7f2f1] dark:hover:bg-slate-700 transition text-left border-b border-slate-200/70 dark:border-slate-700"
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
              <span className="font-medium">打开本地 .mmd 文件</span>
            </button>

            <button
              type="button"
              onClick={handleExportLocalMmd}
              className="w-full px-4 py-3.5 flex items-center gap-3 hover:bg-[#e7f2f1] dark:hover:bg-slate-700 transition text-left border-b border-slate-200/70 dark:border-slate-700"
            >
              <FileDown className="w-4 h-4 shrink-0" />
              <span className="font-medium">另存为 .mmd 文件</span>
            </button>

            <div
              onClick={toggleDarkMode}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#e7f2f1] dark:hover:bg-slate-700 transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                {darkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                <span className="font-medium">深色模式</span>
              </div>
              <span
                className={`w-11 h-6 rounded-full relative transition-colors inline-flex items-center px-1 ${
                  darkMode ? 'bg-slate-600' : 'bg-[#c5dedf]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                    darkMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </div>
          </div>
        )}

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="图表标题"
          className="text-sm font-semibold text-[var(--text-primary)] bg-transparent hover:bg-slate-100 dark:hover:bg-slate-700/60 focus:bg-slate-100 dark:focus:bg-slate-700/60 px-2.5 py-1.5 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30 w-44 sm:w-64 truncate transition"
        />
      </div>

      {/* Right: Save, History, Export, Shortcuts */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void saveCurrentDiagram()}
          title="保存当前图表 (Ctrl/⌘ + S)"
          className="w-9 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition relative"
        >
          <Save className="w-4 h-4" />
          {isDirty && (
            <span className="w-2 h-2 rounded-full bg-amber-300 absolute -top-0.5 -right-0.5 ring-2 ring-white dark:ring-slate-800" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setModal('history')}
          title="历史图表列表"
          className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 flex items-center justify-center transition"
        >
          <Clock className="w-4 h-4" />
        </button>

        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setMenu(menu === 'export' ? null : 'export')}
            title="导出 SVG / PNG"
            className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 flex items-center justify-center transition"
          >
            <Download className="w-4 h-4" />
          </button>

          {menu === 'export' && (
            <div className="absolute right-0 mt-1.5 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-xs font-medium text-slate-700 dark:text-slate-200">
              <button
                type="button"
                onClick={handleSvg}
                className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2.5"
              >
                <Download className="w-4 h-4 text-emerald-500" />
                下载 SVG 矢量图
              </button>
              <button
                type="button"
                onClick={() => void handlePng(2, false)}
                className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2.5"
              >
                <Download className="w-4 h-4 text-blue-500" />
                下载 PNG (2x)
              </button>
              <button
                type="button"
                onClick={() => void handlePng(3, false)}
                className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2.5"
              >
                <Download className="w-4 h-4 text-indigo-500" />
                下载 PNG (3x HD)
              </button>
              <button
                type="button"
                onClick={() => void handlePng(2, true)}
                className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2.5"
              >
                <Download className="w-4 h-4 text-amber-500" />
                下载透明背景 PNG
              </button>
              <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
              <button
                type="button"
                onClick={() => void handleCopyPng()}
                className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2.5"
              >
                <ClipboardCopy className="w-4 h-4 text-purple-500" />
                复制图片到剪贴板
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setModal('shortcuts')}
          title="快捷键列表"
          className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 flex items-center justify-center transition"
        >
          <Keyboard className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
