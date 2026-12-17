#!/usr/bin/env node
// SessionStart hook 스크립트. 한국어 작문 가이드 본문과 적용 절차를 context에 주입한다.
// startup, resume, clear, compact 모두에서 실행되므로 compact 뒤에도 가이드 본문이 유지된다.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GUIDE = path.join(PLUGIN_ROOT, 'shared', 'korean-writing-guide.md');

const header = `[writing 플러그인] 한국어 문장 작성 규칙

Claude가 출력하는 모든 한국어 문장에 아래 「한국어 작문 가이드」를 적용한다. 대화 답변, AskUserQuestion의 질문과 선택지, 문서, 슬라이드, 커밋 메시지, PR, work item, 도구 호출의 설명을 모두 포함하며, 인사 한 줄 같은 짧은 답변도 예외가 아니다.

1. 가이드의 「1. 문장의 종결 형태」와 「2. 문체」에 따라 글의 종류와 위치에 맞는 종결 형태, 마침표, 문체를 결정한다.
2. 3장부터 11장까지의 규칙에 따라 문장을 작성한다.
3. 작성한 뒤 「2. 문체」의 판단 질문을 제목, 표의 열 이름, 문장의 서술어에 적용하고, 나머지 규칙과 함께 다시 확인하여 수정한다.

가이드(${GUIDE})의 본문은 다음과 같다.

`;

let guide;
try {
  guide = fs.readFileSync(GUIDE, 'utf8');
} catch (err) {
  console.error(`korean-writing-guide.md를 읽지 못했다: ${err.message}`);
  process.exit(1);
}

// 규칙 적용에 필요하지 않은 머리말 항목(적용 대상, 참고 문서 등)과 목차는 주입하지 않는다.
// 문서 제목과 1장 이후의 본문만 남긴다.
const title = guide.split(/\r?\n/, 1)[0];
const bodyStart = guide.search(/^## 1\. /m);
if (bodyStart < 0) {
  console.error('korean-writing-guide.md에서 「## 1.」 절을 찾지 못했다.');
  process.exit(1);
}

process.stdout.write(`${header}${title}\n\n${guide.slice(bodyStart)}`);
