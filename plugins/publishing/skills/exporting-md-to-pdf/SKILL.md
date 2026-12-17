---
name: exporting-md-to-pdf
description: 마크다운 문서(.md) 1편이나 폴더 전체를 PDF로 내보내거나 다시 렌더링할 때 사용한다. VitePress 사이트와 같은 테마를 적용하고, 여러 문서는 표지, 목차, 쪽 번호가 있는 PDF 하나로 통합한다. 문서 저장소에 설정 파일이 없어도 된다.
argument-hint: "<문서.md 또는 폴더> [출력.pdf] [--toc]"
---

# 인자

| 인자 | 기본값 | 설명 |
| :--- | :--- | :--- |
| 문서나 폴더 | 없음(필수) | 폴더를 지정하면 하위 폴더의 문서를 모두 통합 |
| 출력 파일 | 다운로드 폴더의 `<문서나 폴더의 이름>.pdf` | 이미 있으면 덮어씀 |
| `--toc` | 문서가 2편 이상이면 자동 적용 | 문서 1편에도 표지와 목차 추가 |

# 절차

항상 `${CLAUDE_PLUGIN_ROOT}/assets`의 npm 명령과 `node_modules`를 사용한다. 문서 저장소에 `.vitepress/`나 `node_modules/`가 있어도 사용하지 않는다.

1. `assets`에 `node_modules`가 없으면 설치한다.

   ```bash
   npm ci --prefix "${CLAUDE_PLUGIN_ROOT}/assets"
   ```

2. PDF로 내보낸다. 사이트의 빌드와 개발 서버는 필요하지 않다.

   ```bash
   npm run pdf --prefix "${CLAUDE_PLUGIN_ROOT}/assets" -- "<문서나 폴더의 절대 경로>" ["<출력.pdf>"] [--toc]
   ```

   - Chrome이나 Edge를 찾지 못하면 환경 변수 `CHROME_PATH`에 실행 파일의 경로를 지정한다.
   - 「표시하지 못한 그림」이 출력되면 문서의 이미지 경로를 확인하고, 문서를 고칠지 사용자에게 묻는다.

3. 첫 쪽, 목차, 표와 그림이 있는 쪽을 PNG로 저장하여 「검증 항목」을 확인한다. 출력 폴더는 세션의 임시 폴더를 사용한다.

   ```bash
   node "${CLAUDE_SKILL_DIR}/scripts/pdf-pages.mjs" --modules "${CLAUDE_PLUGIN_ROOT}/assets" "<PDF 파일>" "<출력 폴더>" 1,2,<표나 그림이 있는 쪽>
   ```

4. 저장한 경로, 문서 수, 쪽수를 사용자에게 알린다.

# 검증 항목

- 표지의 제목과 목차의 쪽 번호가 표시된다.
- 표와 코드 블록이 종이의 폭 안에 있다. 표와 그림은 캡션과 함께 가운데에 있고, 캡션이 없는 표는 왼쪽에 있다. 표나 그림과 캡션 사이에 빈 줄이 없으면 캡션이 분리되지 않아 가운데 정렬이 적용되지 않는다.
- 그림, 수식, 각주가 표시된다.
