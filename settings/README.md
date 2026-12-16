# 작업 도구 설정

| 항목 | 내용 |
| :---: | :--- |
| **최종 수정일** | 2026-12-17 |
| **범위** | WezTerm, Claude Code statusline |

> 개인 PC에서 사용하는 도구의 설정 파일과 설정 항목별 동작을 정리한다. 마켓플레이스가 배포하는 플러그인에는 포함하지 않는다.

#### 목차

- [1. 설정 파일과 적용 위치](#1-설정-파일과-적용-위치)
- [2. WezTerm](#2-wezterm)
- [3. Claude Code statusline](#3-claude-code-statusline)

## 1. 설정 파일과 적용 위치

설정 파일은 도구별 폴더에 두고, Table 1의 위치에 복사하여 사용한다.

<div align="center">

| 설정 파일 | 적용 위치 |
| :--- | :--- |
| `wezterm/wezterm.lua` | `~/.wezterm.lua` |
| `claude-code/statusline.js` | `~/.claude/statusline.js` |

</div>

*Table 1. 설정 파일과 적용 위치*

## 2. WezTerm

**설정 파일:** [wezterm.lua](./wezterm/wezterm.lua)

<div align="center">

| 항목 | 설정 값 | 동작 |
| :---: | :--- | :--- |
| 시작 폴더 | `config.default_cwd = 'D:\\projects\\vscode-pjts'` | 새 창과 탭을 이 폴더에서 시작한다. PC마다 경로를 바꾼다. |
| 글꼴(Font) | `config.font = wezterm.font('JetBrains Mono')` | 터미널 글꼴로 JetBrains Mono를 사용한다. |
| 글꼴 크기 | `config.font_size = 12.0` | 글꼴 크기를 12포인트로 지정한다. |
| 색상 테마(Color Scheme) | `config.color_scheme = 'OneDark (base16)'` | OneDark의 base16 색상 테마를 적용한다. |

</div>

*Table 2. WezTerm 설정*

## 3. Claude Code statusline

**설정 파일:** [statusline.js](./claude-code/statusline.js)

- `statusline.js`를 `~/.claude/statusline.js`로 복사하고, `~/.claude/settings.json`에 아래 값을 넣는다.
- 스크립트는 Claude Code가 표준 입력으로 넘기는 JSON을 읽어 아래 항목을 ` | `로 이어 표시한다. 값이 없는 항목은 표시하지 않는다.

```json
{
  "statusLine": {
    "type": "command",
    "command": "node ~/.claude/statusline.js"
  }
}
```

<div align="center">

| 항목 | 입력 값 | 동작 | 색 |
| :---: | :--- | :--- | :--- |
| 모델 | `model.display_name`, `effort.level` | 모델 이름을 표시하고, effort 수준이 있으면 괄호로 덧붙인다. | 굵은 청록 |
| 폴더 | `workspace.project_dir` | 프로젝트 폴더 이름을 표시한다. 값이 없으면 `workspace.current_dir`, `cwd`, 프로세스의 현재 폴더 순서로 쓴다. | 파랑 |
| 브랜치 | 폴더 항목의 경로 | 그 경로에서 `git branch --show-current`로 얻은 브랜치를 표시한다. | 자주 |
| `ctx` | `context_window.used_percentage` | 컨텍스트 사용률을 표시한다. | 노랑 |
| `5h` | `rate_limits.five_hour` | 5시간 사용 한도의 사용률과 초기화 시각을 표시한다. | 초록 |
| `7d` | `rate_limits.seven_day` | 7일 사용 한도의 사용률과 초기화 날짜, 시각을 표시한다. | 밝은 빨강 |

</div>

*Table 3. statusline 표시 항목*
