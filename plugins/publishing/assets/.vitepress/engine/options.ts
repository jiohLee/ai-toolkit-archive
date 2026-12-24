// 명령줄, 환경 변수, docs.config.ts의 값을 읽어 옵션으로 합치는 모듈
// process.argv와 process.env는 이 파일에서만 읽음. 다른 파일의 함수는 필요한 값을 인자로 받음.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import docsConfig from '../docs.config.ts';

// 사용자가 docs.config.ts에 적는 값
export interface DocsConfig {
  title?: string;
  port?: number;
  exclude: string[];
}

export interface SiteOptions {
  docs: string; // 문서 폴더의 실제 경로
  external: boolean; // 문서 폴더가 .vitepress가 있는 폴더와 다른지 여부
  cacheDir: string;
  outDir: string;
  title?: string;
  port?: number;
  hosts?: string[]; // --host로 접속을 허용한 도메인. --host가 없으면 undefined
  exclude: string[];
}

export interface PdfOptions {
  target: string; // 내보낼 문서나 폴더의 실제 경로
  output: string;
  title: string;
  author: string;
  browsers: string[]; // 실행 파일을 찾을 경로. 앞에 있는 경로를 먼저 사용함.
}

const PDF_USAGE = '사용법: npm run pdf -- <문서.md 또는 폴더> [출력.pdf] --title "<제목>" --author "<작성자>"';

const vitepressDir = path.dirname(import.meta.dirname);
const root = fs.realpathSync.native(path.dirname(vitepressDir));

// 명령에 적은 상대 경로의 기준. npm을 실행한 폴더
const workingDir = () => process.env.INIT_CWD ?? process.cwd();

// 명령줄 옵션 뒤의 값 전체(예: --host example.com docs.example.com)
// 명령에서 지정한 포트가 package.json의 포트보다 우선하도록, 같은 옵션이 여러 번 있으면 마지막 옵션을 사용함.
function optionValues(name: string): string[] | undefined {
  const argv = process.argv;
  const index = argv.findLastIndex((arg) => arg === `--${name}` || arg.startsWith(`--${name}=`));
  if (index < 0) return undefined;
  if (argv[index].includes('=')) return [argv[index].slice(argv[index].indexOf('=') + 1)];

  const values = argv.slice(index + 1);
  const end = values.findIndex((arg) => arg.startsWith('--'));
  return end < 0 ? values : values.slice(0, end);
}

/* ---------- 사이트 ---------- */

// 문서 폴더에 따라 달라지는 값
// 다른 문서 폴더의 캐시와 빌드 결과가 섞이지 않도록 폴더마다 다른 이름을 사용함.
function docsFolder(folder: string) {
  const docs = fs.realpathSync.native(folder);
  const external = docs !== root;
  const id = external ? `${path.basename(docs)}-${createHash('sha256').update(docs).digest('hex').slice(0, 8)}` : '';
  return { docs, external, cacheDir: path.join(vitepressDir, 'cache', id), outDir: path.join(vitepressDir, 'dist', id) };
}

// 사이트의 옵션
// --docs를 지정하지 않으면 .vitepress가 있는 폴더를 문서 폴더로 사용함.
export function readSiteOptions(): SiteOptions {
  const docs = optionValues('docs')?.[0];
  const port = optionValues('port')?.[0] ?? docsConfig.port;
  return {
    ...docsFolder(docs ? path.resolve(workingDir(), docs) : root),
    title: optionValues('title')?.[0] ?? docsConfig.title,
    port: port === undefined ? undefined : Number(port),
    hosts: optionValues('host'),
    exclude: docsConfig.exclude,
  };
}

/* ---------- PDF ---------- */

// PDF로 내보낼 문서가 있는 사이트의 옵션
// 문서가 .vitepress가 있는 폴더의 밖에 있으면 그 문서의 폴더를 문서 폴더로 사용함.
export function siteOptionsFor(target: string): SiteOptions {
  const folder = fs.statSync(target).isDirectory() ? target : path.dirname(target);
  const relative = path.relative(root, folder);
  const outside = relative.startsWith('..') || path.isAbsolute(relative);
  return { ...docsFolder(outside ? folder : root), exclude: docsConfig.exclude };
}

// PDF 명령의 옵션
export function readPdfOptions(): PdfOptions {
  const { values, positionals } = parsePdfArgs();
  const [targetArg, output, ...rest] = positionals;
  const [title, author] = [values.title?.trim(), values.author?.trim()];
  if (!targetArg || rest.length || !title || !author) throw new Error(PDF_USAGE);

  const target = resolveTarget(targetArg);
  return { target, output: outputPath(output, target), title, author, browsers: browserPaths() };
}

function parsePdfArgs() {
  try {
    return parseArgs({ allowPositionals: true, options: { title: { type: 'string' }, author: { type: 'string' } } });
  } catch (error) {
    throw new Error(`${(error as Error).message}\n${PDF_USAGE}`);
  }
}

function resolveTarget(targetArg: string): string {
  const given = path.resolve(workingDir(), targetArg);
  if (!fs.existsSync(given)) throw new Error(`문서나 폴더가 없다: ${given}`);
  return fs.realpathSync.native(given);
}

// 출력 파일을 지정하지 않으면 문서나 폴더의 이름으로 다운로드 폴더에 저장함.
function outputPath(output: string | undefined, target: string): string {
  if (output) return path.resolve(workingDir(), output);
  const downloads = path.join(os.homedir(), 'Downloads');
  return path.join(fs.existsSync(downloads) ? downloads : workingDir(), `${path.basename(target, '.md')}.pdf`);
}

function browserPaths(): string[] {
  const { CHROME_PATH, PROGRAMFILES, LOCALAPPDATA } = process.env;
  const windows = [PROGRAMFILES, process.env['PROGRAMFILES(X86)'], LOCALAPPDATA].filter((dir) => dir !== undefined);
  return [
    ...(CHROME_PATH ? [CHROME_PATH] : []),
    ...windows.map((dir) => path.join(dir, 'Google/Chrome/Application/chrome.exe')),
    ...windows.map((dir) => path.join(dir, 'Microsoft/Edge/Application/msedge.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/microsoft-edge',
  ];
}
