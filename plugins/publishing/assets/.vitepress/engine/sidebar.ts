import type { DefaultTheme, UserConfig } from 'vitepress';
import { withSidebar } from 'vitepress-sidebar';
import { readmeToIndex } from './documents.ts';

// 폴더 구조로 만든 사이드바를 설정에 추가하는 함수
// 문서를 추가하거나 옮기면 사이드바를 다시 만듦.
export function addSidebar(config: UserConfig<DefaultTheme.Config>, docs: string, exclude: string[]): UserConfig<DefaultTheme.Config> {
  const cwd = process.cwd();
  process.chdir(docs); // vitepress-sidebar는 현재 폴더를 기준으로 문서를 찾음.
  try {
    const site: UserConfig<DefaultTheme.Config> = withSidebar(config, {
      documentRootPath: '.', // '/'로 지정하면 vitepress-sidebar가 파일 변경을 감지하지 못함.
      useTitleFromFileHeading: true,
      useFolderLinkFromSameNameSubFile: true,
      collapsed: true,
      excludeByGlobPattern: exclude, // 패턴이 폴더마다 적용되므로, README.md를 넣으면 하위 폴더의 README.md도 사이드바에서 빠짐.
    });
    const sidebar = site.themeConfig?.sidebar;
    if (Array.isArray(sidebar)) site.themeConfig!.sidebar = linkReadmes(sidebar, docs);
    return site;
  } finally {
    process.chdir(cwd);
  }
}

// 사이드바의 README 항목을 정리하는 함수
// 루트의 README.md는 첫 화면으로 사용하므로 제외하고, 하위 폴더의 README.md는 폴더 주소로 연결함.
function linkReadmes(items: DefaultTheme.SidebarItem[], docs: string): DefaultTheme.SidebarItem[] {
  return items
    .filter((item) => !(item.link === '/README' && readmeToIndex(docs, 'README.md')))
    .map((item) => {
      const isReadme = item.link && readmeToIndex(docs, `${item.link.slice(1)}.md`);
      const link = isReadme ? item.link!.slice(0, -'README'.length) : item.link;
      return { ...item, ...(link && { link }), ...(item.items && { items: linkReadmes(item.items, docs) }) };
    });
}
