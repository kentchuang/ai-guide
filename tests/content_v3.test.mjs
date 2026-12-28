// 內容合約測試（改編自 Gary Chen 影片《如果現在開始學 AI，我會先搞懂這幾件事》6 大章節架構）。
// 意圖：驗證 19 頁結構與順序、核心名詞（定義／比喻／關係／插畫）、互動練習框、
// Workflow+Agent 週報模擬、8 項免費資源連結、20 題自評與複習頁對應、全頁零簡體字。
// 執行：node tests/content_v3.test.mjs   （exit 0 = 全綠）
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const { Browser } = await import(pathToFileURL('C:/Users/kentc/.claude/skills/design-taste-frontend/scripts/lib/cdp.mjs').href);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = pathToFileURL(resolve(ROOT, 'index.html')).href;

const TITLES = [
  'AI 認知全貌地圖',
  'AI 不只是聊天框',
  '俄羅斯娃娃與參數',
  '詞元、上下文與記憶',
  '文字接龍機率沙盒',
  '幻覺、查證與多模態',
  'Prompt 是職場工作交接',
  '佈置乾淨的辦公桌',
  '工具與外圍框架 Harness',
  '固定流程與自主代理',
  'Skills 與硬性權限防線',
  '應用產品層：怎麼挑工具',
  '基礎模型層、API 與隱私',
  '硬體與算力基礎設施層',
  '先看決策，再用初稿逼經驗',
  '適材適用與回歸測試',
  '共同基本功與五條路線',
  '八個精選免費學習資源',
  '20 題認知全貌自評',
];

// [頁碼(1 起算), 名詞關鍵字, 插畫檔名或 null]
const TERMS = [
  [1, '人工智慧', null],
  [2, '機器學習', 'machine_learning'],
  [3, '大型語言模型', 'llm'],
  [3, '參數與演算法', 'algorithm'],
  [4, '上下文與視窗', 'context_window'],
  [4, '記憶', 'memory'],
  [5, '溫度', 'temperature'],
  [6, '幻覺', 'hallucination'],
  [6, '多模態與文字辨識', 'ocr'],
  [7, '提示詞', 'prompt_engineering'],
  [7, '系統提示詞', 'system_prompt'],
  [8, '檢索增強生成', 'rag'],
  [9, '工具呼叫', 'tool_calling'],
  [9, '標準工具接口', 'mcp'],
  [9, '外圍框架', 'sandbox_execution'],
  [10, '固定工作流程', 'state_machine'],
  [10, 'AI 代理', 'agentic_ai'],
  [10, '多代理分工', 'multi_agent_system'],
  [11, '標準作業程序 Skills', 'structured_output'],
  [11, '人工確認', 'human_in_the_loop'],
  [11, '安全護欄與權限', 'guardrails'],
  [12, '應用產品層', 'computer_use'],
  [13, '應用程式介面與系統邊界', 'circuit_breaker'],
  [14, '推論與算力基礎設施', null],
  [15, '初稿迭代與領域知識', 'reflection'],
  [16, '回歸測試與評測', 'evals'],
];

const RESOURCE_URLS = [
  'youtube.com/watch?v=OFS90-FX6pg',
  'youtube.com/watch?v=7xTGNNLPyMI',
  'youtube.com/watch?v=qtHozNsemsI',
  'youtube.com/watch?v=TiQOnrbVje0',
  'youtube.com/watch?v=EWvNQjAaOHw',
  'anthropic.com/research/building-effective-agents',
  'anthropic.skilljar.com/ai-fluency-framework-foundations',
  'karpathy.ai/zero-to-hero.html',
];

const REVIEW = {
  1: [2], 2: [3], 3: [3], 4: [4], 5: [6],
  6: [7], 7: [4, 8], 8: [8], 9: [9], 10: [9],
  11: [10], 12: [10], 13: [11], 14: [11], 15: [11],
  16: [13], 17: [14], 18: [15], 19: [16], 20: [17, 18],
};

// 常見簡體字（繁體教材中不應出現）
const SIMPLIFIED = /[读说这们个时为会对过来还应该样边进发么问题见实关开门车东长马鸟书买卖从众优伤价体]/;

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail: String(detail) });

const browser = await Browser.launch();
try {
  const p = await browser.newPage({ width: 1440, height: 900 });
  await p.goto(PAGE);

  const s = await p.eval(() => ({
    titles: [...document.querySelectorAll('.ppt-slide')].map((x) => (x.dataset.title || '').trim()),
    total: typeof TOTAL_SLIDES === 'number' ? TOTAL_SLIDES : -1,
  }));
  check('P1 恰好 19 頁且 TOTAL_SLIDES=19', s.titles.length === 19 && s.total === 19, `${s.titles.length}/${s.total}`);
  const wrong = TITLES.map((t, i) => (s.titles[i] === t ? null : `${i + 1}:${s.titles[i]}≠${t}`)).filter(Boolean);
  check('P2 19 頁標題與順序符合影片六大章節架構', wrong.length === 0, wrong.slice(0, 4).join(' | '));

  const terms = await p.eval((TERMS) => TERMS.map(([page, name, img]) => {
    const slide = document.querySelector(`.ppt-slide[data-slide-index="${page - 1}"]`);
    if (!slide) return `${name}: 無第 ${page} 頁`;
    const t = slide.textContent.replace(/\s+/g, '');
    const probs = [];
    if (!t.includes(name.replace(/\s+/g, ''))) probs.push('缺名詞');
    if (!/定義/.test(t)) probs.push('缺定義');
    if (!/比喻/.test(t)) probs.push('缺比喻');
    if (!/跟你有什麼關係/.test(t)) probs.push('缺「跟你有什麼關係」');
    if (img && !slide.querySelector(`img[src*="assets/cards/${img}.webp"]`)) probs.push(`缺插畫 ${img}`);
    return probs.length ? `${name}@${page}: ${probs.join('、')}` : null;
  }).filter(Boolean), TERMS);
  check('T1 26 個核心名詞在指定頁有定義、比喻、關係與插畫', terms.length === 0, terms.slice(0, 5).join(' | '));

  const practice = await p.eval(() => {
    const out = [];
    for (const idx of [6, 15]) {
      const slide = document.querySelector(`.ppt-slide[data-slide-index="${idx}"]`);
      const box = slide && slide.querySelector('textarea, input[type="text"]');
      if (!box) { out.push({ idx, ok: false, why: '無輸入格' }); continue; }
      box.value = '測試週報交接ABC'; box.dispatchEvent(new Event('input', { bubbles: true }));
      const btn = [...slide.querySelectorAll('button')].find((b) => /看示範草稿|看參考答案/.test(b.textContent));
      if (!btn) { out.push({ idx, ok: false, why: '無揭曉按鈕' }); continue; }
      btn.click();
      const txt = slide.textContent;
      out.push({ idx, ok: box.value === '測試週報交接ABC' && (idx === 6 ? /卡點/.test(txt) : /回歸測試/.test(txt)), why: '揭曉後內容或輸入值不符' });
    }
    return out;
  });
  check('I1 第 7、16 頁練習框可打字、揭曉示範且保留輸入', practice.every((x) => x.ok), JSON.stringify(practice.filter((x) => !x.ok)));

  const pipe = await p.eval(async () => {
    goToSlide(9);
    runMultiAgentPipeline();
    await new Promise((r) => setTimeout(r, 6000));
    const slide = document.querySelector('.ppt-slide[data-slide-index="9"]');
    const log = (document.getElementById('pipelineLog') || {}).textContent || '';
    const btns = [...slide.querySelectorAll('button')].map((b) => b.textContent);
    return { log, hasDecide: btns.some((t) => /同意/.test(t)) && btns.some((t) => /退回/.test(t)), slideText: slide.textContent };
  });
  check('I2 週報 Workflow＋子代理模擬含程式統計與法務衝突排查', /程式統計/.test(pipe.log) && /法務/.test(pipe.log) && /待確認/.test(pipe.log), pipe.log.slice(0, 180));
  check('I3 模擬最後停在人工確認由讀者選同意或退回', pipe.hasDecide && /模擬/.test(pipe.slideText));

  const agentModern = await p.eval(() => {
    const t9 = document.querySelector('.ppt-slide[data-slide-index="8"]')?.textContent || '';
    const t10 = document.querySelector('.ppt-slide[data-slide-index="9"]')?.textContent || '';
    const t11 = document.querySelector('.ppt-slide[data-slide-index="10"]')?.textContent || '';
    const miss = [
      ['p9:沙盒隔離', /沙盒隔離/.test(t9)],
      ['p9:確定性驗證器', /確定性驗證器/.test(t9)],
      ['p10:單一 Agent', /單一 Agent/.test(t10)],
      ['p10:子代理', /子代理/.test(t10)],
      ['p11:漸進式揭露', /漸進式揭露/.test(t11)],
      ['p11:最小權限', /最小權限/.test(t11)],
    ].filter(([, ok]) => !ok).map(([k]) => k);
    return miss;
  });
  check('A1 Agent 章節涵蓋 2026 產線現況（沙盒/確定性驗證/單一Agent+Skills/子代理/漸進式揭露/最小權限）', agentModern.length === 0, agentModern.join(','));

  const resCheck = await p.eval((URLS) => {
    const s18 = document.querySelector('.ppt-slide[data-slide-index="17"]');
    const hrefs = s18 ? [...s18.querySelectorAll('a[href]')].map((a) => a.href) : [];
    const missing = URLS.filter((u) => !hrefs.some((h) => h.includes(u)));
    const s1 = document.querySelector('.ppt-slide[data-slide-index="0"]');
    const hasSrc = s1 && [...s1.querySelectorAll('a[href]')].some((a) => a.href.includes('wuWShb3cBG0'));
    return { missing, hasSrc };
  }, RESOURCE_URLS);
  check('R1 第 18 頁收錄影片全部 8 項免費學習資源連結，且封面附原影片連結', resCheck.missing.length === 0 && resCheck.hasSrc, JSON.stringify(resCheck));

  const quiz = await p.eval((REVIEW) => {
    const data = typeof preQuizData !== 'undefined' ? preQuizData : [];
    const bad = data.map((q) => {
      const want = REVIEW[q.id];
      const got = q.reviewPages;
      return Array.isArray(got) && JSON.stringify(got) === JSON.stringify(want) ? null : `${q.id}:${JSON.stringify(got)}`;
    }).filter(Boolean);
    const txt = data.map((q) => q.question + ' ' + (q.options || []).join(' ')).join('\n');
    return {
      n: data.length,
      bad,
      hasTopics: /俄羅斯娃娃/.test(txt) && /Harness/.test(txt) && /Workflow/.test(txt) && /開放權重/.test(txt) && /回歸測試/.test(txt),
    };
  }, REVIEW);
  check('Q1 測驗 20 題且每題 reviewPages 符合新架構', quiz.n === 20 && quiz.bad.length === 0, `${quiz.n} ${quiz.bad.slice(0, 5).join(' ')}`);
  check('Q2 題目涵蓋影片核心主題（俄羅斯娃娃/Harness/Workflow/開放權重/回歸測試）', quiz.hasTopics);

  const reviewOk = await p.eval(async () => {
    goToSlide(18);
    if (typeof initPreQuiz === 'function') initPreQuiz();
    const opt = document.querySelector('.ppt-slide[data-slide-index="18"] .quiz-option, .ppt-slide[data-slide-index="18"] [onclick*="selectOption"]');
    if (opt) opt.click();
    await new Promise((r) => setTimeout(r, 300));
    return [...document.querySelectorAll('a, button')].some((e) => /回去複習/.test(e.textContent));
  });
  check('Q3 測驗有「回去複習」連結', reviewOk);

  const simp = await p.eval((src) => {
    const re = new RegExp(src);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const hits = [];
    while (walker.nextNode()) { const v = walker.currentNode.nodeValue; const m = v.match(re); if (m) hits.push(v.trim().slice(0, 30)); }
    const data = typeof preQuizData !== 'undefined' ? JSON.stringify(preQuizData) : '';
    const m2 = data.match(re);
    return hits.concat(m2 ? ['quiz:' + m2[0]] : []).slice(0, 5);
  }, SIMPLIFIED.source);
  check('L1 頁面與題庫無簡體字', simp.length === 0, simp.join(' | '));
  await p.close();
} finally {
  await browser.close();
}

let fail = 0;
for (const r of results) { if (!r.ok) fail++; console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok || !r.detail ? '' : '  → ' + r.detail.slice(0, 220)}`); }
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
