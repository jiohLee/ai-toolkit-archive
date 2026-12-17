---
name: serving-md-docs
description: 마크다운 문서 폴더를 VitePress 사이트로 띄우거나 빌드할 때, 실행 중인 문서 서버의 목록을 확인하거나 종료할 때 사용한다. "이 폴더 8200 포트로 띄워줘", "문서 사이트 빌드해줘", "8200 포트 서버 꺼줘", "떠 있는 문서 서버 알려줘" 같은 요청에 적용한다. 문서 저장소에 설정 파일이 없어도 된다.
argument-hint: "[문서 폴더] [dev|build|preview] [--port 8200] [--host 0.0.0.0] [--background]"
---

# 입력

| 인자 | 기본값 | 설명 |
| :--- | :--- | :--- |
| 문서 폴더 | 현재 저장소의 루트 | 사이트로 볼 폴더 |
| 모드 | `dev` | `dev`: 원문 수정을 바로 반영하는 서버, `build`: HTML 파일 생성, `preview`: 빌드한 뒤 그 파일을 보여 주는 서버 |
| `--port` | 8100부터 비어 있는 첫 포트 | 사용자가 지정한 포트는 바꾸지 않음 |
| `--host` | `localhost` | `dev`에만 적용 |
| `--background` | 별도 터미널에서 실행 | Claude 세션의 백그라운드에서 실행 |

# 실행 폴더

- 문서 폴더에 `.vitepress/pdf.mjs`가 있으면 `setting-up-vitepress`로 설치한 저장소이다. 실행 폴더는 문서 폴더이고, 명령에서 `--docs`를 뺀다.
- 없으면 실행 폴더는 `${CLAUDE_PLUGIN_ROOT}/assets`이고, `--docs`에 문서 폴더의 절대 경로를 지정한다. 문서 폴더에는 파일을 만들지 않는다.
- 실행 폴더에 `node_modules`가 없으면 `npm ci --prefix "<실행 폴더>"`를 먼저 실행한다.

# 서버 실행

1. 포트를 정한다. 사용자가 지정한 포트를 다른 프로세스가 사용하고 있으면, 바꾸지 않고 사용 중인 프로세스를 알린다. 지정하지 않았으면 8100부터 비어 있는 포트를 찾는다. 명령에는 항상 `--port`를 지정한다.
2. `preview`이면 먼저 「빌드」를 진행한다.
3. 서버를 실행한다. `preview`이면 `dev`를 `preview`로 바꾸고 `--host`를 뺀다.

   별도 터미널(Windows, PowerShell 도구):

   ```powershell
   Start-Process cmd -WorkingDirectory "<실행 폴더>" -ArgumentList '/k npm run dev -- --docs "<문서 폴더>" --port <포트> --host <호스트>'
   ```

   백그라운드(도구의 백그라운드 실행 옵션 사용):

   ```bash
   npm run dev --prefix "<실행 폴더>" -- --docs "<문서 폴더>" --port <포트> --host <호스트>
   ```

   - macOS와 Linux에서 별도 터미널을 요청받으면, 위의 백그라운드 명령을 사용자에게 알려 주고 직접 실행하게 한다.
   - 설치한 저장소의 `preview` 명령에 포트가 이미 있으면 포트를 두 번 지정할 수 없다. 이때는 `npm exec --prefix "<실행 폴더>" -- vitepress preview --port <포트>`를 실행 폴더에서 실행한다.

4. 주소에 접속하여 응답을 확인한다. 30초 안에 응답하지 않으면 원인을 확인한다.
5. 주소, 직접 실행할 때 쓰는 명령, 종료 방법을 사용자에게 알린다. 문서 폴더에 `README.md`와 `index.md`가 모두 없으면 첫 화면이 없으므로, 첫 문서의 주소를 알린다.

## 호스트

- `0.0.0.0`: 같은 네트워크의 다른 기기에서 이 PC의 IP 주소로 접속할 수 있다. 사용자가 요청했을 때만 지정한다.
- 도메인: 그 도메인이 이 PC의 주소를 가리켜야 한다. 다른 도메인으로 들어온 요청은 Vite가 차단한다.
- `preview`는 호스트를 지정할 수 없고, 항상 같은 네트워크의 다른 기기에서 접속할 수 있다. 실행한 뒤 이 사실을 사용자에게 알린다.

# 빌드

```bash
npm run build --prefix "<실행 폴더>" -- --docs "<문서 폴더>"
```

- 결과는 실행 폴더의 `.vitepress/dist/`에 생성된다. `--docs`를 지정하면 그 아래의 `<문서 폴더의 이름>-<해시>/`에 생성된다.
- 실패하면 원인과 위치를 알리고, 문서를 고칠지 사용자에게 묻는다.
  - 깨진 링크: 링크의 주소를 고친다.
  - `<T>`처럼 태그 모양의 글자: VitePress가 HTML 태그로 해석하므로, 인라인 코드로 바꾸거나 `&lt;T&gt;`로 적는다.

# 서버 목록과 종료

Windows에서는 PowerShell 도구로 실행 중인 문서 서버를 찾는다. macOS와 Linux에서는 `ps`와 `lsof`로 같은 정보를 찾는다.

```powershell
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object CommandLine -Match 'vitepress\.js"?\s+(dev|preview)' | ForEach-Object { $p = $_; Get-NetTCPConnection -State Listen -OwningProcess $p.ProcessId -ErrorAction SilentlyContinue | Select-Object -First 1 | ForEach-Object { [pscustomobject]@{ Port = $_.LocalPort; Id = $p.ProcessId; Command = $p.CommandLine } } } | Format-List
```

- 목록: 포트, 문서 폴더, 모드를 알린다. 문서 폴더는 명령의 `--docs` 값이고, 없으면 `node_modules`가 있는 폴더이다.
- 종료: 사용자가 지정한 포트의 서버만 종료한다.
  - 이 세션의 백그라운드 작업이면 그 작업을 종료한다.
  - 별도 터미널이면 아래 명령으로 터미널까지 종료한다. 찾지 못하면 목록에서 확인한 `Id`의 프로세스를 종료한다.

    ```powershell
    Get-CimInstance Win32_Process -Filter "Name='cmd.exe'" | Where-Object CommandLine -Match '/k npm run (dev|preview) .*--port <포트>(\s|$)' | ForEach-Object { taskkill /PID $_.ProcessId /T /F }
    ```

  - 그 포트를 문서 서버가 아닌 프로그램이 사용하고 있으면 종료하지 않고 사용자에게 알린다.
- 포트 변경: 종료한 뒤 새 포트로 다시 실행한다.
