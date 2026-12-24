// Chrome이나 Edge를 실행하여 HTML을 PDF로 저장하는 함수

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { frontMatter, type Note } from './html.ts';
import { findBrokenImages, preparePage, replaceFrontMatter, shrinkTables, type Heading } from './page-scripts.ts';

interface Pages {
  pageOf: Map<string, number>; // 제목의 id별 쪽 번호
  count: number;
}

// pdfjs-dist의 타입 선언에 없는 위치 정보. 첫 값은 쪽의 참조나 0부터 세는 쪽 번호
type Destination = [ref: Parameters<pdfjs.PDFDocumentProxy['getPageIndex']>[0] | number, ...rest: unknown[]];
type Destinations = Record<string, Destination>;

const MIN_BROWSER = 131; // 쪽 번호를 넣는 @page의 여백 영역을 지원하는 첫 Chrome 버전
const PRINT_WIDTH = 673; // pdf.css의 A4 폭에서 좌우 여백을 뺀 178mm의 px 값

// 경로 목록에서 처음 찾은 브라우저를 실행하는 함수
export async function launchBrowser(paths: string[]): Promise<Browser> {
  const executablePath = paths.find((file) => fs.existsSync(file));
  if (!executablePath) throw new Error('Chrome이나 Edge를 찾지 못했다. 환경 변수 CHROME_PATH에 실행 파일의 경로를 지정한다.');

  const browser = await puppeteer.launch({ executablePath, headless: true });
  try {
    await checkBrowserVersion(browser);
    return browser;
  } catch (error) {
    await browser.close();
    throw error;
  }
}

async function checkBrowserVersion(browser: Browser): Promise<void> {
  const version = await browser.version();
  if (Number(version.match(/\/(\d+)/)?.[1]) < MIN_BROWSER) throw new Error(`Chrome이나 Edge ${MIN_BROWSER} 이상이 필요하다. 현재 버전: ${version}`);
}

// ②에서 합친 HTML을 인쇄용 설정으로 연 브라우저 탭
export async function openTab(browser: Browser, html: string): Promise<Page> {
  const tab = await browser.newPage();
  await tab.setViewport({ width: PRINT_WIDTH, height: 1000 });
  await tab.emulateMediaType('print');
  await tab.goto(pathToFileURL(html).href, { waitUntil: 'load' });
  return tab;
}

// 탭에 연 본문을 PDF에 맞게 고치는 함수
// 목차에 넣을 제목의 목록과 표시하지 못한 그림의 목록을 반환함.
export async function preparePdf(tab: Page, notes: Note[], docs: string, title: string) {
  const directory = (dir: string) => pathToFileURL(dir + path.sep).href;
  const headings = await tab.evaluate(preparePage, {
    urls: notes.map((note) => note.url),
    rootUrl: directory(docs),
    publicUrl: directory(path.join(docs, 'public')),
  });
  await tab.evaluate((text) => { document.title = text; }, title);

  const broken = await tab.evaluate(findBrokenImages);
  await tab.evaluate(shrinkTables);
  return { headings, broken };
}

// PDF의 제목별 쪽 번호와 전체 쪽 수
async function readPages(file: string): Promise<Pages> {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0 }).promise;
  const destinations = (await doc.getDestinations()) as Destinations | Map<string, Destination>;
  const pageOf = new Map<string, number>();
  for (const [id, [ref]] of destinations instanceof Map ? destinations : Object.entries(destinations)) {
    pageOf.set(id, (typeof ref === 'object' ? await doc.getPageIndex(ref) : ref) + 1);
  }
  return { pageOf, count: doc.numPages };
}

// ③ 표지와 목차를 넣은 PDF를 저장하고 제목별 쪽 번호를 반환하는 함수
async function savePdf(tab: Page, out: string, front: string): Promise<Pages> {
  await tab.evaluate(replaceFrontMatter, front);
  await tab.pdf({ path: out, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true, timeout: 600_000 });
  return readPages(out);
}

// ④ 목차에 쪽 번호를 넣어 PDF를 다시 저장하는 함수
// 쪽 번호의 자릿수가 달라져 목차의 줄 수가 바뀌면 본문의 쪽 번호도 바뀌므로, 쪽 번호가 같아질 때까지 반복함.
export async function saveWithPageNumbers(tab: Page, out: string, title: string, info: string[], headings: Heading[]): Promise<Pages> {
  let result = await savePdf(tab, out, frontMatter(title, info, headings, new Map()));
  for (let stable = false, n = 0; !stable; n++) {
    if (n === 3) throw new Error('목차와 본문의 쪽 번호가 일치하지 않는다.');
    const next = await savePdf(tab, out, frontMatter(title, info, headings, result.pageOf));
    stable = headings.every(({ id }) => next.pageOf.has(id) && next.pageOf.get(id) === result.pageOf.get(id));
    result = next;
  }
  return result;
}
