// 문서의 링크를 사이트에 맞게 바꾸는 마크다운 규칙

import path from 'node:path';
import type { MarkdownRenderer } from 'vitepress';
import { isRawFile, readmeToIndex } from '../documents.ts';

type State = Parameters<Parameters<MarkdownRenderer['core']['ruler']['push']>[1]>[0];

// 문단과 표 안의 링크 토큰
const linkTokens = (state: State) => state.tokens.flatMap((block) => block.children ?? []).filter((token) => token.type === 'link_open');

const isExternalOrRooted = (url: string) => /^([a-z]+:|\/)/i.test(url);

// 링크가 가리키는 파일의 절대 경로
const linkedPath = (state: State, file: string) => path.resolve(path.dirname(state.env.path), decodeURI(file));

// README.md로 가는 링크를 폴더 주소로 바꾸는 규칙
// rewrites로 문서의 주소를 바꿔도 VitePress는 그 문서로 가는 링크를 고치지 않으므로 직접 바꿈.
export function readmeLinkRule(md: MarkdownRenderer, docs: string): void {
  md.core.ruler.push('readme_links', (state) => {
    if (!state.env.path) return;
    for (const token of linkTokens(state)) {
      const [, file, rest] = token.attrGet('href')?.match(/^([^?#]*README\.md)(.*)$/) ?? [];
      if (!file || isExternalOrRooted(file)) continue;

      const page = path.relative(docs, linkedPath(state, file)).split(path.sep).join('/');
      if (page.startsWith('../') || !readmeToIndex(docs, page)) continue;
      token.attrSet('href', `/${path.posix.dirname(page)}/`.replace('/./', '/') + rest);
    }
  });
}

// 원본 파일로 가는 링크에 target이나 download를 지정하고 그 파일을 rawFiles에 추가하는 규칙
// 두 속성 중 하나가 있는 링크에는 VitePress의 주소 변환, 깨진 링크 검사, 사이트 라우터가 적용되지 않음.
export function rawFileLinkRule(md: MarkdownRenderer, docs: string, rawFiles: Set<string>): void {
  md.core.ruler.push('file_links', (state) => {
    if (!state.env.path) return;
    for (const token of linkTokens(state)) {
      const file = token.attrGet('href')?.replace(/[?#].*$/, '');
      if (!file || isExternalOrRooted(file)) continue;

      const source = linkedPath(state, file);
      if (!source.startsWith(docs + path.sep) || !isRawFile(source)) continue;
      rawFiles.add(source);
      if (/\.(html|pdf)$/i.test(file)) token.attrSet('target', '_blank');
      else token.attrSet('download', '');
    }
  });
}
