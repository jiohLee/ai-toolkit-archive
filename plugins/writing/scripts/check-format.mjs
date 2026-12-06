#!/usr/bin/env node
// 마크다운 문서의 형식을 점검한다. Node 표준 라이브러리만 사용한다.
//   node check-format.mjs <문서.md> [...]
//
// 점검 항목(md-doc-format-guide.md)
//   목차: 본문 제목(H2~H4)과 목차 항목의 텍스트, 앵커, 순서의 일치(3장)
//   번호: 표, 그림 캡션 번호의 순서, 이미지 대체 텍스트와 캡션 번호의 일치, 본문이 참조하는 번호의 존재(9, 10장)
//   각주: 처음 참조한 순서대로의 번호, 참조와 정의의 짝(11장)
//   이미지: 상대 경로 파일의 존재, PNG 참조, 같은 이름의 SVG 원본(9장)
// 문제가 있으면 종료 코드 1로 끝난다.

import fs from 'node:fs';
import path from 'node:path';

// 코드 블록 안의 줄은 빈 문자열로 바꾼다. 줄 번호는 유지한다.
function codeFreeLines(text) {
  let inCode = false;
  return text.split('\n').map((line) => {
    if (/^\s*```/.test(line)) {
      inCode = !inCode;
      return '';
    }
    return inCode ? '' : line;
  });
}

function slug(text) {
  return text.trim().toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/ /g, '-');
}

/* ---------- 목차 ---------- */

function checkToc(lines) {
  const out = [];
  const headings = [];
  const toc = [];
  const seen = new Map();
  let inToc = false;
  lines.forEach((line, i) => {
    if (/^#### 목차\s*$/.test(line)) {
      inToc = true;
      return;
    }
    const h = line.match(/^(#{2,4}) (.+?)\s*$/);
    if (h) {
      inToc = false;
      const base = slug(h[2]);
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      headings.push({ text: h[2], anchor: n ? `${base}-${n}` : base, line: i + 1 });
      return;
    }
    const t = inToc && line.match(/^\s*- \[(.+)\]\(#([^)]+)\)\s*$/);
    if (t) toc.push({ text: t[1], anchor: t[2], line: i + 1 });
  });
  if (toc.length === 0) {
    if (headings.length) out.push('! 목차 없음');
    return out;
  }
  const n = Math.max(headings.length, toc.length);
  for (let k = 0; k < n; k++) {
    const h = headings[k];
    const t = toc[k];
    if (!h) out.push(`! ${t.line}행 목차 항목에 해당하는 제목 없음: ${t.text}`);
    else if (!t) out.push(`! ${h.line}행 제목이 목차에 없음: ${h.text}`);
    else {
      if (h.text !== t.text) out.push(`! ${t.line}행 목차 텍스트 불일치: "${t.text}" / 제목 "${h.text}"`);
      if (h.anchor !== t.anchor) out.push(`! ${t.line}행 앵커 불일치: #${t.anchor} / 기대값 #${h.anchor}`);
    }
  }
  return out;
}

/* ---------- 표, 그림 번호 ---------- */

function checkNumbering(lines) {
  const out = [];
  const captions = { Table: [], Figure: [] };
  lines.forEach((line, i) => {
    const c = line.match(/^\*(Table|Figure) (\d+)\. /);
    if (c) captions[c[1]].push({ n: Number(c[2]), line: i + 1 });
  });
  for (const kind of ['Table', 'Figure']) {
    captions[kind].forEach((c, k) => {
      if (c.n !== k + 1) out.push(`! ${c.line}행 ${kind} ${c.n}: 순서상 ${kind} ${k + 1}이어야 함`);
    });
    const max = captions[kind].length;
    lines.forEach((line, i) => {
      if (/^\*(Table|Figure) \d+\. /.test(line)) return;
      for (const m of line.matchAll(new RegExp(`(?<!!\\[)${kind} (\\d+)`, 'g'))) {
        if (Number(m[1]) > max || Number(m[1]) < 1) out.push(`! ${i + 1}행 없는 ${kind} ${m[1]}를 참조함`);
      }
    });
  }
  // 이미지 대체 텍스트와 바로 뒤 캡션 번호
  lines.forEach((line, i) => {
    const a = line.match(/!\[Figure (\d+)\]/);
    if (!a) return;
    const next = lines.slice(i + 1, i + 4).find((l) => /^\*Figure \d+\. /.test(l));
    const n = next && next.match(/^\*Figure (\d+)\. /)[1];
    if (n && n !== a[1]) out.push(`! ${i + 1}행 대체 텍스트 Figure ${a[1]}와 캡션 Figure ${n} 불일치`);
  });
  return out;
}

/* ---------- 각주 ---------- */

function checkFootnotes(lines) {
  const out = [];
  const refs = [];
  const defs = [];
  lines.forEach((line, i) => {
    const d = line.match(/^\[\^([^\]]+)\]:/);
    if (d) defs.push({ id: d[1], line: i + 1 });
    for (const m of line.matchAll(/\[\^([^\]]+)\](?!:)/g)) refs.push({ id: m[1], line: i + 1 });
  });
  const order = [];
  for (const r of refs) if (!order.includes(r.id)) order.push(r.id);
  order.forEach((id, k) => {
    if (id !== String(k + 1)) {
      const r = refs.find((x) => x.id === id);
      out.push(`! ${r.line}행 각주 [^${id}]: 처음 참조한 순서상 [^${k + 1}]이어야 함`);
    }
  });
  const defIds = defs.map((d) => d.id);
  for (const id of order) if (!defIds.includes(id)) out.push(`! 각주 [^${id}]의 정의 없음`);
  for (const d of defs) if (!order.includes(d.id)) out.push(`! ${d.line}행 참조하지 않는 각주 정의 [^${d.id}]`);
  defs.forEach((d, k) => {
    if (k > 0 && Number(d.id) < Number(defs[k - 1].id)) out.push(`! ${d.line}행 각주 정의 순서가 번호 순서와 다름`);
  });
  return out;
}

/* ---------- 이미지 ---------- */

function checkImages(lines, dir) {
  const out = [];
  lines.forEach((line, i) => {
    const srcs = [...line.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g), ...line.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
    for (const src of srcs) {
      if (/^[a-z]+:/i.test(src)) continue;
      const file = path.resolve(dir, decodeURIComponent(src));
      if (!fs.existsSync(file)) {
        out.push(`! ${i + 1}행 이미지 파일 없음: ${src}`);
        continue;
      }
      if (path.extname(file).toLowerCase() !== '.png') out.push(`! ${i + 1}행 PNG가 아닌 이미지 참조: ${src}`);
      else if (!fs.existsSync(file.replace(/\.png$/i, '.svg'))) out.push(`! ${i + 1}행 같은 이름의 SVG 원본 없음: ${src}`);
    }
  });
  return out;
}

/* ---------- 실행 ---------- */

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('사용법: node check-format.mjs <문서.md> [...]');
  process.exit(2);
}

let problems = 0;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const lines = codeFreeLines(text);
  console.log(`== ${file}`);
  const sections = [
    ['목차', checkToc(lines)],
    ['표, 그림 번호', checkNumbering(lines)],
    ['각주', checkFootnotes(lines)],
    ['이미지', checkImages(lines, path.dirname(path.resolve(file)))],
  ];
  for (const [name, rows] of sections) {
    console.log(`-- ${name}: ${rows.length ? `${rows.length}건` : 'ok'}`);
    for (const r of rows) console.log(r);
    problems += rows.length;
  }
}
process.exit(problems ? 1 : 0);
