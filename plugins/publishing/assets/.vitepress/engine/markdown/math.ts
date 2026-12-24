import { tex } from '@mdit/plugin-tex';
import katex from 'katex';
import type { MarkdownRenderer } from 'vitepress';

// `$`와 `$$`로 감싼 수식을 KaTeX의 HTML로 바꾸는 규칙
// VitePress의 math 옵션은 취약점이 있는 패키지(cheerio 등)를 설치해야 하므로 사용하지 않음.
export function mathRule(md: MarkdownRenderer): void {
  // @mdit/plugin-tex와 VitePress가 서로 다른 버전의 markdown-it 타입을 사용하므로 타입을 변환함.
  tex(md as unknown as Parameters<typeof tex>[0], {
    render: (content: string, displayMode: boolean) => {
      // strict를 끄지 않으면 한글이 있는 수식마다 경고를 출력함.
      const html = katex.renderToString(content, { displayMode, throwOnError: false, strict: false });
      // v-pre가 없으면 Vue가 수식의 원문에 있는 `{{ }}`를 표현식으로 실행함. tabindex는 넓은 수식을 키보드로 스크롤할 수 있게 함.
      return html.replace('<span ', displayMode ? '<span v-pre tabindex="0" ' : '<span v-pre ');
    },
  });
}
