import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createLogger } from 'vite';
import { resolvePages } from 'vitepress';
import { siteOptionsFor, type PdfOptions } from '../options.ts';
import { createSiteConfig } from '../site.ts';
import { launchBrowser, openTab, preparePdf, saveWithPageNumbers } from './browser.ts';
import { buildHtml, renderNotes } from './html.ts';
import { selectPages } from './pages.ts';

// 문서 1편이나 폴더 전체를 PDF로 저장하고 결과를 출력하는 함수
export async function exportPdf({ target, output, title, author, browsers }: PdfOptions): Promise<void> {
  const site = siteOptionsFor(target);
  const config = createSiteConfig(site);
  const { pages: sitePages } = await resolvePages(site.docs, config, createLogger());
  const pages = selectPages(sitePages, path.relative(site.docs, target).replaceAll('\\', '/'));
  if (!pages.length) throw new Error(`사이트에 포함된 문서가 없다: ${target}`);
  const notes = await renderNotes(site.docs, config.markdown, pages);
  const info = [author, new Date().toLocaleDateString('sv-SE')];

  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'md-docs-pdf-'));
  try {
    const html = path.join(temp, 'index.html');
    fs.writeFileSync(html, buildHtml(notes));
    const browser = await launchBrowser(browsers);
    try {
      const tab = await openTab(browser, html);
      const { headings, broken } = await preparePdf(tab, notes, site.docs, title);
      const result = await saveWithPageNumbers(tab, output, title, info, headings);
      console.log(`${output}\n문서 ${pages.length}편, ${result.count}쪽, ${(fs.statSync(output).size / 1e6).toFixed(1)}MB`);
      if (broken.length) throw new Error(`표시하지 못한 그림 ${broken.length}개:\n${broken.join('\n')}`);
    } finally {
      await browser.close();
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
