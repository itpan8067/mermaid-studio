import { useCallback, useEffect, useRef, useState } from 'react';
import { Code2, Hand, Maximize2, MousePointer2, ZoomIn, ZoomOut } from 'lucide-react';
import { DIRECTION_OPTIONS, LAYOUT_OPTIONS, THEME_OPTIONS, type DirectionKey } from '../../core/constants';
import {
  detectDirection,
  extractClusterId,
  extractNodeId,
  mutateDirection,
  parseEdgeEndpoints
} from '../../core/mutator/codeMutator';
import { mermaidEngine } from '../../core/renderer/mermaidEngine';
import { postProcessSvg } from '../../core/renderer/svgPostProcessor';
import { useEditorStore } from '../../store/useEditorStore';
import { SelectionToolbar } from './SelectionToolbar';

export interface CanvasHandle {
  zoomBy: (factor: number) => void;
  resetZoom: () => void;
  fitToView: () => void;
  getSvgElement: () => SVGSVGElement | null;
}

interface Props {
  canvasRef: React.MutableRefObject<CanvasHandle | null>;
  onApplyCode: (nextCode: string, toastMsg?: string) => void;
}

export function DiagramCanvas({ canvasRef, onApplyCode }: Props) {
  const code = useEditorStore((s) => s.code);
  const autoUpdate = useEditorStore((s) => s.autoUpdate);
  const theme = useEditorStore((s) => s.theme);
  const darkMode = useEditorStore((s) => s.darkMode);
  const layout = useEditorStore((s) => s.layout);
  const panMode = useEditorStore((s) => s.panMode);
  const renderRequestSeq = useEditorStore((s) => s.renderRequestSeq);
  const fitRequestSeq = useEditorStore((s) => s.fitRequestSeq);
  const setTheme = useEditorStore((s) => s.setTheme);
  const setLayout = useEditorStore((s) => s.setLayout);
  const togglePanMode = useEditorStore((s) => s.togglePanMode);
  const toggleEditorVisible = useEditorStore((s) => s.toggleEditorVisible);
  const setSelectedItem = useEditorStore((s) => s.setSelectedItem);
  const setError = useEditorStore((s) => s.setError);
  const showToast = useEditorStore((s) => s.showToast);

  const panelRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const outputRef = useRef<HTMLDivElement>(null);

  const transformRef = useRef({ x: 0, y: 0, zoom: 1 });
  const rafRef = useRef<number | null>(null);
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0 });
  const zoomLabelRef = useRef<HTMLDivElement>(null);

  const [openMenu, setOpenMenu] = useState<'theme' | 'dir' | 'layout' | null>(null);
  const [tbPosSeq, setTbPosSeq] = useState(0);

  const currentDirection = detectDirection(code) || 'TD';
  const dirInfo = DIRECTION_OPTIONS.find((d) => d.key === currentDirection) || DIRECTION_OPTIONS[0];
  const themeInfo = THEME_OPTIONS.find((t) => t.key === theme) || THEME_OPTIONS[0];
  const layoutInfo = LAYOUT_OPTIONS.find((l) => l.key === layout) || LAYOUT_OPTIONS[0];

  const scheduleApplyTransform = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const stage = stageRef.current;
      if (!stage) return;
      const { x, y, zoom } = transformRef.current;
      stage.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${zoom})`;
      if (zoomLabelRef.current) {
        zoomLabelRef.current.textContent = `${Math.round(zoom * 100)}%`;
      }
    });
  }, []);

  const zoomBy = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const ox = clientX !== undefined ? clientX - rect.left : rect.width / 2;
      const oy = clientY !== undefined ? clientY - rect.top : rect.height / 2;
      const t = transformRef.current;
      const nextZoom = Math.min(4, Math.max(0.15, t.zoom * factor));
      const ratio = nextZoom / t.zoom;
      t.x = ox - (ox - t.x) * ratio;
      t.y = oy - (oy - t.y) * ratio;
      t.zoom = nextZoom;
      scheduleApplyTransform();
      setTbPosSeq((n) => n + 1);
    },
    [scheduleApplyTransform]
  );

  const resetZoom = useCallback(() => {
    const vp = viewportRef.current;
    const out = outputRef.current;
    if (!vp || !out) return;
    const rect = vp.getBoundingClientRect();
    const w = out.offsetWidth || 400;
    const h = out.offsetHeight || 300;
    transformRef.current = {
      zoom: 1,
      x: Math.round((rect.width - w) / 2),
      y: Math.round((rect.height - h) / 2)
    };
    scheduleApplyTransform();
    setTbPosSeq((n) => n + 1);
  }, [scheduleApplyTransform]);

  const fitToView = useCallback(() => {
    const vp = viewportRef.current;
    const out = outputRef.current;
    if (!vp || !out) return;
    const rect = vp.getBoundingClientRect();
    const w = out.offsetWidth;
    const h = out.offsetHeight;
    if (!w || !h || !rect.width || !rect.height) return;
    const pad = 48;
    const scaleX = (rect.width - pad * 2) / w;
    const scaleY = (rect.height - pad * 2) / h;
    const zoom = Math.min(1.25, Math.max(0.2, Math.min(scaleX, scaleY)));
    transformRef.current = {
      zoom,
      x: Math.round((rect.width - w * zoom) / 2),
      y: Math.round((rect.height - h * zoom) / 2)
    };
    scheduleApplyTransform();
    setTbPosSeq((n) => n + 1);
  }, [scheduleApplyTransform]);

  useEffect(() => {
    canvasRef.current = {
      zoomBy: (f) => zoomBy(f),
      resetZoom,
      fitToView,
      getSvgElement: () => outputRef.current?.querySelector('svg') || null
    };
  }, [canvasRef, zoomBy, resetZoom, fitToView]);

  // Render Mermaid diagram (debounced when autoUpdate is active)
  const shouldFitNext = useRef(true);
  useEffect(() => {
    shouldFitNext.current = true;
  }, [fitRequestSeq]);

  useEffect(() => {
    if (!autoUpdate && renderRequestSeq === 0) return;
    const delay = code.split('\n').length > 150 ? 400 : 220;
    const timer = window.setTimeout(async () => {
      try {
        const res = await mermaidEngine.render({ code, theme, darkMode, layout });
        if (!res || res.skipped) return;
        const container = outputRef.current;
        if (!container) return;
        container.innerHTML = res.svg;
        setError(null);
        setSelectedItem(null);

        const svgEl = container.querySelector('svg');
        if (svgEl) {
          postProcessSvg(svgEl, code);
        }
        if (shouldFitNext.current) {
          shouldFitNext.current = false;
          requestAnimationFrame(() => fitToView());
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err || 'Invalid Mermaid syntax');
        setError(msg);
      }
    }, autoUpdate ? delay : 0);

    return () => window.clearTimeout(timer);
  }, [code, theme, darkMode, layout, autoUpdate, renderRequestSeq, fitToView, setError, setSelectedItem]);

  // Native wheel zoom (passive: false)
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.1 : 0.9, e.clientX, e.clientY);
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  // Window mousemove/mouseup for panning
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!isPanningRef.current) return;
      transformRef.current.x = e.clientX - panStartRef.current.x;
      transformRef.current.y = e.clientY - panStartRef.current.y;
      scheduleApplyTransform();
    };
    const onUp = () => {
      if (isPanningRef.current) {
        isPanningRef.current = false;
        setTbPosSeq((n) => n + 1);
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [scheduleApplyTransform]);

  // Close top dropdowns on outside click
  useEffect(() => {
    const onDocClick = () => setOpenMenu(null);
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  // SVG selection overlay helpers
  const clearOverlay = useCallback(() => {
    outputRef.current?.querySelector('#node-selection-overlay')?.remove();
  }, []);

  const drawBoxSelection = useCallback(
    (svg: SVGSVGElement, targetEl: Element, shape: SVGGraphicsElement) => {
      clearOverlay();
      const bbox = shape.getBBox();
      const pad = 4;
      const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      overlay.setAttribute('id', 'node-selection-overlay');
      const transform = targetEl.getAttribute('transform');
      if (transform) overlay.setAttribute('transform', transform);

      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', (bbox.x - pad).toFixed(2));
      rect.setAttribute('y', (bbox.y - pad).toFixed(2));
      rect.setAttribute('width', (bbox.width + pad * 2).toFixed(2));
      rect.setAttribute('height', (bbox.height + pad * 2).toFixed(2));
      rect.setAttribute('fill', 'none');
      rect.setAttribute('stroke', '#3b82f6');
      rect.setAttribute('stroke-width', '1.5');
      overlay.appendChild(rect);
      targetEl.parentNode?.appendChild(overlay);
    },
    [clearOverlay]
  );

  const drawEdgeSelection = useCallback(
    (pathEl: SVGPathElement) => {
      clearOverlay();
      const d = pathEl.getAttribute('d');
      if (!d) return;
      const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      overlay.setAttribute('id', 'node-selection-overlay');

      const glow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      glow.setAttribute('d', d);
      glow.setAttribute('fill', 'none');
      glow.setAttribute('stroke', '#3b82f6');
      glow.setAttribute('stroke-width', '7');
      glow.setAttribute('stroke-opacity', '0.32');
      glow.setAttribute('stroke-linecap', 'round');
      overlay.appendChild(glow);

      const hi = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      hi.setAttribute('d', d);
      hi.setAttribute('fill', 'none');
      hi.setAttribute('stroke', '#2563eb');
      hi.setAttribute('stroke-width', '2.2');
      hi.setAttribute('stroke-linecap', 'round');
      overlay.appendChild(hi);

      pathEl.parentNode?.appendChild(overlay);
    },
    [clearOverlay]
  );

  // Single delegated click handler for all SVG elements
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (panMode) return;
    const svg = outputRef.current?.querySelector('svg');
    if (!svg) return;
    const target = e.target as Element;

    // 1. Edge hit target or edge label
    const edgeHit = target.closest('.edge-hit-target, .edgeLabel');
    if (edgeHit) {
      const idxStr = edgeHit.getAttribute('data-edge-idx');
      if (idxStr !== null) {
        const edgeIdx = parseInt(idxStr, 10);
        const pathEl = svg.querySelector<SVGPathElement>(
          `path.flowchart-link[data-edge-idx="${edgeIdx}"], path[data-edge-idx="${edgeIdx}"]:not(.edge-hit-target)`
        );
        if (pathEl) {
          e.stopPropagation();
          drawEdgeSelection(pathEl);
          const { src, tgt } = parseEdgeEndpoints(pathEl, code);
          setSelectedItem({ type: 'edge', edgeIndex: edgeIdx, src, tgt, el: pathEl });
          return;
        }
      }
    }

    // 2. Node
    const nodeEl = target.closest('g.node');
    if (nodeEl) {
      const shape = (nodeEl.querySelector('.label-container, rect, polygon, circle, ellipse, path') ||
        nodeEl) as SVGGraphicsElement;
      if (typeof shape.getBBox === 'function') {
        e.stopPropagation();
        drawBoxSelection(svg, nodeEl, shape);
        setSelectedItem({ type: 'node', id: extractNodeId(nodeEl, code), el: nodeEl });
        return;
      }
    }

    // 3. Cluster / Subgraph
    const clusterEl = target.closest('g.cluster');
    if (clusterEl) {
      const shape = (clusterEl.querySelector('rect') || clusterEl) as SVGGraphicsElement;
      if (typeof shape.getBBox === 'function') {
        e.stopPropagation();
        drawBoxSelection(svg, clusterEl, shape);
        setSelectedItem({ type: 'cluster', id: extractClusterId(clusterEl, code), el: clusterEl });
        return;
      }
    }

    // Empty space click -> clear selection
    clearOverlay();
    setSelectedItem(null);
  };

  const handleDirectionChange = (dir: DirectionKey) => {
    setOpenMenu(null);
    const next = mutateDirection(code, dir);
    if (next) {
      shouldFitNext.current = true;
      onApplyCode(next);
    } else {
      showToast('当前图表类型不支持方向切换');
    }
  };

  const isRedux = !(darkMode && theme === 'redux') && theme === 'redux';
  const isDarkCanvas = darkMode || theme === 'dark';

  return (
    <main
      ref={panelRef}
      id="canvas-panel"
      className={`relative flex-1 min-w-0 h-full overflow-hidden canvas-grid ${
        isDarkCanvas ? 'dark-canvas' : ''
      } ${!panMode ? 'select-mode' : ''}`}
    >
      {/* Top-Left: Toggle Code Panel */}
      <div className="absolute top-3 left-3 z-20">
        <button
          type="button"
          onClick={toggleEditorVisible}
          className="h-8 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/70 dark:hover:bg-rose-900/70 text-[#e11d62] dark:text-rose-300 border border-rose-200/80 dark:border-rose-800 text-xs font-medium flex items-center gap-1.5 shadow-sm transition"
        >
          <span>代码面板</span>
          <Code2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Top-Center: Theme, Direction, Layout Engine (All Centered Dropdowns) */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center gap-2">
        {/* Theme Selector */}
        <div className="relative flex justify-center" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'theme' ? null : 'theme')}
            className="h-9 px-3 rounded-lg bg-[#e8eef5] hover:bg-[#dce6f2] dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center justify-center gap-2 shadow-sm border border-slate-200/70 dark:border-slate-700 transition whitespace-nowrap"
          >
            <span>{themeInfo.label}</span>
            <span className="rainbow-ring">
              <span className="rainbow-ring-inner" />
            </span>
          </button>
          {openMenu === 'theme' && (
            <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 w-36 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-xs font-medium">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setTheme(t.key);
                    setOpenMenu(null);
                  }}
                  className={`w-full px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center justify-center gap-2 transition ${
                    t.key === theme
                      ? 'text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/40'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span>{t.label}</span>
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${t.dot}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Direction Selector */}
        <div className="relative flex justify-center" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'dir' ? null : 'dir')}
            className="h-9 px-3 rounded-lg bg-[#e8eef5] hover:bg-[#dce6f2] dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center justify-center gap-1.5 shadow-sm border border-slate-200/70 dark:border-slate-700 transition whitespace-nowrap"
          >
            <span>{dirInfo.label}</span>
            <span className="font-bold">{dirInfo.arrow}</span>
          </button>
          {openMenu === 'dir' && (
            <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 w-32 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-xs font-medium">
              {DIRECTION_OPTIONS.map((d) => (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => handleDirectionChange(d.key)}
                  className={`w-full px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center justify-center gap-2 transition ${
                    d.key === currentDirection
                      ? 'text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/40'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span>{d.label}</span>
                  <span>{d.arrow}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Layout Engine Dropdown (ELK / Dagre) */}
        <div className="relative flex justify-center" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'layout' ? null : 'layout')}
            title="选择布局引擎"
            className="h-9 px-3 rounded-lg bg-[#e8eef5] hover:bg-[#dce6f2] dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center justify-center gap-1.5 shadow-sm border border-slate-200/70 dark:border-slate-700 transition whitespace-nowrap"
          >
            <span>布局:</span>
            <span className="font-mono font-semibold">{layoutInfo.label}</span>
          </button>
          {openMenu === 'layout' && (
            <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 w-36 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-xs font-medium">
              {LAYOUT_OPTIONS.map((l) => (
                <button
                  key={l.key}
                  type="button"
                  onClick={() => {
                    setLayout(l.key);
                    setOpenMenu(null);
                  }}
                  className={`w-full px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center justify-center gap-2 transition ${
                    l.key === layout
                      ? 'text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/40'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span className="font-mono font-semibold">{l.label}</span>
                  <span className="text-[11px] opacity-75">{l.desc}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right-Edge Mode & Zoom Controls */}
      <div className="absolute right-3 top-1/2 -translate-y-1/2 z-20 bg-white/95 dark:bg-slate-800/95 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-xl shadow-md p-1.5 flex flex-col gap-1">
        <button
          type="button"
          onClick={togglePanMode}
          title="切换手型拖拽 / 箭头编辑模式 (H)"
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${
            panMode
              ? 'bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white'
              : 'bg-blue-50 dark:bg-blue-900/50 text-blue-600 dark:text-blue-300 ring-1 ring-blue-300'
          }`}
        >
          {panMode ? <Hand className="w-4 h-4" /> : <MousePointer2 className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => zoomBy(1.18)}
          title="放大 (Ctrl +)"
          className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(0.84)}
          title="缩小 (Ctrl -)"
          className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={resetZoom}
          title="原始比例 1:1 (Ctrl 0)"
          className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center justify-center transition"
        >
          1:1
        </button>
        <button
          type="button"
          onClick={fitToView}
          title="适应画布 (Shift 1)"
          className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Viewport & GPU-composited Stage */}
      <div
        ref={viewportRef}
        id="canvas-viewport"
        onMouseDown={(e) => {
          if (e.button !== 0 || !panMode) return;
          isPanningRef.current = true;
          panStartRef.current = {
            x: e.clientX - transformRef.current.x,
            y: e.clientY - transformRef.current.y
          };
        }}
        onClick={handleCanvasClick}
        onDoubleClick={() => {
          if (panMode) fitToView();
        }}
        className={`w-full h-full overflow-hidden relative ${
          panMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
        }`}
      >
        <div
          ref={stageRef}
          className="origin-top-left inline-block will-change-transform"
          style={{ transform: 'translate3d(0px, 0px, 0) scale(1)' }}
        >
          <div
            ref={outputRef}
            id="mermaid-output"
            className={`${isRedux ? 'theme-redux-color' : ''} p-10 inline-block`}
          />
        </div>
      </div>

      {/* Bottom-Right Zoom Indicator */}
      <div
        ref={zoomLabelRef}
        className="absolute bottom-3 right-3 z-20 px-2.5 py-1 rounded-md bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-600 dark:text-slate-300 shadow-sm"
      >
        100%
      </div>

      {/* Contextual Floating Edit Toolbar */}
      <SelectionToolbar
        canvasPanelRef={panelRef}
        onApplyCode={onApplyCode}
        positionSeq={tbPosSeq}
      />
    </main>
  );
}
