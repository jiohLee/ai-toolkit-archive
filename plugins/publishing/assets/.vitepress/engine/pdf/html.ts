// 문서를 PDF로 인쇄할 HTML로 만드는 함수

import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createMarkdownRenderer, type MarkdownOptions } from 'vitepress';
import type { Heading } from './page-scripts.ts';

export interface Note {
  url: string;
  html: string;
  title: string;
}

const THEME = path.resolve(import.meta.dirname, '../../theme');

const escapeHtml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

// ① 사이트와 같은 마크다운 설정으로 문서를 HTML로 변환하는 함수
export async function renderNotes(docs: string, markdown: MarkdownOptions | undefined, pages: string[]): Promise<Note[]> {
  const md = await createMarkdownRenderer(docs, markdown);
  const notes: Note[] = [];
  for (const page of pages) {
    const file = path.join(docs, page);
    const env = { path: file, relativePath: page, cleanUrls: false, title: '' };
    const source = fs.readFileSync(file, 'utf8');
    const html = md.render(source, env);
    notes.push({ url: pathToFileURL(file).href.replace(/\.md$/, '.html'), html, title: env.title });
  }
  return notes;
}

// 사이트 테마와 PDF용 CSS 파일의 목록
function styleSheets(): string[] {
  const require = createRequire(import.meta.url);
  const vitepress = path.dirname(require.resolve('vitepress/package.json'));
  const styles = path.join(vitepress, 'dist/client/theme-default/styles');
  const css = [
    ...['fonts', 'vars', 'base', 'utils'].map((name) => path.join(styles, `${name}.css`)),
    ...['custom-block', 'vp-code', 'vp-code-group', 'vp-doc'].map((name) => path.join(styles, 'components', `${name}.css`)),
    require.resolve('katex/dist/katex.min.css'),
    path.join(THEME, 'custom.css'),
    path.join(THEME, 'pdf.css'),
  ];

  const missing = css.filter((file) => !fs.existsSync(file));
  if (missing.length) throw new Error(`VitePress의 테마 파일이 없다: ${missing.join(', ')}`);
  return css;
}

// ② 변환한 문서를 HTML 하나로 합치고 사이트 테마와 PDF용 CSS를 연결하는 함수
export function buildHtml(notes: Note[]): string {
  const links = styleSheets().map((file) => `<link rel="stylesheet" href="${pathToFileURL(file)}">`).join('\n');
  const body = notes.map((note, i) => `<section class="note" style="page: note${i}">${note.html}</section>`).join('\n');
  // 문서마다 Figure와 Table의 번호가 1부터 시작하므로, 쪽마다 위쪽 여백에 문서 제목을 표시함.
  const headers = notes.map(({ title }, i) => `@page note${i} { @top-right { content: ${JSON.stringify(title).replaceAll('<', '\\3c ')}; font-size: 9pt; } }`).join('\n');
  return `<!doctype html><html lang="ko-KR"><head><meta charset="utf-8">\n${links}\n<style>${headers}</style>\n</head><body><main class="vp-doc">${body}</main></body></html>`;
}

// 표지와 목차의 HTML
// 쪽 번호를 아직 모르는 제목(pageOf에 없는 제목)에는 00을 표시함.
export function frontMatter(title: string, info: string[], headings: Heading[], pageOf: Map<string, number>): string {
  const rows = headings.map(({ id, text, level }) => {
    const label = level === 1 ? `<b>${escapeHtml(text)}</b>` : escapeHtml(text);
    const indent = ['', 'sub', 'sub2'][level - 1];
    return `<div class="${indent}"><a href="#${id}">${label}</a><span class="dots"></span><span>${pageOf.get(id) ?? '00'}</span></div>`;
  });

  return `<div class="cover"><h1>${escapeHtml(title)}</h1>${info.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}</div>
<div class="toc"><h2>목차</h2>${rows.join('')}</div>`;
}
