// 사이트에 포함된 문서 중 PDF로 내보낼 문서의 목록
// 폴더 번호 순서로 정렬하며, 한 폴더에서는 폴더와 이름이 같은 본문을 부록보다 앞에 둠.
export function selectPages(pages: string[], target: string): string[] {
  const key = (page: string) => page.replace(/\.md$/, '').split('/');
  const compare = (a: string[], b: string[]) => {
    const i = a.findIndex((name, n) => name !== b[n]);
    return i < 0 || b[i] === undefined ? a.length - b.length : a[i] < b[i] ? -1 : 1;
  };

  return pages
    .filter((page) => target === '' || page === target || page.startsWith(`${target}/`))
    .sort((a, b) => compare(key(a), key(b)));
}
