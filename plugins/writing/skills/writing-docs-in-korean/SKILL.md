---
name: writing-docs-in-korean
description: 보고서, 노트, 명세, 제안서 같은 읽기용 한국어 문서를 쓰거나 고칠 때 사용한다. 문서의 구성을 정하고 그림, 표, 문장, 마크다운 형식 작업을 한 절차로 진행한다.
---

# 작업 자료

아래 파일의 원문이 context에 없으면 먼저 읽는다. 요약만 있으면 없는 것으로 본다.

- `${CLAUDE_PLUGIN_ROOT}/shared/korean-doc-structure-guide.md`: 그림, 표, 목록, 문단의 구성과 그 앞뒤 문장
- `${CLAUDE_PLUGIN_ROOT}/shared/korean-writing-guide.md`: 문장 규칙. SessionStart hook이 원문을 주입하므로 보통 이미 context에 있다.

# 절차

1. 문서의 목적과 독자를 확인하고, 장과 절의 개요를 정한다.
2. 절마다 내용 단위를 그림에 먼저 담아 보고, 담을 수 없으면 표, 목록, 문단 순서로 내려가 표현 방식을 정한다(`korean-doc-structure-guide.md` 1.1절).
3. 그림과 표를 먼저 작성한다. 그림은 `design:drawing-figures` skill로 그린다.
4. 그림과 표 앞뒤의 도입 문장, 요점과 전환 문장, 남은 목록과 문단을 `korean-writing-guide.md`에 따라 작성한다(`korean-doc-structure-guide.md` 6장, 7장).
5. 마크다운 문서이면 `writing:formatting-md-as-doc` skill로 메타 정보, 목차, 표, 그림 형식을 맞춘다.
6. 다 쓴 뒤 다음을 점검하고 고친다.
   - 구성과 용어: `node "${CLAUDE_PLUGIN_ROOT}/scripts/check-writing.mjs" <문서>`를 실행한다.
     - 문단 밀도: 그림, 표, 목록, 코드 블록 없이 문단이 세 개 이상 이어지는 절을 `korean-doc-structure-guide.md` 5.4절에 따라 줄인다.
     - 용어 병기: 병기보다 앞에 용어가 먼저 나온 위치와 `**약어**(원어)`, `**국문 용어**(원어)` 형식을 벗어난 병기를 `korean-writing-guide.md` 1.2절에 따라 고친다. 스크립트는 후보만 찾으므로, 같은 글자가 다른 뜻으로 쓰인 경우는 고치지 않는다.
   - 중복: 그림이나 표의 내용을 본문에서 다시 설명하는 문장
   - 앞뒤 문장: 도입 문장이나 요점, 전환 문장이 빠진 그림과 표
   - 문장: `korean-writing-guide.md`의 규칙
