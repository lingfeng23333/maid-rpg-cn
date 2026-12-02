/* 女仆RPG 中文规则数据库 —— 前端逻辑 */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const D = window.MAID_DATA;

/* ---------------- 颜色映射 ---------------- */
const COLOR = {
  "红": "#d93b3b", "蓝": "#2f6fbf", "黄": "#e6c229", "白": "#f2f2f0",
  "黑": "#2a2a2a", "贵族色": "linear-gradient(135deg,#c9a227,#8e6fd0,#3fa8a0)",
  "紫": "#7b4fb5", "橙": "#e88b2e", "粉": "#f0a0bc", "棕": "#8a5a3b",
  "朱红": "#d2422e", "绿": "#4a9c5a", "天蓝": "#6cb8e0", "藏青": "#243a63",
  "靛蓝": "#3f4fa0", "奶油色": "#f7ecc9", "米色": "#e8dcc0", "金": "#d4af37",
  "灰": "#9a9a9a", "银": "#c0c4c8", "金属色": "#8d949c",
  "透明或彩虹色": "linear-gradient(90deg,#e57373,#ffd54f,#81c784,#64b5f6,#ba68c8)",
};
const swatch = c => COLOR[c] || "#ccc";

/* ---------------- 高亮 ---------------- */
const esc = s => String(s ?? "").replace(/[&<>"]/g, m =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));

let KEYWORD = "";
function hl(s) {
  const t = esc(s);
  if (!KEYWORD) return t;
  try {
    return t.replace(new RegExp(KEYWORD.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"),
                     m => `<mark>${m}</mark>`);
  } catch { return t; }
}

/* ---------------- 表格渲染 ---------------- */
// 标记为原样输出的单元格（避免二次转义）
function TAG(s) { return { __raw: `<span class="tag">${esc(s)}</span>` }; }

function table(cols, rows, opts = {}) {
  const head = cols.map(c => `<th>${esc(c)}</th>`).join("");
  const body = rows.map(r => {
    const tds = r.map((cell, i) => {
      const cls = opts.cls ? (opts.cls[i] || "") : "";
      const v = (cell && typeof cell === "object" && cell.__raw) ? cell.__raw : hl(cell);
      return `<td class="${cls}">${v}</td>`;
    }).join("");
    return `<tr>${tds}</tr>`;
  }).join("");
  return `<div class="tbl-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function card(title, inner, count, collapsed = false) {
  return `<div class="card${collapsed ? " collapsed" : ""}">
    <div class="card-head" data-toggle>
      <span>${esc(title)}${count ? ` <span class="count">${count}</span>` : ""}</span>
      <svg class="chev" width="14" height="14" viewBox="0 0 24 24" fill="none"
           stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="card-body">${inner}</div>
  </div>`;
}

/* ---------------- 各区块 ---------------- */
function renderOverview() {
  const totalQ = D.qualities.reduce((a, g) => a + g.rows.length, 0);
  const totalC = D.costumes.reduce((a, g) => a + g.rows.length, 0);
  const totalG = D.goods.reduce((a, g) => a + g.rows.length, 0);

  let h = `<div class="hero">
    <h1>女仆RPG 规则数据库</h1>
    <p>MAID: The Role-Playing Game　中文整理版 · 全部随机表与道具库</p>
    <div class="stats">
      <div class="stat"><b>${totalQ}</b><span>特殊特质</span></div>
      <div class="stat"><b>${totalC}</b><span>服装</span></div>
      <div class="stat"><b>${totalG}</b><span>道具</span></div>
      <div class="stat"><b>${D.powers.length}</b><span>女仆能力</span></div>
      <div class="stat"><b>${D.weapons.length}</b><span>武器</span></div>
    </div>
  </div>`;

  h += `<h2 class="sec-title">怎么用</h2>
  <p class="sec-desc">全部内容按规则书结构组织，点顶部导航切换；搜索框可跨表检索。</p>`;

  h += card("投骰约定", `
    <div style="padding:16px 18px;font-size:13.5px;line-height:2">
      <p style="margin:0 0 8px"><b>1D6</b>：投一颗六面骰，取 1–6。</p>
      <p style="margin:0 0 8px"><b>#D6</b>：投 # 颗六面骰后求和（如 3D6）。用于宠爱、压力等计量。</p>
      <p style="margin:0 0 8px"><b>1D66</b>：投两颗六面骰，一颗作十位、一颗作个位，得 11–66 共 36 种结果。</p>
      <p style="margin:0"><b>1D666</b>：投三颗骰作百、十、个位，得 111–666 共 216 种结果，仅道具表使用。</p>
    </div>`);

  h += card("能力值速查", table(
    ["能力值", "说明"],
    [["运动", "身体素质、战斗能力"],
     ["爱情", "与主人及其他女仆建立羁绊的能力"],
     ["技能", "履行女仆职责的能力"],
     ["狡猾", "欺骗敌人、蒙骗主人的能力"],
     ["幸运", "运气好坏"],
     ["意志", "思考的积极程度与建设性"]],
    { cls: ["name", ""] }));

  return h;
}

function renderCreate() {
  let h = `<h2 class="sec-title">角色创建</h2>
  <p class="sec-desc">六个步骤走完，一名女仆就诞生了。</p>`;

  // 女仆类型
  h += card("① 女仆类型", table(
    ["骰点", "类型", "能力修正", "形象"],
    D.maidTypes.map(r => [r[0], r[1], r[2], r[3]]),
    { cls: ["no", "name", "muted", ""] }), "投 1D6 ×2");

  // 配色（原版）
  const cb = D.colorBase.map(r =>
    `<div class="color-pill"><span class="swatch" style="background:${swatch(r[1])}"></span>${esc(r[0])}　${esc(r[1])}</div>`
  ).join("");
  h += card("② 女仆配色表", `
    <div style="padding:14px 18px 4px;font-size:13px;color:var(--ink-3);line-height:1.9">
      ${esc(D.colorNote)}
    </div>
    <div class="color-grid">${cb}</div>`, "投 1D6 ×2");

  const mix = D.colorMix.map(r => `
    <div class="color-pill mix-cell">
      <div class="top">
        <span class="swatch" style="background:${swatch(r[0])}"></span>${esc(r[0])}
        <span class="pill-arrow">+</span>
        <span class="swatch" style="background:${swatch(r[1])}"></span>${esc(r[1])}
      </div>
      <div class="bot">
        <span class="pill-arrow">→</span>
        <span class="swatch" style="background:${swatch(r[2])}"></span><b>${esc(r[2])}</b>
      </div>
    </div>`).join("");
  h += card("色彩组合表", `<div class="color-grid mix">${mix}</div>`,
            `原版完整 ${D.colorMix.length} 组`, true);

  // 特殊特质
  h += `<h2 class="sec-title" style="margin-top:30px">③ 特殊特质</h2>
  <p class="sec-desc">主表投 1D66；编号 41–66 带 ★，需再进对应副表投 1D6。</p>`;
  D.qualities.forEach((g, i) => {
    h += card(g.group === "主表" ? "主表（投 1D66）" : g.group,
      table(["骰点", "特质", "描述"],
            g.rows.map(r => [r.roll, r.name, r.desc]),
            { cls: ["no", "name", ""] }),
      `${g.rows.length} 条`, g.group !== "主表");
  });

  // 出身 / 爆发
  h += `<h2 class="sec-title" style="margin-top:30px">④ 出身与压力爆发</h2>
  <p class="sec-desc">两张表各投 1D66，决定她的来历与崩坏方式。</p>`;
  h += card("女仆出身", table(["骰点", "出身", "描述"],
    D.roots.map(r => [r[0], r[1], r[2]]),
    { cls: ["no", "name", ""] }), `${D.roots.length} 条`);
  h += card("压力爆发", table(["骰点", "爆发方式", "描述"],
    D.explosions.map(r => [r[0], r[1], r[2]]),
    { cls: ["no", "name", ""] }), `${D.explosions.length} 条`);

  // 女仆能力
  const byAttr = {};
  D.powers.forEach(p => (byAttr[p[0]] = byAttr[p[0]] || []).push(p));
  h += `<h2 class="sec-title" style="margin-top:30px">⑤ 女仆能力</h2>
  <p class="sec-desc">按最高能力值选表，投 1D6。能力值合计 ≤9 时可选两项。</p>`;
  Object.entries(byAttr).forEach(([attr, rows]) => {
    h += card(`${attr}最高`, table(["骰点", "能力", "效果"],
      rows.map(r => [r[1], r[2], r[3]]),
      { cls: ["no", "name", ""] }), "6 条", true);
  });

  // 武器
  h += `<h2 class="sec-title" style="margin-top:30px">⑥ 女仆武器</h2>
  <p class="sec-desc">投 1D66。武器多为装饰，不提供特殊能力。</p>`;
  h += card("女仆武器表", table(["骰点", "武器", "描述"],
    D.weapons.map(r => [r[0], r[1], r[2]]),
    { cls: ["no", "name", ""] }), `${D.weapons.length} 条`, true);

  return h;
}

function renderRules() {
  let h = `<h2 class="sec-title">核心规则</h2>
  <p class="sec-desc">判定、战斗、压力与宠爱的具体处理。</p>`;

  h += card("行动判定", `<div style="padding:16px 18px;font-size:13.5px;line-height:2">
    <p style="margin:0 0 10px">基本机制：投 1D6，再乘以角色在该情境下使用的能力值，即为判定结果。
    GM 设定目标值，超过即成功；对抗行动则双方各投一次比大小。</p>
    <p style="margin:0">能力值为 0 时，该能力对应的行动一律失败——此时最好的办法是与其他女仆或主人协作，
    或者换个角度想办法。</p>
  </div>`);

  h += card("难度参考", table(
    ["难度值", "含义"],
    [["4-6", "行动成功的最低门槛"],
     ["6-8", "对门外汉困难，对老手轻松"],
     ["8-10", "只有专业人士才办得到"],
     ["10+", "连专业人士都觉得棘手"]],
    { cls: ["no", ""] }));

  h += card("战斗", `<div style="padding:16px 18px;font-size:13.5px;line-height:2">
    <p style="margin:0 0 10px"><b>攻击力</b> = 1D6 × 对应能力值。攻击力高者赢得该轮。</p>
    <p style="margin:0 0 10px">败者承受的压力 = 胜者攻击力 ÷ 败者所用能力值（向下取整）。
    若败者能力值为 0，则承受全额攻击力。攻击力相同时视为平手，双方均不受伤害。</p>
    <p style="margin:0">多人协作时，各自攻击力相加；若该组承受压力，由其中一人（PC 优先于 NPC）承担全部。</p>
  </div>`);

  h += card("压力与精神", `<div style="padding:16px 18px;font-size:13.5px;line-height:2">
    <p style="margin:0 0 10px"><b>精神</b> = 意志 × 10，是压力的承受上限。</p>
    <p style="margin:0 0 10px">累计压力超过精神值时触发<b>压力爆发</b>：角色仍由玩家操控，
    但只能做压力爆发范围内的行为。处于该状态时，每过现实时间一分钟回复 1 点压力，直到归零。</p>
    <p style="margin:0">也可以消耗宠爱来减压：1 点宠爱换 1 点压力。</p>
  </div>`);

  h += card("宠爱", `<div style="padding:16px 18px;font-size:13.5px;line-height:2">
    <p style="margin:0 0 10px"><b>初始宠爱</b> = 爱情 × 2。</p>
    <p style="margin:0 0 10px">宠爱低于 0 会被解雇。为避免此结局，可以将某项能力值降 1 点，
    换取「新能力值 × 10」的宠爱，直到宠爱回到 0 以上。</p>
    <p style="margin:0">宠爱也是一种万能货币——升能力、加骰面、触发随机事件，都靠它。</p>
  </div>`);

  h += card("宠爱的用途", table(
    ["用途", "消耗", "效果"],
    [["消除压力", "1 点", "消除 1 点压力"],
     ["提升能力值", "新等级 × 10", "把某项能力值提高 1 点"],
     ["判定加值", "1D6", "为一次行动提供骰面 +1 或能力值 +1"],
     ["触发随机事件", "1D6", "让一次随机事件发生"]],
    { cls: ["name", "no", ""] }));

  h += card("NPC 模板", table(
    ["NPC 类型", "能力值", "精神"],
    [["杂兵／路人", "1", "0"],
     ["小敌／主人", "2", "0-5"],
     ["普通敌人", "3", "0-15"],
     ["剧本 Boss", "4", "5-15"],
     ["超级 Boss", "5", "5-15"],
     ["神？", "6", "10-20"]],
    { cls: ["name", "no", "no"] }));

  return h;
}

function renderExtras() {
  let h = `<h2 class="sec-title">追加规则</h2>
  <p class="sec-desc">创伤、情结与随机事件表。</p>`;

  h += card("心理创伤", table(["骰点", "创伤"],
    D.traumas.map(r => [r[0], r[1]]),
    { cls: ["no", "name"] }), `${D.traumas.length} 条`, true);

  h += card("情结", table(["骰点", "情结", "描述"],
    D.complexes.map(r => [r[0], r[1], r[2]]),
    { cls: ["no", "name", ""] }), `身体${D.complexes.length / 2}+心理${D.complexes.length / 2}`, true);

  h += card("随机事件表（三世界观）", table(
    ["骰点", "现代", "奇幻", "太空"],
    D.events.map(r => [r[0], r[1], r[2], r[3]]),
    { cls: ["no", "", "", ""] }), `${D.events.length} 条`, true);

  return h;
}

function renderItems() {
  let h = `<h2 class="sec-title">服装</h2>
  <p class="sec-desc">换装需满足前提条件并支付宠爱。带 + 的可叠加在女仆装之外。</p>`;
  D.costumes.forEach(g => {
    h += card(g.group, table(
      ["编号", "名称", "花费", "前提条件", "限制", "效果", "特色描述"],
      g.rows.map(r => [r.no, r.name, r.cost, r.req, r.restrict, r.effect, r.notes]),
      { cls: ["no", "name", "no", "muted", "muted", "", "muted"] }),
      `${g.rows.length} 件`, true);
  });

  h += `<h2 class="sec-title" style="margin-top:32px">道具</h2>
  <p class="sec-desc">投 1D666 随机获得。编号即骰点。</p>`;
  D.goods.forEach(g => {
    h += card(g.group, table(
      ["编号", "名称", "类别", "效果／描述"],
      g.rows.map(r => [r.no, r.name, r.cat, r.desc]),
      { cls: ["no", "name", "muted", ""] }),
      `${g.rows.length} 件`, true);
  });

  return h;
}

function renderNotes() {
  let h = `<h2 class="sec-title">译注</h2>
  <p class="sec-desc">日文原版与英文版之间的差异说明。</p>`;
  D.notes.forEach(n => {
    h += card(n[0], `<div style="padding:16px 18px;font-size:13.5px;line-height:2">${esc(n[1])}</div>`);
  });
  h += card("数据来源", `<div style="padding:16px 18px;font-size:13.5px;line-height:2">
    <p style="margin:0 0 8px">日文原作：神谷凉（Ryo Kamiya）／Sunset Games</p>
    <p style="margin:0 0 8px">英文翻译：尤恩·克鲁尼（Ewen Cluney）／Kuroneko Designs</p>
    <p style="margin:0">本站数据由英文版规则书整理翻译，并据日文原版补充了配色表与口音副表。</p>
  </div>`);
  return h;
}

/* ---------------- 搜索 ---------------- */
function buildIndex() {
  const idx = [];
  const push = (sec, tab, name, desc, cat) =>
    idx.push({ sec, tab, name, desc: desc || "", cat: cat || "" });

  D.maidTypes.forEach(r => push("create", "女仆类型", r[1], r[3], r[2]));
  D.qualities.forEach(g => g.rows.forEach(r =>
    push("create", "特殊特质", r.name, r.desc, g.group)));
  D.roots.forEach(r => push("create", "出身", r[1], r[2], r[0]));
  D.explosions.forEach(r => push("create", "压力爆发", r[1], r[2], r[0]));
  D.powers.forEach(r => push("create", "女仆能力", r[2], r[3], r[0]));
  D.weapons.forEach(r => push("create", "武器", r[1], r[2], r[0]));
  D.traumas.forEach(r => push("extras", "创伤", r[1], "", r[0]));
  D.complexes.forEach(r => push("extras", "情结", r[1], r[2], r[0]));
  D.costumes.forEach(g => g.rows.forEach(r =>
    push("items", "服装", r.name, [r.effect, r.notes].filter(Boolean).join(" ／ "), g.group)));
  D.goods.forEach(g => g.rows.forEach(r =>
    push("items", "道具", r.name, r.desc, g.group)));
  return idx;
}

const INDEX = buildIndex();

function doSearch(kw) {
  KEYWORD = kw.trim();
  const panel = $("#searchPanel");
  if (!KEYWORD) { panel.innerHTML = ""; panel.hidden = true; return; }

  const k = KEYWORD.toLowerCase();
  const hits = INDEX.filter(x =>
    x.name.toLowerCase().includes(k) ||
    x.desc.toLowerCase().includes(k) ||
    x.cat.toLowerCase().includes(k)
  ).slice(0, 200);

  panel.hidden = false;
  if (!hits.length) {
    panel.innerHTML = `<div class="card"><div class="no-result">
      没有找到「${esc(KEYWORD)}」相关条目</div></div>`;
    return;
  }

  const rows = hits.map(h => [
    TAG(h.tab), h.name, h.desc, h.cat
  ]);
  panel.innerHTML = card(`搜索结果：${hits.length} 条`,
    table(["类别", "名称", "说明", "所属"], rows,
          { cls: ["", "name", "muted", "muted"] }));

  $$("[data-jump]", panel).forEach(a => {
    a.onclick = () => go(a.dataset.jump);
  });
}

/* ---------------- 路由 ---------------- */
const SECTIONS = {
  overview: renderOverview,
  sheet: () => window.renderSheet(),
  create: renderCreate,
  rules: renderRules,
  extras: renderExtras,
  items: renderItems,
  notes: renderNotes,
};
const rendered = {};

function go(name) {
  if (!SECTIONS[name]) name = "overview";
  $$(".section").forEach(s => s.classList.toggle("on", s.id === "sec-" + name));
  $$(".nav a").forEach(a => a.classList.toggle("on", a.dataset.tab === name));
  if (!rendered[name]) {
    $("#sec-" + name).innerHTML = SECTIONS[name]();
    rendered[name] = true;
    // 角色卡需要额外的初始化（下拉、绑定、状态同步）
    if (name === "sheet" && typeof bootSheet === "function") bootSheet();
  }
  location.hash = name;
  window.scrollTo({ top: 0, behavior: "instant" });
}

/* ---------------- 初始化 ---------------- */
document.addEventListener("DOMContentLoaded", () => {
  // 折叠
  document.addEventListener("click", e => {
    const head = e.target.closest("[data-toggle]");
    if (head) head.parentElement.classList.toggle("collapsed");
  });

  // 导航
  $$(".nav a").forEach(a => a.onclick = e => { e.preventDefault(); go(a.dataset.tab); });

  // 搜索
  let timer;
  const input = $("#q");
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => doSearch(input.value), 160);
  });
  input.addEventListener("keydown", e => {
    if (e.key === "Escape") { input.value = ""; doSearch(""); }
  });

  go((location.hash || "#overview").slice(1));
});

// 供 sheet.js 使用的桥接
window.__maid = { D, esc, go, $, $$ };

window.addEventListener("hashchange", () => {
  const n = (location.hash || "#overview").slice(1);
  if ($("#sec-" + n) && !$("#sec-" + n).classList.contains("on")) go(n);
});
