# ai-toolkit-archive

> 한국어 문서를 일정한 품질로 작성하고, 검토한 문서를 사이트와 PDF로 배포하는 Claude Code 플러그인 모음이다.

| 항목 | 내용 |
| :---: | :--- |
| **최종 수정일** | 2026-12-19 |

## 1. 플러그인의 역할

플러그인은 네 개이며, 문서 작업의 단계별로 역할을 나눈다. 플러그인별 역할은 Table 1과 같다.

| 플러그인 | 역할 | 해결하는 문제 |
| :---: | :--- | :--- |
| `writing` | 한국어 문장, 문서 구조, 마크다운 형식의 작성과 검토 | 번역체 문장, 문서마다 다른 구성과 형식 |
| `design` | 문서에 넣을 도식과 그래프의 작성 | 문서마다 다른 그림 스타일 |
| `publishing` | 마크다운 문서의 사이트 실행과 PDF 내보내기 | 여러 문서를 번갈아 읽고 공유하는 부담 |
| `planning` | 사용자가 정할 결정의 질문, 작업의 분배 | Claude가 임의로 정하는 결정, 승인 없이 시작하는 작업 |

*Table 1. 플러그인별 역할*

### 1.1. writing

세션을 시작하면 hook이 한국어 작문 가이드를 Claude에게 전달하므로, 문서뿐 아니라 대화 답변에도 같은 문장 규칙이 적용된다. 문서 작업에는 Table 2의 skill을 사용한다.

| skill | 용도 |
| :--- | :--- |
| `writing-docs-in-korean` | 보고서, 노트, 명세 같은 한국어 문서의 작성, 검토 결과에 따른 수정 |
| `formatting-md-as-doc` | 머리말, 표, 그림, 각주 같은 마크다운 문서의 형식 |
| `reviewing-docs-in-korean` | 작성한 문서를 검토하여 위반의 위치, 등급(필수, 권장, 선택), 근거, 수정안 전달 |

*Table 2. writing의 skill*

세 skill은 번호, 캡션, 각주, 링크 같은 형식을 검사 스크립트로 확인한다. 내용의 정확성과 문장의 자연스러움은 스크립트가 검사하지 않는다.

### 1.2. design

`drawing-figures`는 도식과 그래프를 SVG로 그리고, 문서에 넣을 PNG로 변환하여 겹침과 잘림을 확인한다. `writing-docs-in-korean`으로 문서를 작성하면 필요한 그림도 이 skill로 그린다.

### 1.3. publishing

마크다운 원문 하나로 사이트와 PDF를 만들며, 두 결과물은 같은 테마를 사용한다. 목적별 skill은 Table 3과 같다.

| skill | 용도 |
| :--- | :--- |
| `serving-md-docs` | 문서 폴더를 VitePress 사이트로 실행, 빌드, 종료 |
| `exporting-md-to-pdf` | 문서 1편이나 폴더 전체를 표지와 목차가 있는 PDF로 내보내기 |
| `setting-up-vitepress` | Claude 없이 사이트를 실행하도록 문서 저장소에 설정 설치 |

*Table 3. publishing의 skill*

앞의 두 skill은 문서 저장소에 설정 파일이 없어도 동작한다.

### 1.4. planning

계획을 세우고 사용자의 결정을 받은 뒤 작업을 시작하게 한다. 목적별 skill은 Table 4와 같다.

| skill | 용도 |
| :--- | :--- |
| `asking-decisions` | 작업에 필요한 결정을 모아 의존 관계 순서로 질문하고 결정 기록 작성 |
| `delegating-tasks` | 작업을 직접, subagent, 자식 세션으로 나눈 계획표를 승인받고 실행 |

*Table 4. planning의 skill*

## 2. 설치

### 2.1. 사전 요구 사항

필요한 프로그램은 Table 5와 같다. `planning`에는 추가로 필요한 프로그램이 없다.

| 프로그램 | 필요한 플러그인 |
| :--- | :--- |
| Node.js 22.13 이상 | `writing`, `design`, `publishing` |
| npm | `design`, `publishing` |
| Chrome 또는 Edge 131 이상 | `publishing`(PDF 내보내기) |

*Table 5. 사전 요구 사항*

### 2.2. 플러그인 설치

마켓플레이스를 추가한 뒤 필요한 플러그인을 설치한다.

```bash
claude plugin marketplace add jiohLee/ai-toolkit-archive
claude plugin install writing@ai-toolkit-archive
claude plugin install design@ai-toolkit-archive
claude plugin install publishing@ai-toolkit-archive
claude plugin install planning@ai-toolkit-archive
```

### 2.3. 업데이트

마켓플레이스를 먼저 업데이트하고, 설치한 플러그인마다 업데이트한다.

```bash
claude plugin marketplace update ai-toolkit-archive
claude plugin update writing@ai-toolkit-archive
```

업데이트한 뒤 Claude Code를 다시 시작하면 변경 사항이 적용된다.

## 3. 사용 방법

Claude Code는 요청 내용에 맞는 skill을 자동으로 선택한다. 요청의 예는 Table 6과 같다.

| 요청 | 실행하는 skill |
| :--- | :--- |
| "조사한 내용을 보고서로 저장해줘" | `writing-docs-in-korean` |
| "이 문서 검토해줘" | `reviewing-docs-in-korean` |
| "검토 결과대로 고쳐줘" | `writing-docs-in-korean` |
| "이 폴더 8200 포트로 띄워줘" | `serving-md-docs` |
| "이 폴더를 PDF 하나로 내보내줘" | `exporting-md-to-pdf` |
| "결정할 것 있으면 물어봐" | `asking-decisions` |
| "작업 나눠서 자식 세션에 맡겨줘" | `delegating-tasks` |

*Table 6. 요청과 skill의 예*

skill을 직접 지정하려면 `/플러그인:skill` 형식으로 입력한다.

```text
/writing:reviewing-docs-in-korean docs/report.md
```

플러그인에 포함하지 않은 터미널과 statusline 설정은 [작업 도구 설정](./settings/README.md)에서 설명한다.
