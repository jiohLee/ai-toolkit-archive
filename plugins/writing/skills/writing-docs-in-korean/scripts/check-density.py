"""그림, 표, 목록, 코드 블록 없이 문단이 이어지는 절을 찾는다.

사용법: python check-density.py <문서.md> [...]

절(## 또는 ### 제목)마다 문단 수, 그림과 표 수, 이어지는 문단의 최대 개수를 출력한다.
이어지는 문단이 세 개 이상인 절은 줄 앞에 '!'를 붙인다(korean-doc-structure-guide.md 1.2절).
첫 ## 제목 앞의 머리말과 각주 정의는 세지 않는다.
"""
import re
import sys

LIMIT = 3


def chunks(body):
    """빈 줄로 나눈 덩어리를 종류와 함께 돌려준다."""
    body = re.sub(r'<div align="center">.*?</div>', '\n\n[BLOCK]\n\n', body, flags=re.S)
    body = re.sub(r'```.*?```', '\n\n[CODE]\n\n', body, flags=re.S)
    body = re.sub(r'\$\$.*?\$\$', '\n\n[CODE]\n\n', body, flags=re.S)
    for c in body.split('\n\n'):
        c = c.strip()
        if not c or c.startswith('#'):
            continue
        if c == '[BLOCK]':
            yield 'block'
        elif c == '[CODE]' or c.startswith('|'):
            yield 'sep'
        elif re.match(r'^(- |\d+\. )', c):
            yield 'list'
        else:
            yield 'para'


def check(path):
    text = open(path, encoding='utf-8').read()
    text = re.split(r'\n\[\^\d+\]:', text, maxsplit=1)[0]
    flagged = 0
    print(f'== {path}')
    for sec in re.split(r'\n(?=#{2,3} )', text):
        head = sec.split('\n', 1)[0]
        if not head.startswith('##'):
            continue
        kinds = list(chunks(sec))
        run = longest = 0
        for k in kinds:
            if k == 'para':
                run += 1
                longest = max(longest, run)
            else:
                run = 0
        mark = '!' if longest >= LIMIT else ' '
        flagged += mark == '!'
        print(f'{mark} {head[:50]:52} 문단 {kinds.count("para"):2}  그림·표 {kinds.count("block"):2}  연속 문단 최대 {longest}')
    print(f'-- 점검 대상 절: {flagged}개')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    for p in sys.argv[1:]:
        check(p)
