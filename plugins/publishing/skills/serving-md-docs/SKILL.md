---
name: serving-md-docs
description: 마크다운 문서 폴더를 VitePress 사이트로 띄우거나 빌드할 때, 실행 중인 문서 서버의 목록을 확인하거나 종료할 때 사용한다. "이 폴더 8200 포트로 띄워줘", "문서 사이트 빌드해줘", "8200 포트 서버 꺼줘", "떠 있는 문서 서버 알려줘" 같은 요청에 적용한다. 문서 저장소에 설정 파일이 없어도 된다.
argument-hint: "[문서 폴더] [dev|build|preview] [--port 8200] [--title 제목] [--host example.com ...]"
---

# 인자

| 인자 | 기본값 | 설명 |
| :--- | :--- | :--- |
| 문서 폴더 | 현재 저장소의 루트 | 사이트로 볼 폴더 |
| 모드 | `dev` | `dev`: 원문 수정을 바로 반영하는 서버, `build`: HTML 파일 생성, `preview`: 빌드한 파일을 보여 주는 서버 |
| `--port` | 8100부터 비어 있는 첫 포트 | 지정한 포트가 사용 중이면 바꾸지 않고 사용자에게 알림 |
| `--title` | 문서 폴더의 이름 | 사이트 제목. 지정하면 브라우저 탭에 "사이트 제목 \| 문서 제목"으로 표시 |
| `--host` | 없음(`localhost`로만 접속) | 접속을 허용할 도메인을 공백으로 구분하여 나열. `dev`에만 적용 |

# 실행

항상 `${CLAUDE_PLUGIN_ROOT}/assets`의 npm 명령과 `node_modules`를 사용한다. 문서 저장소에 `.vitepress/`나 `node_modules/`가 있어도 사용하지 않는다. 명령의 `--prefix`는 `assets` 폴더이고, `--docs`는 문서 폴더의 절대 경로이다.

1. `assets`에 `node_modules`가 없으면 설치한다.

   ```bash
   npm ci --prefix "${CLAUDE_PLUGIN_ROOT}/assets"
   ```

2. 모드에 맞는 명령을 실행한다. `dev`와 `preview`는 도구의 백그라운드 실행 옵션으로 실행하고, 새 터미널 창은 열지 않는다. `preview`는 `build`를 먼저 실행한다.

   ```bash
   npm run dev     --prefix "${CLAUDE_PLUGIN_ROOT}/assets" -- --docs "<문서 폴더>" --port <포트> [--title "<제목>"] [--host <도메인> <도메인>]
   npm run build   --prefix "${CLAUDE_PLUGIN_ROOT}/assets" -- --docs "<문서 폴더>" [--title "<제목>"]
   npm run preview --prefix "${CLAUDE_PLUGIN_ROOT}/assets" -- --docs "<문서 폴더>" --port <포트>
   ```

3. 서버이면 접속되는지 확인하고, 주소와 실행한 명령을 사용자에게 알린다. 사용자는 이 명령을 자기 터미널에서 직접 실행할 수 있다. 빌드이면 결과 폴더(`assets/.vitepress/dist/<문서 폴더의 이름>-<해시>/`)를 알린다.

사용자가 명령만 요청하면 서버를 실행하지 않고 2단계의 명령을 알린다.

# 목록과 종료

- 목록: 실행 중인 프로세스 중 명령에 `vitepress`와 `dev` 또는 `preview`가 있는 것을 찾아 포트와 문서 폴더를 알린다.
- 종료: 지정한 포트를 사용하는 프로세스가 문서 서버인지 확인하고 종료한다. 문서 서버가 아니면 종료하지 않고 사용자에게 알린다.

# 주의할 점

- `--host`를 지정한 `dev`와 모든 `preview`는 같은 네트워크의 다른 기기에서도 이 PC의 IP 주소로 접속할 수 있다. `--host`는 사용자가 요청할 때만 지정하고, 실행하면 이 사실을 알린다.
- `--host`는 접속을 허용할 뿐이다. 도메인으로 접속하려면 DNS나 hosts 파일에서 그 도메인이 이 PC를 가리켜야 한다.
- 문서 폴더에 `README.md`와 `index.md`가 모두 없으면 첫 화면이 없으므로, 첫 문서의 주소를 알린다.
- 사이트는 문서가 상대 경로로 링크한 문서 폴더 안의 html, pdf, docx, xlsx, pptx, zip 파일을 원본 그대로 제공한다. html과 pdf는 새 탭으로 열고 나머지는 내려받게 하며, 빌드하면 출력 폴더의 같은 경로에 복사한다. 같은 이름의 `.md`가 있는 html은 페이지로 다룬다.
- 빌드는 깨진 링크나 `<T>`처럼 태그 모양의 글자가 있으면 실패한다. 위치를 알리고, 문서를 고칠지 사용자에게 묻는다.
