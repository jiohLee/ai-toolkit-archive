// 브라우저 탭 안에서 실행하는 함수
// puppeteer가 함수의 코드만 탭으로 보내므로, 함수 밖의 변수와 다른 함수는 사용할 수 없음.

export interface Heading {
  id: string;
  text: string;
  level: number;
}

export interface PageUrls {
  urls: string[]; // 문서별 주소
  rootUrl: string; // '/'로 시작하는 링크의 기준
  publicUrl: string; // '/'로 시작하는 이미지 주소의 기준
}

// 웹에서만 사용하는 요소를 지우고 이미지와 링크의 주소를 PDF에 맞게 바꾸는 함수
// 목차에 넣을 제목의 목록을 반환함.
export function preparePage({ urls, rootUrl, publicUrl }: PageUrls): Heading[] {
  const decode = (text: string) => {
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  };
  const resolve = (ref: string, base: string, root: string) => (/^\/(?!\/)/.test(ref) ? new URL(`.${ref}`, root) : new URL(ref, base));
  const text = (element: Element) => element.textContent.replace(/​/g, '').trim();

  // 모든 id를 번호로 바꾸는 함수
  // 여러 문서에 같은 id가 있을 수 있고, 한글 id는 PDF의 위치 이름으로 쓰기 어려우므로 바꿈.
  const renumberIds = (sections: Element[]) => sections.map((section, n) => {
    const map = new Map<string, string>();
    section.id = `n${n}`;
    section.querySelectorAll('[id]').forEach((e, i) => {
      map.set(e.id, `n${n}-${i}`);
      e.id = `n${n}-${i}`;
    });
    return map;
  });

  // 다른 문서로 가는 링크를 PDF 안의 위치로 연결하는 함수
  // PDF에 포함되지 않은 문서로 가는 링크는 지우고 글자만 남김.
  const relinkAnchors = (section: Element, n: number, ids: Map<string, string>[], numbers: Map<string, number>) => {
    section.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((a) => {
      const url = resolve(a.getAttribute('href')!, urls[n], rootUrl);
      if (url.protocol !== 'file:') return;
      const target = numbers.get(decode(url.href.split('#')[0]));
      if (target === undefined) a.replaceWith(...a.childNodes);
      else a.setAttribute('href', `#${ids[target].get(decode(url.hash.slice(1))) ?? `n${target}`}`);
    });
  };

  const resolveImages = (section: Element, n: number) => {
    section.querySelectorAll<HTMLImageElement>('img[src]').forEach((img) => {
      img.src = resolve(img.getAttribute('src')!, urls[n], publicUrl).href;
    });
  };

  const listHeadings = (sections: Element[]) => {
    const depth = sections.length > 1 ? 'h2' : 'h2, h3';
    return sections.flatMap((section, n) => [
      { id: `n${n}`, text: text(section.querySelector('h1') ?? section), level: 1 },
      ...[...section.querySelectorAll(depth)].filter((h) => h.id).map((h) => ({ id: h.id, text: text(h), level: Number(h.tagName[1]) })),
    ]);
  };

  document.querySelectorAll('.header-anchor, button.copy, span.lang').forEach((e) => e.remove());
  const sections = [...document.querySelectorAll('.note')];
  const ids = renumberIds(sections);
  const numbers = new Map(urls.map((url, n) => [decode(url), n]));
  sections.forEach((section, n) => {
    resolveImages(section, n);
    relinkAnchors(section, n, ids, numbers);
  });

  return listHeadings(sections);
}

// 표시하지 못한 그림의 주소 목록
export async function findBrokenImages(): Promise<string[]> {
  const images = [...document.images];
  await Promise.all(images.map((img) => img.decode().catch(() => {})));
  return images.filter((img) => !img.naturalWidth).map((img) => decodeURI(img.src));
}

// 종이의 폭을 넘는 표를 폭에 맞게 축소하는 함수
export async function shrinkTables(): Promise<void> {
  await document.fonts.ready;
  for (const table of document.querySelectorAll<HTMLTableElement>('.note table')) {
    if (table.scrollWidth > table.clientWidth + 1) table.style.zoom = String(Math.floor((table.clientWidth / table.scrollWidth) * 100) / 100);
  }
}

// 기존 표지와 목차를 새 표지와 목차로 교체하는 함수
export function replaceFrontMatter(front: string): void {
  document.querySelectorAll('.cover, .toc').forEach((e) => e.remove());
  document.querySelector('main')!.insertAdjacentHTML('afterbegin', front);
}
