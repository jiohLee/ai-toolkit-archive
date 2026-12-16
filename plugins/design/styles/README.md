# 문서 스타일

| 항목 | 내용 |
| :---: | :--- |
| **최종 수정일** | 2026-12-17 |
| **범위** | Markdown Preview Enhanced(MPE)의 미리보기와 PDF에 적용하는 스타일의 기능, 글꼴, 색, 모양 |

> `exporting-md-to-pdf`가 설치하는 [style.less](../skills/exporting-md-to-pdf/references/style.less)의 구성과 수정 방법을 정리한다. 이 폴더에는 스타일의 바탕이 되는 기능 정의, 디자인 명세, 렌더링 확인용 문서를 둔다.

#### 목차

- [1. 스타일의 구성](#1-스타일의-구성)
  - [1.1. 디자인 형식 추가](#11-디자인-형식-추가)
- [2. 기능 정의](#2-기능-정의)
- [3. Apple 디자인 형식](#3-apple-디자인-형식)
  - [3.1. 글꼴](#31-글꼴)
  - [3.2. 색](#32-색)
  - [3.3. 모양](#33-모양)

## 1. 스타일의 구성

- 읽기용 문서의 미리보기와 PDF 내보내기에 Markdown Preview Enhanced(MPE)를 쓴다.
- 미리보기 테마는 github-light를 바탕으로 한다. VS Code 설정에서 `markdown-preview-enhanced.previewTheme`은 `github-light.css`, `markdown-preview-enhanced.codeBlockTheme`은 `github.css`로 둔다.
- `base.less`는 디자인과 상관없이 모든 형식에 공통으로 쓰는 기능을 정의한다.
- 디자인 형식의 스타일 파일은 `base.less`의 기능에 디자인 명세의 글꼴, 색, 모양을 더한다.
- 여백, 간격, 행간, 제목 크기처럼 디자인 형식에서 정하지 않은 항목은 github-light를 그대로 쓴다.

**확인 문서:** [test-mpe](./test-mpe.md)

### 1.1. 디자인 형식 추가

디자인 형식은 아래 순서로 만든다.

1. getdesign.md에서 디자인 명세를 받아 이 폴더에 `DESIGN.{디자인}.md`로 둔다.
2. 디자인 명세와 `base.less`를 합쳐 이 폴더에 `style.{디자인}.less`를 만든다.
3. `test-mpe.md`를 미리보기와 PDF로 렌더링해 확인하고 스타일 파일을 고친다.
4. 기본 디자인으로 사용하려면 `exporting-md-to-pdf/references/style.less`를 새 스타일로 바꾼다.

## 2. 기능 정의

**설정 파일:** [base.less](./base.less)

<div align="center">

| 항목 | 적용 대상 및 설정 값 | 동작 |
| :---: | :--- | :--- |
| 한국어 줄바꿈 | 미리보기 영역에 `word-break: keep-all` | 한글을 음절이 아니라 어절 단위로 줄바꿈한다. |
| 첫 요소 위 여백 | 미리보기 영역의 첫 자식(`> :first-child`)에 `margin-top: 0` | 문서 제목(H1) 위에 빈칸을 두지 않는다. |
| 제목 구분선 | `h1`, `h2`, `h3`, `h4`에 `border-bottom: 1px solid #ccc` | H1부터 H4까지 제목 아래에 1px 회색 실선을 표시한다. |
| 제목 아래 여백 | `h1`, `h2`, `h3`, `h4`에 `padding-bottom: 0.3em` | 제목 글자와 아래 구분선 사이에 여백을 둔다. |
| 링크 밑줄 | `a:hover`에 `text-decoration: underline` | 링크에 마우스를 올리면 밑줄을 표시한다. |
| 코드 블록 줄바꿈 | `pre`, `pre code`에 `white-space: pre-wrap`, `overflow-wrap: anywhere`, `word-break: break-word` | 긴 줄과 공백 없는 URL을 가로 스크롤 대신 다음 줄로 넘긴다. |
| 표 표시 방식 | `div[align="center"] table`에 `display: table`, `width: auto` | 가운데 정렬 영역의 표를 내용에 맞는 너비의 표 형태로 표시한다. |
| 표 가운데 정렬 | `div[align="center"] table`에 `margin-left: auto`, `margin-right: auto` | 표의 좌우 여백을 자동으로 배분해 가운데에 배치한다. |
| 인쇄 글자 크기 | `@media print`에 `font-size: 12px` | 인쇄할 때 본문을 12px로 하고, em 단위 크기도 같은 비율로 맞춘다. |
| 인쇄 배경색 | `@media print`에 `print-color-adjust: exact` | 인쇄할 때 코드, 인용문, callout의 배경색을 그대로 남긴다. |
| 인쇄 페이지 나눔 | `@media print`의 `h2`에 `break-before: page`, `page-break-before: always`, `margin-top: 0` | 인쇄할 때 H2 제목 앞에서 새 페이지를 시작하고, 새 페이지 맨 위에 빈칸을 두지 않는다. |
| 인쇄 잘림 방지 | `@media print`의 `blockquote`, `.callout`, `img`, `tr`에 `break-inside: avoid` | 인용문, callout, 이미지, 표 행이 두 페이지로 나뉘지 않게 한다. |
| 인쇄 넘침 방지 | `@media print`의 `th`, `td`, `code`에 `overflow-wrap: anywhere`, `code`에 `white-space: pre-wrap` | 넓은 표와 긴 인라인 코드를 페이지 폭 안에서 줄바꿈해, PDF 전체가 축소되지 않게 한다. |

</div>

*Table 1. `base.less`의 기능 정의*

## 3. Apple 디자인 형식

**설정 파일:** [style.less](../skills/exporting-md-to-pdf/references/style.less)

- [DESIGN.apple](./DESIGN.apple.md)에서 글꼴, 색, 모양을 가져와 `base.less`에 더한다.
- `style.less` 끝의 기능 구역은 `base.less`를 그대로 옮긴 것이다. `base.less`를 고치면 이 구역도 같이 고친다.
- 미리보기에 맞지 않는 디자인 명세 항목(웹 페이지용 제목 크기, 여백, 행간 등)은 가져오지 않고 github-light를 쓴다.

### 3.1. 글꼴

<div align="center">

| 항목 | 적용 대상 및 설정 값 | 디자인 명세 근거 |
| :---: | :--- | :--- |
| 본문 서체 | `"Apple SD Gothic Neo", "Malgun Gothic", sans-serif` | 명세의 SF Pro 대신 OS의 한글 시스템 서체. 영문과 원문자(①)도 같은 서체로 그려 그림과 맞춘다. |
| 고정폭 서체 | 코드, `kbd`, 코드 블록에 `Menlo, Consolas, monospace` | 명세에 없음. macOS는 Menlo, Windows는 Consolas |
| 본문 크기 | 미리보기 `15px`, 인쇄 `12px` | `typography.body`(17px)보다 작게 줄여 쓴다. |
| 굵은 글씨 | `strong`, `b`, 표 머리, callout 제목에 `font-weight: 600` | 700이 아니라 600을 쓰는 원칙 |
| 작은 글씨 | 표 머리, 각주에 본문의 14/17배(본문 17px이면 14px, 15px이면 약 12.4px) | `typography.caption-strong`, `typography.caption` |

</div>

*Table 2. MPE Apple 디자인 형식의 글꼴*

### 3.2. 색

<div align="center">

| 디자인 명세 토큰 | 값 | 적용 대상 |
| :---: | :--- | :--- |
| `colors.ink` | `#1d1d1f` | 본문, 제목, 굵은 글씨, 인라인 코드, 표 머리 글자 |
| `colors.primary` | `#0066cc` | 링크, 체크박스, `mark` 배경(12%), NOTE callout |
| `colors.ink-muted-80` | `#333333` | 인용문, 각주 글자 |
| `colors.ink-muted-48` | `#7a7a7a` | 취소선 |
| `colors.hairline` | `#e0e0e0` | 수평선, 표 머리 아래 선, `kbd` 테두리 |
| `colors.divider-soft` | `#f0f0f0` | 표 행 구분선 |
| `colors.canvas-parchment` | `#f5f5f7` | 인라인 코드, `kbd`, 코드 블록, 인용문 배경 |

</div>

*Table 3. MPE Apple 디자인 형식의 색*

- TIP, IMPORTANT, CAUTION callout은 디자인 명세의 단일 강조색 원칙에서 벗어나, 연두, 보라, 빨강 제목과 파스텔 배경을 쓴다. WARNING은 crossnote 기본 주황을 쓴다.
- GitHub 알림 5종 외의 callout 타입은 crossnote 기본 색을 쓴다.

### 3.3. 모양

- 모서리 반지름은 모든 요소에 `5px`(`rounded.xs`)를 쓴다.
- 안쪽 여백의 px 값은 디자인 명세의 본문 17px 기준이다. `style.less`에는 17px에 대한 비율(em)로 쓰여 있어, 본문 크기(미리보기 15px, 인쇄 12px)에 따라 같은 비율로 줄어든다.

<div align="center">

| 항목 | 적용 대상 및 설정 값 | 동작 |
| :---: | :--- | :--- |
| 인라인 칩 | 인라인 코드, `kbd`에 `padding: .12em .38em` | github-light의 앞뒤 공백 문자 대신 안쪽 여백을 둔 작은 칩으로 표시한다. |
| 코드 블록 카드 | `pre`에 `padding: 20px` | 코드 블록을 모서리가 둥근 카드로 표시한다. |
| 인용문 카드 | `blockquote`에 `padding: 17px 24px` | github-light의 왼쪽 막대를 남긴 카드로 표시한다. |
| callout 카드 | `.callout`에 `padding: 14px 24px`, 첫 문단 위와 마지막 요소 아래 여백 0 | callout 위아래 안쪽 여백을 같게 맞춘 카드로 표시한다. |
| callout 아이콘 | GitHub 알림 5종에 GitHub Octicons SVG를 CSS mask로 표시하고 제목 줄 안에 배치 | 아이콘이 callout 색을 따르고, 왼쪽 끝이 본문 첫 글자와 맞는다. |
| 표 | `th`, `td`에 격자 없이 아래 선만, `padding: 10px 16px 10px 0`, 왼쪽 위 정렬 | 세로선 없이 가로선으로만 행을 구분한다. |
| 수평선 | `hr`에 `height: 1px` | github-light의 4px 막대 대신 가는 선으로 표시한다. |
| 이미지 | `img`에 `border-radius: 5px` | 이미지 모서리를 둥글게 표시한다. |

</div>

*Table 4. MPE Apple 디자인 형식의 모양*
