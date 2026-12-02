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
  const PICK_FIELDS = ["type1", "type2", "q1", "q2", "q1sub", "q2sub", "root", "explosion", "power", "weapon"];

  function blankPC() {
    return {
      id: "pc" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: "", player: "", age: "", gender: "",
      type1: "", type2: "",
      colorCloth: "", colorEye: "", colorHair: "", look: "",
      attr: { ath: 0, aff: 0, skl: 0, cun: 0, lck: 0, wil: 0 },
      q1: "", q2: "", q1sub: "", q2sub: "", root: "", explosion: "", power: "", weapon: "",
      stress: 0, favor: 0, story: "", owned: [],
    };
  }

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
    // 字符串字段兜底
    ["name", "player", "age", "gender", "type1", "type2",
     "colorCloth", "colorEye", "colorHair", "look",
     "q1", "q2", "q1sub", "q2sub", "root", "explosion", "power", "weapon", "story"]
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
    [p.type1, p.type2].forEach(function (tn) {
      if (!tn) return;
      const row = D.maidTypes.find(function (r) { return r[1] === tn; });
      if (!row) return;
      const re = /([^\s\/+／]+?)\s*([+-]\d+)/g;
      let m;
      while ((m = re.exec(String(row[2]))) !== null) {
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
      '<p class="sec-desc">填完可导出 JSON（能再导入）或 Markdown（可直接打印）。改动自动存在本机。</p>',

      '<div class="sheet-bar">',
      '<select id="pcSel" class="pc-sel"></select>',
      '<button class="btn" id="btnNew">＋ 新建</button>',
      '<button class="btn" id="btnDup">复制</button>',
      '<button class="btn btn-danger" id="btnDel">删除</button>',
      '<span class="spacer"></span>',
      '<button class="btn btn-ghost" id="btnImport">导入 JSON</button>',
      '<button class="btn btn-primary" id="btnExpJson">导出 JSON</button>',
      '<button class="btn btn-primary" id="btnExpMd">导出 Markdown</button>',
      '</div>',

      '<div class="sheet-grid">',
      '<div class="sheet-main">',

      '<div class="card"><div class="card-head"><span>① 基本信息</span></div>',
      '<div class="card-body pad"><div class="fgrid">',
      '<label class="f"><span>角色名</span><input data-f="name" type="text" placeholder="例：迪普·西克娜"></label>',
      '<label class="f"><span>玩家</span><input data-f="player" type="text"></label>',
      '<label class="f"><span>年龄</span><input data-f="age" type="text"></label>',
      '<label class="f"><span>性别</span><input data-f="gender" type="text"></label>',
      '<label class="f"><span>服色</span><input data-f="colorCloth" type="text"></label>',
      '<label class="f"><span>眼色</span><input data-f="colorEye" type="text"></label>',
      '<label class="f"><span>发色</span><input data-f="colorHair" type="text"></label>',
      '</div>',
      '<div class="fgrid one"><label class="f wide"><span>形象 / 外貌</span>',
      '<input data-f="look" type="text" placeholder="一句话形容她的样子"></label></div>',
      '</div></div>',

      '<div class="card"><div class="card-head"><span>② 女仆类型</span>',
      '<span class="count">可重复选同一项</span></div>',
      '<div class="card-body pad"><div class="fgrid">',
      '<label class="f"><span>类型 1</span><select data-f="type1" class="sel-type"></select></label>',
      '<label class="f"><span>类型 2</span><select data-f="type2" class="sel-type"></select></label>',
      '</div><div id="typeHint" class="hint-box"></div></div></div>',

      '<div class="card"><div class="card-head"><span>③ 能力值</span>',
      '<span class="count">投 2D6÷3，向下取整</span></div>',
      '<div class="card-body pad"><div class="attrs" id="attrBox"></div>',
      '<div id="attrHint" class="hint-box"></div></div></div>',

      '<div class="card"><div class="card-head"><span>④ 特质 · 出身 · 爆发 · 能力</span></div>',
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

      '<div class="fgrid" style="margin-top:4px">',
      '<label class="f"><span>女仆出身</span><select data-f="root" class="sel-root"></select></label>',
      '<label class="f"><span>压力爆发</span><select data-f="explosion" class="sel-exp"></select></label>',
      '<label class="f"><span>女仆能力</span><select data-f="power" class="sel-pow"></select></label>',
      '<label class="f"><span>女仆武器</span><select data-f="weapon" class="sel-wpn"></select></label>',
      '</div><div id="pickHint" class="hint-box"></div></div></div>',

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

    const typeNames = D.maidTypes.map(r => ({ value: r[1], text: r[1] }));
    fillSelect($q('.sel-type[data-f="type1"]'), typeNames, p.type1, "— 选择类型 —");
    fillSelect($q('.sel-type[data-f="type2"]'), typeNames, p.type2, "— 选择类型 —");

    const qOpts = ALL_Q.map(q => ({ value: q.name, text: q.roll + " " + q.name }));
    fillSelect($q('.sel-q[data-f="q1"]'), qOpts, p.q1, "— 选择特质 —");
    fillSelect($q('.sel-q[data-f="q2"]'), qOpts, p.q2, "— 选择特质 —");

    // 副表联动：根据主表选中项决定是否显示、显示哪张
    refreshSub("q1", p.q1, p.q1sub);
    refreshSub("q2", p.q2, p.q2sub);

    fillSelect($q(".sel-root"),
      D.roots.map(r => ({ value: r[1], text: r[0] + " " + r[1] })), p.root, "— 选择出身 —");
    fillSelect($q(".sel-exp"),
      D.explosions.map(r => ({ value: r[1], text: r[0] + " " + r[1] })), p.explosion, "— 选择爆发 —");
    fillSelect($q(".sel-pow"),
      D.powers.map(r => ({ value: r[2], text: r[0] + "｜" + r[2] })), p.power, "— 选择能力 —");
    fillSelect($q(".sel-wpn"),
      D.weapons.map(r => ({ value: r[1], text: r[0] + " " + r[1] })), p.weapon, "— 选择武器 —");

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
      const r = D.roots.find(x => x[1] === p.root);
      if (r) rows.push('<div class="hk"><b>出身・' + esc(r[1]) + "</b>：" + esc(r[2]) + "</div>");
      const e = D.explosions.find(x => x[1] === p.explosion);
      if (e) rows.push('<div class="hk"><b>爆发・' + esc(e[1]) + "</b>：" + esc(e[2]) + "</div>");
      const w = D.powers.find(x => x[2] === p.power);
      if (w) rows.push('<div class="hk"><b>能力・' + esc(w[2]) + "</b>：" + esc(w[3]) + "</div>");
      const n = D.weapons.find(x => x[1] === p.weapon);
      if (n) rows.push('<div class="hk"><b>武器・' + esc(n[1]) + "</b>：" + esc(n[2]) + "</div>");
      ph.innerHTML = rows.length ? rows.join("")
        : '<span class="dim">选完后这里显示具体说明</span>';
    }
  }

  function syncDerived() {
    const p = pc();
    const sp = spirit(p);
    const st = Number(p.stress) || 0;

    function put(id, v) { const el = $q("#" + id); if (el) el.textContent = v; }
    put("sSum", sumAttr(p));
    put("sSpirit", sp);
    put("sFavor", startFavor(p));
    put("sStress", st + " / " + sp);

    const bar = $q("#stressBar");
    if (bar) {
      const pct = sp > 0 ? Math.min(100, (st / sp) * 100) : (st > 0 ? 100 : 0);
      const cls = isExploding(p) ? "over" : (pct > 70 ? "warn" : "");
      bar.innerHTML =
        '<div class="sbar ' + cls + '"><i style="width:' + pct + '%"></i></div>' +
        '<div class="sbar-txt">' + st + " / " + sp +
        (isExploding(p) ? "　⚠ 压力爆发中" : "") + "</div>";
    }

    const stt = $q("#sState");
    if (stt) {
      if (!p.name) stt.innerHTML = '<span class="s-dim">先给她起个名字吧</span>';
      else if (isExploding(p)) stt.innerHTML =
        '<span class="s-bad">压力爆发：' + esc(p.explosion || "未设定") + "</span>";
      else stt.innerHTML = '<span class="s-ok">状态正常</span>';
    }

    const tips = $q("#sTips");
    if (tips) {
      const t = [];
      if (sumAttr(p) === 0) t.push("能力值还没填，可以先到「角色创建」投骰。");
      if (!p.q1) t.push("特殊特质至少选一项。");
      if (!p.power) t.push("别忘女仆能力——那是角色的招牌技。");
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
    md += line("女仆类型", [p.type1, p.type2].filter(Boolean).join(" / ")) + "\n";
    md += line("服色", p.colorCloth) + "\n";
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
    md += line("女仆出身", p.root) + "\n";
    md += line("压力爆发", p.explosion) + "\n";
    md += line("女仆能力", p.power) + "\n";
    md += line("女仆武器", p.weapon) + "\n\n";

    md += "## 当前状态\n\n";
    md += "- 压力：" + (p.stress || 0) + " / " + spirit(p) + "\n";
    md += "- 宠爱：" + (p.favor || 0) + "\n";
    md += "- 状态：" + (isExploding(p) ? "**压力爆发中**" : "正常") + "\n\n";

    if ((p.owned || []).length) {
      md += "## 持有装备与道具\n\n";
      p.owned.forEach(function (x) { md += "- [" + x.kind + "] " + x.name + "（#" + x.no + "）\n"; });
      md += "\n";
    }
    if (p.story) md += "## 人物小传\n\n" + p.story + "\n";

    download((p.name || "女仆角色卡") + ".md", md, "text/markdown");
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

  function bindSheet() {
    Array.from(document.querySelectorAll("[data-f]")).forEach(function (el) {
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

        if (PICK_FIELDS.indexOf(k) >= 0) renderHints();
        if (k === "type1" || k === "type2") { renderHints(); syncDerived2(); refreshAttr(); }
        if (k === "stress") syncDerived();
        if (k === "name") {
          const s = $q("#pcSel");
          if (s && s.options[CUR]) s.options[CUR].textContent = v || "（未命名）";
        }
      });
    });

    const sel = $q("#pcSel");
    if (sel) sel.addEventListener("change", function () { CUR = Number(sel.value); bootSheet(); });

    const nw = $q("#btnNew");
    if (nw) nw.addEventListener("click", function () {
      PCS.push(blankPC()); CUR = PCS.length - 1; save(); bootSheet();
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
})();
