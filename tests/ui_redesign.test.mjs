// UI 重設計合約測試：零依賴（借用 design-taste 技能的 CDP client），Node 22+。
// 兩類斷言：
//  A. 行為不退化 —— 改版只換外觀，15 張投影片、翻頁、模式切換、字級、測驗、沙盒都必須照常運作。
//  B. 設計合約 —— 「講義紙卡」方向的可驗證條件（無漸層、無 emoji 標題、名詞附插畫卡、CJK 字體、手機頂欄不溢出）。
// 執行：node tests/ui_redesign.test.mjs   （exit 0 = 全綠）
import { pathToFileURL, fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';

const LIB = 'C:/Users/kentc/.claude/skills/design-taste-frontend/scripts/lib/cdp.mjs';
const { Browser } = await import(pathToFileURL(LIB).href);

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = pathToFileURL(resolve(ROOT, 'index.html')).href;

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });
const EMOJI = /\p{Extended_Pictographic}/u;

const browser = await Browser.launch();
try {
  // ---------- 桌機 1440 ----------
  const p = await browser.newPage({ width: 1440, height: 900 });
  await p.goto(PAGE);

  const fns = ['goToSlide', 'nextSlide', 'prevSlide', 'togglePresentationMode', 'setPresentationMode',
    'cycleFontSize', 'setFontSize', 'toggleDrawer', 'closeDrawer', 'toggleFullscreen', 'initPreQuiz',
    'selectOption', 'navigateQuiz', 'predictNextToken', 'resetTokens', 'updateTemperature',
    'runMultiAgentPipeline', 'generateReport'];
  const missing = await p.eval((names) => names.filter((n) => typeof window[n] !== 'function'), fns);
  check('A1 既有互動函式全部存在', missing.length === 0, missing.join(','));

  // 頁數由 tests/content_v3.test.mjs 把關；這裡只確認 DOM 與 TOTAL_SLIDES 一致
  const N = await p.eval(() => (document.querySelectorAll('.ppt-slide').length === TOTAL_SLIDES ? TOTAL_SLIDES : -1));
  // 17 頁改版後已無畫面入口的舊功能必須移除（死碼會誤導維護者，startDuelSimulation 被呼叫還會拋錯）
  const DEAD = ['changePrompt', 'checkQuiz', 'copySampleData', 'startDuelSimulation', 'switchAgentTask', 'toggleFinalQuizDrawer', 'toggleTermDrawer'];
  const alive = await p.eval((names) => names.filter((n) => typeof window[n] === 'function'), DEAD);
  check('A1b 已無入口的舊功能已移除', alive.length === 0, alive.join(','));
  const cover = await p.eval(() => document.querySelector('#slide-0').textContent);
  check('A1c 封面不宣稱插畫為作者手繪', !/作者手繪/.test(cover));

  check('A2 投影片數與 TOTAL_SLIDES 一致', N > 0, String(N));

  const h1 = await p.eval(() => {
    const s = document.querySelector('#slide-0');
    const h = s && s.querySelectorAll('h1');
    return h ? { n: h.length, text: h[0] ? h[0].textContent.trim() : '' } : { n: 0 };
  });
  check('A3 封面有唯一 h1', h1.n === 1, JSON.stringify(h1));

  const nav = await p.eval((N) => {
    nextSlide();
    const a = document.querySelector('.ppt-slide.active')?.dataset.slideIndex;
    goToSlide(N - 1);
    const b = document.querySelector('.ppt-slide.active')?.dataset.slideIndex;
    const counter = document.getElementById('pptBottomCounter')?.textContent.trim();
    const nextDisabled = document.getElementById('pptBtnNext')?.disabled;
    prevSlide();
    const c = document.querySelector('.ppt-slide.active')?.dataset.slideIndex;
    goToSlide(0);
    return { a, b, c, counter, nextDisabled };
  }, N);
  check('A4 翻頁/跳頁/計數器正常', nav.a === '1' && nav.b === String(N - 1) && nav.c === String(N - 2) && nav.counter === `${N} / ${N}` && nav.nextDisabled === true, JSON.stringify(nav));

  const mode = await p.eval(() => {
    const before = document.body.classList.contains('ppt-mode');
    togglePresentationMode();
    const after = document.body.classList.contains('ppt-mode');
    togglePresentationMode();
    return { before, after, restored: document.body.classList.contains('ppt-mode') };
  });
  check('A5 簡報/長圖模式可切換', mode.before && !mode.after && mode.restored, JSON.stringify(mode));

  const font = await p.eval(() => {
    const f0 = getComputedStyle(document.documentElement).fontSize;
    cycleFontSize();
    const f1 = getComputedStyle(document.documentElement).fontSize;
    setFontSize && setFontSize('normal');
    return { f0, f1 };
  });
  check('A6 字級切換會改變根字級', font.f0 !== font.f1, JSON.stringify(font));

  // ---------- 設計合約 ----------
  const design = await p.eval(() => {
    const all = [...document.querySelectorAll('body *')];
    const grad = all.filter((el) => /gradient\(/.test(getComputedStyle(el).backgroundImage)).map((el) => el.tagName + '.' + el.className).slice(0, 5);
    const restShadow = all.filter((el) => {
      const cs = getComputedStyle(el);
      if (cs.boxShadow === 'none') return false;
      return !el.closest('[role="dialog"], .ppt-drawer, dialog');
    }).map((el) => el.tagName + '.' + el.className).slice(0, 5);
    const titles = [...document.querySelectorAll('.ppt-slide')].map((s) => s.dataset.title);
    const terms = [...document.querySelectorAll('.term-box')];
    const termImgs = terms.map((t) => t.querySelector('img'));
    const withImg = termImgs.filter(Boolean);
    const imgSrcs = [...document.querySelectorAll('img')].map((i) => i.getAttribute('src'));
    const ff = getComputedStyle(document.body).fontFamily;
    const h = document.querySelector('#slide-0 h1');
    const hff = h ? getComputedStyle(h).fontFamily : '';
    return {
      grad, restShadow, titles, termCount: terms.length, termWithImg: withImg.length,
      imgOk: withImg.every((i) => i.alt && i.alt.trim() && i.getAttribute('loading') === 'lazy' && i.getAttribute('width') && i.getAttribute('height')),
      imgSrcs, ff, hff,
      backdrop: all.filter((el) => { const v = getComputedStyle(el).backdropFilter; return v && v !== 'none'; }).length,
    };
  });
  check('B1 無任何漸層背景', design.grad.length === 0, design.grad.join(' | '));
  check('B2 靜止元素無陰影', design.restShadow.length === 0, design.restShadow.join(' | '));
  check('B3 投影片標題不含 emoji', design.titles.every((t) => !EMOJI.test(t)), design.titles.filter((t) => EMOJI.test(t)).join(' | '));
  check('B4 至少 20 個名詞附自家插畫卡', design.termWithImg >= 20, `${design.termWithImg}/${design.termCount}`);
  check('B5 插畫卡有 alt/lazy/寬高', design.termWithImg > 0 && design.imgOk);
  const missingFiles = design.imgSrcs.filter((s) => s && !/^(https?:|data:)/.test(s) && !existsSync(resolve(ROOT, decodeURI(s))));
  check('B6 圖片檔案都存在於專案', design.imgSrcs.length > 0 && missingFiles.length === 0, missingFiles.join(','));
  check('B7 內文首選 Noto Sans TC', /^["']?Noto Sans TC/i.test(design.ff), design.ff);
  check('B8 標題首選 Noto Serif TC', /^["']?Noto Serif TC/i.test(design.hff), design.hff);
  check('B9 無毛玻璃 backdrop-filter', design.backdrop === 0, String(design.backdrop));
  await p.close();

  // ---------- 手機 390 ----------
  const m = await browser.newPage({ width: 390, height: 844, mobile: true, dsf: 2 });
  await m.goto(PAGE);
  const mob = await m.eval(() => {
    const hdr = document.querySelector('.ppt-deck-header');
    const doc = document.documentElement;
    const clipped = hdr ? [...hdr.querySelectorAll('*')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1);
    }).length : -1;
    const h1 = document.querySelector('#slide-0 h1');
    const lh = h1 ? parseFloat(getComputedStyle(h1).lineHeight) : 0;
    const lines = h1 && lh ? Math.round(h1.getBoundingClientRect().height / lh) : 99;
    return { overflowX: doc.scrollWidth - doc.clientWidth, clipped, h1Lines: lines };
  });
  check('C1 手機無水平溢出', mob.overflowX <= 0, String(mob.overflowX));
  check('C2 手機頂欄沒有被截斷的元素', mob.clipped === 0, String(mob.clipped));
  check('C3 手機封面 h1 不超過兩行', mob.h1Lines <= 2, String(mob.h1Lines));
  await m.close();
} finally {
  await browser.close();
}

let fail = 0;
for (const r of results) {
  if (!r.ok) fail++;
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok || !r.detail ? '' : '  → ' + r.detail.slice(0, 200)}`);
}
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
