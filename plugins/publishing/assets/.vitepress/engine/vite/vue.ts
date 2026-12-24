import type { Plugin } from 'vite';

// Vue를 .vitepress와 함께 설치한 node_modules에서 찾는 플러그인
// --docs로 지정한 문서 폴더에는 보통 node_modules가 없어 Vue를 찾을 수 없음.
// 그래서 이 파일의 위치를 기준으로 Vue를 찾음.
export function vuePlugin(docs: string): Plugin {
  return {
    name: 'docs-vue',
    enforce: 'pre',
    configResolved({ optimizeDeps }) {
      // Vite는 문서 폴더에서 이 항목들을 찾지 못해 서버를 시작할 때 경고를 출력하므로 목록에서 제외함.
      // 미리 번들링하지 않아도 사이트는 정상으로 동작함.
      optimizeDeps.include = optimizeDeps.include?.filter((name) => !name.startsWith('vitepress > '));
    },
    resolveId(source, importer, options) {
      if (/^vue(\/|$)/.test(source) && importer?.startsWith(docs.replaceAll('\\', '/'))) {
        return this.resolve(source, import.meta.filename, { ...options, skipSelf: true });
      }
    },
  };
}
