import { useEffect, useRef, useState } from 'react';
import { Pencil, Slash, SquareDashed } from 'lucide-react';
import { COLOR_PALETTE } from '../../core/constants';
import {
  getClusterTitle,
  getEdgeLabel,
  getLinkStyleProps,
  getNodeText,
  getStyleProps,
  mutateClusterTitle,
  mutateEdgeLabel,
  mutateLinkStyleDirectives,
  mutateNodeText,
  mutateStyleDirectives
} from '../../core/mutator/codeMutator';
import { useEditorStore } from '../../store/useEditorStore';

type PopoverKind =
  | null
  | 'edge-label'
  | 'edge-style'
  | 'edge-font'
  | 'text'
  | 'border'
  | 'fill'
  | 'font';

interface Props {
  canvasPanelRef: React.RefObject<HTMLElement>;
  onApplyCode: (nextCode: string, toastMsg?: string) => void;
  positionSeq: number;
}

export function SelectionToolbar({ canvasPanelRef, onApplyCode, positionSeq }: Props) {
  const selectedItem = useEditorStore((s) => s.selectedItem);
  const code = useEditorStore((s) => s.code);
  const showToast = useEditorStore((s) => s.showToast);

  const toolbarRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [popover, setPopover] = useState<PopoverKind>(null);
  const [textDraft, setTextDraft] = useState('');

  // Reset popover when selection changes
  useEffect(() => {
    setPopover(null);
  }, [selectedItem]);

  // Compute toolbar position relative to selected SVG element
  useEffect(() => {
    if (!selectedItem || !canvasPanelRef.current || !toolbarRef.current) {
      setPos(null);
      return;
    }
    const raf = requestAnimationFrame(() => {
      if (!canvasPanelRef.current || !toolbarRef.current || !selectedItem) return;
      const panelRect = canvasPanelRef.current.getBoundingClientRect();
      const elRect = selectedItem.el.getBoundingClientRect();
      const tbRect = toolbarRef.current.getBoundingClientRect();

      let left = elRect.left - panelRect.left + elRect.width / 2 - tbRect.width / 2;
      let top = elRect.top - panelRect.top - tbRect.height - 14;
      left = Math.max(12, Math.min(panelRect.width - tbRect.width - 12, left));
      if (top < 56) {
        top = Math.min(panelRect.height - tbRect.height - 12, elRect.bottom - panelRect.top + 18);
      }
      setPos({ left: Math.round(left), top: Math.round(top) });
    });
    return () => cancelAnimationFrame(raf);
  }, [selectedItem, canvasPanelRef, positionSeq]);

  if (!selectedItem) return null;

  const currentProps =
    selectedItem.type === 'edge'
      ? getLinkStyleProps(code, selectedItem.edgeIndex)
      : getStyleProps(code, selectedItem.id);

  const openTextEditor = () => {
    if (selectedItem.type === 'edge') {
      setTextDraft(getEdgeLabel(code, selectedItem.src, selectedItem.tgt, selectedItem.edgeIndex));
      setPopover(popover === 'edge-label' ? null : 'edge-label');
    } else if (selectedItem.type === 'node') {
      setTextDraft(getNodeText(code, selectedItem.id));
      setPopover(popover === 'text' ? null : 'text');
    } else {
      setTextDraft(getClusterTitle(code, selectedItem.id));
      setPopover(popover === 'text' ? null : 'text');
    }
  };

  const commitText = () => {
    if (selectedItem.type === 'edge') {
      const next = mutateEdgeLabel(code, selectedItem.src, selectedItem.tgt, selectedItem.edgeIndex, textDraft);
      if (next) onApplyCode(next, textDraft.trim() ? '已更新连线文字' : '已清除连线文字');
      else showToast('未定位到对应连线代码');
    } else if (selectedItem.type === 'node') {
      const next = mutateNodeText(code, selectedItem.id, textDraft);
      if (next) onApplyCode(next, '已更新元素文字');
      else showToast('未在代码中找到对应元素');
    } else {
      const next = mutateClusterTitle(code, selectedItem.id, textDraft);
      if (next) onApplyCode(next, '已更新外框标题');
      else showToast('未在代码中找到对应外框');
    }
    setPopover(null);
  };

  const applyStyle = (updates: Record<string, string | null>) => {
    if (selectedItem.type === 'edge') {
      onApplyCode(mutateLinkStyleDirectives(code, selectedItem.edgeIndex, updates));
    } else {
      onApplyCode(mutateStyleDirectives(code, selectedItem.id, updates));
    }
  };

  const isBold = currentProps['font-weight'] === 'bold' || currentProps['font-weight'] === '700';
  const isItalic = currentProps['font-style'] === 'italic';

  return (
    <div
      ref={toolbarRef}
      style={pos ? { left: pos.left, top: pos.top } : { opacity: 0, pointerEvents: 'none' }}
      className="absolute z-30 flex flex-col items-center select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Main Floating Bar */}
      <div className="context-toolbar rounded-2xl px-2.5 py-1.5 flex items-center gap-0.5">
        {selectedItem.type === 'edge' ? (
          <>
            <button
              type="button"
              className={`ctx-btn ${popover === 'edge-label' ? 'active' : ''}`}
              title="内部文字编辑"
              onClick={openTextEditor}
            >
              <Pencil className="w-4 h-4" />
            </button>
            <span className="ctx-divider" />
            <button
              type="button"
              className={`ctx-btn ${popover === 'edge-style' ? 'active' : ''}`}
              title="线段样式"
              onClick={() => setPopover(popover === 'edge-style' ? null : 'edge-style')}
            >
              <Slash className="w-4 h-4" />
            </button>
            <button
              type="button"
              className={`ctx-btn ${popover === 'edge-font' ? 'active' : ''}`}
              title="字体样式"
              onClick={() => setPopover(popover === 'edge-font' ? null : 'edge-font')}
            >
              <span className="font-bold text-sm leading-none border-b-2 border-current px-0.5">A</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`ctx-btn ${popover === 'text' ? 'active' : ''}`}
              title="文字编辑"
              onClick={openTextEditor}
            >
              <Pencil className="w-4 h-4" />
            </button>
            <span className="ctx-divider" />
            <button
              type="button"
              className={`ctx-btn ${popover === 'border' ? 'active' : ''}`}
              title="边框样式"
              onClick={() => setPopover(popover === 'border' ? null : 'border')}
            >
              <SquareDashed className="w-4 h-4" />
            </button>
            <button
              type="button"
              className={`ctx-btn ${popover === 'fill' ? 'active' : ''}`}
              title="填充样式"
              onClick={() => setPopover(popover === 'fill' ? null : 'fill')}
            >
              <span
                className="w-4 h-4 rounded-full border border-slate-400 inline-block shadow-inner"
                style={{ backgroundColor: currentProps.fill || '#ffffff' }}
              />
            </button>
            <button
              type="button"
              className={`ctx-btn ${popover === 'font' ? 'active' : ''}`}
              title="字体样式"
              onClick={() => setPopover(popover === 'font' ? null : 'font')}
            >
              <span className="font-bold text-sm leading-none border-b-2 border-current px-0.5">A</span>
            </button>
          </>
        )}
      </div>

      {/* Sub-Popover */}
      {popover && (
        <div className="mt-2 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 p-3 text-xs text-slate-700 dark:text-slate-200 min-w-[200px]">
          {(popover === 'edge-label' || popover === 'text') && (
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                {selectedItem.type === 'edge'
                  ? '连线文字（留空可清除）'
                  : selectedItem.type === 'node'
                    ? '元素文字'
                    : '外框标题'}
              </div>
              <div className="flex gap-1.5">
                <input
                  autoFocus
                  type="text"
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitText();
                  }}
                  className="w-48 px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 bg-transparent rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                <button
                  type="button"
                  onClick={commitText}
                  className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 shrink-0"
                >
                  保存
                </button>
              </div>
            </div>
          )}

          {popover === 'edge-style' && (
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">线段线型</div>
              <div className="grid grid-cols-3 gap-1 mb-2.5">
                <button
                  type="button"
                  onClick={() => applyStyle({ 'stroke-dasharray': 'none' })}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px]"
                >
                  实线
                </button>
                <button
                  type="button"
                  onClick={() => applyStyle({ 'stroke-dasharray': '6 4' })}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px]"
                >
                  虚线
                </button>
                <button
                  type="button"
                  onClick={() => applyStyle({ 'stroke-dasharray': '2 3' })}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px]"
                >
                  点线
                </button>
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">线段粗细</div>
              <div className="grid grid-cols-4 gap-1 mb-2.5">
                {['1px', '1.5px', '2.5px', '4px'].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => applyStyle({ 'stroke-width': w })}
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px]"
                  >
                    {w}
                  </button>
                ))}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">线段颜色</div>
              <div className="grid grid-cols-7 gap-1.5">
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={c}
                    onClick={() => applyStyle({ stroke: c })}
                    className="w-6 h-6 rounded-full border border-slate-300 hover:scale-110 transition"
                    style={{ background: c }}
                  />
                ))}
              </div>
              <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
                <span className="text-[11px] text-slate-500">自定义颜色</span>
                <input
                  type="color"
                  defaultValue={
                    /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(currentProps.stroke || '')
                      ? currentProps.stroke
                      : '#18181b'
                  }
                  onChange={(e) => applyStyle({ stroke: e.target.value })}
                  className="w-7 h-6 rounded cursor-pointer border border-slate-300"
                />
              </div>
            </div>
          )}

          {popover === 'border' && (
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">边框线型</div>
              <div className="grid grid-cols-4 gap-1 mb-2.5">
                <button
                  type="button"
                  onClick={() =>
                    applyStyle({
                      'stroke-dasharray': null,
                      stroke: currentProps.stroke === 'none' ? '#24292f' : currentProps.stroke || '#24292f',
                      'stroke-width':
                        currentProps['stroke-width'] === '0px' ? '1.5px' : currentProps['stroke-width'] || '1.5px'
                    })
                  }
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px]"
                >
                  实线
                </button>
                <button
                  type="button"
                  onClick={() => applyStyle({ 'stroke-dasharray': '6 4', stroke: currentProps.stroke || '#24292f' })}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px]"
                >
                  虚线
                </button>
                <button
                  type="button"
                  onClick={() => applyStyle({ 'stroke-dasharray': '2 3', stroke: currentProps.stroke || '#24292f' })}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px]"
                >
                  点线
                </button>
                <button
                  type="button"
                  onClick={() => applyStyle({ stroke: 'none', 'stroke-width': '0px', 'stroke-dasharray': null })}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px]"
                >
                  无边框
                </button>
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">边框粗细</div>
              <div className="grid grid-cols-4 gap-1 mb-2.5">
                {['1px', '1.5px', '2.5px', '4px'].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() =>
                      applyStyle({
                        'stroke-width': w,
                        stroke: currentProps.stroke === 'none' ? '#24292f' : currentProps.stroke || '#24292f'
                      })
                    }
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px]"
                  >
                    {w}
                  </button>
                ))}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">边框颜色</div>
              <div className="grid grid-cols-7 gap-1.5">
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={c}
                    onClick={() =>
                      applyStyle({
                        stroke: c,
                        'stroke-width':
                          currentProps['stroke-width'] === '0px' ? '1.5px' : currentProps['stroke-width'] || '1.5px'
                      })
                    }
                    className="w-6 h-6 rounded-full border border-slate-300 hover:scale-110 transition"
                    style={{ background: c }}
                  />
                ))}
              </div>
            </div>
          )}

          {popover === 'fill' && (
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">填充颜色</div>
              <div className="grid grid-cols-7 gap-1.5">
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={c}
                    onClick={() => applyStyle({ fill: c })}
                    className="w-6 h-6 rounded-full border border-slate-300 hover:scale-110 transition"
                    style={{ background: c }}
                  />
                ))}
              </div>
              <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => applyStyle({ fill: 'none' })}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px]"
                >
                  透明填充
                </button>
                <input
                  type="color"
                  defaultValue={
                    /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(currentProps.fill || '') ? currentProps.fill : '#ffffff'
                  }
                  onChange={(e) => applyStyle({ fill: e.target.value })}
                  className="w-7 h-6 rounded cursor-pointer border border-slate-300"
                />
              </div>
            </div>
          )}

          {(popover === 'font' || popover === 'edge-font') && (
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">字体大小</div>
              <div className="grid grid-cols-4 gap-1 mb-2.5">
                {['11px', '13px', '15px', '18px'].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => applyStyle({ 'font-size': sz })}
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px]"
                  >
                    {sz}
                  </button>
                ))}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">字重与样式</div>
              <div className="grid grid-cols-2 gap-1.5 mb-2.5">
                <button
                  type="button"
                  onClick={() => applyStyle({ 'font-weight': isBold ? 'normal' : 'bold' })}
                  className={`px-2 py-1 rounded border text-[11px] font-bold ${
                    isBold
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  B 加粗
                </button>
                <button
                  type="button"
                  onClick={() => applyStyle({ 'font-style': isItalic ? 'normal' : 'italic' })}
                  className={`px-2 py-1 rounded border text-[11px] italic ${
                    isItalic
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  I 斜体
                </button>
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">文字颜色</div>
              <div className="grid grid-cols-7 gap-1.5">
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={c}
                    onClick={() => applyStyle({ color: c })}
                    className="w-6 h-6 rounded-full border border-slate-300 hover:scale-110 transition"
                    style={{ background: c }}
                  />
                ))}
              </div>
              <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
                <span className="text-[11px] text-slate-500">自定义颜色</span>
                <input
                  type="color"
                  defaultValue={
                    /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(currentProps.color || '') ? currentProps.color : '#111827'
                  }
                  onChange={(e) => applyStyle({ color: e.target.value })}
                  className="w-7 h-6 rounded cursor-pointer border border-slate-300"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
