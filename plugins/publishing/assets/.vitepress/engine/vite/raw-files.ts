import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { isRawFile } from '../documents.ts';

const CONTENT_TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.pdf': 'application/pdf' };

// 원본 파일의 요청에 응답하는 플러그인
// 개발 서버는 html 요청에 VitePress 페이지를 응답하므로, 원본 파일의 요청은 먼저 처리함.
export function rawFilesPlugin(docs: string): Plugin {
  return {
    name: 'docs-files',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = requestedFile(docs, req.url);
        if (!file) return next(); // 원본 파일이 아닌 요청은 Vite가 처리함.

        res.setHeader('Content-Type', CONTENT_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream');
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}

// 요청 주소에 해당하는 문서 폴더의 원본 파일
// 주소의 인코딩이 잘못되었거나 원본 파일이 아니면 undefined를 반환함.
function requestedFile(docs: string, url = ''): string | undefined {
  let file;
  try {
    file = path.join(docs, decodeURIComponent(url.split('?')[0]));
  } catch {
    return undefined;
  }
  return file.startsWith(docs + path.sep) && isRawFile(file) ? file : undefined;
}
