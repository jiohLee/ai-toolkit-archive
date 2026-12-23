#!/usr/bin/env node
// SVG 그림의 양식 값을 검사하는 스크립트(Node 표준 라이브러리만 사용)
//   node check-figure.mjs <그림.svg 또는 폴더> [...]
// - 오류는 가이드(references/figure-style-guide.md)의 「양식 값」 표나 SKILL.md의 캔버스 규칙과 다른 값임. 하나라도 있으면 종료 코드 1로 끝남.
// - 후보는 용도에 맞는지 사람이 판단해야 하는 값임. 종료 코드에는 영향을 주지 않음.
// 가이드의 표를 바꾸면 아래 상수도 바꿔야 함.

import fs from 'node:fs';
import path from 'node:path';

const USAGE = '사용법: node check-figure.mjs <그림.svg 또는 폴더> [...]';
const CHECKED = '캔버스, 글자 크기, 선 굵기, 점선 간격, 모서리, 화살촉 크기, 색';
const UNCHECKED = '잘린 글자, 겹친 요소, 빠진 라벨, 요청과의 일치';

const CANVAS_WIDTH = 2080;
const FONT_SIZES = [30, 34, 38];
const LINE_WIDTHS = [3, 4, 5, 6];
const BORDER_WIDTHS = [3, 5];
const CONNECTOR_WIDTHS = [4, 6];
const RADII = [0, 10, 14, 30];
const DASH = '14 9';
const ARROWS = { filled: ['채운 화살촉', 28], open: ['열린 화살촉', 32], hollow: ['빈 삼각형', 40] };
const UML_BORDER = '#5E81AC';
const PALETTE = [
  '#FFFFFF', '#14171C', '#4C566A', '#9AA3B2', // 배경, 글자, 선, 보조선
  '#B9DCE6', '#E1EFF4', '#F0CDBF', '#DDCDE0', '#F5E3B8', '#CBDDBC', '#EABFC3', '#ECEFF4', // 채우기
  '#5E81AC', '#BF616A', '#3F6491', '#A03F4A', // 강조선, 강조 글자
];

const SHAPES = new Set(['rect', 'path', 'line', 'polyline', 'polygon', 'circle', 'ellipse']);
const INHERITED = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'font-size'];

/* ---------- SVG 읽기 ---------- */

const number = (value) => Number.parseFloat(value);
const declarations = (text = '') => Object.fromEntries([...text.matchAll(/([\w-]+)\s*:\s*([^;]+)/g)].map(([, name, value]) => [name, value.trim()]));

// <style>의 규칙 목록
// 태그, 클래스, 태그.클래스 선택자만 해석하고, 그 밖의 선택자는 unknown에 모음.
function readRules(svg) {
  const rules = [];
  const unknown = [];
  for (const [, css] of svg.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
    for (const [, selectors, body] of css.replace(/\/\*[\s\S]*?\*\/|<!\[CDATA\[|\]\]>/g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      for (const selector of selectors.split(',').map((item) => item.trim())) {
        const [, tag, classes] = selector.match(/^([a-z]*)((?:\.[\w-]+)*)$/i) ?? [];
        if (!tag && !classes) unknown.push(selector);
        else rules.push({ tag, classes: classes.split('.').filter(Boolean), style: declarations(body) });
      }
    }
  }
  // 클래스가 많은 선택자가 우선함. sort는 순서를 유지하므로 같은 우선순위에서는 뒤의 규칙이 우선함.
  return { rules: rules.sort((a, b) => a.classes.length - b.classes.length), unknown };
}

// 요소 목록. 상위 요소에서 물려받은 스타일을 적용함.
function readElements(svg, rules) {
  const elements = [];
  const stack = [{ style: {}, marker: undefined }];
  const source = svg.replace(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>/g, (text) => text.replace(/[^\n]/g, ' ')); // 줄 번호 유지
  for (const match of source.matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g)) {
    const [, close, tag, rest] = match;
    if (close) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const attrs = Object.fromEntries([...rest.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, name, a, b]) => [name, a ?? b]));
    const classes = (attrs.class ?? '').split(/\s+/);
    const parent = stack.at(-1);
    const style = Object.fromEntries(INHERITED.filter((name) => parent.style[name] !== undefined).map((name) => [name, parent.style[name]]));
    for (const name of INHERITED) if (attrs[name] !== undefined) style[name] = attrs[name];
    for (const rule of rules) {
      if ((!rule.tag || rule.tag === tag) && rule.classes.every((name) => classes.includes(name))) Object.assign(style, rule.style);
    }
    Object.assign(style, declarations(attrs.style));

    const element = { tag, attrs, style, marker: parent.marker, line: source.slice(0, match.index).split('\n').length };
    if (tag === 'marker') element.marker = attrs.id;
    elements.push(element);
    if (!rest.trimEnd().endsWith('/')) stack.push(element);
  }
  return elements;
}

/* ---------- 검사 ---------- */

const hex = (color) => {
  const value = color.trim().toUpperCase();
  return /^#[0-9A-F]{3}$/.test(value) ? `#${[...value.slice(1)].map((char) => char + char).join('')}` : value === 'WHITE' ? '#FFFFFF' : value;
};
const isNone = (color) => !color || ['NONE', 'TRANSPARENT'].includes(hex(color));

function checkCanvas(elements, report) {
  const root = elements.find(({ tag }) => tag === 'svg');
  if (!root) return report('오류', 1, '<svg> 요소가 없음');

  const { width, height, viewBox = '' } = root.attrs;
  const expected = `-40 0 ${CANVAS_WIDTH} ${number(height)}`;
  if (number(width) !== CANVAS_WIDTH) report('오류', root.line, `캔버스의 width ${width ?? '없음'} → ${CANVAS_WIDTH}`);
  if (viewBox.trim().split(/[\s,]+/).join(' ') !== expected) report('오류', root.line, `viewBox "${viewBox}" → "${expected}"`);

  const background = elements.find(({ tag, attrs, style }) => tag === 'rect' && number(attrs.x) === -40 && number(attrs.width) === CANVAS_WIDTH
    && number(attrs.height) === number(height) && style.fill && hex(style.fill) === '#FFFFFF');
  if (!background) report('오류', root.line, '캔버스 전체를 덮는 흰 배경 사각형이 없음');
}

function checkText({ tag, attrs, style, line }, report) {
  const size = number(style['font-size'] ?? 16); // SVG의 기본 글자 크기
  const changed = tag === 'text' || attrs['font-size'] !== undefined || attrs.class !== undefined || /font-size/.test(attrs.style ?? '');
  if (changed && !FONT_SIZES.includes(size)) report('오류', line, `글자 크기 ${size} → ${FONT_SIZES.join(', ')} 중 하나`);
}

function checkStroke({ tag, attrs, style, line }, report) {
  if (isNone(style.stroke)) return;
  const width = number(style['stroke-width'] ?? 1);
  const connector = attrs['marker-start'] || attrs['marker-end'];

  if (tag === 'rect' && !BORDER_WIDTHS.includes(width)) report('오류', line, `상자의 테두리 굵기 ${width} → 일반 3, UML 강조 상자 5`);
  else if (!LINE_WIDTHS.includes(width)) report('오류', line, `선 굵기 ${width} → ${LINE_WIDTHS.join(', ')} 중 하나`);
  else if (connector && !CONNECTOR_WIDTHS.includes(width)) report('후보', line, `화살표의 선 굵기 ${width}. 연결선은 4, 강조선은 6`);
  else if (width === 5 && hex(style.stroke) !== UML_BORDER) report('후보', line, `선 굵기 5. UML 강조 상자(${UML_BORDER})에만 사용`);

  const dash = style['stroke-dasharray'];
  if (dash && dash !== 'none' && dash.trim().split(/[\s,]+/).join(' ') !== DASH) report('오류', line, `점선 간격 ${dash} → ${DASH}`);
}

// 상자의 모서리. 테두리가 없는 사각형은 라벨의 배경이므로 제외함.
function checkRadius({ tag, attrs, style, line }, report) {
  if (tag !== 'rect' || isNone(style.stroke)) return undefined;
  const radius = number(attrs.rx ?? attrs.ry ?? 0);
  if (!RADII.includes(radius)) report('오류', line, `모서리 ${radius} → 상자 10, 묶음 14, UML과 표의 칸 0, 활동과 상태 30`);
  return radius;
}

// 화살촉의 종류. 삼각형이 아닌 모양(집합의 마름모 등)은 표에 없으므로 undefined를 반환함.
function arrowKind(shape) {
  if (shape?.tag !== 'path' && shape?.tag !== 'polygon') return undefined;
  const points = (shape.attrs.d ?? shape.attrs.points).match(/-?[\d.]+/g).length / 2;
  if (points !== 3 || /[a-gi-km-uw-y]/i.test((shape.attrs.d ?? '').replace(/[MLHVZ]/gi, ''))) return undefined;
  if (isNone(shape.style.fill) && shape.style.fill) return 'open';
  return shape.style.fill && hex(shape.style.fill) === '#FFFFFF' ? 'hollow' : 'filled';
}

function checkArrows(elements, report) {
  const reported = new Set();
  for (const { attrs, style, line } of elements) {
    for (const name of ['marker-start', 'marker-end']) {
      const id = attrs[name]?.match(/#([^)"']+)/)?.[1];
      if (!id) continue;
      const marker = elements.find((element) => element.tag === 'marker' && element.attrs.id === id);
      if (!marker) {
        report('오류', line, `${name}가 가리키는 marker #${id}가 없음`);
        continue;
      }
      const kind = arrowKind(elements.find((element) => element.marker === id && SHAPES.has(element.tag)));
      const scale = marker.attrs.markerUnits === 'userSpaceOnUse' ? 1 : number(style['stroke-width'] ?? 1);
      const size = number(marker.attrs.markerWidth ?? 3) * scale;
      const key = `${id} ${size}`;
      if (reported.has(key)) continue; // 같은 화살촉은 한 번만 보고함.
      reported.add(key);

      if (!kind) report('후보', marker.line, `marker #${id}: 표에 없는 모양`);
      else if (size !== ARROWS[kind][1]) report('오류', marker.line, `marker #${id}: ${ARROWS[kind][0]}의 크기 ${size}(${line}행의 선) → ${ARROWS[kind][1]}`);
    }
  }
}

function checkColors(elements, report) {
  const reported = new Set();
  for (const { tag, style, line } of elements) {
    if (!SHAPES.has(tag) && tag !== 'text' && tag !== 'tspan') continue;
    for (const color of [style.fill, style.stroke]) {
      if (isNone(color) || PALETTE.includes(hex(color)) || reported.has(hex(color))) continue;
      reported.add(hex(color));
      report('후보', line, `팔레트에 없는 색 ${color}`);
    }
  }
}

function checkFigure(svg) {
  const issues = [];
  const report = (level, line, message) => issues.push({ level, line, message });
  const { rules, unknown } = readRules(svg);
  const elements = readElements(svg, rules);
  const drawn = elements.filter(({ marker }) => !marker); // marker 안의 값은 화살촉 크기로만 검사함.

  checkCanvas(elements, report);
  const radii = new Set();
  for (const element of drawn) {
    if (element.tag === 'text' || element.tag === 'tspan') checkText(element, report);
    if (!SHAPES.has(element.tag)) continue;
    checkStroke(element, report);
    radii.add(checkRadius(element, report));
  }
  if (radii.has(0) && [10, 14, 30].some((radius) => radii.has(radius))) report('후보', 1, '모서리가 0인 상자와 둥근 상자의 혼용');
  checkArrows(elements, report);
  checkColors(elements, report);
  for (const selector of unknown) report('후보', 1, `해석하지 못한 CSS 선택자 ${selector}`);
  return issues.sort((a, b) => a.line - b.line);
}

/* ---------- 실행 ---------- */

function listFigures(target) {
  if (!fs.statSync(target).isDirectory()) return [target];
  return fs.readdirSync(target, { recursive: true }).filter((file) => file.endsWith('.svg')).sort().map((file) => path.join(target, file));
}

function main(targets) {
  const missing = targets.filter((target) => !fs.existsSync(target));
  if (!targets.length || missing.length) {
    console.error(missing.length ? `찾을 수 없는 경로: ${missing.join(', ')}` : USAGE);
    return 2;
  }
  const files = targets.flatMap(listFigures);
  if (!files.length) {
    console.error('검사할 SVG가 없음');
    return 2;
  }

  const total = { 오류: 0, 후보: 0 };
  for (const file of files) {
    const issues = checkFigure(fs.readFileSync(file, 'utf8'));
    for (const { level } of issues) total[level]++;
    const rows = issues.map(({ level, line, message }) => `  ${line}행 [${level}] ${message}`);
    console.log([file.replaceAll('\\', '/'), ...(rows.length ? rows : ['  발견한 문제 없음'])].join('\n'));
  }
  if (files.length !== 1) console.log(`합계: 그림 ${files.length}개, 오류 ${total.오류}건, 후보 ${total.후보}건`);
  console.log(`확인한 항목: ${CHECKED}\n확인하지 않은 항목: ${UNCHECKED}`);
  return total.오류 ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
