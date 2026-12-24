// 문서 폴더에 있는 문서와 원본 파일을 구분하는 함수

import fs from 'node:fs';
import path from 'node:path';

// README.md를 폴더의 첫 화면으로 쓰기 위한 index.md의 경로
// 같은 폴더에 index.md가 이미 있으면 undefined를 반환함.
export function readmeToIndex(docs: string, page: string): string | undefined {
  if (!/(^|\/)README\.md$/.test(page)) return undefined;
  const index = page.replace(/README\.md$/, 'index.md');
  return fs.existsSync(path.join(docs, index)) ? undefined : index;
}

// 원본 그대로 열거나 내려받게 할 파일(문서가 링크한 html, pdf, docx 등)인지 여부
// 같은 이름의 .md가 있는 html은 VitePress가 만드는 페이지이므로 원본 파일로 보지 않음.
export function isRawFile(file: string): boolean {
  if (!/\.(html|pdf|docx|xlsx|pptx|zip)$/i.test(file) || !fs.existsSync(file)) return false;
  return !(/\.html$/i.test(file) && fs.existsSync(file.replace(/\.html$/i, '.md')));
}

// 문서가 링크한 원본 파일을 출력 폴더에 복사하는 함수
// build는 .md만 페이지로 만들고 원본 파일은 출력 폴더에 넣지 않으므로 직접 복사함.
export function copyRawFiles(files: Iterable<string>, docs: string, outDir: string): void {
  for (const file of files) {
    const out = path.join(outDir, path.relative(docs, file));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.copyFileSync(file, out);
  }
}
