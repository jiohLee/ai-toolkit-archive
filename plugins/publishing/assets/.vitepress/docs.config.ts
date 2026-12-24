import type { DocsConfig } from './engine/options.ts';

// 이 저장소의 사이트 설정. 설치한 뒤 직접 고칠 수 있으며, 업데이트해도 유지됨.
// 명령에서 --title이나 --port를 지정하면 명령의 값을 먼저 사용함.
const config: DocsConfig = {
  // title: '사이트 제목', // 지정하지 않으면 문서 폴더의 이름을 사용함.
  // port: 8100, // 지정하지 않으면 8100부터 비어 있는 첫 포트를 사용함.

  // 사이트와 PDF에서 제외하는 문서. 기본값은 writing의 check-docs.mjs의 isExcluded와 동일
  exclude: ['**/CLAUDE.md', '**/references/**'],
};

export default config;
