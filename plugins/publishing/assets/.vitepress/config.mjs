import { createHash } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { slug } from 'github-slugger';
import footnote from 'markdown-it-footnote';
import { defineConfig } from 'vitepress';
import { withSidebar } from 'vitepress-sidebar';

// 명령줄 옵션의 값
// 명령에서 지정한 포트가 package.json의 포트보다 우선하도록, 같은 옵션이 여러 번 있으면 마지막 값을 사용함.
function option(name) {
  const argv = process.argv;
  const index = argv.findLastIndex((arg) => arg === `--${name}` || arg.startsWith(`--${name}=`));
  if (index < 0) return undefined;
  return argv[index].includes('=') ? argv[index].slice(argv[index].indexOf('=') + 1) : argv[index + 1];
}

// 접속을 허용할 호스트. --host 뒤의 값 전체(예: --host example.com docs.example.com)
function allowedHosts() {
  const hosts = ['localhost'];
  if (!process.argv.includes('--host')) return hosts;

  const values = process.argv.slice(process.argv.lastIndexOf('--host') + 1);
  const end = values.findIndex((arg) => arg.startsWith('--'));
  return [...hosts, ...(end < 0 ? values : values.slice(0, end))];
}

// 문서 폴더
// --docs를 지정하지 않으면 .vitepress가 있는 폴더를 사용함. --docs의 상대 경로는 npm을 실행한 폴더를 기준으로 해석함.
const root = path.dirname(import.meta.dirname);
const docs = fs.realpathSync.native(option('docs') ? path.resolve(process.env.INIT_CWD ?? '.', option('docs')) : root);
const external = docs !== fs.realpathSync.native(root);
const id = external ? `${path.basename(docs)}-${createHash('sha256').update(docs).digest('hex').slice(0, 8)}` : '';
const port = option('port');
const title = option('title'); // 사이트 제목. 지정하지 않으면 문서 폴더의 이름을 사용함.
const hosts = allowedHosts();

// 사이트에서 제외하는 문서. writing의 check-docs.mjs의 isExcluded와 동일
const exclude = ['**/CLAUDE.md', '**/references/**'];

// README.md를 폴더의 첫 화면으로 쓰기 위한 index.md의 경로
// 같은 폴더에 index.md가 이미 있으면 undefined를 반환함.
function readmeToIndex(page) {
  if (!/(^|\/)README\.md$/.test(page)) return undefined;
  const index = page.replace(/README\.md$/, 'index.md');
  return fs.existsSync(path.join(docs, index)) ? undefined : index;
}

// 원본 그대로 열거나 내려받게 할 파일(문서가 링크한 html, pdf, docx 등)
const fileLink = /\.(html|pdf|docx|xlsx|pptx|zip)$/i;
const openInTab = /\.(html|pdf)$/i;
const linkedFiles = new Set(); // build가 출력 폴더에 복사할 파일

// 페이지가 아닌 원본 파일 여부
// 같은 이름의 .md가 있는 html은 VitePress가 만드는 페이지이므로 원본 파일로 보지 않음.
function isRawFile(file) {
  if (!fileLink.test(file) || !fs.existsSync(file)) return false;
  return !(/\.html$/i.test(file) && fs.existsSync(file.replace(/\.html$/i, '.md')));
}

// 문단과 표 안의 링크 토큰
const linkTokens = (state) => state.tokens.flatMap((block) => block.children ?? []).filter((token) => token.type === 'link_open');

// README.md로 가는 링크를 폴더 주소로 바꾸는 규칙
// rewrites로 문서의 주소를 바꿔도 VitePress는 그 문서로 가는 링크를 고치지 않으므로 직접 바꿈.
function addReadmeLinkRule(md) {
  md.core.ruler.push('readme_links', (state) => {
    if (!state.env.path) return;
    for (const token of linkTokens(state)) {
      const [, file, rest] = token.attrGet('href')?.match(/^([^?#]*README\.md)(.*)$/) || [];
      if (!file || /^([a-z]+:|\/)/i.test(file)) continue;

      const page = path.relative(docs, path.resolve(path.dirname(state.env.path), decodeURI(file))).split(path.sep).join('/');
      if (page.startsWith('../') || !readmeToIndex(page)) continue;
      token.attrSet('href', `/${path.posix.dirname(page)}/`.replace('/./', '/') + rest);
    }
  });
}

// 원본 파일로 가는 링크에 target이나 download를 지정하는 규칙
// 두 속성 중 하나가 있는 링크에는 VitePress의 주소 변환, 깨진 링크 검사, 사이트 라우터가 적용되지 않음.
function addFileLinkRule(md) {
  md.core.ruler.push('file_links', (state) => {
    if (!state.env.path) return;
    for (const token of linkTokens(state)) {
      const file = token.attrGet('href')?.replace(/[?#].*$/, '');
      if (!file || /^([a-z]+:|\/)/i.test(file)) continue;

      const source = path.resolve(path.dirname(state.env.path), decodeURI(file));
      if (!source.startsWith(docs + path.sep) || !isRawFile(source)) continue;
      linkedFiles.add(source);
      token.attrSet(...(openInTab.test(file) ? ['target', '_blank'] : ['download', '']));
    }
  });
}

// 문서에 있는 `{{`를 문자 참조로 바꾸는 규칙
// 바꾸지 않으면 Vue가 `{{ }}` 안의 내용을 표현식으로 실행함.
function escapeInterpolation(md) {
  for (const rule of ['text', 'code_inline']) {
    const render = md.renderer.rules[rule];
    md.renderer.rules[rule] = (...args) => render(...args).replaceAll('{{', '&#123;&#123;');
  }
}

// 문서가 링크한 원본 파일을 출력 폴더에 복사하는 함수
// build는 .md만 페이지로 만들고 원본 파일은 출력 폴더에 넣지 않으므로 직접 복사함.
function copyLinkedFiles(outDir) {
  for (const file of linkedFiles) {
    const out = path.join(outDir, path.relative(docs, file));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.copyFileSync(file, out);
  }
}

const config = defineConfig({
  lang: 'ko-KR',
  title: title ?? path.basename(docs),
  titleTemplate: title && `${title} | :title`, // --title을 지정하면 브라우저 탭에 사이트 제목을 문서 제목보다 먼저 표시함.
  appearance: false,
  srcDir: docs,
  srcExclude: exclude,
  cacheDir: path.join(import.meta.dirname, 'cache', id),
  outDir: path.join(import.meta.dirname, 'dist', id),
  rewrites: (page) => readmeToIndex(page) ?? page,
  markdown: {
    math: true,
    anchor: { slugify: slug }, // GitHub의 앵커 규칙을 따르는 절 링크
    config: (md) => {
      md.use(footnote);
      addReadmeLinkRule(md);
      addFileLinkRule(md);
      escapeInterpolation(md);
    },
  },
  vite: {
    // --docs로 다른 폴더를 지정하면 SSR에 필요한 패키지를 모두 번들에 포함함.
    // Vite는 문서 폴더에서 찾은 패키지를 번들에 넣지 않지만, 번들은 이 설정 파일과 같은 위치의 node_modules에서 패키지를 읽음.
    // 그래서 문서 폴더의 상위 폴더에 다른 node_modules가 있으면 두 곳의 패키지 버전이 달라질 수 있음.
    ...(external && { ssr: { noExternal: true } }),
    plugins: [setServer(), serveFiles(), ...(external ? [resolveVue()] : [])],
  },
  buildEnd: (site) => copyLinkedFiles(site.outDir),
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

// 개발 서버의 포트와 호스트를 정하는 플러그인
// 포트를 지정하지 않으면 8100부터 비어 있는 포트를 찾고, 지정한 포트는 사용 중이어도 바꾸지 않음.
// VitePress가 명령의 --port와 --host를 Vite에 그대로 넘기므로, Vite가 설정을 모두 합친 뒤에 포트와 호스트를 정함.
function setServer() {
  return {
    name: 'docs-server',
    async configResolved({ command, server }) {
      server.port = Number(port ?? 8100);
      server.strictPort = port !== undefined;
      server.host = process.argv.some((arg) => /^--host(=|$)/.test(arg)) || 'localhost'; // --host가 없으면 서버를 실행한 PC에서만 접속할 수 있음.
      server.allowedHosts = hosts;

      if (command === 'serve') server.port = await availablePort(server.port, server.strictPort);
    },
  };
}

// 비어 있는 첫 포트
// 다른 프로그램이 같은 포트를 다른 주소로 사용하면 Vite는 포트가 비어 있다고 판단하므로, 포트에 직접 연결하여 확인함.
async function availablePort(start, strict) {
  let port = start;
  while (await isUsed(port)) {
    if (strict) throw new Error(`Port ${port} is already in use`);
    port++;
  }
  return port;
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

// 요청 주소에 해당하는 문서 폴더의 원본 파일
// 주소의 인코딩이 잘못되었거나 원본 파일이 아니면 undefined를 반환함.
function requestedFile(url) {
  let file;
  try {
    file = path.join(docs, decodeURIComponent((url ?? '').split('?')[0]));
  } catch {
    return undefined;
  }
  return file.startsWith(docs + path.sep) && isRawFile(file) ? file : undefined;
}

// 원본 파일의 요청에 응답하는 플러그인
// 개발 서버는 html 요청에 VitePress 페이지를 응답하므로, 원본 파일의 요청은 먼저 처리함.
const types = { html: 'text/html; charset=utf-8', pdf: 'application/pdf' };
function serveFiles() {
  return {
    name: 'docs-files',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = requestedFile(req.url);
        if (!file) return next(); // 원본 파일이 아닌 요청은 Vite가 처리함.

        res.setHeader('Content-Type', types[path.extname(file).slice(1).toLowerCase()] ?? 'application/octet-stream');
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}

// --docs로 지정한 문서 폴더에는 보통 node_modules가 없어 Vue를 찾을 수 없음.
// 그래서 이 설정 파일의 위치를 기준으로 플러그인에 설치된 Vue를 찾음.
function resolveVue() {
  return {
    name: 'docs-vue',
    enforce: 'pre',
    configResolved({ optimizeDeps }) {
      // Vite는 문서 폴더에서 이 항목들을 찾지 못해 서버를 시작할 때 경고를 출력하므로 목록에서 제외함.
      // 미리 번들링하지 않아도 사이트는 정상으로 동작함.
      optimizeDeps.include = optimizeDeps.include.filter((name) => !name.startsWith('vitepress > '));
    },
    resolveId(source, importer, options) {
      if (/^vue(\/|$)/.test(source) && importer?.startsWith(docs.replaceAll('\\', '/'))) {
        return this.resolve(source, import.meta.filename, { ...options, skipSelf: true });
      }
    },
  };
}

// 폴더 구조로 만든 사이드바를 설정에 추가하는 함수
// 문서를 추가하거나 옮기면 사이드바를 다시 만듦.
function addSidebar() {
  const cwd = process.cwd();
  process.chdir(docs); // vitepress-sidebar는 현재 폴더를 기준으로 문서를 찾음.
  try {
    const site = withSidebar(config, {
      documentRootPath: '.', // '/'로 지정하면 vitepress-sidebar가 파일 변경을 감지하지 못함.
      useTitleFromFileHeading: true,
      useFolderLinkFromSameNameSubFile: true,
      collapsed: true,
      excludeByGlobPattern: exclude, // 패턴이 폴더마다 적용되므로, README.md를 넣으면 하위 폴더의 README.md도 사이드바에서 빠짐.
    });
    if (Array.isArray(site.themeConfig.sidebar)) site.themeConfig.sidebar = readmeLinks(site.themeConfig.sidebar);
    return site;
  } finally {
    process.chdir(cwd);
  }
}

// 사이드바의 README 항목을 정리하는 함수
// 루트의 README.md는 첫 화면으로 사용하므로 제외하고, 하위 폴더의 README.md는 폴더 주소로 연결함.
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
