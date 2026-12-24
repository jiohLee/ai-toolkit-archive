import { tex } from '@mdit/plugin-tex';
import { AssistiveMmlHandler } from 'mathjax-full/js/a11y/assistive-mml.js';
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
import type { LiteDocument } from 'mathjax-full/js/adaptors/lite/Document.js';
import type { LiteNode } from 'mathjax-full/js/adaptors/lite/Element.js';
import type { LiteText } from 'mathjax-full/js/adaptors/lite/Text.js';
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';
import { TeX } from 'mathjax-full/js/input/tex.js';
import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js';
import { mathjax } from 'mathjax-full/js/mathjax.js';
import { SVG } from 'mathjax-full/js/output/svg.js';
import type { MarkdownRenderer } from 'vitepress';

// `$`와 `$$`로 감싼 수식을 SVG로 바꾸는 규칙. 수식의 CSS는 theme/math.css에 있음.
// VitePress의 math 옵션은 취약점이 있는 패키지(cheerio 등)를 설치해야 하므로 사용하지 않음.
export function mathRule(md: MarkdownRenderer): void {
  const adaptor = liteAdaptor();
  AssistiveMmlHandler<LiteNode, LiteText, LiteDocument>(RegisterHTMLHandler(adaptor));
  const document = mathjax.document('', { InputJax: new TeX({ packages: AllPackages }), OutputJax: new SVG({ fontCache: 'none' }) });

  // @mdit/plugin-tex와 VitePress가 서로 다른 버전의 markdown-it 타입을 사용하므로 타입을 변환함.
  tex(md as unknown as Parameters<typeof tex>[0], {
    render: (content: string, display: boolean) => {
      const html = adaptor.outerHTML(document.convert(content, { display }));
      return display ? html.replace('<mjx-container ', '<mjx-container tabindex="0" ') : html; // 넓은 수식을 키보드로 스크롤할 수 있게 함.
    },
  });
}
