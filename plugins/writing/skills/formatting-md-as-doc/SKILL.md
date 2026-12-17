---
name: formatting-md-as-doc
description: 읽기용 문서(document)를 마크다운(.md)으로 쓰거나 고칠 때 사용한다. 대화로 답한 내용이나 조사 결과를 .md 파일로 저장할 때도 사용한다. 문서의 머리말, 메타 정보, 제목, 목록, 표, 이미지, 수식, 각주 형식을 정한다. 슬라이드 원고에는 쓰지 않는다.
---

# 작업 자료

아래 파일의 원문이 context에 없으면 먼저 읽는다. 요약만 있으면 없는 것으로 본다.

- `${CLAUDE_PLUGIN_ROOT}/shared/md-doc-format-guide.md`

# 절차

1. 문서를 쓰기 전에 작업 자료의 형식을 확인한다.
2. 작업 자료의 형식에 맞춰 문서를 쓴다.
3. 다 쓴 뒤 `node "${CLAUDE_PLUGIN_ROOT}/scripts/check-format.mjs" <문서>`로 상단 구성, 표와 그림 번호, 각주 번호, 이미지 경로를 점검하고, 보고된 항목을 작업 자료에 따라 고친다.

- 문서 사이트는 `publishing:serving-md-docs` skill이, PDF 내보내기는 `publishing:exporting-md-to-pdf` skill이 담당한다.
