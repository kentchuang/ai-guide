// 鍵盤與大字級合約測試（來源：Codex t2n RWD 獨立審查 .taste-skill/rwd-review-codex.md 第一節五項發現）。
// 意圖：只用鍵盤或把字放到最大的長輩，也能選章節、展開補充、看見焦點，且版面不撐破。
// 執行：node tests/a11y_keyboard.test.mjs   （exit 0 = 全綠）
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const { Browser } = await import(pathToFileURL('C:/Users/kentc/.claude/skills/design-taste-frontend/scripts/lib/cdp.mjs').href);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = pathToFileURL(resolve(ROOT, 'index.html')).href;

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail: String(detail) });
const FRAMES = 'const fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));';

const browser = await Browser.launch();
try {
  for (const [w, h] of [[320, 640], [844, 390]]) {
    const p = await browser.newPage({ width: w, height: h, mobile: true, dsf: 1, reducedMotion: true });
    await p.goto(PAGE);
    const v = `${w}×${h} 特大字`;

    // K1 目錄：開啟後焦點進入抽屜、17 個章節可用鍵盤聚焦、Escape 關閉並把焦點還給「目錄」、關閉鍵有名稱
    const TOTAL = await p.eval(() => TOTAL_SLIDES);
    const drawer = await p.eval(async () => {
      eval("var fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));");
      setFontSize('xlarge'); goToSlide(0); await fr();
      const btn = document.getElementById('pptBtnToggleDrawer'); btn.focus(); btn.click(); await fr();
      const overlay = document.getElementById('pptDrawerOverlay');
      const items = [...document.querySelectorAll('.ppt-drawer-item')];
      const focusable = items.filter((el) => { const t = el.matches('a[href], button') ? el : el.querySelector('a[href], button'); return t && t.tabIndex >= 0; }).length;
      const focusInside = !!(overlay && overlay.contains(document.activeElement));
      const closeBtn = overlay && [...overlay.querySelectorAll('button')].find((b) => /關閉/.test(b.getAttribute('aria-label') || b.textContent));
      // 焦點留在抽屜內：從最後一個可聚焦元素按 Tab 應回到抽屜第一個，從第一個按 Shift+Tab 應到最後一個
      const fz = overlay ? [...overlay.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])')].filter((e) => e.getBoundingClientRect().height) : [];
      let trap = false;
      if (fz.length > 1) {
        fz[fz.length - 1].focus();
        const ev = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        fz[fz.length - 1].dispatchEvent(ev); await fr();
        const wrapF = document.activeElement === fz[0] || (ev.defaultPrevented && overlay.contains(document.activeElement));
        fz[0].focus();
        const ev2 = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        fz[0].dispatchEvent(ev2); await fr();
        const wrapB = document.activeElement === fz[fz.length - 1];
        trap = wrapF && wrapB;
      }
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await fr();
      const closed = !(overlay && overlay.classList.contains('open'));
      return { items: items.length, focusable, focusInside, closeNamed: !!closeBtn, trap, closed, back: document.activeElement === btn };
    });
    check(`K1 ${v} 目錄可用鍵盤操作且焦點不跑出抽屜`, drawer.items === TOTAL && drawer.focusable === TOTAL && drawer.focusInside && drawer.closeNamed && drawer.trap && drawer.closed && drawer.back, JSON.stringify(drawer));

    // K2 在 summary／按鈕上按空白鍵，執行它自己的動作，不翻頁
    const space = await p.eval(async () => {
      eval("var fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));");
      goToSlide(2); await fr();
      const out = {};
      for (const sel of ['#slide-2 details > summary', '#slide-2 button']) {
        goToSlide(2); await fr();
        const el = document.querySelector(sel); if (!el) { out[sel] = 'missing'; continue; }
        el.focus();
        el.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true })); await fr();
        out[sel] = document.querySelector('.ppt-slide.active').dataset.slideIndex;
      }
      return out;
    });
    check(`K2 ${v} 空白鍵在 summary／按鈕上不翻頁`, Object.values(space).every((x) => x === '2'), JSON.stringify(space));

    // K3 長圖模式：聚焦第 4 頁的揭答鈕後，焦點不被頂欄與章節吸頂條遮住
    const obs = await p.eval(async () => {
      eval("var fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));");
      setFontSize('xlarge'); setPresentationMode(false); await fr();
      const btns = [...document.querySelectorAll('#slide-3 button, #slide-2 button')].filter((b) => b.getBoundingClientRect().height);
      const bad = [];
      for (const b of btns) {
        scrollTo({ top: b.getBoundingClientRect().top + scrollY + 400, behavior: 'instant' }); await fr();
        b.focus(); await fr();
        const r = b.getBoundingClientRect();
        const covers = [...document.querySelectorAll('.ppt-deck-header, .ppt-slide-header-bar, .ppt-bottom-bar')].filter((c) => {
          const cs = getComputedStyle(c); if (!['fixed', 'sticky'].includes(cs.position) || cs.display === 'none') return false;
          const cr = c.getBoundingClientRect(); return cr.height && cr.bottom > r.top + 1 && cr.top < r.bottom - 1 && !c.contains(b);
        });
        if (covers.length) bad.push(b.textContent.trim().slice(0, 10));
      }
      setPresentationMode(true);
      return { n: btns.length, bad };
    });
    check(`K3 ${v} 長圖模式焦點不被固定區遮住`, obs.n > 0 && obs.bad.length === 0, JSON.stringify(obs));

    await p.close();
  }

  // K4／K5 320px 大字與特大字：17 頁無橫向溢出、品牌文字不與工具列相交（≥8px）
  const p = await browser.newPage({ width: 320, height: 640, mobile: true, dsf: 1, reducedMotion: true });
  await p.goto(PAGE);
  for (const lv of ['large', 'xlarge']) {
    const r = await p.eval(async (lv) => {
      eval("var fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));");
      setFontSize(lv); setPresentationMode(true);
      const over = [];
      for (let i = 0; i < TOTAL_SLIDES; i++) { goToSlide(i); await fr(); const d = document.documentElement.scrollWidth - document.documentElement.clientWidth; if (d > 0) over.push(`p${i + 1}+${d}`); }
      setPresentationMode(false); await fr();
      const cont = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      setPresentationMode(true); goToSlide(0); await fr();
      const brand = document.querySelector('.ppt-brand-text').getBoundingClientRect();
      const tools = document.querySelector('.ppt-tools-area').getBoundingClientRect();
      const vertSep = brand.bottom <= tools.top || tools.bottom <= brand.top;
      return { over, cont, gap: Math.round(tools.left - brand.right), vertSep };
    }, lv);
    check(`K4 320 ${lv} 簡報與長圖皆無橫向溢出`, r.over.length === 0 && r.cont <= 0, JSON.stringify(r));
    check(`K5 320 ${lv} 品牌文字與工具列不相交`, r.vertSep || r.gap >= 8, `gap=${r.gap}`);
  }
  await p.close();
} finally {
  await browser.close();
}

let fail = 0;
for (const r of results) { if (!r.ok) fail++; console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok || !r.detail ? '' : '  → ' + r.detail.slice(0, 240)}`); }
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
