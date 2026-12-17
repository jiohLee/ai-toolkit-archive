# ai-toolkit-archive

| 항목 | 내용 |
| :---: | :--- |
| **최종 수정일** | 2026-12-18 |
| **실행 환경** | Claude Code, Node.js(2장) |

> Claude Code에서 사용하는 skill과 작업 자료를 플러그인 마켓플레이스로 관리하는 저장소이다.

#### 목차

- [1. 구성](#1-구성)
  - [1.1. skill 목록](#11-skill-목록)
  - [1.2. hook](#12-hook)
  - [1.3. subagent](#13-subagent)
  - [1.4. publishing의 실행 파일](#14-publishing의-실행-파일)
- [2. 사전 요구 사항](#2-사전-요구-사항)
- [3. 등록과 활성화](#3-등록과-활성화)
  - [3.1. 마켓플레이스 추가](#31-마켓플레이스-추가)
  - [3.2. 플러그인 설치](#32-플러그인-설치)
  - [3.3. 업데이트](#33-업데이트)
- [4. 사용 방법](#4-사용-방법)
  - [4.1. skill 호출](#41-skill-호출)
  - [4.2. 문서 검토와 반영](#42-문서-검토와-반영)
- [5. 저장소 관리 규칙](#5-저장소-관리-규칙)

## 1. 구성

마켓플레이스는 `writing`, `design`, `publishing`, `planning` 네 플러그인으로 구성된다. `writing`은 한국어 작문, 마크다운 문서 형식, 문서 검토를 담당하고, `design`은 도식 디자인을 담당한다. `publishing`은 문서 사이트와 PDF를, `planning`은 작업 계획과 의사결정 진행을 담당한다. 개인 PC에서 사용하는 도구의 설정은 플러그인에 포함하지 않고 [settings](./settings/README.md)에 둔다.

### 1.1. skill 목록

<div align="center">

| 플러그인 | skill | 용도 |
| :---: | :--- | :--- |
| `writing` | `writing-docs-in-korean` | 읽기용 한국어 문서의 작성 절차, 구성과 문장 |
| `writing` | `formatting-md-as-doc` | 읽기용 마크다운 문서의 머리말, 메타 정보, 제목, 표, 각주 형식 |
| `writing` | `applying-doc-reviewer-comments` | 적용으로 결정한 검토 의견의 대상 문서 반영 |
| `design` | `drawing-figures` | SVG 도식과 그래프의 작성, 수정 |
| `publishing` | `serving-md-docs` | 문서 폴더의 VitePress 서버 실행과 종료, 빌드, 미리보기 |
| `publishing` | `exporting-md-to-pdf` | 문서 1편이나 폴더 전체의 PDF 내보내기 |
| `publishing` | `setting-up-vitepress` | 문서 저장소에 VitePress 설정과 npm 명령 설치 |
| `planning` | `asking-decisions` | 사용자가 정할 결정 여러 개를 의존 관계 순서로 하나씩 질문 |

*Table 1. 플러그인별 skill*
</div>

`writing-docs-in-korean`은 문서 작성 절차 안에서 마크다운 형식은 `formatting-md-as-doc`으로, 그림은 `drawing-figures`로 처리한다.

두 `writing` skill은 문서를 다 쓴 뒤 검사 스크립트 `plugins/writing/scripts/check-docs.mjs`를 실행한다. 스크립트는 문서 1편이나 폴더 전체를 검사하고, 결과를 다음 두 등급으로 구분한다.

- 오류: 상단 구성, 메타 정보, 표와 그림 번호, 캡션, 각주, 이미지, 링크의 위반. 모두 수정하며, 하나라도 있으면 종료 코드 1로 종료
- 후보: 연속된 문단의 수, 용어 병기. 수정 여부를 판단하며, 종료 코드에 영향 없음

스크립트를 수정하면 규칙별 예문이 있는 시험 파일을 실행한다.

```bash
node --test plugins/writing/scripts/check-docs.test.mjs
```

### 1.2. hook

`writing` 플러그인은 아래 두 hook을 사용한다.

<div align="center">

| hook | 실행 시점 | 하는 일 |
| :--- | :--- | :--- |
| SessionStart | 세션 시작, 재개, `/clear`, compact | `korean-writing-guide.md` 본문 주입(머리말, 목차 제외) |
| PostToolUse | `comments.jsonl` 저장 | `review.mjs validate` 실행 |

*Table 2. writing 플러그인의 hook*
</div>

- 한국어 문장 규칙: skill이 아니라 SessionStart hook이 적용
  - 적용 범위: 대화 답변을 포함한 모든 한국어 문장
  - compact 뒤에도 가이드 본문 유지
- 검토 의견의 형식 검사
  - Write, Edit로 `comments.jsonl`을 저장하면 항상 실행
  - Bash, PowerShell 명령은 `comments.jsonl`의 경로가 명령에 있을 때만 실행

### 1.3. subagent

문서 검토는 skill이 아니라 `writing` 플러그인의 `doc-reviewer` subagent가 담당한다.

- 호출 방법: "검토해줘" 같은 요청 또는 `@doc-reviewer`
- 기본 검토 기준: `korean-writing-guide.md`, `korean-doc-structure-guide.md`, 대상 문서가 마크다운이면 `md-doc-format-guide.md` 추가
- 산출물: 대상 문서 옆 검토 폴더(`.{문서 이름}.review/`)의 `comments.jsonl`, `review.html`
- 대상 문서는 수정하지 않음, 반영 방법은 4.2절

### 1.4. publishing의 실행 파일

`publishing`의 세 skill은 `plugins/publishing/assets/`의 npm 명령을 사용한다.

```text
plugins/publishing/assets/
  package.json        npm 명령(dev, build, preview, pdf), 의존성
  .vitepress/
    config.mjs        사이드바, 검색, 각주, 수식, 문서 폴더 지정(--docs)
    pdf.mjs           PDF 내보내기
    theme/            사이트 테마, PDF용 CSS
```

- `serving-md-docs`, `exporting-md-to-pdf`: `assets/`에서 명령을 실행하고 `--docs`로 문서 폴더 지정, 문서 저장소에 파일을 추가하지 않음
- `setting-up-vitepress`: `assets/`의 파일을 문서 저장소에 복사, 복사한 저장소에서는 Claude 없이 `npm run dev` 같은 명령 사용
- `node_modules`: 없으면 skill이 `assets/`에 설치, 원격 마켓플레이스로 설치한 플러그인은 업데이트할 때마다 다시 설치

## 2. 사전 요구 사항

<div align="center">

| 요구 사항 | 플러그인 | 용도 |
| :--- | :---: | :--- |
| Node.js 22.13 이상 | `writing`, `design`, `publishing` | hook과 스크립트 실행 |
| npm | `design`, `publishing` | `sharp`, VitePress 설치 |
| Chrome 또는 Edge 131 이상 | `writing`, `publishing` | `review.html` 실행, PDF 생성 |

*Table 3. 플러그인별 사전 요구 사항*
</div>

- Node.js의 최소 버전: `publishing`이 사용하는 `pdfjs-dist` 6.5.438의 요구 버전
- npm 패키지: `sharp`는 `drawing-figures`가 플러그인 데이터 폴더(`${CLAUDE_PLUGIN_DATA}`)에 설치, VitePress는 1.4절 참고
- `review.html`: 검토 폴더를 읽고 쓰는 File System Access API 때문에 Chrome이나 Edge 필요

## 3. 등록과 활성화

### 3.1. 마켓플레이스 추가

원격 저장소에서 마켓플레이스를 추가하려면 아래와 같이 한다.

```bash
claude plugin marketplace add jiohLee/ai-toolkit-archive
```

로컬 저장소에서 추가하려면 아래와 같이 한다.

```bash
git clone git@github.com:jiohLee/ai-toolkit-archive.git <클론 경로>
claude plugin marketplace add <클론 경로>
```

### 3.2. 플러그인 설치

마켓플레이스를 추가한 뒤 플러그인을 설치하려면 아래와 같이 한다.

```bash
claude plugin install writing@ai-toolkit-archive
claude plugin install design@ai-toolkit-archive
claude plugin install publishing@ai-toolkit-archive
claude plugin install planning@ai-toolkit-archive
```

### 3.3. 업데이트

업데이트 방법은 마켓플레이스를 추가한 방식에 따라 다르다.

원격 저장소에서 추가한 마켓플레이스는 설치한 플러그인을 커밋별 캐시 복사본(`~/.claude/plugins/cache/`)으로 실행한다. 따라서 마켓플레이스만 업데이트하면 설치한 플러그인에는 변경 사항이 반영되지 않는다. 마켓플레이스를 업데이트한 뒤 플러그인도 함께 업데이트한다.

```bash
claude plugin marketplace update ai-toolkit-archive
claude plugin update writing@ai-toolkit-archive
claude plugin update design@ai-toolkit-archive
claude plugin update publishing@ai-toolkit-archive
claude plugin update planning@ai-toolkit-archive
```

로컬 저장소에서 추가한 마켓플레이스는 클론의 원본 파일을 직접 실행한다. hook과 skill이 읽는 경로가 캐시가 아니라 클론 안의 `plugins/` 경로인 것으로 확인했다(2026-12-06). 따라서 클론을 수정하거나 갱신하면 별도의 업데이트 명령 없이 반영된다.

```bash
git -C <클론 경로> pull
```

두 방식 모두 Claude Code를 다시 시작해야 변경 사항이 적용된다.

## 4. 사용 방법

### 4.1. skill 호출

Claude Code는 요청 내용에 맞는 skill을 description에 따라 자동으로 선택한다. skill을 직접 호출하려면 `/플러그인:skill` 형식으로 입력한다.

```text
/writing:writing-docs-in-korean 설계 문서 초안을 작성해줘
/publishing:serving-md-docs docs --port 8200
/publishing:exporting-md-to-pdf docs/report.md
```

### 4.2. 문서 검토와 반영

문서 검토는 아래 순서로 진행한다.

1. "검토해줘" 같은 요청 또는 `@doc-reviewer`로 검토 요청
2. `doc-reviewer`가 검토 폴더(`.{문서 이름}.review/`)에 `comments.jsonl`과 `review.html` 생성
3. 사용자가 Chrome이나 Edge에서 `review.html`을 열고, 검토 폴더를 연결한 뒤 의견별로 "적용" 또는 "유지"를 선택하고 "결정 저장" 클릭
4. "검토 의견 반영해줘" 같은 요청으로 `applying-doc-reviewer-comments` 실행
5. 검토 페이지의 "다시 읽기"나 `git diff`로 반영 결과 확인

- 적용으로 결정한 의견을 반영하지 않은 채 다시 검토를 요청하면 `doc-reviewer`는 검토하지 않고 반영하지 않은 결정의 건수만 보고

## 5. 저장소 관리 규칙

- 플러그인 구분: 다루는 대상이 같은 skill끼리 하나의 플러그인으로 구성
- skill 하나만 사용하는 자료: 그 skill 폴더의 `references/`에 저장, `${CLAUDE_SKILL_DIR}/references/<파일>`로 참조
- 플러그인 안의 여러 skill이 함께 사용하는 지침: 그 플러그인의 `shared/`에 저장, `${CLAUDE_PLUGIN_ROOT}/shared/<파일>`로 참조
- 다른 skill의 자료: 파일을 직접 읽지 않고 그 skill을 호출
- skill 이름: 동명사형(동사+ing)
- 문서 저장소에 복사하거나 직접 실행하는 파일: 그 플러그인의 `assets/`에 저장, `${CLAUDE_PLUGIN_ROOT}/assets/<파일>`로 참조
