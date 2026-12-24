// 문서 1편이나 폴더 전체를 VitePress 사이트와 같은 테마의 PDF로 내보내는 명령
// 사이트를 빌드하거나 개발 서버를 실행하지 않아도 사용할 수 있음.
// 사용법: npm run pdf -- <문서.md 또는 폴더> [출력.pdf] --title "<제목>" --author "<작성자>"
// - 상대 경로는 npm을 실행한 폴더를 기준으로 해석함. 출력 파일을 생략하면 문서나 폴더의 이름으로 다운로드 폴더에 저장함.
// - PDF에는 표지와 목차를 추가함. 목차에는 문서가 여러 편이면 H2까지, 1편이면 H3까지 넣음.
// - --title은 표지와 PDF 속성의 제목, --author는 표지의 작성자이며 둘 다 필수임. 표지의 날짜는 PDF를 생성한 날임.

import { readPdfOptions } from './engine/options.ts';
import { exportPdf } from './engine/pdf/export.ts';

try {
  await exportPdf(readPdfOptions());
} catch (error) {
  console.error(`pdf: ${(error as Error).message}`);
  process.exitCode = 1;
}
