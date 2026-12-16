# 마크다운 렌더링 테스트

| 항목 | 내용 |
| :---: | :--- |
| **작성 상태** | 완료 |
| **범위** | GitHub Flavored Markdown(GFM)과 GitHub 확장 문법 |
| **기준** | GitHub 렌더링 결과 |
| **실행 환경** | markdown-preview-enhanced |
| **연관 문서** | [DESIGN.apple](./DESIGN.apple.md) |

> GitHub 기준 마크다운 문법을 한 문서에 모아 **markdown-preview-enhanced의 렌더링 결과를 확인한다**. 테스트 예시는 문법을 그대로 보여 주려고 문서 형식 규칙을 일부러 따르지 않는다.

#### 목차

- [1. 제목](#1-제목)
  - [1.1. ATX 제목](#11-atx-제목)
  - [1.2. 닫는 #이 있는 제목](#12-닫는-이-있는-제목)
  - [1.3. Setext 제목](#13-setext-제목)
  - [1.4. 제목 안의 인라인 문법: 굵게, 기울임, 코드, 링크](#14-제목-안의-인라인-문법-굵게-기울임-코드-링크)
- [2. 문단과 줄바꿈](#2-문단과-줄바꿈)
  - [2.1. 문단](#21-문단)
  - [2.2. 줄바꿈](#22-줄바꿈)
- [3. 강조](#3-강조)
  - [3.1. 강조 문법](#31-강조-문법)
  - [3.2. 단어 중간 강조](#32-단어-중간-강조)
- [4. 인용문](#4-인용문)
  - [4.1. 한 줄 인용문](#41-한-줄-인용문)
  - [4.2. 여러 줄 인용문](#42-여러-줄-인용문)
  - [4.3. 중첩 인용문](#43-중첩-인용문)
  - [4.4. 블록을 담은 인용문](#44-블록을-담은-인용문)
  - [4.5. 게으른 연속](#45-게으른-연속)
- [5. 목록](#5-목록)
  - [5.1. 순서 없는 목록](#51-순서-없는-목록)
  - [5.2. 순서 있는 목록](#52-순서-있는-목록)
  - [5.3. 섞인 목록](#53-섞인-목록)
  - [5.4. 느슨한 목록](#54-느슨한-목록)
  - [5.5. 여러 블록을 담은 목록 항목](#55-여러-블록을-담은-목록-항목)
  - [5.6. 작업 목록](#56-작업-목록)
- [6. 코드](#6-코드)
  - [6.1. 인라인 코드](#61-인라인-코드)
  - [6.2. 들여쓰기 코드 블록](#62-들여쓰기-코드-블록)
  - [6.3. 펜스 코드 블록](#63-펜스-코드-블록)
  - [6.4. 구문 강조](#64-구문-강조)
- [7. 수평선](#7-수평선)
- [8. 링크](#8-링크)
  - [8.1. 인라인 링크](#81-인라인-링크)
  - [8.2. 참조 링크](#82-참조-링크)
  - [8.3. 자동 링크](#83-자동-링크)
  - [8.4. 링크 안의 인라인 문법](#84-링크-안의-인라인-문법)
- [9. 이미지](#9-이미지)
  - [9.1. 인라인 이미지](#91-인라인-이미지)
  - [9.2. 참조 이미지](#92-참조-이미지)
  - [9.3. 링크로 감싼 이미지](#93-링크로-감싼-이미지)
  - [9.4. HTML 이미지](#94-html-이미지)
  - [9.5. 깨진 이미지](#95-깨진-이미지)
  - [9.6. 문서 형식 이미지](#96-문서-형식-이미지)
- [10. 표](#10-표)
  - [10.1. 기본 표](#101-기본-표)
  - [10.2. 정렬](#102-정렬)
  - [10.3. 셀 안의 인라인 문법](#103-셀-안의-인라인-문법)
  - [10.4. 바깥 파이프를 생략한 표](#104-바깥-파이프를-생략한-표)
  - [10.5. 넓은 표](#105-넓은-표)
  - [10.6. 문서 형식 표](#106-문서-형식-표)
- [11. 각주](#11-각주)
- [12. 알림](#12-알림)
- [13. 수식](#13-수식)
  - [13.1. 인라인 수식](#131-인라인-수식)
  - [13.2. 블록 수식](#132-블록-수식)
  - [13.3. math 코드 블록](#133-math-코드-블록)
  - [13.4. 행렬](#134-행렬)
  - [13.5. 달러 기호 이스케이프](#135-달러-기호-이스케이프)
- [14. 다이어그램](#14-다이어그램)
  - [14.1. Mermaid 순서도](#141-mermaid-순서도)
  - [14.2. Mermaid 시퀀스 다이어그램](#142-mermaid-시퀀스-다이어그램)
  - [14.3. Mermaid 간트 차트](#143-mermaid-간트-차트)
  - [14.4. GeoJSON](#144-geojson)
  - [14.5. TopoJSON](#145-topojson)
  - [14.6. STL 3D 모델](#146-stl-3d-모델)
- [15. HTML](#15-html)
  - [15.1. 접을 수 있는 영역](#151-접을-수-있는-영역)
  - [15.2. 정의 목록](#152-정의-목록)
  - [15.3. 인라인 HTML](#153-인라인-html)
  - [15.4. 블록 HTML 안의 마크다운](#154-블록-html-안의-마크다운)
  - [15.5. 실행되면 안 되는 태그](#155-실행되면-안-되는-태그)
- [16. 이모지](#16-이모지)
  - [16.1. 단축 코드](#161-단축-코드)
  - [16.2. 유니코드 이모지](#162-유니코드-이모지)
- [17. 이스케이프와 엔티티](#17-이스케이프와-엔티티)
  - [17.1. 백슬래시 이스케이프](#171-백슬래시-이스케이프)
  - [17.2. HTML 엔티티](#172-html-엔티티)
  - [17.3. 코드 안의 이스케이프](#173-코드-안의-이스케이프)
- [18. 주석](#18-주석)
- [19. 엣지 케이스](#19-엣지-케이스)
  - [19.1. 긴 단어와 긴 URL](#191-긴-단어와-긴-url)
  - [19.2. 여러 문자 혼용](#192-여러-문자-혼용)
  - [19.3. 깊은 목록 안의 코드](#193-깊은-목록-안의-코드)
  - [19.4. 빈 문법](#194-빈-문법)
  - [19.5. 제목 바로 뒤의 표](#195-제목-바로-뒤의-표)
  - [19.6. 문서 끝](#196-문서-끝)

## 1. 제목

### 1.1. ATX 제목

아래 제목은 렌더링 예시이므로 번호를 붙이지 않고 목차에도 넣지 않는다.

# 제목 1

## 제목 2

### 제목 3

#### 제목 4

##### 제목 5

###### 제목 6

### 1.2. 닫는 `#`이 있는 제목 ###

이 절의 제목은 끝에 `###`을 붙여 썼다. 렌더링 결과에는 닫는 `#`이 보이지 않아야 한다.

### 1.3. Setext 제목

아래 제목은 렌더링 예시다.

Setext 제목 1
=============

Setext 제목 2
-------------

### 1.4. 제목 안의 인라인 문법: **굵게**, *기울임*, `코드`, [링크](#1-제목)

이 절의 제목에 인라인 문법을 넣었다.

---

## 2. 문단과 줄바꿈

### 2.1. 문단

첫 번째 문단이다. 같은 문단 안에서
줄을 바꿔 써도 렌더링하면 한 줄로 이어진다(soft break).

두 번째 문단이다. 빈 줄로 문단을 나눈다.

### 2.2. 줄바꿈

줄 끝에 공백 두 칸을 넣으면 줄이 바뀐다.  
이 줄은 공백 두 칸 뒤에 왔다.

줄 끝에 백슬래시를 넣어도 줄이 바뀐다.\
이 줄은 백슬래시 뒤에 왔다.

HTML 태그로 줄을 바꿀 수도 있다.<br>
이 줄은 `<br>` 뒤에 왔다.

---

## 3. 강조

### 3.1. 강조 문법

<div align="center">

| 문법 | 결과 |
| :---: | :--- |
| `*기울임*` / `_기울임_` | *기울임* / _기울임_ |
| `**굵게**` / `__굵게__` | **굵게** / __굵게__ |
| `***굵은 기울임***` | ***굵은 기울임*** |
| `**굵게 안의 _기울임_**` | **굵게 안의 _기울임_** |
| `~~취소선~~` / `~취소선~` | ~~취소선~~ / ~취소선~ |
| `<sub>아래 첨자</sub>` | H<sub>2</sub>O |
| `<sup>위 첨자</sup>` | E = mc<sup>2</sup> |
| `<ins>밑줄</ins>` | <ins>밑줄</ins> |
| `<mark>형광펜</mark>` | <mark>형광펜</mark> |
| `<kbd>Ctrl</kbd>` | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>V</kbd> |

</div>

*Table 1. 강조 문법과 렌더링 결과*

### 3.2. 단어 중간 강조

별표는 단어 중간에서도 강조한다: un*frigging*believable, un**frigging**believable

밑줄은 단어 중간에서 강조하지 않는다: snake_case_variable_name

---

## 4. 인용문

### 4.1. 한 줄 인용문

> 한 줄 인용문이다.

### 4.2. 여러 줄 인용문

> 여러 줄 인용문이다.
> 같은 인용문 안의 두 번째 줄이다.
>
> 인용문 안의 두 번째 문단이다.

### 4.3. 중첩 인용문

> 바깥 인용문
>
> > 안쪽 인용문
> >
> > > 세 번째 단계 인용문

### 4.4. 블록을 담은 인용문

> #### 인용문 안의 제목
>
> - 인용문 안의 목록
> - **굵게**와 `코드`
>
> ```js
> console.log("인용문 안의 코드 블록");
> ```

### 4.5. 게으른 연속

> 이 줄은 `>`로 시작하고
이 줄은 `>` 없이 이어진다.

---

## 5. 목록

### 5.1. 순서 없는 목록

- `-` 항목
- 두 번째 항목
  - 중첩 항목
    - 세 번째 단계
      - 네 번째 단계

* `*` 항목
* 두 번째 항목

+ `+` 항목
+ 두 번째 항목

### 5.2. 순서 있는 목록

1. 첫 번째
2. 두 번째
   1. 중첩 첫 번째
   2. 중첩 두 번째
3. 세 번째

1. 모든 번호를 1로 써도
1. 렌더링하면
1. 번호가 차례로 매겨진다

57. 57번부터 시작하는 목록
58. 다음 항목

1) 괄호 표기 목록
2) 두 번째 항목

### 5.3. 섞인 목록

1. 순서 있는 항목
   - 순서 없는 하위 항목
   - 순서 없는 하위 항목
2. 순서 있는 항목
   1. 순서 있는 하위 항목

### 5.4. 느슨한 목록

- 항목 사이에 빈 줄이 있으면

- 각 항목이 문단으로 감싸진다

- 줄 간격이 넓어진다

### 5.5. 여러 블록을 담은 목록 항목

1. 첫 문단이다.

   들여쓴 두 번째 문단이다.

   > 항목 안의 인용문

   ```bash
   echo "항목 안의 코드 블록"
   ```

2. 다음 항목

### 5.6. 작업 목록

- [x] 완료한 작업
- [ ] 남은 작업
- [ ] **굵게**와 `코드`가 섞인 작업
  - [x] 완료한 하위 작업
  - [ ] 남은 하위 작업
- [ ] \(이스케이프한 괄호로 시작하는 작업)

---

## 6. 코드

### 6.1. 인라인 코드

`npm install`처럼 백틱으로 감싼다.

백틱을 포함하려면 백틱을 더 써서 감싼다: ``a `b` c``

### 6.2. 들여쓰기 코드 블록

    공백 네 칸으로 들여쓴 코드 블록이다.
    def hello():
        return "world"

### 6.3. 펜스 코드 블록

아래 두 블록은 언어를 지정하지 않은 예시다.

```
언어를 지정하지 않은 코드 블록
```

~~~
물결표 펜스 코드 블록
~~~

````markdown
```js
// 백틱 네 개로 감싸면 안에 백틱 세 개를 넣을 수 있다
```
````

### 6.4. 구문 강조

```javascript
// JavaScript
const greet = (name) => {
  return `Hello, ${name}!`;
};
console.log(greet("world"));
```

```typescript
// TypeScript
interface User {
  id: number;
  name: string;
}
const user: User = { id: 1, name: "jioh" };
```

```python
# Python
from dataclasses import dataclass

@dataclass
class Point:
    x: float
    y: float

    def norm(self) -> float:
        return (self.x ** 2 + self.y ** 2) ** 0.5
```

```c
// C
#include <stdio.h>

int main(void) {
    printf("Hello, world!\n");
    return 0;
}
```

```rust
// Rust
fn main() {
    let v: Vec<i32> = (1..=5).map(|x| x * x).collect();
    println!("{:?}", v);
}
```

```bash
# Bash
for f in *.md; do
  echo "processing $f"
done
```

```powershell
# PowerShell
Get-ChildItem -Filter *.md | ForEach-Object { $_.Name }
```

```json
{
  "name": "sample-project",
  "version": "1.0.0",
  "private": true,
  "tags": ["markdown", "test"]
}
```

```yaml
name: CI
on: [push]
jobs:
  build:
    runs-on: ubuntu-latest
```

```html
<!DOCTYPE html>
<html lang="ko">
  <body>
    <h1 class="title">Hello</h1>
  </body>
</html>
```

```css
.markdown-body h1 {
  font-size: 2em;
  border-bottom: 1px solid #d0d7de;
}
```

```sql
SELECT id, name
FROM users
WHERE created_at >= '2026-01-01'
ORDER BY name;
```

```diff
- 삭제한 줄
+ 추가한 줄
  바뀌지 않은 줄
! 변경한 줄
# 주석
```

```text
sample-project/
├── settings/
│   └── markdown-preview-enhanced/
│       ├── style.less
│       └── test-mpe.md
└── CLAUDE.md
```

---

## 7. 수평선

세 가지 표기가 모두 같은 수평선을 만든다.

---

***

___

---

## 8. 링크

### 8.1. 인라인 링크

[GitHub](https://github.com)

[제목이 있는 링크](https://github.com "GitHub 홈")

[상대 경로 링크](./DESIGN.apple.md)

[문서 안의 제목 링크](#3-강조)

### 8.2. 참조 링크

[참조 링크][gfm-spec]

[대소문자를 가리지 않는 참조][GFM-SPEC]

[축약 참조 링크][]

[축약 참조 링크]

[gfm-spec]: https://github.github.com/gfm/ "GFM 명세"

[축약 참조 링크]: https://docs.github.com/ko/get-started/writing-on-github

### 8.3. 자동 링크

꺾쇠 자동 링크: <https://github.com>

이메일 자동 링크: <example@example.com>

확장 자동 링크(GFM): https://github.com, www.github.com, example@example.com

### 8.4. 링크 안의 인라인 문법

[**굵은** `코드` 링크](https://github.com)

---

## 9. 이미지

### 9.1. 인라인 이미지

![Octocat](https://myoctocat.com/assets/images/base-octocat.svg "Octocat")

### 9.2. 참조 이미지

![Octocat 참조][octocat]

[octocat]: https://myoctocat.com/assets/images/base-octocat.svg

### 9.3. 링크로 감싼 이미지

[![Octocat 링크](https://myoctocat.com/assets/images/base-octocat.svg)](https://github.com)

### 9.4. HTML 이미지

크기를 지정한 이미지:

<img src="https://myoctocat.com/assets/images/base-octocat.svg" alt="Octocat" width="120">

가운데 정렬한 이미지:

<p align="center">
  <img src="https://myoctocat.com/assets/images/base-octocat.svg" alt="Octocat" width="80">
</p>

### 9.5. 깨진 이미지

이미지를 찾지 못하면 대체 텍스트가 보여야 한다.

![이미지를 찾지 못하면 이 대체 텍스트가 보인다](./not-found.png)

### 9.6. 문서 형식 이미지

문서에서 쓰는 이미지 형식이다. 이미지가 가운데에 놓이고 아래에 캡션이 붙어야 한다.

<div align="center">
  <img src="https://myoctocat.com/assets/images/base-octocat.svg" width=30%>
</div>

*Figure 1. 문서 형식으로 넣은 Octocat 이미지*

---

## 10. 표

### 10.1. 기본 표

| 이름 | 설명 |
| --- | --- |
| 표 | 행과 열로 데이터를 나타낸다 |
| 셀 | 행과 열이 만나는 칸이다 |

### 10.2. 정렬

| 왼쪽 정렬 | 가운데 정렬 | 오른쪽 정렬 |
| :--- | :---: | ---: |
| 1 | 2 | 3 |
| 왼쪽 | 가운데 | 오른쪽 |
| 긴 내용이 들어간 셀 | 긴 내용이 들어간 셀 | 긴 내용이 들어간 셀 |

### 10.3. 셀 안의 인라인 문법

| 문법 | 예시 |
| --- | --- |
| 굵게 | **bold** |
| 기울임 | *italic* |
| 취소선 | ~~strike~~ |
| 코드 | `code` |
| 링크 | [GitHub](https://github.com) |
| 파이프 문자 | `a \| b` |
| 줄바꿈 | 첫 줄<br>둘째 줄 |
| 빈 셀 | |

### 10.4. 바깥 파이프를 생략한 표

열 1 | 열 2
--- | ---
값 1 | 값 2

### 10.5. 넓은 표

가로 스크롤이 생기는지 확인한다.

| 열 1 | 열 2 | 열 3 | 열 4 | 열 5 | 열 6 | 열 7 | 열 8 | 열 9 | 열 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 가나다라마바사 | 가나다라마바사 | 가나다라마바사 | 가나다라마바사 | 가나다라마바사 | 가나다라마바사 | 가나다라마바사 | 가나다라마바사 | 가나다라마바사 | 가나다라마바사 |

### 10.6. 문서 형식 표

문서에서 쓰는 표 형식이다. 10.1절부터 10.5절까지의 표는 GFM 표 자체를 확인하려고 이 형식을 쓰지 않았다.

<div align="center">

| 확인 항목 | 기대 결과 |
| :---: | :--- |
| **표 위치** | 표가 가운데에 놓인다 |
| **열 정렬** | 첫 열은 가운데, 둘째 열은 왼쪽으로 정렬된다 |
| **캡션** | 표 아래에 `Table 2.` 캡션이 붙는다 |

</div>

*Table 2. 문서 형식 표의 확인 항목*

---

## 11. 각주

각주를 다는 문장이다.[^1] 이름을 붙인 각주도 쓸 수 있다.[^note]

이 장의 각주 정의는 문법 확인을 위해 본문 중간에 썼다. 렌더링하면 정의 위치와 상관없이 문서 끝에 모여야 한다. 12장과 13장의 출처 각주(3번부터)는 형식 가이드대로 문서 끝에 정의했다.

[^1]: 첫 번째 각주 내용이다.

[^note]: 이름을 붙인 각주다.

    들여쓰면 각주 안에 여러 문단을 넣을 수 있다.

---

## 12. 알림

GitHub 문서는 알림을 중요한 정보를 강조하는 blockquote 기반 마크다운 확장으로 설명한다[^3]. 아래 알림 문장은 GitHub 문서의 예시 문장을 옮겼다.

> [!NOTE]
> 내용을 훑어볼 때도 알아야 하는 유용한 정보다[^4].

> [!TIP]
> 더 잘하거나 더 쉽게 하는 데 도움이 되는 조언이다[^5].

> [!IMPORTANT]
> 목표를 이루려면 꼭 알아야 하는 정보다[^6].

> [!WARNING]
> 문제를 피하려면 바로 주의해야 하는 정보다[^7].

> [!CAUTION]
> 특정 행동의 위험이나 나쁜 결과를 알린다[^8].

---

## 13. 수식

GitHub는 수식을 MathJax로 렌더링한다[^9].

### 13.1. 인라인 수식

질량-에너지 등가식은 $E = mc^2$이다.

달러 기호와 백틱을 함께 쓰는 표기: $`\sqrt{3}`$

### 13.2. 블록 수식

$$
\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}
$$

$$
\begin{aligned}
\nabla \cdot \mathbf{E} &= \frac{\rho}{\varepsilon_0} \\
\nabla \times \mathbf{B} &= \mu_0 \mathbf{J} + \mu_0 \varepsilon_0 \frac{\partial \mathbf{E}}{\partial t}
\end{aligned}
$$

$$
\begin{aligned}
(a + b)^2 &= (a + b)(a + b) \\
&= a^2 + 2ab + b^2 \quad (\because ab = ba) \\
\therefore (a + b)^2 &= a^2 + 2ab + b^2
\end{aligned}
$$

### 13.3. `math` 코드 블록

```math
\left( \sum_{k=1}^n a_k b_k \right)^2 \leq \left( \sum_{k=1}^n a_k^2 \right) \left( \sum_{k=1}^n b_k^2 \right)
```

### 13.4. 행렬

$$
A = \begin{bmatrix}
1 & 2 & 3 \\
4 & 5 & 6 \\
7 & 8 & 9
\end{bmatrix}
$$

### 13.5. 달러 기호 이스케이프

아래 문장의 달러 기호는 수식이 아니다.

가격은 <span>$</span>100, <span>$</span>200이다.

---

## 14. 다이어그램

14.4절부터 14.6절까지는 GitHub에서만 그림으로 렌더링한다. 다른 렌더러에서는 코드 블록으로 보일 수 있다.

### 14.1. Mermaid 순서도

```mermaid
flowchart LR
    A[시작] --> B{조건}
    B -- 예 --> C[처리]
    B -- 아니오 --> D[종료]
    C --> D
```

### 14.2. Mermaid 시퀀스 다이어그램

```mermaid
sequenceDiagram
    participant U as 사용자
    participant S as 서버
    U->>S: 요청
    S-->>U: 응답
```

### 14.3. Mermaid 간트 차트

```mermaid
gantt
    title 일정
    dateFormat YYYY-MM-DD
    section 준비
    자료 조사 :a1, 2026-11-01, 3d
    초안 작성 :after a1, 4d
```

### 14.4. GeoJSON

```geojson
{
  "type": "Feature",
  "geometry": { "type": "Point", "coordinates": [126.978, 37.5665] },
  "properties": { "name": "서울" }
}
```

### 14.5. TopoJSON

```topojson
{
  "type": "Topology",
  "transform": { "scale": [0.0005, 0.0001], "translate": [100, 0] },
  "objects": {
    "example": {
      "type": "GeometryCollection",
      "geometries": [
        { "type": "Point", "properties": { "prop0": "value0" }, "coordinates": [4000, 5000] }
      ]
    }
  },
  "arcs": []
}
```

### 14.6. STL 3D 모델

```stl
solid cube_corner
  facet normal 0.0 -1.0 0.0
    outer loop
      vertex 0.0 0.0 0.0
      vertex 1.0 0.0 0.0
      vertex 0.0 0.0 1.0
    endloop
  endfacet
  facet normal 0.0 0.0 -1.0
    outer loop
      vertex 0.0 0.0 0.0
      vertex 0.0 1.0 0.0
      vertex 1.0 0.0 0.0
    endloop
  endfacet
  facet normal -1.0 0.0 0.0
    outer loop
      vertex 0.0 0.0 0.0
      vertex 0.0 0.0 1.0
      vertex 0.0 1.0 0.0
    endloop
  endfacet
  facet normal 0.577 0.577 0.577
    outer loop
      vertex 1.0 0.0 0.0
      vertex 0.0 1.0 0.0
      vertex 0.0 0.0 1.0
    endloop
  endfacet
endsolid
```

---

## 15. HTML

### 15.1. 접을 수 있는 영역

<details>
<summary>펼쳐 보기</summary>

접힌 내용이다. 빈 줄을 두면 안에서도 **마크다운**이 동작한다.

- 목록 항목
- `코드`

```js
console.log("details 안의 코드 블록");
```

</details>

<details open>
<summary>처음부터 펼쳐진 영역</summary>

`open` 속성을 주면 펼쳐진 상태로 시작한다.

</details>

### 15.2. 정의 목록

<dl>
  <dt>마크다운</dt>
  <dd>읽기 쉬운 일반 텍스트 서식 문법이다.</dd>
  <dt>GFM</dt>
  <dd>GitHub가 확장한 마크다운 방언이다.</dd>
</dl>

### 15.3. 인라인 HTML

<abbr title="GitHub Flavored Markdown">GFM</abbr>은 CommonMark를 확장했다.

<q>짧은 인용</q>과 <cite>작품 제목</cite>, <var>변수</var>, <samp>출력 예시</samp>를 표시한다.

### 15.4. 블록 HTML 안의 마크다운

<div align="center">

**가운데 정렬한 굵은 글씨**다. 빈 줄을 두면 HTML 블록 안에서도 마크다운이 동작한다.

</div>

### 15.5. 실행되면 안 되는 태그

아래 `<script>`가 실행되지 않아야 한다. 경고창이 뜨면 렌더러가 스크립트를 실행한 것이다.

<script>alert("이 스크립트는 실행되지 않아야 한다");</script>

---

## 16. 이모지

### 16.1. 단축 코드

:smile: :rocket: :white_check_mark: :warning: :memo: :+1: :tada:

### 16.2. 유니코드 이모지

😀 🚀 ✅ ⚠️ 📝 👍 🎉

---

## 17. 이스케이프와 엔티티

### 17.1. 백슬래시 이스케이프

\*별표\* \_밑줄\_ \`백틱\` \# 샵 \+ 더하기 \- 빼기 \. 마침표 \! 느낌표

\[대괄호\] \(소괄호\) \{중괄호\} \< 꺾쇠 \> \| 파이프 \\ 백슬래시 \~ 물결표

### 17.2. HTML 엔티티

&copy; &reg; &trade; &amp; &lt; &gt; &quot; &nbsp;공백 &mdash; &hellip; &rarr; &#35; &#x1F600;

### 17.3. 코드 안의 이스케이프

`\*별표\*`와 `&copy;`는 코드 안에서 그대로 보인다.

---

## 18. 주석

아래에 주석 두 개가 있다. 렌더링 결과에는 보이지 않아야 한다.

<!-- 이 주석은 렌더링 결과에 보이지 않는다. -->

[//]: # (이 줄도 링크 참조 정의를 이용한 주석이라 보이지 않는다.)

---

## 19. 엣지 케이스

### 19.1. 긴 단어와 긴 URL

가나다라마바사아자차카타파하가나다라마바사아자차카타파하가나다라마바사아자차카타파하가나다라마바사아자차카타파하

https://example.com/a/very/long/path/that/should/wrap/inside/the/preview/without/breaking/the/layout/of/the/page/at/all

`a_very_long_inline_code_span_that_should_wrap_or_scroll_without_breaking_the_layout_of_the_page`

### 19.2. 여러 문자 혼용

한글 English 日本語 中文 123 ①②③ ㄱㄴㄷ 가~나 "큰따옴표" '작은따옴표' 「낫표」 — 줄표 · 가운뎃점

### 19.3. 깊은 목록 안의 코드

- 단계 1
  - 단계 2
    - 단계 3

      ```python
      print("깊은 목록 안의 코드 블록")
      ```

### 19.4. 빈 문법

[]() **** __ ``

### 19.5. 제목 바로 뒤의 표

| 열 | 값 |
| --- | --- |
| a | 1 |

### 19.6. 문서 끝

이 문서의 마지막 문단이다.

[^3]: [기본 쓰기 및 서식 지정 구문 (국문): 경고의 정의](https://docs.github.com/ko/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#:~:text=경고%28설명선,Markdown%20확장입니다)
[^4]: [기본 쓰기 및 서식 지정 구문 (국문): NOTE 경고 예시](https://docs.github.com/ko/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#:~:text=Useful%20information,skimming%20content)
[^5]: [기본 쓰기 및 서식 지정 구문 (국문): TIP 경고 예시](https://docs.github.com/ko/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#:~:text=Helpful%20advice,more%20easily)
[^6]: [기본 쓰기 및 서식 지정 구문 (국문): IMPORTANT 경고 예시](https://docs.github.com/ko/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#:~:text=Key%20information%20users,their%20goal)
[^7]: [기본 쓰기 및 서식 지정 구문 (국문): WARNING 경고 예시](https://docs.github.com/ko/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#:~:text=Urgent%20info,avoid%20problems)
[^8]: [기본 쓰기 및 서식 지정 구문 (국문): CAUTION 경고 예시](https://docs.github.com/ko/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#:~:text=Advises%20about%20risks,certain%20actions)
[^9]: [수학 식 작성 (국문): GitHub의 수학 렌더링 엔진](https://docs.github.com/ko/get-started/writing-on-github/working-with-advanced-formatting/writing-mathematical-expressions#:~:text=GitHub의%20수학%20렌더링,디스플레이%20엔진입니다)
