---
name: setting-up-vitepress
description: 문서 저장소에 VitePress 설정과 npm 명령을 설치하여 Claude 없이 터미널에서 사이트를 띄우고 PDF를 내보내게 할 때, 이미 설치한 저장소를 최신 버전으로 업데이트할 때 사용한다. "이 저장소에 vitepress 설치해줘", "사이트 설정 업데이트해줘" 같은 요청에 적용한다. 서버를 한 번 띄우거나 PDF를 만드는 요청에는 쓰지 않는다.
argument-hint: "[저장소 경로] [--port 8100]"
---

# 입력

| 인자 | 기본값 | 설명 |
| :--- | :--- | :--- |
| 저장소 경로 | 현재 저장소의 루트 | 설치할 위치 |
| `--port` | 지정하지 않음 | `npm run dev`와 `npm run preview`가 사용할 고정 포트. `docs.config.ts`에 저장 |

# 절차

원본은 `${CLAUDE_PLUGIN_ROOT}/assets`에 있다. 아래에서 `<저장소>`는 설치할 저장소의 루트이다.

1. 저장소의 상태를 확인한다.
   - Node.js가 22.18 이상인지 확인한다.
   - `.vitepress/`나 `package.json`에 커밋하지 않은 변경이 있으면 진행하기 전에 사용자에게 묻는다.
   - `.vitepress/`가 있는데 `.vitepress/pdf.ts`와 `.vitepress/pdf.mjs`가 모두 없으면 다른 방식으로 만든 설정이다. 교체할지 사용자에게 묻고, 교체하면 기존 `config.*`와 `theme/`를 삭제한다.

   - `.vitepress/pdf.mjs`가 있으면 JavaScript로 만든 이전 버전이다. `config.mjs`에 사용자가 고친 내용이 있는지 저장소의 커밋 기록으로 확인하고, 있으면 사용자에게 알린 뒤 진행한다.

2. 설정 파일을 복사한다. `docs.config.ts`는 사용자가 고치는 파일이므로 없을 때만 복사하고, 나머지는 새 파일로 교체한다. 이전 버전의 파일이 남으면 새 파일과 함께 실행될 수 있으므로 먼저 삭제한다.

   ```bash
   mkdir -p "<저장소>/.vitepress"
   rm -rf "<저장소>/.vitepress/"{config.mjs,pdf.mjs,engine,theme}
   cp -r "${CLAUDE_PLUGIN_ROOT}/assets/.vitepress/"{config.ts,pdf.ts,package.json,engine,theme} "<저장소>/.vitepress/"
   [ -e "<저장소>/.vitepress/docs.config.ts" ] || cp "${CLAUDE_PLUGIN_ROOT}/assets/.vitepress/docs.config.ts" "<저장소>/.vitepress/"
   ```

   `theme/`에 사용자가 추가하거나 고친 파일이 있으면 삭제하기 전에 사용자에게 묻는다.

3. `package.json`을 준비한다.
   - 없으면 원본의 `package.json`과 `package-lock.json`을 복사하고, `name`을 저장소의 이름으로 바꾼다.
   - 있으면 원본의 `scripts`, `devDependencies`, `overrides`에서 없는 항목을 추가하고, 이미 설치한 항목은 원본의 버전으로 바꾼다. 나머지 내용은 바꾸지 않는다.
   - 저장소에 같은 이름의 다른 명령이 하나라도 있으면, 네 명령 모두 `docs:dev`처럼 앞에 `docs:`를 붙인다.
   - 이전 버전이 설치한 `pdf` 명령(`node .vitepress/pdf.mjs`)은 `node .vitepress/pdf.ts`로 바꾼다.
   - 이전 버전이 설치한 `devDependencies`의 `markdown-it-mathjax3`와 `overrides`의 `css-what`은 삭제한다. 원본에서 더 이상 사용하지 않으며, 남아 있으면 취약점이 있는 패키지가 함께 설치된다.
   - 이전 버전의 `dev`와 `preview` 명령에 `--port <포트>`가 있으면 명령에서 삭제하고, 그 포트를 `docs.config.ts`의 `port`에 적는다.
   - 사용자가 포트를 지정하면 `docs.config.ts`의 `port`에 적는다.
4. 원본의 `.gitignore`에 있는 항목을 저장소의 `.gitignore`에 추가한다.
5. 저장소의 루트에서 `npm install`을 실행한다.
6. 설치한 결과를 확인한다.
   - `npm run build`가 성공한다. 실패하면 원인과 위치를 알리고, 문서를 고칠지 사용자에게 묻는다. 흔한 원인은 깨진 링크와 `<T>`처럼 태그 모양의 글자이다.
   - `npm audit`의 결과가 0건이다. 취약점이 있으면 사용자에게 알린다.
7. 추가하거나 변경한 파일과 아래 명령을 사용자에게 알린다. 사이트 제목, 포트, 제외할 문서는 `.vitepress/docs.config.ts`에서 고칠 수 있다는 점도 알린다.

   ```bash
   npm run dev                          # 개발 서버. 옵션은 -- --port 8200 --host example.com
   npm run build                        # 배포용 HTML 생성
   npm run preview                      # 빌드한 결과를 보여 주는 서버
   npm run pdf -- <문서나 폴더> [출력.pdf] --title "<제목>" --author "<작성자>"   # PDF 내보내기
   ```

커밋은 사용자가 요청할 때만 한다.
