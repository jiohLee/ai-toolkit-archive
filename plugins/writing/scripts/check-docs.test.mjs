// check-docs.mjs의 규칙별 위반 예문과 올바른 예문의 시험
//   node --test check-docs.test.mjs
// 검사 스크립트가 올바른 문장을 위반으로 보고하면, 그 문장을 VALID에 추가한 뒤 규칙을 고쳐야 함.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';

const SCRIPT = path.join(import.meta.dirname, 'check-docs.mjs');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'check-docs-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));

const HEAD = `# 문서 제목

> 머리말이다.

| 항목 | 내용 |
| :---: | :--- |
| **최종 수정일** | 2026-12-01 |

## 1. 장 제목

`;
const TABLE = '| 열 | 값 |\n| :--- | :--- |\n| a | b |\n';
const IMAGE = '![Figure 1](./figures/f01.png)\n';
const OTHER = `# 다른 문서

## 1. 도구 호출

### 1.1. \`config\` 파일의 [형식](https://example.com)

## 목표하는 속성

## 중복

## 중복

## 중복

\`\`\`sql
DO $$ BEGIN
\`\`\`

## 2. 함수 본문

\`\`\`sql
END $$;
\`\`\`

## C++ & API_키: 2단계(초안)

<a id="직접-지정"></a>
`;

// 예문(doc.md)과 예문이 참조하는 문서, 이미지를 새 폴더에 저장하고 폴더 경로를 반환하는 함수
let count = 0;
function writeFixture(text) {
  const cwd = path.join(root, String(count++));
  const files = { 'doc.md': text, 'other.md': OTHER, 'CLAUDE.md': '# 지침\n', 'figures/f01.png': '', 'figures/f01.svg': '', 'figures/f02.png': '', 'references/r.md': '# 자료\n' };
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(cwd, name)), { recursive: true });
    fs.writeFileSync(path.join(cwd, name), content);
  }
  return cwd;
}

// 예문의 검사 결과: 종료 코드, 오류 출력, 출력의 줄
function run(text, targets = ['doc.md']) {
  const cwd = writeFixture(text);
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, ...targets], { cwd, encoding: 'utf8' });
  return { status, stderr, lines: stdout.trim().split('\n') };
}

// [시험 이름, 예문, 예상 결과]의 목록
// 예문은 HEAD 뒤에 붙여 검사함. 예상 결과에 없는 문제를 찾아도 시험은 실패함.
const INVALID = [
  // 번호와 캡션
  ['표 번호의 순서', `${TABLE}\n*Table 2. 값*`, ['오류 1  표, 그림 번호의 순서 오류(15행 Table 2 → 1)']],
  ['없는 그림의 참조', '구조는 Figure 3과 같다.', ['오류 1  없는 표, 그림 참조(11행 Figure 3)']],
  ['대체 텍스트의 번호', '![Figure 2](./figures/f01.png)\n\n*Figure 1. 구조*', ['오류 1  대체 텍스트와 캡션의 번호 불일치(11행 2, 캡션 1)']],
  ['캡션이 없는 표', `${TABLE}\n다음 문단이다.`, ['오류 1  캡션 없음(11행 표)']],
  ['캡션이 없는 그림', IMAGE, ['오류 1  캡션 없음(11행 그림)']],
  ['표와 캡션 사이의 코드 블록', `${TABLE}\n\`\`\`text\na\n\`\`\`\n\n*Table 1. 값*`, ['오류 1  캡션 없음(11행 표)']],
  ['기울임이 없는 캡션', `${TABLE}\nTable 1. 값`, ['오류 1  없는 표, 그림 참조(15행 Table 1)', '오류 1  캡션 형식 오류(15행 표 캡션은 *Table N. 내용*)']],
  ['종류가 다른 캡션', `${TABLE}\n*Figure 1. 값*`, ['오류 1  캡션 형식 오류(15행 표 캡션은 *Table N. 내용*)']],
  ['빈 줄이 없는 캡션', `${IMAGE}*Figure 1. 구조*`, ['오류 1  캡션 앞의 빈 줄이 하나가 아님(12행)']],
  ['빈 줄이 둘인 캡션', `${TABLE}\n\n*Table 1. 값*`, ['오류 1  캡션 앞의 빈 줄이 하나가 아님(16행)']],
  // 각주
  ['각주 번호의 순서', '가[^2] 나[^1]\n\n[^1]: 하나\n[^2]: 둘', ['오류 2  각주 번호의 순서 오류(11행 [^2] → [^1], 11행 [^1] → [^2])']],
  ['정의가 없는 각주', '가[^1]', ['오류 1  각주 정의 없음(11행 [^1])']],
  ['참조하지 않는 각주', '가[^1]\n\n[^1]: 하나\n[^2]: 둘', ['오류 1  참조하지 않는 각주(14행 [^2])']],
  ['각주 정의의 순서', '가[^1] 나[^2]\n\n[^2]: 둘\n[^1]: 하나', ['오류 1  각주 정의의 순서 오류(14행 [^1])']],
  // 이미지
  ['없는 이미지 파일', '![Figure 1](./figures/none.png)\n\n*Figure 1. 구조*', ['오류 1  이미지 파일 없음(11행 ./figures/none.png)']],
  ['SVG 이미지', '![Figure 1](./figures/f01.svg)\n\n*Figure 1. 구조*', ['오류 1  PNG가 아닌 이미지(11행 ./figures/f01.svg)']],
  ['SVG 원본이 없는 이미지', '<img src="./figures/f02.png">\n\n*Figure 1. 구조*', ['오류 1  같은 이름의 SVG 원본 없음(11행 ./figures/f02.png)']],
  // 링크
  ['없는 파일의 링크', '[없는 문서](./none.md)', ['오류 1  링크 대상 파일 없음(11행 ./none.md)']],
  ['없는 앵커의 링크', '[다른 문서](./other.md#없는-절)', ['오류 1  링크 앵커 없음(11행 ./other.md#없는-절)']],
  ['중복 제목보다 큰 번호의 앵커', '[다른 문서](./other.md#중복-3)', ['오류 1  링크 앵커 없음(11행 ./other.md#중복-3)']],
  ['같은 문서의 없는 앵커', '[1장](#2-장-제목)', ['오류 1  링크 앵커 없음(11행 #2-장-제목)']],
  ['제목과 다른 링크 텍스트', '[도구](./other.md)', ['오류 1  링크 텍스트와 제목 불일치(11행 "도구" → "다른 문서")']],
  ['앵커와 다른 절 제목', '[다른 문서](./other.md#1-도구-호출)의 「도구」', ['오류 1  「절 제목」과 앵커 대상 불일치(11행 「도구」 → 「도구 호출」)']],
  ['번호를 붙인 절 제목', '[다른 문서](./other.md#1-도구-호출)의 「1. 도구 호출」', ['오류 1  「절 제목」과 앵커 대상 불일치(11행 「1. 도구 호출」 → 「도구 호출」)']],
  ['번호 없는 절의 다른 제목', '[다른 문서](./other.md#목표하는-속성)의 「목표」', ['오류 1  「절 제목」과 앵커 대상 불일치(11행 「목표」 → 「목표하는 속성」)']],
  // 후보
  ['이어진 문단 3개', '가\n\n나\n\n다', ['후보 1  문단이 3개 이상 이어짐(9행 1. 장 제목: 3개)']],
  ['병기보다 먼저 나온 용어', 'LLM을 사용한다.\n\n**LLM**(Large Language Model)은 모델이다.', ['후보 1  용어가 병기보다 먼저 나옴(11행 LLM(병기 13행))']],
  ['원어를 앞에 둔 병기', '**Large Language Model**(LLM)', ['후보 1  병기 형식(11행 **LLM**(Large Language Model))']],
  ['약어를 뒤에 붙인 병기', '**직접 메모리 접근**(Direct Memory Access, DMA)', ['후보 1  병기 형식(11행 **DMA**(Direct Memory Access))']],
  ['괄호에 값이 있는 병기', '**setuid**(set-user-ID, 4000)', ['후보 1  병기의 괄호 안에 원어가 아닌 내용(11행 setuid(set-user-ID, 4000))']],
  ['괄호에 국문이 있는 병기', '**harness**(하네스)', ['후보 1  병기의 괄호 안에 원어가 아닌 내용(11행 harness(하네스))']],
];

const VALID = [
  ['표와 그림의 캡션', `표는 Table 1, 그림은 Figure 1과 같다.\n\n${TABLE}\n*Table 1. \`a\`의 값*\n\n${IMAGE}\n*Figure 1. 구조*`],
  ['<div> 안의 표와 <img>', `<div align="center">\n\n${TABLE}\n*Table 1. 값*\n</div>\n\n<div align="center">\n  <img src="./figures/f01.png" width=80%>\n</div>\n\n*Figure 1. 구조*`],
  ['각주', '가[^1] 나[^2] 다[^1]\n\n[^1]: 하나\n[^2]: 둘'],
  ['링크 텍스트와 절 제목', '[다른 문서](./other.md), [다른 문서](other.md#1-도구-호출)의 「도구 호출」, [1장](#1-장-제목), [외부](https://example.com/none.md#a)'],
  ['번호 없는 절의 링크', '[다른 문서](./other.md#목표하는-속성)의 「목표하는 속성」'],
  ['코드와 링크가 있는 절 제목', '[다른 문서](./other.md#11-config-파일의-형식)의 「`config` 파일의 형식」'],
  ['중복 제목의 앵커', '[다른 문서](./other.md#중복), [다른 문서](./other.md#중복-1), [다른 문서](./other.md#중복-2)'],
  ['기호가 있는 제목의 앵커', '[다른 문서](./other.md#c--api_키-2단계초안), [다른 문서](./other.md#%EC%A4%91%EB%B3%B5)'],
  ['HTML로 지정한 앵커', '[다른 문서](./other.md#직접-지정)'],
  ['코드 블록의 $$ 사이에 있는 제목', '[다른 문서](./other.md#2-함수-본문)의 「함수 본문」'],
  ['문서가 아닌 파일의 링크', '[지침](./CLAUDE.md), [그림 원본](./figures/f01.svg)'],
  ['코드 안의 문법', '`[가](./none.md)`, `[^3]`, `![a](b.svg)`, `Table 9`\n\n````md\n```\n[가](./none.md)\n```\n## 목차\n[^9]\n````\n\n- 목록\n\n  ```text\n  *Table 5. 값*\n  ```'],
  ['수식 안의 문법', '$$\nA[i](x) + [^3]\n$$'],
  ['HTML 주석 안의 문법', '<!-- [가](./none.md)\n\n## 목차\n\n[^3] -->\n\n본문이다.'],
  ['목록과 코드 블록으로 나뉜 문단', '가\n\n나\n\n- `코드`\n\n다\n\n라\n\n```text\na\n```\n\n마\n\n$$\nx\n$$\n\n바\n\n---'],
  ['표 안의 $$', `가\n\n나\n\n| 열 | 값 |\n| :--- | :--- |\n| \`AS $$ ... $$\` | b |\n\n*Table 1. 값*\n\n다`],
  ['올바른 병기', '**LLM**(Large Language Model)과 **하네스**(harness)를 사용한다. LLM은 모델이다.'],
  ['단어에 포함된 약어와 식별자', 'TCP를 사용한다. **TC**(Traffic Control)와 **QUA-01**(품질 요구 사항)을 확인한다.'],
];

// 출력에서 오류와 후보를 보고한 줄
const problems = (lines) => lines.filter((line) => /^  (오류|후보) /.test(line)).map((line) => line.trim());

for (const [name, body, expected] of INVALID) {
  test(`위반: ${name}`, () => {
    const { status, lines } = run(HEAD + body);
    assert.deepEqual(problems(lines), expected);
    assert.equal(status, expected.some((line) => line.startsWith('오류')) ? 1 : 0);
  });
}

for (const [name, body] of VALID) {
  test(`정상: ${name}`, () => {
    const { status, lines } = run(HEAD + body);
    assert.deepEqual(problems(lines), []);
    assert.equal(status, 0);
  });
}

// 상단 구성과 메타 정보의 시험
// 다른 시험과 달리 HEAD를 붙이지 않고 문서 전체를 예문으로 사용함.
const HEAD_CASES = [
  ['본문 목차', HEAD.replace('## 1.', '#### 목차\n\n- 장\n\n## 1.'), ['오류 1  본문 목차 작성(9행)']],
  ['메타 정보 표 뒤의 머리말', HEAD.replace('> 머리말이다.\n\n', '').replace('## 1.', '> 머리말이다.\n\n## 1.'), ['오류 1  머리말이 메타 정보 표보다 뒤에 있음(7행)']],
  ['메타 정보 표가 없는 문서', '# 문서 제목\n', ['오류 1  최종 수정일 없음']],
  ['최종 수정일이 없는 표', HEAD.replace('최종 수정일', '작성 상태'), ['오류 1  최종 수정일 없음']],
  ['날짜 형식', HEAD.replace('2026-12-01', '2026.12.1'), ['오류 1  최종 수정일 형식 오류(7행 "2026.12.1")']],
  ['없는 달', HEAD.replace('2026-12-01', '2026-13-01'), ['오류 1  최종 수정일 형식 오류(7행 "2026-13-01")']],
  ['프런트매터가 있는 문서', `---\ntitle: "[가](./none.md)"\n# 주석\n---\n\n${HEAD}`, []],
  ['CRLF와 BOM이 있는 문서', `\uFEFF${`---\ntitle: "[가](./none.md)"\n---\n\n${HEAD}`.replaceAll('\n', '\r\n')}`, []],
];

for (const [name, text, expected] of HEAD_CASES) {
  test(`상단: ${name}`, () => assert.deepEqual(problems(run(text).lines), expected));
}

test('문서 1편의 출력', () => {
  assert.deepEqual(run(HEAD).lines, [
    'doc.md',
    '  발견한 문제 없음',
    '확인한 항목: 상단 구성, 메타 정보, 번호, 캡션, 각주, 이미지, 링크, 문단 수, 용어 병기',
    '확인하지 않은 항목: 내용의 정확성, 도입 문장, 문장의 연결, 문체, 중복된 설명',
  ]);
});

test('폴더의 출력: 문제가 있는 문서와 합계만 표시하고 CLAUDE.md와 references/는 제외', () => {
  const { status, lines } = run(HEAD, ['.']);
  assert.equal(status, 1);
  assert.deepEqual(lines.slice(0, 3), ['other.md', '  오류 1  최종 수정일 없음', '합계: 문서 2편, 오류 1건, 후보 0건']);
});

test('없는 경로와 빈 인자', () => {
  assert.equal(run(HEAD, ['none.md']).status, 2);
  assert.equal(run(HEAD, []).status, 2);
});
