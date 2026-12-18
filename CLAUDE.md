# ai-toolkit-archive 지침

## 플러그인과 skill

- 다루는 대상이 같은 skill끼리 하나의 플러그인으로 구성한다.
- skill 이름은 동명사형(동사+ing)으로 짓는다.
- 다른 skill의 자료는 직접 읽지 않고 그 skill을 호출한다.
- skill이나 hook을 추가, 삭제하거나 용도를 바꾸면 `README.md`도 함께 수정한다.

## 파일의 위치

| 파일 | 위치 | 참조 방법 |
| :--- | :--- | :--- |
| skill 하나만 사용하는 자료 | 그 skill의 `references/` | `${CLAUDE_SKILL_DIR}/references/<파일>` |
| 여러 skill이 함께 사용하는 지침 | 플러그인의 `shared/` | `${CLAUDE_PLUGIN_ROOT}/shared/<파일>` |
| 문서 저장소에 복사하거나 직접 실행하는 파일 | 플러그인의 `assets/` | `${CLAUDE_PLUGIN_ROOT}/assets/<파일>` |

## 시험

검사 스크립트(`plugins/writing/scripts/check-docs.mjs`)를 수정하면 시험 파일을 실행한다.

```bash
node --test plugins/writing/scripts/check-docs.test.mjs
```
