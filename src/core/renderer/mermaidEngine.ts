import mermaid from 'mermaid';
import type { LayoutEngine, ThemeKey } from '../constants';

export interface RenderOptions {
  code: string;
  theme: ThemeKey;
  darkMode: boolean;
  layout: LayoutEngine;
}

export interface RenderResult {
  svg: string;
  skipped?: boolean;
}

class MermaidEngine {
  private lastConfigKey = '';
  private lastRenderKey = '';
  private renderCounter = 0;
  private latestToken = 0;

  private ensureInit(theme: ThemeKey, darkMode: boolean, layout: LayoutEngine) {
    const configKey = `${theme}|${darkMode}|${layout}`;
    if (configKey === this.lastConfigKey) return;
    this.lastConfigKey = configKey;

    const effectiveTheme = darkMode && theme === 'redux' ? 'dark' : theme;
    const isRedux = effectiveTheme === 'redux';

    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: isRedux ? 'base' : effectiveTheme,
      look: 'classic',
      layout,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      elk: {
        mergeEdges: false,
        nodePlacementStrategy: 'BRANDES_KOEPF',
        nodePlacementAlignment: 'BALANCED',
        considerModelOrder: 'NODES_AND_EDGES',
        straightenEdges: true
      } as any,
      fontFamily: 'Inter, "PingFang SC", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif',
      flowchart: {
        htmlLabels: true,
        curve: 'linear',
        nodeSpacing: 50,
        rankSpacing: 60,
        wrappingWidth: 145,
        padding: 16,
        useMaxWidth: false
      },
      sequence: { useMaxWidth: false },
      gantt: { useMaxWidth: false },
      themeVariables: isRedux
        ? {
            primaryColor: '#ffffff',
            primaryTextColor: '#1e293b',
            primaryBorderColor: '#24292f',
            lineColor: '#18181b',
            secondaryColor: '#fdf2ff',
            tertiaryColor: '#eefcf9',
            fontSize: '13px',
            fontFamily: 'Inter, "PingFang SC", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif'
          }
        : undefined
    });
  }

  public invalidateCache() {
    this.lastRenderKey = '';
  }

  public async render(opts: RenderOptions, force = false): Promise<RenderResult | null> {
    const trimmed = opts.code.trim();
    if (!trimmed) {
      this.lastRenderKey = '';
      return { svg: '' };
    }

    const renderKey = `${opts.theme}|${opts.darkMode}|${opts.layout}|${trimmed}`;
    if (!force && renderKey === this.lastRenderKey) {
      return { svg: '', skipped: true };
    }

    const token = ++this.latestToken;
    const id = `mermaid-svg-${++this.renderCounter}`;

    try {
      this.ensureInit(opts.theme, opts.darkMode, opts.layout);
      const { svg } = await mermaid.render(id, trimmed);

      // Discard stale async render if a newer one started
      if (token !== this.latestToken) return null;

      this.lastRenderKey = renderKey;
      return { svg };
    } catch (err) {
      // Remove leftover Mermaid error element from body
      document.getElementById(`d${id}`)?.remove();
      if (token !== this.latestToken) return null;
      throw err;
    }
  }
}

export const mermaidEngine = new MermaidEngine();
