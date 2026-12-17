#!/usr/bin/env node
// 마크다운 문서를 shared/의 가이드에 따라 검사한다. Node 표준 라이브러리만 사용한다.
//   node check-docs.mjs <문서.md 또는 폴더> [...]
// - 폴더를 지정하면 하위 문서를 모두 검사한다. 사이트와 같이 CLAUDE.md와 references/는 제외한다.
// - 오류: 가이드에 따라 답이 하나로 결정되는 위반. 모두 고친다. 하나라도 있으면 종료 코드 1로 끝난다.
// - 후보: 수정할지 판단해야 하는 위치. 종료 코드에 영향을 주지 않는다.
// 규칙을 바꾸면 check-docs.test.mjs에 위반한 예문과 올바른 예문을 추가하고 node --test로 확인한다.

import fs from 'node:fs';
import path from 'node:path';

const CHECKED = '상단 구성, 메타 정보, 번호, 캡션, 각주, 이미지, 링크, 문단 수, 용어 병기';
const UNCHECKED = '내용의 정확성, 도입 문장, 문장의 연결, 문체, 중복된 설명';
const PARAGRAPH_LIMIT = 3;

const CODE_SPAN = /(?<![`\\])(`+)(?!`)(.+?)(?<!`)\1(?!`)/g;
const CAPTION = /^\*(Table|Figure) (\d+)\. /;
const IMAGE_LINE = /^(!\[[^\]]*\]\([^)]*\)|<img\s[^>]*>)$/;
const DIV_LINE = /^<\/?div[^>]*>$/;
const BLOCK = '\uE000'; // 코드 블록과 수식 블록이 있던 자리
const STASH = '\uE001'; // plainText가 인라인 코드와 이스케이프를 보관한 자리

/* ---------- 문서 읽기 ---------- */

const blank = (text) => text.replace(/[^\n]/g, ' ');

// 코드 블록, 프런트매터, HTML 주석, 수식 블록을 지운다. 줄 번호는 유지한다.
// 코드의 $$를 수식으로 보지 않도록 코드 블록을 먼저 지운다.
function removeBlocks(text) {
  let fence = '';
  const lines = text.split('\n').map((line) => {
    if (fence) {
      const close = line.match(/^[\s>]*(`{3,}|~{3,})\s*$/);
      if (close && close[1].startsWith(fence)) fence = '';
      return '';
    }
    const open = line.match(/^[\s>]*(?:(?:[-*+]|\d+[.)])\s+)*(`{3,}(?=[^`]*$)|~{3,})/);
    if (!open) return line;
    fence = open[1];
    return BLOCK;
  });
  return lines.join('\n')
    .replace(/^---\n[\s\S]*?\n---(?=\n|$)/, blank)
    .replace(new RegExp(`${CODE_SPAN.source}|<!--[\\s\\S]*?-->`, 'g'), (m) => (m.startsWith('<!--') ? blank(m) : m))
    .replace(/^[ \t]*\$\$[\s\S]*?\$\$/gm, (m) => BLOCK + blank(m).slice(1));
}

// 마크다운 문법을 뺀 글자를 반환한다.
function plainText(markdown) {
  const stash = [];
  const keep = (text) => {
    stash.push(text);
    return STASH;
  };
  return markdown
    .replace(CODE_SPAN, (_, ticks, code) => keep(code.trim()))
    .replace(/\\([!-/:-@[-`{-~])/g, (_, char) => keep(char))
    .replace(/!\[[^\]]*\]\([^)]*\)|\[\^[^\]]+\]/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .replace(/(\*{1,3}|~~)(?=\S)(.+?)(?<=\S)\1/g, '$2')
    .replace(/(?<![\p{L}\p{N}_])(_{1,3})(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}_])/gu, '$2')
    .replace(/&(amp|lt|gt|quot);/g, (_, name) => ({ amp: '&', lt: '<', gt: '>', quot: '"' })[name])
    .replaceAll(STASH, () => stash.shift())
    .replace(/\s+/g, ' ')
    .trim();
}

// GitHub 방식의 앵커. 같은 앵커가 있으면 -1, -2를 붙인다.
function addAnchors(headings) {
  const used = new Map();
  for (const heading of headings) {
    const slug = heading.text.toLowerCase().replace(/[^\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\- ]/gu, '').replaceAll(' ', '-');
    let anchor = slug;
    while (used.has(anchor)) {
      used.set(slug, used.get(slug) + 1);
      anchor = `${slug}-${used.get(slug)}`;
    }
    used.set(anchor, 0);
    heading.anchor = anchor;
  }
}

const documents = new Map();

function readDocument(file) {
  if (documents.has(file)) return documents.get(file);
  const text = removeBlocks(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'));
  const masked = text.replace(CODE_SPAN, blank); // 인라인 코드도 지운 글. 글자의 위치는 text와 같다.
  const headings = [];
  text.split('\n').forEach((line, i) => {
    const m = line.match(/^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/);
    if (m) headings.push({ line: i + 1, level: m[1].length, text: plainText(m[2]) });
  });
  addAnchors(headings);
  const doc = {
    file,
    text,
    masked,
    rawLines: text.split('\n'), // 인라인 코드를 포함한 줄
    lines: masked.split('\n'),
    headings,
    title: headings.find((h) => h.level === 1)?.text,
    ids: new Set([...masked.matchAll(/<[a-zA-Z][^>]*\s(?:id|name)="([^"]+)"/g)].map((m) => m[1])),
  };
  documents.set(file, doc);
  return doc;
}

const chapterIndex = ({ lines, headings }) => (headings.find((h) => h.level === 2)?.line ?? lines.length + 1) - 1;
const metaIndex = (doc) => doc.lines.slice(0, chapterIndex(doc)).findIndex((line) => /^\| *항목 *\| *내용 *\|/.test(line));

/* ---------- 오류: 상단 구성, 메타 정보 ---------- */

function checkHead(doc, report) {
  for (const h of doc.headings) if (h.level > 1 && h.text === '목차') report('본문 목차 작성', h.line);
  const meta = metaIndex(doc);
  const lead = doc.lines.slice(0, chapterIndex(doc)).findIndex((line) => line.startsWith('>'));
  if (meta >= 0 && lead > meta) report('머리말이 메타 정보 표보다 뒤에 있음', lead + 1);

  let found = false;
  for (let i = meta; meta >= 0 && doc.lines[i]?.startsWith('|'); i++) {
    const m = doc.lines[i].match(/^\|[ *]*최종 수정일[ *]*\|([^|]*)\|/);
    if (!m) continue;
    found = true;
    const date = m[1].trim();
    if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date)) report('최종 수정일 형식 오류', i + 1, `"${date}"`);
  }
  if (!found) report('최종 수정일 없음');
}

/* ---------- 오류: 표와 그림의 번호, 캡션 ---------- */

function checkNumbers({ lines }, report) {
  for (const kind of ['Table', 'Figure']) {
    let count = 0;
    lines.forEach((line, i) => {
      const m = line.match(CAPTION);
      if (m?.[1] !== kind) return;
      count++;
      if (Number(m[2]) !== count) report('표, 그림 번호의 순서 오류', i + 1, `${kind} ${m[2]} → ${count}`);
    });
    lines.forEach((line, i) => {
      if (CAPTION.test(line)) return;
      for (const m of line.matchAll(new RegExp(`(?<!!\\[)${kind} (\\d+)`, 'g'))) {
        if (Number(m[1]) > count || Number(m[1]) < 1) report('없는 표, 그림 참조', i + 1, m[0]);
      }
    });
  }
  lines.forEach((line, i) => {
    const alt = line.match(/!\[Figure (\d+)\]/);
    const caption = alt && lines.slice(i + 1, i + 4).find((l) => /^\*Figure \d+\. /.test(l))?.match(CAPTION);
    if (caption && caption[2] !== alt[1]) report('대체 텍스트와 캡션의 번호 불일치', i + 1, `${alt[1]}, 캡션 ${caption[2]}`);
  });
}

function checkCaptions(doc, report) {
  const lines = doc.rawLines.map((line) => line.trim());
  const meta = metaIndex(doc);
  for (let i = 0; i < lines.length; i++) {
    const start = i;
    let kind;
    if (lines[i].startsWith('|') && /^\|[\s:|-]+$/.test(lines[i + 1] ?? '')) {
      kind = 'Table';
      while (lines[i + 1]?.startsWith('|')) i++;
    } else if (IMAGE_LINE.test(lines[i])) kind = 'Figure';
    if (!kind || start === meta) continue;

    const name = kind === 'Table' ? '표' : '그림';
    let next = i + 1;
    while (next < lines.length && (!lines[next] || DIV_LINE.test(lines[next]))) next++;
    const caption = lines[next] ?? '';
    const between = lines.slice(i + 1, next);
    if (!/^[*_]*(Table|Figure|표|그림)\s*\d+/i.test(caption)) report('캡션 없음', start + 1, name);
    else if (!new RegExp(`^\\*${kind} \\d+\\. \\S.*\\*$`).test(caption)) report('캡션 형식 오류', next + 1, `${name} 캡션은 *${kind} N. 내용*`);
    else if (between.length !== 1 && !between.some(Boolean)) report('캡션 앞의 빈 줄이 하나가 아님', next + 1);
  }
}

/* ---------- 오류: 각주 ---------- */

function checkFootnotes({ lines }, report) {
  const refs = new Map(); // 이름과 처음 참조한 줄
  const defs = new Map();
  let last = 0;
  lines.forEach((line, i) => {
    const def = line.match(/^\[\^([^\]]+)\]:/)?.[1];
    if (def) {
      if (Number(def) < last) report('각주 정의의 순서 오류', i + 1, `[^${def}]`);
      last = Number(def);
      defs.set(def, i + 1);
    }
    for (const m of line.matchAll(/\[\^([^\]]+)\](?!:)/g)) if (!refs.has(m[1])) refs.set(m[1], i + 1);
  });
  [...refs].forEach(([id, line], k) => {
    if (id !== String(k + 1)) report('각주 번호의 순서 오류', line, `[^${id}] → [^${k + 1}]`);
    if (!defs.has(id)) report('각주 정의 없음', line, `[^${id}]`);
  });
  for (const [id, line] of defs) if (!refs.has(id)) report('참조하지 않는 각주', line, `[^${id}]`);
}

/* ---------- 오류: 이미지, 링크 ---------- */

const isExternal = (url) => /^([a-z][a-z\d+.-]*:|\/\/)/i.test(url);

function resolveUrl(doc, url) {
  const [address, anchor = ''] = url.split('#');
  const decode = (text) => {
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  };
  return { file: address ? path.resolve(path.dirname(doc.file), decode(address)) : doc.file, anchor: decode(anchor) };
}

function checkImages(doc, report) {
  doc.lines.forEach((line, i) => {
    for (const m of line.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)|<img[^>]*\ssrc="([^"]+)"/g)) {
      const url = m[1] ?? m[2];
      if (isExternal(url)) continue;
      const { file } = resolveUrl(doc, url);
      if (!fs.existsSync(file)) report('이미지 파일 없음', i + 1, url);
      else if (!/\.png$/i.test(file)) report('PNG가 아닌 이미지', i + 1, url);
      else if (!fs.existsSync(file.replace(/\.png$/i, '.svg'))) report('같은 이름의 SVG 원본 없음', i + 1, url);
    }
  });
}

function checkLinks(doc, report) {
  const link = /(?<![!\\])\[((?:[^[\]\\\n]|\\.|\n(?!\s*\n)|\[[^[\]\n]*\])*)\]\(((?:[^\s()\\]|\\.|\([^()]*\))+)(?:\s+"[^"]*")?\)/g;
  for (const m of doc.masked.matchAll(link)) {
    const url = m[2];
    if (isExternal(url)) continue;
    const line = doc.masked.slice(0, m.index).split('\n').length;
    const { file, anchor } = resolveUrl(doc, url);
    if (!fs.existsSync(file)) {
      report('링크 대상 파일 없음', line, url);
      continue;
    }
    if (!/\.md$/i.test(file) || isExcluded(path.basename(file))) continue;

    const target = readDocument(file);
    const label = plainText(doc.text.slice(m.index + 1, m.index + 1 + m[1].length));
    if (file !== doc.file && target.title && label !== target.title) report('링크 텍스트와 제목 불일치', line, `"${label}" → "${target.title}"`);

    if (!anchor) continue;
    const heading = target.headings.find((h) => h.anchor === anchor);
    if (!heading && !target.ids.has(anchor)) report('링크 앵커 없음', line, url);
    const section = doc.text.slice(m.index + m[0].length).match(/^의?\s*「([^」]+)」/);
    if (!heading || !section) continue;
    const name = heading.text.replace(/^\d+(\.\d+)*\.\s+/, ''); // 장과 절의 번호는 쓰지 않는다.
    if (plainText(section[1]) !== name) report('「절 제목」과 앵커 대상 불일치', line, `「${plainText(section[1])}」 → 「${name}」`);
  }
}

/* ---------- 후보: 연속된 문단의 수(구조 가이드 7.3절) ---------- */

function checkParagraphs({ rawLines, lines, headings }, report) {
  const sections = headings.filter((h) => h.level === 2 || h.level === 3);
  const notes = lines.findIndex((line) => /^\[\^\d+\]:/.test(line)) + 1 || lines.length + 1;
  sections.forEach((section, n) => {
    const end = Math.min(sections[n + 1]?.line ?? Infinity, notes) - 1;
    let run = 0;
    let longest = 0;
    let inChunk = false; // 앞 줄과 이어진 문단이나 목록
    for (const line of rawLines.slice(section.line, end).map((l) => l.trim())) {
      const isBreak = !line || /^#{1,6} /.test(line) || /^(-{3,}|\*{3,})$/.test(line) || DIV_LINE.test(line);
      if (isBreak) inChunk = false;
      else if (line.startsWith(BLOCK)) {
        run = 0;
        inChunk = false;
      } else if (!inChunk) {
        inChunk = true;
        run = /^(\||- |\d+\. )/.test(line) || IMAGE_LINE.test(line) || CAPTION.test(line) ? 0 : run + 1;
        longest = Math.max(longest, run);
      }
    }
    if (longest >= PARAGRAPH_LIMIT) report(`문단이 ${PARAGRAPH_LIMIT}개 이상 이어짐`, section.line, `${section.text}: ${longest}개`);
  });
}

/* ---------- 후보: 용어 병기(작문 가이드 3장) ---------- */

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isAscii = (text) => /^[\x00-\x7F]+$/.test(text);

// 약어로 볼 토큰: 공백 없이 짧고, 대문자를 포함하거나 원어 글자의 부분 수열인 것(예: CA, cwnd, fd)
function isAbbreviation(token, origin) {
  if (!/^[A-Za-z][A-Za-z0-9./-]{0,9}$/.test(token) || !/[A-Za-z]/.test(origin)) return false;
  if (/[A-Z]/.test(token)) return true;
  const hay = origin.toLowerCase().replace(/[^a-z0-9]/g, '');
  let k = 0;
  for (const ch of token.toLowerCase().replace(/[^a-z0-9]/g, '')) {
    k = hay.indexOf(ch, k) + 1;
    if (!k) return false;
  }
  return true;
}

function checkTerms(doc, report) {
  // 첫 장 앞의 표(메타 정보 표)와 제목은 용어가 처음 나온 위치로 보지 않는다.
  const start = (doc.headings.find((h) => h.level > 1 && h.level < 5)?.line ?? Infinity) - 1;
  const lines = doc.lines.map((line, i) => (/^#{1,6} /.test(line) || (i < start && line.startsWith('|')) ? '' : line));
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/\*\*([^*]+)\*\*\(([^)]+)\)/g)) {
      const term = m[1].trim();
      const inner = m[2].trim();
      const parts = inner.split(',').map((s) => s.trim());
      if (!term) continue;

      // 영문 용어는 단어 경계로 찾는다(예: TCP 안의 TC를 찾지 않음).
      const pattern = new RegExp(isAscii(term) ? `(?<![A-Za-z0-9])${escapeRegExp(term)}(?![A-Za-z0-9])` : escapeRegExp(term));
      const first = [...lines.slice(0, i), line.slice(0, m.index)].findIndex((l) => pattern.test(l));
      if (first >= 0) report('용어가 병기보다 먼저 나옴', first + 1, `${term}(병기 ${i + 1}행)`);

      const last = parts.at(-1);
      const reversed = parts.length === 1 && isAscii(term) && /\s|[a-z]{4,}/.test(term) && inner.length < term.length && /[A-Za-z].*[A-Za-z]/.test(inner) && isAbbreviation(inner, term);
      const trailing = parts.length > 1 && !isAbbreviation(term, inner) && isAbbreviation(last, parts[0]);
      if (reversed) report('병기 형식', i + 1, `**${inner}**(${term})`);
      else if (trailing) report('병기 형식', i + 1, `**${last}**(${parts.slice(0, -1).join(', ')})`);
      else if (
        // 영문 이름 뒤 괄호에 국문을 둔 역병기(QUA-01 같은 식별자는 제외)와, 괄호에 섞인 값
        (isAscii(term) && /[가-힣]/.test(inner) && !/^[A-Z]+-[0-9]+$/.test(term)) ||
        (!/[가-힣]/.test(inner) && parts.some((p) => /^[0-9]+$/.test(p)))
      ) report('병기의 괄호 안에 원어가 아닌 내용', i + 1, `${term}(${inner})`);
    }
  });
}

/* ---------- 실행 ---------- */

const ERRORS = [checkHead, checkNumbers, checkCaptions, checkFootnotes, checkImages, checkLinks];
const CANDIDATES = [checkParagraphs, checkTerms];

// 규칙별로 묶은 결과를 반환한다: 규칙 이름 → 위치 목록
function runChecks(checks, doc) {
  const found = new Map();
  for (const check of checks) {
    check(doc, (rule, line, detail) => {
      if (!found.has(rule)) found.set(rule, []);
      found.get(rule).push([line && `${line}행`, detail].filter(Boolean).join(' '));
    });
  }
  return found;
}

const isExcluded = (name) => name === 'CLAUDE.md' || name === 'references';

function findDocuments(folder) {
  return fs.readdirSync(folder, { withFileTypes: true })
    .filter(({ name }) => !isExcluded(name) && name !== 'node_modules' && !name.startsWith('.'))
    .flatMap((entry) => {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) return findDocuments(file);
      return entry.name.endsWith('.md') ? [file] : [];
    });
}

function main(targets) {
  const missing = targets.filter((target) => !fs.existsSync(target));
  if (!targets.length || missing.length) {
    console.error(missing.length ? `문서나 폴더가 없다: ${missing.join(', ')}` : '사용법: node check-docs.mjs <문서.md 또는 폴더> [...]');
    return 2;
  }
  const files = [...new Set(targets.flatMap((target) => (fs.statSync(target).isDirectory() ? findDocuments(target) : [target])))];
  const total = { 오류: 0, 후보: 0 };
  for (const file of files) {
    const doc = readDocument(path.resolve(file));
    const rows = Object.entries({ 오류: ERRORS, 후보: CANDIDATES }).flatMap(([grade, checks]) =>
      [...runChecks(checks, doc)].map(([rule, places]) => {
        total[grade] += places.length;
        const where = places.filter(Boolean).join(', ');
        return `  ${grade} ${places.length}  ${rule}${where && `(${where})`}`;
      }));
    if (rows.length || files.length === 1) console.log([file.replaceAll('\\', '/'), ...(rows.length ? rows : ['  발견한 문제 없음'])].join('\n'));
  }
  if (files.length !== 1) console.log(`합계: 문서 ${files.length}편, 오류 ${total.오류}건, 후보 ${total.후보}건`);
  console.log(`확인한 항목: ${CHECKED}\n확인하지 않은 항목: ${UNCHECKED}`);
  return total.오류 ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
