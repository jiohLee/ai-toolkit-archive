#!/usr/bin/env node
// 한국어 작문 가이드의 본문과 적용 절차를 context에 주입하는 SessionStart, SubagentStart hook 스크립트
// 대화를 압축한 뒤에도 가이드가 남도록 SessionStart는 startup, resume, clear, compact에서 모두 실행함.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GUIDE = path.join(PLUGIN_ROOT, 'shared', 'sentence-guide.md');

const header = `[writing 플러그인] 한국어 문장 작성 규칙

Claude가 출력하는 모든 한국어 문장에 아래 「한국어 작문 가이드」를 적용한다. 대화 답변, AskUserQuestion의 질문과 선택지, 문서, 슬라이드, 코드 주석, 커밋 메시지, PR, work item, 도구 호출의 설명을 모두 포함하며, 인사 한 줄 같은 짧은 답변도 예외가 아니다.

1. 가이드의 「1. 문장의 종결 형태」와 「2. 문체」에 따라 글의 종류와 위치에 맞는 종결 형태, 마침표, 문체를 결정한다.
2. 3장부터 11장까지의 규칙에 따라 문장을 작성한다.
3. 작성한 뒤 「2. 문체」의 판단 질문을 글의 모든 단어와 문장에 적용하고, 나머지 규칙과 함께 다시 확인하여 수정한다.

가이드(${GUIDE})의 본문은 다음과 같다.

`;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function readGuide() {
  try {
    return fs.readFileSync(GUIDE, 'utf8');
  } catch (err) {
    fail(`sentence-guide.md를 읽지 못했다: ${err.message}`);
  }
}

// 가이드의 제목과 1장 이후의 본문
// 1장 앞의 머리말과 메타 정보는 규칙을 적용하는 데 필요 없으므로 제외함.
function extractBody(guide) {
  const title = guide.split(/\r?\n/, 1)[0];
  const bodyStart = guide.search(/^## 1\. /m);
  if (bodyStart < 0) fail('sentence-guide.md에서 「## 1.」 절을 찾지 못했다.');
  return `${title}\n\n${guide.slice(bodyStart)}`;
}

// Claude Code는 실행한 hook의 이름을 표준 입력의 JSON으로 전달함.
const { hook_event_name: hookEventName } = JSON.parse(fs.readFileSync(0, 'utf8'));
const additionalContext = header + extractBody(readGuide());
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName, additionalContext } }));
