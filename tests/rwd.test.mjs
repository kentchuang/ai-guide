// RWD 合約測試（依 ui-ux-pro-max 準則：Responsive / Touch / Typography / Navigation）。
// 讀者包含長輩：觸控目標取 44px（高於 WCAG 2.5.8 的 24px 最低值）、內文 ≥16px。
// 用法：node tests/rwd.test.mjs [html 路徑，預設 index.html]   exit 0 = 全綠
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { readFileSync } from 'node:fs';

const { Browser } = await import(pathToFileURL('C:/Users/kentc/.claude/skills/design-taste-frontend/scripts/lib/cdp.mjs').href);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = resolve(ROOT, process.argv[2] || 'index.html');
const PAGE = pathToFileURL(FILE).href;

// 寬 × 高、是否手機；涵蓋最小 reflow 寬度 320、常見手機、橫向手機、平板、筆電、桌機、大螢幕
const VIEWPORTS = [
  [320, 640, true], [360, 780, true], [390, 844, true], [430, 932, true], [844, 390, true],
  [768, 1024, true], [1024, 768, false], [1280, 800, false], [1440, 900, false], [1920, 1080, false],
];
const MIN_TAP = 44, MIN_GAP = 8, MIN_BODY = 16, MIN_ANY = 13, MAX_CJK_LINE = 45;

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail: String(detail) });

// 靜態：viewport meta 不可禁止縮放；固定底部列考慮 safe area
const html = readFileSync(FILE, 'utf8');
const vp = (html.match(/<meta[^>]+name=["']viewport["'][^>]*>/i) || [''])[0];
check('S1 viewport meta 存在且不禁止縮放', /width=device-width/.test(vp) && !/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(vp), vp);
check('S2 固定列使用 safe-area-inset', /env\(\s*safe-area-inset-bottom/.test(html), '找不到 env(safe-area-inset-bottom)');

const probe = ({ MIN_TAP, MIN_GAP, MIN_BODY, MIN_ANY, MAX_CJK_LINE }) => {
  const vw = innerWidth, vh = innerHeight, doc = document.documentElement;
  // 收合的 <details> 內容不顯示，但 Chrome 仍回報尺寸，需排除（summary 本身除外）
  const collapsed = (el) => { const d = el.closest('details:not([open])'); return !!d && !el.closest('summary'); };
  const visible = (el) => { if (collapsed(el)) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity !== 0; };
  const label = (el) => (el.tagName + '.' + [...el.classList].join('.') + ' "' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 14) + '"');
  const slide = document.querySelector('.ppt-slide.active') || document.body;
  const scope = [document.querySelector('.ppt-deck-header'), slide, document.querySelector('.ppt-bottom-bar')].filter(Boolean);
  const els = scope.flatMap((s) => [s, ...s.querySelectorAll('*')]);

  // 1 水平溢出
  const overflowX = doc.scrollWidth - doc.clientWidth;
  const wide = els.filter((el) => { if (!visible(el)) return false; const r = el.getBoundingClientRect(); return r.right > vw + 1 || r.left < -1; })
    .filter((el) => !el.closest('[data-allow-scroll], .table-scroll, pre'))
    .map(label).slice(0, 4);

  // 2 觸控目標與間距（只計可見的互動元素；行內文字連結豁免）
  const ctrls = els.filter((el) => el.matches('button, a[href], [role="button"], input:not([type="hidden"]), select, textarea, summary, [onclick]') && visible(el))
    .filter((el) => !(el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.closest('p, li')));
  // 被 <label> 包住的輸入框，可點範圍是整個 label（WCAG 2.5.8 以實際可啟動區域計）
  const hit = (el) => (el.matches('input') && el.closest('label')) || el;
  const small = ctrls.filter((el) => { const r = hit(el).getBoundingClientRect(); return r.height < MIN_TAP - 0.5 || r.width < MIN_TAP - 0.5; }).map((el) => { const r = el.getBoundingClientRect(); return label(el) + ` ${Math.round(r.width)}×${Math.round(r.height)}`; });
  const rects = ctrls.map((el) => el.getBoundingClientRect());
  const tight = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    if (ctrls[i].contains(ctrls[j]) || ctrls[j].contains(ctrls[i])) continue;
    // 固定列與捲動內容的相對位置隨捲動改變，不算相鄰（遮蔽由 R6 檢查）
    const fx = (el) => !!el.closest('.ppt-bottom-bar, .ppt-deck-header');
    if (fx(ctrls[i]) !== fx(ctrls[j])) continue;
    const gx = Math.max(b.left - a.right, a.left - b.right), gy = Math.max(b.top - a.bottom, a.top - b.bottom);
    if (Math.max(gx, gy) < MIN_GAP - 0.5) tight.push(label(ctrls[i]) + ' ↔ ' + label(ctrls[j]));
  }

  // 3 字級：段落內文 ≥16px；任何可見文字 ≥13px
  const textEls = els.filter((el) => visible(el) && parseFloat(getComputedStyle(el).fontSize) > 0 && [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim().length > 1));
  // SVG 內 font-size 是座標單位，依 viewBox 縮放後才是實際大小
  const shownSize = (el) => { const fs = parseFloat(getComputedStyle(el).fontSize); if (!(el instanceof SVGElement)) return fs; const svg = el.ownerSVGElement; const vb = svg && svg.viewBox && svg.viewBox.baseVal; return vb && vb.width ? fs * svg.getBoundingClientRect().width / vb.width : fs; };
  const tiny = textEls.filter((el) => shownSize(el) < MIN_ANY - 0.1).map((el) => label(el) + ' 顯示' + shownSize(el).toFixed(1) + 'px');
  const bodySmall = textEls.filter((el) => el.matches('p, li, dd, .term-row, .section-desc') && el.textContent.trim().length > 20 && parseFloat(getComputedStyle(el).fontSize) < MIN_BODY - 0.1).map((el) => label(el) + ' ' + getComputedStyle(el).fontSize);

  // 4 行長：中文段落每行字數（容器寬 / 字級）
  const longLines = els.filter((el) => el.matches('p') && visible(el) && el.textContent.trim().length > 60).filter((el) => {
    const fs = parseFloat(getComputedStyle(el).fontSize); return el.getBoundingClientRect().width / fs > MAX_CJK_LINE;
  }).map((el) => label(el) + ` ${Math.round(el.getBoundingClientRect().width / parseFloat(getComputedStyle(el).fontSize))}字/行`).slice(0, 3);

  // 5 固定列遮蔽：捲到底時，頁面最後一個可見內容元素不得被底部固定列蓋住
  const bar = document.querySelector('.ppt-bottom-bar');
  let covered = null;
  if (bar && visible(bar) && getComputedStyle(bar).position === 'fixed') {
    // 頁面有 scroll-behavior: smooth，必須即時捲動，否則量到的是捲動前的位置
    scrollTo({ top: doc.scrollHeight, behavior: 'instant' });
    const sc = document.querySelector('.ppt-viewport');
    if (sc && sc.scrollHeight > sc.clientHeight) sc.scrollTo({ top: sc.scrollHeight, behavior: 'instant' });
    const barTop = bar.getBoundingClientRect().top;
    const last = [...slide.querySelectorAll('p, li, button, a, h2, h3, img, .term-box, .section-card')].filter(visible).pop();
    if (last) { const r = last.getBoundingClientRect(); if (r.bottom > barTop + 1 && r.top < vh) covered = label(last) + ` bottom=${Math.round(r.bottom)} barTop=${Math.round(barTop)}`; }
    scrollTo({ top: 0, behavior: 'instant' }); if (sc) sc.scrollTo({ top: 0, behavior: 'instant' });
  }

  // 6 圖片不超出容器、保留尺寸（防 CLS）
  const imgs = [...slide.querySelectorAll('img')].filter(visible);
  const imgBad = imgs.filter((i) => !i.getAttribute('width') || !i.getAttribute('height') || i.getBoundingClientRect().width > vw).map(label);

  return { overflowX, wide, small: small.slice(0, 6), smallN: small.length, tight: tight.slice(0, 4), tightN: tight.length, tiny: tiny.slice(0, 4), bodySmall: bodySmall.slice(0, 4), longLines, covered, imgBad };
};

const browser = await Browser.launch();
try {
  for (const [w, h, mobile] of VIEWPORTS) {
    const p = await browser.newPage({ width: w, height: h, mobile, dsf: mobile ? 2 : 1 });
    await p.goto(PAGE);
    const total = await p.eval(() => (typeof TOTAL_SLIDES === 'number' ? TOTAL_SLIDES : document.querySelectorAll('.ppt-slide').length));
    const agg = { overflowX: 0, wide: [], small: [], smallN: 0, tight: [], tightN: 0, tiny: [], bodySmall: [], longLines: [], covered: [], imgBad: [] };
    for (let i = 0; i < total; i++) {
      await p.eval((i) => { goToSlide(i); }, i);
      await new Promise((r) => setTimeout(r, 120));
      const r = await p.eval(probe, { MIN_TAP, MIN_GAP, MIN_BODY, MIN_ANY, MAX_CJK_LINE });
      const tag = (arr) => arr.map((x) => `p${i + 1}:${x}`);
      agg.overflowX = Math.max(agg.overflowX, r.overflowX);
      agg.wide.push(...tag(r.wide)); agg.small.push(...tag(r.small)); agg.smallN += r.smallN;
      agg.tight.push(...tag(r.tight)); agg.tightN += r.tightN; agg.tiny.push(...tag(r.tiny));
      agg.bodySmall.push(...tag(r.bodySmall)); agg.longLines.push(...tag(r.longLines)); agg.imgBad.push(...tag(r.imgBad));
      if (r.covered) agg.covered.push(`p${i + 1}:${r.covered}`);
    }
    const v = `${w}×${h}`;
    const uniq = (a) => [...new Set(a)];
    check(`R1 ${v} 無水平捲動`, agg.overflowX <= 0 && agg.wide.length === 0, `overflowX=${agg.overflowX} ${uniq(agg.wide).slice(0, 3).join(' | ')}`);
    check(`R2 ${v} 觸控目標 ≥${MIN_TAP}px`, agg.smallN === 0, `${agg.smallN} 個：${uniq(agg.small).slice(0, 4).join(' | ')}`);
    check(`R3 ${v} 相鄰觸控目標間距 ≥${MIN_GAP}px`, agg.tightN === 0, `${agg.tightN} 組：${uniq(agg.tight).slice(0, 3).join(' | ')}`);
    check(`R4 ${v} 字級（內文 ≥${MIN_BODY}px、全部 ≥${MIN_ANY}px）`, agg.tiny.length === 0 && agg.bodySmall.length === 0, uniq(agg.tiny.concat(agg.bodySmall)).slice(0, 4).join(' | '));
    check(`R5 ${v} 中文段落每行 ≤${MAX_CJK_LINE} 字`, agg.longLines.length === 0, uniq(agg.longLines).slice(0, 3).join(' | '));
    check(`R6 ${v} 底部固定列不遮住最後內容`, agg.covered.length === 0, agg.covered.slice(0, 3).join(' | '));
    check(`R7 ${v} 圖片有寬高且不超出視窗`, agg.imgBad.length === 0, uniq(agg.imgBad).slice(0, 3).join(' | '));
    await p.close();
  }
} finally {
  await browser.close();
}

let fail = 0;
for (const r of results) { if (!r.ok) fail++; console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok || !r.detail ? '' : '  → ' + r.detail.slice(0, 260)}`); }
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
