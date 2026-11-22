import { readFileSync } from 'node:fs';

// styles.css is a list of @imports; tests read the sheets it pulls in, in order.
export function readCss(name = 'styles.css', seen = new Set()) {
  const url = new URL(`../src/${name}`, import.meta.url);
  if (seen.has(url.href)) return '';
  seen.add(url.href);
  const text = readFileSync(url, 'utf8');
  return text.replace(/@import\s+['"]\.\/([^'"]+)['"];/g, (_, file) => readCss(file, seen));
}
