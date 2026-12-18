#!/usr/bin/env node
// 마크다운 문서의 형식 검사. Node 표준 라이브러리만 사용
//   node check-docs.mjs <문서.md 또는 폴더> [...]
// - 폴더: 하위 문서 전체가 대상. CLAUDE.md와 references/는 제외(publishing의 config.mjs의 exclude와 동일)
// - 오류: 답이 하나로 정해지는 위반. 하나라도 있으면 종료 코드 1
// - 후보: 수정 여부의 판단이 필요한 위치. 종료 코드와 무관
// 규칙 변경 시 check-docs.test.mjs에 위반 예문과 올바른 예문을 추가하고 node --test로 확인

import fs from 'node:fs';
import path from 'node:path';

const CHECKED = '상단 구성, 메타 정보, 번호, 캡션, 각주, 이미지, 링크, 문단 수, 용어 병기';
const UNCHECKED = '내용의 정확성, 도입 문장, 문장의 연결, 문체, 중복된 설명';
const USAGE = '사용법: node check-docs.mjs <문서.md 또는 폴더> [...]';
const PARAGRAPH_LIMIT = 3;

const CODE_SPAN = /(?<![`\\])(`+)(?!`)(.+?)(?<!`)\1(?!`)/g;
const CAPTION = /^\*(Table|Figure) (\d+)\. /;
const IMAGE_LINE = /^(!\[[^\]]*\]\([^)]*\)|<img\s[^>]*>)$/;
const DIV_LINE = /^<\/?div[^>]*>$/;
const BLOCK = '\uE000'; // 코드 블록과 수식 블록이 있던 자리
const STASH = '\uE001'; // plainText가 인라인 코드와 이스케이프를 보관한 자리

/* ---------- 문서 읽기 ---------- */

// 줄바꿈을 제외한 글자의 공백 치환. 줄 번호와 글자 위치 유지
const blank = (text) => text.replace(/[^\n]/g, ' ');

// 코드 블록의 빈 줄 치환. 여는 줄은 BLOCK으로 표시
function removeFences(text) {
  let fence = '';
  return text.split('\n').map((line) => {
    if (fence) {
      const close = line.match(/^[\s>]*(`{3,}|~{3,})\s*$/);
      if (close && close[1].startsWith(fence)) fence = '';
      return '';
    }

    const open = line.match(/^[\s>]*(?:(?:[-*+]|\d+[.)])\s+)*(`{3,}(?=[^`]*$)|~{3,})/);
    if (!open) return line;
    fence = open[1];
    return BLOCK;
  }).join('\n');
}

// 코드 블록, 프런트매터, HTML 주석, 수식 블록의 제거. 줄 번호 유지
// 코드 안의 $$를 수식으로 보지 않도록 코드 블록을 가장 먼저 제거
function removeBlocks(text) {
  return removeFences(text)
    .replace(/^---\n[\s\S]*?\n---(?=\n|$)/, blank)
    .replace(new RegExp(`${CODE_SPAN.source}|<!--[\\s\\S]*?-->`, 'g'), (m) => (m.startsWith('<!--') ? blank(m) : m))
    .replace(/^[ \t]*\$\$[\s\S]*?\$\$/gm, (m) => BLOCK + blank(m).slice(1));
}

// 마크다운 문법을 뺀 글자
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

// 제목 목록: 줄 번호, 수준, 글자
function findHeadings(text) {
  const headings = [];
  text.split('\n').forEach((line, i) => {
    const m = line.match(/^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/);
    if (m) headings.push({ line: i + 1, level: m[1].length, text: plainText(m[2]) });
  });
  return headings;
}

// GitHub 방식의 앵커. 같은 앵커에는 -1, -2를 덧붙임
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

const documents = new Map(); // 읽은 문서의 캐시

function readDocument(file) {
  if (documents.has(file)) return documents.get(file);

  const text = removeBlocks(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'));
  const masked = text.replace(CODE_SPAN, blank); // 인라인 코드까지 지운 글. 글자 위치는 text와 동일
  const headings = findHeadings(text);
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

function checkContents(doc, report) {
  for (const h of doc.headings) if (h.level > 1 && h.text === '목차') report('본문 목차 작성', h.line);
}

function checkLead(doc, report) {
  const meta = metaIndex(doc);
  const lead = doc.lines.slice(0, chapterIndex(doc)).findIndex((line) => line.startsWith('>'));
  if (meta >= 0 && lead > meta) report('머리말이 메타 정보 표보다 뒤에 있음', lead + 1);
}

function checkLastModified(doc, report) {
  const meta = metaIndex(doc);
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

// 캡션 번호의 순서 검사. 반환값은 캡션의 수
function checkNumberOrder(lines, kind, report) {
  let count = 0;
  lines.forEach((line, i) => {
    const m = line.match(CAPTION);
    if (m?.[1] !== kind) return;
    count++;
    if (Number(m[2]) !== count) report('표, 그림 번호의 순서 오류', i + 1, `${kind} ${m[2]} → ${count}`);
  });
  return count;
}

function checkNumberReferences(lines, kind, count, report) {
  lines.forEach((line, i) => {
    if (CAPTION.test(line)) return;
    for (const m of line.matchAll(new RegExp(`(?<!!\\[)${kind} (\\d+)`, 'g'))) {
      if (Number(m[1]) > count || Number(m[1]) < 1) report('없는 표, 그림 참조', i + 1, m[0]);
    }
  });
}

function checkAltNumbers(lines, report) {
  lines.forEach((line, i) => {
    const alt = line.match(/!\[Figure (\d+)\]/);
    const caption = alt && lines.slice(i + 1, i + 4).find((l) => /^\*Figure \d+\. /.test(l))?.match(CAPTION);
    if (caption && caption[2] !== alt[1]) report('대체 텍스트와 캡션의 번호 불일치', i + 1, `${alt[1]}, 캡션 ${caption[2]}`);
  });
}

function checkNumbers({ lines }, report) {
  for (const kind of ['Table', 'Figure']) {
    const count = checkNumberOrder(lines, kind, report);
    checkNumberReferences(lines, kind, count, report);
  }
  checkAltNumbers(lines, report);
}

// 캡션이 필요한 표와 그림의 위치 목록. 메타 정보 표는 제외
function findCaptionTargets(lines, meta) {
  const targets = [];
  for (let i = 0; i < lines.length; i++) {
    const start = i;
    let kind;
    if (lines[i].startsWith('|') && /^\|[\s:|-]+$/.test(lines[i + 1] ?? '')) {
      kind = 'Table';
      while (lines[i + 1]?.startsWith('|')) i++;
    } else if (IMAGE_LINE.test(lines[i])) kind = 'Figure';

    if (kind && start !== meta) targets.push({ kind, start, end: i });
  }
  return targets;
}

function checkCaption(lines, { kind, start, end }, report) {
  const name = kind === 'Table' ? '표' : '그림';
  let next = end + 1;
  while (next < lines.length && (!lines[next] || DIV_LINE.test(lines[next]))) next++;
  const caption = lines[next] ?? '';
  const between = lines.slice(end + 1, next);

  if (!/^[*_]*(Table|Figure|표|그림)\s*\d+/i.test(caption)) report('캡션 없음', start + 1, name);
  else if (!new RegExp(`^\\*${kind} \\d+\\. \\S.*\\*$`).test(caption)) report('캡션 형식 오류', next + 1, `${name} 캡션은 *${kind} N. 내용*`);
  else if (between.length !== 1 && !between.some(Boolean)) report('캡션 앞의 빈 줄이 하나가 아님', next + 1);
}

function checkCaptions(doc, report) {
  const lines = doc.rawLines.map((line) => line.trim());
  for (const target of findCaptionTargets(lines, metaIndex(doc))) checkCaption(lines, target, report);
}

/* ---------- 오류: 각주 ---------- */

// 각주의 참조와 정의. refs는 이름과 처음 참조한 줄, defs는 정의의 이름과 줄의 목록
function findFootnotes(lines) {
  const refs = new Map();
  const defs = [];
  lines.forEach((line, i) => {
    const def = line.match(/^\[\^([^\]]+)\]:/)?.[1];
    if (def) defs.push([def, i + 1]);
    for (const m of line.matchAll(/\[\^([^\]]+)\](?!:)/g)) if (!refs.has(m[1])) refs.set(m[1], i + 1);
  });
  return { refs, defs };
}

function checkDefinitionOrder(defs, report) {
  let last = 0;
  for (const [id, line] of defs) {
    if (Number(id) < last) report('각주 정의의 순서 오류', line, `[^${id}]`);
    last = Number(id);
  }
}

function checkFootnoteReferences(refs, defs, report) {
  [...refs].forEach(([id, line], k) => {
    if (id !== String(k + 1)) report('각주 번호의 순서 오류', line, `[^${id}] → [^${k + 1}]`);
    if (!defs.has(id)) report('각주 정의 없음', line, `[^${id}]`);
  });
}

function checkUnusedFootnotes(refs, defs, report) {
  for (const [id, line] of defs) if (!refs.has(id)) report('참조하지 않는 각주', line, `[^${id}]`);
}

function checkFootnotes({ lines }, report) {
  const { refs, defs } = findFootnotes(lines);
  const definitions = new Map(defs);

  checkDefinitionOrder(defs, report);
  checkFootnoteReferences(refs, definitions, report);
  checkUnusedFootnotes(refs, definitions, report);
}

/* ---------- 오류: 이미지, 링크 ---------- */

const isExternal = (url) => /^([a-z][a-z\d+.-]*:|\/\/)/i.test(url);

function decodeUrl(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

// 문서 기준의 대상 파일과 앵커
function resolveUrl(doc, url) {
  const [address, anchor = ''] = url.split('#');
  return { file: address ? path.resolve(path.dirname(doc.file), decodeUrl(address)) : doc.file, anchor: decodeUrl(anchor) };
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

const LINK = /(?<![!\\])\[((?:[^[\]\\\n]|\\.|\n(?!\s*\n)|\[[^[\]\n]*\])*)\]\(((?:[^\s()\\]|\\.|\([^()]*\))+)(?:\s+"[^"]*")?\)/g;

function checkLinkLabel(doc, m, line, file, target, report) {
  const label = plainText(doc.text.slice(m.index + 1, m.index + 1 + m[1].length));
  if (file !== doc.file && target.title && label !== target.title) report('링크 텍스트와 제목 불일치', line, `"${label}" → "${target.title}"`);
}

// 링크 뒤 「절 제목」과 앵커 대상 제목의 비교. 장과 절의 번호는 비교에서 제외
function checkSectionName(doc, m, line, heading, report) {
  const section = doc.text.slice(m.index + m[0].length).match(/^의?\s*「([^」]+)」/);
  if (!section) return;

  const name = heading.text.replace(/^\d+(\.\d+)*\.\s+/, '');
  if (plainText(section[1]) !== name) report('「절 제목」과 앵커 대상 불일치', line, `「${plainText(section[1])}」 → 「${name}」`);
}

function checkLinkAnchor(doc, m, line, target, anchor, report) {
  const heading = target.headings.find((h) => h.anchor === anchor);
  if (!heading && !target.ids.has(anchor)) report('링크 앵커 없음', line, m[2]);
  if (heading) checkSectionName(doc, m, line, heading, report);
}

function checkLinks(doc, report) {
  for (const m of doc.masked.matchAll(LINK)) {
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
    checkLinkLabel(doc, m, line, file, target, report);
    if (anchor) checkLinkAnchor(doc, m, line, target, anchor, report);
  }
}

/* ---------- 후보: 연속된 문단의 수 ---------- */

// 절 안에서 가장 길게 이어진 문단의 수. 목록, 표, 그림, 코드 블록은 문단의 연속을 끊음
function longestParagraphRun(lines) {
  let run = 0;
  let longest = 0;
  let inChunk = false; // 앞 줄과 이어진 문단이나 목록의 안
  for (const line of lines) {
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
  return longest;
}

function checkParagraphs({ rawLines, lines, headings }, report) {
  const sections = headings.filter((h) => h.level === 2 || h.level === 3);
  const notes = lines.findIndex((line) => /^\[\^\d+\]:/.test(line)) + 1 || lines.length + 1;

  sections.forEach((section, n) => {
    const end = Math.min(sections[n + 1]?.line ?? Infinity, notes) - 1;
    const longest = longestParagraphRun(rawLines.slice(section.line, end).map((l) => l.trim()));
    if (longest >= PARAGRAPH_LIMIT) report(`문단이 ${PARAGRAPH_LIMIT}개 이상 이어짐`, section.line, `${section.text}: ${longest}개`);
  });
}

/* ---------- 후보: 용어 병기 ---------- */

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

// 제목과 첫 장 앞의 표(메타 정보 표)를 지운 줄. 이 위치는 용어가 처음 나온 위치에서 제외
function termLines(doc) {
  const start = (doc.headings.find((h) => h.level > 1 && h.level < 5)?.line ?? Infinity) - 1;
  return doc.lines.map((line, i) => (/^#{1,6} /.test(line) || (i < start && line.startsWith('|')) ? '' : line));
}

// 병기보다 앞에 나온 용어의 검사. 영문 용어는 단어 경계로 검색(예: TCP 안의 TC는 제외)
function checkFirstUse(lines, i, index, term, report) {
  const pattern = new RegExp(isAscii(term) ? `(?<![A-Za-z0-9])${escapeRegExp(term)}(?![A-Za-z0-9])` : escapeRegExp(term));
  const first = [...lines.slice(0, i), lines[i].slice(0, index)].findIndex((l) => pattern.test(l));
  if (first >= 0) report('용어가 병기보다 먼저 나옴', first + 1, `${term}(병기 ${i + 1}행)`);
}

// 원어를 앞에 두고 약어를 괄호에 넣은 병기(예: **Large Language Model**(LLM))
function isReversed(term, inner, parts) {
  return parts.length === 1 && isAscii(term) && /\s|[a-z]{4,}/.test(term) && inner.length < term.length && /[A-Za-z].*[A-Za-z]/.test(inner) && isAbbreviation(inner, term);
}

// 괄호의 원어 뒤에 약어를 붙인 병기(예: **직접 메모리 접근**(Direct Memory Access, DMA))
function hasTrailingAbbreviation(term, inner, parts) {
  return parts.length > 1 && !isAbbreviation(term, inner) && isAbbreviation(parts.at(-1), parts[0]);
}

// 영문 이름 뒤 괄호에 국문을 둔 역병기(QUA-01 같은 식별자는 제외)와, 괄호에 섞인 값
function hasNonOrigin(term, inner, parts) {
  return (isAscii(term) && /[가-힣]/.test(inner) && !/^[A-Z]+-[0-9]+$/.test(term)) ||
    (!/[가-힣]/.test(inner) && parts.some((p) => /^[0-9]+$/.test(p)));
}

function checkTermFormat(term, inner, line, report) {
  const parts = inner.split(',').map((s) => s.trim());
  if (isReversed(term, inner, parts)) report('병기 형식', line, `**${inner}**(${term})`);
  else if (hasTrailingAbbreviation(term, inner, parts)) report('병기 형식', line, `**${parts.at(-1)}**(${parts.slice(0, -1).join(', ')})`);
  else if (hasNonOrigin(term, inner, parts)) report('병기의 괄호 안에 원어가 아닌 내용', line, `${term}(${inner})`);
}

function checkTerms(doc, report) {
  const lines = termLines(doc);
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/\*\*([^*]+)\*\*\(([^)]+)\)/g)) {
      const term = m[1].trim();
      if (!term) continue;
      checkFirstUse(lines, i, m.index, term, report);
      checkTermFormat(term, m[2].trim(), i + 1, report);
    }
  });
}

/* ---------- 실행 ---------- */

const GRADES = {
  오류: [checkContents, checkLead, checkLastModified, checkNumbers, checkCaptions, checkFootnotes, checkImages, checkLinks],
  후보: [checkParagraphs, checkTerms],
};

// 규칙별 검사 결과: 규칙 이름 → 위치 목록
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

// 검사에서 제외하는 이름. publishing의 config.mjs의 exclude와 동일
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

// 인자 오류의 안내 문구. 오류가 없으면 undefined
function validateTargets(targets) {
  const missing = targets.filter((target) => !fs.existsSync(target));
  if (missing.length) return `문서나 폴더가 없다: ${missing.join(', ')}`;
  if (!targets.length) return USAGE;
}

function collectFiles(targets) {
  return [...new Set(targets.flatMap((target) => (fs.statSync(target).isDirectory() ? findDocuments(target) : [target])))];
}

function formatRow(grade, rule, places) {
  const where = places.filter(Boolean).join(', ');
  return `  ${grade} ${places.length}  ${rule}${where && `(${where})`}`;
}

// 문서 1편의 검사 결과: 출력할 줄과 등급별 건수
function checkDocument(file) {
  const doc = readDocument(path.resolve(file));
  const counts = { 오류: 0, 후보: 0 };
  const rows = [];
  for (const [grade, checks] of Object.entries(GRADES)) {
    for (const [rule, places] of runChecks(checks, doc)) {
      counts[grade] += places.length;
      rows.push(formatRow(grade, rule, places));
    }
  }
  return { rows, counts };
}

function printDocument(file, rows) {
  console.log([file.replaceAll('\\', '/'), ...(rows.length ? rows : ['  발견한 문제 없음'])].join('\n'));
}

function printSummary(fileCount, total) {
  if (fileCount !== 1) console.log(`합계: 문서 ${fileCount}편, 오류 ${total.오류}건, 후보 ${total.후보}건`);
  console.log(`확인한 항목: ${CHECKED}\n확인하지 않은 항목: ${UNCHECKED}`);
}

function main(targets) {
  const error = validateTargets(targets);
  if (error) {
    console.error(error);
    return 2;
  }

  const files = collectFiles(targets);
  const total = { 오류: 0, 후보: 0 };
  for (const file of files) {
    const { rows, counts } = checkDocument(file);
    total.오류 += counts.오류;
    total.후보 += counts.후보;
    if (rows.length || files.length === 1) printDocument(file, rows);
  }

  printSummary(files.length, total);
  return total.오류 ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
