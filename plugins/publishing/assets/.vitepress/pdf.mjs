// 문서 1편이나 폴더 전체를 VitePress 사이트와 같은 테마의 PDF로 내보내는 스크립트
// 사이트를 빌드하거나 개발 서버를 실행하지 않아도 사용할 수 있음.
// 사용법: npm run pdf -- <문서.md 또는 폴더> [출력.pdf] --title "<제목>" --author "<작성자>"
// - 상대 경로는 npm을 실행한 폴더를 기준으로 해석함. 출력 파일을 생략하면 문서나 폴더의 이름으로 다운로드 폴더에 저장함.
// - PDF에는 표지와 목차를 추가함. 목차에는 문서가 여러 편이면 H2까지, 1편이면 H3까지 넣음.
// - --title은 표지와 PDF 속성의 제목, --author는 표지의 작성자이며 둘 다 필수임. 표지의 날짜는 PDF를 생성한 날임.

import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import puppeteer from 'puppeteer-core';
import { createMarkdownRenderer, resolveConfig } from 'vitepress';

const MIN_BROWSER = 131; // 쪽 번호를 넣는 @page의 여백 영역을 지원하는 첫 Chrome 버전
const PRINT_WIDTH = 673; // pdf.css의 A4 폭에서 좌우 여백을 뺀 178mm의 px 값
const USAGE = '사용법: npm run pdf -- <문서.md 또는 폴더> [출력.pdf] --title "<제목>" --author "<작성자>"';

function fail(message) {
  throw new Error(message);
}

const escapeHtml = (text) => text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/* ---------- 대상 문서 ---------- */

// 명령에서 지정한 문서나 폴더의 실제 경로
function resolveTarget(targetArg, cwd) {
  const given = path.resolve(cwd, targetArg);
  if (!fs.existsSync(given)) fail(`문서나 폴더가 없다: ${given}`);
  return fs.realpathSync.native(given);
}

// 지정한 문서나 폴더가 .vitepress가 있는 폴더의 밖에 있으면 --docs 옵션을 추가하는 함수
// config.mjs는 --docs의 값을 문서 폴더로 사용함.
function useDocsFolder(target, root) {
  const folder = fs.statSync(target).isDirectory() ? target : path.dirname(target);
  const relative = path.relative(root, folder);
  if (relative.startsWith('..') || path.isAbsolute(relative)) process.argv.push('--docs', folder);
}

// 사이트에 포함된 문서 중 PDF로 내보낼 문서의 목록
// 폴더 번호 순서로 정렬하며, 한 폴더에서는 폴더와 이름이 같은 본문을 부록보다 앞에 둠.
function selectPages(pages, target) {
  const key = (page) => page.replace(/\.md$/, '').split('/');
  const compare = (a, b) => {
    const i = a.findIndex((name, n) => name !== b[n]);
    return i < 0 || b[i] === undefined ? a.length - b.length : a[i] < b[i] ? -1 : 1;
  };

  return pages
    .filter((page) => target === '' || page === target || page.startsWith(`${target}/`))
    .sort((a, b) => compare(key(a), key(b)));
}

function outputPath(output, target, cwd) {
  if (output) return path.resolve(cwd, output);
  const downloads = path.join(os.homedir(), 'Downloads');
  return path.join(fs.existsSync(downloads) ? downloads : cwd, `${path.basename(target, '.md')}.pdf`);
}

/* ---------- HTML ---------- */

// ① 사이트와 같은 마크다운 설정으로 문서를 HTML로 변환하는 함수
async function renderNotes(config, pages) {
  const md = await createMarkdownRenderer(config.srcDir, config.markdown, '/', config.logger);
  const notes = [];
  for (const page of pages) {
    const file = path.join(config.srcDir, page);
    const env = { path: file, relativePath: page, cleanUrls: false };
    const source = fs.readFileSync(file, 'utf8');
    const html = await (md.renderAsync ? md.renderAsync(source, env) : md.render(source, env));
    notes.push({ url: pathToFileURL(file).href.replace(/\.md$/, '.html'), html });
  }
  return notes;
}

// 사이트 테마와 PDF용 CSS 파일의 목록
function styleSheets() {
  const vitepress = path.dirname(createRequire(import.meta.url).resolve('vitepress/package.json'));
  const styles = path.join(vitepress, 'dist/client/theme-default/styles');
  const css = [
    ...['fonts', 'vars', 'base', 'utils'].map((name) => path.join(styles, `${name}.css`)),
    ...['custom-block', 'vp-code', 'vp-code-group', 'vp-doc'].map((name) => path.join(styles, 'components', `${name}.css`)),
    path.join(import.meta.dirname, 'theme/custom.css'),
    path.join(import.meta.dirname, 'theme/pdf.css'),
  ];

  const missing = css.filter((file) => !fs.existsSync(file));
  if (missing.length) fail(`VitePress의 테마 파일이 없다: ${missing.join(', ')}`);
  return css;
}

// ② 변환한 문서를 HTML 하나로 합치고 사이트 테마와 PDF용 CSS를 연결하는 함수
function buildHtml(notes) {
  const links = styleSheets().map((file) => `<link rel="stylesheet" href="${pathToFileURL(file)}">`).join('\n');
  const body = notes.map((note) => `<section class="note">${note.html}</section>`).join('\n');
  return `<!doctype html><html lang="ko-KR"><head><meta charset="utf-8">\n${links}\n</head><body><main class="vp-doc">${body}</main></body></html>`;
}

// 표지와 목차의 HTML
// 쪽 번호를 아직 모르는 제목(pageOf에 없는 제목)에는 00을 표시함.
function frontMatter(title, info, headings, pageOf) {
  const rows = headings.map(({ id, text, level }) => {
    const label = level === 1 ? `<b>${escapeHtml(text)}</b>` : escapeHtml(text);
    const indent = ['', 'sub', 'sub2'][level - 1];
    return `<div class="${indent}"><a href="#${id}">${label}</a><span class="dots"></span><span>${pageOf.get(id) ?? '00'}</span></div>`;
  });

  return `<div class="cover"><h1>${escapeHtml(title)}</h1>${info.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}</div>
<div class="toc"><h2>목차</h2>${rows.join('')}</div>`;
}

/* ---------- 브라우저 안에서 실행하는 함수: 모듈의 다른 함수 참조 불가 ---------- */

// 웹에서만 사용하는 요소를 지우고 이미지와 링크의 주소를 PDF에 맞게 바꾸는 함수
// 목차에 넣을 제목의 목록을 반환함.
function preparePage({ urls, rootUrl, publicUrl }) {
  const decode = (text) => {
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  };
  const resolve = (ref, base, root) => (/^\/(?!\/)/.test(ref) ? new URL(`.${ref}`, root) : new URL(ref, base));
  const text = (element) => element.textContent.replace(/​/g, '').trim();

  // 모든 id를 번호로 바꾸는 함수
  // 여러 문서에 같은 id가 있을 수 있고, 한글 id는 PDF의 위치 이름으로 쓰기 어려우므로 바꿈.
  const renumberIds = (sections) => sections.map((section, n) => {
    const map = new Map();
    section.id = `n${n}`;
    section.querySelectorAll('[id]').forEach((e, i) => {
      map.set(e.id, `n${n}-${i}`);
      e.id = `n${n}-${i}`;
    });
    return map;
  });

  // 다른 문서로 가는 링크를 PDF 안의 위치로 연결하는 함수
  // PDF에 포함되지 않은 문서로 가는 링크는 지우고 글자만 남김.
  const relinkAnchors = (section, n, ids, numbers) => {
    section.querySelectorAll('a[href]').forEach((a) => {
      const url = resolve(a.getAttribute('href'), urls[n], rootUrl);
      if (url.protocol !== 'file:') return;
      const target = numbers.get(decode(url.href.split('#')[0]));
      if (target === undefined) a.replaceWith(...a.childNodes);
      else a.setAttribute('href', `#${ids[target].get(decode(url.hash.slice(1))) ?? `n${target}`}`);
    });
  };

  const resolveImages = (section, n) => {
    section.querySelectorAll('img[src]').forEach((img) => {
      img.src = resolve(img.getAttribute('src'), urls[n], publicUrl).href;
    });
  };

  const listHeadings = (sections) => {
    const depth = sections.length > 1 ? 'h2' : 'h2, h3';
    return sections.flatMap((section, n) => [
      { id: `n${n}`, text: text(section.querySelector('h1') ?? section), level: 1 },
      ...[...section.querySelectorAll(depth)].filter((h) => h.id).map((h) => ({ id: h.id, text: text(h), level: Number(h.tagName[1]) })),
    ]);
  };

  document.querySelectorAll('.header-anchor, button.copy, span.lang').forEach((e) => e.remove());
  const sections = [...document.querySelectorAll('.note')];
  const ids = renumberIds(sections);
  const numbers = new Map(urls.map((url, n) => [decode(url), n]));
  sections.forEach((section, n) => {
    resolveImages(section, n);
    relinkAnchors(section, n, ids, numbers);
  });

  return listHeadings(sections);
}

// 표시하지 못한 그림의 주소 목록
async function findBrokenImages() {
  const images = [...document.images];
  await Promise.all(images.map((img) => img.decode().catch(() => {})));
  return images.filter((img) => !img.naturalWidth).map((img) => decodeURI(img.src));
}

// 종이의 폭을 넘는 표를 폭에 맞게 축소하는 함수
async function shrinkTables() {
  await document.fonts.ready;
  for (const table of document.querySelectorAll('.note table')) {
    if (table.scrollWidth > table.clientWidth + 1) table.style.zoom = Math.floor((table.clientWidth / table.scrollWidth) * 100) / 100;
  }
}

// 기존 표지와 목차를 새 표지와 목차로 교체하는 함수
function replaceFrontMatter(front) {
  document.querySelectorAll('.cover, .toc').forEach((e) => e.remove());
  document.querySelector('main').insertAdjacentHTML('afterbegin', front);
}

/* ---------- 브라우저와 PDF ---------- */

function findBrowser() {
  const windows = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const found = [
    process.env.CHROME_PATH,
    ...windows.map((dir) => path.join(dir, 'Google/Chrome/Application/chrome.exe')),
    ...windows.map((dir) => path.join(dir, 'Microsoft/Edge/Application/msedge.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/microsoft-edge',
  ].find((file) => file && fs.existsSync(file));
  return found ?? fail('Chrome이나 Edge를 찾지 못했다. 환경 변수 CHROME_PATH에 실행 파일의 경로를 지정한다.');
}

async function checkBrowserVersion(browser) {
  const version = await browser.version();
  if (Number(version.match(/\/(\d+)/)?.[1]) < MIN_BROWSER) fail(`Chrome이나 Edge ${MIN_BROWSER} 이상이 필요하다. 현재 버전: ${version}`);
}

// ②에서 합친 HTML을 인쇄용 설정으로 연 브라우저 탭
async function openTab(browser, html) {
  const tab = await browser.newPage();
  await tab.setViewport({ width: PRINT_WIDTH, height: 1000 });
  await tab.emulateMediaType('print');
  await tab.goto(pathToFileURL(html).href, { waitUntil: 'load' });
  return tab;
}

// 탭에 연 본문을 PDF에 맞게 고치는 함수
// 목차에 넣을 제목의 목록과 표시하지 못한 그림의 목록을 반환함.
async function preparePdf(tab, notes, srcDir, title) {
  const directory = (dir) => pathToFileURL(dir + path.sep).href;
  const headings = await tab.evaluate(preparePage, {
    urls: notes.map((note) => note.url),
    rootUrl: directory(srcDir),
    publicUrl: directory(path.join(srcDir, 'public')),
  });
  await tab.evaluate((text) => { document.title = text; }, title);

  const broken = await tab.evaluate(findBrokenImages);
  await tab.evaluate(shrinkTables);
  return { headings, broken };
}

// PDF의 제목별 쪽 번호와 전체 쪽 수
async function readPages(file) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0 }).promise;
  const destinations = await doc.getDestinations();
  const pageOf = new Map();
  for (const [id, [ref]] of destinations instanceof Map ? destinations : Object.entries(destinations)) {
    pageOf.set(id, (typeof ref === 'object' ? await doc.getPageIndex(ref) : ref) + 1);
  }
  return { pageOf, count: doc.numPages };
}

// ③ 표지와 목차를 넣은 PDF를 저장하고 제목별 쪽 번호를 반환하는 함수
async function savePdf(tab, out, front) {
  await tab.evaluate(replaceFrontMatter, front);
  await tab.pdf({ path: out, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true, timeout: 600_000 });
  return readPages(out);
}

// ④ 목차에 쪽 번호를 넣어 PDF를 다시 저장하는 함수
// 쪽 번호의 자릿수가 달라져 목차의 줄 수가 바뀌면 본문의 쪽 번호도 바뀌므로, 쪽 번호가 같아질 때까지 반복함.
async function saveWithPageNumbers(tab, out, title, info, headings) {
  let result = await savePdf(tab, out, frontMatter(title, info, headings, new Map()));
  for (let stable = false, n = 0; !stable; n++) {
    if (n === 3) fail('목차와 본문의 쪽 번호가 일치하지 않는다.');
    const next = await savePdf(tab, out, frontMatter(title, info, headings, result.pageOf));
    stable = headings.every(({ id }) => next.pageOf.has(id) && next.pageOf.get(id) === result.pageOf.get(id));
    result = next;
  }
  return result;
}

/* ---------- 실행 ---------- */

async function exportPdf(targetArg, output, title, author) {
  const cwd = process.env.INIT_CWD ?? process.cwd();
  const target = resolveTarget(targetArg, cwd);
  const root = fs.realpathSync.native(path.dirname(import.meta.dirname));
  useDocsFolder(target, root);

  const config = await resolveConfig(root, 'build', 'production');
  const pages = selectPages(config.pages, path.relative(config.srcDir, target).replaceAll('\\', '/'));
  if (!pages.length) fail(`사이트에 포함된 문서가 없다: ${target}`);
  const out = outputPath(output, target, cwd);
  const info = [author, new Date().toLocaleDateString('sv-SE')];
  const notes = await renderNotes(config, pages);

  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'md-docs-pdf-'));
  const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true });
  try {
    await checkBrowserVersion(browser);
    const html = path.join(temp, 'index.html');
    fs.writeFileSync(html, buildHtml(notes));
    const tab = await openTab(browser, html);
    const { headings, broken } = await preparePdf(tab, notes, config.srcDir, title);

    const result = await saveWithPageNumbers(tab, out, title, info, headings);
    console.log(`${out}\n문서 ${pages.length}편, ${result.count}쪽, ${(fs.statSync(out).size / 1e6).toFixed(1)}MB`);
    if (broken.length) fail(`표시하지 못한 그림 ${broken.length}개:\n${broken.join('\n')}`);
  } finally {
    await browser.close();
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

// 명령줄 인자: 대상, 출력 파일, 제목, 작성자
function readArgs() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { title: { type: 'string' }, author: { type: 'string' } } });
  const [target, output, ...rest] = positionals;
  const [title, author] = [values.title?.trim(), values.author?.trim()];
  if (!target || rest.length || !title || !author) fail(USAGE);
  return { target, output, title, author };
}

try {
  const { target, output, title, author } = readArgs();
  await exportPdf(target, output, title, author);
} catch (error) {
  console.error(`pdf: ${error.code?.startsWith?.('ERR_PARSE_ARGS') ? `${error.message}\n${USAGE}` : error.message}`);
  process.exitCode = 1;
}
