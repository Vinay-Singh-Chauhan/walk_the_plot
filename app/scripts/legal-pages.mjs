// Turns docs/about.md and docs/legal/*.md into the pages /about.html, /privacy.html and /terms.html. Run after editing one:
//   node scripts/legal-pages.mjs
// Handles only the Markdown those files use: headings, paragraphs, lists, tables, images, bold, code and bare links.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Paths are from docs/legal. */
export const LEGAL_PAGES = [
  { source: '../about.md', page: 'about.html' },
  { source: 'privacy-policy.md', page: 'privacy.html' },
  { source: 'terms-of-use.md', page: 'terms.html' },
];

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function inline(text) {
  return escape(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/https:\/\/[^\s)]*[^\s).,]/g, '<a href="$&">$&</a>')
    .replace(/[\w.]+@[\w.]+\w/g, '<a href="mailto:$&">$&</a>')
    .replace(/([Oo]ur) Privacy Policy/g, '$1 <a href="/privacy.html">Privacy Policy</a>')
    .replace(/([Oo]ur) Terms of Use/g, '$1 <a href="/terms.html">Terms of Use</a>');
}

const cells = (row) =>
  row
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());

function block(text) {
  const lines = text.split('\n');
  const heading = /^(#{1,2}) (.+)$/.exec(lines[0]);
  if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
  const image = /^!\[(.+)\]\((\/[\w./-]+)\)$/.exec(lines[0]);
  if (image)
    return `<img src="${image[2]}" alt="${escape(image[1]).replaceAll('"', '&quot;')}" width="1200" height="630" />`;
  if (lines[0].startsWith('1. ')) {
    return `<ol>\n${lines.map((line) => `<li>${inline(line.replace(/^\d+\. /, ''))}</li>`).join('\n')}\n</ol>`;
  }
  if (lines[0].startsWith('- ')) {
    return `<ul>\n${lines.map((line) => `<li>${inline(line.slice(2))}</li>`).join('\n')}\n</ul>`;
  }
  if (lines[0].startsWith('|')) {
    const [head, , ...rows] = lines.map(cells);
    const row = (values) =>
      `<tr>${values.map((value, i) => `<td data-label="${escape(head[i])}">${inline(value)}</td>`).join('')}</tr>`;
    return `<table>\n<thead><tr>${head.map((h) => `<th scope="col">${inline(h)}</th>`).join('')}</tr></thead>\n<tbody>\n${rows.map(row).join('\n')}\n</tbody>\n</table>`;
  }
  return `<p>${lines.map(inline).join('<br />\n')}</p>`;
}

export function renderLegalPage(markdown) {
  const heading = /^# (.+)$/m.exec(markdown)[1];
  const title = heading.includes('Walk the Plot') ? heading : `${heading} · Walk the Plot`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${title}</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="stylesheet" href="/legal.css" />
</head>
<body>
<nav><a href="/">Walk the Plot</a><a href="/about.html">About</a><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a></nav>
<main>
${markdown
  .trim()
  .split(/\n{2,}/)
  .map(block)
  .join('\n')}
</main>
</body>
</html>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = resolve(import.meta.dirname, '../..');
  for (const { source, page } of LEGAL_PAGES) {
    writeFileSync(`${root}/app/public/${page}`, renderLegalPage(readFileSync(`${root}/docs/legal/${source}`, 'utf8')));
  }
}
