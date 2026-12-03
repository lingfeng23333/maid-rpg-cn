/* ============================================================
   角色卡构筑器
   ------------------------------------------------------------
   全部状态存在一个 PC 对象里，随改随算。
   导出支持 JSON（可回读）与 Markdown（可打印）。
   多张卡并存，存在 localStorage。
   ============================================================ */
(function () {
  "use strict";

  const B = window.__maid || {};
  const D = B.D;
  const esc = B.esc || (s => String(s == null ? "" : s));
  const $ = B.$ || (s => document.querySelector(s));
  const $$ = B.$$ || (s => Array.from(document.querySelectorAll(s)));
  const $q = s => document.querySelector(s);

  const ATTR_LIST = [
    { k: "ath", zh: "运动", en: "Athletics" },
    { k: "aff", zh: "爱情", en: "Affection" },
    { k: "skl", zh: "技能", en: "Skill" },
    { k: "cun", zh: "狡猾", en: "Cunning" },
    { k: "lck", zh: "幸运", en: "Luck" },
    { k: "wil", zh: "意志", en: "Will" },
  ];

  const STORE_KEY = "maid_pc_list_v1";
  const PICK_FIELDS = ["kind", "type1", "type2", "q1", "q2", "q1sub", "q2sub",
                       "root", "explosion", "power", "power2", "weapon", "weapon2"];

  function blankPC() {
    return {
      id: "pc" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      kind: "maid",                    // "maid" 女仆 | "butler" 执事
      name: "", player: "", age: "", gender: "",
      type1: "", type2: "",
      colorCloth: "", colorEye: "", colorHair: "", look: "",
      attr: { ath: 0, aff: 0, skl: 0, cun: 0, lck: 0, wil: 0 },
      q1: "", q2: "", q1sub: "", q2sub: "", root: "", explosion: "",
      power: "", power2: "",           // 执事有两项能力（每类型各投一次）
      weapon: "", weapon2: "",         // 执事有两件武器
      stress: 0, favor: 0, story: "", owned: [],
    };
  }

  const isButler = p => p.kind === "butler";

  function loadAll() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) {
          return arr.map(normalizePC);
        }
      }
    } catch (e) { }
    return [blankPC()];
  }

  /* 把任意来源的卡补全成合法结构（老存档 / 手改的 JSON 都能读） */
  function normalizePC(x) {
    const base = blankPC();
    const c = Object.assign(base, x || {});
    c.attr = Object.assign({}, base.attr, (x && x.attr) || {});
    // 数值字段兜底
    Object.keys(c.attr).forEach(function (k) {
      const v = Number(c.attr[k]);
      c.attr[k] = isFinite(v) ? Math.min(9, Math.max(0, v)) : 0;
    });
    c.stress = Math.max(0, Number(c.stress) || 0);
    c.favor = Math.max(0, Number(c.favor) || 0);
    if (!Array.isArray(c.owned)) c.owned = [];
    // 角色类型：老存档没有 kind，默认女仆
    if (c.kind !== "butler") c.kind = "maid";
    // 字符串字段兜底
    ["name", "player", "age", "gender", "type1", "type2",
     "colorCloth", "colorEye", "colorHair", "look",
     "q1", "q2", "q1sub", "q2sub", "root", "explosion",
     "power", "power2", "weapon", "weapon2", "story"]
      .forEach(function (k) { if (typeof c[k] !== "string") c[k] = ""; });
    return c;
  }

  let PCS = loadAll();
  let CUR = 0;

  const pc = () => PCS[CUR];
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(PCS)); } catch (e) { }
  }

  const sumAttr = p => ATTR_LIST.reduce((a, x) => a + (p.attr[x.k] || 0), 0);
  const spirit = p => (p.attr.wil || 0) * 10;
  const startFavor = p => (p.attr.aff || 0) * 2;
  const isExploding = p => spirit(p) > 0 && (p.stress || 0) > spirit(p);

  function typeMods(p) {
    const mods = {};
    const butler = isButler(p);
    [p.type1, p.type2].forEach(function (tn) {
      if (!tn) return;
      let bonus = "";
      if (butler) {
        const row = (D.butler ? D.butler.types : []).find(r => r[1] === tn);
        if (!row) return;
        bonus = String(row[2]);
        // 老练系「任选一项能力值 +1」不自动加，交给玩家自己写
        if (bonus.indexOf("任选") >= 0) return;
      } else {
        const row = D.maidTypes.find(function (r) { return r[1] === tn; });
        if (!row) return;
        bonus = String(row[2]);
      }
      const re = /([^\s\/+／]+?)\s*([+-]\d+)/g;
      let m;
      while ((m = re.exec(bonus)) !== null) {
        mods[m[1]] = (mods[m[1]] || 0) + Number(m[2]);
      }
    });
    return mods;
  }

  function attrEff(p, zh) {
    const a = ATTR_LIST.find(function (x) { return x.zh === zh; });
    if (!a) return 0;
    return Math.max(0, (p.attr[a.k] || 0) + (typeMods(p)[zh] || 0));
  }

  const ALL_Q = [];
  (D.qualities || []).forEach(g => (g.rows || []).forEach(r =>
    ALL_Q.push({
      roll: r.roll, name: r.name, desc: r.desc,
      group: g.group, sub: r.sub || null,
    })));

  const ALL_COSTUME = [];
  (D.costumes || []).forEach(g => (g.rows || []).forEach(r => ALL_COSTUME.push(r)));

  const ALL_GOOD = [];
  (D.goods || []).forEach(g => (g.rows || []).forEach(r => ALL_GOOD.push(r)));

  /* ---------------- 表格 HTML ---------------- */
  function renderSheet() {
    return [
      '<h2 class="sec-title">角色卡构筑</h2>',
      '<p class="sec-desc">女仆与执事两种卡面，随角色类型自动切换字段。改动自动存在本机。</p>',

      '<div class="sheet-bar">',
      '<select id="pcSel" class="pc-sel"></select>',
      '<button class="btn" id="btnNew">＋ 女仆</button>',
      '<button class="btn" id="btnNewButler">＋ 执事</button>',
      '<button class="btn" id="btnDup">复制</button>',
      '<button class="btn btn-danger" id="btnDel">删除</button>',
      '<span class="spacer"></span>',
      '<button class="btn btn-ghost" id="btnImport">导入 JSON</button>',
      '<button class="btn btn-ghost" id="btnImportMd">导入 Markdown</button>',
      '<button class="btn btn-primary" id="btnExpJson">导出 JSON</button>',
      '<button class="btn btn-primary" id="btnExpMd">导出 Markdown</button>',
      '</div>',

      '<div id="kindBar" class="kind-bar"></div>',

      '<div class="sheet-grid">',
      '<div class="sheet-main">',

      '<div class="card"><div class="card-head"><span>① 基本信息</span></div>',
      '<div class="card-body pad"><div class="fgrid">',
      '<label class="f"><span>角色名</span><input data-f="name" type="text" placeholder="例：迪普·西克娜"></label>',
      '<label class="f"><span>玩家</span><input data-f="player" type="text"></label>',
      '<label class="f"><span>年龄</span><input data-f="age" type="text"></label>',
      '<label class="f"><span>性别</span><input data-f="gender" type="text"></label>',
      '<label class="f"><span class="lbl-cloth">服色</span><input data-f="colorCloth" type="text"></label>',
      '<label class="f"><span>眼色</span><input data-f="colorEye" type="text"></label>',
      '<label class="f"><span>发色</span><input data-f="colorHair" type="text"></label>',
      '</div>',
      '<div class="fgrid one"><label class="f wide"><span>形象 / 外貌</span>',
      '<input data-f="look" type="text" placeholder="一句话形容她的样子"></label></div>',
      '</div></div>',

      '<div class="card"><div class="card-head"><span id="typeTitle">② 女仆类型</span>',
      '<span class="count" id="typeCount">可重复选同一项</span></div>',
      '<div class="card-body pad"><div class="fgrid">',
      '<label class="f"><span>类型 1</span><select data-f="type1" class="sel-type"></select></label>',
      '<label class="f"><span>类型 2</span><select data-f="type2" class="sel-type"></select></label>',
      '</div><div id="typeHint" class="hint-box"></div></div></div>',

      '<div class="card"><div class="card-head"><span>③ 能力值</span>',
      '<span class="count" id="attrRule">投 2D6÷3，向下取整</span></div>',
      '<div class="card-body pad"><div class="attrs" id="attrBox"></div>',
      '<div id="attrHint" class="hint-box"></div></div></div>',

      '<div class="card"><div class="card-head"><span>④ 特质 · 出身 · 能力</span>',
      '<span class="count" id="traitCount"></span></div>',
      '<div class="card-body pad">',

      /* 特殊特质：主表 + 副表联动 */
      '<div class="q-block" id="qBlock1">',
      '<div class="fgrid">',
      '<label class="f"><span>特殊特质 1（主表 1D66）</span>',
      '<select data-f="q1" class="sel-q"></select></label>',
      '<label class="f sub-slot" data-subslot="q1" hidden>',
      '<span data-sublabel="q1">副表</span>',
      '<select data-f="q1sub" class="sel-sub"></select></label>',
      '</div>',
      '<div class="sub-note" data-subnote="q1" hidden></div>',
      '</div>',

      '<div class="q-block" id="qBlock2">',
      '<div class="fgrid">',
      '<label class="f"><span>特殊特质 2（主表 1D66）</span>',
      '<select data-f="q2" class="sel-q"></select></label>',
      '<label class="f sub-slot" data-subslot="q2" hidden>',
      '<span data-sublabel="q2">副表</span>',
      '<select data-f="q2sub" class="sel-sub"></select></label>',
      '</div>',
      '<div class="sub-note" data-subnote="q2" hidden></div>',
      '</div>',

      /* 出身 / 爆发 / 能力 / 武器：字段随 kind 变化，由 syncSheet 填标题 */
      '<div class="fgrid" id="extraFields" style="margin-top:4px"></div>',
      '<div id="pickHint" class="hint-box"></div></div></div>',

      '<div class="card"><div class="card-head"><span>⑤ 当前状态</span></div>',
      '<div class="card-body pad"><div class="fgrid">',
      '<label class="f"><span>当前压力</span><input data-f="stress" type="number" min="0" value="0"></label>',
      '<label class="f"><span>当前宠爱</span><input data-f="favor" type="number" min="0" value="0"></label>',
      '</div><div id="stressBar" class="stress-wrap"></div></div></div>',

      '<div class="card"><div class="card-head"><span>⑥ 人物小传</span></div>',
      '<div class="card-body pad">',
      '<textarea data-f="story" rows="6" class="ta" placeholder="她是谁，为什么在这里，说话是什么调子……"></textarea>',
      '</div></div>',

      '<div class="card"><div class="card-head"><span>⑦ 持有装备与道具</span>',
      '<span class="count">搜索后点一下加入</span></div>',
      '<div class="card-body pad">',
      '<div class="pick-bar">',
      '<input id="pickQ" class="inp" placeholder="搜名称、编号或描述…" autocomplete="off">',
      '<div id="pickTabs" class="pick-tabs">',
      '<button class="ptab on" data-tab="all">全部</button>',
      '<button class="ptab" data-tab="服装">服装</button>',
      '<button class="ptab" data-tab="道具">道具</button>',
      '</div></div>',
      '<div id="pickList" class="pick-list"></div>',
      '<div id="owned" class="owned"></div></div></div>',

      '</div>',
      '<aside class="sheet-side"><div class="side-card">',
      '<div class="side-title">实时数据</div>',
      '<div class="stat-row"><span>属性合计</span><b id="sSum">0</b></div>',
      '<div class="stat-row"><span>精神 Spirit</span><b id="sSpirit">0</b></div>',
      '<div class="stat-row"><span>初始宠爱</span><b id="sFavor">0</b></div>',
      '<div class="stat-row"><span>压力 / 精神</span><b id="sStress">0 / 0</b></div>',
      '<div id="sState" class="s-state"></div>',
      '<div class="side-note" id="sTips"></div>',
      '</div></aside>',
      '</div>'
    ].join("");
  }

  /* ---------------- 执事/女仆 切换条 ---------------- */
  function buildKindBar(p) {
    const bar = $q("#kindBar");
    if (!bar) return;
    const butler = isButler(p);
    bar.innerHTML =
      '<button class="kbtn' + (!butler ? " on" : "") + '" data-kind="maid">女仆</button>' +
      '<button class="kbtn' + (butler ? " on" : "") + '" data-kind="butler">执事</button>' +
      '<span class="knote">' + (butler
        ? "执事：无压力爆发 · 双能力 · 双武器 · 战斗自动落败（主人下令除外）"
        : "女仆：有压力爆发 · 单能力 · 单武器") + "</span>";

    Array.from(bar.querySelectorAll("[data-kind]")).forEach(function (b) {
      b.addEventListener("click", function () {
        const k = b.dataset.kind;
        if (pc().kind === k) return;
        pc().kind = k;
        // 切换类型后清空互斥字段，避免脏数据
        if (k === "butler") {
          pc().explosion = "";
          pc().power2 = pc().power2 || "";
        } else {
          pc().power2 = "";
          pc().weapon2 = "";
        }
        save();
        syncSheet();
        renderHints();
      });
    });
  }

  /* ---------------- 执事能力选项（按类型） ---------------- */
  function butlterPowerOpts(typeName) {
    const B = D.butler;
    if (!B) return [];
    const rows = B.powers.filter(r => r[0] === typeName);
    // 老练系「任选一项」也允许从全部里挑
    const pool = rows.length ? rows : B.powers;
    return pool.map(r => ({
      value: r[2],
      text: r[0] + "｜" + r[1] + " " + r[2],
    }));
  }

  /* ---------------- ④ 区动态字段 ---------------- */
  function buildExtraFields(p) {
    const box = $q("#extraFields");
    if (!box) return;
    const cnt = $q("#traitCount");
    const butler = isButler(p);

    if (cnt) {
      cnt.textContent = butler
        ? "执事：投两次 1D66 选特质与武器"
        : "女仆：投一次 1D66 选特质";
    }

    // 能力值投骰规则：执事与女仆不同
    const ar = document.querySelector("#attrRule");
    if (ar) {
      ar.textContent = butler
        ? "运动/爱情/技能/狡猾 2D6÷2 · 幸运 2D6÷3 · 意志 2D6"
        : "投 2D6÷3，向下取整";
    }

    // 服色标签：执事是「西装色」；发色表也不同
    const clothLbl = document.querySelector(".lbl-cloth");
    if (clothLbl) clothLbl.textContent = butler ? "西装色" : "服色";

    // ② 卡片标题
    const tt = document.querySelector("#typeTitle");
    if (tt) tt.textContent = butler ? "② 执事类型" : "② 女仆类型";
    const tc = document.querySelector("#typeCount");
    if (tc) tc.textContent = butler
      ? "重复则效果翻倍（老练系任选一项 +1）"
      : "可重复选同一项";

    if (butler) {
      box.innerHTML = [
        '<label class="f"><span>执事出身（1D6）</span>',
        '<select data-f="root" class="sel-root"></select></label>',
        '<label class="f"><span>执事能力 ①（类型1）</span>',
        '<select data-f="power" class="sel-pow"></select></label>',
        '<label class="f"><span>执事能力 ②（类型2）</span>',
        '<select data-f="power2" class="sel-pow2"></select></label>',
        '<label class="f"><span>执事武器 ①</span>',
        '<select data-f="weapon" class="sel-wpn"></select></label>',
        '<label class="f"><span>执事武器 ②</span>',
        '<select data-f="weapon2" class="sel-wpn2"></select></label>',
      ].join("");
    } else {
      box.innerHTML = [
        '<label class="f"><span>女仆出身</span>',
        '<select data-f="root" class="sel-root"></select></label>',
        '<label class="f"><span>压力爆发</span>',
        '<select data-f="explosion" class="sel-exp"></select></label>',
        '<label class="f"><span>女仆能力</span>',
        '<select data-f="power" class="sel-pow"></select></label>',
        '<label class="f"><span>女仆武器</span>',
        '<select data-f="weapon" class="sel-wpn"></select></label>',
      ].join("");
    }

    // 新生成的 select 需要重新绑事件
    if (typeof bindFieldOnce === "function") bindFieldOnce(box);
  }

  /* ---------------- 下拉填充 ---------------- */
  function fillSelect(sel, items, cur, placeholder) {
    if (!sel) return;
    const parts = ['<option value="">' + esc(placeholder) + "</option>"];
    items.forEach(function (it) {
      parts.push('<option value="' + esc(it.value) + '">' + esc(it.text) + "</option>");
    });
    sel.innerHTML = parts.join("");
    // 用 value 赋值回选，比 selected 属性可靠（innerHTML 里 selected 偶发不生效）
    sel.value = cur == null ? "" : String(cur);
    if (sel.value !== String(cur == null ? "" : cur)) {
      // 值不在选项里（旧存档 / 名称改过），退回占位并提示
      sel.selectedIndex = 0;
    }
  }

  /* ---------------- 副表联动 ---------------- */
  /* 主表条目 → 它指向的副表组名数组（来自数据里的 sub 字段） */
  function subGroupsOf(mainName) {
    const q = ALL_Q.find(x => x.name === mainName);
    return (q && Array.isArray(q.sub)) ? q.sub : null;
  }

  /* 取某张副表的行 */
  function subRows(groupName) {
    const g = D.qualities.find(x => x.group === groupName);
    return g ? g.rows : [];
  }

  /* 解析副表选中的值，两种格式：
     单表： "骰点|名称"
     多表： "组名||骰点|名称"  */
  function parseSubValue(v) {
    if (!v) return null;
    if (v.indexOf("||") >= 0) {
      const i = v.indexOf("||");
      const g = v.slice(0, i), rest = v.slice(i + 2);
      const j = rest.indexOf("|");
      return { group: g, roll: rest.slice(0, j), name: rest.slice(j + 1) };
    }
    const j = v.indexOf("|");
    if (j < 0) return null;
    return { group: "", roll: v.slice(0, j), name: v.slice(j + 1) };
  }

  /* 刷新一个槽位（q1 / q2）的副表下拉 */
  function refreshSub(slot, mainName, curSub) {
    const label = document.querySelector('[data-subslot="' + slot + '"]');
    const note = document.querySelector('[data-subnote="' + slot + '"]');
    const sel = document.querySelector('select[data-f="' + slot + 'sub"]');
    if (!label || !sel) return;

    const groups = subGroupsOf(mainName);

    if (!groups) {
      // 主表没选，或选中的不带 ★ → 收起副表
      label.hidden = true;
      if (note) note.hidden = true;
      sel.innerHTML = "";
      return;
    }

    // 显示副表槽位
    label.hidden = false;
    const lab = document.querySelector('[data-sublabel="' + slot + '"]');

    if (groups.length === 1) {
      // 单张副表：标题写死表名，直接投 1D6
      if (lab) lab.textContent = "副表：" + groups[0] + "（1D6）";
      const rows = subRows(groups[0]);
      fillSelect(sel, rows.map(r => ({ value: r.roll + "|" + r.name, text: r.roll + " " + r.name })),
        curSub, "— 投 1D6 选一项 —");
      if (note) note.hidden = true;
    } else {
      // 多张副表（51 人际关系 / 52 性癖）→ 先选表再选条目
      if (lab) lab.textContent = "副表（两张）";
      const opts = [];
      groups.forEach(g => {
        subRows(g).forEach(r => {
          opts.push({ value: g + "||" + r.roll + "|" + r.name, text: g + "｜" + r.roll + " " + r.name });
        });
      });
      fillSelect(sel, opts, curSub, "— 选一张表再选条目 —");
      if (note) {
        note.hidden = false;
        note.innerHTML = "主表 51 拆成 <b>人际关系</b> 与 <b>性癖</b> 两张副表，投 1D6 决定进哪张。";
      }
    }
  }

  function q2(sel) {
    return document.querySelector(sel);
  }

  function syncSheet() {
    const p = pc();

    const sel = $q("#pcSel");
    if (sel) {
      sel.innerHTML = PCS.map(function (x, i) {
        return '<option value="' + i + '">' + esc(x.name || "（未命名）") + "</option>";
      }).join("");
      sel.value = String(CUR);
    }

    $$("[data-f]").forEach(function (el) {
      const k = el.dataset.f;
      if (PICK_FIELDS.indexOf(k) >= 0) return;
      if (el.tagName === "SELECT") return;
      el.value = (p[k] === 0 || p[k]) ? p[k] : "";
    });

    buildExtraFields(p);
    buildKindBar(p);

    // 类型下拉：女仆 6 种 / 执事 6 种
    const types = isButler(p)
      ? (D.butler ? D.butler.types.map(r => r[1]) : [])
      : D.maidTypes.map(r => r[1]);
    const typeNames = types.map(n => ({ value: n, text: n }));
    fillSelect($q('.sel-type[data-f="type1"]'), typeNames, p.type1, "— 选择类型 —");
    fillSelect($q('.sel-type[data-f="type2"]'), typeNames, p.type2, "— 选择类型 —");

    const qOpts = ALL_Q.map(q => ({ value: q.name, text: q.roll + " " + q.name }));
    fillSelect($q('.sel-q[data-f="q1"]'), qOpts, p.q1, "— 选择特质 —");
    fillSelect($q('.sel-q[data-f="q2"]'), qOpts, p.q2, "— 选择特质 —");

    // 副表联动：根据主表选中项决定是否显示、显示哪张
    refreshSub("q1", p.q1, p.q1sub);
    refreshSub("q2", p.q2, p.q2sub);

    if (isButler(p)) {
      const B = D.butler || {};
      // 出身：1D6
      fillSelect($q(".sel-root"),
        (B.roots || []).map(r => ({ value: r[1], text: r[0] + " " + r[1] })),
        p.root, "— 选择出身 —");
      // 能力：按类型分表，两种类型各一项
      fillSelect($q(".sel-pow[data-f='power']"),
        butlterPowerOpts(p.type1), p.power, "— 类型1 能力 —");
      fillSelect($q(".sel-pow2"),
        butlterPowerOpts(p.type2), p.power2, "— 类型2 能力 —");
      // 武器：投两次 1D66
      const wOpts = D.weapons.map(r => ({ value: r[1], text: r[0] + " " + r[1] }));
      fillSelect($q(".sel-wpn[data-f='weapon']"), wOpts, p.weapon, "— 武器 1 —");
      fillSelect($q(".sel-wpn2"), wOpts, p.weapon2, "— 武器 2 —");
    } else {
      fillSelect($q(".sel-root"),
        D.roots.map(r => ({ value: r[1], text: r[0] + " " + r[1] })), p.root, "— 选择出身 —");
      fillSelect($q(".sel-exp"),
        D.explosions.map(r => ({ value: r[1], text: r[0] + " " + r[1] })), p.explosion, "— 选择爆发 —");
      fillSelect($q(".sel-pow[data-f='power']"),
        D.powers.map(r => ({ value: r[2], text: r[0] + "｜" + r[2] })), p.power, "— 选择能力 —");
      fillSelect($q(".sel-wpn[data-f='weapon']"),
        D.weapons.map(r => ({ value: r[1], text: r[0] + " " + r[1] })), p.weapon, "— 选择武器 —");
    }

    const ab = $q("#attrBox");
    if (ab) {
      const mods = typeMods(p);
      ab.innerHTML = ATTR_LIST.map(function (a) {
        const base = p.attr[a.k] || 0;
        const mod = mods[a.zh] || 0;
        const eff = Math.max(0, base + mod);
        const tag = mod
          ? '<i class="mod ' + (mod > 0 ? "up" : "dn") + '">' +
            (mod > 0 ? "+" : "") + mod + "</i>"
          : "";
        return '<label class="attr"><span class="attr-name">' + a.zh + tag + "</span>" +
          '<input class="attr-inp" data-a="' + a.k + '" type="number" min="0" max="9" value="' + base + '">' +
          '<span class="attr-eff">实际 ' + eff + "</span></label>";
      }).join("");

      Array.from(ab.querySelectorAll(".attr-inp")).forEach(function (inp) {
        inp.addEventListener("input", function () {
          p.attr[inp.dataset.a] = Math.min(9, Math.max(0, Number(inp.value) || 0));
          save();
          syncDerived();
          renderHints();
        });
      });
    }

    renderHints();
    renderOwned();
    buildPicker();
    syncDerived();
  }

  function renderHints() {
    const p = pc();

    const th = $q("#typeHint");
    if (th) {
      const mods = typeMods(p);
      const keys = Object.keys(mods).filter(k => mods[k] !== 0);
      th.innerHTML = keys.length
        ? "类型加成：" + keys.map(function (k) {
            return '<span class="tag">' + esc(k) + " " + (mods[k] > 0 ? "+" : "") + mods[k] + "</span>";
          }).join("")
        : '<span class="dim">选了类型后显示能力值修正</span>';
    }

    const ah = $q("#attrHint");
    if (ah) {
      const s = sumAttr(p);
      ah.innerHTML = s <= 9
        ? '<span class="ok">属性合计 ' + s + " ≤ 9，可在能力表里选两项</span>"
        : '<span class="dim">属性合计 ' + s + "，只能选一项女仆能力</span>";
    }

    const ph = $q("#pickHint");
    if (ph) {
      const rows = [];

      [[p.q1, p.q1sub, "特质1"], [p.q2, p.q2sub, "特质2"]].forEach(function (pair) {
        const q = ALL_Q.find(x => x.name === pair[0]);
        if (!q) return;

        // 主表条目本身的说明
        let line = '<div class="hk"><b>' + pair[2] + "・" + esc(q.name) +
          "</b>：" + esc(q.desc);

        // 若带 ★ 且选了副表，把副表条目一并显示
        const sub = parseSubValue(pair[1]);
        if (sub && sub.name) {
          const grp = sub.group || (q.sub && q.sub[0]) || "";
          const rowsOfGrp = subRows(grp);
          const hit = rowsOfGrp.find(r => r.name === sub.name);
          line += '<div class="sub-hit">└ <b>' + esc(grp) + "｜" + esc(sub.roll) + " " +
            esc(sub.name) + "</b>：" + esc(hit ? hit.desc : "") + "</div>";
        } else if (q.sub) {
          line += '<div class="sub-tip">└ 带 ★，记得投 1D6 选副表</div>';
        }

        line += "</div>";
        rows.push(line);
      });
      // 出身：执事走 butler.roots，女仆走 D.roots
      if (isButler(p)) {
        const br = (D.butler ? D.butler.roots : []).find(x => x[1] === p.root);
        if (br) rows.push('<div class="hk"><b>执事出身・' + esc(br[1]) + "</b>：" + esc(br[2]) + "</div>");
      } else {
        const r = D.roots.find(x => x[1] === p.root);
        if (r) rows.push('<div class="hk"><b>出身・' + esc(r[1]) + "</b>：" + esc(r[2]) + "</div>");
        const e = D.explosions.find(x => x[1] === p.explosion);
        if (e) rows.push('<div class="hk"><b>爆发・' + esc(e[1]) + "</b>：" + esc(e[2]) + "</div>");
      }

      if (isButler(p)) {
        // 双能力
        const BP = (D.butler ? D.butler.powers : []);
        [[p.power, "执事能力①"], [p.power2, "执事能力②"]].forEach(function (pair) {
          if (!pair[0]) return;
          const hit = BP.find(x => x[2] === pair[0]);
          rows.push('<div class="hk"><b>' + pair[1] + "・" + esc(pair[0]) + "</b>：" +
            esc(hit ? hit[3] : "") + "</div>");
        });
        // 双武器
        [[p.weapon, "武器①"], [p.weapon2, "武器②"]].forEach(function (pair) {
          if (!pair[0]) return;
          const hit = D.weapons.find(x => x[1] === pair[0]);
          rows.push('<div class="hk"><b>' + pair[1] + "・" + esc(pair[0]) + "</b>：" +
            esc(hit ? hit[2] : "") + "</div>");
        });
      } else {
        const w = D.powers.find(x => x[2] === p.power);
        if (w) rows.push('<div class="hk"><b>能力・' + esc(w[2]) + "</b>：" + esc(w[3]) + "</div>");
        const n = D.weapons.find(x => x[1] === p.weapon);
        if (n) rows.push('<div class="hk"><b>武器・' + esc(n[1]) + "</b>：" + esc(n[2]) + "</div>");
      }
      ph.innerHTML = rows.length ? rows.join("")
        : '<span class="dim">选完后这里显示具体说明</span>';
    }
  }

  function syncDerived() {
    const p = pc();
    const sp = spirit(p);
    const st = Number(p.stress) || 0;
    const butler = isButler(p);

    function put(id, v) { const el = $q("#" + id); if (el) el.textContent = v; }
    put("sSum", sumAttr(p));
    put("sSpirit", sp);
    put("sFavor", startFavor(p));
    put("sStress", st + " / " + sp);

    const bar = $q("#stressBar");
    if (bar) {
      const pct = sp > 0 ? Math.min(100, (st / sp) * 100) : (st > 0 ? 100 : 0);
      // 执事没有压力爆发，超过上限只是「必须立刻消耗宠爱」
      const over = sp > 0 && st > sp;
      const cls = over ? "over" : (pct > 70 ? "warn" : "");
      let tail = "";
      if (over) tail = butler ? "　⚠ 需立刻消耗宠爱降至上限以下" : "　⚠ 压力爆发中";
      bar.innerHTML =
        '<div class="sbar ' + cls + '"><i style="width:' + pct + '%"></i></div>' +
        '<div class="sbar-txt">' + st + " / " + sp + tail + "</div>";
    }

    const stt = $q("#sState");
    if (stt) {
      if (!p.name) {
        stt.innerHTML = '<span class="s-dim">先起个名字吧</span>';
      } else if (butler) {
        stt.innerHTML = (sp > 0 && st > sp)
          ? '<span class="s-bad">压力超上限：消耗宠爱降压（执事无爆发）</span>'
          : '<span class="s-ok">状态正常（执事 · 无压力爆发）</span>';
      } else if (isExploding(p)) {
        stt.innerHTML = '<span class="s-bad">压力爆发：' + esc(p.explosion || "未设定") + "</span>";
      } else {
        stt.innerHTML = '<span class="s-ok">状态正常</span>';
      }
    }

    const tips = $q("#sTips");
    if (tips) {
      const t = [];
      if (sumAttr(p) === 0) t.push("能力值还没填，可以先到「角色创建」投骰。");
      if (!p.q1) t.push("特殊特质至少选一项。");
      if (butler) {
        if (!p.power) t.push("执事要两项能力——每种类型各投 1D6。");
        if (!p.power2) t.push("第二项执事能力还没选（对应类型 2）。");
        t.push("执事没有压力爆发，压力过线只能烧宠爱压下去。");
        t.push("与主人或女仆战斗自动落败（诱惑不算），除非主人下令。");
        t.push("降能力换宠爱时，只按「新值 × 5」算（女仆是 × 10）。");
      } else if (!p.power) {
        t.push("别忘女仆能力——那是角色的招牌技。");
      }
      if ((p.attr.aff || 0) === 0) t.push("爱情为 0 时初始宠爱也是 0，开局会很艰难。");
      tips.innerHTML = t.length ? "· " + t.join("<br>· ") : "";
    }
  }

  function buildPicker() {
    const inp = $q("#pickQ");
    const list = $q("#pickList");
    if (!inp || !list) return;

    // 类别筛选状态
    let tab = "all";

    // 池子：带描述，供悬停提示与搜索
    const POOL = ALL_COSTUME.map(c => ({
      kind: "服装", no: c.no, name: c.name,
      desc: [c.effect, c.notes].filter(Boolean).join("　／　"),
      cost: c.cost || "",
    })).concat(ALL_GOOD.map(g => ({
      kind: "道具", no: g.no, name: g.name,
      desc: g.desc || g.effect || "",
      cost: "",
    })));

    function draw() {
      const k = (inp.value || "").trim().toLowerCase();

      let pool = POOL;
      if (tab !== "all") pool = pool.filter(x => x.kind === tab);
      if (k) {
        pool = pool.filter(x =>
          x.name.toLowerCase().indexOf(k) >= 0 ||
          String(x.no).indexOf(k) >= 0 ||
          x.desc.toLowerCase().indexOf(k) >= 0);
      }

      const hits = pool;   // 不再截断，全部显示

      if (!hits.length) {
        list.innerHTML = '<div class="dim" style="padding:12px">没找到</div>';
        return;
      }

      list.innerHTML = hits.map(function (x) {
        const tip = esc(x.desc || "（无描述）");
        return '<button class="pick-item" data-add="' + esc(x.kind) + "|" +
          esc(x.no) + "|" + esc(x.name) + '" data-tip="' + tip + '">' +
          '<span class="tag">' + esc(x.kind) + "</span><b>" + esc(x.name) +
          "</b><small>#" + esc(x.no) + "</small></button>";
      }).join("");

      Array.from(list.querySelectorAll("[data-add]")).forEach(function (btn) {
        // 桌面：悬停看描述；触屏：长按看描述
        btn.addEventListener("mouseenter", function () { showTip(btn); });
        btn.addEventListener("mouseleave", hideTip);

        let pressTimer = null;
        btn.addEventListener("touchstart", function () {
          pressTimer = setTimeout(function () { showTip(btn); }, 350);
        }, { passive: true });
        btn.addEventListener("touchend", function () {
          if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
        });
        btn.addEventListener("touchcancel", hideTip, { passive: true });

        btn.addEventListener("click", function () {
          const parts = btn.dataset.add.split("|");
          const p = pc();
          p.owned = p.owned || [];
          if (p.owned.some(x => x.no === parts[1] && x.kind === parts[0])) return;
          p.owned.push({ kind: parts[0], no: parts[1], name: parts[2] });
          save();
          renderOwned();
          hideTip();
        });
      });
    }

    /* ---------- 浮层 ---------- */
    let tipEl = null;
    function ensureTip() {
      if (!tipEl) {
        tipEl = document.createElement("div");
        tipEl.id = "pickTip";
        document.body.appendChild(tipEl);
      }
      return tipEl;
    }
    function showTip(btn) {
      const el = ensureTip();
      el.textContent = btn.dataset.tip || "（无描述）";
      el.classList.add("on");

      const r = btn.getBoundingClientRect();
      el.style.left = "0px";
      el.style.top = "0px";
      const w = el.offsetWidth, h = el.offsetHeight;

      let left = r.left;
      if (left + w > window.innerWidth - 12) left = Math.max(8, window.innerWidth - w - 12);
      let top = r.top - h - 8;
      if (top < 8) top = r.bottom + 8;

      el.style.left = left + "px";
      el.style.top = top + "px";
    }
    function hideTip() {
      if (tipEl) tipEl.classList.remove("on");
    }

    // 滚动时收起浮层
    list.addEventListener("scroll", hideTip, { passive: true });
    window.addEventListener("scroll", hideTip, { passive: true });

    // 类别切换按钮
    const bar = $q("#pickTabs");
    if (bar) {
      Array.from(bar.querySelectorAll("[data-tab]")).forEach(function (b) {
        b.addEventListener("click", function () {
          tab = b.dataset.tab;
          Array.from(bar.querySelectorAll("[data-tab]")).forEach(function (x) {
            x.classList.toggle("on", x === b);
          });
          draw();
        });
      });
    }

    inp.addEventListener("input", draw);
    draw();
  }

  function renderOwned() {
    const box = $q("#owned");
    if (!box) return;
    const owned = pc().owned || [];
    if (!owned.length) {
      box.innerHTML = '<div class="dim" style="padding:14px 0">还没有装备或道具。</div>';
      return;
    }
    box.innerHTML = '<div class="owned-head">已持有 ' + owned.length + " 件</div>" +
      owned.map(function (x, i) {
        return '<span class="chip"><span class="tag">' + esc(x.kind) + "</span>" + esc(x.name) +
          '<button class="chip-x" data-rm="' + i + '" title="移除">×</button></span>';
      }).join("");

    Array.from(box.querySelectorAll("[data-rm]")).forEach(function (b) {
      b.addEventListener("click", function () {
        pc().owned.splice(Number(b.dataset.rm), 1);
        save();
        renderOwned();
      });
    });
  }

  function download(name, content, mime) {
    const blob = new Blob([content], { type: mime + ";charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = String(name).replace(/[\\/:*?"<>|]/g, "_");
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

  function exportJSON() {
    download((pc().name || "女仆角色卡") + ".json",
      JSON.stringify({
        format: "maid-rpg-pc", version: 1,
        exportedAt: new Date().toISOString(), chars: PCS,
      }, null, 2),
      "application/json");
  }

  function exportMarkdown() {
    const p = pc();
    const mods = typeMods(p);
    function line(a, b) { return "| " + a + " | " + (b || "—") + " |"; }

    let md = "# " + (p.name || "（未命名）") + "\n\n";
    md += "> MAID: The Role-Playing Game · 角色卡\n\n";
    md += "## 基本信息\n\n| 项目 | 内容 |\n| --- | --- |\n";
    md += line("玩家", p.player) + "\n";
    md += line("年龄", p.age) + "\n";
    md += line("性别", p.gender) + "\n";
    md += line(isButler(p) ? "执事类型" : "女仆类型",
      [p.type1, p.type2].filter(Boolean).join(" / ")) + "\n";
    md += line(isButler(p) ? "西装色" : "服色", p.colorCloth) + "\n";
    md += line("眼色", p.colorEye) + "\n";
    md += line("发色", p.colorHair) + "\n";
    md += line("形象", p.look) + "\n\n";

    md += "## 能力值\n\n| 能力 | 基础 | 类型修正 | 实际 |\n| --- | --- | --- | --- |\n";
    ATTR_LIST.forEach(function (a) {
      const m = mods[a.zh] || 0;
      md += "| " + a.zh + "（" + a.en + "） | " + (p.attr[a.k] || 0) +
        " | " + (m ? (m > 0 ? "+" + m : m) : "—") +
        " | " + attrEff(p, a.zh) + " |\n";
    });
    md += "\n**属性合计**：" + sumAttr(p) + "　**精神**：" + spirit(p) +
      "　**初始宠爱**：" + startFavor(p) + "\n\n";

    md += "## 特质与能力\n\n| 项目 | 内容 |\n| --- | --- |\n";

    // 特质若带副表，把副表条目并进同一格
    function qCell(main, subVal) {
      if (!main) return "";
      let s = main;
      const sub = parseSubValue(subVal);
      if (sub && sub.name) {
        const grp = sub.group || ((ALL_Q.find(x => x.name === main) || {}).sub || [""])[0];
        s += "<br>└ " + grp + "｜" + sub.roll + " " + sub.name;
      } else {
        const q = ALL_Q.find(x => x.name === main);
        if (q && q.sub) s += "<br>└ （未选副表）";
      }
      return s;
    }

    md += line("特殊特质 1", qCell(p.q1, p.q1sub)) + "\n";
    md += line("特殊特质 2", qCell(p.q2, p.q2sub)) + "\n";

    if (isButler(p)) {
      md += line("执事出身", p.root) + "\n";
      md += line("执事能力 ①", p.power) + "\n";
      md += line("执事能力 ②", p.power2) + "\n";
      md += line("执事武器 ①", p.weapon) + "\n";
      md += line("执事武器 ②", p.weapon2) + "\n\n";
    } else {
      md += line("女仆出身", p.root) + "\n";
      md += line("压力爆发", p.explosion) + "\n";
      md += line("女仆能力", p.power) + "\n";
      md += line("女仆武器", p.weapon) + "\n\n";
    }

    md += "## 当前状态\n\n";
    md += "- 压力：" + (p.stress || 0) + " / " + spirit(p) + "\n";
    md += "- 宠爱：" + (p.favor || 0) + "\n";
    if (isButler(p)) {
      md += "- 状态：" +
        ((spirit(p) > 0 && (p.stress || 0) > spirit(p))
          ? "**压力超上限**（执事无压力爆发，须消耗宠爱降压）"
          : "正常（执事 · 无压力爆发）") + "\n\n";
    } else {
      md += "- 状态：" + (isExploding(p) ? "**压力爆发中**" : "正常") + "\n\n";
    }

    if ((p.owned || []).length) {
      md += "## 持有装备与道具\n\n";
      p.owned.forEach(function (x) { md += "- [" + x.kind + "] " + x.name + "（#" + x.no + "）\n"; });
      md += "\n";
    }
    if (p.story) md += "## 人物小传\n\n" + p.story + "\n";

    download((p.name || (isButler(p) ? "执事角色卡" : "女仆角色卡")) + ".md",
      md, "text/markdown");
  }


  /* ============================================================
     Markdown 导入
     ------------------------------------------------------------
     读得懂本站导出的格式，也能容忍玩家手改：
       · 「—」视为空值
       · 表格顺序不限，靠标签认字段
       · 特质格里的 "<br>└ 组｜骰点 名称" 会还原成副表选择
     ============================================================ */

  /* 表格单元格集合：返回 { 标签: 值 } */
  function parseKVTable(block) {
    const map = {};
    block.split("\n").forEach(function (ln) {
      const t = ln.trim();
      if (!t.startsWith("|")) return;
      const cells = t.replace(/^\|/, "").replace(/\|$/, "").split("|")
        .map(function (c) { return c.trim(); });
      if (cells.length < 2) return;
      // 跳过表头与分隔行
      if (/^[-:\s]+$/.test(cells[0])) return;
      if (cells[0] === "项目" || cells[0] === "能力" || cells[0] === "标签") return;
      map[cells[0]] = cells[1];
    });
    return map;
  }

  /* 「—」/空 → "" */
  function val(v) {
    if (v == null) return "";
    let s = String(v).replace(/<br\s*\/?>/gi, "\n").trim();
    if (s === "—" || s === "-" || s === "–") return "";
    return s;
  }

  /* 从「44 口音｜3 武士腔」还原成 主名 + 副表值 */
  function splitSubCell(cell) {
    // 可能形态：
    //   "44 口音｜3 武士腔"
    //   "44 口音｜3 武士腔" 前面可能还有主表名 + <br>└
    const txt = String(cell || "");
    const m = /(?:^|\n)└\s*([^\n｜]+)｜\s*(\d+)\s+([^\n]+)/.exec(txt);
    if (!m) return { sub: "" };
    const group = m[1].trim();
    const roll = m[2].trim();
    const name = m[3].trim();
    // 单表还是多表，取决于主表条目
    return { group: group, roll: roll, name: name, raw: group + "｜" + roll + " " + name };
  }

  /* 主名（去掉 <br>└ 之后的部分） */
  function mainNameOf(cell) {
    return String(cell || "").split(/<br\s*\/?>/i)[0].replace(/└.*$/s, "").trim();
  }

  /* 主解析：一段 markdown → PC 对象 */
  function parseMarkdownCard(md) {
    const p = blankPC();

    // ---- 标题 = 角色名
    const hm = /^#\s+(.+)$/m.exec(md);
    if (hm) p.name = hm[1].trim().replace(/（未命名）/, "");

    // ---- 判断女仆 / 执事
    if (/执事类型|执事出身|执事能力/.test(md)) p.kind = "butler";

    // ---- 按 ## 切段
    const secs = {};
    let cur = "__head__";
    md.split("\n").forEach(function (ln) {
      const h = /^##\s+(.+?)\s*$/.exec(ln);
      if (h) { cur = h[1].trim(); secs[cur] = ""; return; }
      if (secs[cur] != null) secs[cur] += ln + "\n";
    });

    // ---- 基本信息
    const base = parseKVTable(secs["基本信息"] || "");
    p.player = val(base["玩家"]);
    p.age = val(base["年龄"]);
    p.gender = val(base["性别"]);
    p.colorEye = val(base["眼色"]);
    p.colorHair = val(base["发色"]);
    p.look = val(base["形象"]);
    p.colorCloth = val(base["服色"]) || val(base["西装色"]);

    const typeStr = val(base["女仆类型"]) || val(base["执事类型"]);
    if (typeStr) {
      const parts = typeStr.split(/\s*\/\s*/).filter(Boolean);
      p.type1 = parts[0] || "";
      p.type2 = parts[1] || "";
    }

    // ---- 能力值
    (secs["能力值"] || "").split("\n").forEach(function (ln) {
      const t = ln.trim();
      if (!t.startsWith("|")) return;
      const cells = t.replace(/^\|/, "").replace(/\|$/, "").split("|")
        .map(function (c) { return c.trim(); });
      if (cells.length < 2) return;
      // 首列形如「运动（Athletics）」
      const m = /^([^（(]+)/.exec(cells[0]);
      if (!m) return;
      const zh = m[1].trim();
      const a = ATTR_LIST.find(function (x) { return x.zh === zh; });
      if (!a) return;
      const n = parseInt(cells[1], 10);
      if (isFinite(n)) p.attr[a.k] = Math.min(9, Math.max(0, n));
    });

    // ---- 特质与能力
    const tr = parseKVTable(secs["特质与能力"] || "");

    function takeQuality(cell, idx) {
      const mainName = mainNameOf(cell);
      // 精确匹配已有条目
      const hit = ALL_Q.find(function (q) { return q.name === mainName; });
      const name = hit ? hit.name : mainName;
      if (idx === 1) p.q1 = name; else p.q2 = name;

      const sub = splitSubCell(cell);
      if (sub.name) {
        const groups = hit && hit.sub ? hit.sub : [];
        // 单表存 "roll|name"；多表存 "group||roll|name"
        const v = (groups.length > 1 || (sub.group && groups.length === 1 && sub.group !== groups[0]))
          ? sub.group + "||" + sub.roll + "|" + sub.name
          : sub.roll + "|" + sub.name;
        if (idx === 1) p.q1sub = v; else p.q2sub = v;
      }
    }
    takeQuality(val(tr["特殊特质 1"]), 1);
    takeQuality(val(tr["特殊特质 2"]), 2);

    if (p.kind === "butler") {
      p.root = val(tr["执事出身"]);
      p.power = val(tr["执事能力 ①"]) || val(tr["执事能力 1"]);
      p.power2 = val(tr["执事能力 ②"]) || val(tr["执事能力 2"]);
      p.weapon = val(tr["执事武器 ①"]) || val(tr["执事武器 1"]);
      p.weapon2 = val(tr["执事武器 ②"]) || val(tr["执事武器 2"]);
    } else {
      p.root = val(tr["女仆出身"]) || val(tr["出身"]);
      p.explosion = val(tr["压力爆发"]);
      p.power = val(tr["女仆能力"]) || val(tr["能力"]);
      p.weapon = val(tr["女仆武器"]) || val(tr["武器"]);
    }

    // ---- 当前状态
    const st = secs["当前状态"] || "";
    const ms = /压力[：:]\s*(\d+)/.exec(st);
    if (ms) p.stress = Math.max(0, parseInt(ms[1], 10) || 0);
    const mf = /宠爱[：:]\s*(-?\d+)/.exec(st);
    if (mf) p.favor = Math.max(0, parseInt(mf[1], 10) || 0);

    // ---- 持有装备
    const ow = secs["持有装备与道具"] || "";
    ow.split("\n").forEach(function (ln) {
      const m = /-\s*\[([^\]]+)\]\s*(.+?)（#([^）]+)）/.exec(ln);
      if (m) p.owned.push({ kind: m[1].trim(), name: m[2].trim(), no: m[3].trim() });
    });

    // ---- 小传
    const bio = (secs["人物小传"] || "").trim();
    if (bio) p.story = bio;

    return normalizePC(p);
  }

  function importMarkdown() {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = ".md,.markdown,.txt,text/markdown";
    inp.addEventListener("change", function () {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.addEventListener("load", function () {
        try {
          const card = parseMarkdownCard(String(rd.result));
          if (!card.name && !card.type1 && sumAttr(card) === 0) {
            throw new Error("empty");
          }

          // 收集对不上的条目，导入后提示（避免悄悄丢字段）
          const warn = [];
          const qNames = ALL_Q.map(x => x.name);
          [[card.q1, "特质1"], [card.q2, "特质2"]].forEach(function (pr) {
            if (pr[0] && qNames.indexOf(pr[0]) < 0) warn.push(pr[1] + "：「" + pr[0] + "」不在特质表里");
          });
          const chk = [
            [card.root, isButler(card) ? (D.butler ? D.butler.roots.map(r => r[1]) : []) : D.roots.map(r => r[1]), "出身"],
            [card.power, isButler(card) ? (D.butler ? D.butler.powers.map(r => r[2]) : []) : D.powers.map(r => r[2]), "能力"],
            [card.weapon, D.weapons.map(r => r[1]), "武器"],
          ];
          chk.forEach(function (t) {
            if (t[0] && t[1].indexOf(t[0]) < 0) warn.push(t[2] + "：「" + t[0] + "」不在表里");
          });
          if (!isButler(card) && card.explosion && !D.explosions.find(r => r[1] === card.explosion)) {
            warn.push("压力爆发：「" + card.explosion + "」不在表里");
          }
          // 询问：覆盖当前卡还是新建
          const cur = pc();
          const overwrite = cur.name || cur.type1 || sumAttr(cur) > 0
            ? confirm("检测到当前已有角色卡。\n\n确定 = 覆盖当前卡\n取消 = 作为新卡加入")
            : true;

          if (overwrite) {
            card.id = cur.id;
            PCS[CUR] = card;
          } else {
            PCS.push(card);
            CUR = PCS.length - 1;
          }
          save();
          bootSheet();
          renderHints();

          if (warn.length) {
            setTimeout(function () {
              alert("导入完成，但有几项在原表里找不到（可能是自编条目或改过名）：\n\n" +
                warn.join("\n") + "\n\n这些项已保留在存档里，你可以手动重选。");
            }, 200);
          }
        } catch (e) {
          alert("这个 Markdown 读不了。\n\n请确认是用本站「导出 Markdown」生成的角色卡。");
        }
      });
      rd.readAsText(f, "utf-8");
    });
    inp.click();
  }

  function importJSON() {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = ".json,application/json";
    inp.addEventListener("change", function () {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.addEventListener("load", function () {
        try {
          const j = JSON.parse(rd.result);
          const list = j.chars || (Array.isArray(j) ? j : [j]);
          if (!Array.isArray(list) || !list.length) throw new Error("empty");
          PCS = list.map(normalizePC);
          CUR = 0;
          save();
          bootSheet();
        } catch (e) {
          alert("这个文件读不了，确认是用本站导出的 JSON 吗？");
        }
      });
      rd.readAsText(f, "utf-8");
    });
    inp.click();
  }

  /* 给容器内尚未绑定过的 [data-f] 挂事件（动态字段复用） */
  function bindFieldOnce(root) {
    const scope = root || document;
    Array.from(scope.querySelectorAll("[data-f]")).forEach(function (el) {
      if (el.dataset.bound === "1") return;
      el.dataset.bound = "1";
      const k = el.dataset.f;
      const ev = (el.tagName === "SELECT") ? "change" : "input";
      el.addEventListener(ev, function () {
        let v = el.value;
        if (k === "stress" || k === "favor") v = Math.max(0, Number(v) || 0);
        pc()[k] = v;

        // 主表换项 → 清空旧副表选择，避免串味
        if (k === "q1" || k === "q2") {
          pc()[k + "sub"] = "";
          save();
          refreshSub(k, v, "");
          renderHints();
          return;
        }
        save();

        // 执事类型变了 → 能力下拉要跟着换表
        if ((k === "type1" || k === "type2") && isButler(pc())) {
          if (k === "type1") {
            pc().power = "";
            fillSelect($q(".sel-pow[data-f='power']"),
              butlterPowerOpts(pc().type1), "", "— 类型1 能力 —");
          } else {
            pc().power2 = "";
            fillSelect($q(".sel-pow2"),
              butlterPowerOpts(pc().type2), "", "— 类型2 能力 —");
          }
          save();
          renderHints();
          syncDerived2();
          refreshAttr();
          return;
        }

        if (PICK_FIELDS.indexOf(k) >= 0) renderHints();
        if (k === "type1" || k === "type2") { renderHints(); syncDerived2(); refreshAttr(); }
        if (k === "stress") syncDerived();
        if (k === "name") {
          const s = $q("#pcSel");
          if (s && s.options[CUR]) s.options[CUR].textContent = v || "（未命名）";
        }
      });
    });
  }

  function bindSheet() {
    bindFieldOnce(document);

    const sel = $q("#pcSel");
    if (sel) sel.addEventListener("change", function () { CUR = Number(sel.value); bootSheet(); });

    const nw = $q("#btnNew");
    if (nw) nw.addEventListener("click", function () {
      PCS.push(blankPC()); CUR = PCS.length - 1; save(); bootSheet();
    });

    const nb = $q("#btnNewButler");
    if (nb) nb.addEventListener("click", function () {
      const c = blankPC();
      c.kind = "butler";
      c.gender = "男";
      PCS.push(c); CUR = PCS.length - 1; save(); bootSheet();
    });

    const dup = $q("#btnDup");
    if (dup) dup.addEventListener("click", function () {
      const c = JSON.parse(JSON.stringify(pc()));
      c.id = blankPC().id;
      c.name = (c.name || "") + "（副本）";
      PCS.splice(CUR + 1, 0, c); CUR++; save(); bootSheet();
    });

    const del = $q("#btnDel");
    if (del) del.addEventListener("click", function () {
      if (PCS.length <= 1) { alert("至少保留一张卡。"); return; }
      if (!confirm("删除「" + (pc().name || "未命名") + "」？不可撤销。")) return;
      PCS.splice(CUR, 1); CUR = Math.max(0, CUR - 1); save(); bootSheet();
    });

    const ej = $q("#btnExpJson");
    if (ej) ej.addEventListener("click", exportJSON);
    const em = $q("#btnExpMd");
    if (em) em.addEventListener("click", exportMarkdown);
    const im = $q("#btnImport");
    if (im) im.addEventListener("click", importJSON);

    const imm = $q("#btnImportMd");
    if (imm) imm.addEventListener("click", importMarkdown);
  }

  function syncDerived2() { syncDerived(); }

  /* 只重绘「能力值」卡片，不动其他控件 */
  function refreshAttr() {
    const ab = document.querySelector("#attrBox");
    if (!ab) return;
    const p = pc();
    const mods = typeMods(p);
    ab.innerHTML = ATTR_LIST.map(function (a) {
      const base = p.attr[a.k] || 0;
      const mod = mods[a.zh] || 0;
      const eff = Math.max(0, base + mod);
      const tag = mod
        ? '<i class="mod ' + (mod > 0 ? "up" : "dn") + '">' +
          (mod > 0 ? "+" : "") + mod + "</i>"
        : "";
      return '<label class="attr"><span class="attr-name">' + a.zh + tag + "</span>" +
        '<input class="attr-inp" data-a="' + a.k + '" type="number" min="0" max="9" value="' + base + '">' +
        '<span class="attr-eff">实际 ' + eff + "</span></label>";
    }).join("");
    Array.from(ab.querySelectorAll(".attr-inp")).forEach(function (inp) {
      inp.addEventListener("input", function () {
        p.attr[inp.dataset.a] = Math.min(9, Math.max(0, Number(inp.value) || 0));
        save();
        syncDerived();
        renderHints();
      });
    });
  }

  function bootSheet() {
    syncSheet();
    bindSheet();
  }

  window.renderSheet = renderSheet;
  window.bootSheet = bootSheet;
  // 调试/测试钩子：可直接把 markdown 文本丢进来解析
  window.__parseMD = parseMarkdownCard;
})();
