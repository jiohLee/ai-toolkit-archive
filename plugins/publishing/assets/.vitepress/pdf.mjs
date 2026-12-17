// VitePress 사이트의 문서 1편이나 폴더 전체를 PDF로 내보낸다. 사이트의 빌드와 개발 서버는 필요하지 않다.
// 사용법: npm run pdf -- <문서.md 또는 폴더> [출력.pdf] [--toc]
// - 상대 경로의 기준은 npm을 실행한 폴더이다. 출력 파일을 생략하면 다운로드 폴더에 문서나 폴더의 이름으로 저장한다.
// - 문서가 2편 이상이면 표지와 목차를 넣는다. 문서 1편에 넣으려면 --toc를 지정한다.

import { execFileSync } from 'node:child_process';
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

function fail(message) {
  throw new Error(message);
}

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

// 사이트에 포함된 문서 중 대상 아래의 문서를 폴더 번호 순서로 반환한다. 폴더와 이름이 같은 본문이 부록보다 앞에 온다.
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

function git(cwd, ...args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

const escapeHtml = (text) => text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// ① 문서를 사이트와 같은 마크다운 설정으로 변환한다.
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

// ② 문서를 HTML 하나로 통합하고 사이트 테마와 PDF용 CSS를 적용한다.
function buildHtml(notes) {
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
  const links = css.map((file) => `<link rel="stylesheet" href="${pathToFileURL(file)}">`).join('\n');
  const body = notes.map((note) => `<section class="note">${note.html}</section>`).join('\n');
  return `<!doctype html><html lang="ko-KR"><head><meta charset="utf-8">\n${links}\n</head><body><main class="vp-doc">${body}</main></body></html>`;
}

// 브라우저에서 실행한다. 웹 전용 요소를 지우고, 이미지와 링크의 주소를 PDF에 맞게 바꾼 뒤 제목 목록을 반환한다.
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

  document.querySelectorAll('.header-anchor, button.copy, span.lang').forEach((e) => e.remove());
  const sections = [...document.querySelectorAll('.note')];
  // 문서마다 같은 id가 있고 한글 id는 PDF의 위치 이름으로 쓰기 어려우므로, 모든 id를 번호로 바꾼다.
  const ids = sections.map((section, n) => {
    const map = new Map();
    section.id = `n${n}`;
    section.querySelectorAll('[id]').forEach((e, i) => {
      map.set(e.id, `n${n}-${i}`);
      e.id = `n${n}-${i}`;
    });
    return map;
  });
  const numbers = new Map(urls.map((url, n) => [decode(url), n]));
  sections.forEach((section, n) => {
    section.querySelectorAll('img[src]').forEach((img) => {
      img.src = resolve(img.getAttribute('src'), urls[n], publicUrl).href;
    });
    section.querySelectorAll('a[href]').forEach((a) => {
      const url = resolve(a.getAttribute('href'), urls[n], rootUrl);
      if (url.protocol !== 'file:') return;
      const target = numbers.get(decode(url.href.split('#')[0]));
      if (target === undefined) a.replaceWith(...a.childNodes); // PDF에 없는 문서
      else a.setAttribute('href', `#${ids[target].get(decode(url.hash.slice(1))) ?? `n${target}`}`);
    });
  });
  const depth = sections.length > 1 ? 'h2' : 'h2, h3';
  return sections.flatMap((section, n) => [
    { id: `n${n}`, text: text(section.querySelector('h1') ?? section), level: 1 },
    ...[...section.querySelectorAll(depth)].filter((h) => h.id).map((h) => ({ id: h.id, text: text(h), level: Number(h.tagName[1]) })),
  ]);
}

// 브라우저에서 실행한다. 종이의 폭을 넘는 표를 축소한다.
async function shrinkTables() {
  await document.fonts.ready;
  for (const table of document.querySelectorAll('.note table')) {
    if (table.scrollWidth > table.clientWidth + 1) table.style.zoom = Math.floor((table.clientWidth / table.scrollWidth) * 100) / 100;
  }
}

function frontMatter(title, info, headings, pageOf) {
  const rows = headings.map(({ id, text, level }) => {
    const label = level === 1 ? `<b>${escapeHtml(text)}</b>` : escapeHtml(text);
    const indent = ['', 'sub', 'sub2'][level - 1];
    return `<div class="${indent}"><a href="#${id}">${label}</a><span class="dots"></span><span>${pageOf.get(id) ?? '00'}</span></div>`;
  });
  return `<div class="cover"><h1>${escapeHtml(title)}</h1>${info.filter(Boolean).map((line) => `<p>${escapeHtml(line)}</p>`).join('')}</div>
<div class="toc"><h2>목차</h2>${rows.join('')}</div>`;
}

async function readPages(file) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0 }).promise;
  const destinations = await doc.getDestinations();
  const pageOf = new Map();
  for (const [id, [ref]] of destinations instanceof Map ? destinations : Object.entries(destinations)) {
    pageOf.set(id, (typeof ref === 'object' ? await doc.getPageIndex(ref) : ref) + 1);
  }
  return { pageOf, count: doc.numPages };
}

async function exportPdf(targetArg, output, forceToc) {
  const cwd = process.env.INIT_CWD ?? process.cwd();
  const given = path.resolve(cwd, targetArg);
  if (!fs.existsSync(given)) fail(`문서나 폴더가 없다: ${given}`);
  const target = fs.realpathSync.native(given);
  const folder = fs.statSync(target).isDirectory() ? target : path.dirname(target);
  const root = fs.realpathSync.native(path.dirname(import.meta.dirname));
  // 대상이 이 사이트의 밖에 있으면, config.mjs가 대상의 폴더를 문서 폴더로 사용하게 한다.
  if (path.relative(root, folder).startsWith('..') || path.isAbsolute(path.relative(root, folder))) process.argv.push('--docs', folder);

  const config = await resolveConfig(root, 'build', 'production');
  const pages = selectPages(config.pages, path.relative(config.srcDir, target).replaceAll('\\', '/'));
  if (!pages.length) fail(`사이트에 포함된 문서가 없다: ${target}`);
  const downloads = path.join(os.homedir(), 'Downloads');
  const out = output ? path.resolve(cwd, output) : path.join(fs.existsSync(downloads) ? downloads : cwd, `${path.basename(target, '.md')}.pdf`);
  const info = [git(folder, 'config', 'user.name'), new Date().toLocaleDateString('sv-SE'), git(folder, 'describe', '--always', '--dirty', '--exclude', '*')];
  const withToc = forceToc || pages.length > 1;
  const notes = await renderNotes(config, pages);

  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'md-docs-pdf-'));
  const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true });
  try {
    const version = await browser.version();
    if (Number(version.match(/\/(\d+)/)?.[1]) < MIN_BROWSER) fail(`Chrome이나 Edge ${MIN_BROWSER} 이상이 필요하다. 현재 버전: ${version}`);
    const html = path.join(temp, 'index.html');
    fs.writeFileSync(html, buildHtml(notes));
    const tab = await browser.newPage();
    await tab.setViewport({ width: PRINT_WIDTH, height: 1000 });
    await tab.emulateMediaType('print');
    await tab.goto(pathToFileURL(html).href, { waitUntil: 'load' });
    const directory = (dir) => pathToFileURL(dir + path.sep).href;
    const headings = await tab.evaluate(preparePage, {
      urls: notes.map((note) => note.url),
      rootUrl: directory(config.srcDir),
      publicUrl: directory(path.join(config.srcDir, 'public')),
    });
    const title = withToc && pages.length > 1 ? headings[0].text.replace(/ 개요$/, '') : headings[0].text;
    await tab.evaluate((text) => { document.title = text; }, title);
    const broken = await tab.evaluate(async () => {
      const images = [...document.images];
      await Promise.all(images.map((img) => img.decode().catch(() => {})));
      return images.filter((img) => !img.naturalWidth).map((img) => decodeURI(img.src));
    });
    await tab.evaluate(shrinkTables);

    // ③ PDF를 생성하고 제목별 쪽 번호를 읽는다.
    const save = async (pageOf) => {
      if (withToc) {
        await tab.evaluate((front) => {
          document.querySelectorAll('.cover, .toc').forEach((e) => e.remove());
          document.querySelector('main').insertAdjacentHTML('afterbegin', front);
        }, frontMatter(title, info, headings, pageOf));
      }
      await tab.pdf({ path: out, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true, timeout: 600_000 });
      return readPages(out);
    };
    let result = await save(new Map());

    // ④ 목차에 쪽 번호를 넣고 다시 생성한다. 쪽 번호의 자릿수 때문에 목차의 줄 수가 바뀌면 반복한다.
    for (let stable = !withToc, n = 0; !stable; n++) {
      if (n === 3) fail('목차와 본문의 쪽 번호가 일치하지 않는다.');
      const next = await save(result.pageOf);
      stable = headings.every(({ id }) => next.pageOf.has(id) && next.pageOf.get(id) === result.pageOf.get(id));
      result = next;
    }
    console.log(`${out}\n문서 ${pages.length}편, ${result.count}쪽, ${(fs.statSync(out).size / 1e6).toFixed(1)}MB`);
    if (broken.length) fail(`표시하지 못한 그림 ${broken.length}개:\n${broken.join('\n')}`);
  } finally {
    await browser.close();
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

const USAGE = '사용법: npm run pdf -- <문서.md 또는 폴더> [출력.pdf] [--toc]';
try {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { toc: { type: 'boolean', default: false } } });
  const [target, output, ...rest] = positionals;
  if (!target || rest.length) fail(USAGE);
  await exportPdf(target, output, values.toc);
} catch (error) {
  console.error(`pdf: ${error.code?.startsWith?.('ERR_PARSE_ARGS') ? `${error.message}\n${USAGE}` : error.message}`);
  process.exitCode = 1;
}
