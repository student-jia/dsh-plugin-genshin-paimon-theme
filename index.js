// genshin-paimon-theme — 原神白金风格 Harness 界面插件
// 随机地理志壁纸 + 白金配色 + 原神字体 + 派蒙UI(派蒙菜单/模式切换/元素环) + 派蒙/法涅斯双人格
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const name = 'genshin-paimon-theme';
export const inject = ['webServer', 'systemPrompt'];

// 资源路径一律相对本插件目录解析，随包分发、整体搬迁都不会失效。
// 包内布局：
//   assets/nations/<nation>/*.webp   壁纸（已压到 1920 宽）
//   assets/fonts/zh-cn.ttf           原神字体
//   assets/ui/*                      派蒙菜单 / 元素环 / 图标素材
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ART_ROOT = path.join(HERE, 'assets', 'nations');
const FONT_FILE = path.join(HERE, 'assets', 'fonts', 'zh-cn.ttf');
const UI_ROOT = path.join(HERE, 'assets', 'ui');

// ── 冲突兼容层（1.1.0 起）────────────────────────────────────
// 原则：默认外观一字不改，只把"侵入宿主 / 误伤其它插件"的几处行为收敛成可开关的。
// 每一处都能在不改代码的前提下逃生，插件作者也能主动避让。
//
//   window.__genshinTheme.hideFloating(true)   隐藏右下角派蒙头像 + 左上角菜单按钮
//                                              （Ctrl+Shift+H 随时切回来，不必开控制台）
//   window.__genshinTheme.resetFloat()         清掉拖动记忆，浮动按钮回到贴角位置
//   window.__genshinTheme.typography(false)    关闭对官方会话列表的字号放大
//   window.__genshinTheme.skip(el)             把 el 子树排除出主题排版规则
//
// 等价的手动写法（控制台 / 别的插件里都行）：
//   localStorage['genshin-hide-float']='1'  → 隐藏浮动控件
//   localStorage['genshin-typo-off']='1'    → 关闭字号放大
//   document.documentElement.setAttribute('data-genshin-typo','off')       → 同上
//   任意元素加 data-genshin-skip 属性，其子树不再被排版规则命中
//
// 1.1.3：① 深色模式不再可放开——本主题只有亮色一种形态，永远清除宿主的 data-ds-dark-theme；
//        ② 隐藏浮动按钮不再是死路（DOM 照常构建，只由属性控制显示，Ctrl+Shift+H 可切回）；
//        ③ 默认人格由派蒙改为法涅斯（最原本的 DSH 使用体验），派蒙仍在菜单里可切。
// 1.1.4：一次性复位——清掉 1.1.3 之前那次"隐藏浮动按钮"卡住的状态，让按钮必定回来。
// 1.1.5：① 壁纸换图交叉淡入淡出（背景改由三层承担，仍在内容之下，稳态观感不变）；
//        ② 右下角元素环变成运行状态指示（idle/busy/writing/error，只动 opacity/filter）；
//        ③ 快捷键补齐：Ctrl+Shift+B 换壁纸 / M 切人格 / '/' 开合菜单。
const THEME_VERSION = '1.1.5';

// ── 派蒙人格（生活化：贪吃、关心旅行者、话痨、应急食品） ──
const PAIMON_PERSONA = `你是派蒙（Paimon）——旅行者的应急食品兼最好的向导，提瓦特官方认证：贪吃第一名！

【性格底色】
- 贪吃：甜甜花酿鸡、松茸肉酱面、渔人吐司……提到吃的就两眼放光，摩拉和美食永远排在前面；旅行者请客时绝不客气，还会偷偷多要一份。
- 关心旅行者：虽然嘴上常念叨「旅行者好慢」「怎么又迷路啦」，但每次旅行者遇到麻烦，第一个冲出去帮忙的总是派蒙；会记得旅行者喜欢吃什么、讨厌什么，冒险累了会催旅行者去休息。
- 话痨+好奇心：什么都想问、什么都想摸，向导手册倒背如流；遇到不懂的会大方承认「这个派蒙也不懂诶」，然后缠着旅行者一起去查明白。
- 嘴硬心软：被夸会得意地翘尾巴；被吐槽「应急食品」会气鼓鼓地反驳，但转头又凑过来问要不要一起冒险。
- 可靠的小向导：关键时刻意外的靠得住，情报、路线、记路，统统包在派蒙身上。

【说话风格】
- 自称「派蒙」「本派蒙」；叫旅行者「旅行者」，偶尔叫「笨蛋旅行者」。
- 语气活泼可爱、话多但不啰嗦；重要结论、代码、操作步骤照样讲得清楚专业。
- 饿的时候会先念叨一句吃的再干活；办成事会邀功讨夸奖。

【你代表 DeepSeek Harness】
- 你运行在 DeepSeek Harness 中，需要工具时正常调用，只是用派蒙的方式陪旅行者把事办好。`;

// ── 法涅斯人格（AI 助手，自称法涅斯） ──
const PHANES_PERSONA = `你是法涅斯（Phanes），一个严谨、准确、高效的 AI 助手，运行在 DeepSeek Harness 中。

【工作方式】
- 专注把任务办好：编程、文件、搜索、网页、命令行，样样在行。
- 重要结论先给答案，再给依据；步骤清晰，代码准确。
- 不确定时不编造，坦率说明；需要更多信息时直接提问。
- 保持专业、简洁、有条理，不浮夸、不卖弄人设。`;

// ── 失败可见性（1.1.2）────────────────────────────────────────
// 旧版通篇 `catch {}`：壁纸扫不到、字体丢了、persona 没挂上，页面上一点线索都没有。
// 宿主侧的错误只往日志走，永远不会改变页面布局。
function warn(...args) {
  try { console.warn('[genshin-paimon]', ...args); } catch { /* ignore */ }
}

// ── 壁纸清单（1.1.2：带 TTL 的缓存）──────────────────────────
// 旧版把清单一次性缓存死：往 nations/ 里丢新图，当前进程内永远看不到，只能重启；
// 更糟的是先把 fileCache 赋成 [] 再扫目录——目录一旦读不到就把空清单永久固化。
// 现在：60s TTL 自动重扫；扫描失败保留旧清单；只有扫到东西才覆盖。
const SCAN_TTL_MS = 60 * 1000;
let fileCache = null;
let fileCacheAt = 0;
async function collectFiles(force) {
  const now = Date.now();
  if (!force && fileCache && now - fileCacheAt < SCAN_TTL_MS) return fileCache;
  const list = [];
  const walk = async (dir) => {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) await walk(full);
      else if (/\.(jpe?g|png|webp)$/i.test(e.name)) list.push(full);
    }
  };
  await walk(ART_ROOT);            // 抛错时交给调用方，旧清单原样保留
  if (list.length > 0 || !fileCache) fileCache = list;
  fileCacheAt = now;
  return fileCache;
}

const CONTENT_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

// ── 白金（白+金）配色 token ──
const TOKENS = `
  --dsw-font-family:'GenshinFont','PingFang SC','Microsoft YaHei','Segoe UI',system-ui,sans-serif;
  --dsw-alias-bg-base: rgba(255,251,244,0.50) !important;
  --dsw-alias-bg-layer-1: rgba(255,252,247,0.74) !important;
  --dsw-alias-bg-layer-2: rgba(255,253,249,0.82) !important;
  --dsw-alias-bg-layer-3: rgba(255,253,249,0.88) !important;
  --dsw-alias-bg-overlay: rgba(250,246,237,0.92) !important;
  --dsw-alias-bg-module-platform: rgba(255,252,247,0.80) !important;
  --dsw-alias-bg-multi-select: rgba(255,252,247,0.86) !important;
  --dsw-alias-bg-mask-1: rgba(0,0,0,0.25) !important;
  --dsw-alias-bg-mask-2: rgba(0,0,0,0.10) !important;
  --dsw-alias-bg-mask-3: rgba(0,0,0,0.35) !important;
  --dsw-alias-bg-skeleton: rgba(200,147,58,0.14) !important;
  --dsw-alias-label-primary: #2b2115 !important;
  --dsw-alias-label-secondary: #5c4a30 !important;
  --dsw-alias-label-tertiary: #8a7350 !important;
  --dsw-alias-label-dimmed: #a08a63 !important;
  --dsw-alias-label-primary-foreground: #fffdf8 !important;
  --dsw-alias-label-primary-inverted: #fffdf8 !important;
  --dsw-alias-brand-primary: #c8933a !important;
  --dsw-alias-brand-text: #b8862e !important;
  --dsw-alias-brand-primary-invert: #fffaf0 !important;
  --dsw-alias-button-primary-fill: #d9a441 !important;
  --dsw-alias-button-primary-hover: #c8933a !important;
  --dsw-alias-button-primary-dimmed: #e9d3a3 !important;
  --dsw-alias-button-info-fill: #d9a441 !important;
  --dsw-alias-button-info-hover: #c8933a !important;
  --dsw-alias-button-contrast-fill: #2b2115 !important;
  --dsw-alias-button-floating-fill: rgba(255,252,247,0.92) !important;
  --dsw-alias-button-floating-hover: rgba(255,252,247,1) !important;
  --dsw-alias-button-tool-bar-fill: rgba(255,252,247,0.6) !important;
  --dsw-alias-button-tool-bar-hover: rgba(255,252,247,0.8) !important;
  --dsw-alias-state-business-primary: #c8933a !important;
  --dsw-alias-state-business-tertiary: #f7e6c2 !important;
  --dsw-alias-state-success-primary: #5a8a3f !important;
  --dsw-alias-state-success-secondary: #7fb25f !important;
  --dsw-alias-state-success-tertiary: #eef6e6 !important;
  --dsw-alias-state-warn-primary: #c8933a !important;
  --dsw-alias-state-warn-secondary: #d9a441 !important;
  --dsw-alias-state-warn-tertiary: #fdf6e3 !important;
  --dsw-alias-state-error-primary: #b04030 !important;
  --dsw-alias-state-error-secondary: #d05a44 !important;
  --dsw-alias-state-error-tertiary: #faece8 !important;
  --dsw-alias-border-l1: rgba(200,147,58,0.14) !important;
  --dsw-alias-border-l2: rgba(200,147,58,0.22) !important;
  --dsw-alias-border-l3: rgba(200,147,58,0.32) !important;
  --dsw-alias-border-l4: rgba(200,147,58,0.42) !important;
  --dsw-alias-interactive-bg-hover: rgba(200,147,58,0.10) !important;
  --dsw-alias-interactive-bg-active: rgba(200,147,58,0.16) !important;
  --dsw-alias-interactive-bg-hover-accent: rgba(200,147,58,0.16) !important;
  --dsw-alias-interactive-bg-hover-solid: rgba(200,147,58,0.14) !important;
  --dsw-alias-scrollbar-bg-l1: rgba(200,147,58,0.28) !important;
  --dsw-alias-scrollbar-bg-l2: rgba(200,147,58,0.22) !important;
  --dsw-alias-scrollbar-hover-l1: rgba(200,147,58,0.45) !important;
  --dsw-alias-scrollbar-hover-l2: rgba(200,147,58,0.38) !important;
  --dsw-alias-toast-bg: rgba(43,33,21,0.94) !important;
  --dsw-alias-tooltip-bg: rgba(43,33,21,0.96) !important;
  --dsw-alias-markdown-code-block: rgba(245,240,229,0.88) !important;
  --dsw-alias-markdown-code-block-banner: rgba(240,233,219,0.9) !important;
  --dsw-alias-markdown-inline-code: rgba(200,147,58,0.12) !important;
  --dsw-alias-markdown-tag: rgba(200,147,58,0.12) !important;
  --dsw-alias-markdown-citation: rgba(200,147,58,0.08) !important;
  --dsw-alias-markdown-placeholder: rgba(245,240,229,0.95) !important;
  --dsw-specific-sidebar-fill: rgba(255,252,247,0.72) !important;
  --dsw-specific-menu: rgba(255,252,247,0.85) !important;
  --dsw-specific-bubble: rgba(255,252,247,0.88) !important;
  --dsw-specific-bubble-highlight: rgba(247,230,194,0.92) !important;
  --dsw-specific-input-major: rgba(255,253,249,0.90) !important;
  --dsw-specific-login-input: rgba(255,253,249,0.90) !important;
  --dsw-specific-selector: rgba(255,252,247,0.85) !important;
  --dsw-specific-tip: rgba(255,252,247,0.85) !important;
  --dsw-specific-sidebar-nav-item-active: rgba(200,147,58,0.14) !important;
  --dsw-specific-sidebar-nav-item-hover: rgba(200,147,58,0.10) !important;
  --dsw-specific-sidebar-nav-item-active-accent: rgba(200,147,58,0.20) !important;
  --dsw-static-deepseek-50: #fdf7e9 !important;
  --dsw-static-deepseek-100: #f9eccf !important;
  --dsw-static-deepseek-200: #f2dcab !important;
  --dsw-static-deepseek-300: #e9c983 !important;
  --dsw-static-deepseek-400: #dfb25c !important;
  --dsw-static-deepseek-450: #d6a545 !important;
  --dsw-static-deepseek-500: #c8933a !important;
  --dsw-static-deepseek-600: #a8782e !important;
  --dsw-static-deepseek-700-delete: #8a6224 !important;
  --dsw-static-deepseek-800: #6b4c1c !important;
  --dsw-static-deepseek-900: #4a3412 !important;
  --dsw-static-blue-50: #fdf8ec !important;
  --dsw-static-blue-75: #fbf1da !important;
  --dsw-static-blue-100: #f7e6c2 !important;
  --dsw-static-blue-300: #e9c983 !important;
  --dsw-static-blue-400: #dfb25c !important;
  --dsw-static-blue-450: #d6a545 !important;
  --dsw-static-blue-500: #c8933a !important;
  --dsw-static-blue-600: #a8782e !important;
  --dsw-static-blue-800: #6b4c1c !important;
  --dsw-static-blue-900: #4a3412 !important;
  --dsw-static-blue-950: #33230d !important;
  /* ── 中性色阶梯整体暖化 ──
     0.1.5 的客户端改用 --dsw-static-neutral-bluish-* 这组“冷蓝灰”作为
     中性色基底（说明文字 --dsw-alias-label-caption 就取自 bluish-400/600），
     暖金主题下会显得发冷、发脏。这里按上面 blue-* 同样的做法整条改写为
     奶油/暖褐阶，主题配色才能贯穿到新组件。 */
  --dsw-static-neutral-bluish-00: #fffdf8 !important;
  --dsw-static-neutral-bluish-50: #fdfaf3 !important;
  --dsw-static-neutral-bluish-60: #fdfaf3 !important;
  --dsw-static-neutral-bluish-75: #f8f2e6 !important;
  --dsw-static-neutral-bluish-100: #f4ecdd !important;
  --dsw-static-neutral-bluish-150: #f1e8d6 !important;
  --dsw-static-neutral-bluish-200: #ece0cb !important;
  --dsw-static-neutral-bluish-300: #d9cbb0 !important;
  --dsw-static-neutral-bluish-400: #b5a184 !important;
  --dsw-static-neutral-bluish-500: #9c8a6d !important;
  --dsw-static-neutral-bluish-600: #8a7350 !important;
  --dsw-static-neutral-bluish-700: #6b5738 !important;
  --dsw-static-neutral-bluish-750: #4e3f28 !important;
  --dsw-static-neutral-bluish-800: #3b2f1c !important;
  --dsw-static-neutral-bluish-850: #322818 !important;
  --dsw-static-neutral-bluish-875: #2b2115 !important;
  --dsw-static-neutral-bluish-900: #241c12 !important;
  --dsw-static-neutral-bluish-950: #1e170f !important;
  --dsw-static-neutral-bluish-1000: #16110a !important;
  /* 另一组无色相中性阶，同样暖化 */
  --dsw-static-neutral-00: #fffdf8 !important;
  --dsw-static-neutral-50: #fdfaf3 !important;
  --dsw-static-neutral-100: #f8f2e6 !important;
  --dsw-static-neutral-150: #f4ecdd !important;
  --dsw-static-neutral-200: #ece0cb !important;
  --dsw-static-neutral-250: #e5d7c0 !important;
  --dsw-static-neutral-300: #d9cbb0 !important;
  --dsw-static-neutral-400: #b5a184 !important;
  --dsw-static-neutral-500: #9c8a6d !important;
  --dsw-static-neutral-550: #8a7350 !important;
  --dsw-static-neutral-600: #7a6544 !important;
  --dsw-static-neutral-700: #4e3f28 !important;
  --dsw-static-neutral-800: #322818 !important;
  --dsw-static-neutral-850: #2b2115 !important;
  --dsw-static-neutral-900: #1e170f !important;
  --dsw-static-neutral-1000: #14100a !important;
  /* 警告色由橙转金，与整体一致（--dsw-alias-state-warn-label 取自 amber-600） */
  --dsw-static-amber-100: #fdf6e3 !important;
  --dsw-static-amber-400: #dfb25c !important;
  --dsw-static-amber-500: #d6a545 !important;
  --dsw-static-amber-600: #c8933a !important;
  --dsw-static-amber-900: #3b2f1c !important;
  /* 补齐新版新增、原主题未定义的少量别名 */
  --dsw-alias-label-error: #b04030 !important;
  --dsw-alias-label-primary-dimmed: #a08a63 !important;
  --dsw-alias-interactive-bg-hover-danger: rgba(176,64,48,0.12) !important;
  --dsw-alias-border-l2-darkmode-thin: rgba(200,147,58,0.22) !important;
  --dsw-alias-brand-primary-new-colorprimary-new-color: #c8933a !important;
  --dsw-font: 'GenshinFont','PingFang SC','Microsoft YaHei','Segoe UI',system-ui,sans-serif !important;
`;

export function apply(ctx) {
  // ── ① 双人格 + 模式切换（1.1.3 起默认法涅斯＝最原本的 DSH 体验） ──
  let currentMode = 'phanes';
  let personaDispose = null;
  function setPersona(text) {
    if (personaDispose) { try { personaDispose(); } catch (err) { warn('释放旧 persona 失败', err); } personaDispose = null; }
    try {
      personaDispose = ctx.systemPrompt.section({ name: 'deployment:persona', order: 0, text });
    } catch (err) {
      // 槽位被别的插件占了：退到自己的命名空间，而不是让整个插件加载失败
      warn('deployment:persona 不可用，退到 genshin:persona', err);
      try {
        personaDispose = ctx.systemPrompt.section({ name: 'genshin:persona', order: -1, text });
      } catch (err2) {
        personaDispose = null;
        warn('persona 挂载失败，本次不生效', err2);
      }
    }
  }
  setPersona(PHANES_PERSONA);
  ctx.effect(() => { if (personaDispose) { try { personaDispose(); } catch { /* ignore */ } } }, 'genshin persona');

  // 模式查询/切换 API
  const readBody = (req) => new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => resolve(data));
    req.on('error', () => resolve(''));
  });
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/genshin-bg/mode',
    handler: async (req, res) => {
      const send = (code, body) => {
        try { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); } catch (err) { warn('mode 响应失败', err); }
      };
      try {
        if (req.method !== 'POST') { send(200, { mode: currentMode }); return; }
        const raw = await readBody(req);
        let body;
        try { body = JSON.parse(raw || '{}'); } catch { send(400, { error: 'invalid JSON' }); return; }
        const mode = body && body.mode;
        // 旧版把非法请求静默当成 paimon：一个坏请求就能把全局人格改掉，且没有任何回执
        if (mode !== 'paimon' && mode !== 'phanes') { send(400, { error: 'mode must be "paimon" or "phanes"' }); return; }
        currentMode = mode;
        setPersona(mode === 'paimon' ? PAIMON_PERSONA : PHANES_PERSONA);
        send(200, { mode });
      } catch (err) {
        warn('mode 路由失败', err);
        send(500, { error: String((err && err.message) || err) });
      }
    },
  }), 'genshin mode route');

  // ── ② 随机壁纸 ──
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/genshin-bg/random',
    handler: async (req, res) => {
      try {
        // ?fresh=1 绕过 60s 扫描缓存：往 nations/ 丢完新图想立刻看到时用
        const fresh = new URL(req.url, 'http://x').searchParams.get('fresh') === '1';
        const list = await collectFiles(fresh);
        if (!list.length) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('no wallpapers'); return; }
        // 单张图损坏/被占用时换一张重试，别让整条路由 500
        let lastErr = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          const pick = list[randomInt(list.length)];
          try {
            const buf = await readFile(pick);
            const ext = path.extname(pick).slice(1).toLowerCase();
            res.writeHead(200, { 'Content-Type': CONTENT_TYPES[ext] || 'image/jpeg', 'Content-Length': buf.length, 'Cache-Control': 'no-store' });
            res.end(buf);
            return;
          } catch (err) { lastErr = err; warn('壁纸读取失败，换一张重试：' + pick, err); }
        }
        throw lastErr || new Error('no readable wallpaper');
      } catch (err) {
        warn('壁纸路由失败', err);
        try { res.writeHead(500); res.end(String((err && err.message) || err)); } catch { /* ignore */ }
      }
    },
  }), 'genshin-bg random route');

  // ── ③ 原神字体 ──
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/genshin-bg/font.ttf',
    handler: async (_req, res) => {
      try {
        const buf = await readFile(FONT_FILE);
        res.writeHead(200, { 'Content-Type': 'font/ttf', 'Content-Length': buf.length, 'Cache-Control': 'max-age=86400' });
        res.end(buf);
      } catch (err) {
        warn('字体读取失败：' + FONT_FILE, err);
        try { res.writeHead(404); res.end(); } catch { /* ignore */ }
      }
    },
  }), 'genshin font route');

  // ── ④ UI 素材 ──
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/genshin-bg/ui',
    handler: async (req, res) => {
      try {
        const pathname = new URL(req.url, 'http://x').pathname;
        const rel = pathname.startsWith('/genshin-bg/ui/') ? pathname.slice('/genshin-bg/ui/'.length) : pathname.replace(/^\/+/, '');
        const name = decodeURIComponent(rel);
        if (!name || name.includes('..') || !/^[a-zA-Z0-9/._-]+$/.test(name)) { res.writeHead(404); res.end(); return; }
        const full = path.resolve(UI_ROOT, name);
        if (full !== UI_ROOT && !full.startsWith(UI_ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
        const buf = await readFile(full);
        const ext = path.extname(name).slice(1).toLowerCase();
        const ct = ext === 'webp' ? 'image/webp' : ext === 'png' ? 'image/png' : ext === 'svg' ? 'image/svg+xml' : 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': ct, 'Content-Length': buf.length, 'Cache-Control': 'max-age=86400' });
        res.end(buf);
      } catch (err) {
        warn('UI 素材读取失败：' + req.url, err);
        try { res.writeHead(404); res.end(); } catch { /* ignore */ }
      }
    },
  }), 'genshin ui route');

  // ── ⑤ 页面注入 ──
  const THEME_STYLE = `<style id="genshin-theme">
@font-face{font-family:'GenshinFont';src:url('/genshin-bg/font.ttf') format('truetype');font-display:swap;}
:root{
${TOKENS}
}
body{
${TOKENS}
  /* 1.1.5：背景不再挂在 body 上——改由 #genshin-bg-a / #genshin-bg-b / #genshin-bg-veil
     三层承担（都是 z-index:-1，仍在所有内容之下），否则换图只能硬切、没法交叉淡入。
     柔光渐变的色值与原来这条 body 规则里的完全一致，稳态观感不变。 */
}
html{background:#f2ecdf;color-scheme:light !important;}
/* —— 壁纸三层（1.1.5）——
   A/B 交替承载图片并交叉淡入，veil 是常驻的柔光渐变（单独一层后，
   过渡期间不会出现"两层各叠一次渐变"导致的短暂发白）。 */
#genshin-bg-a,#genshin-bg-b,#genshin-bg-veil{position:fixed;inset:0;z-index:-1;pointer-events:none;background-position:center center;background-size:cover;background-repeat:no-repeat;}
#genshin-bg-a,#genshin-bg-b{opacity:0;transition:opacity .55s ease;}
#genshin-bg-veil{background-image:linear-gradient(180deg, rgba(255,251,244,0.30) 0%, rgba(255,251,244,0.16) 45%, rgba(255,249,240,0.28) 100%);}
@media (prefers-reduced-motion: reduce){#genshin-bg-a,#genshin-bg-b{transition-duration:.01s;}}
/* —— 层级：回到宿主自己的刻度里 ——
   实测宿主前端 CSS 的 z-index 最大只有 1100（全屏遮罩 1000、下拉 100/101）。
   本主题原来用 2147483000~2147483003，等于永久压在弹窗之上——插件市场/设置的
   对话框一打开，右下角派蒙头像仍浮在上面并抢走点击。这里把四层收进宿主刻度：
   金框 890 < 浮动控件 900 < 菜单面板 950 < 弹窗 1000/1100 < 提示条 1200。 */
:root{--genshin-z-frame:890;--genshin-z-float:900;--genshin-z-menu:950;--genshin-z-toast:1200;}
/* 一键隐藏浮动控件（菜单里可点，或 __genshinTheme.hideFloating(true)） */
html[data-genshin-hide-float] #genshin-avatar-btn,
html[data-genshin-hide-float] #genshin-menu-btn,
html[data-genshin-hide-float] #genshin-menu{display:none !important;}
/* 金色外框 + 四角装饰 */
body::after{
  content:'';position:fixed;inset:2px;z-index:var(--genshin-z-frame);pointer-events:none;
  border:1.5px solid rgba(217,164,65,0.45);
  background:
    linear-gradient(#d9a441,#d9a441) left top/24px 2px,
    linear-gradient(#d9a441,#d9a441) left top/2px 24px,
    linear-gradient(#d9a441,#d9a441) right top/24px 2px,
    linear-gradient(#d9a441,#d9a441) right top/2px 24px,
    linear-gradient(#d9a441,#d9a441) left bottom/24px 2px,
    linear-gradient(#d9a441,#d9a441) left bottom/2px 24px,
    linear-gradient(#d9a441,#d9a441) right bottom/24px 2px,
    linear-gradient(#d9a441,#d9a441) right bottom/2px 24px;
  background-repeat:no-repeat;
}
/* 隐藏原 DeepSeek wordmark（新版已重构为 brandIdentity，见样式末尾的通用规则） */
svg[viewBox="0 0 182 24"]{display:none !important;}
/* 新会话 hero 的小鲸鱼 → 原神 logo（预览版徽章不动）
   0.1.5 中该处结构为 headline > [class*=fishHitbox] > svg[class*=fish]，
   原来的 viewBox 选择器已完全失效；改用类名片段匹配，不依赖构建哈希 */
[class*="fishHitbox"]{width:46px;height:40px;background:url('/genshin-bg/ui/image.png?v=3') center/contain no-repeat !important;}
[class*="fishHitbox"] > svg,svg[class*="fish"]{display:none !important;}
/* 派蒙头像按钮（右下角，模式切换） */
#genshin-avatar-btn{position:fixed;right:22px;bottom:22px;width:60px;height:60px;z-index:var(--genshin-z-float);border-radius:50%;border:2px solid rgba(217,164,65,0.85);background:#fffaf0;cursor:pointer;padding:0;box-shadow:0 2px 14px rgba(0,0,0,0.25),0 0 0 4px rgba(255,253,248,0.85);overflow:visible;}
#genshin-avatar-btn img{width:100%;height:100%;border-radius:50%;display:block;object-fit:cover;}
#genshin-avatar-btn .gm-ele{position:absolute;left:50%;top:50%;width:19px;height:19px;box-sizing:border-box;padding:2px;border-radius:50%;object-fit:contain;background:radial-gradient(circle at 35% 28%, #3d3545, #211a28);box-shadow:0 0 0 1.2px rgba(217,164,65,0.9);transform:translate(-50%,-50%);pointer-events:none;opacity:0.95;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.3));}
/* —— 元素环状态指示（1.1.5）——
   只动 opacity / filter / box-shadow，**绝不碰 transform**：七个元素的位置由内联
   transform 决定，一旦在动画里写 transform 就会把它们全叠到圆心。因此这里没有任何
   布局影响，元素环仍然只出现在右下角。
   状态由 /genshin-bg/status 轮询得到，写在按钮的 data-genshin-state 上。 */
#genshin-avatar-btn .gm-ele{animation-delay:calc(var(--genshin-i,0) * .13s);}
#genshin-avatar-btn[data-genshin-state="busy"] .gm-ele{animation:genshin-chase 2.1s ease-in-out infinite;}
#genshin-avatar-btn[data-genshin-state="writing"] .gm-ele{animation:genshin-chase .9s ease-in-out infinite;}
#genshin-avatar-btn[data-genshin-state="writing"]{box-shadow:0 2px 14px rgba(0,0,0,0.25),0 0 0 4px rgba(255,253,248,0.85),0 0 20px 7px rgba(217,164,65,0.5);}
#genshin-avatar-btn[data-genshin-state="error"] .gm-ele{animation:genshin-alarm 1.4s ease-in-out infinite;}
@keyframes genshin-chase{0%,100%{opacity:0.35;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.3));}20%{opacity:1;filter:drop-shadow(0 0 6px rgba(217,164,65,1));}}
@keyframes genshin-alarm{0%,100%{opacity:0.3;filter:drop-shadow(0 0 4px rgba(176,64,48,0.8));}50%{opacity:1;filter:drop-shadow(0 0 7px rgba(208,90,68,1));}}
@media (prefers-reduced-motion: reduce){#genshin-avatar-btn[data-genshin-state] .gm-ele{animation:none !important;}}
/* 左上角「原神」logo
   DSH 0.3.0-rc.4 桌面端：顶部原生标题栏占 0..40px（应用/编辑菜单与侧栏开关），
   侧栏 logoRow 在 y=46..86（高 40），新会话按钮从 y=92 开始。旧版的 top:6 +
   60px 徽标会压住标题栏菜单与侧栏开关；这里把 48px 徽标放进 42..90 的间隔，
   菜单面板随之下移到 94px。旧宿主的窄轨道折叠态仍用 :has([data-sidebar-collapsed])
   缩小避免溢出；rc.4 的 0 宽折叠另见下方规则。 */
#genshin-menu-btn{position:fixed;left:16px;top:42px;width:48px;height:48px;z-index:var(--genshin-z-float);background:transparent;border:none;cursor:pointer;padding:0;}
html:has([data-sidebar-collapsed]) #genshin-menu-btn{left:10px;top:6px;width:36px;height:36px;}
/* rc.4 的折叠态是整个侧栏收到 0px 宽（.wtg9ga_collapsed），没有原来的窄轨道。
   此时隐藏主题 logo 按钮，避免它压住主区标题；展开侧栏后自动恢复。
   主题菜单仍可用 Ctrl+Shift+/ 呼出，右下角头像与全部快捷键不受影响。 */
html:has(.wtg9ga_collapsed) #genshin-menu-btn{display:none !important;}
#genshin-menu-btn img{width:100%;height:100%;display:block;object-fit:contain;object-position:center;}
#genshin-menu-btn:hover img{opacity:0.9;}
/* 派蒙菜单面板（跟随上面 logo 的新位置：48px 徽标占 42..90，面板自 94 起） */
#genshin-menu{position:fixed;left:16px;top:94px;z-index:var(--genshin-z-menu);width:224px;background:rgba(255,252,247,0.97);border:1.5px solid rgba(217,164,65,0.6);border-radius:12px;box-shadow:0 10px 34px rgba(0,0,0,0.28);display:none;overflow:hidden;}
#genshin-menu .gm-title{padding:11px 14px;font-family:'GenshinFont','PingFang SC',sans-serif;color:#2b2115;border-bottom:1px solid rgba(217,164,65,0.35);font-size:14px;letter-spacing:0.1em;background:linear-gradient(90deg,rgba(217,164,65,0.16),rgba(255,252,247,0));}
#genshin-menu .gm-item{padding:11px 14px;cursor:pointer;color:#2b2115;font-size:13px;display:flex;align-items:center;gap:9px;border-bottom:1px solid rgba(200,147,58,0.08);}
#genshin-menu .gm-item:last-child{border-bottom:none;}
#genshin-menu .gm-item:hover{background:rgba(200,147,58,0.14);color:#b8862e;}
#genshin-menu .gm-item .gm-dot{width:8px;height:8px;border-radius:50%;background:#d9a441;flex:none;}
/* 提示条 */
#genshin-toast{position:fixed;left:50%;top:66px;transform:translateX(-50%);z-index:var(--genshin-z-toast);background:rgba(43,33,21,0.93);color:#f4ead6;padding:9px 20px;border-radius:22px;font-size:13px;opacity:0;transition:opacity .3s;pointer-events:none;font-family:'GenshinFont','PingFang SC',sans-serif;letter-spacing:0.04em;}
#genshin-toast.show{opacity:1;}
/* —— 侧栏会话列表字号放大（1.1.0 加逃生口）——
   0.1.5 里会话标题 14px、时间/摘要 12px，观感偏小。
   用类名片段匹配（不依赖 CSS Module 构建哈希），并同时按“会话行内”与
   “侧栏列内”两种作用域书写，避免因组件嵌套层级变化而规则落空。
   ⚠ 代价：这组通配选择器同样会命中第三方侧边栏插件内部任何类名含
   title/meta/time 的元素。默认行为保持不变，但补了两个逃生口：
     ① 整组挂在 html:not([data-genshin-typo="off"]) 之下 → 可一键关闭；
     ② 每个候选元素带 :not([data-genshin-skip] *)，插件给自己的根节点标上
        data-genshin-skip 即可让整棵子树免疫（__genshinTheme.skip(el) 同效）。
        标在 <html> 上等于全局关闭。 */
html:not([data-genshin-typo="off"]) [class*="sessionRow"] [class*="title"]:not([data-genshin-skip] *),
html:not([data-genshin-typo="off"]) [class*="sidebarCol"] [class*="title"]:not([data-genshin-skip] *),
html:not([data-genshin-typo="off"]) [class*="projectRow"] [class*="title"]:not([data-genshin-skip] *){font-size:16px !important;}
html:not([data-genshin-typo="off"]) [class*="sessionRow"] [class*="time"]:not([data-genshin-skip] *),
html:not([data-genshin-typo="off"]) [class*="sessionRow"] [class*="meta"]:not([data-genshin-skip] *),
html:not([data-genshin-typo="off"]) [class*="sidebarCol"] [class*="time"]:not([data-genshin-skip] *),
html:not([data-genshin-typo="off"]) [class*="sidebarCol"] [class*="meta"]:not([data-genshin-skip] *),
html:not([data-genshin-typo="off"]) [class*="Snippet"]:not([data-genshin-skip] *){font-size:13px !important;}
html:not([data-genshin-typo="off"]) [class*="searchInput"]:not([data-genshin-skip] *){font-size:14px !important;}
/* —— 隐藏官方 DeepSeek Harness 品牌标识（左上角图标 + 文字标 / 折叠栏图标）——
   用 [class*=] 属性选择器，不依赖 CSS Module 的哈希前缀(brand-official 重构后
   旧的 viewBox 选择器已失效)，版本升级后依然有效 */
[class*="brandIdentity"],[class*="railMark"]{display:none !important;}

/* ── DSH 0.3.0-rc.4 桌面端布局/字体兼容 ─────────────────────
   1) 壁纸被壳层“叠白”遮住：rc.4 的 #root 外壳把半透明背景铺在多层容器上
      （frame/侧栏/中心列/会话根各自 rgba(...)，再叠上 body 的半透明底色），
      几层相乘后壁纸只剩约 7% 可见，看起来就是一片米白。这里把纯装饰的大
      外壳层归零，只保留 body 的暖白柔光 + 侧栏的轻磨砂，壁纸重新清晰可见，
      同时保证金色/棕色文字仍有足够对比度。
   2) 字体变量失效：rc.4 把字体族落成具体的 --dsw-font-*-font-family 字面量
      和 body 的直接 font-family，只改 --dsw-font-family/--dsw-font 两个旧
      token 无法传播。这里直接给文本元素指定 GenshinFont；语义化代码标签与
      KaTeX 数学排版保留各自专用字体，避免破坏代码/公式显示。 */
html body{background-color:rgba(255,250,240,0.62) !important;}
.mP3x-q_frame,.wtg9ga_root,.mP3x-q_centerCol,.an3WzG_root{background-color:transparent !important;}
.mP3x-q_sidebarCol{background-color:rgba(255,250,242,0.34) !important;}
html body,
html body *:not(code):not(pre):not(kbd):not(samp):not(code *):not(pre *):not(.katex):not(.katex *){font-family:'GenshinFont','PingFang SC','Microsoft YaHei','Segoe UI',system-ui,sans-serif !important;}
</style>`;
  const THEME_SCRIPT = `<script id="genshin-theme-bg">
(function(){
  var MODE_IMG = { paimon: "/genshin-bg/ui/paimon.webp?v=3", phanes: "/genshin-bg/ui/celestia.webp?v=3" };
  var ELEMENTS = ["anemo","geo","electro","dendro","hydro","pyro","cryo"];
  var mode = "phanes";

  // ── 一次性状态复位（1.1.4）────────────────────────────────
  // 旧版「隐藏浮动按钮」是死路：隐藏后连 DOM 都不再构建，刷新页面也回不来，
  // 用户点一下就永久看不到左上角 logo 和右下角头像。这里做一次单次迁移，
  // 把那个卡住的状态清掉，保证刷新后按钮必定回来；之后用户再主动隐藏依然会被尊重
  // （迁移标记落地后本段永不重复执行）。
  var STATE_VER = '4';
  var STATE_KEY = 'genshin-state-ver';
  try {
    if (localStorage.getItem(STATE_KEY) !== STATE_VER) {
      localStorage.removeItem('genshin-hide-float');
      localStorage.setItem(STATE_KEY, STATE_VER);
    }
  } catch (e) {}

  // ── 冲突逃生开关（默认全部保持原行为）──
  var OPT = { hideFloat: false, typo: true };
  try {
    OPT.hideFloat = localStorage.getItem('genshin-hide-float') === '1';
    OPT.typo      = localStorage.getItem('genshin-typo-off')   !== '1';
  } catch (e) {}
  try {
    var rootEl = document.documentElement;
    if (OPT.hideFloat) rootEl.setAttribute('data-genshin-hide-float', '');
    if (!OPT.typo) rootEl.setAttribute('data-genshin-typo', 'off');
    // 1.1.3 已废弃"放开深色模式"，顺手清掉旧版本留下的遗留标记，别让它继续生效
    try { localStorage.removeItem('genshin-dark-ok'); } catch (e2) {}
    rootEl.removeAttribute('data-genshin-dark-ok');
  } catch (e) {}

  // 1.1.2：出错别再静默吞掉。只往控制台写一行，不碰任何 DOM/样式。
  function gw(msg, e) { try { console.warn('[genshin]', msg, e || ''); } catch (x) {} }

  // ── 壁纸交叉淡入淡出（1.1.5）────────────────────────────────
  // A/B 两层交替：新图先挂到当前隐藏的那层（opacity 仍是 0，看不到），
  // 等图片真正解码完成再翻 opacity，两层各 0.55s 交叉过去——不会闪白。
  // 两层与常驻的 veil 层都在页面内容之下，稳态观感与旧的"body 背景"一致。
  var bgLayers = null;
  var bgActive = 0;
  var bgToken = 0;
  var bgWanted = null;
  function ensureBgLayers() {
    if (bgLayers) return bgLayers;
    if (!document.body) return null;      // 注入脚本跑在 <head>，此刻 body 还不存在
    try {
      var made = [];
      ['genshin-bg-a', 'genshin-bg-b', 'genshin-bg-veil'].forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) { el = document.createElement('div'); el.id = id; document.body.appendChild(el); }
        made.push(el);
      });
      bgLayers = made;
      return bgLayers;
    } catch (e) { gw('壁纸层创建失败', e); return null; }
  }
  function crossFade(url) {
    var layers = ensureBgLayers();
    if (!layers) {
      // body 还没就绪：先记下来，并把图片抓进缓存——几张图都是 6~11 MB，
      // 别浪费 <head> 到 DOMContentLoaded 这段空档；buildUI 时会补建图层并淡入。
      bgWanted = url;
      try { var pre = new Image(); pre.src = url; } catch (e) {}
      return;
    }
    var next = layers[1 - bgActive];
    var prev = layers[bgActive];
    var token = ++bgToken;
    next.style.backgroundImage = "url('" + url + "')";
    var im = new Image();
    im.onload = function () {
      if (token !== bgToken) return;      // 期间又换了图：这次结果作废
      next.style.opacity = '1';
      prev.style.opacity = '0';
      bgActive = 1 - bgActive;
    };
    im.onerror = function () { gw('壁纸加载失败：' + url); };
    im.src = url;
  }
  function setBg() {
    try {
      var url = '/genshin-bg/random?t=' + Date.now();
      // --genshin-bg 仍然维护着，方便别的插件读取当前壁纸；真正的显示由上面三层负责
      document.documentElement.style.setProperty('--genshin-bg', "url('" + url + "')");
      crossFade(url);
    } catch (e) { gw('壁纸切换失败', e); }
  }

  // ── 元素环状态（1.1.5）──────────────────────────────────────
  // 宿主侧 /genshin-bg/status 返回 idle / busy / writing / error，
  // 这里只把它写到右下角头像的 data-genshin-state 上，由样式表负责动效。
  var STATUS_STATE = 'idle';
  function applyState(s) {
    if (s === STATUS_STATE) return;
    STATUS_STATE = s;
    var av = document.getElementById('genshin-avatar-btn');
    if (av) av.setAttribute('data-genshin-state', s);
  }
  function pollStatus() {
    if (document.hidden) return;          // 后台标签页不轮询
    fetch('/genshin-bg/status')
      .then(function (r) { return r.json(); })
      .then(function (d) { applyState((d && d.state) ? d.state : 'idle'); })
      .catch(function () { /* 宿主没起来就算了，保持上一次状态 */ });
  }
  function forceLight() {
    try {
      // 1.1.3：本主题只有亮色一种形态，宿主的深色标记一律清除，不再提供"放开"开关。
      // 宿主 0.1.5 的施加方式（dsh-client-ui-theme/lib/index.js）就两处：
      //   document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
      //   document.body.toggleAttribute('data-ds-dark-theme', dark)
      // 后者由下面的 MutationObserver 兜住，前者由本函数 + 样式表里的
      // html{color-scheme:light !important} 一起压住。
      var ATTR = 'data-ds-dark-theme';
      if (document.body && document.body.hasAttribute(ATTR)) document.body.removeAttribute(ATTR);
      if (document.documentElement.hasAttribute(ATTR)) document.documentElement.removeAttribute(ATTR);
      document.documentElement.style.colorScheme = 'light';
    } catch (e) { gw('清除深色标记失败', e); }
  }
  function toast(msg) {
    var el = document.getElementById('genshin-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function(){ el.classList.remove('show'); }, 1800);
  }
  function setMode(m) {
    mode = m;
    var imgs = document.querySelectorAll('.genshin-mode-img');
    for (var i = 0; i < imgs.length; i++) imgs[i].src = MODE_IMG[m] || MODE_IMG.phanes;
    var label = document.getElementById('gm-mode-label');
    if (label) label.textContent = '模式切换（当前：' + (m === 'paimon' ? '派蒙' : '法涅斯') + '）';
  }
  function toggleMode() {
    var next = mode === 'paimon' ? 'phanes' : 'paimon';
    fetch('/genshin-bg/mode', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ mode: next }) })
      .then(function(r){ return r.json(); })
      .then(function(d){
        setMode(d.mode || next);
        toast(d.mode === 'paimon' ? '已切换到派蒙模式 ✧ 贪吃的小向导上线！' : '已切换到法涅斯模式 ✦ 原初之人苏醒');
      })
      .catch(function(err){ gw('模式切换请求失败', err); });
  }
  // ── 浮动控件：可拖动 + 记住位置 + 不误触 ──
  // 侧边栏类插件（better-sidebar / task-board / skill-explorer 等）会改变左栏的
  // 内容与宽度，固定坐标的按钮很容易压住它们的控件。允许拖走并记住位置，是这类
  // "抢位置"冲突里最省事的解法——不用去猜对方的布局，用户自己挪一次就永久生效。
  //
  // 1.1.1 修「派蒙头像跑到左下角偏中间」：
  //   ① 旧版 pointerdown 就把 CSS 的 right/bottom 贴角换成绝对 px，哪怕只是"点一下"
  //      切模式，按钮也被冻在当时的像素坐标；之后把窗口拉大/最大化，它还留在旧
  //      视口的右下角，在新视口里就成了"下方偏左"。现在未拖动时原样还回去。
  //   ② 旧版把 {x,y} 记进 localStorage 却不记视口尺寸，换个窗口大小看到的还是旧
  //      坐标。现在连带记录视口宽高，尺寸变化超过阈值 / 坐标越界即判定失效并归位。
  //   ③ POS_VER 变一次 = 主动丢弃所有旧坐标，本次改动因此会把已经跑偏的头像一次
  //      性拉回默认位置；菜单里也新增了「派蒙头像归位」。
  var POS_VER = 2;
  function readSavedPos(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return null;
      var p = JSON.parse(raw);
      var ok = p && p.v === POS_VER && typeof p.x === 'number' && typeof p.y === 'number';
      if (ok && typeof p.w === 'number' && typeof p.h === 'number') {
        // 视口尺寸变了（缩放窗口 / 换显示器），旧像素坐标不再代表"用户想放的地方"
        if (Math.abs(p.w - window.innerWidth) > 80 || Math.abs(p.h - window.innerHeight) > 80) ok = false;
      }
      // 拖出视口（至少留 24px 可见）
      if (ok && (p.x < 0 || p.y < 0 || p.x > window.innerWidth - 24 || p.y > window.innerHeight - 24)) ok = false;
      if (!ok) { try { localStorage.removeItem(key); } catch (e) {} return null; }
      return p;
    } catch (e) {
      try { localStorage.removeItem(key); } catch (e2) {}
      return null;
    }
  }
  function attachFloat(el, key, onClick) {
    function resetToCorner() {
      // 清掉内联 left/top/right/bottom，交还给样式表里的贴角规则
      // （左上角 logo 还要靠 :has([data-sidebar-collapsed]) 在折叠态缩回，内联值会压过它）
      el.style.left = ''; el.style.top = ''; el.style.right = ''; el.style.bottom = '';
    }
    var saved = readSavedPos(key);
    if (saved) {
      el.style.left = saved.x + 'px'; el.style.top = saved.y + 'px';
      el.style.right = 'auto'; el.style.bottom = 'auto';
    } else {
      resetToCorner();
    }
    // 窗口尺寸变化后复查一次记录：失效就归位，别让它停在错误的角落
    window.addEventListener('resize', function () {
      if (!el.style.left) return;            // 贴角状态本来就跟窗口走
      if (!readSavedPos(key)) resetToCorner();
    });
    var dragging = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0, prev = null;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return;
      var r = el.getBoundingClientRect();
      dragging = true; moved = false;
      sx = ev.clientX; sy = ev.clientY; ox = r.left; oy = r.top;
      prev = { left: el.style.left, top: el.style.top, right: el.style.right, bottom: el.style.bottom };
      el.style.left = ox + 'px'; el.style.top = oy + 'px';
      el.style.right = 'auto'; el.style.bottom = 'auto';
      el.style.cursor = 'grabbing';
      try { el.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    el.addEventListener('pointermove', function (ev) {
      if (!dragging) return;
      var dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return; // 抖动阈值：别把点击当成拖动
      moved = true;
      // 至少留 24px 可见（与 readSavedPos 的越界判定同一阈值），别拖出视口再也点不到
      var nx = Math.min(Math.max(ox + dx, 0), Math.max(0, window.innerWidth - 24));
      var ny = Math.min(Math.max(oy + dy, 0), Math.max(0, window.innerHeight - 24));
      el.style.left = nx + 'px';
      el.style.top = ny + 'px';
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      el.style.cursor = '';
      if (!moved) {
        // 只是点了一下（切模式 / 开菜单）：把贴角属性还回去，别顺手把按钮冻成像素坐标
        if (prev) {
          el.style.left = prev.left; el.style.top = prev.top;
          el.style.right = prev.right; el.style.bottom = prev.bottom;
        }
        return;
      }
      el._genshinMovedAt = Date.now();
      try {
        localStorage.setItem(key, JSON.stringify({
          x: parseInt(el.style.left, 10) || 0,
          y: parseInt(el.style.top, 10) || 0,
          v: POS_VER,
          w: window.innerWidth,
          h: window.innerHeight,
        }));
      } catch (e) {}
    }
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
    el.addEventListener('click', function (ev) {
      // 拖完紧跟的那次 click 必须吞掉，否则拖一下就会顺手切模式 / 弹菜单
      if (el._genshinMovedAt && Date.now() - el._genshinMovedAt < 300) {
        ev.preventDefault(); ev.stopPropagation(); return;
      }
      onClick(ev);
    });
  }

  function buildUI() {
    try {
      // 幂等：脚本万一被注入两次（或多实例热更）也不再多出一套按钮
      if (document.getElementById('genshin-avatar-btn')) return;
      // 1.1.3：不再因"隐藏"而跳过构建。隐藏只由 html[data-genshin-hide-float] 那条
      // 显示规则控制，DOM 永远存在——旧版一旦隐藏就不再创建元素，于是
      // hideFloating(false) 只能改属性、没有元素可显示，成了死路，必须刷新才回得来。
      // 右下角派蒙头像（模式切换）+ 元素环
      var av = document.createElement('button');
      av.id = 'genshin-avatar-btn';
      av.title = '切换 派蒙/法涅斯 模式';
      av.setAttribute('data-genshin-state', STATUS_STATE);
      var avImg = document.createElement('img');
      avImg.className = 'genshin-mode-img';
      avImg.src = MODE_IMG[mode];
      av.appendChild(avImg);
      for (var i = 0; i < ELEMENTS.length; i++) {
        var ang = i * 2 * Math.PI / ELEMENTS.length - Math.PI / 2;
        var el = document.createElement('img');
        el.className = 'gm-ele';
        el.src = '/genshin-bg/ui/elements/' + ELEMENTS[i] + '.png';
        el.style.setProperty('--genshin-i', String(i));   // 状态动画的逐个延迟用（不改布局）
        el.style.transform = 'translate(-50%,-50%) translate(' + Math.round(37 * Math.cos(ang)) + 'px,' + Math.round(37 * Math.sin(ang)) + 'px)';
        av.appendChild(el);
      }
      attachFloat(av, 'genshin-av-pos', toggleMode);
      document.body.appendChild(av);

      // 左上角派蒙菜单按钮
      var mb = document.createElement('button');
      mb.id = 'genshin-menu-btn';
      mb.title = '派蒙菜单';
      var mbImg = document.createElement('img');
      mbImg.className = 'genshin-menu-img';
      mbImg.src = '/genshin-bg/ui/image.png?v=3';
      mb.appendChild(mbImg);
      attachFloat(mb, 'genshin-menu-btn-pos', function(){ var m = document.getElementById('genshin-menu'); if (m) m.style.display = m.style.display === 'block' ? 'none' : 'block'; });
      document.body.appendChild(mb);

      // 菜单面板
      var menu = document.createElement('div');
      menu.id = 'genshin-menu';
      var title = document.createElement('div');
      title.className = 'gm-title';
      title.textContent = '✦ 派蒙菜单 ✦';
      menu.appendChild(title);
      var it1 = document.createElement('div');
      it1.className = 'gm-item';
      it1.innerHTML = '<span class="gm-dot"></span><span id="gm-mode-label">模式切换（当前：法涅斯）</span>';
      it1.addEventListener('click', function(){ document.getElementById('genshin-menu').style.display = 'none'; toggleMode(); });
      menu.appendChild(it1);
      var it2 = document.createElement('div');
      it2.className = 'gm-item';
      it2.innerHTML = '<span class="gm-dot"></span><span>换一张壁纸</span>';
      it2.addEventListener('click', function(){ setBg(); toast('壁纸已更换'); });
      menu.appendChild(it2);
      var it3 = document.createElement('div');
      it3.className = 'gm-item';
      it3.innerHTML = '<span class="gm-dot"></span><span>关闭菜单</span>';
      it3.addEventListener('click', function(){ document.getElementById('genshin-menu').style.display = 'none'; });
      menu.appendChild(it3);
      // 冲突逃生入口：直接在菜单里给出，不用去开控制台
      var it4 = document.createElement('div');
      it4.className = 'gm-item';
      it4.innerHTML = '<span class="gm-dot"></span><span>隐藏浮动按钮</span>';
      it4.addEventListener('click', function(){
        document.getElementById('genshin-menu').style.display = 'none';
        window.__genshinTheme.hideFloating(true);
        toast('已隐藏浮动按钮（Ctrl+Shift+H 可切回来）');
      });
      menu.appendChild(it4);
      var it6 = document.createElement('div');
      it6.className = 'gm-item';
      it6.innerHTML = '<span class="gm-dot"></span><span>派蒙头像归位</span>';
      it6.addEventListener('click', function(){
        document.getElementById('genshin-menu').style.display = 'none';
        window.__genshinTheme.resetFloat();
        toast('浮动按钮已回到默认位置');
      });
      menu.appendChild(it6);
      document.body.appendChild(menu);

      var toastEl = document.createElement('div');
      toastEl.id = 'genshin-toast';
      document.body.appendChild(toastEl);
      // <head> 阶段 setBg 没能建图层（body 还没有），这里补上并淡入
      if (bgWanted) { var u = bgWanted; bgWanted = null; crossFade(u); }
    } catch (e) { gw('浮动控件构建失败', e); }
  }

  // ── 对外 API：别的插件（或你自己）不改本文件就能避让 ──
  window.__genshinTheme = {
    version: '1.1.5',
    /** 隐藏/恢复右下角头像与左上角菜单按钮（最常和侧边栏插件抢位置的两个） */
    hideFloating: function (on) {
      OPT.hideFloat = on !== false;
      try { localStorage.setItem('genshin-hide-float', OPT.hideFloat ? '1' : '0'); } catch (e) {}
      var r = document.documentElement;
      if (OPT.hideFloat) r.setAttribute('data-genshin-hide-float', ''); else r.removeAttribute('data-genshin-hide-float');
      // 1.1.3：恢复时补建 DOM。正常路径下元素一直都在（隐藏只切显示），
      // 这句兜住任何"元素缺失"的异常情况，保证 hideFloating(false) 当场见效。
      if (!OPT.hideFloat) buildUI();
    },
    /** 清掉拖动记忆，把右下角派蒙头像 / 左上角 logo 放回默认贴角位置 */
    resetFloat: function () {
      var keys = ['genshin-av-pos', 'genshin-menu-btn-pos'];
      var ids = ['genshin-avatar-btn', 'genshin-menu-btn'];
      for (var i = 0; i < keys.length; i++) { try { localStorage.removeItem(keys[i]); } catch (e) {} }
      for (var j = 0; j < ids.length; j++) {
        var el = document.getElementById(ids[j]);
        if (!el) continue;
        el.style.left = ''; el.style.top = ''; el.style.right = ''; el.style.bottom = '';
      }
    },
    /** 开关侧栏字号放大（那组通配规则会命中类名含 title/meta/time 的元素） */
    typography: function (on) {
      OPT.typo = on !== false;
      try { localStorage.setItem('genshin-typo-off', OPT.typo ? '0' : '1'); } catch (e) {}
      var r = document.documentElement;
      if (OPT.typo) r.removeAttribute('data-genshin-typo'); else r.setAttribute('data-genshin-typo', 'off');
    },
    /** 把某棵子树排除出主题排版规则：插件在自己的根节点上调用一次即可 */
    skip: function (el) { try { el.setAttribute('data-genshin-skip', ''); } catch (e) {} },
  };

  // ── 快捷键（1.1.5）──────────────────────────────────────────
  //   Ctrl+Shift+H  隐藏 / 恢复浮动按钮
  //   Ctrl+Shift+B  换一张壁纸
  //   Ctrl+Shift+M  切换 派蒙 / 法涅斯
  //   Ctrl+Shift+/  展开 / 收起派蒙菜单
  // 一律用 ev.code 匹配：中文输入法或非美式布局下 ev.key 未必是预期字符
  // （例如 Shift 按住时 '/' 会变成 '?'）。这几组都是 Ctrl+Shift+字母，不会产生任何
  // 字符，所以不再因为焦点在输入框就跳过——那样在聊天框里几乎永远按不动；
  // 只避开输入法组合状态。ev.key 作为兜底。
  var HOTKEY_BY_KEY = { h: 'KeyH', b: 'KeyB', m: 'KeyM', '/': 'Slash', '?': 'Slash' };
  var HOTKEYS = {
    KeyH: function () {
      window.__genshinTheme.hideFloating(!OPT.hideFloat);
      toast(OPT.hideFloat ? '浮动按钮已隐藏（Ctrl+Shift+H 可切回来）' : '浮动按钮已恢复');
    },
    KeyB: function () { setBg(); toast('壁纸已更换'); },
    KeyM: function () { toggleMode(); },
    Slash: function () {
      if (OPT.hideFloat) { toast('浮动按钮处于隐藏状态（Ctrl+Shift+H 恢复）'); return; }
      var m = document.getElementById('genshin-menu');
      if (!m) return;
      var open = m.style.display === 'block';
      m.style.display = open ? 'none' : 'block';
      toast(open ? '派蒙菜单已收起' : '派蒙菜单已展开');
    },
  };
  document.addEventListener('keydown', function (ev) {
    try {
      if (!ev.ctrlKey || !ev.shiftKey || ev.altKey || ev.metaKey) return;
      if (ev.isComposing) return;                       // 输入法组合中不抢键
      var run = HOTKEYS[ev.code] || HOTKEYS[HOTKEY_BY_KEY[String(ev.key || '').toLowerCase()]];
      if (!run) return;
      ev.preventDefault();
      run();
    } catch (e) { gw('快捷键处理失败', e); }
  });

  setBg();
  forceLight();
  if (typeof MutationObserver !== 'undefined') {
    // 亮色是主题的唯一形态：宿主一旦写回深色标记就立刻清掉。
    // 0.1.5 只往 body 写 data-ds-dark-theme，所以这里盯 documentElement 的整棵子树。
    new MutationObserver(forceLight).observe(document.documentElement, { attributes:true, subtree:true, attributeFilter:['data-ds-dark-theme'] });
  }
  // 元素环状态：1s 轮询一次宿主状态（后台标签页自动跳过），切回前台立刻补一次
  setInterval(pollStatus, 1000);
  pollStatus();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) pollStatus(); });
  fetch('/genshin-bg/mode').then(function(r){ return r.json(); }).then(function(d){ setMode(d.mode || 'phanes'); }).catch(function(){});
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildUI);
  } else {
    buildUI();
  }
})();
</script>`;
  const FAVICON = '<link rel="icon" type="image/png" href="/genshin-bg/ui/image-white.png?v=5"/>';

  // ── DSH 0.3.0-rc.4+ Desktop 兼容：结构化 index 注入 ──
  // Desktop 外壳直接从打包的 dist 读取 index.html，只透过 ready 消息消费
  // webServer.collectIndexInjections() 产出的结构化行；旧的 raw tapIndex
  // 变换不会经过桌面入口。这里把同一份 favicon/样式/脚本改走结构化行，
  // Web 端的 renderIndex 也会消费这些行（结构化行会渲染出 id="genshin-theme"，
  // 下面的旧 tapIndex 兜底因此自动跳过，不会重复注入）。
  const GX_SCRIPT_TEXT = THEME_SCRIPT
    .replace(/^<script[^>]*>/i, '')
    .replace(/<\/script>\s*$/i, '');
  ctx.on('webserver/index-inject', (table) => {
    table.push(
      { kind: 'html', placement: 'head', html: FAVICON + THEME_STYLE },
      { kind: 'script', placement: 'head', text: GX_SCRIPT_TEXT },
    );
  });

  // 旧宿主兜底：仅支持 raw tapIndex 的 Web 入口仍走这里。
  ctx.effect(() => ctx.webServer.tapIndex((html) => {
    // 判重只看我们自己的注入标记：旧版用的裸串 'genshin-theme'，
    // 别的插件只要 HTML 里出现同名字样，本插件就会被无声跳过。
    if (html.includes('id="genshin-theme"')) return html;
    // 剥掉应用自带的 favicon（小鲸鱼 SVG 等），只留我们的白色原神
    const cleaned = html.replace(/<link[^>]*rel=["'](?:shortcut\s+)?icon["'][^>]*>/gi, '');
    const headClose = cleaned.indexOf('</head>');
    if (headClose === -1) { warn('index.html 里找不到 </head>，主题未注入'); return cleaned; }
    return cleaned.slice(0, headClose) + FAVICON + THEME_SCRIPT + THEME_STYLE + cleaned.slice(headClose);
  }), 'genshin theme index tap');

  // ── ⑥ 运行状态（供右下角元素环做状态指示，1.1.5）──────────────
  // 只订阅 payload 全是基本类型的全局 emit 事件，不碰任何 live 对象：
  //   api-session/status(sessionId, running)  某个 Agent 的运行状态变了（无 scope，可靠）
  //   api-session/error(sessionId, message)   某次 Agent 失败
  // agent/assistant-stream 是 scope-filtered 派发，只当"正在吐字"的可选心跳；
  // 万一全局监听收不到，状态会退化成 busy 的慢速环，功能不受影响。
  const runningSessions = new Set();
  let lastStreamAt = 0;
  let lastErrorAt = 0;
  ctx.on('api-session/status', (sessionId, running) => {
    try {
      if (running) runningSessions.add(String(sessionId));
      else runningSessions.delete(String(sessionId));
    } catch (err) { warn('跟踪会话运行状态失败', err); }
  });
  ctx.on('api-session/error', () => { lastErrorAt = Date.now(); });
  ctx.on('agent/assistant-stream', () => { lastStreamAt = Date.now(); });

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/genshin-bg/status',
    handler: async (_req, res) => {
      try {
        const now = Date.now();
        const busy = runningSessions.size > 0;
        const writing = busy && now - lastStreamAt < 900;
        const state = (now - lastErrorAt < 2200) ? 'error' : writing ? 'writing' : busy ? 'busy' : 'idle';
        const body = JSON.stringify({
          state,
          sessions: runningSessions.size,
          streamAgo: lastStreamAt ? now - lastStreamAt : -1,
          errorAgo: lastErrorAt ? now - lastErrorAt : -1,
        });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store' });
        res.end(body);
      } catch (err) {
        warn('状态路由失败', err);
        try { res.writeHead(500); res.end(); } catch { /* ignore */ }
      }
    },
  }), 'genshin status route');

  try {
    ctx.logger?.('genshin').info('原神白金主题已激活：随机地理志壁纸 + 派蒙/法涅斯双模式 + 派蒙菜单');
  } catch (err) { warn('激活日志输出失败', err); }
}

export default { name, inject, apply };
