import puppeteer from 'puppeteer';
import { astToHtml, escapeHtml } from './astToHtml.js';

const PDF_STYLES = `
  * { box-sizing: border-box; }
  body {
    font-family: 'IBM Plex Sans', system-ui, -apple-system, Segoe UI, sans-serif;
    color: #1c1914;
    line-height: 1.6;
    font-size: 11pt;
    margin: 0;
  }
  h1, h2, h3, h4, h5, h6 {
    font-family: 'Source Serif 4', Georgia, serif;
    color: #1c1914;
    margin: 1.25em 0 0.45em;
    line-height: 1.25;
    page-break-after: avoid;
  }
  h1 { font-size: 22pt; border-bottom: 1px solid #d8cfc0; padding-bottom: 0.2em; }
  h2 { font-size: 17pt; }
  h3 { font-size: 13.5pt; }
  h4 { font-size: 12pt; }
  h5 { font-size: 11pt; }
  h6 { font-size: 10pt; color: #6b6358; }
  p {
    margin: 0 0 0.75em;
  }
  pre {
    background: #1a1814;
    color: #f0e6d4;
    padding: 0.85em 1em;
    border-radius: 6px;
    margin: 0.9em 0;
    overflow-x: auto;
    white-space: pre-wrap;
    word-break: break-word;
    page-break-inside: avoid;
  }
  pre code {
    font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 9.5pt;
    line-height: 1.45;
    background: transparent;
  }
  ul, ol {
    margin: 0.5em 0 0.85em;
    padding-left: 1.6em;
  }
  li {
    margin: 0.25em 0;
  }
  li > ul, li > ol {
    margin: 0.25em 0;
  }
`;

/**
 * Wrap compiled AST HTML in a styled HTML document suitable for PDF rendering.
 */
export function buildPdfHtml(ast, { title = 'Document' } = {}) {
  const bodyHtml = astToHtml(ast);
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8" />',
    `<title>${escapeHtml(title)}</title>`,
    `<style>${PDF_STYLES}</style>`,
    '</head>',
    `<body>${bodyHtml}</body>`,
    '</html>',
  ].join('');
}

/**
 * Render a SyncDoc AST to a PDF Buffer via headless Chromium (Puppeteer).
 * Puppeteer is used instead of pdfkit so astToHtml output and CSS styles
 * (headings, monospace code blocks, nested lists) render identically to browser print.
 */
export async function astToPdf(ast, { title = 'Document', launch = puppeteer.launch.bind(puppeteer) } = {}) {
  const html = buildPdfHtml(ast, { title });
  const browser = await launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '20mm', right: '18mm', bottom: '20mm', left: '18mm' },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
