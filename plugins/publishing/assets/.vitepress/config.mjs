import { createHash } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { slug } from 'github-slugger';
import footnote from 'markdown-it-footnote';
import { defineConfig } from 'vitepress';
import { withSidebar } from 'vitepress-sidebar';

// 명령에 같은 옵션이 여러 번 있으면 마지막 값을 사용한다. package.json의 포트를 명령에서 바꿀 수 있다.
function option(name) {
  const argv = process.argv;
  const index = argv.findLastIndex((arg) => arg === `--${name}` || arg.startsWith(`--${name}=`));
  if (index < 0) return undefined;
  return argv[index].includes('=') ? argv[index].slice(argv[index].indexOf('=') + 1) : argv[index + 1];
}

// 문서 폴더. --docs로 지정하지 않으면 .vitepress가 있는 폴더이다. 상대 경로의 기준은 npm을 실행한 폴더이다.
const root = path.dirname(import.meta.dirname);
const docs = fs.realpathSync.native(option('docs') ? path.resolve(process.env.INIT_CWD ?? '.', option('docs')) : root);
const external = docs !== fs.realpathSync.native(root);
const id = external ? `${path.basename(docs)}-${createHash('sha256').update(docs).digest('hex').slice(0, 8)}` : '';
const port = option('port');

// 접속을 허용할 호스트. --host 뒤의 값을 모두 추가한다. 예: --host example.com docs.example.com
const hosts = ['localhost'];
if (process.argv.includes('--host')) {
  const values = process.argv.slice(process.argv.lastIndexOf('--host') + 1);
  const end = values.findIndex((arg) => arg.startsWith('--'));
  hosts.push(...(end < 0 ? values : values.slice(0, end)));
}

const exclude = ['**/CLAUDE.md', '**/references/**'];

// 폴더의 README.md를 그 폴더의 첫 화면(index.md)으로 사용한다. 같은 폴더에 index.md가 있으면 바꾸지 않는다.
function readmeToIndex(page) {
  if (!/(^|\/)README\.md$/.test(page)) return undefined;
  const index = page.replace(/README\.md$/, 'index.md');
  return fs.existsSync(path.join(docs, index)) ? undefined : index;
}

// 문서가 링크한 html, pdf, docx 같은 파일은 페이지가 아니므로 원본 그대로 열거나 내려받게 한다.
const fileLink = /\.(html|pdf|docx|xlsx|pptx|zip)$/i;
const openInTab = /\.(html|pdf)$/i;
const linkedFiles = new Set(); // build가 출력 폴더에 복사할 파일
// 같은 이름의 .md가 있는 html은 VitePress 페이지이므로 파일로 다루지 않는다.
function isRawFile(file) {
  if (!fileLink.test(file) || !fs.existsSync(file)) return false;
  return !(/\.html$/i.test(file) && fs.existsSync(file.replace(/\.html$/i, '.md')));
}

const config = defineConfig({
  lang: 'ko-KR',
  title: path.basename(docs),
  appearance: false,
  srcDir: docs,
  srcExclude: exclude,
  cacheDir: path.join(import.meta.dirname, 'cache', id),
  outDir: path.join(import.meta.dirname, 'dist', id),
  rewrites: (page) => readmeToIndex(page) ?? page,
  markdown: {
    math: true,
    anchor: { slugify: slug }, // 문서의 절 링크가 GitHub의 앵커 규칙을 따름
    config: (md) => {
      md.use(footnote);
      // VitePress는 주소를 바꾼 문서로 가는 링크를 고치지 않으므로, README.md 링크를 폴더 주소로 바꾼다.
      md.core.ruler.push('readme_links', (state) => {
        if (!state.env.path) return;
        for (const token of state.tokens.flatMap((block) => block.children ?? [])) {
          const [, file, rest] = (token.type === 'link_open' && token.attrGet('href')?.match(/^([^?#]*README\.md)(.*)$/)) || [];
          if (!file || /^([a-z]+:|\/)/i.test(file)) continue;
          const page = path.relative(docs, path.resolve(path.dirname(state.env.path), decodeURI(file))).split(path.sep).join('/');
          if (page.startsWith('../') || !readmeToIndex(page)) continue;
          token.attrSet('href', `/${path.posix.dirname(page)}/`.replace('/./', '/') + rest);
        }
      });
      // 파일 링크에 target이나 download를 붙이면 VitePress가 페이지 주소로 바꾸지 않고, 깨진 링크 검사와 사이트 라우터도 건너뛴다.
      md.core.ruler.push('file_links', (state) => {
        if (!state.env.path) return;
        for (const token of state.tokens.flatMap((block) => block.children ?? [])) {
          const file = token.type === 'link_open' && token.attrGet('href')?.replace(/[?#].*$/, '');
          if (!file || /^([a-z]+:|\/)/i.test(file)) continue;
          const source = path.resolve(path.dirname(state.env.path), decodeURI(file));
          if (!source.startsWith(docs + path.sep) || !isRawFile(source)) continue;
          linkedFiles.add(source);
          token.attrSet(...(openInTab.test(file) ? ['target', '_blank'] : ['download', '']));
        }
      });
      // 문서의 `{{ }}`를 Vue가 표현식으로 실행하지 않게 문자 참조로 바꾼다.
      for (const rule of ['text', 'code_inline']) {
        const render = md.renderer.rules[rule];
        md.renderer.rules[rule] = (...args) => render(...args).replaceAll('{{', '&#123;&#123;');
      }
    },
  },
  vite: {
    // Vite는 문서 폴더에서 찾은 패키지를 SSR 번들 밖에 두지만, 번들은 이 폴더의 node_modules에서 패키지를 읽는다.
    // 문서 폴더의 상위에 다른 node_modules가 있으면 버전이 달라 실패하므로, 밖에 있는 문서 폴더는 모두 번들에 넣는다.
    ...(external && { ssr: { noExternal: true } }),
    plugins: [setServer(), serveFiles(), ...(external ? [resolveVue()] : [])],
  },
  // build는 .md만 페이지로 만들므로, 문서가 링크한 파일을 같은 경로로 복사한다.
  buildEnd(site) {
    for (const file of linkedFiles) {
      const out = path.join(site.outDir, path.relative(docs, file));
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.copyFileSync(file, out);
    }
  },
  themeConfig: {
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
  },
});

// 포트를 지정하지 않으면 8100부터 비어 있는 포트를 사용하고, 지정한 포트는 사용 중이어도 바꾸지 않는다.
// VitePress가 명령의 --port와 --host를 Vite에 그대로 넘기므로, 설정을 모두 합친 뒤에 값을 정한다.
function setServer() {
  return {
    name: 'docs-server',
    async configResolved({ command, server }) {
      server.port = Number(port ?? 8100);
      server.strictPort = port !== undefined;
      server.host = process.argv.some((arg) => /^--host(=|$)/.test(arg)) || 'localhost'; // --host가 없으면 이 PC에서만 접속
      server.allowedHosts = hosts;
      // 다른 프로그램이 같은 포트를 다른 주소로 사용하면 Vite가 비어 있다고 판단하므로 직접 확인한다.
      while (command === 'serve' && (await isUsed(server.port))) {
        if (server.strictPort) throw new Error(`Port ${server.port} is already in use`);
        server.port++;
      }
    },
  };
}

// 개발 서버는 html 요청에 VitePress 페이지를 돌려주므로, 문서가 링크한 파일은 원본을 보낸다.
const types = { html: 'text/html; charset=utf-8', pdf: 'application/pdf' };
function serveFiles() {
  return {
    name: 'docs-files',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        let file;
        try {
          file = path.join(docs, decodeURIComponent((req.url ?? '').split('?')[0]));
        } catch {
          return next(); // 잘못 인코딩한 주소는 Vite가 처리
        }
        if (!file.startsWith(docs + path.sep) || !isRawFile(file)) return next();
        res.setHeader('Content-Type', types[path.extname(file).slice(1).toLowerCase()] ?? 'application/octet-stream');
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}

function isUsed(port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, 'localhost');
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}

// 밖에 있는 문서 폴더에는 node_modules가 없으므로, 문서가 사용하는 Vue를 이 폴더에서 찾는다.
function resolveVue() {
  return {
    name: 'docs-vue',
    enforce: 'pre',
    configResolved({ optimizeDeps }) {
      // Vite가 문서 폴더에서 찾지 못하는 항목을 빼서 시작할 때의 경고를 막는다. 미리 묶지 않아도 동작에는 문제가 없다.
      optimizeDeps.include = optimizeDeps.include.filter((name) => !name.startsWith('vitepress > '));
    },
    resolveId(source, importer, options) {
      if (/^vue(\/|$)/.test(source) && importer?.startsWith(docs.replaceAll('\\', '/'))) {
        return this.resolve(source, import.meta.filename, { ...options, skipSelf: true });
      }
    },
  };
}

// 폴더 구조로 사이드바를 만들고, 문서를 추가하거나 옮기면 다시 만든다.
function addSidebar() {
  const cwd = process.cwd();
  process.chdir(docs); // vitepress-sidebar가 현재 폴더를 기준으로 문서를 찾음
  try {
    const site = withSidebar(config, {
      documentRootPath: '.', // '/'로 지정하면 플러그인이 파일 변경을 감지하지 못함
      useTitleFromFileHeading: true,
      useFolderLinkFromSameNameSubFile: true,
      collapsed: true,
      excludeByGlobPattern: exclude, // 패턴이 폴더마다 적용되므로 README.md를 넣으면 하위 폴더의 README도 빠짐
    });
    if (Array.isArray(site.themeConfig.sidebar)) site.themeConfig.sidebar = readmeLinks(site.themeConfig.sidebar);
    return site;
  } finally {
    process.chdir(cwd);
  }
}

// 첫 화면이 된 루트 README는 사이드바에서 빼고, 하위 폴더의 README는 폴더 주소로 연결한다.
function readmeLinks(items) {
  return items
    .filter((item) => !(item.link === '/README' && readmeToIndex('README.md')))
    .map((item) => {
      const page = item.link && `${item.link.slice(1)}.md`;
      const link = page && readmeToIndex(page) ? item.link.slice(0, -'README'.length) : item.link;
      return { ...item, ...(link && { link }), ...(item.items && { items: readmeLinks(item.items) }) };
    });
}

export default addSidebar();
