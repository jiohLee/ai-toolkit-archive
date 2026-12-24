import path from 'node:path';
import { slug } from 'github-slugger';
import footnote from 'markdown-it-footnote';
import type { DefaultTheme, UserConfig } from 'vitepress';
import { copyRawFiles, readmeToIndex } from './documents.ts';
import { interpolationRule } from './markdown/interpolation.ts';
import { rawFileLinkRule, readmeLinkRule } from './markdown/links.ts';
import { mathRule } from './markdown/math.ts';
import type { SiteOptions } from './options.ts';
import { addSidebar } from './sidebar.ts';
import { rawFilesPlugin } from './vite/raw-files.ts';
import { serverPlugin } from './vite/server.ts';
import { vuePlugin } from './vite/vue.ts';

// 화면에 표시하는 문구와 목차의 범위
const themeConfig: DefaultTheme.Config = {
  outline: { level: [2, 4], label: '목차' },
  docFooter: { prev: '이전 노트', next: '다음 노트' },
  sidebarMenuLabel: '노트 목록',
  returnToTopLabel: '맨 위로',
  search: {
    provider: 'local',
    options: {
      translations: {
        button: { buttonText: '검색', buttonAriaLabel: '검색' },
        modal: {
          displayDetails: '본문 표시',
          resetButtonTitle: '검색어 지우기',
          backButtonTitle: '닫기',
          noResultsText: '검색 결과 없음:',
          footer: { selectText: '열기', navigateText: '이동', closeText: '닫기' },
        },
      },
    },
  },
};

// 옵션으로 VitePress 설정을 만드는 함수. 사이트와 PDF가 함께 사용함.
export function createSiteConfig(options: SiteOptions): UserConfig<DefaultTheme.Config> {
  const { docs, external, title, exclude } = options;
  const rawFiles = new Set<string>(); // 문서가 링크한 원본 파일. build가 출력 폴더에 복사함.

  const config: UserConfig<DefaultTheme.Config> = {
    lang: 'ko-KR',
    title: title ?? path.basename(docs),
    titleTemplate: title && `${title} | :title`, // 제목을 지정하면 브라우저 탭에 사이트 제목을 문서 제목보다 먼저 표시함.
    appearance: false,
    srcDir: docs,
    srcExclude: exclude,
    cacheDir: options.cacheDir,
    outDir: options.outDir,
    rewrites: (page) => readmeToIndex(docs, page) ?? page,
    markdown: {
      anchor: { slugify: slug }, // GitHub의 앵커 규칙을 따르는 절 링크
      config: (md) => {
        md.use(footnote);
        mathRule(md);
        readmeLinkRule(md, docs);
        rawFileLinkRule(md, docs, rawFiles);
        interpolationRule(md);
      },
    },
    vue: { template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('mjx-') } } }, // 수식의 요소를 Vue 컴포넌트로 찾지 않게 함.
    vite: {
      // --docs로 다른 폴더를 지정하면 SSR에 필요한 패키지를 모두 번들에 포함함.
      // Vite는 문서 폴더에서 찾은 패키지를 번들에 넣지 않지만, 번들은 .vitepress와 함께 설치한 node_modules에서 패키지를 읽음.
      // 그래서 문서 폴더의 상위 폴더에 다른 node_modules가 있으면 두 곳의 패키지 버전이 달라질 수 있음.
      ...(external && { ssr: { noExternal: true } }),
      plugins: [serverPlugin(options), rawFilesPlugin(docs), ...(external ? [vuePlugin(docs)] : [])],
    },
    buildEnd: (site) => copyRawFiles(rawFiles, docs, site.outDir),
    themeConfig,
  };
  return addSidebar(config, docs, exclude);
}
