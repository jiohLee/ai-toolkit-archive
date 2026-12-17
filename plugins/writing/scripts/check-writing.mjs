#!/usr/bin/env node
// 마크다운 문서의 구성을 점검한다. Node 표준 라이브러리만 사용한다.
//   node check-writing.mjs <문서.md> [...]
//
// 점검 항목
//   문단 밀도: 그림, 표, 목록, 코드 블록 없이 문단이 세 개 이상 이어지는 절(korean-doc-structure-guide.md 7.3절)
//   용어 병기: 병기보다 앞에 용어가 먼저 나온 위치와, **약어**(원어) 또는 **국문 용어**(원어) 형식을 벗어난 병기(korean-writing-guide.md 3장)
//     - 머리말은 검사 범위에 포함하고, 메타 정보 표, 제목, 목차, 코드는 제외한다.
// 문제가 있으면 종료 코드 1로 끝난다.

import fs from 'node:fs';

const DENSITY_LIMIT = 3;

/* ---------- 문단 밀도 ---------- */

function chunkKinds(body) {
  body = body
    .replace(/<div align="center">[\s\S]*?<\/div>/g, '\n\n[BLOCK]\n\n')
    .replace(/```[\s\S]*?```/g, '\n\n[CODE]\n\n')
    .replace(/^[ \t]*\$\$[\s\S]*?\$\$/gm, '\n\n[CODE]\n\n');
  const kinds = [];
  let prev = '';
  for (let c of body.split(/\n\s*\n/)) {
    c = c.trim();
    if (!c || c.startsWith('#')) continue;
    const isCaption = /^\*(Table|Figure) \d+\. /.test(c);
    if (isCaption && (prev.startsWith('|') || kinds.at(-1) === 'block')) kinds[kinds.length - 1] = 'block'; // 캡션은 앞의 표나 그림에 포함
    else if (c === '[BLOCK]' || /^(!\[[^\]]*\]\([^)]*\)|<img [^>]*>)$/.test(c)) kinds.push('block');
    else if (c === '[CODE]' || c.startsWith('|')) kinds.push('sep');
    else if (/^(- |\d+\. )/.test(c)) kinds.push('list');
    else kinds.push('para');
    prev = c;
  }
  return kinds;
}

function checkDensity(text) {
  const body = text.split(/\n\[\^\d+\]:/)[0];
  const rows = [];
  let flagged = 0;
  for (const sec of body.split(/\n(?=#{2,3} )/)) {
    const head = sec.split('\n', 1)[0];
    if (!head.startsWith('##')) continue;
    const kinds = chunkKinds(sec);
    let run = 0;
    let longest = 0;
    for (const k of kinds) {
      run = k === 'para' ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    const bad = longest >= DENSITY_LIMIT;
    flagged += bad;
    const paras = kinds.filter((k) => k === 'para').length;
    const blocks = kinds.filter((k) => k === 'block').length;
    rows.push(`${bad ? '!' : ' '} ${head.slice(0, 50).padEnd(52)} 문단 ${String(paras).padStart(2)}  그림, 표 ${String(blocks).padStart(2)}  연속 문단 최대 ${longest}`);
  }
  return { rows, flagged };
}

/* ---------- 용어 병기 ---------- */

// 메타 정보 표, 제목, 목차, 코드 블록, 인라인 코드를 공백으로 가린 줄 배열을 돌려준다. 줄 번호와 열 위치는 유지한다.
function maskedLines(text) {
  const lines = text.split(/\r?\n/);
  let inCode = false;
  let inToc = false;
  let inMeta = true; // 첫 장이 시작되기 전의 표는 메타 정보 표로 본다.
  return lines.map((line) => {
    if (inMeta && /^#{2,4} /.test(line)) inMeta = false;
    if (inMeta && /^\|/.test(line)) return '';
    if (/^\s*```/.test(line)) {
      inCode = !inCode;
      return '';
    }
    if (inCode) return '';
    if (/^#### 목차\s*$/.test(line)) {
      inToc = true;
      return '';
    }
    if (inToc && /^#{1,6} /.test(line)) inToc = false;
    if (inToc || /^#{1,6} /.test(line)) return '';
    return line.replace(/`[^`]*`/g, (m) => ' '.repeat(m.length));
  });
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function findBefore(lines, endLine, endCol, pattern) {
  for (let i = 0; i <= endLine; i++) {
    const hay = i === endLine ? lines[i].slice(0, endCol) : lines[i];
    if (pattern.test(hay)) return i + 1;
  }
  return 0;
}

// 약어로 볼 마지막 항목: 공백 없는 짧은 토큰이고, 대문자를 포함하거나 원어 글자의 부분 수열인 것(예: CA, cwnd, fd)
function isAbbr(token, origin) {
  if (!/^[A-Za-z][A-Za-z0-9./-]{0,9}$/.test(token) || !/[A-Za-z]/.test(origin)) return false;
  if (/[A-Z]/.test(token)) return true;
  const hay = origin.toLowerCase().replace(/[^a-z0-9]/g, '');
  let k = 0;
  for (const ch of token.toLowerCase().replace(/[^a-z0-9]/g, '')) {
    k = hay.indexOf(ch, k);
    if (k < 0) return false;
    k += 1;
  }
  return true;
}

function checkTerms(text) {
  const lines = maskedLines(text);
  const rows = [];
  const notation = /\*\*([^*]+)\*\*\(([^)]+)\)/g;
  for (let i = 0; i < lines.length; i++) {
    for (const m of lines[i].matchAll(notation)) {
      const term = m[1].trim();
      const inner = m[2].trim();
      const parts = inner.split(',').map((s) => s.trim());
      // 영문 용어는 단어 경계로 찾는다(예: TCP 안의 TC를 잡지 않음).
      const termRe = /^[\x00-\x7F]+$/.test(term)
        ? new RegExp(`(?<![A-Za-z0-9])${escapeRe(term)}(?![A-Za-z0-9])`)
        : new RegExp(escapeRe(term));
      const termLine = findBefore(lines, i, m.index, termRe);
      if (termLine) rows.push(`! ${i + 1}행 ${term}: ${termLine}행에 용어가 먼저 나옴`);
      const last = parts[parts.length - 1];
      if (parts.length === 1 && /^[\x00-\x7F]+$/.test(term) && /\s|[a-z]{4,}/.test(term) && isAbbr(inner, term) && inner.length < term.length && /[A-Za-z].*[A-Za-z]/.test(inner)) {
        rows.push(`! ${i + 1}행 ${term}: 약어가 있으면 **${inner}**(${term}) 형식`);
      } else if (parts.length >= 2 && !isAbbr(term, inner) && isAbbr(last, parts[0])) {
        rows.push(`! ${i + 1}행 ${term}: 약어가 있으면 **${last}**(${parts.slice(0, -1).join(', ')}) 형식`);
      } else if (
        // 영문 이름 뒤 괄호에 국문을 둔 역병기(식별자 QUA-01 같은 꼬리표는 제외)와, 괄호에 섞인 값
        (/^[\x00-\x7F]+$/.test(term) && /[가-힣]/.test(inner) && !/^[A-Z]+-[0-9]+$/.test(term)) ||
        (!/[가-힣]/.test(inner) && parts.some((p) => /^[0-9]+$/.test(p)))
      ) {
        rows.push(`! ${i + 1}행 ${term}: 괄호 안에는 원어만 기재`);
      }
    }
  }
  return { rows, flagged: rows.length };
}

/* ---------- 실행 ---------- */

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('사용법: node check-writing.mjs <문서.md> [...]');
  process.exit(2);
}

let problems = 0;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  console.log(`== ${file}`);
  const density = checkDensity(text);
  console.log('-- 문단 밀도');
  for (const r of density.rows) console.log(r);
  const terms = checkTerms(text);
  console.log('-- 용어 병기');
  for (const r of terms.rows) console.log(r);
  console.log(`-- 점검 대상: 문단 밀도 ${density.flagged}개 절, 용어 ${terms.flagged}건`);
  problems += density.flagged + terms.flagged;
}
process.exit(problems ? 1 : 0);
