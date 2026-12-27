import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NotebookGlyph } from './glyphs.tsx';
import type { NotebookObjectId } from './objects.ts';
import './notebook.css';

const PAINT = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'opacity'];

/**
 * A notebook object as a standalone SVG data URI, coloured by the live theme: for drawing it onto a
 * canvas (the share poster), where page CSS does not reach. Null where the browser cannot do this.
 */
export function glyphDataUri(id: NotebookObjectId, size: number, doc: Document = document): string | null {
  const view = doc.defaultView;
  if (!view || typeof view.XMLSerializer !== 'function') return null;
  const host = doc.createElement('div');
  host.className = 'wtp-nb';
  host.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden;';
  doc.body.append(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(<NotebookGlyph id={id} size={size} />));
    const svg = host.querySelector('svg');
    if (!svg) return null;
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    for (const node of Array.from(svg.querySelectorAll('*'))) {
      const style = view.getComputedStyle(node);
      for (const name of PAINT) {
        const value = style.getPropertyValue(name).trim();
        if (value) node.setAttribute(name, value);
      }
      if (node.tagName.toLowerCase() === 'text') {
        node.setAttribute('font-family', style.fontFamily);
        node.setAttribute('font-weight', style.fontWeight);
        node.setAttribute('font-size', style.fontSize);
      }
      node.removeAttribute('class');
    }
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new view.XMLSerializer().serializeToString(svg))}`;
  } catch {
    return null;
  } finally {
    root.unmount();
    host.remove();
  }
}
