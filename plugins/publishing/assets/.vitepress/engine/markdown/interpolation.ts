import type { MarkdownRenderer } from 'vitepress';

// 문서에 있는 `{{`를 문자 참조로 바꾸는 규칙
// 바꾸지 않으면 Vue가 `{{ }}` 안의 내용을 표현식으로 실행함.
export function interpolationRule(md: MarkdownRenderer): void {
  for (const rule of ['text', 'code_inline'] as const) {
    const render = md.renderer.rules[rule]!;
    md.renderer.rules[rule] = (...args) => render(...args).replaceAll('{{', '&#123;&#123;');
  }
}
