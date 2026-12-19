#!/usr/bin/env node
// PDF의 쪽 수를 출력하고 지정한 쪽을 PNG로 저장하는 스크립트(Windows, Linux, macOS 지원)
// 사용법: node pdf-pages.mjs --modules <설치 폴더> <pdf 파일> <출력 폴더> [쪽 번호 목록, 예: 1,4,12]
// - 설치 폴더: pdfjs-dist와 @napi-rs/canvas가 있는 폴더
// - 쪽 번호 목록: 생략하면 쪽 수만 출력

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

function parseArgs(argv) {
  const opts = { modules: undefined, rest: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--modules') opts.modules = argv[++i];
    else opts.rest.push(argv[i]);
  }
  return opts;
}

// 설치 폴더에 있는 pdfjs-dist의 진입 파일과 @napi-rs/canvas 모듈
// 둘 중 하나라도 없으면 종료 코드 2로 종료함.
function loadModules(require, modules) {
  try {
    return { pdfjsEntry: require.resolve('pdfjs-dist/legacy/build/pdf.mjs'), canvasModule: require('@napi-rs/canvas') };
  } catch {
    console.error(`pdf-pages: ${modules} 에 pdfjs-dist나 @napi-rs/canvas가 없다. npm ci --prefix "${modules}"`);
    process.exit(2);
  }
}

async function openPdf(require, pdfjsEntry, pdfPath) {
  const pdfjs = await import(pathToFileURL(pdfjsEntry).href);
  const pdfjsRoot = path.dirname(require.resolve('pdfjs-dist/package.json'));
  return pdfjs.getDocument({
    data: new Uint8Array(fs.readFileSync(pdfPath)),
    cMapUrl: path.join(pdfjsRoot, 'cmaps') + '/',
    cMapPacked: true,
    standardFontDataUrl: path.join(pdfjsRoot, 'standard_fonts') + '/',
  }).promise;
}

// 요청한 쪽 번호 중 PDF에 실제로 있는 번호
function selectPages(pageList, count) {
  return pageList ? pageList.split(',').map(Number).filter((n) => n >= 1 && n <= count) : [];
}

// 쪽 하나를 PNG로 저장하고 파일 경로를 반환하는 함수
async function renderPage(doc, n, canvasModule, outDir) {
  const page = await doc.getPage(n);
  const viewport = page.getViewport({ scale: 1.5 });
  const canvas = canvasModule.createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: context, viewport }).promise;

  const out = path.join(outDir, `p${n}.png`);
  fs.writeFileSync(out, await canvas.encode('png'));
  return out;
}

async function main() {
  const { modules, rest } = parseArgs(process.argv.slice(2));
  const [pdfPath, outDir, pageList] = rest;
  if (!modules || !pdfPath || !outDir) {
    console.error('사용법: node pdf-pages.mjs --modules <설치 폴더> <pdf 파일> <출력 폴더> [1,4,12]');
    process.exit(2);
  }

  const require = createRequire(path.resolve(modules, 'package.json'));
  const { pdfjsEntry, canvasModule } = loadModules(require, modules);
  const doc = await openPdf(require, pdfjsEntry, pdfPath);
  console.log('pages:', doc.numPages);

  fs.mkdirSync(outDir, { recursive: true });
  for (const n of selectPages(pageList, doc.numPages)) console.log(await renderPage(doc, n, canvasModule, outDir));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
