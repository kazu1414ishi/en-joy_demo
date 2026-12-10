/* =========================================================
   EN•joy enLAB Main (js/base_enlab_main.js) v2.3
   ・第1階層：上タブ2つ（トークルーム ｜ ご縁さがし）
     ├ トークルーム：トーク（初期）｜ 開発ルーム（3軸並び替え・熟度バッジ・最新2件即返信）｜ ともだち ＋ 1人で開発
     └ ご縁さがし：相性提案＋2列リスト ⇄ 国土地理院淡色マップ（距離円5/15/30km＋縮尺連動下部カード）
   ・第2階層：LINE風トーク画面（2人以上）＋ 右上中央ポップアップ
   ・第3階層：本格フル画面「開発ルーム」（新5タブ：ルーム / トーク / ロードマップ / アトリエ / 詳細）
     ├ ③ロードマップ：5エリア攻略ゲームマップ（必須マス＋寄り道QC/新QCマス・光る道・公開分岐）
     ├ ④アトリエ：魅せる展示工房（イメージ/メニュー3種/アルバム/公開ルート・編集スイッチ式・デフォルト非公開）
     └ ⑤詳細：開発/見守り役割切替・公開合意カード（過半数/待った！）・1タップ緊急非公開・同意書集約
   ========================================================= */

(function () {
  "use strict";

  const SEC = window.ENJOY_SECURITY;
  const STORE = window.ENJOY_STORE;
  const SHELL = window.ENJOY_SHELL;

  if (!SEC || !STORE || !SHELL) return;

  // ---------------------------------------------------------
  // 1. 画面状態 ＆ 定数定義
  // ---------------------------------------------------------
  let mainSubTab = "rooms";         // 'rooms' | 'search'
  let roomsViewMode = "timeline";    // 'threads'(初期) | 'timeline'(開発ルーム) | 'friends'(ともだち)
  let roomsSortKey = "updated";     // 'updated' | 'targetDate' | 'progress'
  let activeThreadId = "";          // 第2階層：LINE風トーク画面のID
  let centerPopOpen = false;        // 第2階層：右上の中央ポップアップ開閉

  // 第3階層：本格フル画面「開発ルーム」状態
  let activeWs = null;              // { threadId, roomId } | null
  let wsTab = "room";               // 'room' | 'talk' | 'roadmap' | 'atelier' | 'detail'
  let roadmapSubMode = "map";       // 'map' | 'tasks'
  let atelierSubTab = "image";      // 'image' | 'menu' | 'album' | 'route'
  let atelierEditMode = false;      // 普段は編集ボタン非表示（スイッチONで表示）
  let wsCalYear = new Date().getFullYear();
  let wsCalMonth = new Date().getMonth() + 1;
  let wsSelectedDate = todayYmd();

  // 「ご縁さがし」状態
  let makerMode = "list";           // 'list' | 'map'
  let makerFilterOpen = false;
  let makerQuery = "";
  let makerArea = "all";
  let makerRole = "all";
  let mapDistanceKm = 0;            // 0(すべて) | 5 | 15 | 30
  let selectedMakerId = "";
  let _liveDevSeedsBank = null;
  let _liveRdLicense = null;
  // === [v5.0-STUDIO-ENGINE-START] ===
  let _v50StudioDensity = "basic"; // "basic" | "detail"

  function stSvg(name, size = 14) {
    return window.ENJOY_SVG ? window.ENJOY_SVG.icon(name, size) : "";
  }

  const STEALTH_SHIFT_CARDS = Object.freeze([
    { id: "size_3cm", label: "3cm平袋化", desc: "瓶や箱を厚さ3cm平袋にし送料210円帯へ設計" },
    { id: "taste_flip", label: "塩系反転", desc: "甘味定番を酒肴・スパイス塩系へ反転" },
    { id: "upcycle_hero", label: "端材主役", desc: "皮・割れ玉・端材の香りと食感を看板化" },
    { id: "time_30sec", label: "30秒完結", desc: "注ぐだけ・混ぜるだけの時短仕様" },
    { id: "pair_2way", label: "2種食べ比べ", desc: "小袋2種セットで手土産単価1,000円帯へ" }
  ]);

  const STEALTH_4_DRAWERS = Object.freeze([
    {
      key: "pack3cm",
      title: "包材・送料",
      items: [
        "瓶や箱で送料が500円以上かかる",
        "小ロット袋・ラベル単価が50円超",
        "中身が見えず店頭で味が伝わりにくい"
      ]
    },
    {
      key: "materialLoss",
      title: "素材・歩留",
      items: [
        "乾燥・煮詰めで原価率が45%を超える",
        "季節ごとの糖度・水分ブレが大きい",
        "端材・搾りかすが廃棄ロスになる"
      ]
    },
    {
      key: "processEffort",
      title: "工程・許可",
      items: [
        "手作業が多く1回20個未満しか作れない",
        "製造・加工の営業許可施設が未確保",
        "乾燥剤・脱酸素剤の選定が未確定"
      ]
    },
    {
      key: "partnerEquip",
      title: "相棒・販路",
      items: [
        "パッケージ・POPデザイナーと組みたい",
        "小ロット加工工房・OEMを探したい",
        "週末マルシェの試食販売拠点を持ちたい"
      ]
    }
  ]);

  const STEALTH_PITFALL_SHIELDS = Object.freeze([
    { id: "pf_allergen", label: "加工調味料（醤油・味噌等）由来の小麦・大豆・乳を確認済" },
    { id: "pf_walnut", label: "くるみ等の特定原材料・同一ライン注意喚起を確認済" },
    { id: "pf_3cm_crush", label: "厚さ3cm投函での割れ・夏場融解耐性を確認済" },
    { id: "pf_moisture", label: "ガスバリア防湿袋と乾燥剤／脱酸素剤を適合選定済" },
    { id: "pf_expiry08", label: "保存試験日数×安全係数(0.7〜0.8)で賞味期限を設定済" }
  ]);

  function isRdTierUnlocked() {
    return true;
  }

  function computeEffortWeightedRd(room, rawStats) {
    const sq = room.stealthQc || {};
    const cc = sq.conceptCore || {};
    const dr = sq.drawers4 || {};
    const shields = Array.isArray(sq.pitfallShields) ? sq.pitfallShields : [];
    const ib = room.imageBoard || {};
    const pollVotes = (room.polls || []).reduce((s, p) => s + (p.options || []).reduce((ss, o) => ss + Number(o.votes || 0), 0), 0);
    const totalVoices = Number(rawStats.voiceTotal || 0) + pollVotes;

    let easyPt = 0;
    const hasCore = Boolean((cc.whenWho && cc.pain) || (room.boardNotes || []).length >= 1);
    const hasOwnWords = String(ib.intro || "").trim().length >= 18 || String(ib.catchcopy || "").trim().length >= 10;
    const hasFirstOut = rawStats.visibleMenu >= 1 || rawStats.visibleAlbum >= 1 || (ib.cards || []).length >= 1;
    if (hasCore) easyPt += 6;
    if (hasOwnWords) easyPt += 7;
    if (hasFirstOut) easyPt += 7;

    let normalPt = 0;
    const hasShift = Boolean(sq.shiftAngle || (room.marketPos?.target && room.marketPos?.reason));
    const drawerChecks = ["pack3cm", "materialLoss", "processEffort", "partnerEquip"].reduce((s, k) => s + (Array.isArray(dr[k]) ? dr[k].length : 0), 0);
    if (hasShift) normalPt += 8;
    if (drawerChecks >= 2 || (room.whyList || []).length >= 1) normalPt += 9;
    if (rawStats.protoCount >= 1) normalPt += 9;
    else if ((room.todos || []).some((t) => t.done)) normalPt += 3;
    if (totalVoices >= 10) normalPt += 9;
    else if (totalVoices >= 3) normalPt += 4;

    let hardPt = 0;
    const ecNet = Math.round(rawStats.sellPrice * 0.9 - rawStats.totalCost);
    const wsNet = Math.round(rawStats.sellPrice * 0.65 - rawStats.totalCost);
    const all3ChannelBlack = rawStats.sellPrice > 0 && rawStats.profit > 0 && ecNet > 0 && wsNet > 0;
    if (all3ChannelBlack) hardPt += 15;
    else if (rawStats.sellPrice > 0 && rawStats.profit > 0) hardPt += 8;

    const legalFull = rawStats.doneChecks >= rawStats.allChecks && shields.length >= 3;
    if (legalFull) hardPt += 15;
    else if (rawStats.doneChecks >= Math.ceil(rawStats.allChecks * 0.7) || shields.length >= 2) hardPt += 8;

    if (rawStats.visibleMenu >= 2 && (room.publicPreview || room.agreement?.agreed)) hardPt += 15;
    else if (rawStats.visibleMenu >= 1 || room.agreement?.agreed) hardPt += 7;

    return {
      easyPt,
      normalPt,
      hardPt,
      total: Math.min(100, easyPt + normalPt + hardPt),
      totalVoices,
      all3ChannelBlack,
      drawerChecks,
      shieldCount: shields.length,
      hasCore,
      hasShift,
      legalFull
    };
  }

  function openStealthQcModal(thread, room, modeKey) {
    const sq = room.stealthQc || {};
    const cc = sq.conceptCore || {};
    const dr = sq.drawers4 || {};
    const shields = new Set(Array.isArray(sq.pitfallShields) ? sq.pitfallShields : []);

    if (modeKey === "concept") {
      openSafeModal(
        "コンセプト設計",
        `
          <div style="display:grid;gap:10px;">
            <div>
              <label style="font-size:11.5px;font-weight:900;display:block;margin-bottom:3px;">対象・場面</label>
              <input id="sqcWhenWho" class="field-input" maxlength="60" value="${SEC.escapeHtml(cc.whenWho || "")}" placeholder="例：金曜夜に家飲みする30〜50代" />
            </div>
            <div>
              <label style="font-size:11.5px;font-weight:900;display:block;margin-bottom:3px;">現状の不満</label>
              <input id="sqcPain" class="field-input" maxlength="60" value="${SEC.escapeHtml(cc.pain || "")}" placeholder="例：市販品は油と添加物が多い" />
            </div>
            <div>
              <label style="font-size:11.5px;font-weight:900;display:block;margin-bottom:3px;">解決・強み</label>
              <input id="sqcShift" class="field-input" maxlength="70" value="${SEC.escapeHtml(cc.shift || "")}" placeholder="例：完熟トマトと天日塩のみの濃厚乾燥" />
            </div>
            <button type="button" class="btn btn-primary btn-full" id="sqcSaveConceptBtn">保存</button>
          </div>
        `,
        (b) => {
          b.querySelector("#sqcSaveConceptBtn")?.addEventListener("click", async () => {
            const whenWho = (b.querySelector("#sqcWhenWho")?.value || "").trim();
            const pain = (b.querySelector("#sqcPain")?.value || "").trim();
            const shift = (b.querySelector("#sqcShift")?.value || "").trim();
            const oneLine = [whenWho, pain ? `「${pain}」を` : "", shift].filter(Boolean).join(" ");
            const patch = { stealthQc: { conceptCore: { whenWho, pain, shift } } };
            if (oneLine) {
              patch.marketPos = { ...(room.marketPos || {}), target: whenWho || room.marketPos?.target || "", reason: shift || room.marketPos?.reason || "" };
              if (!room.imageBoard?.intro) patch.imageBoard = { intro: oneLine.slice(0, 240) };
            }
            STORE.updateDevRoom(thread.id, room.id, patch);
            SHELL.closeModal();
            SHELL.showToast("保存しました");
            await renderEnlab();
          });
        }
      );
      return;
    }

    if (modeKey === "shift") {
      let picked = sq.shiftAngle || "";
      openSafeModal(
        "独自軸・差別化",
        `
          <div style="display:grid;gap:8px;">
            ${STEALTH_SHIFT_CARDS.map((c) => `
              <button type="button" class="v50-st-tool ${picked === c.label ? "is-done" : ""}" style="height:auto;padding:9px 11px;text-align:left;" data-sqc-shift="${SEC.escapeHtml(c.label)}">
                <div style="display:grid;gap:2px;">
                  <strong>${SEC.escapeHtml(c.label)}</strong>
                  <small style="font-size:11px;color:#475569;">${SEC.escapeHtml(c.desc)}</small>
                </div>
                <span class="v50-st-mark">${picked === c.label ? "✓" : ""}</span>
              </button>
            `).join("")}
            <input id="sqcShiftMemo" class="field-input" maxlength="80" value="${SEC.escapeHtml(picked)}" placeholder="独自軸メモ" />
            <button type="button" class="btn btn-primary btn-full" id="sqcSaveShiftBtn">確定</button>
          </div>
        `,
        (b) => {
          const inp = b.querySelector("#sqcShiftMemo");
          b.querySelectorAll("[data-sqc-shift]").forEach((btn) => {
            btn.addEventListener("click", () => {
              picked = btn.getAttribute("data-sqc-shift") || "";
              if (inp) inp.value = picked;
              b.querySelectorAll("[data-sqc-shift]").forEach((el) => el.classList.toggle("is-done", el === btn));
            });
          });
          b.querySelector("#sqcSaveShiftBtn")?.addEventListener("click", async () => {
            const val = (inp?.value || picked || "").trim();
            if (!val) return SHELL.showToast("選択または入力してください");
            STORE.updateDevRoom(thread.id, room.id, { stealthQc: { shiftAngle: val }, addDecisionMemo: `【独自軸】${val}` });
            SHELL.closeModal();
            SHELL.showToast("確定しました");
            await renderEnlab();
          });
        }
      );
      return;
    }

    if (modeKey === "drawers") {
      openSafeModal(
        "要因点検（4区分）",
        `
          <div style="display:grid;gap:8px;">
            ${STEALTH_4_DRAWERS.map((d) => {
              const curSet = new Set(Array.isArray(dr[d.key]) ? dr[d.key] : []);
              return `
                <div class="card" style="padding:10px 11px;display:grid;gap:6px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong style="font-size:12.5px;">${SEC.escapeHtml(d.title)}</strong>
                    <span class="v50-st-mark">${curSet.size}</span>
                  </div>
                  ${d.items.map((it) => `
                    <label style="display:flex;align-items:flex-start;gap:7px;font-size:12px;font-weight:700;cursor:pointer;">
                      <input type="checkbox" data-drw-key="${d.key}" value="${SEC.escapeHtml(it)}" ${curSet.has(it) ? "checked" : ""} style="margin-top:2px;" />
                      <span>${SEC.escapeHtml(it)}</span>
                    </label>
                  `).join("")}
                </div>
              `;
            }).join("")}
            <input id="sqcDrwMemo" class="field-input" maxlength="120" value="${SEC.escapeHtml(dr.memo || "")}" placeholder="対策タスク" />
            <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:8px;">
              <button type="button" class="btn btn-primary" id="sqcSaveDrawersBtn">保存</button>
              <button type="button" class="btn btn-soft" id="sqcFindPartnerBtn">相棒検索</button>
            </div>
          </div>
        `,
        (b) => {
          const collect = () => {
            const next = { pack3cm: [], materialLoss: [], processEffort: [], partnerEquip: [], memo: (b.querySelector("#sqcDrwMemo")?.value || "").trim() };
            b.querySelectorAll("[data-drw-key]").forEach((chk) => {
              if (chk.checked && next[chk.getAttribute("data-drw-key")]) next[chk.getAttribute("data-drw-key")].push(chk.value);
            });
            return next;
          };
          b.querySelector("#sqcSaveDrawersBtn")?.addEventListener("click", async () => {
            const nextDr = collect();
            const patch = { stealthQc: { drawers4: nextDr } };
            if (nextDr.memo) patch.addTodo = { text: nextDr.memo };
            STORE.updateDevRoom(thread.id, room.id, patch);
            SHELL.closeModal();
            SHELL.showToast("保存しました");
            await renderEnlab();
          });
          b.querySelector("#sqcFindPartnerBtn")?.addEventListener("click", async () => {
            STORE.updateDevRoom(thread.id, room.id, { stealthQc: { drawers4: collect() } });
            SHELL.closeModal();
            activeWs = null;
            mainSubTab = "search";
            await renderEnlab();
          });
        }
      );
      return;
    }

    // modeKey === "karte"
    const growth = evaluateRoomGrowth(room);
    const ef = growth.effort;
    const conceptLine = [cc.whenWho, cc.pain ? `「${cc.pain}」を` : "", cc.shift].filter(Boolean).join(" ") || room.marketPos?.reason || "未設定";

    openSafeModal(
      "品質防衛・企画書",
      `
        <div style="display:grid;gap:10px;">
          <div class="card" style="padding:11px 12px;display:grid;gap:5px;font-size:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:13.5px;">${SEC.escapeHtml(room.title)}</strong>
              <span class="pill">R&amp;D ${ef.total}%</span>
            </div>
            <div><strong>企画芯：</strong>${SEC.escapeHtml(conceptLine)}</div>
            <div><strong>独自軸：</strong>${SEC.escapeHtml(sq.shiftAngle || "未設定")}</div>
            <div><strong>採算性：</strong>原価 ¥${growth.stats.totalCost} / 売価 ¥${growth.stats.sellPrice}（${ef.all3ChannelBlack ? "3販路黒字" : "要確認"}）</div>
            <div><strong>検証数：</strong>試作 ${growth.stats.protoCount} · 反響 ${ef.totalVoices}票</div>
          </div>
          <div class="card" style="padding:11px 12px;display:grid;gap:6px;">
            <strong style="font-size:12.5px;">品質防衛チェック</strong>
            ${STEALTH_PITFALL_SHIELDS.map((pf) => `
              <label style="display:flex;align-items:flex-start;gap:7px;font-size:12px;font-weight:700;cursor:pointer;">
                <input type="checkbox" data-pf-id="${pf.id}" ${shields.has(pf.id) ? "checked" : ""} style="margin-top:2px;" />
                <span>${SEC.escapeHtml(pf.label)}</span>
              </label>
            `).join("")}
          </div>
          <button type="button" class="btn btn-primary btn-full" id="sqcSaveShieldBtn">保存</button>
        </div>
      `,
      (b) => {
        b.querySelector("#sqcSaveShieldBtn")?.addEventListener("click", async () => {
          const pickedIds = [];
          b.querySelectorAll("[data-pf-id]").forEach((chk) => {
            if (chk.checked) pickedIds.push(chk.getAttribute("data-pf-id"));
          });
          STORE.updateDevRoom(thread.id, room.id, { stealthQc: { pitfallShields: pickedIds } });
          SHELL.closeModal();
          SHELL.showToast("更新しました");
          await renderEnlab();
        });
      }
    );
  }

  function resolveStudioBoardKeys() {
    return {
      notes:  "notes",
      market: "market",
      seed:   "seeds",
      cost:   "cost",
      pos:    "posmap",
      tree:   "tree",
      proto:  "proto",
      why:    "why",
      legal:  "legal"
    };
  }

  function polishStudioDomNodes(rootEl) {
    if (!rootEl) return;
    const SHORT_MAP = [
      ["この商品から2代目企画をつくる", "2代目作成"],
      ["選択項目で合意する", "合意確定"],
      ["工程・配合ノウハウ（匿名化）", "工程匿名"],
      ["試作A→Bの改善パターン", "試作履歴"],
      ["原価・価格レンジの傾向", "原価傾向"],
      ["外見えプレビュー", "外見え"],
      ["目標日から逆算", "逆算日程"],
      ["編集・非表示", "編集"],
      ["やること・分岐", "タスク"],
      ["ロードマップ", "発想"],
      ["攻略マップ", "工程"]
    ];

    rootEl.querySelectorAll("button").forEach((btn) => {
      const raw = (btn.textContent || "").trim();
      if (raw === "✕" || raw === "×") {
        btn.setAttribute("aria-label", "閉じる");
        btn.innerHTML = stSvg("close", 15);
      }
    });

    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    let cur;
    while ((cur = walker.nextNode())) nodes.push(cur);
    nodes.forEach((tn) => {
      let v = tn.nodeValue || "";
      let changed = false;
      const cleaned = v.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}✕➔♪⬜☑️]/gu, "");
      if (cleaned !== v) { v = cleaned; changed = true; }
      for (const [longStr, shortStr] of SHORT_MAP) {
        if (v.includes(longStr)) {
          v = v.split(longStr).join(shortStr);
          changed = true;
        }
      }
      if (changed) {
        tn.nodeValue = v.replace(/^\s+/, (m) => (m.includes("\n") ? m : " "));
      }
    });
  }


  // =========================================================
  // === [v6.3-ENLAB-NEW-QC4-AND-3AGENT-CLASH-ENGINE-START] ===
  // =========================================================
  var _v6QcStep = "affinity";
  var _v6PromptHintIdx = 0;
  var _v6AuditCache = Object.create(null);

  const V6_STARTER_BLUEPRINTS = Object.freeze([
    {
      id: "bp_3cm_dry",
      tag: "3cm平袋",
      title: "規格外果実の3cm平袋セミドライ",
      genre: "乾燥野菜・フルーツ",
      desc: "歩留58%・ポスト投函送料210円モデル",
      cards: [
        { id: "c1", island: "A", text: "週末マルシェのワイン好きが少量試したい" },
        { id: "c2", island: "B", text: "風キズ完熟果実が収穫期の2割余る" },
        { id: "c3", island: "C", text: "瓶詰めは送料520円超でECリピートが止まる" }
      ],
      eco: { priceYen: 580, rawMaterialYen: 95, yieldPct: 58, packageYen: 46, batchQty: 35, batchMinutes: 95, is3cm: true }
    },
    {
      id: "bp_syrup",
      tag: "希釈飲料",
      title: "皮ごと柑橘の4倍希釈クラフトシロップ",
      genre: "シロップ・飲料",
      desc: "炭酸＆お湯割り2way・殺菌防衛モデル",
      cards: [
        { id: "c1", island: "A", text: "手土産1000円帯で無添加の特別感が欲しい" },
        { id: "c2", island: "B", text: "果皮の香りが強いがサイズ不揃いで出荷外" },
        { id: "c3", island: "C", text: "常温マルシェ持ち歩き時の再発酵防止が必須" }
      ],
      eco: { priceYen: 1180, rawMaterialYen: 190, yieldPct: 68, packageYen: 135, batchQty: 24, batchMinutes: 110, is3cm: false }
    },
    {
      id: "bp_bake",
      tag: "焼き菓子",
      title: "地域米粉と旬野菜の3cm食べ比べサブレ",
      genre: "焼き菓子・米粉スイーツ",
      desc: "湿気・割れ防衛＆アレルゲン転記モデル",
      cards: [
        { id: "c1", island: "A", text: "小麦控えめで子どもと安心しておやつにしたい" },
        { id: "c2", island: "B", text: "乾燥野菜パウダー端材を生地に練り込める" },
        { id: "c3", island: "C", text: "ポスト投函での割れと梅雨時の吸湿が課題" }
      ],
      eco: { priceYen: 540, rawMaterialYen: 110, yieldPct: 88, packageYen: 48, batchQty: 40, batchMinutes: 90, is3cm: true }
    }
  ]);

  const V6_ZERO_PT_QUESTIONS = Object.freeze({
    affinity: [
      "昨日一番もったいないと感じた作業ロス・端材は何ですか？",
      "常連さんが売り場で最初の3秒に聞く一言は何ですか？",
      "既存の市販品に対して『ここが嘘くさい・不満だ』と思う点は？"
    ],
    relation: [
      "原価や手間が膨らんでいる一番の物理的な詰まりはどこですか？",
      "お客さんが試食しても買わずに素通りする本当の理由は？"
    ],
    tree: [
      "大手が絶対やらない『小ロットならではの極端な一点突破』は何ですか？",
      "作業時給を守るために、今回思い切って『やらないこと』は何ですか？"
    ],
    pdpc: [
      "真夏のポスト投函や雨天マルシェで一番起きたら怖い事故は何ですか？",
      "使っている加工調味料の裏面に潜むアレルゲンは何がありますか？"
    ]
  });

  const V6_ISLAND_META = Object.freeze({
    A: { code: "A", label: "島A:客の本音", fill: "#FFF7ED", stroke: "#A83F08" },
    B: { code: "B", label: "島B:素材・端材", fill: "#F0FDF4", stroke: "#14532D" },
    C: { code: "C", label: "島C:包材・売場", fill: "#EFF6FF", stroke: "#1E3A8A" }
  });

  const V6_RECALL_RISKS = Object.freeze([
    { id: "rk_allergen", stage: "03 表示・販売", label: "調味料隠れアレルゲン", desc: "醤油・味噌・だし由来の小麦・大豆・乳の転記漏れ" },
    { id: "rk_moisture", stage: "02 3cm包材・保存", label: "吸湿カビ・期限過信", desc: "バリア袋＋乾燥剤未適合・保存試験×0.75未実施" },
    { id: "rk_crush3cm", stage: "02 3cm包材・保存", label: "3cm投函割れ・高温", desc: "ポスト投函衝撃割れ・夏場ポスト50℃変質" },
    { id: "rk_unsold",   stage: "03 表示・販売", label: "雨天マルシェ売れ残り", desc: "当日半分残った際のEC平袋転用・赤字防衛ライン" }
  ]);

  function getRdMl() {
    return window.ENJOY_RD_ML || null;
  }

  function ensureRoomQcPipeline(room) {
    const saved = (STORE.getRoomQcPipeline ? STORE.getRoomQcPipeline(room.id) : null) || room.qcPipeline || {};
    const seedNotes = (room.boardNotes || []).map((n, i) => ({
      id: n.id || `bn-${i}`,
      island: i % 3 === 0 ? "A" : i % 3 === 1 ? "B" : "C",
      text: String(n.text || "").replace(/^【[^】]+】/, "").trim().slice(0, 54)
    })).filter((c) => c.text);

    const afCards = Array.isArray(saved.affinity?.cards) && saved.affinity.cards.length
      ? saved.affinity.cards
      : seedNotes;
    const afNameplate = typeof saved.affinity?.nameplate === "string"
      ? saved.affinity.nameplate
      : (room.stealthQc?.conceptCore?.whenWho
          ? `${room.stealthQc.conceptCore.whenWho}へ${room.stealthQc.conceptCore.shift || "届ける"}`
          : "");

    const defaultNodes = [
      { id: "N1", label: afCards[0]?.text?.slice(0, 13) || "客に3秒で価値未伝達" },
      { id: "N2", label: afCards[1]?.text?.slice(0, 13) || "下処理の歩留まり悪化" },
      { id: "N3", label: afCards[2]?.text?.slice(0, 13) || "瓶・箱で送料500円壁" },
      { id: "N4", label: "実質原価と作業時給悪化" },
      { id: "N5", label: "値付け迷い・リピート減" }
    ];
    const rlNodes = Array.isArray(saved.relation?.nodes) && saved.relation.nodes.length >= 4
      ? saved.relation.nodes.map((n, idx) => (idx < 3 && afCards[idx]?.text ? { ...n, label: afCards[idx].text.slice(0, 13) } : n))
      : defaultNodes;
    const rlEdges = Array.isArray(saved.relation?.edges)
      ? saved.relation.edges
      : (room.whyList?.length ? [{ from: "N2", to: "N4" }, { from: "N3", to: "N5" }] : []);
    const rlMech = typeof saved.relation?.mechanism === "string"
      ? saved.relation.mechanism
      : (room.whyList?.[0]?.problem || "");

    const c = room.cost || {};
    const trEco = {
      priceYen: Number(saved.tree?.eco?.priceYen ?? c.priceYen ?? 580),
      rawMaterialYen: Number(saved.tree?.eco?.rawMaterialYen ?? c.materialYen ?? 120),
      yieldPct: Number(saved.tree?.eco?.yieldPct ?? 72),
      packageYen: Number(saved.tree?.eco?.packageYen ?? c.packageYen ?? 48),
      batchQty: Number(saved.tree?.eco?.batchQty ?? 30),
      batchMinutes: Number(saved.tree?.eco?.batchMinutes ?? 90),
      is3cm: saved.tree?.eco?.is3cm !== undefined ? Boolean(saved.tree.eco.is3cm) : true
    };
    const trBranches = Array.isArray(saved.tree?.branches) && saved.tree.branches.length
      ? saved.tree.branches
      : (room.protoAB || []).slice(0, 3).map((p, idx) => ({
          id: p.id || `br-${idx}`,
          text: `${p.label}: ${p.recipe}`.slice(0, 38),
          effect: p.adopted ? 3 : 2,
          feas: 2
        }));

    const qc = {
      affinity: { cards: afCards, nameplate: afNameplate },
      relation: { nodes: rlNodes, edges: rlEdges, mechanism: rlMech },
      tree: {
        branches: trBranches,
        spec: typeof saved.tree?.spec === "string" ? saved.tree.spec : (room.stealthQc?.shiftAngle || ""),
        discard: typeof saved.tree?.discard === "string" ? saved.tree.discard : "",
        eco: trEco
      },
      pdpc: {
        risks: Array.isArray(saved.pdpc?.risks) ? saved.pdpc.risks : ["rk_allergen", "rk_moisture"],
        rule: typeof saved.pdpc?.rule === "string" ? saved.pdpc.rule : ""
      }
    };
    room.qcPipeline = qc;
    return qc;
  }

  function checkQcStepGates(qc) {
    const g1 = (qc.affinity.cards || []).length >= 3 && String(qc.affinity.nameplate || "").trim().length >= 8;
    const g2 = (qc.relation.edges || []).length >= 2 && String(qc.relation.mechanism || "").trim().length >= 8;
    const g3 = (qc.tree.branches || []).length >= 2 && String(qc.tree.spec || "").trim().length >= 6 && String(qc.tree.discard || "").trim().length >= 4;
    const g4 = (qc.pdpc.risks || []).length >= 1 && String(qc.pdpc.rule || "").trim().length >= 8;
    return { affinity: g1, relation: g2, tree: g3, pdpc: g4 };
  }

  var _v6RoomListLimit = 8;
  var _v6RoomSearchQ = "";
  var _v6AfCardPage = 0;
  var _v6CachedR2Bps = [];

  function getMergedV6Blueprints() {
    const seen = new Set();
    return [...(_v6CachedR2Bps || []), ...V6_STARTER_BLUEPRINTS].filter((b) => {
      if (!b?.id || seen.has(b.id)) return false;
      seen.add(b.id);
      return true;
    });
  }

  function buildAffinitySvgHtmlV65(af) {
    const cols = ["A", "B", "C"];
    const allCards = af.cards || [];
    const byIsl = { A: [], B: [], C: [] };
    allCards.forEach((c) => { const k = byIsl[c.island] ? c.island : "A"; byIsl[k].push(c); });

    const maxVisPerCol = 4;
    const maxRows = Math.max(2, Math.min(maxVisPerCol, Math.max(byIsl.A.length, byIsl.B.length, byIsl.C.length)));
    const boxH = 28 + maxRows * 22 + 8;
    const svgH = 42 + boxH;

    const headTxt = af.nameplate ? af.nameplate.slice(0, 26) : "【未記入】3つの島を束ねる表札を下に記入";
    const headFill = af.nameplate ? "#0F172A" : "#FFFBEB";
    const headColor = af.nameplate ? "#FFFFFF" : "#7C2D12";

    const boxes = cols.map((k, idx) => {
      const m = V6_ISLAND_META[k];
      const x = 6 + idx * 118;
      const list = byIsl[k];
      const shown = list.slice(0, maxVisPerCol);
      const extraCnt = Math.max(0, list.length - maxVisPerCol);
      const cardNodes = shown.map((c, ci) => {
        const cy = 58 + ci * 22;
        return `<rect x="${x + 5}" y="${cy}" width="102" height="21" rx="4" fill="#FFFFFF" stroke="${m.stroke}" stroke-width="1"/>` +
               `<text x="${x + 9}" y="${cy + 14}" font-size="9.8" font-weight="800" fill="#0F172A">${SEC.escapeHtml(c.text.slice(0, 10))}</text>`;
      }).join("");
      const overflowTag = extraCnt > 0
        ? `<text x="${x + 104}" y="55" text-anchor="end" font-size="9.4" font-weight="900" fill="${m.stroke}">+${extraCnt}</text>`
        : "";
      return `<rect x="${x}" y="40" width="112" height="${boxH}" rx="7" fill="${m.fill}" stroke="${m.stroke}" stroke-width="1.4"/>` +
             `<text x="${x + 7}" y="55" font-size="9.4" font-weight="900" fill="${m.stroke}">${SEC.escapeHtml(m.label)} (${list.length})</text>` +
             overflowTag +
             (cardNodes || `<text x="${x + 14}" y="92" font-size="9.8" font-weight="700" fill="#475569">カード未配置</text>`);
    }).join("");

    return `<svg viewBox="0 0 360 ${svgH}" role="img" aria-label="親和図SVG">` +
           `<rect x="6" y="6" width="348" height="26" rx="6" fill="${headFill}" stroke="#0F172A" stroke-width="1.2"/>` +
           `<text x="180" y="23" text-anchor="middle" font-size="10.2" font-weight="900" fill="${headColor}">${SEC.escapeHtml(headTxt)}</text>` +
           `${boxes}</svg>`;
  }

  function buildRelationSvgHtmlV65(rl, dag) {
    const nodes = (rl.nodes || []).slice(0, 9);
    const ranks = [[], [], []];
    nodes.forEach((n, idx) => {
      const o = dag.outDeg?.[n.id] || 0;
      const i = dag.inDeg?.[n.id] || 0;
      if (n.id === dag.primaryCauseId || (o > 0 && i === 0)) ranks[0].push(n);
      else if (i > 0 && o === 0) ranks[2].push(n);
      else if (o + i === 0) ranks[idx < 3 ? 0 : idx < 6 ? 1 : 2].push(n);
      else ranks[1].push(n);
    });
    [0, 2].forEach((rk) => {
      while (ranks[rk].length > 3 && ranks[1].length < 4) ranks[1].push(ranks[rk].pop());
    });
    while (ranks[1].length > 3 && ranks[2].length < 3) ranks[2].unshift(ranks[1].pop());

    const rowY = [34, 98, 162];
    const posMap = Object.create(null);
    ranks.forEach((rNodes, rIdx) => {
      const cnt = rNodes.length;
      if (!cnt) return;
      const stepX = 360 / cnt;
      const boxW = Math.min(106, Math.floor(stepX - 8));
      rNodes.forEach((n, ci) => {
        posMap[n.id] = { x: Math.round(stepX * (ci + 0.5)), y: rowY[rIdx], w: boxW, rank: rIdx };
      });
    });

    const paths = (rl.edges || []).map((e, eIdx) => {
      const p1 = posMap[e.from], p2 = posMap[e.to];
      if (!p1 || !p2) return "";
      const isRootEdge = e.from === dag.primaryCauseId;
      const sy = p1.y + (p2.y > p1.y ? 18 : p2.y < p1.y ? -18 : 0);
      const ty = p2.y + (p2.y > p1.y ? -19 : p2.y < p1.y ? 19 : 0);
      const curveOffset = Math.abs(p1.rank - p2.rank) === 2 ? (p1.x <= 180 ? -28 : 28) : ((eIdx % 2 === 0 ? 1 : -1) * 10);
      const cx = Math.round((p1.x + p2.x) / 2 + curveOffset);
      const cy = Math.round((sy + ty) / 2 - (p1.y === p2.y ? 20 : 0));
      return `<path d="M ${p1.x} ${sy} Q ${cx} ${cy} ${p2.x} ${ty}" fill="none" stroke="${isRootEdge ? "#A83F08" : "#475569"}" stroke-width="${isRootEdge ? "2.3" : "1.5"}" marker-end="url(#qcArr)"/>`;
    }).join("");

    const nodeRects = nodes.map((n) => {
      const p = posMap[n.id] || { x: 180, y: 98, w: 96 };
      const isPrimary = n.id === dag.primaryCauseId;
      const hw = Math.round(p.w / 2);
      const maxChars = p.w >= 96 ? 8 : 6;
      const o = dag.outDeg?.[n.id] || 0, inn = dag.inDeg?.[n.id] || 0;
      return `<rect x="${p.x - hw}" y="${p.y - 18}" width="${p.w}" height="36" rx="7" fill="${isPrimary ? "#FFF7ED" : "#FFFFFF"}" stroke="${isPrimary ? "#A83F08" : "#334155"}" stroke-width="${isPrimary ? "2.3" : "1.3"}"/>` +
             `<text x="${p.x}" y="${p.y - 2}" text-anchor="middle" font-size="9.6" font-weight="900" fill="#0F172A">${SEC.escapeHtml(n.id)}:${SEC.escapeHtml(String(n.label || "").slice(0, maxChars))}</text>` +
             `<text x="${p.x}" y="${p.y + 11}" text-anchor="middle" font-size="9.2" font-weight="800" fill="${isPrimary ? "#A83F08" : "#475569"}">${isPrimary ? "★一次 " : ""}出${o}/入${inn}</text>`;
    }).join("");

    return `<svg viewBox="0 0 360 192" role="img" aria-label="連関図DAG">` +
           `<defs><marker id="qcArr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#A83F08"/></marker></defs>` +
           `${paths}${nodeRects}</svg>`;
  }

  async function openV6BlueprintCatalogModal(threadOrNull) {
    if (STORE.getDevBlueprints) {
      _v6CachedR2Bps = (await STORE.getDevBlueprints()) || [];
    }
    const merged = getMergedV6Blueprints();
    openSafeModal(
      `スタート設計図カタログ (${merged.length}種)`,
      `
        <div style="display:grid;gap:9px;max-height:66vh;overflow-y:auto;padding-right:2px;">
          <div class="muted-text" style="font-size:12px;">八訂・市況・リコール傾向から検証済みの初期構造（親和図カード＋歩留まり採算）ごと1タップで開発室を立ち上げます。</div>
          ${merged.map((bp) => `
            <article class="v6-el-bp-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <span class="v6-el-bp-tag">${SEC.escapeHtml(bp.tag || "設計図")}</span>
                <button type="button" class="v6-qc-mini-btn is-dark" data-v6-modal-bp="${SEC.escapeHtml(bp.id)}">立ち上げ</button>
              </div>
              <strong style="font-size:13px;">${SEC.escapeHtml(bp.title)}</strong>
              <span style="font-size:11.5px;color:#3F3A34;">${SEC.escapeHtml(bp.desc || "")}</span>
            </article>
          `).join("")}
        </div>
      `,
      (bodyEl) => {
        bodyEl.querySelectorAll("[data-v6-modal-bp]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const bid = btn.getAttribute("data-v6-modal-bp");
            SHELL.closeModal();
            await spawnRoomFromBlueprint(bid, threadOrNull);
          });
        });
      }
    );
  }

  function buildAffinitySvgHtml(af) {
    return buildAffinitySvgHtmlV65(af);
  }
  function _legacyBuildAffinitySvgHtml(af) {
    const cols = ["A", "B", "C"];
    const headTxt = af.nameplate ? af.nameplate.slice(0, 26) : "【未記入】3つの島を束ねる表札を下に記入";
    const headFill = af.nameplate ? "#0F172A" : "#FFFBEB";
    const headColor = af.nameplate ? "#FFFFFF" : "#7C2D12";
    const boxes = cols.map((k, idx) => {
      const m = V6_ISLAND_META[k];
      const x = 6 + idx * 118;
      const cards = (af.cards || []).filter((c) => (c.island || "A") === k).slice(0, 3);
      const cardNodes = cards.map((c, ci) => {
        const cy = 64 + ci * 28;
        return `<rect x="${x + 5}" y="${cy}" width="102" height="23" rx="4" fill="#FFFFFF" stroke="${m.stroke}" stroke-width="1"/>` +
               `<text x="${x + 10}" y="${cy + 15}" font-size="9.2" font-weight="800" fill="#0F172A">${SEC.escapeHtml(c.text.slice(0, 10))}</text>`;
      }).join("");
      return `<rect x="${x}" y="40" width="112" height="114" rx="7" fill="${m.fill}" stroke="${m.stroke}" stroke-width="1.4"/>` +
             `<text x="${x + 8}" y="56" font-size="9.8" font-weight="900" fill="${m.stroke}">${SEC.escapeHtml(m.label)}</text>` +
             (cardNodes || `<text x="${x + 14}" y="98" font-size="9" font-weight="700" fill="#475569">カード未配置</text>`);
    }).join("");
    return `<svg viewBox="0 0 360 160" role="img" aria-label="親和図SVG">` +
           `<rect x="6" y="6" width="348" height="26" rx="6" fill="${headFill}" stroke="#0F172A" stroke-width="1.2"/>` +
           `<text x="180" y="23" text-anchor="middle" font-size="10.5" font-weight="900" fill="${headColor}">${SEC.escapeHtml(headTxt)}</text>` +
           `${boxes}</svg>`;
  }

  function buildRelationSvgHtml(rl, dag) {
    return buildRelationSvgHtmlV65(rl, dag);
  }
  function _legacyBuildRelationSvgHtml(rl, dag) {
    const coords = [
      { x: 64,  y: 40 }, { x: 180, y: 34 }, { x: 296, y: 40 },
      { x: 96,  y: 132 }, { x: 264, y: 132 }
    ];
    const nodes = (rl.nodes || []).slice(0, 5);
    const posMap = Object.create(null);
    nodes.forEach((n, i) => { posMap[n.id] = coords[i] || { x: 180, y: 90 }; });

    const lines = (rl.edges || []).map((e) => {
      const p1 = posMap[e.from], p2 = posMap[e.to];
      if (!p1 || !p2) return "";
      const isRootEdge = e.from === dag.primaryCauseId;
      return `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${isRootEdge ? "#A83F08" : "#334155"}" stroke-width="${isRootEdge ? "2.4" : "1.6"}" marker-end="url(#qcArr)"/>`;
    }).join("");

    const nodeRects = nodes.map((n) => {
      const p = posMap[n.id];
      const isPrimary = n.id === dag.primaryCauseId;
      const fill = isPrimary ? "#FFF7ED" : "#FFFFFF";
      const stroke = isPrimary ? "#A83F08" : "#334155";
      const sw = isPrimary ? "2.4" : "1.3";
      const o = dag.outDeg?.[n.id] || 0, inn = dag.inDeg?.[n.id] || 0;
      return `<rect x="${p.x - 54}" y="${p.y - 20}" width="108" height="40" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>` +
             `<text x="${p.x}" y="${p.y - 3}" text-anchor="middle" font-size="9.2" font-weight="900" fill="#0F172A">${SEC.escapeHtml(n.id)}:${SEC.escapeHtml(n.label.slice(0, 9))}</text>` +
             `<text x="${p.x}" y="${p.y + 12}" text-anchor="middle" font-size="9.6" font-weight="800" fill="${isPrimary ? "#A83F08" : "#475569"}">${isPrimary ? "★一次要因 " : ""}出${o}/入${inn}</text>`;
    }).join("");

    return `<svg viewBox="0 0 360 168" role="img" aria-label="連関図DAG">` +
           `<defs><marker id="qcArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#A83F08"/></marker></defs>` +
           `${lines}${nodeRects}</svg>`;
  }

  function buildTreeSvgHtml(tr, rootCauseLabel) {
    const branches = [...(tr.branches || [])]
      .map((b) => ({ ...b, total: Number(b.effect || 2) * Number(b.feas || 2) }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 3);

    const bNodes = branches.map((b, i) => {
      const y = 8 + i * 33;
      const top = i === 0;
      return `<path d="M 110 55 L 132 ${y + 14} L 144 ${y + 14}" fill="none" stroke="${top ? "#14532D" : "#64748B"}" stroke-width="${top ? "2.1" : "1.4"}"/>` +
             `<rect x="144" y="${y}" width="210" height="28" rx="6" fill="${top ? "#F0FDF4" : "#FFFFFF"}" stroke="${top ? "#14532D" : "#94A3B8"}" stroke-width="${top ? "1.8" : "1.2"}"/>` +
             `<text x="151" y="${y + 18}" font-size="10.2" font-weight="900" fill="#0F172A">${top ? "★" : ""}${SEC.escapeHtml(b.text.slice(0, 12))} (${b.effect}×${b.feas}=${b.total})</text>`;
    }).join("");

    return `<svg viewBox="0 0 360 110" role="img" aria-label="系統図SVG">` +
           `<rect x="6" y="34" width="104" height="42" rx="7" fill="#0F172A"/>` +
           `<text x="58" y="51" text-anchor="middle" font-size="9.6" font-weight="800" fill="#CBD5E1">一次要因</text>` +
           `<text x="58" y="67" text-anchor="middle" font-size="10.2" font-weight="900" fill="#FFFFFF">${SEC.escapeHtml((rootCauseLabel || "根本課題").slice(0, 8))}</text>` +
           `${bNodes || `<text x="235" y="58" text-anchor="middle" font-size="10.5" font-weight="800" fill="#475569">対策枝を2本以上追加</text>`}</svg>`;
  }

  function buildPdpcSvgHtml(pd, legalDone, legalTotal) {
    const activeIds = new Set(pd.risks || []);
    const picked = V6_RECALL_RISKS.filter((r) => activeIds.has(r.id)).slice(0, 3);
    const rNodes = picked.map((rk, i) => {
      const x = 14 + i * 114;
      return `<line x1="${x + 52}" y1="40" x2="${x + 52}" y2="62" stroke="#A83F08" stroke-width="1.6"/>` +
             `<rect x="${x}" y="62" width="104" height="36" rx="5" fill="#FEF2F2" stroke="#991B1B" stroke-width="1.3"/>` +
             `<text x="${x + 52}" y="77" text-anchor="middle" font-size="9.8" font-weight="900" fill="#991B1B">想定事故${i + 1}</text>` +
             `<text x="${x + 52}" y="91" text-anchor="middle" font-size="9.4" font-weight="800" fill="#0F172A">${SEC.escapeHtml(rk.label.slice(0, 10))}</text>` +
             `<line x1="${x + 52}" y1="98" x2="${x + 52}" y2="118" stroke="#14532D" stroke-width="1.8"/>`;
    }).join("");

    const shieldOk = Boolean(pd.rule && pd.rule.trim().length >= 8);
    return `<svg viewBox="0 0 360 156" role="img" aria-label="PDPC過程決定計画図">` +
           `<rect x="10" y="10" width="104" height="30" rx="6" fill="#0F172A"/><text x="62" y="29" text-anchor="middle" font-size="9.5" font-weight="900" fill="#FFFFFF">01 試作固定</text>` +
           `<rect x="128" y="10" width="104" height="30" rx="6" fill="#0F172A"/><text x="180" y="29" text-anchor="middle" font-size="9.5" font-weight="900" fill="#FFFFFF">02 3cm包材・保存</text>` +
           `<rect x="246" y="10" width="104" height="30" rx="6" fill="#0F172A"/><text x="298" y="29" text-anchor="middle" font-size="9.5" font-weight="900" fill="#FFFFFF">03 表示(${legalDone}/${legalTotal})</text>` +
           `${rNodes}` +
           `<rect x="14" y="118" width="332" height="30" rx="6" fill="${shieldOk ? "#F0FDF4" : "#FFFBEB"}" stroke="${shieldOk ? "#14532D" : "#B45309"}" stroke-width="1.6"/>` +
           `<text x="180" y="137" text-anchor="middle" font-size="9.8" font-weight="900" fill="${shieldOk ? "#14532D" : "#7C2D12"}">${SEC.escapeHtml(shieldOk ? `防衛完了: ${pd.rule.slice(0, 22)}` : "下に回避ルールまたは試作観察ログを記入")}</text></svg>`;
  }

  function openPromptDnaModal() {
    const dna = STORE.getEnlabPromptDna ? STORE.getEnlabPromptDna() : { version: 1, negativeRules: [], preferredAngles: [], humanEditDiffCount: 0, marketExperimentsCount: 0, agentScores: {} };
    const ag = dna.agentScores || {};
    openSafeModal(
      `AI思考カルテ (DNA v${dna.version})`,
      `
        <div style="display:grid;gap:10px;font-size:12.5px;">
          <div class="v6-qc-meters">
            <div class="v6-qc-meter"><small>人間修正学習</small><strong>${dna.humanEditDiffCount || 0}回</strong></div>
            <div class="v6-qc-meter"><small>市場2択実験</small><strong>${dna.marketExperimentsCount || 0}回</strong></div>
            <div class="v6-qc-meter"><small>バイヤー誤差</small><strong>${ag.buyer?.brier ?? 0.14}</strong></div>
            <div class="v6-qc-meter"><small>採算鬼誤差</small><strong>${ag.profit?.brier ?? 0.13}</strong></div>
          </div>
          <div class="card" style="padding:10px 11px;display:grid;gap:6px;">
            <strong style="font-size:12px;">重視する査読ルール（タップで削除）</strong>
            <div class="v6-qc-chip-row">
              ${(dna.preferredAngles || []).map((r) => `<button type="button" class="v6-qc-mini-btn" data-dna-del="${SEC.escapeHtml(r)}">${SEC.escapeHtml(r.slice(0, 22))} ×</button>`).join("") || `<span class="muted-text">未登録</span>`}
            </div>
            <strong style="font-size:12px;margin-top:4px;">封印したNG指摘（1タップ却下から自動学習）</strong>
            <div class="v6-qc-chip-row">
              ${(dna.negativeRules || []).map((r) => `<button type="button" class="v6-qc-mini-btn" data-dna-del="${SEC.escapeHtml(r)}">${SEC.escapeHtml(r.slice(0, 22))} ×</button>`).join("") || `<span class="muted-text">まだ却下履歴はありません</span>`}
            </div>
          </div>
          <div style="display:flex;gap:6px;">
            <input id="v6DnaCustomIn" class="field-input" type="text" maxlength="80" placeholder="マイ査読ルールを追加（例：ポエム禁止・時給1200円基準）" style="font-size:13.5px;padding:7px 9px;" />
            <button type="button" class="v6-qc-mini-btn is-dark" id="v6DnaAddBtn">追加</button>
          </div>
        </div>
      `,
      (b) => {
        b.querySelector("#v6DnaAddBtn")?.addEventListener("click", () => {
          const v = (b.querySelector("#v6DnaCustomIn")?.value || "").trim();
          if (!v) return;
          STORE.recordEnlabAiFeedback?.({ customRule: v });
          SHELL.closeModal();
          openPromptDnaModal();
        });
        b.querySelectorAll("[data-dna-del]").forEach((btn) => {
          btn.addEventListener("click", () => {
            STORE.recordEnlabAiFeedback?.({ removeRule: btn.getAttribute("data-dna-del") });
            SHELL.closeModal();
            openPromptDnaModal();
          });
        });
      }
    );
  }

  async function spawnRoomFromBlueprint(bpId, threadOrNull) {
    const bp = getMergedV6Blueprints().find((x) => x.id === bpId);
    if (!bp) return openCreateDevRoomModal(threadOrNull);
    const res = STORE.createDevRoomInThread(threadOrNull ? threadOrNull.id : "", {
      title: bp.title,
      genre: bp.genre,
      firstMemo: bp.cards.map((c) => c.text).join(" / "),
      processShare: true
    });
    if (res?.ok && res.thread && res.room) {
      const initQc = ensureRoomQcPipeline(res.room);
      initQc.affinity.cards = bp.cards.map((c) => ({ ...c }));
      initQc.tree.eco = { ...bp.eco };
      STORE.updateDevRoom(res.thread.id, res.room.id, {
        cost: { materialYen: bp.eco.rawMaterialYen, packageYen: bp.eco.packageYen, processYen: 60, priceYen: bp.eco.priceYen },
        qcPipeline: initQc
      });
      activeWs = { threadId: res.thread.id, roomId: res.room.id };
      wsTab = "room";
      _v6QcStep = "affinity";
      SHELL.showToast("設計図から開発ルームを立ち上げました");
      await renderEnlab();
    }
  }

  function buildV6FlatLobbyBarHtml(roomCount, talkCount) {
    const cur = mainSubTab === "search" ? "search" : (roomsViewMode === "threads" ? "talk" : "rooms");
    return `
      <div class="v6-el-lobby-tabs" role="tablist" aria-label="enLABロビータブ">
        <button type="button" role="tab" class="v6-el-ltab ${cur === "rooms" ? "active" : ""}" data-v6-lobby="rooms" aria-selected="${cur === "rooms"}">
          ${stSvg("lab", 14)} <span>開発ルーム (${roomCount})</span>
        </button>
        <button type="button" role="tab" class="v6-el-ltab ${cur === "talk" ? "active" : ""}" data-v6-lobby="talk" aria-selected="${cur === "talk"}">
          ${stSvg("chat", 14)} <span>トーク (${talkCount})</span>
        </button>
        <button type="button" role="tab" class="v6-el-ltab ${cur === "search" ? "active" : ""}" data-v6-lobby="search" aria-selected="${cur === "search"}">
          ${stSvg("users", 14)} <span>相棒</span>
        </button>
      </div>
    `;
  }

  function buildV6RoomsLobbyBodyHtml(threads, allRooms, friends) {
    const teamThreads = (threads || []).filter((t) => t.type === "dm" || t.type === "group");
    const rawSortedRooms = sortDevRooms(allRooms);
    const rq = (_v6RoomSearchQ || '').trim().toLowerCase();
    const sortedRooms = rq ? rawSortedRooms.filter((r) => `${r.title || ''} ${r.genre || ''}`.toLowerCase().includes(rq)) : rawSortedRooms;
    const friendList = friends || [];
    const ml = getRdMl();
    const bargains = ml?.pack?.signals?.bargainIngredients || ["大根", "白菜", "みかん"];

    if (roomsViewMode === "threads") {
      return `
        ${friendList.length ? `
          <div style="display:flex;gap:6px;overflow-x:auto;padding:2px 0;">
            ${friendList.map((fr) => `
              <button type="button" class="v6-qc-mini-btn" data-friend-talk="${SEC.escapeHtml(fr.id)}">
                ${stSvg("chat", 13)} <span>${SEC.escapeHtml(fr.name.slice(0, 7))}</span>
              </button>
            `).join("")}
          </div>
        ` : ""}
        ${teamThreads.length ? `
          <div class="enlab-thread-list">
            ${teamThreads.map((th) => {
              const lastMsg = th.messages?.[th.messages.length - 1];
              const pins = STORE.getSeedPins ? STORE.getSeedPins(th.id) : [];
              const devCnt = (th.devRooms || []).length;
              return `
                <button type="button" class="enlab-thread-card" data-open-thread="${SEC.escapeHtml(th.id)}">
                  <div class="enlab-thread-ava ${th.type === "group" ? "is-group" : ""}">${th.type === "group" ? "共" : SEC.escapeHtml((th.title || "友").slice(0, 1))}</div>
                  <div class="enlab-thread-main">
                    <div class="enlab-thread-top">
                      <span class="enlab-thread-name">${SEC.escapeHtml(th.title)}</span>
                      <span class="muted-text" style="font-size:11px;">${SEC.escapeHtml(th.updatedAt || "")}</span>
                    </div>
                    <div class="enlab-thread-preview">${SEC.escapeHtml(lastMsg ? lastMsg.body : "まずは相性や素材を話してみましょう")}</div>
                    <div class="enlab-tl-badges">
                      <span class="enlab-type-badge">${th.type === "group" ? `チーム(${(th.members || []).length}人)` : "1対1トーク"}</span>
                      ${pins.length ? `<span class="enlab-score-pill">タネ留め ${pins.length}件</span>` : ""}
                      ${devCnt > 0 ? `<span class="enlab-dev-count-badge">開発室 ${devCnt}</span>` : ""}
                    </div>
                  </div>
                </button>
              `;
            }).join("")}
          </div>
        ` : `
          <div class="home-empty-card">
            <strong style="font-size:13.5px;">まだトーク中の相棒がいません</strong>
            <div class="muted-text" style="font-size:12px;">『相棒』タブで気になった相手とまず1対1トークを始め、意気投合したらタネ留めから共同開発室へ進めます。</div>
            <button type="button" class="btn btn-primary btn-sm" id="enlabGoSearchBtn">相棒を探す</button>
          </div>
        `}
      `;
    }

    const topActionRow = `
      ${(allRooms || []).length >= 5 ? `
        <div style="display:flex;gap:6px;align-items:center;">
          <input id="v6RoomSearchIn" class="field-input" type="search" value="${SEC.escapeHtml(_v6RoomSearchQ)}" placeholder="開発ルームを名前・素材・ジャンルで即絞込 (${allRooms.length}室)" style="padding:7px 10px;font-size:13.5px;" />
        </div>
      ` : ""}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div class="enlab-sort-bar">
          ${sortedRooms.length > 1 ? `
            <button type="button" class="enlab-sort-chip ${roomsSortKey === "updated" ? "active" : ""}" data-r-sort="updated">更新順</button>
            <button type="button" class="enlab-sort-chip ${roomsSortKey === "targetDate" ? "active" : ""}" data-r-sort="targetDate">目標日</button>
            <button type="button" class="enlab-sort-chip ${roomsSortKey === "progress" ? "active" : ""}" data-r-sort="progress">進捗順</button>
          ` : `<span style="font-size:11.5px;font-weight:900;color:#3F3A34;">今朝の市況注目: ${SEC.escapeHtml(bargains.slice(0, 3).join("・"))}</span>`}
        </div>
        <div style="display:flex;gap:6px;align-items:center;"><button type="button" class="v6-qc-mini-btn" id="v6OpenBpCatalogBtn">設計図</button><button type="button" class="enlab-new-btn" id="enlabSoloCreateBtn">＋ 新規開発</button></div>
      </div>
    `;

    if (!sortedRooms.length) {
      return `
        ${topActionRow}
        <div class="v6-el-blueprint-grid" aria-label="スタート設計図">
          ${getMergedV6Blueprints().slice(0, 5).map((bp) => `
            <article class="v6-el-bp-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <span class="v6-el-bp-tag">${SEC.escapeHtml(bp.tag)}</span>
                <button type="button" class="v6-qc-mini-btn is-dark" data-v6-bp="${bp.id}">立ち上げ</button>
              </div>
              <strong style="font-size:13.5px;line-height:1.35;">${SEC.escapeHtml(bp.title)}</strong>
              <span style="font-size:11.5px;color:#3F3A34;">${SEC.escapeHtml(bp.desc)}</span>
            </article>
          `).join("")}
          <article class="v6-el-bp-card" style="border-style:dashed;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span class="v6-el-bp-tag" style="background:#3F3A34;">自由設計</span>
              <button type="button" class="v6-qc-mini-btn" id="enlabEmptySoloBtn">白紙作成</button>
            </div>
            <strong style="font-size:13.5px;">白紙から新QC4手法で組む</strong>
            <span style="font-size:11.5px;color:#3F3A34;">親和図・連関図・系統図・PDPCでゼロから検証</span>
          </article>
        </div>
      `;
    }

    return `
      ${topActionRow}
      <div class="enlab-tl-list">
        ${sortedRooms.slice(0, _v6RoomListLimit).map((rm) => {
          const isSolo = rm.threadType === "solo" || (rm.memberCount || 1) <= 1;
          const qc = ensureRoomQcPipeline(rm);
          const gates = checkQcStepGates(qc);
          const clearedCnt = [gates.affinity, gates.relation, gates.tree, gates.pdpc].filter(Boolean).length;
          const eco = ml ? ml.simulateEconomics({ ...(rm.cost || {}), ...(qc.tree?.eco || {}) }) : { price: rm.cost?.priceYen || 580, marginPct: 50, hourlyWage: 1400 };
          const key = `${rm.threadId}::${rm.id}`;
          return `
            <article class="enlab-tl-card">
              <div style="padding:12px 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
                <div style="min-width:0;flex:1;display:grid;gap:5px;">
                  <div class="enlab-tl-badges">
                    <span class="enlab-type-badge ${isSolo ? "" : "is-group"}">${isSolo ? "ソロ設計" : `共創(${rm.memberCount}人)`}</span>
                    <span class="enlab-score-pill">QC ${clearedCnt}/4工程</span>
                    <span class="enlab-type-badge">粗利${eco.marginPct}% · 時給¥${eco.hourlyWage}</span>
                  </div>
                  <strong class="enlab-tl-title">${SEC.escapeHtml(rm.title)}</strong>
                </div>
                <button type="button" class="v6-qc-mini-btn is-dark" data-enter-ws="${SEC.escapeHtml(key)}">開発室へ</button>
              </div>
            </article>
          `;
        }).join("")}
        ${sortedRooms.length > _v6RoomListLimit ? `<button type="button" class="v6-qc-mini-btn" id="v6MoreRoomsBtn" style="justify-content:center;width:100%;">他${sortedRooms.length - _v6RoomListLimit}室</button>` : ""}
      </div>
    `;
  }

  // --- 第3階層 v6: 『設計』タブ (新QC4手法SVGパイプライン × 3人合同鬼査読 × 1タップ2択市場実験) ---
  function renderV6StudioDesignWorkspace(container, thread, room, growth) {
    const isSolo = thread.type === "solo" || (thread.members || []).length <= 1;
    if (isSolo && wsTab === "talk") wsTab = "room";
    if (wsTab === "roadmap") wsTab = "room";

    // 1) 下部ドックをソロ3タブ (`設計 / アトリエ / 設定`) ⇄ チーム4タブ (`設計 / トーク / アトリエ / 設定`) へ動的切替
    const navInner = container.querySelector(".enlab-ws-nav-inner");
    if (navInner) {
      navInner.classList.toggle("is-cols-3", isSolo);
      navInner.classList.toggle("is-cols-4", !isSolo);
    }
    const TAB_META = [
      { id: "room",    icon: "sliders", label: "設計",     hide: false },
      { id: "talk",    icon: "chat",    label: "トーク",   hide: isSolo },
      { id: "roadmap", icon: "compass", label: "発想",     hide: true },
      { id: "atelier", icon: "box",     label: "アトリエ", hide: false },
      { id: "detail",  icon: "gear",    label: "設定",     hide: false }
    ];
    container.querySelectorAll("[data-ws-tab]").forEach((btn) => {
      const tid = btn.getAttribute("data-ws-tab");
      const m = TAB_META.find((x) => x.id === tid);
      if (!m) return;
      btn.hidden = Boolean(m.hide);
      if (!m.hide) {
        btn.classList.toggle("active", tid === wsTab);
        btn.innerHTML = `<span style="display:flex;flex-direction:column;align-items:center;gap:2px;">${stSvg(m.icon, 15)}<span>${m.label}</span></span>`;
      }
    });

    // 2) 上部スタジオヘッダーに『← 一覧』と『AIカルテ』を統一配置
    const leftBtn = container.querySelector("#wsHeadLeftBtn");
    if (leftBtn) leftBtn.innerHTML = `${stSvg("arrowLeft", 13)} ${wsTab === "room" ? "一覧" : "設計"}`;
    const headEl = leftBtn?.parentElement;
    if (headEl) {
      let dnaBtn = headEl.querySelector("#v6OpenDnaBtn");
      const closeBtn = headEl.querySelector("#wsCloseOverlayBtn, #wsOuterPreviewBtn");
      if (!dnaBtn) {
        dnaBtn = document.createElement("button");
        dnaBtn.type = "button";
        dnaBtn.id = "v6OpenDnaBtn";
        dnaBtn.className = "v6-qc-mini-btn";
        dnaBtn.innerHTML = `${stSvg("cpu", 13)} <span>AIカルテ</span>`;
        if (closeBtn) closeBtn.replaceWith(dnaBtn);
        else headEl.appendChild(dnaBtn);
      }
      dnaBtn.onclick = () => openPromptDnaModal();
      const titleNode = headEl.querySelector(".enlab-ws-title");
      if (titleNode) {
        const curMeta = TAB_META.find((x) => x.id === wsTab);
        titleNode.textContent = curMeta ? `${room.title} · ${curMeta.label}` : room.title;
      }
    }

    // ソロ部屋時のチーム合意ノイズ非表示（アトリエ・設定タブ）
    if (isSolo) {
      container.querySelectorAll(".enlab-pub-req-card, #wsOpenParentDmBtn, #wsBackToLineBtn").forEach((el) => { el.hidden = true; });
    }

    const inner = container.querySelector(".enlab-ws-inner");
    if (!inner || wsTab !== "room") {
      polishStudioDomNodes(container);
      return;
    }

    // 3) 『設計』タブ本体: 4連スリム計器バー + QC 4工程スイッチャー + アクティブ工程SVG & 自力思考ゲート & 3人合同鬼査読
    const ml = getRdMl();
    const qc = ensureRoomQcPipeline(room);
    const gates = checkQcStepGates(qc);
    const checks = Array.isArray(room.checks) ? room.checks : [];
    const legalDone = checks.filter((c) => c.done).length;
    const legalTotal = Math.max(1, checks.length || 7);
    const legalPct = Math.round((legalDone / legalTotal) * 100);

    const eco = ml ? ml.simulateEconomics(qc.tree.eco) : {
      price: qc.tree.eco.priceYen, rawMat: qc.tree.eco.rawMaterialYen, yieldPct: qc.tree.eco.yieldPct,
      effMatYen: qc.tree.eco.rawMaterialYen, packYen: qc.tree.eco.packageYen, unitDirectCost: 180,
      handProfit: 380, marginPct: 65, ec3cmProfit: 320, wholesaleProfit: 190,
      batchQty: 30, batchMin: 90, hourlyWage: 1500, breakEvenSold: 15, maxUnsoldSafe: 15, is3cm: true
    };
    const dag = ml ? ml.analyzeRelationDag(qc.relation.nodes, qc.relation.edges) : { inDeg: {}, outDeg: {}, hasCycle: false, primaryCauseId: "N2" };
    const textBlob = [qc.affinity.nameplate, qc.relation.mechanism, qc.tree.spec, qc.tree.discard, qc.pdpc.rule].filter(Boolean).join(" ");
    const lang = ml ? ml.scoreLanguageDensity(textBlob) : { score: 62, vagueHits: [] };
    const winInfo = ml ? ml.predictMarketWinProb(room, eco, lang.score, legalPct) : { winPct: 61, bargainIngredients: ["大根", "みかん"] };

    const primaryNode = (qc.relation.nodes || []).find((n) => n.id === dag.primaryCauseId) || qc.relation.nodes?.[0] || { id: "N1", label: "根本課題" };
    const curGateOpen = Boolean(gates[_v6QcStep]);
    const qPool = V6_ZERO_PT_QUESTIONS[_v6QcStep] || V6_ZERO_PT_QUESTIONS.affinity;
    const curQuestion = qPool[_v6PromptHintIdx % qPool.length];
    const cachedAudit = _v6AuditCache[`${room.id}::${_v6QcStep}`] || null;

    let stepPanelHtml = "";
    if (_v6QcStep === "affinity") {
      stepPanelHtml = `
        <div class="v6-qc-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong style="font-size:13px;">01 親和図（事実の島づくりと表札）</strong>
            <div style="display:flex;gap:5px;"><button type="button" class="v6-qc-mini-btn" id="v6ImportSiteSignalBtn">サイト需要</button><button type="button" class="v6-qc-mini-btn" id="v6CycleHintBtn">問い切替</button></div>
          </div>
          <div class="v6-ml-irradiate">0pt問い: ${SEC.escapeHtml(curQuestion)}</div>
          <div class="v6-qc-svg-box">${buildAffinitySvgHtml(qc.affinity)}</div>

          <div style="display:flex;gap:6px;">
            <input id="v6AfCardIn" class="field-input" type="text" maxlength="54" placeholder="現場の事実・客の声・端材メモを短文投入" style="padding:7px 9px;font-size:14px;" />
            <button type="button" class="v6-qc-mini-btn is-dark" id="v6AfAddBtn">追加</button>
          </div>

          ${(qc.affinity.cards || []).length ? (() => {
            const totalC = qc.affinity.cards.length;
            const maxPage = Math.max(1, Math.ceil(totalC / 3));
            const pg = _v6AfCardPage % maxPage;
            const pageCards = qc.affinity.cards.slice(pg * 3, pg * 3 + 3);
            return `
            <div class="v6-qc-item-list">
              ${pageCards.map((c) => `
                <div class="v6-qc-item-chip">
                  <span>${SEC.escapeHtml(c.text)}</span>
                  <button type="button" class="v6-qc-mini-btn" data-v6-cycle-island="${SEC.escapeHtml(c.id)}">島${SEC.escapeHtml(c.island || "A")}</button>
                </div>
              `).join("")}
              ${totalC > 3 ? `<div style="display:flex;justify-content:space-between;align-items:center;"><span style="font-size:11px;font-weight:800;color:#334155;">全${totalC}枚 (${pg + 1}/${maxPage})</span><button type="button" class="v6-qc-mini-btn" id="v6AfNextPageBtn">次3枚</button></div>` : ""}
            </div>`;
          })() : ""}

          <div class="v6-self-gate-box">
            <div class="v6-self-gate-lbl">
              <span>自力思考：島の『表札』 <small style="color:#334155;">(具体度${lang.score}点)</small></span>
              <div style="display:flex;align-items:center;gap:6px;">
                <span>${curGateOpen ? "解放済" : `${(qc.affinity.cards || []).length}/3枚`}</span>
                <button type="button" class="v6-qc-mini-btn is-dark" id="v6AfSaveGateBtn">保存</button>
              </div>
            </div>
            <input id="v6AfNameplateIn" class="v6-self-input" type="text" maxlength="70" value="${SEC.escapeHtml(qc.affinity.nameplate || "")}" placeholder="例：金曜晩酌層へ風キズ完熟果実を3cm平袋580円で届ける" />
          </div>
        </div>
      `;
    } else if (_v6QcStep === "relation") {
      const nodes = (qc.relation.nodes || []).slice(0, 9);
      stepPanelHtml = `
        <div class="v6-qc-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong style="font-size:13px;">02 連関図（有向グラフ因果解析・一次要因特定）</strong>
            <span style="font-size:11px;font-weight:900;color:${dag.hasCycle ? "#991B1B" : "#14532D"};">${dag.hasCycle ? "警告:循環ループあり" : `一次要因=${SEC.escapeHtml(primaryNode.id)}`}</span>
          </div>
          <div class="v6-qc-svg-box">${buildRelationSvgHtml(qc.relation, dag)}</div>

          <div style="display:grid;grid-template-columns:1fr 1fr auto auto;gap:5px;align-items:center;">
            <select id="v6RlFromSel" class="field-select" style="padding:6px;font-size:12.5px;font-weight:800;">
              ${nodes.map((n) => `<option value="${SEC.escapeHtml(n.id)}">原因:${SEC.escapeHtml(n.id)} ${SEC.escapeHtml(n.label.slice(0, 7))}</option>`).join("")}
            </select>
            <select id="v6RlToSel" class="field-select" style="padding:6px;font-size:12.5px;font-weight:800;">
              ${nodes.map((n, idx) => `<option value="${SEC.escapeHtml(n.id)}" ${idx === 3 ? "selected" : ""}>結果:${SEC.escapeHtml(n.id)} ${SEC.escapeHtml(n.label.slice(0, 7))}</option>`).join("")}
            </select>
            <button type="button" class="v6-qc-mini-btn is-dark" id="v6RlLinkBtn">結線</button>
            <button type="button" class="v6-qc-mini-btn" id="v6RlPopBtn">解除</button>
          </div>

          <div class="v6-self-gate-box">
            <div class="v6-self-gate-lbl">
              <span>自力思考ゲート：一次要因(${SEC.escapeHtml(primaryNode.label.slice(0, 9))})が起きる現場メカニズム</span>
              <span>${curGateOpen ? "解放済" : `結線${(qc.relation.edges || []).length}/2・8字以上`}</span>
            </div>
            <input id="v6RlMechIn" class="v6-self-input" type="text" maxlength="80" value="${SEC.escapeHtml(qc.relation.mechanism || "")}" placeholder="例：皮むきと乾燥で重量が58%に減り実質原料費が1.7倍に跳ねる" />
            <div style="display:flex;justify-content:flex-end;">
              <button type="button" class="v6-qc-mini-btn is-dark" id="v6RlSaveGateBtn">保存</button>
            </div>
          </div>
        </div>
      `;
    } else if (_v6QcStep === "tree") {
      stepPanelHtml = `
        <div class="v6-qc-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong style="font-size:13px;">03 系統図 × 歩留まり・実質時給・3cm採算計器</strong>
            <button type="button" class="v6-qc-mini-btn ${eco.is3cm ? "is-forest" : ""}" id="v6TrToggle3cmBtn">${eco.is3cm ? "3cm袋ON" : "瓶・箱"}</button>
          </div>
          <div class="v6-qc-svg-box">${buildTreeSvgHtml(qc.tree, primaryNode.label)}</div>

          <div style="display:flex;gap:6px;">
            <input id="v6TrBranchIn" class="field-input" type="text" maxlength="44" placeholder="一次要因を潰す具体対策枝を追加" style="padding:7px 9px;font-size:14px;" />
            <button type="button" class="v6-qc-mini-btn is-dark" id="v6TrAddBranchBtn">枝追加</button>
          </div>

          ${(qc.tree.branches || []).length ? `
            <div class="v6-branch-rail">
              ${(qc.tree.branches || []).slice(0, 4).map((b) => `
                <span class="v6-branch-pill"><span>${SEC.escapeHtml(b.text.slice(0, 8))}</span><button type="button" class="v6-qc-mini-btn" data-v6-cycle-branch="${SEC.escapeHtml(b.id)}">${b.effect}×${b.feas}</button></span>
              `).join("")}
            </div>
          ` : ""}

          <div class="v6-eco-grid" aria-label="歩留まり・時給シミュレータ">
            <div class="v6-eco-field"><label>売価(円)</label><input id="v6EcoPrice" type="number" min="100" step="10" value="${eco.price}" /></div>
            <div class="v6-eco-field"><label>仕入原料(円)</label><input id="v6EcoRaw" type="number" min="0" step="5" value="${eco.rawMat}" /></div>
            <div class="v6-eco-field"><label>歩留まり(%)</label><input id="v6EcoYield" type="number" min="20" max="100" step="2" value="${eco.yieldPct}" /></div>
            <div class="v6-eco-field"><label>包材費(円)</label><input id="v6EcoPack" type="number" min="0" step="2" value="${eco.packYen}" /></div>
            <div class="v6-eco-field"><label>1回個数</label><input id="v6EcoQty" type="number" min="5" step="5" value="${eco.batchQty}" /></div>
            <div class="v6-eco-field"><label>作業分(分)</label><input id="v6EcoMin" type="number" min="10" step="10" value="${eco.batchMin}" /></div>
          </div>
          <div class="v6-ml-irradiate">
            実質原価¥${eco.unitDirectCost}(歩留後¥${eco.effMatYen}) ｜ 粗利:手売¥${eco.handProfit}/EC¥${eco.ec3cmProfit}/卸¥${eco.wholesaleProfit} ｜ 赤字境界:${eco.maxUnsoldSafe + 1}/${eco.batchQty}個残
          </div>

          <div class="v6-self-gate-box">
            <div class="v6-self-gate-lbl">
              <span>自力思考：『一点突破仕様』×『捨てる条件』</span>
              <div style="display:flex;align-items:center;gap:6px;">
                <span>${curGateOpen ? "解放済" : `枝${(qc.tree.branches || []).length}/2`}</span>
                <button type="button" class="v6-qc-mini-btn is-dark" id="v6TrSaveGateBtn">保存</button>
              </div>
            </div>
            <div class="v6-dual-self-grid">
              <input id="v6TrSpecIn" class="v6-self-input" type="text" maxlength="64" value="${SEC.escapeHtml(qc.tree.spec || "")}" placeholder="独自仕様(例:皮ごと8mm乾燥40g)" />
              <input id="v6TrDiscardIn" class="v6-self-input" type="text" maxlength="64" value="${SEC.escapeHtml(qc.tree.discard || "")}" placeholder="捨てる条件(例:瓶箱と多品種)" />
            </div>
          </div>
        </div>
      `;
    } else {
      const activeRisks = new Set(qc.pdpc.risks || []);
      const shortLabels = {
        rk_allergen: "隠れアレルゲン",
        rk_moisture: "吸湿・期限",
        rk_crush3cm: "3cm割れ高温",
        rk_unsold:   "雨天売れ残"
      };
      stepPanelHtml = `
        <div class="v6-qc-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong style="font-size:13px;">04 PDPC（失敗分岐の先回り＆表示7項目防衛）</strong>
            <button type="button" class="v6-qc-mini-btn" id="v6PdOpenLegalBtn">表示(${legalDone}/${legalTotal})</button>
          </div>
          <div class="v6-qc-svg-box">${buildPdpcSvgHtml(qc.pdpc, legalDone, legalTotal)}</div>

          <div class="v6-qc-chip-row">
            ${V6_RECALL_RISKS.map((rk) => `
              <button type="button" class="v6-qc-mini-btn ${activeRisks.has(rk.id) ? "is-terra" : ""}" data-v6-toggle-risk="${rk.id}">
                <span>${SEC.escapeHtml(shortLabels[rk.id] || rk.label.slice(0, 6))}</span>
              </button>
            `).join("")}
          </div>

          <div class="v6-self-gate-box">
            <div class="v6-self-gate-lbl">
              <span>自力思考ゲート：致命傷を防ぐ『現場ルール／試作五感観察ログ』</span>
              <span>${curGateOpen ? "解放済" : "リスク1件+8字以上"}</span>
            </div>
            <input id="v6PdRuleIn" class="v6-self-input" type="text" maxlength="84" value="${SEC.escapeHtml(qc.pdpc.rule || "")}" placeholder="例：バリア平袋＋シリカゲル5g封入、保存28日試験×0.75で賞味期限21日に固定" />
            <div style="display:flex;justify-content:flex-end;">
              <div style="display:flex;gap:6px;"><button type="button" class="v6-qc-mini-btn is-forest" id="v6SyncToAtelierBtn">展示反映</button><button type="button" class="v6-qc-mini-btn is-dark" id="v6PdSaveGateBtn">保存</button></div>
            </div>
          </div>
        </div>
      `;
    }

    // 4) 3人合同鬼査読バー & 対立トレードオフ『1タップみんなの2択出題』カード
    const auditSectionHtml = `
      <section class="v6-qc-panel" aria-label="3人合同鬼査読">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong style="font-size:12.5px;">合同鬼査読（バイヤー × 採算鬼 × 法規）</strong>
          <div style="display:flex;gap:6px;">
            <button type="button" class="v6-qc-mini-btn is-forest" id="v6Run0ptAuditBtn" ${curGateOpen ? "" : "disabled"}>0pt鬼査読</button>
            <button type="button" class="v6-qc-mini-btn is-terra" id="v6Run1ptAuditBtn" ${curGateOpen ? "" : "disabled"}>1pt深掘</button>
          </div>
        </div>
        ${!curGateOpen ? `<div style="font-size:11.5px;font-weight:800;color:#7C2D12;">※AIへの丸投げ染まり防止：上の黄色枠に自分の仮説を1行書くと3人の鬼査読が解放されます。</div>` : ""}

        ${cachedAudit ? `
          <div class="v6-audit-grid">
            ${(cachedAudit.agents || []).map((ag) => `
              <article class="v6-agent-card">
                <div class="v6-agent-head">
                  <span class="v6-agent-badge is-${SEC.escapeHtml(ag.key)}">${SEC.escapeHtml(ag.name)}</span>
                  <span style="font-size:10.5px;font-weight:900;color:#334155;">標的: ${SEC.escapeHtml(ag.target || "")}</span>
                </div>
                <div>${SEC.escapeHtml(ag.critique)}</div>
              </article>
            `).join("")}
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
            <span style="font-size:11px;font-weight:800;color:#334155;">的外れ指摘を封印(DNA学習):</span>
            <div style="display:flex;gap:5px;">
              <button type="button" class="v6-qc-mini-btn" data-v6-reject="shallow">浅い</button>
              <button type="button" class="v6-qc-mini-btn" data-v6-reject="cost_impossible">原価無理</button>
              <button type="button" class="v6-qc-mini-btn" data-v6-reject="off_field">現場違い</button>
            </div>
          </div>

          <div class="v6-clash-box">
            <strong style="font-size:12px;">最大の対立点（外の世界のリアル票で白黒つける）</strong>
            <div style="font-size:12px;font-weight:800;">${SEC.escapeHtml(cachedAudit.conflict?.summary || "")}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:11px;font-weight:800;">予想ロック: バイヤー${cachedAudit.agents?.[0]?.predPct || 64}% vs 採算鬼${cachedAudit.agents?.[1]?.predPct || 38}%</span>
              <button type="button" class="v6-qc-mini-btn is-terra" id="v6ExportMarketPollBtn">2択出題</button>
            </div>
          </div>
        ` : ""}
      </section>
    `;

    inner.innerHTML = `
      <div class="v50-st-wrap">
        <section class="v6-qc-meters" aria-label="リアルタイムR&D計器">
          <div class="v6-qc-meter ${winInfo.winPct >= 58 ? "is-good" : ""}">
            <small>ML勝率</small>
            <strong>${winInfo.winPct}%</strong>
          </div>
          <div class="v6-qc-meter ${eco.handProfit > 0 ? "is-good" : "is-alert"}">
            <small>手売粗利</small>
            <strong>¥${eco.handProfit}(${eco.marginPct}%)</strong>
          </div>
          <div class="v6-qc-meter ${eco.hourlyWage >= 1100 ? "is-good" : "is-alert"}">
            <small>実質時給</small>
            <strong>¥${eco.hourlyWage}/h</strong>
          </div>
          <div class="v6-qc-meter ${legalPct >= 100 ? "is-good" : ""}">
            <small>法規防衛</small>
            <strong>${legalPct}%</strong>
          </div>
        </section>

        <nav class="v6-qc-steps" role="tablist" aria-label="新QC4手法ステップ">
          <button type="button" role="tab" class="v6-qc-stepbtn ${_v6QcStep === "affinity" ? "active" : gates.affinity ? "is-cleared" : ""}" data-v6-qcstep="affinity"><small>01</small><span>親和図</span></button>
          <button type="button" role="tab" class="v6-qc-stepbtn ${_v6QcStep === "relation" ? "active" : gates.relation ? "is-cleared" : ""}" data-v6-qcstep="relation"><small>02</small><span>連関図</span></button>
          <button type="button" role="tab" class="v6-qc-stepbtn ${_v6QcStep === "tree" ? "active" : gates.tree ? "is-cleared" : ""}" data-v6-qcstep="tree"><small>03</small><span>系統図</span></button>
          <button type="button" role="tab" class="v6-qc-stepbtn ${_v6QcStep === "pdpc" ? "active" : gates.pdpc ? "is-cleared" : ""}" data-v6-qcstep="pdpc"><small>04</small><span>PDPC</span></button>
        </nav>

        ${stepPanelHtml}
        ${auditSectionHtml}
      </div>
    `;

    const persistQc = async (humanEdited = false) => {
      STORE.updateDevRoom(thread.id, room.id, {
        cost: {
          materialYen: qc.tree.eco.rawMaterialYen,
          packageYen: qc.tree.eco.packageYen,
          processYen: room.cost?.processYen ?? 60,
          priceYen: qc.tree.eco.priceYen
        },
        qcPipeline: qc
      });
      if (humanEdited && cachedAudit) {
        STORE.recordEnlabAiFeedback?.({ humanEdited: true });
      }
      await renderEnlab();
    };

    inner.querySelectorAll("[data-v6-qcstep]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof flushLiveInputsToQc === "function") flushLiveInputsToQc();
        _v6QcStep = btn.getAttribute("data-v6-qcstep") || "affinity";
        renderEnlab();
      });
    });

    inner.querySelector("#v6AfNextPageBtn")?.addEventListener("click", () => {
      if (typeof flushLiveInputsToQc === "function") flushLiveInputsToQc();
      _v6AfCardPage += 1;
      renderEnlab();
    });
    inner.querySelector("#v6CycleHintBtn")?.addEventListener("click", () => {
      _v6PromptHintIdx += 1;
      renderEnlab();
    });

    // 01 親和図イベント
    inner.querySelector("#v6AfAddBtn")?.addEventListener("click", () => {
      const txt = (inner.querySelector("#v6AfCardIn")?.value || "").trim();
      if (!txt) return;
      const order = ["A", "B", "C"];
      const nextIsl = order[(qc.affinity.cards || []).length % 3];
      qc.affinity.cards = [...(qc.affinity.cards || []), { id: "afc-" + Date.now(), island: nextIsl, text: txt }];
      qc.affinity.nameplate = (inner.querySelector("#v6AfNameplateIn")?.value || qc.affinity.nameplate || "").trim();
      STORE.updateDevRoom(thread.id, room.id, { addNote: { tone: "orange", text: txt } });
      persistQc(false);
    });
    inner.querySelectorAll("[data-v6-cycle-island]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cid = btn.getAttribute("data-v6-cycle-island");
        const order = ["A", "B", "C"];
        qc.affinity.cards = (qc.affinity.cards || []).map((c) =>
          c.id === cid ? { ...c, island: order[(order.indexOf(c.island || "A") + 1) % 3] } : c
        );
        persistQc(false);
      });
    });
    inner.querySelector("#v6AfSaveGateBtn")?.addEventListener("click", () => {
      const val = (inner.querySelector("#v6AfNameplateIn")?.value || "").trim();
      const changed = val !== qc.affinity.nameplate;
      qc.affinity.nameplate = val;
      SHELL.showToast("親和図の表札を保存しました");
      persistQc(changed);
    });

    // 02 連関図イベント
    inner.querySelector("#v6RlLinkBtn")?.addEventListener("click", () => {
      const f = inner.querySelector("#v6RlFromSel")?.value || "N1";
      const t = inner.querySelector("#v6RlToSel")?.value || "N4";
      if (f === t) return SHELL.showToast("同じノード間は結線できません");
      if (!(qc.relation.edges || []).some((e) => e.from === f && e.to === t)) {
        qc.relation.edges = [...(qc.relation.edges || []), { from: f, to: t }];
      }
      qc.relation.mechanism = (inner.querySelector("#v6RlMechIn")?.value || qc.relation.mechanism || "").trim();
      persistQc(false);
    });
    inner.querySelector("#v6RlPopBtn")?.addEventListener("click", () => {
      qc.relation.edges = (qc.relation.edges || []).slice(0, -1);
      persistQc(false);
    });
    inner.querySelector("#v6RlSaveGateBtn")?.addEventListener("click", () => {
      const val = (inner.querySelector("#v6RlMechIn")?.value || "").trim();
      const changed = val !== qc.relation.mechanism;
      qc.relation.mechanism = val;
      SHELL.showToast("一次要因メカニズムを保存しました");
      persistQc(changed);
    });

    // 03 系統図 & リアル採算イベント
    const syncEcoInputs = () => {
      qc.tree.eco = {
        ...qc.tree.eco,
        priceYen: Math.max(100, Number(inner.querySelector("#v6EcoPrice")?.value || qc.tree.eco.priceYen)),
        rawMaterialYen: Math.max(0, Number(inner.querySelector("#v6EcoRaw")?.value || qc.tree.eco.rawMaterialYen)),
        yieldPct: Math.max(20, Math.min(100, Number(inner.querySelector("#v6EcoYield")?.value || qc.tree.eco.yieldPct))),
        packageYen: Math.max(0, Number(inner.querySelector("#v6EcoPack")?.value || qc.tree.eco.packageYen)),
        batchQty: Math.max(5, Number(inner.querySelector("#v6EcoQty")?.value || qc.tree.eco.batchQty)),
        batchMinutes: Math.max(10, Number(inner.querySelector("#v6EcoMin")?.value || qc.tree.eco.batchMinutes))
      };
    };
    inner.querySelector("#v6TrToggle3cmBtn")?.addEventListener("click", () => {
      syncEcoInputs();
      qc.tree.eco.is3cm = !qc.tree.eco.is3cm;
      persistQc(false);
    });
    inner.querySelectorAll(".v6-eco-grid input").forEach((inp) => {
      inp.addEventListener("change", () => { syncEcoInputs(); persistQc(false); });
    });
    inner.querySelector("#v6TrAddBranchBtn")?.addEventListener("click", () => {
      const txt = (inner.querySelector("#v6TrBranchIn")?.value || "").trim();
      if (!txt) return;
      syncEcoInputs();
      qc.tree.branches = [...(qc.tree.branches || []), { id: "br-" + Date.now(), text: txt, effect: 3, feas: 2 }];
      persistQc(false);
    });
    inner.querySelectorAll("[data-v6-cycle-branch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bid = btn.getAttribute("data-v6-cycle-branch");
        const pairs = [[3, 3], [3, 2], [2, 3], [2, 2], [1, 2]];
        qc.tree.branches = (qc.tree.branches || []).map((b) => {
          if (b.id !== bid) return b;
          const idx = pairs.findIndex((p) => p[0] === b.effect && p[1] === b.feas);
          const nxt = pairs[(idx + 1) % pairs.length];
          return { ...b, effect: nxt[0], feas: nxt[1] };
        });
        persistQc(false);
      });
    });
    inner.querySelector("#v6TrSaveGateBtn")?.addEventListener("click", () => {
      syncEcoInputs();
      const sp = (inner.querySelector("#v6TrSpecIn")?.value || "").trim();
      const dc = (inner.querySelector("#v6TrDiscardIn")?.value || "").trim();
      const changed = sp !== qc.tree.spec || dc !== qc.tree.discard;
      qc.tree.spec = sp;
      qc.tree.discard = dc;
      SHELL.showToast("独自仕様・捨てる決断・採算を保存しました");
      persistQc(changed);
    });

    // 04 PDPC イベント
    inner.querySelector("#v6PdOpenLegalBtn")?.addEventListener("click", () => openBoardDetailModal(thread.id, room.id, "legal"));
    inner.querySelectorAll("[data-v6-toggle-risk]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rid = btn.getAttribute("data-v6-toggle-risk");
        const cur = new Set(qc.pdpc.risks || []);
        if (cur.has(rid)) cur.delete(rid); else cur.add(rid);
        qc.pdpc.risks = Array.from(cur);
        persistQc(false);
      });
    });
    inner.querySelector("#v6PdSaveGateBtn")?.addEventListener("click", () => {
      const rlVal = (inner.querySelector("#v6PdRuleIn")?.value || "").trim();
      const changed = rlVal !== qc.pdpc.rule;
      qc.pdpc.rule = rlVal;
      SHELL.showToast("PDPC防衛ルールを保存しました");
      persistQc(changed);
    });

    // 3人合同鬼査読 (0pt自前ML & 1ptクラウド一括JSON)
    const runThreeAgentAudit = async (useCloud1pt) => {
      if (typeof flushLiveInputsToQc === "function") flushLiveInputsToQc();
      const localRes = ml ? ml.runLocalThreeAgentAudit(_v6QcStep, room) : null;
      if (!useCloud1pt || !STORE.callAiGateway) {
        if (localRes) {
          _v6AuditCache[`${room.id}::${_v6QcStep}`] = localRes;
          SHELL.showToast("0pt自前ML・グラフエンジンで3人合同査読を実行しました");
          await renderEnlab();
        }
        return;
      }
      const btn = inner.querySelector("#v6Run1ptAuditBtn");
      if (btn) { btn.disabled = true; btn.textContent = "査読中"; }
      const dna = STORE.getEnlabPromptDna ? STORE.getEnlabPromptDna() : {};
      const res = await STORE.callAiGateway("enlab_idea", {
        qcStep: _v6QcStep,
        title: room.title,
        genre: room.genre,
        abstractedStructure: {
          nameplate: qc.affinity.nameplate,
          mechanism: qc.relation.mechanism,
          spec: qc.tree.spec,
          discard: qc.tree.discard,
          pdpcRule: qc.pdpc.rule,
          yieldPct: eco.yieldPct,
          marginBand: eco.marginPct >= 45 ? "healthy" : "tight",
          is3cm: eco.is3cm
        },
        promptDna: {
          preferredAngles: dna.preferredAngles || [],
          negativeRules: dna.negativeRules || []
        }
      });
      if (res?.ok && res.data && localRes) {
        const d = res.data;
        if (d.ideaTitle || d.packAndLotPlan) {
          localRes.agents[0].critique = String(d.ideaTitle || localRes.agents[0].critique).slice(0, 88);
          localRes.agents[1].critique = String(d.packAndLotPlan || localRes.agents[1].critique).slice(0, 88);
          if (d.today10MinAction) localRes.agents[2].critique = String(d.today10MinAction).slice(0, 88);
        }
        _v6AuditCache[`${room.id}::${_v6QcStep}`] = localRes;
        SHELL.showToast("3人合同深掘査読を反映しました");
      } else if (localRes) {
        _v6AuditCache[`${room.id}::${_v6QcStep}`] = localRes;
        SHELL.showToast("オフライン自前MLで3人合同査読を実行しました (0pt保護)");
      }
      await renderEnlab();
    };

    inner.querySelector("#v6Run0ptAuditBtn")?.addEventListener("click", () => runThreeAgentAudit(false));
    inner.querySelector("#v6Run1ptAuditBtn")?.addEventListener("click", () => runThreeAgentAudit(true));

    inner.querySelectorAll("[data-v6-reject]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const reason = btn.getAttribute("data-v6-reject");
        const dna = STORE.recordEnlabAiFeedback?.({ rejectReason: reason });
        SHELL.showToast(`思考カルテ(DNA v${dna?.version || 2})へNG制約を学習しました`);
      });
    });

    inner.querySelector("#v6ExportMarketPollBtn")?.addEventListener("click", async () => {
      if (!cachedAudit?.conflict || !STORE.exportConflictToCommunityPoll) return;
      const c = cachedAudit.conflict;
      const expRes = STORE.exportConflictToCommunityPoll(thread.id, room.id, {
        roomTitle: room.title,
        genre: room.genre,
        question: c.pollQuestion,
        optA: c.optionA,
        optB: c.optionB,
        humanPctA: 50,
        buyerPctA: cachedAudit.agents?.[0]?.predPct ?? 64,
        profitPctA: cachedAudit.agents?.[1]?.predPct ?? 38
      });
      if (expRes?.ok) {
        SHELL.showToast("『みんな』の2択投票へ市場実験を出題しました！（予測誤差ロック済）");
        await SHELL.switchTab("community");
      }
    });


    // --- [v6.3C 優秀開発者UX: 未保存ドラフト自動保護・リアルタイムゲート解放・サイト需要取込・展示反映] ---
    function flushLiveInputsToQc() {
      if (_v6QcStep === "affinity") {
        const np = inner.querySelector("#v6AfNameplateIn");
        if (np) qc.affinity.nameplate = np.value.trim();
      } else if (_v6QcStep === "relation") {
        const mc = inner.querySelector("#v6RlMechIn");
        if (mc) qc.relation.mechanism = mc.value.trim();
      } else if (_v6QcStep === "tree") {
        if (inner.querySelector("#v6EcoPrice")) {
          qc.tree.eco = {
            ...qc.tree.eco,
            priceYen: Math.max(100, Number(inner.querySelector("#v6EcoPrice")?.value || qc.tree.eco.priceYen)),
            rawMaterialYen: Math.max(0, Number(inner.querySelector("#v6EcoRaw")?.value || qc.tree.eco.rawMaterialYen)),
            yieldPct: Math.max(20, Math.min(100, Number(inner.querySelector("#v6EcoYield")?.value || qc.tree.eco.yieldPct))),
            packageYen: Math.max(0, Number(inner.querySelector("#v6EcoPack")?.value || qc.tree.eco.packageYen)),
            batchQty: Math.max(5, Number(inner.querySelector("#v6EcoQty")?.value || qc.tree.eco.batchQty)),
            batchMinutes: Math.max(10, Number(inner.querySelector("#v6EcoMin")?.value || qc.tree.eco.batchMinutes))
          };
        }
        const sp = inner.querySelector("#v6TrSpecIn"), dc = inner.querySelector("#v6TrDiscardIn");
        if (sp) qc.tree.spec = sp.value.trim();
        if (dc) qc.tree.discard = dc.value.trim();
      } else if (_v6QcStep === "pdpc") {
        const rl = inner.querySelector("#v6PdRuleIn");
        if (rl) qc.pdpc.rule = rl.value.trim();
      }
      STORE.updateDevRoom(thread.id, room.id, {
        cost: {
          materialYen: qc.tree.eco.rawMaterialYen,
          packageYen: qc.tree.eco.packageYen,
          processYen: room.cost?.processYen ?? 60,
          priceYen: qc.tree.eco.priceYen
        },
        stealthQc: {
          conceptCore: {
            whenWho: (qc.affinity.nameplate || "").slice(0, 60),
            pain: (qc.relation.mechanism || "").slice(0, 60),
            shift: (qc.tree.spec || "").slice(0, 70)
          },
          shiftAngle: (qc.tree.spec || "").slice(0, 70)
        },
        qcPipeline: qc
      });
    }

    inner.querySelectorAll(".v6-self-input").forEach((inp) => {
      inp.addEventListener("input", () => {
        flushLiveInputsToQc();
        const liveOpen = Boolean(checkQcStepGates(qc)[_v6QcStep]);
        const b0 = inner.querySelector("#v6Run0ptAuditBtn");
        const b1 = inner.querySelector("#v6Run1ptAuditBtn");
        if (b0) b0.disabled = !liveOpen;
        if (b1) b1.disabled = !liveOpen;
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          flushLiveInputsToQc();
          renderEnlab();
        }
      });
    });

    inner.querySelector("#v6AfCardIn")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); inner.querySelector("#v6AfAddBtn")?.click(); }
    });
    inner.querySelector("#v6TrBranchIn")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); inner.querySelector("#v6TrAddBranchBtn")?.click(); }
    });

    inner.querySelector("#v6ImportSiteSignalBtn")?.addEventListener("click", () => {
      flushLiveInputsToQc();
      const bargains = ml?.pack?.signals?.bargainIngredients || ["大根", "白菜", "みかん"];
      let basketHint = "";
      try {
        const bRaw = JSON.parse(localStorage.getItem("enjoy_v6_shared_basket_v1") || "null");
        const sRaw = JSON.parse(localStorage.getItem("enjoy_v6_static_base_v1") || "null");
        const cookedCnt = sRaw?.recipeStats ? Object.keys(sRaw.recipeStats).length : 0;
        if (bRaw?.items?.length || cookedCnt > 0) {
          basketHint = `知恵袋カゴ定番(${cookedCnt || bRaw.items.length}品)と`;
        }
      } catch (_e) {}
      const sigCard = `${basketHint}市況余剰『${bargains.slice(0, 2).join("・")}』×時短3cm需要`;
      qc.affinity.cards = [...(qc.affinity.cards || []), { id: "sig-" + Date.now(), island: "A", text: sigCard.slice(0, 54) }];
      persistQc(false);
    });

    inner.querySelector("#v6SyncToAtelierBtn")?.addEventListener("click", async () => {
      flushLiveInputsToQc();
      const maskFn = (s) => (window.ENJOY_SECURITY?.maskPii ? window.ENJOY_SECURITY.maskPii(s) : String(s || "")).replace(/(原価|仕入|歩留|時給|粗利)[0-9０-９.%円/h]*/g, "").trim();
      const safeCopy = maskFn(qc.affinity.nameplate || `${room.title}・小ロット仕立て`).slice(0, 88);
      const safeIntro = [
        qc.tree.spec ? `【独自仕様】${maskFn(qc.tree.spec)}` : "",
        qc.pdpc.rule ? `【品質基準】保存・表示検証済` : ""
      ].filter(Boolean).join(" ／ ").slice(0, 280);

      STORE.updateDevRoom(thread.id, room.id, {
        imageBoard: {
          displayTitle: room.imageBoard?.displayTitle || room.title,
          catchcopy: safeCopy,
          intro: safeIntro || room.imageBoard?.intro || safeCopy
        },
        menuBoard: {
          addItem: (room.menuBoard?.items || []).length === 0 ? {
            name: room.title.slice(0, 48),
            spec: qc.tree.eco.is3cm ? "3cm防湿平袋" : "小ロット仕様",
            priceYen: qc.tree.eco.priceYen,
            tag: "R&D検証済",
            note: (qc.tree.spec || "").slice(0, 80)
          } : undefined
        }
      });
      wsTab = "atelier";
      SHELL.showToast("原価・歩留の秘密を遮断し、アトリエ展示ボードへ反映しました");
      await renderEnlab();
    });

    container.querySelectorAll("[data-ws-tab]").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => { flushLiveInputsToQc(); }, { capture: true });
    });

    polishStudioDomNodes(container);
  }
  // =========================================================
  // === [v6.3-ENLAB-NEW-QC4-AND-3AGENT-CLASH-ENGINE-END] ===
  // =========================================================

  function applyV50StudioWorkspace(container, thread, room, growth) {
    return renderV6StudioDesignWorkspace(container, thread, room, growth);
    if (!container || !thread || !room || !growth) return;

    const TAB_META = [
      { id: "room",    icon: "compass", label: "概要" },
      { id: "talk",    icon: "chat",    label: "トーク" },
      { id: "roadmap", icon: "sliders", label: "発想" },
      { id: "atelier", icon: "box",     label: "アトリエ" },
      { id: "detail",  icon: "gear",    label: "設定" }
    ];

    // 1) 全5タブ共通: 下ドックを『概要 / トーク / 発想 / アトリエ / 設定』＋線画SVGへ統一
    container.querySelectorAll("[data-ws-tab]").forEach((btn) => {
      const tid = btn.getAttribute("data-ws-tab");
      const m = TAB_META.find((x) => x.id === tid);
      if (m) {
        btn.innerHTML = `<span style="display:flex;flex-direction:column;align-items:center;gap:3px;">${stSvg(m.icon, 16)}<span>${m.label}</span></span>`;
      }
    });

    // 2) 全5タブ共通: 上部ヘッダーの短語＆SVG化
    const leftBtn = container.querySelector("#wsHeadLeftBtn");
    if (leftBtn) {
      leftBtn.innerHTML = `${stSvg("arrowLeft", 13)} ${wsTab === "room" ? "一覧" : "概要"}`;
    }
    const headEl = leftBtn?.parentElement;
    if (headEl && headEl.children.length >= 2) {
      const titleNode = headEl.children[1];
      if (titleNode && wsTab !== "room") {
        const tm = TAB_META.find((x) => x.id === wsTab);
        if (tm) titleNode.textContent = `${room.title} · ${tm.label}`;
      }
      Array.from(headEl.querySelectorAll("button")).forEach((hb) => {
        if (hb === leftBtn) return;
        const ht = (hb.textContent || "").trim();
        if (ht === "✕" || ht === "×") {
          hb.setAttribute("aria-label", "一覧へ戻る");
          hb.innerHTML = stSvg("close", 15);
        } else if (/公開|外見え/.test(ht)) {
          hb.innerHTML = `${stSvg("shield", 13)} ${room.publicPreview ? "公開中" : "非公開"}`;
        }
      });
    }

    const inner = container.querySelector(".enlab-ws-inner");
    if (!inner) {
      polishStudioDomNodes(container);
      return;
    }

    const bKeys = resolveStudioBoardKeys();
    const st = growth.stats;
    const ef = growth.effort;

    const phases = [
      { num: "01", name: "企画", done: ef.hasCore },
      { num: "02", name: "採算", done: st.sellPrice > 0 && st.profit > 0 },
      { num: "03", name: "試作", done: st.protoCount >= 1 },
      { num: "04", name: "法規", done: st.doneChecks >= st.allChecks && st.allChecks > 0 },
      { num: "05", name: "公開", done: Boolean(room.publicPreview || room.agreement?.agreed) }
    ];
    const firstUndoneIdx = phases.findIndex((p) => !p.done);
    const curPhaseIdx = firstUndoneIdx >= 0 ? firstUndoneIdx : 4;

    // 3) Tab 1: 『概要』
    if (wsTab === "room") {
      const origCalBtn = inner.querySelector("#wsCalBarBtn, [data-open-cal]");
      const existingAiBar = container.querySelector("#enlabCloudAiBar");

      const marginPct = st.sellPrice > 0 ? Math.round((st.profit / st.sellPrice) * 100) : 0;
      const nextAct = !ef.hasCore
        ? { label: "コンセプト", kind: "sqc", key: "concept" }
        : !(st.sellPrice > 0 && st.profit > 0)
          ? { label: "原価試算", kind: "board", key: bKeys.cost }
          : st.protoCount < 1
            ? { label: "A/B比較", kind: "board", key: bKeys.proto }
            : st.doneChecks < st.allChecks
              ? { label: "表示7項目", kind: "board", key: bKeys.legal }
              : { label: "企画カルテ", kind: "sqc", key: "karte" };

      const decisions = Array.isArray(room.decisionMemos) && room.decisionMemos.length
        ? room.decisionMemos.slice(0, 2).map((d) => typeof d === "string" ? d : (d?.text || ""))
        : (room.boardNotes || []).slice(0, 2).map((n) => n?.text || "");

      inner.innerHTML = `
        <div class="v50-st-wrap">
          <section class="v50-st-kpis" aria-label="採算・進捗指標">
            <button type="button" class="v50-st-kpi" data-st-open-board="${SEC.escapeHtml(bKeys.cost)}">
              <small>売価</small>
              <strong>${st.sellPrice > 0 ? `¥${st.sellPrice.toLocaleString()}` : "未設定"}</strong>
            </button>
            <button type="button" class="v50-st-kpi" data-st-open-board="${SEC.escapeHtml(bKeys.cost)}">
              <small>原価</small>
              <strong>¥${st.totalCost.toLocaleString()}</strong>
            </button>
            <button type="button" class="v50-st-kpi ${st.sellPrice > 0 ? (st.profit > 0 ? "is-pos" : "is-neg") : ""}" data-st-open-board="${SEC.escapeHtml(bKeys.cost)}">
              <small>粗利</small>
              <strong>${st.sellPrice > 0 ? `¥${st.profit.toLocaleString()}(${marginPct}%)` : "—"}</strong>
            </button>
            <button type="button" class="v50-st-kpi" data-st-goto-tab="roadmap">
              <small>R&amp;D</small>
              <strong>${growth.score}%</strong>
            </button>
          </section>

          <section class="v50-st-stepper" aria-label="開発工程">
            ${phases.map((p, idx) => `
              <button type="button" class="v50-st-step ${p.done ? "is-done" : idx === curPhaseIdx ? "is-cur" : ""}" data-st-goto-tab="roadmap">
                <small>${p.num}</small>
                <span>${p.name}</span>
              </button>
            `).join("")}
          </section>

          <section class="v50-st-sheet">
            <div class="v50-st-row">
              <span class="v50-st-key">次の一手</span>
              <span class="v50-st-val">${SEC.escapeHtml(nextAct.label)}</span>
              <button type="button" class="v50-st-act is-dark" data-st-next-kind="${nextAct.kind}" data-st-next-key="${SEC.escapeHtml(nextAct.key)}">
                開く ${stSvg("arrowRight", 12)}
              </button>
            </div>
            <div class="v50-st-row">
              <span class="v50-st-key">目標日</span>
              <span class="v50-st-val">${SEC.escapeHtml(room.targetDate || "未設定")}</span>
              <button type="button" class="v50-st-act" id="v52CalTriggerBtn">${stSvg("clock", 12)} 予定</button>
            </div>
            <div class="v50-st-row">
              <span class="v50-st-key">試作・票</span>
              <span class="v50-st-val">A/B ${st.protoCount}件 · 投票 ${ef.totalVoices}票</span>
              <button type="button" class="v50-st-act" data-st-goto-tab="roadmap">発想</button>
            </div>
            <div class="v50-st-row">
              <span class="v50-st-key">決定メモ</span>
              <span class="v50-st-val">${decisions.filter(Boolean).length ? SEC.escapeHtml(decisions.filter(Boolean).join(" / ")) : "未記録"}</span>
              <button type="button" class="v50-st-act" data-st-open-sqc="karte">企画書</button>
            </div>
          </section>

          <div id="v52StudioAiSlot"></div>
        </div>
      `;

      if (existingAiBar) {
        inner.querySelector("#v52StudioAiSlot")?.appendChild(existingAiBar);
      }

      inner.querySelector("#v52CalTriggerBtn")?.addEventListener("click", () => {
        if (origCalBtn) { origCalBtn.disabled = false; origCalBtn.click(); }
        else if (typeof openAddCalEventModal === "function") openAddCalEventModal(thread, room);
        else { wsTab = "detail"; renderEnlab(); }
      });
      inner.querySelectorAll("[data-st-open-board]").forEach((b) => {
        b.addEventListener("click", () => openBoardDetailModal(thread.id, room.id, b.getAttribute("data-st-open-board")));
      });
      inner.querySelectorAll("[data-st-open-sqc]").forEach((b) => {
        b.addEventListener("click", () => openStealthQcModal(thread, room, b.getAttribute("data-st-open-sqc")));
      });
      inner.querySelectorAll("[data-st-goto-tab]").forEach((b) => {
        b.addEventListener("click", () => { wsTab = b.getAttribute("data-st-goto-tab") || "roadmap"; renderEnlab(); });
      });
      inner.querySelector("[data-st-next-kind]")?.addEventListener("click", (e) => {
        const kind = e.currentTarget.getAttribute("data-st-next-kind");
        const key = e.currentTarget.getAttribute("data-st-next-key");
        if (kind === "sqc") openStealthQcModal(thread, room, key);
        else openBoardDetailModal(thread.id, room.id, key);
      });
      polishStudioDomNodes(container);
      return;
    }

    // 4) Tab 3: 『発想』
    if (wsTab === "roadmap") {
      const subSwitchBtns = Array.from(inner.querySelectorAll("button")).filter((b) => {
        const t = (b.textContent || "").trim();
        return /(攻略|マップ|ロードマップ|やること|タスク|分岐|多数決|投票)/.test(t) && !/チーム多数決/.test(t);
      });

      subSwitchBtns.forEach((b) => {
        const t = b.textContent || "";
        if (/マップ|攻略|ロードマップ/.test(t)) b.textContent = "工程";
        else if (/やること|タスク/.test(t)) b.textContent = `タスク(${(room.todos || []).filter((x) => !x.done).length})`;
        else if (/多数決|分岐|投票/.test(t)) b.textContent = `投票(${(room.polls || []).length})`;
      });

      const isMapSubView = Boolean(
        inner.textContent?.includes("AREA 1") ||
        inner.textContent?.includes("ひらめき付箋") ||
        inner.textContent?.includes("タネの森")
      );
      if (!isMapSubView) {
        polishStudioDomNodes(container);
        return;
      }

      const liveOrigBtns = {};
      inner.querySelectorAll("button, [role='button']").forEach((el) => {
        const txt = (el.textContent || "").trim();
        if (/突破して次へ|攻略|やること|タスク\(/.test(txt)) return;
        if (/付箋/.test(txt)) liveOrigBtns.notes = el;
        else if (/市場|ターゲット/.test(txt)) liveOrigBtns.market = el;
        else if (/シード/.test(txt)) liveOrigBtns.seed = el;
        else if (/原価/.test(txt)) liveOrigBtns.cost = el;
        else if (/勝ち筋/.test(txt)) liveOrigBtns.pos = el;
        else if (/逆算/.test(txt)) liveOrigBtns.tree = el;
        else if (/試作|A\/B/i.test(txt)) liveOrigBtns.proto = el;
        else if (/なぜ|モヤモヤ/.test(txt)) liveOrigBtns.why = el;
        else if (/表示|法規/.test(txt)) liveOrigBtns.legal = el;
      });

      const isDetail = _v50StudioDensity === "detail";
      const phaseBlocks = [
        {
          num: "01", title: "企画・構想",
          tools: [
            { icon: "compass",  label: "コンセプト", done: Boolean(room.stealthQc?.conceptCore?.whenWho), sqc: "concept", basic: true },
            { icon: "fileText", label: "付箋メモ",   done: (room.boardNotes || []).length > 0, mark: (room.boardNotes || []).length || "", slot: "notes", fb: bKeys.notes, basic: true },
            { icon: "users",    label: "ターゲット", done: Boolean(room.marketPos?.target), slot: "market", fb: bKeys.market, basic: true },
            { icon: "bolt",     label: "独自ズラし", done: Boolean(room.stealthQc?.shiftAngle), sqc: "shift", basic: false },
            { icon: "spark",    label: "王道シード", done: false, slot: "seed", fb: bKeys.seed, basic: false }
          ]
        },
        {
          num: "02", title: "原価・採算",
          tools: [
            { icon: "sliders", label: "原価試算", done: st.sellPrice > 0, mark: st.sellPrice > 0 ? `¥${st.sellPrice}` : "", slot: "cost", fb: bKeys.cost, basic: true },
            { icon: "chart",   label: "価格比較", done: Boolean(room.marketPos?.competitors), slot: "pos", fb: bKeys.pos, basic: false },
            { icon: "clock",   label: "逆算日程", done: Boolean(room.targetDate), slot: "tree", fb: bKeys.tree, basic: false }
          ]
        },
        {
          num: "03", title: "試作・検証",
          tools: [
            { icon: "lab",     label: "A/B比較",  done: st.protoCount > 0, mark: st.protoCount || "", slot: "proto", fb: bKeys.proto, basic: true },
            { icon: "search",  label: "要因点検", done: ef.drawerChecks > 0, mark: ef.drawerChecks || "", sqc: "drawers", basic: true },
            { icon: "refresh", label: "深掘分析", done: (room.whyList || []).length > 0, slot: "why", fb: bKeys.why, basic: false }
          ]
        },
        {
          num: "04", title: "表示・法規",
          tools: [
            { icon: "check",  label: "表示7項目", done: st.doneChecks >= st.allChecks && st.allChecks > 0, mark: `${st.doneChecks}/${st.allChecks}`, slot: "legal", fb: bKeys.legal, basic: true },
            { icon: "shield", label: "品質防衛",  done: ef.shieldCount >= 3, mark: ef.shieldCount ? `${ef.shieldCount}/5` : "", sqc: "karte", basic: false }
          ]
        },
        {
          num: "05", title: "公開・合意",
          tools: [
            { icon: "box",      label: "アトリエ",  done: st.visibleMenu > 0, gotoTab: "atelier", basic: true },
            { icon: "fileText", label: "企画カルテ", done: ef.total >= 50, sqc: "karte", basic: true },
            { icon: "gear",     label: "公開・合意", done: Boolean(room.publicPreview || room.agreement?.agreed), gotoTab: "detail", basic: true }
          ]
        }
      ];

      inner.innerHTML = `
        <div class="v50-st-wrap">
          <div class="v50-st-bar">
            <div id="v50SubSegMount"></div>
            <div class="v50-st-seg" role="tablist" aria-label="表示密度">
              <button type="button" class="v50-st-segbtn ${!isDetail ? "active" : ""}" data-st-density="basic">基本</button>
              <button type="button" class="v50-st-segbtn ${isDetail ? "active" : ""}" data-st-density="detail">詳細</button>
            </div>
          </div>

          ${phaseBlocks.map((pb) => {
            const visibleTools = pb.tools.filter((t) => isDetail || t.basic);
            return `
              <section class="v50-st-phase">
                <div class="v50-st-phead">
                  <div style="display:flex;align-items:center;gap:7px;">
                    <span class="v50-st-pnum">${pb.num}</span>
                    <strong class="v50-st-ptitle">${pb.title}</strong>
                  </div>
                </div>
                <div class="v50-st-tools">
                  ${visibleTools.map((t) => {
                    const attr = t.sqc
                      ? `data-st-sqc="${t.sqc}"`
                      : t.gotoTab
                        ? `data-st-tab="${t.gotoTab}"`
                        : `data-st-slot="${t.slot}" data-st-fb="${SEC.escapeHtml(t.fb || t.slot)}"`;
                    const markTxt = t.mark ? String(t.mark) : (t.done ? "✓" : "");
                    return `
                      <button type="button" class="v50-st-tool ${t.done ? "is-done" : ""}" ${attr}>
                        <span class="v50-st-tool-lbl">${stSvg(t.icon, 14)} <span>${t.label}</span></span>
                        <span class="v50-st-mark">${SEC.escapeHtml(markTxt)}</span>
                      </button>
                    `;
                  }).join("")}
                </div>
              </section>
            `;
          }).join("")}
        </div>
      `;

      const mountEl = inner.querySelector("#v50SubSegMount");
      if (mountEl && subSwitchBtns.length >= 2) {
        const seg = document.createElement("div");
        seg.className = "v50-st-seg";
        subSwitchBtns.slice(0, 3).forEach((btn) => {
          btn.className = `v50-st-segbtn ${btn.classList.contains("active") || /工程/.test(btn.textContent || "") ? "active" : ""}`;
          seg.appendChild(btn);
        });
        mountEl.replaceWith(seg);
      }

      inner.querySelectorAll("[data-st-density]").forEach((b) => {
        b.addEventListener("click", () => {
          _v50StudioDensity = b.getAttribute("data-st-density") === "detail" ? "detail" : "basic";
          renderEnlab();
        });
      });
      inner.querySelectorAll("[data-st-sqc]").forEach((b) => {
        b.addEventListener("click", () => openStealthQcModal(thread, room, b.getAttribute("data-st-sqc")));
      });
      inner.querySelectorAll("[data-st-tab]").forEach((b) => {
        b.addEventListener("click", () => {
          wsTab = b.getAttribute("data-st-tab") || "atelier";
          renderEnlab();
        });
      });
      inner.querySelectorAll("[data-st-slot]").forEach((b) => {
        b.addEventListener("click", () => {
          const slot = b.getAttribute("data-st-slot") || "";
          const fbKey = b.getAttribute("data-st-fb") || slot;
          const origEl = liveOrigBtns[slot];
          if (origEl) {
            origEl.disabled = false;
            origEl.removeAttribute("disabled");
            origEl.click();
          }
          setTimeout(() => {
            const anyOpen = Array.from(document.querySelectorAll("[id*='modal' i], .modal-backdrop, .modal-overlay, .modal, [role='dialog']"))
              .some((m) => !m.hidden && !m.closest("[hidden]") && getComputedStyle(m).display !== "none" && m.getBoundingClientRect().height > 60);
            if (!anyOpen) openBoardDetailModal(thread.id, room.id, fbKey);
          }, 25);
        });
      });
      polishStudioDomNodes(container);
      return;
    }

    // 5) Tab 2(トーク) / Tab 4(アトリエ) / Tab 5(設定): リスナーを一切壊さず絵文字除去＆短語化
    polishStudioDomNodes(container);
  }
    // === [v5.0-STUDIO-ENGINE-END] ===


  const GENRE_OPTIONS = Object.freeze([
    "乾燥野菜・フルーツ",
    "シロップ・飲料",
    "ジャム・コンフィチュール",
    "焼き菓子・米粉スイーツ",
    "調味料・ドレッシング",
    "粉末・スープ",
    "加工食品"
  ]);

  // 運営協力・初期シード辞書（Stage 0〜1用：Stage 2以降は R2 enjoy_dev_seeds.json ＆ MLへ自動切替）
  function getGenreSeed(genre) {
    const r2g = _liveDevSeedsBank?.genres?.[genre];
    if (r2g && r2g.tip) return { tip: String(r2g.tip), priceHint: String(r2g.priceHint || "480〜880円目安") };
    return DEV_GENRE_SEEDS[genre] || DEV_GENRE_SEEDS.default;
  }

  const DEV_GENRE_SEEDS = Object.freeze({
    "乾燥野菜・フルーツ": {
      tip: "60℃前後の低温乾燥×厚み調整で旨みと柔らかさを両立し、中身が見える窓付きクラフト袋＋40g食べきりサイズが初動の鉄板です。",
      priceHint: "450〜650円（40g目安）"
    },
    "シロップ・飲料": {
      tip: "炭酸4倍希釈＋お湯割りの2way提案が通年売れやすく、200mlスイングボトル×手書き風ラベルでギフト単価1,100円台が狙えます。",
      priceHint: "980〜1,380円（200ml目安）"
    },
    "粉末・スープ": {
      tip: "端材アップサイクルのストーリーと「お湯30秒」の時短価値が強力。吸湿テスト（乾燥剤選定）をSTEP 3で先に済ませるのが成功パターンです。",
      priceHint: "380〜550円（3〜5杯分目安）"
    },
    default: {
      tip: "初回は30〜50個の小ロットテスト販売で原価率45%以内を守り、試食の声を『お客さんの声トップ3』で拾って2ロット目を磨くのが最短です。",
      priceHint: "480〜880円（お試し小ロット目安）"
    }
  });

  // 攻略マップ 5エリア構成（必須ルート＋寄り道手法マス）
  const ROADMAP_AREAS = Object.freeze([
    {
      stepIdx: 0,
      code: "AREA 1",
      short: "タネ",
      icon: "🌱",
      name: "タネの森",
      goalHint: "素材の強みと届けたい相手を言語化する",
      mainNode: {
        board: "whiteboard",
        icon: "🎨",
        title: "ひらめき付箋ボード",
        method: "親和図法",
        reward: "📣 伝わる力 UP"
      },
      sideNodes: [
        { board: "market", icon: "📌", title: "市場・ターゲット", method: "顧客整理", reward: "💰 もうけ力" },
        { board: "aidea",  icon: "✨", title: "AI王道シード",    method: "発想支援", reward: "📣 伝わる力" }
      ]
    },
    {
      stepIdx: 1,
      code: "AREA 2",
      short: "企画原価",
      icon: "💰",
      name: "利益の砦",
      goalHint: "赤字を防ぎ、売れる価格帯と勝ち筋を固める",
      mainNode: {
        board: "cost",
        icon: "💰",
        title: "原価＆ブレ監視メーター",
        method: "管理図・試算",
        reward: "💰 もうけ力 大UP"
      },
      sideNodes: [
        { board: "posmap", icon: "", title: "勝ち筋マップ",   method: "散布図",   reward: "💰 もうけ力" },
        { board: "tree",   icon: "🌿", title: "ゴール逆算ツリー", method: "系統図法", reward: "💰 もうけ力" }
      ]
    },
    {
      stepIdx: 2,
      code: "AREA 3",
      short: "試作",
      icon: "🧪",
      name: "試作の工房",
      goalHint: "A/B比較でベスト配合を決め、悩みを原因分解する",
      mainNode: {
        board: "proto",
        icon: "🧪",
        title: "試作A/B 勝ち抜き表",
        method: "マトリックス",
        reward: "😋 おいしさ 大UP"
      },
      sideNodes: [
        { board: "why",  icon: "❓", title: "モヤモヤ分解", method: "特性要因図", reward: "😋 おいしさ" },
        { action: "poll", icon: "⚖️", title: "チーム多数決", method: "分岐決定",   reward: "📣 伝わる力" }
      ]
    },
    {
      stepIdx: 3,
      code: "AREA 4",
      short: "表示法規",
      icon: "🛡️",
      name: "安心・品質ゲート",
      goalHint: "食品表示7項目とチームの約束を守り切る",
      mainNode: {
        board: "legal",
        icon: "📋",
        title: "安心・法規シールド",
        method: "チェックシート",
        reward: "🛡️ 安心法規 大UP"
      },
      sideNodes: [
        { tab: "detail",    icon: "🤝", title: "ゆる約束メモ",   method: "合意管理", reward: "🛡️ 安心法規" },
        { board: "decision", icon: "📝", title: "ルーム決定メモ", method: "方針記録", reward: "📣 伝わる力" }
      ]
    },
    {
      stepIdx: 4,
      code: "GOAL",
      short: "巣立ち",
      icon: "🚀",
      name: "マルシェ巣立ち",
      goalHint: "試食の声を集め、アトリエの展示ボードを仕上げて発売！",
      mainNode: {
        board: "voice",
        icon: "📊",
        title: "お客さんの声トップ3",
        method: "パレート図",
        reward: "📣 伝わる力 大UP"
      },
      sideNodes: [
        { tab: "atelier", icon: "🎨", title: "アトリエ展示仕上げ", method: "お品書き", reward: "🚀 発売準備" },
        { tab: "detail",  icon: "🔄", title: "2代目アレンジ引継",  method: "次期展開", reward: "🌱 継続成長" }
      ]
    }
  ]);

  const ROLE_META = Object.freeze({
    farm:    { label: "農家・一次産業", color: "#2F855A", mark: "農" },
    factory: { label: "加工・工房",     color: "#E06D1F", mark: "工" },
    design:  { label: "デザイン・印刷", color: "#7C3AED", mark: "デ" },
    shop:    { label: "販売・カフェ",   color: "#C2410C", mark: "店" },
    craft:   { label: "つくり手・特技", color: "#3D5245", mark: "技" }
  });

  const AREA_COORDS = Object.freeze({
    "枚方": [34.814, 135.650],
    "寝屋川": [34.766, 135.628],
    "交野": [34.788, 135.680],
    "高槻": [34.848, 135.617],
    "東大阪": [34.679, 135.601],
    "守口": [34.737, 135.564],
    "門真": [34.739, 135.587],
    "四條畷": [34.739, 135.639],
    "大東": [34.712, 135.623],
    "大阪": [34.694, 135.502],
    "京田辺": [34.815, 135.768],
    "宇治": [34.884, 135.800],
    "八幡": [34.876, 135.708],
    "京都": [35.012, 135.768],
    "神戸": [34.690, 135.196],
    "兵庫": [34.691, 135.183],
    "奈良": [34.685, 135.833],
    "滋賀": [35.004, 135.869]
  });

  const AREA_PRESETS = Object.freeze([
    { id: "all",    label: "すべての地域" },
    { id: "北河内", label: "北河内（枚方・寝屋川・交野）" },
    { id: "大阪",   label: "大阪府" },
    { id: "京都",   label: "京都府" }
  ]);

  function todayYmd() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function diffDaysFromToday(ymd) {
    const m = String(ymd || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const now = new Date();
    const a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const b = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Math.round((b - a) / 86400000);
  }

  function safeImgSrc(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^data:image\/(webp|png|jpeg|svg\+xml);/i.test(raw)) return raw;
    return SEC.sanitizeUrl(raw);
  }

  function ensureModalAboveOverlay() {
    const bd = document.getElementById("commonModalBackdrop");
    if (bd) bd.style.zIndex = "220";
    const toast = document.getElementById("commonToast");
    if (toast) toast.style.zIndex = "260";
  }

  function openSafeModal(title, html, onMount) {
    ensureModalAboveOverlay();
    SHELL.openModal(title, html, onMount);
  }

  function resolveAreaCoordsByText(text) {
    const raw = String(text || "");
    const keys = Object.keys(AREA_COORDS).sort((a, b) => b.length - a.length);
    for (const k of keys) {
      if (raw.includes(k)) return AREA_COORDS[k];
    }
    return null;
  }

  function resolveApproxLatLng(maker) {
    if (typeof maker.lat === "number" && typeof maker.lng === "number") {
      return [Math.round(maker.lat * 1000) / 1000, Math.round(maker.lng * 1000) / 1000];
    }
    return resolveAreaCoordsByText(maker.area);
  }

  function calcDistanceKm(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b)) return Infinity;
    const R = 6371;
    const dLat = ((b[0] - a[0]) * Math.PI) / 180;
    const dLng = ((b[1] - a[1]) * Math.PI) / 180;
    const lat1 = (a[0] * Math.PI) / 180;
    const lat2 = (b[0] * Math.PI) / 180;
    const h =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }

  function matchesAreaPreset(areaText, preset) {
    if (preset === "all") return true;
    const raw = String(areaText || "");
    if (preset === "北河内") return /枚方|寝屋川|交野|守口|門真|大東|四條畷|北河内/.test(raw);
    return raw.includes(preset);
  }

  function computeMakerMatch(maker, diagType, signalCount) {
    const baseMap = { factory: 94, design: 91, shop: 89, farm: 86, craft: 85 };
    let score = baseMap[maker.role] || 84;
    if (/枚方|寝屋川|交野|東大阪/.test(maker.area || "")) score += 3;
    if ((maker.tags || []).some((t) => /小ロット|試作|テスト/.test(t))) score += 2;
    score = Math.min(99, score + Math.min(2, Math.floor((signalCount || 0) / 5)));

    let reason = "近隣エリアで小ロット共創しやすい相手です";
    if (maker.role === "factory") reason = `${diagType || "計画派"}と好相性・小ロット加工テストが可能`;
    else if (maker.role === "design") reason = "初回マルシェ向けの小ロット包材・表示相談に強い";
    else if (maker.role === "shop") reason = "試食会・テスト販売棚でお客さんの声を集められる";
    else if (maker.role === "farm") reason = "同じ一次産業同士で共同出店・素材コラボが組みやすい";
    return { score, reason };
  }

  // ---------------------------------------------------------
  // 2. 育成評価・攻略メダル・4角形SVGレーダーチャート（0pt無料）
  // ---------------------------------------------------------
  function getActiveDevMembersCount(thread) {
    const members = thread?.members || [];
    const active = members.filter((m) => !m.isWatcher);
    return Math.max(1, active.length);
  }

  function evaluateRoomGrowth(room) {
    const c = room.cost || {};
    const totalCost = Number(c.materialYen || 0) + Number(c.packageYen || 0) + Number(c.processYen || 0);
    const sellPrice = Number(c.priceYen || 0);
    const profit = sellPrice - totalCost;
    const costRate = sellPrice > 0 ? Math.round((totalCost / sellPrice) * 100) : 100;

    const protoList = room.protoAB || [];
    const hasAdoptedProto = protoList.some((p) => p.adopted);
    const whySolved = (room.whyList || []).filter((w) => w.countermeasure && w.countermeasure !== "検討中").length;
    const checks = room.checks || [];
    const doneChecks = checks.filter((x) => x.done).length;
    const allChecks = checks.length || 7;
    const ib = room.imageBoard || { album: [], cards: [] };
    const mb = room.menuBoard || { items: [] };
    const visibleAlbum = (ib.album || []).filter((a) => a.visible !== false && a.url).length;
    const visibleCards = (ib.cards || []).filter((x) => x.visible !== false && String(x.body || "").trim().length >= 8).length;
    const visibleMenu = (mb.items || []).filter((x) => x.visible !== false && String(x.name || "").trim().length >= 2).length;
    const voiceTotal = (room.voiceCounts || []).reduce((s, v) => s + Number(v.count || 0), 0);
    const bites = room.biteQuests || [];

    // ① おいしさ（商品力）
    let taste = 12 + Math.min(34, protoList.length * 17) + (hasAdoptedProto ? 18 : 0) + Math.min(20, whySolved * 10) + Math.min(10, visibleAlbum * 5);
    if (bites.some((b) => b.param === "taste")) taste += 6;
    taste = Math.min(100, taste);

    // ② もうけ力（経営力）
    let profitScore = 10;
    if (sellPrice > 0 && profit > 0) profitScore += 28;
    if (sellPrice > 0 && costRate <= 55) profitScore += 18;
    if (room.marketPos?.target && room.marketPos?.reason) profitScore += 18;
    if ((room.posPoints || []).length >= 2) profitScore += 12;
    if ((room.treeGoals || []).length >= 1) profitScore += 14;
    if (bites.some((b) => b.param === "profit")) profitScore += 6;
    profitScore = Math.min(100, profitScore);

    // ③ 安心・法規（信頼力）
    let safety = Math.round((doneChecks / allChecks) * 72);
    if (room.agreement?.agreed) safety += 18;
    if (room.optIn?.processShare) safety += 10;
    safety = Math.min(100, safety);

    // ④ 伝わる力（販売力）
    let appeal = 10;
    if (ib.catchcopy) appeal += 16;
    if (ib.intro) appeal += 12;
    appeal += Math.min(18, visibleAlbum * 9);
    appeal += Math.min(16, visibleCards * 6);
    appeal += Math.min(14, visibleMenu * 7);
    appeal += Math.min(12, Math.min(3, (room.voiceCounts || []).length) * 4);
    appeal += Math.min(8, (room.decisionMemos || []).length * 4);
    appeal = Math.min(100, appeal);

    const rawStatsForEffort = {
      totalCost, sellPrice, profit, costRate,
      protoCount: protoList.length,
      doneChecks, allChecks,
      visibleAlbum, visibleCards, visibleMenu, voiceTotal
    };
    const effort = computeEffortWeightedRd(room, rawStatsForEffort);
    const minParam = Math.min(taste, profitScore, safety, appeal);
    const score = effort.total;

    let lv = 1;
    let rank = { key: "seed", label: "PHASE 01", nextTarget: 20 };
    if (score >= 80 && hasAdoptedProto && doneChecks === allChecks && sellPrice > totalCost) {
      lv = 5; rank = { key: "master", label: "STUDIO MASTER", nextTarget: 100 };
    } else if (score >= 55) {
      lv = 4; rank = { key: "bloom", label: "PHASE 04", nextTarget: 80 };
    } else if (score >= 35) {
      lv = 3; rank = { key: "bud", label: "PHASE 03", nextTarget: 55 };
    } else if (score >= 20) {
      lv = 2; rank = { key: "sprout", label: "PHASE 02", nextTarget: 35 };
    }

    const nodeCleared = {
      whiteboard: (room.boardNotes || []).length >= 1,
      market: Boolean(room.marketPos?.target && room.marketPos?.reason),
      aidea: (room.aiIdeas || []).length >= 1,
      cost: sellPrice > 0 && profit > 0,
      posmap: (room.posPoints || []).length >= 2,
      tree: (room.treeGoals || []).length >= 1,
      proto: protoList.length >= 1,
      why: whySolved >= 1,
      legal: doneChecks >= Math.ceil(allChecks * 0.7),
      decision: (room.decisionMemos || []).length >= 1,
      voice: voiceTotal >= 3
    };

    const medals = [
      { id: "m_seed",  icon: "🌱", label: "タネの芽吹き",       earned: nodeCleared.whiteboard && nodeCleared.market },
      { id: "m_cost",  icon: "💰", label: "黒字設計クリア",     earned: nodeCleared.cost && costRate <= 55 },
      { id: "m_proto", icon: "🧪", label: "試作A/B 突破",       earned: hasAdoptedProto },
      { id: "m_why",   icon: "💡", label: "壁を乗り越えた",     earned: whySolved >= 1 },
      { id: "m_legal", icon: "🛡️", label: "安心シールド完遂",   earned: doneChecks === allChecks },
      { id: "m_voice", icon: "📣", label: "お客さんの声10件",   earned: voiceTotal >= 10 },
      { id: "m_menu",  icon: "🍽️", label: "お品書き完成",       earned: visibleMenu >= 2 && visibleAlbum >= 1 }
    ];

    const paramList = [
      { key: "taste",  label: "おいしさ",  val: taste },
      { key: "profit", label: "もうけ力",  val: profitScore },
      { key: "safety", label: "安心・法規", val: safety },
      { key: "appeal", label: "伝わる力",  val: appeal }
    ].sort((a, b) => a.val - b.val);

    const weakest = paramList[0];
    const strongest = paramList[paramList.length - 1];
    let diagnosis = `『${strongest.label}』が武器！次は『${weakest.label}（${weakest.val}）』を伸ばすと発売ブーストに近づきます。`;
    if (lv === 5) diagnosis = "4拍子そろった『マルシェ優等生』！初週急上昇×2.0＆送料無料優先枠を達成しています。";
    else if (sellPrice > 0 && profit <= 0) diagnosis = "⚠️ 赤字ラインです！ロードマップの「💰原価＆ブレ監視」で売価を見直そう。";

    return {
      lv,
      score,
      effort,
      minParam,
      rank,
      params: { taste, profit: profitScore, safety, appeal },
      weakest,
      diagnosis,
      nodeCleared,
      medals,
      stats: {
        totalCost, sellPrice, profit, costRate,
        protoCount: protoList.length,
        doneChecks, allChecks,
        visibleAlbum, visibleCards, visibleMenu, voiceTotal
      }
    };
  }

  function buildRadarSvgHtml(params) {
    const cx = 62;
    const cy = 62;
    const r = 42;
    const pt = (val, dx, dy) => {
      const ratio = Math.max(0.14, Math.min(1, Number(val || 0) / 100));
      return `${(cx + dx * r * ratio).toFixed(1)},${(cy + dy * r * ratio).toFixed(1)}`;
    };
    const poly = [
      pt(params.taste, 0, -1),
      pt(params.profit, 1, 0),
      pt(params.safety, 0, 1),
      pt(params.appeal, -1, 0)
    ].join(" ");
    const grid = (scale) =>
      `${cx},${cy - r * scale} ${cx + r * scale},${cy} ${cx},${cy + r * scale} ${cx - r * scale},${cy}`;

    return `
      <svg viewBox="0 0 124 124" aria-label="4パラメータレーダーチャート">
        <polygon points="${grid(1)}" fill="#FAF7F2" stroke="#D6CBB8" stroke-width="1"/>
        <polygon points="${grid(0.66)}" fill="none" stroke="#E5DDD0" stroke-width="1" stroke-dasharray="2 2"/>
        <polygon points="${grid(0.33)}" fill="none" stroke="#E5DDD0" stroke-width="1"/>
        <line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy + r}" stroke="#E5DDD0" stroke-width="1"/>
        <line x1="${cx - r}" y1="${cy}" x2="${cx + r}" y2="${cy}" stroke="#E5DDD0" stroke-width="1"/>
        <polygon points="${poly}" fill="rgba(224,109,31,0.28)" stroke="#E06D1F" stroke-width="2.2" stroke-linejoin="round"/>
        <text x="62" y="13" text-anchor="middle" font-size="9" font-weight="800" fill="#1F1C18">おいしさ</text>
        <text x="115" y="65" text-anchor="end" font-size="9" font-weight="800" fill="#1F1C18">もうけ</text>
        <text x="62" y="118" text-anchor="middle" font-size="9" font-weight="800" fill="#1F1C18">安心法規</text>
        <text x="9" y="65" text-anchor="start" font-size="9" font-weight="800" fill="#1F1C18">伝わる</text>
      </svg>
    `;
  }

  const STARTER_MICRO_QUESTS = Object.freeze([
    {
      id: "bq-taste-1", param: "taste", stepIdx: 2, genre: "all",
      question: "直近の試作の味バランス、いまの感触はどれに近い？",
      options: [
        { label: "ちょうどいい！", memo: "【ひとくち記録】味のバランス良好。このまま再現性を固める" },
        { label: "甘み・旨みをもう少し足したい", memo: "【ひとくち記録】次回試作で甘み・旨みを強化する" },
        { label: "食感・加熱時間を見直したい", memo: "【ひとくち記録】次回試作で食感・乾燥/加熱条件を調整する" }
      ]
    },
    {
      id: "bq-profit-3cm", param: "profit", stepIdx: 1, genre: "all",
      question: "EC発送を見据えた『厚さ3cm以内（ポスト投函・送料約210円）』に収まりそう？",
      options: [
        { label: "平袋で3cm以内に収まる！", memo: "【ひとくち記録】厚さ3cm以内のポスト投函対応。送料負けを防いで全国EC販売可能" },
        { label: "瓶・立体なのでコンパクト便想定", memo: "【ひとくち記録】宅急便コンパクト想定。2個セット売りの単価設計で送料比率を下げる" },
        { label: "要冷蔵・冷凍（クール便）", memo: "【ひとくち記録】クール便想定。マルシェ手渡し主軸＋ECは3個まとめ買いセットにする" }
      ]
    },
    {
      id: "bq-profit-channel", param: "profit", stepIdx: 1, genre: "all",
      question: "最初に一番売りたい主戦場はどこを想定してる？",
      options: [
        { label: "週末マルシェ（手渡し）", memo: "【ひとくち記録】主戦場は週末マルシェ。試食と手残り粗利重視で値付け" },
        { label: "EN•joyマルシェ（EC）", memo: "【ひとくち記録】主戦場はEC。梱包厚3cm＆送料無料応援枠を活かした価格設計" },
        { label: "地域カフェ・道の駅へ卸", memo: "【ひとくち記録】主戦場は卸販売。掛率65%でも黒字になる原価率45%以内を厳守" }
      ]
    },
    {
      id: "bq-safety-recall", param: "safety", stepIdx: 3, genre: "all",
      question: "消費者庁リコールで最多の『加工調味料・サブ原料由来のアレルゲン（小麦・乳・くるみ等）』は確認した？",
      options: [
        { label: "原材料規格書まで全部確認済！", memo: "【ひとくち記録】サブ原料・調味料を含む特定原材料8品目＋準ずる品目の転記確認完了" },
        { label: "これから調味料の裏面を確認する", memo: "【ひとくち記録】使用調味料の原材料表示から隠れアレルゲン（小麦・大豆・乳等）を洗い出す" },
        { label: "単一素材・無添加でアレルゲンなし", memo: "【ひとくち記録】単一農産物原料。同一製造ラインのコンタミ注意表記のみ確認する" }
      ]
    },
    {
      id: "bq-safety-moisture", param: "safety", stepIdx: 2, genre: "乾燥野菜・フルーツ",
      question: "乾燥品の湿気り・カビ防止、袋と乾燥剤の組み合わせは決まった？",
      options: [
        { label: "防湿袋＋シリカゲル封入でテスト済", memo: "【ひとくち記録】ガスバリア防湿袋＋シリカゲルで常温賞味期限テスト実施" },
        { label: "脱酸素剤＋ヒートシール予定", memo: "【ひとくち記録】酸化・変色防止のため脱酸素剤対応バリア袋＋シーラー密封を採用" },
        { label: "これから小ロット袋を探す", memo: "【ひとくち記録】『食の知恵袋＞調べもの』から防湿スタンド袋サンプルを取り寄せる" }
      ]
    },
    {
      id: "bq-safety-expiry", param: "safety", stepIdx: 3, genre: "all",
      question: "賞味期限の設定根拠（保存テスト＋安全係数0.7〜0.8）はどう進める？",
      options: [
        { label: "実保存テスト×0.8掛けで設定", memo: "【ひとくち記録】自宅・工房での保存官能テスト期間に安全係数0.8を掛けて賞味期限を設定" },
        { label: "委託OEM工房の基準値を使う", memo: "【ひとくち記録】製造委託先（OEM工房）の既存検査基準に基づいて賞味期限を設定" },
        { label: "検査機関へ菌数検査を依頼予定", memo: "【ひとくち記録】本格販売前に食品検査機関の保存試験で客観データを取得予定" }
      ]
    },
    {
      id: "bq-appeal-1", param: "appeal", stepIdx: 0, genre: "all",
      question: "お客さんが3秒で手に取る『一番の決め手』はどこに置きたい？",
      options: [
        { label: "地元素材×無添加の安心感", memo: "【ひとくち記録】訴求軸は『地元素材×無添加の安心感』" },
        { label: "手土産・プチギフト映え", memo: "【ひとくち記録】訴求軸は『ちょっと贅沢な手土産・ギフト映え』" },
        { label: "毎日の料理がラクになる時短感", memo: "【ひとくち記録】訴求軸は『お湯や料理に足すだけの時短・手軽さ』" }
      ]
    },
    {
      id: "bq-appeal-eatway", param: "appeal", stepIdx: 4, genre: "all",
      question: "買った人が迷わない『一番おいしい食べ方・使い道』はお品書きに入れた？",
      options: [
        { label: "おすすめ食べ方2パターン記載済！", memo: "【ひとくち記録】アトリエのお品書きに定番＋アレンジの食べ方2wayを明記済" },
        { label: "これからお品書きに追記する", memo: "【ひとくち記録】アトリエのお品書きボードに『おすすめの食べ方一言』を追加する" },
        { label: "レシピ図鑑に連動レシピを投稿する", memo: "【ひとくち記録】食の知恵袋のレシピ図鑑にこの商品を使うアレンジ料理を投稿予定" }
      ]
    }
  ]);

  // === [v5.0-STUDIO-AIBAR-START] ===
  function scanMissingRoomDataForAi(room) {
    const sq = room?.stealthQc || {};
    const cc = sq.conceptCore || {};
    const missing = [];
    let readiness = 40;

    if ((cc.whenWho && cc.pain) || room?.marketPos?.target || (room?.boardNotes || []).length >= 2) readiness += 20;
    else missing.push({ key: "concept", label: "コンセプト", action: "sqc_concept" });

    if (Number(room?.cost?.priceYen || 0) > 0 && ((room?.menuBoard?.items || []).length >= 1 || Number(room?.cost?.materialYen || 0) > 0)) readiness += 20;
    else missing.push({ key: "price", label: "原価試算", action: "board_cost" });

    if (sq.shiftAngle || room?.marketPos?.competitors || room?.marketPos?.reason) readiness += 18;
    else missing.push({ key: "shift", label: "独自ズラし", action: "sqc_shift" });

    return { readiness: Math.min(98, readiness), missing };
  }

  function openLabBoostPassModal(cred) {
    const affList = STORE.getAffiliateCatalog ? STORE.getAffiliateCatalog("maker") : [];
    openSafeModal(
      "開業資材・ブースト枠",
      `
        <div style="display:grid;gap:10px;">
          <div class="card" style="padding:11px 12px;display:grid;gap:5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:13.5px;">ブーストパス（月額¥500目安）</strong>
              <span class="pill">${SEC.escapeHtml((cred?.planTier || "free").toUpperCase())}</span>
            </div>
            <div style="font-size:12px;line-height:1.5;">AI枠 5pt 25pt/日 ・ 市況テーマ優先配信</div>
            <div class="muted-text" style="font-size:10.5px;">※500人＋10品達成まで無料β枠で稼働中</div>
          </div>
          <div class="card" style="padding:11px 12px;display:grid;gap:7px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:12.5px;">3cm資材・決済ツール</strong>
              <span class="muted-text" style="font-size:10.5px;">※PRを含みます</span>
            </div>
            ${affList.map((it) => `
              <a href="${SEC.escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer sponsored"
                 data-aff-cat-id="${SEC.escapeHtml(it.id)}"
                 style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:6px;border:1px solid #CBD5E1;background:#F8FAFC;text-decoration:none;color:#0F172A;">
                <div style="min-width:0;flex:1;">
                  <span class="pill" style="font-size:10px;">${SEC.escapeHtml(it.badge)}</span>
                  <strong style="font-size:12px;display:block;margin-top:2px;">${SEC.escapeHtml(it.title)}</strong>
                </div>
                <span style="font-size:11px;font-weight:900;white-space:nowrap;">開く ↗</span>
              </a>
            `).join("")}
          </div>
        </div>
      `,
      (b) => {
        b.querySelectorAll("[data-aff-cat-id]").forEach((a) => {
          a.addEventListener("click", () => STORE.recordAffiliateClick?.(a.getAttribute("data-aff-cat-id"), "enlab"));
        });
      }
    );
  }

  async function mountEnlabAiPartnerBar(container, thread, room) {
    if (!container || !thread || !room) return;
    if (container.querySelector("#enlabCloudAiBar")) return;

    const scan = scanMissingRoomDataForAi(room);
    const bar = document.createElement("section");
    bar.id = "enlabCloudAiBar";
    bar.className = "card";
    bar.style.cssText = "padding:10px 12px;margin:4px 0;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:8px;display:grid;gap:8px;";

    const cred = await (STORE.getAiCreditStatus?.(false) || Promise.resolve({ dailyRemainingPt: 5, dailyLimitPt: 5, planTier: "free" }));
    bar.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
        <strong style="font-size:12px;color:#0F172A;display:inline-flex;align-items:center;gap:5px;">
          ${stSvg("cpu", 14)} AI査定
        </strong>
        <div style="display:flex;gap:5px;align-items:center;">
          <span class="pill" style="font-size:10.5px;">精度 ${scan.readiness}%</span>
          <span class="pill" style="font-size:10.5px;" id="enlabAiCredBadge">残 ${cred.dailyRemainingPt ?? 5}pt</span>
          <button type="button" class="v50-st-act" id="enlabOpenBoostPassBtn" style="height:24px;font-size:10.5px;">資材・PR</button>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
        <button type="button" class="v50-st-tool" id="enlabAiIdeaBtn" style="justify-content:center;">企画 1pt</button>
        <button type="button" class="v50-st-tool" id="enlabAiAtelierBtn" style="justify-content:center;">文案 1pt</button>
        <button type="button" class="v50-st-tool" id="enlabAiLegalBtn" style="justify-content:center;">法規 1pt</button>
      </div>
    `;

    const hostBtn = container.querySelector("#wsTogglePublicBtn");
    if (hostBtn && hostBtn.parentElement) hostBtn.parentElement.insertBefore(bar, hostBtn);
    else container.appendChild(bar);

    const updateBadge = (c) => {
      const el = bar.querySelector("#enlabAiCredBadge");
      if (el && c) el.textContent = `残 ${c.dailyRemainingPt}pt`;
    };

    const buildSafePersonalPromptContext = () => {
      const prof = STORE.getProfile?.() || {};
      const diag = prof.diag_type || "実践派";
      const sq = room.stealthQc || {};
      const cc = sq.conceptCore || {};
      const dr = sq.drawers4 || {};
      const c = room.cost || {};
      const tot = Number(c.materialYen || 0) + Number(c.packageYen || 0) + Number(c.processYen || 0);
      const sell = Number(c.priceYen || 0);
      const costHealthBand = sell <= 0 ? "未設定" : (sell * 0.65 > tot) ? "3販路黒字" : (sell > tot) ? "手売り黒字・卸要調整" : "要見直し";

      return {
        personalCoachProfile: { userStance: diag, areaFocus: prof.public_area || "関西・北河内" },
        title: room.title || "",
        genre: room.genre || "加工食品",
        stepShort: room.stepShort || "",
        targetDate: room.targetDate || "",
        conceptCoreSummary: [cc.whenWho, cc.pain, cc.shift].filter(Boolean).join(" / "),
        differentiationShift: sq.shiftAngle || room.marketPos?.reason || "",
        bottleneckCategories: Object.entries(dr).filter(([k, v]) => k !== "memo" && Array.isArray(v) && v.length > 0).map(([k, v]) => `${k}(${v.length})`),
        costHealthBand,
        publicNotesSample: (room.boardNotes || []).slice(0, 5).map((n) => String(n?.text || "").slice(0, 80)),
        currentCatchcopy: room.imageBoard?.catchcopy || "",
        currentIntro: room.imageBoard?.intro || "",
        menuNames: (room.menuBoard?.items || []).slice(0, 5).map((m) => `${m?.name || ""} ${m?.spec || ""}`.trim()),
        protoCount: (room.protoAB || []).length
      };
    };

    const guardBefore1Pt = (runFn) => {
      const latestScan = scanMissingRoomDataForAi(room);
      if (latestScan.readiness >= 78 || !latestScan.missing.length) {
        runFn();
        return;
      }
      openSafeModal(
        `事前スキャン（精度 ${latestScan.readiness}%）`,
        `
          <div style="display:grid;gap:8px;">
            ${latestScan.missing.map((m) => `
              <button type="button" class="btn btn-primary btn-sm" style="justify-content:space-between;" data-prescan-fill="${m.action}">
                <span>${SEC.escapeHtml(m.label)} を入力</span>
                <span>開く</span>
              </button>
            `).join("")}
            <button type="button" class="btn btn-soft btn-sm" id="prescanForceRunBtn">このまま実行 (1pt)</button>
          </div>
        `,
        (b) => {
          b.querySelectorAll("[data-prescan-fill]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const act = btn.getAttribute("data-prescan-fill");
              SHELL.closeModal();
              if (act === "sqc_concept") openStealthQcModal(thread, room, "concept");
              else if (act === "sqc_shift") openStealthQcModal(thread, room, "shift");
              else if (act === "board_cost") openBoardDetailModal(thread.id, room.id, "cost");
            });
          });
          b.querySelector("#prescanForceRunBtn")?.addEventListener("click", () => {
            SHELL.closeModal();
            runFn();
          });
        }
      );
    };

    bar.querySelector("#enlabOpenBoostPassBtn")?.addEventListener("click", () => openLabBoostPassModal(cred));

    bar.querySelector("#enlabAiIdeaBtn")?.addEventListener("click", (ev) => {
      const btn = ev.currentTarget;
      guardBefore1Pt(async () => {
        btn.disabled = true;
        btn.textContent = "査定中...";
        const res = await STORE.callAiGateway?.("enlab_idea", buildSafePersonalPromptContext());
        btn.disabled = false;
        btn.textContent = "企画 1pt";
        if (!res?.ok) return SHELL.showToast(res?.message || "エラー");
        updateBadge(res.credit);
        const d = res.data || {};
        openSafeModal(
          "3cm企画査定",
          `
            <div style="display:grid;gap:10px;font-size:12.5px;line-height:1.6;">
              <div class="card" style="padding:10px 12px;">
                <strong>${SEC.escapeHtml(String(d.ideaTitle || ""))}</strong>
                <p style="margin:6px 0 0;">${SEC.escapeHtml(String(d.packAndLotPlan || ""))}</p>
                <p style="margin:6px 0 0;">${SEC.escapeHtml(String(d.today10MinAction || ""))}</p>
              </div>
              <button type="button" class="btn btn-primary btn-full" id="applyAiIdeaToNoteBtn">付箋へ保存</button>
            </div>
          `,
          (bodyEl) => {
            bodyEl.querySelector("#applyAiIdeaToNoteBtn")?.addEventListener("click", async () => {
              STORE.updateDevRoom(thread.id, room.id, {
                addNote: { tone: "orange", text: `【AI査定】${d.ideaTitle || ""}｜${d.packAndLotPlan || ""}`.slice(0, 155) }
              });
              SHELL.closeModal();
              SHELL.showToast("保存しました");
              await renderEnlab();
            });
          }
        );
      });
    });

    bar.querySelector("#enlabAiAtelierBtn")?.addEventListener("click", (ev) => {
      const btn = ev.currentTarget;
      guardBefore1Pt(async () => {
        btn.disabled = true;
        btn.textContent = "作成中...";
        const res = await STORE.callAiGateway?.("enlab_atelier_draft", buildSafePersonalPromptContext());
        btn.disabled = false;
        btn.textContent = "文案 1pt";
        if (!res?.ok) return SHELL.showToast(res?.message || "エラー");
        updateBadge(res.credit);
        const d = res.data || {};
        openSafeModal(
          "紹介文案",
          `
            <div style="display:grid;gap:10px;font-size:12.5px;line-height:1.6;">
              <div class="card" style="padding:10px 12px;display:grid;gap:5px;">
                <div><strong>品名：</strong>${SEC.escapeHtml(String(d.displayTitle || ""))}</div>
                <div><strong>要旨：</strong>${SEC.escapeHtml(String(d.catchcopy || ""))}</div>
                <div>${SEC.escapeHtml(String(d.introStory || ""))}</div>
              </div>
              <button type="button" class="btn btn-primary btn-full" id="applyAiAtelierDraftBtn">アトリエ反映</button>
            </div>
          `,
          (bodyEl) => {
            bodyEl.querySelector("#applyAiAtelierDraftBtn")?.addEventListener("click", async () => {
              STORE.updateDevRoom(thread.id, room.id, {
                imageBoard: {
                  displayTitle: String(d.displayTitle || room.title || "").slice(0, 80),
                  catchcopy: String(d.catchcopy || "").slice(0, 90),
                  intro: `${d.introStory || ""}${d.eatWayTip ? `\n【食べ方】${d.eatWayTip}` : ""}`.slice(0, 300)
                }
              });
              SHELL.closeModal();
              SHELL.showToast("反映しました");
              await renderEnlab();
            });
          }
        );
      });
    });

    bar.querySelector("#enlabAiLegalBtn")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      btn.textContent = "点検中...";
      const res = await STORE.callAiGateway?.("legal_check", buildSafePersonalPromptContext());
      btn.disabled = false;
      btn.textContent = "法規 1pt";
      if (!res?.ok) return SHELL.showToast(res?.message || "エラー");
      updateBadge(res.credit);
      const d = res.data || {};
      const issues = Array.isArray(d.detectedIssues) ? d.detectedIssues : [];
      const rems = Array.isArray(d.allergenReminders) ? d.allergenReminders : [];
      openSafeModal(
        "表示・法規点検",
        `
          <div style="display:grid;gap:10px;font-size:12.5px;line-height:1.6;">
            <span class="pill">${d.riskLevel === "ok" ? "問題なし" : "要確認あり"}</span>
            ${issues.length ? `<div class="card" style="padding:9px 11px;"><ul style="margin:0;padding-left:18px;">${issues.map((x) => `<li>${SEC.escapeHtml(String(x))}</li>`).join("")}</ul></div>` : ""}
            ${d.safeRewrite ? `<div class="card" style="padding:9px 11px;"><strong>代替案：</strong>${SEC.escapeHtml(String(d.safeRewrite))}</div>` : ""}
            ${rems.length ? `<div class="card" style="padding:9px 11px;"><ul style="margin:0;padding-left:18px;">${rems.map((x) => `<li>${SEC.escapeHtml(String(x))}</li>`).join("")}</ul></div>` : ""}
            <div class="muted-text" style="font-size:10.5px;">※食品表示・法規確認の補助情報です。最終判断は所轄保健所へご確認ください。</div>
          </div>
        `
      );
    });
  }
  // === [v5.0-STUDIO-AIBAR-END] ===

  function checkMidBossGate(room) {
    const checks = Array.isArray(room?.checks) ? room.checks : [];
    const doneChecks = checks.filter((c) => c && c.done).length;
    const allChecks = checks.length || 7;
    const unapprovedAi = typeof SEC.countUnapprovedAiLegal === "function" ? SEC.countUnapprovedAiLegal(checks) : 0;
    if (unapprovedAi > 0 || doneChecks < allChecks) {
      return {
        ok: false,
        board: "legal",
        reason: `🛡️『安心・品質ゲート』確認待ち：食品表示・法規チェック（現在 ${doneChecks}/${allChecks}）をすべて確認してから巣立ち公開できます！`
      };
    }
    const c = room?.cost || {};
    const totalCost = Number(c.materialYen || 0) + Number(c.packageYen || 0) + Number(c.processYen || 0);
    const sellPrice = Number(c.priceYen || 0);
    if (sellPrice <= 0 || sellPrice <= totalCost) {
      return {
        ok: false,
        board: "cost",
        reason: "💰『利益の砦』赤字ガード：想定売価が原価以下のため公開できません。黒字ラインを設定してください！"
      };
    }
    return { ok: true, board: "", reason: "" };
  }

  function pickBiteQuest(room, growth) {
    const answered = new Set((room.biteQuests || []).map((b) => b.id));
    const r2Quests = Array.isArray(_liveDevSeedsBank?.microQuests) ? _liveDevSeedsBank.microQuests : [];
    const mergedMap = new Map();
    [...r2Quests, ...STARTER_MICRO_QUESTS].forEach((q) => {
      if (q && q.id && q.question && Array.isArray(q.options) && q.options.length >= 2 && !mergedMap.has(q.id)) {
        mergedMap.set(q.id, q);
      }
    });

    const curStep = Number(room.stepIdx || 0);
    const candidates = Array.from(mergedMap.values())
      .filter((q) => !answered.has(q.id))
      .map((q) => {
        let sc = 0;
        if (q.param === growth.weakest.key) sc += 20;
        if (q.genre && q.genre !== "all" && q.genre === room.genre) sc += 15;
        else if (q.genre && q.genre !== "all" && q.genre !== room.genre) sc -= 25;
        if (typeof q.stepIdx === "number" && q.stepIdx === curStep) sc += 10;
        return { q, sc };
      })
      .filter((x) => x.sc > -15)
      .sort((a, b) => b.sc - a.sc);

    return candidates[0]?.q || null;
  }

  // ---------------------------------------------------------
  // 3. Leaflet 遅延ローダー
  // ---------------------------------------------------------
  let leafletLoadPromise = null;
  let leafletMap = null;
  let mapMarkers = [];
  let mapDistanceCircle = null;

  function destroyMap() {
    if (leafletMap) {
      try { leafletMap.remove(); } catch {}
      leafletMap = null;
    }
    mapMarkers = [];
    mapDistanceCircle = null;
  }

  function ensureLeafletLoaded() {
    if (typeof window.L !== "undefined") return Promise.resolve(true);
    if (!navigator.onLine) return Promise.resolve(false);
    if (leafletLoadPromise) return leafletLoadPromise;

    leafletLoadPromise = new Promise((resolve) => {
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        if (!ok) leafletLoadPromise = null;
        resolve(ok);
      };
      if (!document.getElementById("enjoyLeafletCss")) {
        const link = document.createElement("link");
        link.id = "enjoyLeafletCss";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;
      script.onload = () => done(typeof window.L !== "undefined");
      script.onerror = () => done(false);
      document.head.appendChild(script);
      setTimeout(() => done(typeof window.L !== "undefined"), 6000);
    });
    return leafletLoadPromise;
  }

  // ---------------------------------------------------------
  // 4. 第1階層①：トークルーム（トーク[初期] ｜ 開発ルーム ｜ ともだち）
  // ---------------------------------------------------------
  function sortDevRooms(rooms) {
    const list = [...(rooms || [])];
    if (roomsSortKey === "targetDate") {
      return list.sort((a, b) => (a.targetDate || "9999-12-31").localeCompare(b.targetDate || "9999-12-31"));
    }
    if (roomsSortKey === "progress") {
      return list.sort((a, b) => Number(b.progressPct || 0) - Number(a.progressPct || 0));
    }
    return list.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  }

  function buildRoomsTier1Html(threads, allRooms, friends) {
    const teamThreads = (threads || []).filter((t) => t.type === "dm" || t.type === "group");
    const sortedRooms = sortDevRooms(allRooms);
    const friendList = friends || [];

    const toolbar = `
      <div class="enlab-toolbar">
        <div class="enlab-seg is-3" role="tablist" aria-label="表示切替">
          <button type="button" class="enlab-seg-btn ${roomsViewMode === "threads" ? "active" : ""}" data-r-mode="threads">トーク (${teamThreads.length})</button>
          <button type="button" class="enlab-seg-btn ${roomsViewMode === "timeline" ? "active" : ""}" data-r-mode="timeline">開発ルーム (${sortedRooms.length})</button>
          <button type="button" class="enlab-seg-btn ${roomsViewMode === "friends" ? "active" : ""}" data-r-mode="friends">ともだち (${friendList.length})</button>
        </div>
        <button type="button" class="enlab-new-btn" id="enlabSoloCreateBtn">＋ 1人で開発</button>
      </div>
    `;

    if (roomsViewMode === "threads") {
      if (!teamThreads.length) {
        return `
          ${toolbar}
          <div class="home-empty-card">
            <p style="margin:0;font-weight:800;">まだ相手とのトークがありません</p>
            <p class="muted-text" style="margin:0;">「ご縁さがし」から相性の良いつくり手を見つけて、気軽な1対1トークから始めましょう。</p>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" id="enlabGoSearchBtn">ご縁さがしを見る</button>
              <button type="button" class="btn btn-soft btn-sm" id="enlabEmptySoloBtn">新規開発</button>
            </div>
          </div>
        `;
      }
      return `
        ${toolbar}
        <div class="enlab-thread-list">
          ${teamThreads
            .map((th) => {
              const lastMsg = th.messages?.[th.messages.length - 1];
              const preview = lastMsg ? lastMsg.body : "まずは気軽に挨拶してみましょう";
              const devCnt = (th.devRooms || []).length;
              const isGroup = th.type === "group";
              const typeLabel = isGroup ? `グループ（${(th.members || []).length}人）` : "1対1トーク";
              return `
                <button type="button" class="enlab-thread-card" data-open-thread="${SEC.escapeHtml(th.id)}">
                  <div class="enlab-thread-ava ${isGroup ? "is-group" : ""}">
                    ${isGroup ? "群" : SEC.escapeHtml((th.title || "友").slice(0, 1))}
                  </div>
                  <div class="enlab-thread-main">
                    <div class="enlab-thread-top">
                      <span class="enlab-thread-name">${SEC.escapeHtml(th.title)}</span>
                      <span class="muted-text" style="font-size:11px;white-space:nowrap;">${SEC.escapeHtml(th.updatedAt || "")}</span>
                    </div>
                    <div class="enlab-thread-preview">${SEC.escapeHtml(preview)}</div>
                    <div class="enlab-tl-badges">
                      <span class="enlab-type-badge ${isGroup ? "is-group" : ""}">${SEC.escapeHtml(typeLabel)}</span>
                      ${devCnt > 0 ? `<span class="enlab-dev-count-badge">開発ルーム ${devCnt}件</span>` : ""}
                    </div>
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>
      `;
    }

    if (roomsViewMode === "friends") {
      if (!friendList.length) {
        return `
          ${toolbar}
          <div class="home-empty-card">
            <p style="margin:0;font-weight:800;">まだ「ともだち」がいません</p>
            <p class="muted-text" style="margin:0;">「ご縁さがし」で応援（♥）したり、トークを始めた相手がここに並びます。</p>
            <button type="button" class="btn btn-primary btn-sm" id="enlabGoSearchBtn">ご縁さがしへ</button>
          </div>
        `;
      }
      return `
        ${toolbar}
        <div class="enlab-friend-list">
          ${friendList
            .map((fr) => {
              const ava = safeImgSrc(fr.avatarUrl || fr.coverUrl);
              return `
                <div class="enlab-friend-card">
                  <div class="enlab-friend-ava">
                    ${ava ? `<img src="${SEC.escapeHtml(ava)}" alt="" />` : SEC.escapeHtml((fr.name || "友").slice(0, 1))}
                  </div>
                  <div class="enlab-friend-main">
                    <div class="enlab-thread-name">${SEC.escapeHtml(fr.name)}</div>
                    <div class="muted-text" style="font-size:11.5px;">📍 ${SEC.escapeHtml(fr.area || "")} ・ ${SEC.escapeHtml(fr.roleLabel || "")}</div>
                    <div class="enlab-tl-badges">
                      <span class="enlab-type-badge ${fr.hasTalk ? "is-group" : ""}">${SEC.escapeHtml(fr.relationLabel || "ともだち")}</span>
                    </div>
                  </div>
                  <div class="enlab-friend-actions">
                    <button type="button" class="btn btn-primary btn-sm" style="min-height:32px;padding:4px 11px;font-size:12px;" data-friend-talk="${SEC.escapeHtml(fr.id)}">💬 トーク</button>
                  </div>
                </div>
              `;
            })
            .join("")}
        </div>
      `;
    }

    const sortBar = `
      <div class="enlab-sort-bar" aria-label="開発ルーム並び替え">
        <span class="muted-text" style="font-size:11px;font-weight:800;">並び替え：</span>
        <button type="button" class="enlab-sort-chip ${roomsSortKey === "updated" ? "active" : ""}" data-r-sort="updated">更新順</button>
        <button type="button" class="enlab-sort-chip ${roomsSortKey === "targetDate" ? "active" : ""}" data-r-sort="targetDate">納期・予定順</button>
        <button type="button" class="enlab-sort-chip ${roomsSortKey === "progress" ? "active" : ""}" data-r-sort="progress">進捗順</button>
      </div>
    `;

    if (!sortedRooms.length) {
      return `
        ${toolbar}
        <div class="home-empty-card">
          <p style="margin:0;font-weight:800;">まだ進行中の開発ルームがありません</p>
          <p class="muted-text" style="margin:0;">右上の「＋ 1人で開発」ですぐ攻略マップを立ち上げるか、「ご縁さがし」から仲間を見つけましょう。</p>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" id="enlabEmptySoloBtn">新規開発</button>
            <button type="button" class="btn btn-soft btn-sm" id="enlabGoSearchBtn">ご縁さがしへ</button>
          </div>
        </div>
      `;
    }

    return `
      ${toolbar}
      ${sortBar}
      <div class="enlab-tl-list">
        ${sortedRooms
          .map((rm) => {
            const isSolo = rm.threadType === "solo";
            const isGroup = rm.threadType === "group";
            const typeText = isSolo ? "1人開発" : isGroup ? `グループ（${rm.memberCount || 3}人）` : `1対1・${rm.threadTitle || ""}`;
            const latest2 = (rm.messages || []).slice(-2);
            const key = `${rm.threadId}::${rm.id}`;
            const growth = evaluateRoomGrowth(rm);
            const daysLeft = rm.targetDate ? diffDaysFromToday(rm.targetDate) : null;
            const goalChip = daysLeft !== null
              ? `<span class="enlab-type-badge">${daysLeft >= 0 ? `目標あと${daysLeft}日` : `目標 ${SEC.escapeHtml(rm.targetDate)}`}</span>`
              : "";
            return `
              <article class="enlab-tl-card">
                <button type="button" class="enlab-tl-head" data-enter-ws="${SEC.escapeHtml(key)}">
                  <div class="enlab-tl-meta-row">
                    <div class="enlab-tl-badges">
                      <span class="enlab-type-badge ${isGroup ? "is-group" : isSolo ? "is-solo" : ""}">${SEC.escapeHtml(typeText)}</span>
                      <span class="enlab-dev-count-badge">${SEC.escapeHtml(rm.stepShort || "タネ")} ${Number(rm.progressPct || 15)}%</span>
                      <span class="enlab-score-pill">${SEC.escapeHtml(growth.rank.label)}</span>
                      ${goalChip}
                    </div>
                    <span class="enlab-tl-enter">開発室へ</span>
                  </div>
                  <div class="enlab-tl-title">${SEC.escapeHtml(rm.title)}</div>
                </button>
                <div class="enlab-tl-msgs" data-enter-ws="${SEC.escapeHtml(key)}">
                  ${
                    latest2.length
                      ? latest2
                          .map(
                            (m) => `
                            <div class="enlab-tl-msg-row ${m.isMine ? "is-mine" : ""}">
                              <div class="enlab-tl-msg-author"><span>${SEC.escapeHtml(m.author || "メンバー")}</span><span>${SEC.escapeHtml(m.time || "")}</span></div>
                              <div class="enlab-tl-msg-body">${SEC.escapeHtml(m.body || "")}</div>
                            </div>
                          `
                          )
                          .join("")
                      : `<div class="muted-text" style="font-size:12px;padding:4px 2px;">まだコメントがありません。下からひとことメモを送れます。</div>`
                  }
                </div>
                <div class="enlab-tl-reply-bar">
                  <input type="text" class="enlab-tl-reply-in" data-tl-in="${SEC.escapeHtml(key)}" maxlength="400" placeholder="この開発ルームへすぐコメント..." />
                  <button type="button" class="enlab-tl-reply-btn" data-tl-send="${SEC.escapeHtml(key)}">送信</button>
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;
  }

  // ---------------------------------------------------------
  // 5. 第2階層：LINE風トーク画面（2人以上）＋ 右上中央ポップアップ
  // ---------------------------------------------------------
  function buildLineChatTier2Html(thread, allThreads, currentUserId) {
    const msgs = thread.messages || [];
    const devRooms = thread.devRooms || [];
    const parentDm =
      thread.type === "group" &&
      thread.parentDmId &&
      Array.isArray(thread.dmViewerUserIds) &&
      thread.dmViewerUserIds.includes(currentUserId)
        ? (allThreads || []).find((t) => t.id === thread.parentDmId)
        : null;

    const centerPopHtml = centerPopOpen
      ? `
        <div class="enlab-center-backdrop" id="enlabCenterBackdrop">
          <div class="enlab-center-pop" role="dialog" aria-modal="true" aria-label="開発ルーム一覧">
            <div class="enlab-center-pop-head">
              <strong style="font-size:15px;">開発ルーム一覧（${devRooms.length}件）</strong>
              <button type="button" class="icon-btn" id="enlabCenterPopClose" aria-label="閉じる">✕</button>
            </div>
            <div class="enlab-center-pop-body">
              ${
                devRooms.length
                  ? devRooms
                      .map((rm) => {
                        const g = evaluateRoomGrowth(rm);
                        return `
                        <button type="button" class="enlab-pop-room-item" data-enter-ws="${SEC.escapeHtml(thread.id)}::${SEC.escapeHtml(rm.id)}">
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                            <div style="display:flex;gap:5px;flex-wrap:wrap;">
                              <span class="enlab-dev-count-badge">${SEC.escapeHtml(rm.stepLabel || "STEP 1：タネ")}</span>
                              <span class="enlab-score-pill">${SEC.escapeHtml(g.rank.label)}</span>
                            </div>
                            <span class="muted-text" style="font-size:11px;font-weight:800;">${Number(rm.progressPct || 15)}%</span>
                          </div>
                          <strong style="font-size:14px;color:var(--ink);">${SEC.escapeHtml(rm.title)}</strong>
                          <div class="enlab-prog-track"><i style="width:${Math.min(100, Number(rm.progressPct || 15))}%"></i></div>
                          <div class="muted-text" style="font-size:11.5px;">次：${SEC.escapeHtml(rm.nextAction || "")}</div>
                        </button>
                      `;
                      })
                      .join("")
                  : `<div class="muted-text" style="text-align:center;padding:18px 8px;">まだこのトークに紐づく開発ルームがありません。<br/>下の「＋ 新規開発ルーム」から何個でも作れます。</div>`
              }
            </div>
            <div class="enlab-center-pop-foot">
              <button type="button" class="btn btn-primary btn-full" id="enlabPopNewDevBtn">＋ 新規開発ルームをつくる</button>
              ${
                parentDm
                  ? `<button type="button" class="btn btn-soft btn-full" id="enlabPopParentDmBtn" style="font-size:12px;">旧トーク</button>`
                  : ""
              }
            </div>
          </div>
        </div>
      `
      : "";

    return `
      <div class="enlab-line-stage" id="enlabLineStage">
        <div class="enlab-line-head">
          <button type="button" class="nav-back-pill" id="enlabLineBackBtn">← 戻る</button>
          <div class="enlab-line-title">${SEC.escapeHtml(thread.title)}</div>
          <button type="button" class="enlab-line-burger" id="enlabLineBurgerBtn" aria-label="開発ルーム一覧を開く">
            <span></span>
            ${devRooms.length > 0 ? `<span class="enlab-line-burger-cnt">${devRooms.length}</span>` : ""}
          </button>
        </div>
        <div class="enlab-spawn-bar">
          ${devRooms.length > 0
            ? `<button type="button" class="btn btn-soft btn-sm" style="min-height:32px;padding:4px 10px;font-size:12px;" data-enter-ws="${SEC.escapeHtml(thread.id)}::${SEC.escapeHtml(devRooms[0].id)}">${SEC.escapeHtml(devRooms[0].title.slice(0, 18))} を開く</button>`
            : `<span></span>`}
          <button type="button" class="btn btn-primary btn-sm" style="min-height:32px;padding:4px 12px;font-size:12px;" id="enlabLineSpawnRoomBtn">${window.ENJOY_SVG ? window.ENJOY_SVG.icon("lab", 13) : ""} ＋ 共同開発${(() => { const n = (STORE.getSeedPins ? STORE.getSeedPins(thread.id) : []).length; return n ? ` (${n})` : ""; })()}</button>
        </div>
        <div class="enlab-line-scroll" id="enlabLineScroll">
          ${
            msgs.length
              ? msgs
                  .map((m) =>
                    m.isSystem
                      ? `<div class="enlab-bubble-row is-system"><span class="enlab-system-pill">${SEC.escapeHtml(m.body)}</span></div>`
                      : `
                        <div class="enlab-bubble-row ${m.isMine ? "is-mine" : ""}">
                          <span class="muted-text" style="font-size:10.5px;padding:0 4px;">${SEC.escapeHtml(m.author)} ・ ${SEC.escapeHtml(m.time || "")}</span>
                          <div class="enlab-bubble">${SEC.escapeHtml(m.body)}</div>${(() => { const pins = STORE.getSeedPins ? STORE.getSeedPins(thread.id) : []; const on = pins.some((p) => p.id === m.id); return `<button type="button" class="v6-seed-pin-btn ${on ? "is-pinned" : ""}" data-v6-seedpin="${SEC.escapeHtml(m.id)}">${on ? "タネ済" : "タネ留め"}</button>`; })()}
                        </div>
                      `
                  )
                  .join("")
              : `<div class="muted-text" style="text-align:center;padding:28px 10px;">まずは気軽に挨拶や雑談から始めましょう<br/>企画が浮かんだら右上メニューから開発ルームを作れます。</div>`
          }
        </div>
        <div class="enlab-line-composer">
          <input id="enlabLineInput" class="enlab-line-input" type="text" maxlength="500" placeholder="トークを送信..." />
          <button type="button" class="enlab-send-circle" id="enlabLineSendBtn">送信</button>
        </div>
      </div>
      ${centerPopHtml}
    `;
  }

  function openParentDmHistoryModal(parentDm) {
    if (!parentDm) return;
    const msgs = parentDm.messages || [];
    openSafeModal(
      `🔒 発展前の1対1トーク履歴（${parentDm.title}）`,
      `
        <p class="muted-text" style="margin:0;">※グループへ発展する前の2人だけの会話履歴です。後から参加したメンバーには表示されません。</p>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:52dvh;overflow-y:auto;padding:10px;border-radius:14px;background:#F4EFE6;border:1px solid var(--line);">
          ${msgs
            .map((m) =>
              m.isSystem
                ? `<div class="enlab-bubble-row is-system"><span class="enlab-system-pill">${SEC.escapeHtml(m.body)}</span></div>`
                : `
                  <div class="enlab-bubble-row ${m.isMine ? "is-mine" : ""}">
                    <span class="muted-text" style="font-size:10.5px;">${SEC.escapeHtml(m.author)} ・ ${SEC.escapeHtml(m.time || "")}</span>
                    <div class="enlab-bubble">${SEC.escapeHtml(m.body)}</div>
                  </div>
                `
            )
            .join("")}
        </div>
      `
    );
  }

  function openCreateDevRoomModal(threadOrNull) {
    const isSolo = !threadOrNull;
    const memberSummary = !isSolo ? (threadOrNull.members || []).map((m) => `${m.name}(${m.roleLabel || ''})`).join(' × ') : '';
    const pinnedSeeds = (!isSolo && STORE.getSeedPins) ? STORE.getSeedPins(threadOrNull.id) : [];
    const recentChatHint = !isSolo ? (pinnedSeeds.length ? pinnedSeeds.map((p) => p.body).join(' / ') : (threadOrNull.messages || []).filter((m) => !m.isSystem).slice(-2).map((m) => m.body).join(' / ')).slice(0, 120) : '';
    const autoSeedMemo = !isSolo ? [memberSummary ? `【共創タッグ】${memberSummary}` : '', recentChatHint ? `【トーク着想】${recentChatHint}` : ''].filter(Boolean).join('\n').slice(0, 155) : '';
    openSafeModal(
      isSolo ? "1人で開発ルームをつくる" : `${threadOrNull.title} の中に開発ルームをつくる`,
      `
        <p class="muted-text" style="margin:0;">
          ${isSolo ? "トーク画面を挟まず、そのまま開発ルームへ入れます。後から仲間を招待してグループへ発展させることもできます。" : "このトークルームの中に商品企画ごとの開発ルームを作ります（複数作成OK）。"}
        </p>
        <div>
          <label for="enlabNewTitleIn" style="display:block;font-weight:800;margin-bottom:4px;">商品・企画タイトル</label>
          <input id="enlabNewTitleIn" class="field-input" type="text" maxlength="80" placeholder="例：北河内みかんの皮ごとクラフトシロップ" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div>
            <label for="enlabNewGenreIn" style="display:block;font-weight:800;margin-bottom:4px;">ジャンル（王道シード連動）</label>
            <select id="enlabNewGenreIn" class="field-select">
              ${GENRE_OPTIONS.map((g) => `<option value="${SEC.escapeHtml(g)}">${SEC.escapeHtml(g)}</option>`).join("")}
            </select>
          </div>
          <div>
            <label for="enlabNewGoalDateIn" style="display:block;font-weight:800;margin-bottom:4px;">販売目標日（任意）</label>
            <input id="enlabNewGoalDateIn" class="field-input" type="date" />
          </div>
        </div>
        <div>
          <label for="enlabNewMemoIn" style="display:block;font-weight:800;margin-bottom:4px;">最初のアイディアメモ（任意）</label>
          <textarea id="enlabNewMemoIn" class="field-textarea" rows="3" maxlength="160" placeholder="活かしたい素材や狙いたい売り場を書き出しておけます">${SEC.escapeHtml(autoSeedMemo)}</textarea>
        </div>
        <div class="enlab-optin-box">
          <label style="display:flex;align-items:flex-start;gap:8px;cursor:pointer;font-size:12.5px;font-weight:800;line-height:1.45;">
            <input id="enlabNewOptInChk" type="checkbox" checked style="margin-top:3px;" />
            <span>
              🔬 匿名の開発プロセス共有に協力する（いつでも詳細タブからOFF可能）<br/>
              <span class="muted-text" style="font-weight:600;font-size:11.5px;">※原価・配合・トーク原文は対象外。ONのルームは進捗に応じた先輩突破ヒント＆精度ブーストが優先適用されます。</span>
            </span>
          </label>
        </div>
        <button type="button" class="btn btn-primary btn-full" id="enlabNewRoomSubmit">開発室作成</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#enlabNewRoomSubmit")?.addEventListener("click", async () => {
          const res = STORE.createDevRoomInThread(isSolo ? "" : threadOrNull.id, {
            title: bodyEl.querySelector("#enlabNewTitleIn")?.value,
            genre: bodyEl.querySelector("#enlabNewGenreIn")?.value,
            targetDate: bodyEl.querySelector("#enlabNewGoalDateIn")?.value,
            firstMemo: bodyEl.querySelector("#enlabNewMemoIn")?.value,
            processShare: Boolean(bodyEl.querySelector("#enlabNewOptInChk")?.checked)
          });
          if (res.ok && res.thread && res.room) {
            centerPopOpen = false;
            SHELL.closeModal();
            if (!isSolo && pinnedSeeds.length) {
              const initQc = ensureRoomQcPipeline(res.room);
              initQc.affinity.cards = pinnedSeeds.map((p, idx) => ({ id: "pin-" + idx + "-" + Date.now(), island: ["A", "B", "C"][idx % 3], text: p.body.slice(0, 54) }));
              STORE.updateDevRoom(res.thread.id, res.room.id, { qcPipeline: initQc });
              STORE.clearThreadSeedPins?.(threadOrNull.id);
            }
            activeWs = { threadId: res.thread.id, roomId: res.room.id };
            wsTab = "room";
            _v6QcStep = "affinity";
            SHELL.showToast("開発ルームを作成しました！（初期状態はすべて非公開です）");
            await renderEnlab();
          } else {
            SHELL.showToast(res.error || "作成できませんでした");
          }
        });
      }
    );
  }
  // === PART 1 END（このすぐ下に Part 2 を貼り付け） ===
  // ---------------------------------------------------------
  // 6. 第3階層：新5タブ開発ルーム（ルーム / トーク / ロードマップ / アトリエ / 詳細）
  // ---------------------------------------------------------
  function buildPendingPublishCardsHtml(room, thread, currentUserId) {
    const pending = (room.publishRequests || []).filter((r) => r.status === "pending");
    if (!pending.length) return "";
    const devCount = getActiveDevMembersCount(thread);
    const need = devCount <= 1 ? 1 : Math.floor(devCount / 2) + 1;

    return pending
      .map((req) => {
        const myApproved = (req.approvedIds || []).includes(String(currentUserId));
        const curNeed = Math.min(Number(req.needCount || need), need);
        return `
          <div class="enlab-pub-req-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:12.5px;color:var(--accent);">📣 公開確認（${(req.approvedIds || []).length}/${curNeed}人OKで即反映）</strong>
              <span class="muted-text" style="font-size:10.5px;">提案：${SEC.escapeHtml(req.proposedBy)}</span>
            </div>
            <div style="font-size:13px;font-weight:900;color:var(--ink);">${SEC.escapeHtml(req.targetLabel)}</div>
            <div class="muted-text" style="font-size:11px;">※見守りメンバーは分母対象外。24h「待った！」なしでも止まらず進めます。公開後も誰でも1タップで非公開へ戻せます。</div>
            <div class="enlab-pub-req-actions">
              <button type="button" class="btn btn-primary btn-sm" style="min-height:32px;font-size:12px;" data-pub-approve="${SEC.escapeHtml(req.id)}" ${myApproved ? "disabled" : ""}>
                ${myApproved ? "賛成済" : "公開賛成"}
              </button>
              <button type="button" class="btn btn-soft btn-sm" style="min-height:32px;font-size:12px;" data-pub-veto="${SEC.escapeHtml(req.id)}">非公開維持</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function buildWsCalendarHtml(room) {
    const firstDay = new Date(wsCalYear, wsCalMonth - 1, 1);
    const startDow = firstDay.getDay();
    const daysInMonth = new Date(wsCalYear, wsCalMonth, 0).getDate();
    const prevMonthDays = new Date(wsCalYear, wsCalMonth - 1, 0).getDate();
    const todayStr = todayYmd();
    const events = room.calendarEvents || [];
    const daysLeft = room.targetDate ? diffDaysFromToday(room.targetDate) : null;

    const cells = [];
    for (let i = startDow - 1; i >= 0; i -= 1) {
      cells.push({ day: prevMonthDays - i, out: true, ymd: "" });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const ymd = `${wsCalYear}-${String(wsCalMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, out: false, ymd });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: cells.length - (startDow + daysInMonth) + 1, out: true, ymd: "" });
    }

    const dayEvents = events.filter((e) => e.date === wsSelectedDate);
    const selLabel = wsSelectedDate ? wsSelectedDate.replace(/^\d{4}-0?(\d+)-0?(\d+)$/, "$1/$2") : "";

    return `
      <div class="enlab-ws-card">
        <div class="enlab-goal-bar">
          <div style="font-size:12px;font-weight:900;color:var(--accent);">
            ${
              room.targetDate
                ? `販売目標日：${SEC.escapeHtml(room.targetDate)}（${daysLeft >= 0 ? `あと${daysLeft}日` : `${Math.abs(daysLeft)}日経過`}）`
                : "販売目標日：未設定（設定すると逆算予定を自動作成）"
            }
          </div>
          ${
            room.targetDate
              ? `<button type="button" class="enlab-ws-pill-btn is-accent" id="wsAutoReverseCalBtn">✨ 逆算予定を自動配置</button>`
              : `<button type="button" class="enlab-ws-pill-btn is-accent" data-ws-go="detail">目標日を設定</button>`
          }
        </div>

        <div class="enlab-cal-head">
          <strong style="font-size:14.5px;">📅 ${wsCalYear}年${wsCalMonth}月</strong>
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" class="enlab-ws-pill-btn" id="wsCalPrevBtn" aria-label="前の月">▲</button>
            <button type="button" class="enlab-ws-pill-btn" id="wsCalNextBtn" aria-label="次の月">▼</button>
            <button type="button" class="enlab-ws-pill-btn" id="wsAddCalEventBtn">＋予定</button>
          </div>
        </div>

        <div class="enlab-cal-grid">
          <div class="enlab-cal-dow is-sun">日</div>
          <div class="enlab-cal-dow">月</div>
          <div class="enlab-cal-dow">火</div>
          <div class="enlab-cal-dow">水</div>
          <div class="enlab-cal-dow">木</div>
          <div class="enlab-cal-dow">金</div>
          <div class="enlab-cal-dow is-sat">土</div>
          ${cells
            .map((c, idx) => {
              const dow = idx % 7;
              const hasEv = c.ymd && events.some((e) => e.date === c.ymd);
              const cls = [
                "enlab-cal-day",
                c.out ? "is-out" : "",
                dow === 0 ? "is-sun" : dow === 6 ? "is-sat" : "",
                c.ymd === wsSelectedDate ? "is-selected" : "",
                c.ymd === todayStr ? "is-today" : ""
              ].filter(Boolean).join(" ");
              return `
                <button type="button" class="${cls}" ${c.ymd ? `data-cal-date="${c.ymd}"` : "disabled"}>
                  <span class="cal-num">${c.day}</span>
                  ${hasEv ? `<span class="enlab-cal-dot"></span>` : ""}
                </button>
              `;
            })
            .join("")}
        </div>

        <div class="enlab-cal-bar" id="wsCalBarBtn">
          <span>
            ${
              dayEvents.length
                ? `${SEC.escapeHtml(selLabel)}：${SEC.escapeHtml(dayEvents.map((e) => e.title).join(" ／ "))}`
                : `${SEC.escapeHtml(selLabel)}：予定なし（タップで追加）`
            }
          </span>
          <span style="color:var(--accent);">＋</span>
        </div>
      </div>
    `;
  }

  // ① ルーム（全体コックピット：薄く広く一望）
  function buildWsRoomHtml(room, growth, thread, currentUserId) {
    const msgs = room.messages || [];
    const lastMsg = msgs[msgs.length - 1];
    const openTodos = (room.todos || []).filter((t) => !t.done);
    const bite = pickBiteQuest(room, growth);
    const earnedMedals = growth.medals.filter((m) => m.earned).length;
    const pendingHtml = buildPendingPublishCardsHtml(room, thread, currentUserId);

    return `
      ${pendingHtml}

      <div class="enlab-growth-hero">
        <div class="enlab-growth-top">
          <span class="enlab-rank-badge">${SEC.escapeHtml(growth.rank.label)}</span>
          <span class="enlab-score-num">熟度 <strong>${growth.score}</strong> / 100 pt ・ 🏅${earnedMedals}/${growth.medals.length}</span>
        </div>

        <div class="enlab-param-grid">
          <div class="enlab-param-item">
            <div class="enlab-param-head"><span>😋 おいしさ</span><span>${growth.params.taste}</span></div>
            <div class="enlab-param-bar"><i style="width:${growth.params.taste}%"></i></div>
          </div>
          <div class="enlab-param-item">
            <div class="enlab-param-head"><span>💰 もうけ力</span><span>${growth.params.profit}</span></div>
            <div class="enlab-param-bar is-gold"><i style="width:${growth.params.profit}%"></i></div>
          </div>
          <div class="enlab-param-item">
            <div class="enlab-param-head"><span>🛡️ 安心・法規</span><span>${growth.params.safety}</span></div>
            <div class="enlab-param-bar is-green"><i style="width:${growth.params.safety}%"></i></div>
          </div>
          <div class="enlab-param-item">
            <div class="enlab-param-head"><span>📣 伝わる力</span><span>${growth.params.appeal}</span></div>
            <div class="enlab-param-bar is-blue"><i style="width:${growth.params.appeal}%"></i></div>
          </div>
        </div>

        <div class="enlab-boost-strip">
          <span class="enlab-boost-chip ${growth.score >= 45 ? "is-unlocked" : ""}">🏅 実践検証${growth.score >= 45 ? "済" : "(45pt〜)"}</span>
          <span class="enlab-boost-chip ${growth.score >= 70 ? "is-unlocked" : ""}">🏆 一等地ブースト${growth.score >= 70 ? "対象" : "(70pt〜)"}</span>
          <span class="enlab-boost-chip ${growth.lv === 5 ? "is-unlocked" : ""}">👑 本格R&amp;D認定${growth.lv === 5 ? "済" : "(80pt〜)"}</span>
        </div>
      </div>

      ${
        bite
          ? `
        <div class="enlab-bite-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span class="enlab-index-badge is-now">⚡ 10秒ステップ確認</span>
            <span class="muted-text" style="font-size:11px;">押すだけで育成UP</span>
          </div>
          <div class="enlab-bite-q">${SEC.escapeHtml(bite.question)}</div>
          <div class="enlab-bite-opts">
            ${bite.options
              .map((opt, i) => `<button type="button" class="enlab-bite-opt" data-bite-idx="${i}">${SEC.escapeHtml(opt.label)}</button>`)
              .join("")}
          </div>
        </div>
      `
          : ""
      }

      ${buildWsCalendarHtml(room)}

      <div class="enlab-quick-grid">
        <button type="button" class="enlab-quick-card" data-ws-go="talk">
          <div class="enlab-quick-top">
            <span class="enlab-quick-icon">💬</span>
            <span class="enlab-quick-badge">🔒 ${msgs.length}件</span>
          </div>
          <strong style="font-size:14.5px;">トーク</strong>
          <span class="muted-text" style="font-size:11.5px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
            ${SEC.escapeHtml(lastMsg ? lastMsg.body : "この商品専用の非公開トーク")}
          </span>
        </button>

        <button type="button" class="enlab-quick-card" data-ws-go="roadmap">
          <div class="enlab-quick-top">
            <span class="enlab-quick-icon">🗺️</span>
            <span class="enlab-quick-badge">AREA ${Number(room.stepIdx || 0) + 1}/5</span>
          </div>
          <strong style="font-size:14.5px;">ロードマップ</strong>
          <span class="muted-text" style="font-size:11.5px;line-height:1.45;">
            手法攻略マップ ・ 残タスク${openTodos.length}件
          </span>
        </button>

        <button type="button" class="enlab-quick-card" data-ws-go="atelier">
          <div class="enlab-quick-top">
            <span class="enlab-quick-icon">🎨</span>
            <span class="enlab-quick-badge">${room.publicPreview ? "外見えON" : "非公開"}</span>
          </div>
          <strong style="font-size:14.5px;">アトリエ</strong>
          <span class="muted-text" style="font-size:11.5px;line-height:1.45;">
            イメージ・お品書き${growth.stats.visibleMenu}件・アルバム${growth.stats.visibleAlbum}枚
          </span>
        </button>

        <button type="button" class="enlab-quick-card" data-ws-go="detail">
          <div class="enlab-quick-top">
            <span class="enlab-quick-icon">⚙️</span>
            <span class="enlab-quick-badge">開発${getActiveDevMembersCount(thread)}人</span>
          </div>
          <strong style="font-size:14.5px;">詳細・同意書</strong>
          <span class="muted-text" style="font-size:11.5px;line-height:1.45;">
            メンバー役割・ゆる約束・2段階オプトイン
          </span>
        </button>
      </div>
    `;
  }

  // ② トーク（非公開会話 ＋ 公開確認カードが先頭にピン表示）
  function buildWsTalkHtml(room, thread, currentUserId) {
    const msgs = room.messages || [];
    const pendingHtml = buildPendingPublishCardsHtml(room, thread, currentUserId);
    return `
      <div class="enlab-ws-chat-feed" id="wsChatFeed">
        <div class="enlab-bubble-row is-system">
          <span class="enlab-system-pill">🔒 ルーム内限定トーク（外部へ自動公開・ML学習送信されることはありません）</span>
        </div>

        ${pendingHtml}

        ${
          msgs.length
            ? msgs
                .map((m) =>
                  m.isSystem
                    ? `<div class="enlab-bubble-row is-system"><span class="enlab-system-pill">${SEC.escapeHtml(m.body)}</span></div>`
                    : `
                      <div class="enlab-bubble-row ${m.isMine ? "is-mine" : ""}">
                        <span class="muted-text" style="font-size:10.5px;padding:0 4px;">${SEC.escapeHtml(m.author)} ・ ${SEC.escapeHtml(m.time || "")}</span>
                        <div class="enlab-bubble is-tappable" data-pick-msg="${SEC.escapeHtml(m.id)}">${SEC.escapeHtml(m.body)}</div>
                      </div>
                    `
                )
                .join("")
            : `<div class="muted-text" style="text-align:center;padding:24px 8px;">この商品の試作相談や連絡をここに集約できます。</div>`
        }

        <div class="muted-text" style="text-align:center;font-size:11.5px;padding:4px 0 8px;">
          💡 発言タップ → 決定メモ・やること・モヤモヤ分解・アトリエ紹介へ転記
        </div>
      </div>

      <div class="enlab-ws-chat-bar">
        <div class="enlab-ws-chat-bar-inner">
          <button type="button" class="enlab-ws-plus-btn" id="wsQuickMemoBtn" title="決定メモ追加">📝</button>
          <button type="button" class="enlab-ws-plus-btn" id="wsQuickTodoBtn" title="やること追加">☑</button>
          <button type="button" class="enlab-ws-plus-btn" id="wsQuickPollBtn" title="多数決追加">⚖</button>
          <input id="wsRoomMsgIn" class="enlab-line-input" type="text" maxlength="500" placeholder="トークを送信..." />
          <button type="button" class="enlab-send-circle" id="wsRoomMsgSend">送信</button>
        </div>
      </div>
    `;
  }

  // ③ ロードマップ（縦に道が光る5エリア攻略ゲームマップ ＋ やること＆公開分岐多数決）
  function buildWsRoadmapHtml(room, growth, thread) {
    const curIdx = Math.max(0, Math.min(4, Number(room.stepIdx || 0)));
    const openTodos = (room.todos || []).filter((t) => !t.done);
    const doneTodos = (room.todos || []).filter((t) => t.done);
    const polls = room.polls || [];
    const daysLeft = room.targetDate ? diffDaysFromToday(room.targetDate) : null;
    const nextPt = Math.max(0, growth.rank.nextTarget - growth.score);
    const devCount = getActiveDevMembersCount(thread);

    const hudHtml = `
      <div class="enlab-rm-hud">
        <div class="enlab-rm-hud-top">
          <div style="display:flex;align-items:center;gap:7px;">
            <span class="enlab-rm-lv-pill">${SEC.escapeHtml(growth.rank.label)}</span>
            <strong style="font-size:13px;">熟度 ${growth.score} pt</strong>
          </div>
          <span style="font-size:11.5px;opacity:0.9;font-weight:800;">
            ${daysLeft !== null ? `発売まであと ${Math.max(0, daysLeft)} 日` : `NEXT Lvまであと ${nextPt}pt`}
          </span>
        </div>
        <div class="enlab-rm-exp-track"><i style="width:${growth.score}%"></i></div>
        <div class="enlab-rm-mini-stats">
          <div class="enlab-rm-mini-stat">おいしさ<strong>${growth.params.taste}</strong></div>
          <div class="enlab-rm-mini-stat">もうけ力<strong>${growth.params.profit}</strong></div>
          <div class="enlab-rm-mini-stat">安心法規<strong>${growth.params.safety}</strong></div>
          <div class="enlab-rm-mini-stat">伝わる力<strong>${growth.params.appeal}</strong></div>
        </div>
      </div>

      <div class="enlab-toolbar">
        <div class="enlab-seg" role="tablist" aria-label="ロードマップ切替">
          <button type="button" class="enlab-seg-btn ${roadmapSubMode === "map" ? "active" : ""}" data-rm-sub="map">🗺️ 攻略マップ</button>
          <button type="button" class="enlab-seg-btn ${roadmapSubMode === "tasks" ? "active" : ""}" data-rm-sub="tasks">☑️ やること・分岐 (${openTodos.length})</button>
        </div>
        <button type="button" class="enlab-ws-pill-btn" id="wsRmAddLogBtn">🧠 思考ログ＋</button>
      </div>
    `;

    if (roadmapSubMode === "tasks") {
      return `
        ${hudHtml}
        <div class="enlab-ws-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="enlab-index-badge is-now">いまやること</span>
              <strong style="font-size:14px;">残 ${openTodos.length}件</strong>
            </div>
            <button type="button" class="enlab-ws-pill-btn is-accent" id="wsNewTodoBtn">＋ 追加</button>
          </div>
          ${
            (room.todos || []).length
              ? `
            <div style="display:flex;flex-direction:column;gap:7px;">
              ${[...openTodos, ...doneTodos]
                .map(
                  (t) => `
                  <button type="button" class="enlab-check-row ${t.done ? "is-done" : ""}" data-toggle-todo="${SEC.escapeHtml(t.id)}">
                    <span style="text-align:left;font-size:13px;font-weight:700;${t.done ? "text-decoration:line-through;opacity:0.62;" : ""}">${t.done ? "✅" : "⬜"} ${SEC.escapeHtml(t.text)}</span>
                    <span class="muted-text" style="font-size:11px;white-space:nowrap;">${SEC.escapeHtml(t.assignee || "")}</span>
                  </button>
                `
                )
                .join("")}
            </div>
          `
              : `<div class="muted-text" style="font-size:12px;">まだタスクがありません。攻略マップやトーク発言からも登録できます。</div>`
          }
        </div>

        <div class="enlab-ws-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:14.5px;">⚖️ 分岐多数決（${polls.length}件）</strong>
            <button type="button" class="enlab-ws-pill-btn" id="wsNewPollBtn">＋ 新規分岐</button>
          </div>
          <p class="muted-text" style="margin:0;font-size:11px;">🔒 既定はルーム限定（「🌐 外のみんなにも聞く」で公開投票化）</p>
          ${
            polls.length
              ? polls
                  .map((p) => {
                    const total = (p.options || []).reduce((s, o) => s + Number(o.votes || 0), 0);
                    return `
                      <div style="display:flex;flex-direction:column;gap:7px;padding:10px;border-radius:14px;border:1px solid var(--line);background:#FFFDF9;">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                          <strong style="font-size:13.5px;">${SEC.escapeHtml(p.title)}</strong>
                          <div style="display:flex;align-items:center;gap:5px;">
                            ${p.isPublicBranch ? `<span class="enlab-score-pill">🌐 外へ公開中</span>` : `<span class="enlab-type-badge">🔒 ルーム限定</span>`}
                            <button type="button" class="icon-btn" style="width:24px;height:24px;font-size:11px;" data-del-poll="${SEC.escapeHtml(p.id)}">✕</button>
                          </div>
                        </div>
                        ${(p.options || [])
                          .map((o) => {
                            const pct = total > 0 ? Math.round((Number(o.votes || 0) / total) * 100) : 0;
                            return `
                              <button type="button" class="enlab-poll-opt ${p.myVote === o.key ? "is-voted" : ""}" data-vote-poll="${SEC.escapeHtml(p.id)}::${SEC.escapeHtml(o.key)}">
                                <div class="enlab-poll-fill" style="width:${pct}%;"></div>
                                <span>${SEC.escapeHtml(o.label)}</span>
                                <span style="white-space:nowrap;">${pct}%（${Number(o.votes || 0)}票）</span>
                              </button>
                            `;
                          })
                          .join("")}
                        <div style="display:flex;justify-content:flex-end;">
                          ${
                            p.isPublicBranch
                              ? `<button type="button" class="enlab-mini-act is-off" data-poll-close-pub="${SEC.escapeHtml(p.id)}">🔒 ルーム限定へ戻す</button>`
                              : `<button type="button" class="enlab-mini-act" data-poll-propose-pub="${SEC.escapeHtml(p.id)}::${SEC.escapeHtml(p.title)}">🌐 外のみんなにも聞く</button>`
                          }
                        </div>
                      </div>
                    `;
                  })
                  .join("")
              : `<div class="muted-text" style="font-size:12px;">デザインや価格で迷ったら分岐多数決を作ってみましょう。</div>`
          }
        </div>
      `;
    }

    // 攻略ゲームマップ表示（5エリア縦スクロール・必須マス＋寄り道手法マス）
    const isNodeClear = (node) => {
      if (node.board) return Boolean(growth.nodeCleared[node.board]);
      if (node.action === "poll") return polls.length > 0;
      if (node.tab === "detail" && node.title.includes("約束")) return Boolean(room.agreement?.agreed);
      if (node.tab === "atelier") return growth.stats.visibleMenu >= 1 && growth.stats.visibleAlbum >= 1;
      return false;
    };

    return `
      ${hudHtml}
      <div class="enlab-rm-map">
        ${ROADMAP_AREAS.map((area) => {
          const isCleared = area.stepIdx < curIdx;
          const isCurrent = area.stepIdx === curIdx;
          const stateCls = isCleared ? "is-cleared" : isCurrent ? "is-current" : "";
          const stateText = isCleared ? "CLEAR ★" : isCurrent ? "いま挑戦中！" : "これから";
          const mainDone = isNodeClear(area.mainNode);

          return `
            <section class="enlab-rm-area ${stateCls}">
              <button type="button" class="enlab-rm-pin" data-set-step="${area.stepIdx}" title="現在地をここに移動">
                ${isCleared ? "✓" : area.icon}
              </button>

              <div class="enlab-rm-area-card">
                <div class="enlab-rm-area-head">
                  <div>
                    <span class="enlab-rm-area-tag">${SEC.escapeHtml(area.code)} ・ ${stateText}</span>
                    <strong style="font-size:14.5px;margin-left:6px;">${SEC.escapeHtml(area.name)}</strong>
                  </div>
                  ${
                    isCurrent && curIdx < 4
                      ? `<button type="button" class="enlab-ws-pill-btn is-accent" data-set-step="${curIdx + 1}">突破して次へ</button>`
                      : ""
                  }
                </div>
                <div class="muted-text" style="font-size:11.5px;">${SEC.escapeHtml(area.goalHint)}</div>

                <!-- 必須メインマス -->
                <button type="button" class="enlab-rm-node is-main ${mainDone ? "is-done" : ""}" data-open-board="${area.mainNode.board}">
                  <div class="enlab-rm-node-top">
                    <strong style="font-size:13.5px;">${area.mainNode.icon} ${SEC.escapeHtml(area.mainNode.title)}</strong>
                    <span class="enlab-rm-stamp ${mainDone ? "is-clear" : ""}">${mainDone ? "CLEAR ★" : "必須ステップ"}</span>
                  </div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                    <span class="muted-text" style="font-size:11px;">手法：${SEC.escapeHtml(area.mainNode.method)}</span>
                    <span class="enlab-rm-reward">${SEC.escapeHtml(area.mainNode.reward)}</span>
                  </div>
                </button>

                <!-- 寄り道手法マス（自由解除・攻略するほど発売ブースト上昇） -->
                <div class="enlab-rm-side-grid">
                  ${area.sideNodes
                    .map((sn) => {
                      const done = isNodeClear(sn);
                      const attr = sn.board
                        ? `data-open-board="${sn.board}"`
                        : sn.tab
                          ? `data-ws-go="${sn.tab}"`
                          : `data-rm-action="${sn.action || ""}"`;
                      return `
                        <button type="button" class="enlab-rm-node is-side ${done ? "is-done" : ""}" ${attr}>
                          <div class="enlab-rm-node-top">
                            <span style="font-size:12px;font-weight:900;">${sn.icon} ${SEC.escapeHtml(sn.title)}</span>
                            ${done ? `<span class="enlab-rm-stamp is-clear">✓</span>` : ""}
                          </div>
                          <div style="display:flex;justify-content:space-between;gap:4px;">
                            <span class="muted-text" style="font-size:10px;">${SEC.escapeHtml(sn.method)}</span>
                            <span class="enlab-rm-reward" style="font-size:10px;">${SEC.escapeHtml(sn.reward)}</span>
                          </div>
                        </button>
                      `;
                    })
                    .join("")}
                </div>
              </div>
            </section>
          `;
        }).join("")}
      </div>
    `;
  }

  // ④ アトリエ（魅せるボード展示工房：イメージ / メニュー3種 / 成長アルバム / 公開ルート＆思考の軌跡）
  function buildWsAtelierHtml(room, growth, thread) {
    const ib = room.imageBoard || { displayTitle: room.title, catchcopy: "", intro: "", album: [], cards: [] };
    const mb = room.menuBoard || { style: "kraft", headerNote: "", items: [] };
    const ps = room.publicShare || { showRoadmap: false, showMedals: false, showThoughtLogs: false, thoughtLogs: [] };
    const devCount = getActiveDevMembersCount(thread);

    const leadPhoto = (ib.album || []).find((a) => a.visible !== false) || (ib.album || [])[0] || null;
    const leadSrc = leadPhoto ? safeImgSrc(leadPhoto.url) : "";

    const headerStageHtml = `
      <div class="enlab-atelier-bar">
        <span class="muted-text" style="font-size:11.5px;font-weight:800;">
          ${atelierEditMode ? "🔧 編集中（非表示・修正・削除が可能）" : "✨ 展示プレビューモード"}
        </span>
        <button type="button" class="enlab-edit-switch ${atelierEditMode ? "is-on" : ""}" id="wsToggleAtelierEditBtn">
          ${atelierEditMode ? "✓ 編集を終わる" : "🔧 編集・非表示"}
        </button>
      </div>

      <!-- マイ商品育成ステータスカード（レアリティ進化枠＋4角形SVGレーダー） -->
      <section class="enlab-status-stage is-lv${growth.lv}">
        <div class="enlab-status-grid">
          <div class="enlab-status-thumb">
            ${leadSrc ? `<img src="${SEC.escapeHtml(leadSrc)}" alt="" />` : `<span style="font-size:32px;">🌱</span>`}
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;min-width:0;">
            <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
              <span class="enlab-rank-badge">${SEC.escapeHtml(growth.rank.label)}</span>
              <span class="enlab-score-pill">熟度 ${growth.score}pt</span>
            </div>
            <strong style="font-size:15px;line-height:1.35;">${SEC.escapeHtml(ib.displayTitle || room.title)}</strong>
            <div class="muted-text" style="font-size:11.5px;line-height:1.45;">${SEC.escapeHtml(growth.diagnosis)}</div>
          </div>
        </div>

        <div class="enlab-radar-row">
          <div class="enlab-radar-wrap">${buildRadarSvgHtml(growth.params)}</div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:11.5px;font-weight:900;color:var(--ink);">🏅 獲得メダル（${growth.medals.filter((m) => m.earned).length}/${growth.medals.length}）</div>
            <div class="enlab-medal-grid">
              ${growth.medals
                .slice(0, 5)
                .map((m) => `<span class="enlab-medal-chip ${m.earned ? "is-earned" : ""}">${m.icon} ${SEC.escapeHtml(m.label)}</span>`)
                .join("")}
            </div>
          </div>
        </div>
      </section>

      <!-- 4ボード切替（イメージ / メニュー / アルバム / 公開ルート） -->
      <div class="enlab-seg is-4" role="tablist" aria-label="アトリエボード切替">
        <button type="button" class="enlab-seg-btn ${atelierSubTab === "image" ? "active" : ""}" data-at-sub="image">🖼️ イメージ</button>
        <button type="button" class="enlab-seg-btn ${atelierSubTab === "menu" ? "active" : ""}" data-at-sub="menu">🍽️ お品書き</button>
        <button type="button" class="enlab-seg-btn ${atelierSubTab === "album" ? "active" : ""}" data-at-sub="album">📸 アルバム</button>
        <button type="button" class="enlab-seg-btn ${atelierSubTab === "route" ? "active" : ""}" data-at-sub="route">🗺️ 公開設定</button>
      </div>
    `;

    // ① イメージボード
    if (atelierSubTab === "image") {
      const cardsToShow = atelierEditMode ? (ib.cards || []) : (ib.cards || []).filter((c) => c.visible !== false);
      return `
        ${headerStageHtml}
        <section class="enlab-ib-card">
          ${
            atelierEditMode
              ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
              <button type="button" class="enlab-ws-pill-btn" id="wsIbAutoSyncBtn">✨ ボードから下書き</button>
              <button type="button" class="enlab-ws-pill-btn is-accent" id="wsIbEditBasicBtn">✏️ タイトル・紹介文</button>
              <button type="button" class="enlab-ws-pill-btn" id="wsIbAddCardBtn">＋ パーツ追加</button>
            </div>
          `
              : ""
          }

          <div>
            <div class="enlab-ib-title">${SEC.escapeHtml(ib.displayTitle || room.title)}</div>
            ${ib.catchcopy ? `<div class="enlab-ib-copy" style="margin-top:4px;">「${SEC.escapeHtml(ib.catchcopy)}」</div>` : ""}
            ${ib.intro ? `<p class="enlab-ib-intro" style="margin-top:6px;">${SEC.escapeHtml(ib.intro)}</p>` : `<p class="muted-text" style="margin:6px 0 0;font-size:12px;">右上の「🔧 編集・非表示」から紹介ストーリーを整えられます。</p>`}
          </div>

          <div class="enlab-ib-parts">
            ${
              cardsToShow.length
                ? cardsToShow
                    .map((cd) => {
                      const isVis = cd.visible !== false;
                      return `
                        <div class="enlab-ib-part ${isVis ? "" : "is-hidden"}">
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                            <strong style="font-size:13px;">[${SEC.escapeHtml(cd.kind || "紹介")}] ${SEC.escapeHtml(cd.title)}</strong>
                            ${atelierEditMode ? `<span class="muted-text" style="font-size:10.5px;">${isVis ? "公開ON" : "非表示中"}</span>` : ""}
                          </div>
                          <div style="font-size:12.5px;line-height:1.5;color:var(--ink-sub);">${SEC.escapeHtml(cd.body)}</div>
                          ${
                            atelierEditMode
                              ? `
                            <div class="enlab-part-actions">
                              <button type="button" class="enlab-mini-act ${isVis ? "" : "is-off"}" data-ibc-vis="${SEC.escapeHtml(cd.id)}">${isVis ? "👁 表示中" : "🙈 非表示"}</button>
                              <button type="button" class="enlab-mini-act" data-ibc-edit="${SEC.escapeHtml(cd.id)}">✏️ 修正</button>
                              <button type="button" class="enlab-mini-act" data-ibc-del="${SEC.escapeHtml(cd.id)}">🗑️ 削除</button>
                            </div>
                          `
                              : ""
                          }
                        </div>
                      `;
                    })
                    .join("")
                : `<div class="muted-text" style="font-size:12px;text-align:center;padding:10px;">表示中の紹介パーツがありません</div>`
            }
          </div>

          <div class="enlab-proof-strip">
            <span class="enlab-proof-tag">試作記録 ${growth.stats.protoCount}回</span>
            <span class="enlab-proof-tag">📋 法規点検 ${growth.stats.doneChecks}/${growth.stats.allChecks}</span>
            <span class="enlab-proof-tag">🔒 原価・配合は自動除外</span>
          </div>
        </section>
      `;
    }

    // ② メニューボード（お品書きPOP：クラフト紙 / カフェ黒板 / 生成り和紙）
    if (atelierSubTab === "menu") {
      const itemsToShow = atelierEditMode ? (mb.items || []) : (mb.items || []).filter((it) => it.visible !== false);
      return `
        ${headerStageHtml}

        ${
          atelierEditMode
            ? `
          <div class="enlab-ws-card" style="padding:11px 12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <div class="enlab-chip-group">
                <button type="button" class="enlab-sort-chip ${mb.style === "kraft" ? "active" : ""}" data-mb-style="kraft">📦 クラフト紙</button>
                <button type="button" class="enlab-sort-chip ${mb.style === "chalk" ? "active" : ""}" data-mb-style="chalk">🖤 カフェ黒板</button>
                <button type="button" class="enlab-sort-chip ${mb.style === "washi" ? "active" : ""}" data-mb-style="washi">🍵 生成り和紙</button>
              </div>
              <div style="display:flex;gap:5px;">
                <button type="button" class="enlab-ws-pill-btn" id="wsMbEditHeadBtn">✏️ 見出し</button>
                <button type="button" class="enlab-ws-pill-btn is-accent" id="wsMbAddItemBtn">＋ 品目追加</button>
              </div>
            </div>
          </div>
        `
            : ""
        }

        <section class="enlab-menu-board is-${SEC.escapeHtml(mb.style || "kraft")}">
          <div class="enlab-menu-head">
            <span class="enlab-menu-kicker">EN•joy MARCHE MENU BOARD</span>
            <strong style="font-size:17px;">${SEC.escapeHtml(ib.displayTitle || room.title)}</strong>
            ${mb.headerNote ? `<span style="font-size:12px;opacity:0.88;">${SEC.escapeHtml(mb.headerNote)}</span>` : ""}
          </div>

          ${
            itemsToShow.length
              ? itemsToShow
                  .map((it) => {
                    const isVis = it.visible !== false;
                    const priceText = Number(it.priceYen || 0) === 0 ? "無料" : `¥${Number(it.priceYen).toLocaleString()}`;
                    return `
                      <div class="enlab-menu-row ${isVis ? "" : "is-hidden"}">
                        <div class="enlab-menu-row-top">
                          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                            <strong style="font-size:14px;">${SEC.escapeHtml(it.name)}</strong>
                            ${it.tag ? `<span class="enlab-menu-tag">${SEC.escapeHtml(it.tag)}</span>` : ""}
                          </div>
                          <span class="enlab-menu-price">${priceText}</span>
                        </div>
                        ${it.spec ? `<div style="font-size:11.5px;opacity:0.84;font-weight:700;">内容：${SEC.escapeHtml(it.spec)}</div>` : ""}
                        ${it.note ? `<div style="font-size:12px;opacity:0.9;line-height:1.45;">${SEC.escapeHtml(it.note)}</div>` : ""}
                        ${
                          atelierEditMode
                            ? `
                          <div class="enlab-part-actions">
                            <button type="button" class="enlab-mini-act ${isVis ? "" : "is-off"}" data-mb-vis="${SEC.escapeHtml(it.id)}">${isVis ? "👁 表示中" : "🙈 非表示"}</button>
                            <button type="button" class="enlab-mini-act" data-mb-edit="${SEC.escapeHtml(it.id)}">✏️ 修正</button>
                            <button type="button" class="enlab-mini-act" data-mb-del="${SEC.escapeHtml(it.id)}">🗑️ 削除</button>
                          </div>
                        `
                            : ""
                        }
                      </div>
                    `;
                  })
                  .join("")
              : `<div style="text-align:center;padding:18px 8px;opacity:0.8;font-size:12.5px;">まだメニューがありません。右上の「🔧 編集・非表示」から追加できます。</div>`
          }
        </section>
      `;
    }

    // ③ ビフォー→アフター成長アルバム
    if (atelierSubTab === "album") {
      const albumToShow = atelierEditMode ? (ib.album || []) : (ib.album || []).filter((a) => a.visible !== false);
      return `
        ${headerStageHtml}
        <section class="enlab-ib-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:14.5px;">📸 ビフォー→アフター成長アルバム（${albumToShow.length}枚）</strong>
            <button type="button" class="enlab-ws-pill-btn is-accent" id="wsIbAddAlbumBtn">📸 写真追加</button>
          </div>
          ${
            albumToShow.length
              ? `
            <div class="enlab-album-grid">
              ${albumToShow
                .map((a) => {
                  const src = safeImgSrc(a.url);
                  const isVis = a.visible !== false;
                  return `
                    <div class="enlab-album-item ${isVis ? "" : "is-hidden"}">
                      <div class="enlab-album-img">
                        ${src ? `<img src="${SEC.escapeHtml(src)}" alt="${SEC.escapeHtml(a.caption || "")}" loading="lazy" />` : ""}
                        <span class="enlab-album-stage">${SEC.escapeHtml(a.stage || "記録")}</span>
                      </div>
                      <div class="enlab-album-meta">
                        <div class="enlab-album-cap">${SEC.escapeHtml(a.caption || "成長記録")}</div>
                        <span class="muted-text" style="font-size:10px;">${SEC.escapeHtml(a.date || "")}</span>
                        ${
                          atelierEditMode
                            ? `
                          <div class="enlab-part-actions">
                            <button type="button" class="enlab-mini-act ${isVis ? "" : "is-off"}" data-alb-vis="${SEC.escapeHtml(a.id)}">${isVis ? "👁表示" : "🙈非表示"}</button>
                            <button type="button" class="enlab-mini-act" data-alb-edit="${SEC.escapeHtml(a.id)}">✏️</button>
                            <button type="button" class="enlab-mini-act" data-alb-del="${SEC.escapeHtml(a.id)}">🗑️</button>
                          </div>
                        `
                            : ""
                        }
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          `
              : `<div class="muted-text" style="font-size:12px;text-align:center;padding:18px 8px;">素材→試作→完成の写真を残すと、発売時のストーリー画像になります（EXIF自動除去）。</div>`
          }
        </section>
      `;
    }

    // ④ 公開ルート＆思考の軌跡（デフォルトすべてOFF・見せるものだけ合意の上でON）
    const logs = ps.thoughtLogs || [];
    return `
      ${headerStageHtml}
      <section class="enlab-ib-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:14.5px;">🗺️ 進捗と思考の外見え設定（既定はすべて非公開）</strong>
          <button type="button" class="enlab-ws-pill-btn is-danger" id="wsEmergencyUnpubBtn">✋ 緊急非公開</button>
        </div>
        <p class="muted-text" style="margin:0;font-size:11px;">🔒 既定はすべて非公開（原価・配合・トークは常に除外）</p>

        <div style="display:flex;flex-direction:column;gap:7px;">
          <div class="enlab-check-row">
            <div><strong style="font-size:13px;">🗺️ 公開『開発ルート地図』</strong><div class="muted-text" style="font-size:11px;">今どのエリアを攻略中かを外に見せる</div></div>
            <button type="button" class="enlab-mini-act ${ps.showRoadmap ? "is-on" : ""}" data-pub-toggle="showRoadmap::開発ルート地図を外に見せる">
              ${ps.showRoadmap ? "🌐 公開中（OFFにする）" : "🔒 非公開（ON提案）"}
            </button>
          </div>
          <div class="enlab-check-row">
            <div><strong style="font-size:13px;">🏅 攻略メダル ＆ 4軸ステータス</strong><div class="muted-text" style="font-size:11px;">試作突破や法規完遂の本気度バッジを見せる</div></div>
            <button type="button" class="enlab-mini-act ${ps.showMedals ? "is-on" : ""}" data-pub-toggle="showMedals::攻略メダル＆ステータスを外に見せる">
              ${ps.showMedals ? "🌐 公開中（OFFにする）" : "🔒 非公開（ON提案）"}
            </button>
          </div>
        </div>

        <div style="border-top:1px dashed var(--line);padding-top:10px;display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <strong style="font-size:13.5px;">🧠 思考の軌跡ログ（${logs.length}件）</strong>
            <button type="button" class="enlab-mini-act" id="wsAtAddLogBtn">＋ 軌跡を追加</button>
          </div>
          ${
            logs.length
              ? logs
                  .map(
                    (lg) => `
                    <div class="enlab-ib-part ${lg.visible ? "" : "is-hidden"}">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                        <strong style="font-size:12.5px;">[${SEC.escapeHtml(lg.area)}] ${SEC.escapeHtml(lg.title)}</strong>
                        <span class="muted-text" style="font-size:10.5px;">${lg.visible ? "🌐 公開中" : "🔒 非公開"}</span>
                      </div>
                      <div style="font-size:12px;color:var(--ink-sub);line-height:1.45;">${SEC.escapeHtml(lg.body)}</div>
                      <div class="enlab-part-actions">
                        <button type="button" class="enlab-mini-act ${lg.visible ? "is-on" : ""}" data-log-pub="${SEC.escapeHtml(lg.id)}::${SEC.escapeHtml(lg.title)}">
                          ${lg.visible ? "🌐 公開中（非公開へ）" : "🔒 外に見せる提案"}
                        </button>
                        ${atelierEditMode ? `<button type="button" class="enlab-mini-act" data-log-del="${SEC.escapeHtml(lg.id)}">🗑️ 削除</button>` : ""}
                      </div>
                    </div>
                  `
                  )
                  .join("")
              : `<div class="muted-text" style="font-size:12px;">まだ思考の軌跡がありません。壁を乗り越えた記録を残せます。</div>`
          }
        </div>

        <button type="button" class="btn btn-primary btn-full" id="wsAtOpenPreviewBtn">👁 外見えページ確認 ＆ みんなへシェア</button>
      </section>
    `;
  }

  // ⑤ 詳細（管理・メンバー役割[開発/見守り]・公開合意＆緊急非公開・同意書一式・2代目引き継ぎ）
  function buildWsDetailHtml(thread, room, allThreads, currentUserId, growth) {
    const members = thread.members || [];
    const devCount = getActiveDevMembersCount(thread);
    const ag = room.agreement || { rev: 1, text: "", agreed: false, agreedCount: 0, totalMembers: devCount };
    const opt = room.optIn || { processShare: false, processConsents: [], step5Agreed: false, step5Scopes: [], step5NoThirdPartySecret: false, step5MemberAgreedIds: [] };
    const parentDm =
      thread.type === "group" &&
      thread.parentDmId &&
      Array.isArray(thread.dmViewerUserIds) &&
      thread.dmViewerUserIds.includes(currentUserId)
        ? (allThreads || []).find((t) => t.id === thread.parentDmId)
        : null;
    const pendingHtml = buildPendingPublishCardsHtml(room, thread, currentUserId);

    const scopes = [
      { key: "cost_range",     label: "原価・価格レンジの傾向" },
      { key: "proto_improve",  label: "試作A→Bの改善パターン" },
      { key: "recipe_knowhow", label: "工程・配合ノウハウ（匿名化）" }
    ];

    return `
      ${pendingHtml}

      <div class="enlab-ws-card">
        <strong style="font-size:15px;">⚙️ ルーム基本設定 ＆ 外見え管理</strong>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">開発ルーム名</label>
          <input id="wsDetailTitleIn" class="field-input" maxlength="80" value="${SEC.escapeHtml(room.title)}" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div>
            <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">商品ジャンル</label>
            <select id="wsDetailGenreSel" class="field-select">
              ${GENRE_OPTIONS.map((g) => `<option value="${SEC.escapeHtml(g)}" ${room.genre === g ? "selected" : ""}>${SEC.escapeHtml(g)}</option>`).join("")}
            </select>
          </div>
          <div>
            <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">販売目標日</label>
            <input id="wsDetailGoalIn" class="field-input" type="date" value="${SEC.escapeHtml(room.targetDate || "")}" />
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr auto;gap:8px;">
          <button type="button" class="btn btn-primary btn-sm" id="wsDetailSaveMetaBtn">設定を保存する</button>
          <button type="button" class="btn btn-soft btn-sm" id="wsDetailAutoRevBtn">📅 目標日から逆算</button>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:12px;background:var(--surface-soft);">
          <div>
            <strong style="font-size:13px;">外見え全体公開（販売予定へ）</strong>
            <div class="muted-text" style="font-size:11px;">${devCount > 1 ? `開発メンバー${devCount}人の過半数OKでON` : "1人開発のため即切替"}・原価/配合は常に除外</div>
          </div>
          <button type="button" class="enlab-ws-pill-btn ${room.publicPreview ? "is-accent" : ""}" id="wsTogglePublicBtn">
            ${room.publicPreview ? "公開 ON" : "非公開"}
          </button>
        </div>

        <div style="display:grid;grid-template-columns:1fr auto;gap:7px;">
          <button type="button" class="btn btn-soft btn-sm" id="wsOpenPreviewFromDetailBtn">👁 外見えプレビュー</button>
          <button type="button" class="enlab-ws-pill-btn is-danger" id="wsDetailEmergencyBtn">✋ 緊急非公開</button>
        </div>
      </div>

      <!-- メンバー管理（🛠️開発メンバー ／ 👀見守り の切替で見てない人ロックを防止） -->
      <div class="enlab-ws-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <strong style="font-size:15px;">👥 メンバー管理（開発 ${devCount}人 / 計 ${members.length}人）</strong>
          <button type="button" class="btn btn-primary btn-sm" id="wsInviteMemberBtn">＋ 招待</button>
        </div>
        <p class="muted-text" style="margin:0;font-size:11px;">👀「見守り」は公開合意の分母から除外されます</p>

        <div style="display:flex;flex-direction:column;gap:6px;">
          ${members
            .map(
              (m) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 11px;border-radius:11px;border:1px solid var(--line);background:#FFFDF9;">
                <div>
                  <strong style="font-size:13px;">${SEC.escapeHtml(m.name)}</strong>
                  <span class="muted-text" style="font-size:11px;margin-left:5px;">${SEC.escapeHtml(m.roleLabel || "")}</span>
                </div>
                <button type="button" class="enlab-mini-act ${m.isWatcher ? "" : "is-on"}" data-toggle-watcher="${SEC.escapeHtml(m.id)}">
                  ${m.isWatcher ? "👀 見守り" : "🛠️ 開発"}
                </button>
              </div>
            `
            )
            .join("")}
        </div>

        ${
          parentDm
            ? `<button type="button" class="btn btn-soft btn-full" id="wsOpenParentDmBtn">旧トーク</button>`
            : ""
        }
      </div>

      <!-- 同意書・安心確認コーナー -->
      <div class="enlab-ws-card">
        <strong style="font-size:15px;">📜 同意書・安心確認コーナー</strong>

        <div class="enlab-agree-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <strong style="font-size:13.5px;">🤝 ゆる約束メモ（${ag.agreedCount || 0}/${devCount}人合意）</strong>
            <span class="enlab-rev-badge">改訂版 v${Number(ag.rev || 1)}</span>
          </div>
          <textarea id="wsDetailAgreeText" class="field-textarea" rows="4" maxlength="800">${SEC.escapeHtml(ag.text || "")}</textarea>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" class="btn btn-soft btn-sm" id="wsDetailAgreeUpdate">内容を更新</button>
            <button type="button" class="btn ${ag.agreed ? "btn-soft" : "btn-primary"} btn-sm" id="wsDetailAgreeConfirm">${ag.agreed ? "✅ 合意済み" : "🤝 合意する"}</button>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:#FFFDF9;">
          <div>
            <strong style="font-size:13px;">📋 食品表示・法規チェック最終確認</strong>
            <div class="muted-text" style="font-size:11.5px;">完了：${growth.stats.doneChecks} / ${growth.stats.allChecks} 項目（※最終判断は所轄保健所へ）</div>
          </div>
          <button type="button" class="enlab-ws-pill-btn" data-open-board="legal">開く →</button>
        </div>

        <div class="enlab-optin-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <strong style="font-size:13px;">🔬 第1段階：匿名プロセス共有（ML精度UP）</strong>
              <div class="muted-text" style="font-size:11px;">ボード利用順・停滞構造のみ（原価・配合・トーク原文除外）</div>
            </div>
            <button type="button" class="enlab-ws-pill-btn ${opt.processShare ? "is-green" : ""}" id="wsToggleProcessOptBtn">
              ${opt.processShare ? "協力 ON" : "OFF"}
            </button>
          </div>
        </div>

        <div class="enlab-optin-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <strong style="font-size:13px;">🎓 第2段階：STEP 5 巣立ち知見提供（開発メンバー全員一致）</strong>
            <span class="enlab-score-pill">${opt.step5Agreed ? "✅ 合意済" : `${(opt.step5MemberAgreedIds || []).length}/${devCount}人`}</span>
          </div>
          <p class="muted-text" style="margin:0;font-size:11px;">非公開トーク原文は永久除外。匿名化完了後の個別取消は不可・追記時の自動再送信は行いません。</p>
          <div class="enlab-optin-scope-grid">
            ${scopes
              .map(
                (sc) => `
                <button type="button" class="enlab-optin-chip ${(opt.step5Scopes || []).includes(sc.key) ? "active" : ""}" data-opt-scope="${sc.key}">
                  ${(opt.step5Scopes || []).includes(sc.key) ? "✅ " : "⬜ "}${SEC.escapeHtml(sc.label)}
                </button>
              `
              )
              .join("")}
          </div>
          <label style="display:flex;align-items:flex-start;gap:7px;font-size:11.5px;font-weight:800;cursor:pointer;">
            <input type="checkbox" id="wsOptThirdPartyChk" ${opt.step5NoThirdPartySecret ? "checked" : ""} style="margin-top:2px;" />
            <span>取引先・OEM加工工場など第三者の秘密情報を含まないことを確認しました</span>
          </label>
          <div style="display:grid;grid-template-columns:1fr auto;gap:7px;">
            <button type="button" class="btn btn-primary btn-sm" id="wsOptStep5ConfirmBtn">🎓 選択項目で合意する</button>
            <button type="button" class="btn btn-soft btn-sm" id="wsOptStep5RevokeBtn">取消</button>
          </div>
        </div>
      </div>

      <div class="enlab-ws-card">
        <strong style="font-size:15px;">🔄 2代目・季節アレンジへ引き継ぐ</strong>
        <p class="muted-text" style="margin:0;font-size:12px;">原価構造・市場設定・メニュー構成・法規ベースを引き継いで次の商品を素早く作れます。</p>
        <button type="button" class="btn btn-soft btn-full" id="wsCloneNextGenBtn">🌱 この商品から2代目企画をつくる</button>
      </div>

      ${
        thread.type !== "solo"
          ? `<button type="button" class="btn btn-soft btn-full" id="wsBackToLineBtn">💬 元トークへ</button>`
          : ""
      }
    `;
  }

  function buildWorkspaceTier3Html(thread, room, allThreads, currentUserId) {
    const growth = evaluateRoomGrowth(room);
    const isRoom = wsTab === "room";
    const isTalk = wsTab === "talk";
    const tabTitles = {
      room: room.title,
      talk: "💬 トーク（非公開）",
      roadmap: "🗺️ 攻略ロードマップ",
      atelier: "🎨 アトリエ（展示工房）",
      detail: "⚙️ 詳細・同意書"
    };

    const rightBtnHtml =
      isRoom || wsTab === "atelier" || wsTab === "roadmap"
        ? `<button type="button" class="enlab-ws-pill-btn" id="wsOuterPreviewBtn">👁 外見え</button>`
        : `<button type="button" class="enlab-ws-pill-btn" id="wsCloseOverlayBtn" aria-label="閉じる">✕</button>`;

    let contentHtml = "";
    if (wsTab === "room") contentHtml = `<div class="enlab-ws-inner">${buildWsRoomHtml(room, growth, thread, currentUserId)}</div>`;
    else if (wsTab === "talk") contentHtml = buildWsTalkHtml(room, thread, currentUserId);
    else if (wsTab === "roadmap") contentHtml = `<div class="enlab-ws-inner">${buildWsRoadmapHtml(room, growth, thread)}</div>`;
    else if (wsTab === "atelier") contentHtml = `<div class="enlab-ws-inner">${buildWsAtelierHtml(room, growth, thread)}</div>`;
    else contentHtml = `<div class="enlab-ws-inner">${buildWsDetailHtml(thread, room, allThreads, currentUserId, growth)}</div>`;

    return `
      <div class="enlab-ws-overlay" id="enlabWsOverlay">
        <header class="enlab-ws-head">
          <button type="button" class="nav-back-pill" id="wsHeadLeftBtn">
            ${isRoom ? "← 一覧" : "← ルーム"}
          </button>
          <div class="enlab-ws-title">${SEC.escapeHtml(tabTitles[wsTab] || room.title)}</div>
          ${rightBtnHtml}
        </header>

        <div class="enlab-ws-main ${isTalk ? "is-chat-mode" : ""}">
          ${contentHtml}
        </div>

        <nav class="enlab-ws-nav" aria-label="開発ルームナビ">
          <div class="enlab-ws-nav-inner">
            <button type="button" class="enlab-ws-nav-btn ${wsTab === "room" ? "active" : ""}" data-ws-tab="room"><span class="ws-ic">🏡</span><span class="ws-lb">ルーム</span></button>
            <button type="button" class="enlab-ws-nav-btn ${wsTab === "talk" ? "active" : ""}" data-ws-tab="talk"><span class="ws-ic">💬</span><span class="ws-lb">トーク</span></button>
            <button type="button" class="enlab-ws-nav-btn ${wsTab === "roadmap" ? "active" : ""}" data-ws-tab="roadmap"><span class="ws-ic">🗺️</span><span class="ws-lb">ロードマップ</span></button>
            <button type="button" class="enlab-ws-nav-btn ${wsTab === "atelier" ? "active" : ""}" data-ws-tab="atelier"><span class="ws-ic">🎨</span><span class="ws-lb">アトリエ</span></button>
            <button type="button" class="enlab-ws-nav-btn ${wsTab === "detail" ? "active" : ""}" data-ws-tab="detail"><span class="ws-ic">⚙️</span><span class="ws-lb">詳細</span></button>
          </div>
        </nav>
      </div>
    `;
  }
  // === PART 2 END（このすぐ下に Part 3 を貼り付け） ===
  // ---------------------------------------------------------
  // 7. 開発ルーム内モーダル群（外見え・イメージ/メニュー/アルバム/思考ログ・11種ボード）
  // ---------------------------------------------------------
  function openOuterPreviewModal(threadId, room) {
    const growth = evaluateRoomGrowth(room);
    const ib = room.imageBoard || { album: [], cards: [] };
    const mb = room.menuBoard || { style: "kraft", headerNote: "", items: [] };
    const ps = room.publicShare || { showRoadmap: false, showMedals: false, showThoughtLogs: false, thoughtLogs: [] };
    const visAlbum = (ib.album || []).filter((a) => a.visible !== false);
    const visCards = (ib.cards || []).filter((c) => c.visible !== false);
    const visMenu = (mb.items || []).filter((it) => it.visible !== false);
    const visLogs = ps.showThoughtLogs ? (ps.thoughtLogs || []).filter((lg) => lg.visible) : [];
    const curIdx = Math.max(0, Math.min(4, Number(room.stepIdx || 0)));

    openSafeModal(
      "👁 外見えプレビュー（お客さん表示）",
      `
        <div class="card" style="background:var(--surface-soft);display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="enlab-dev-count-badge">${room.publicPreview ? "🌐 外見え公開中" : "🔒 現在非公開（プレビュー）"}</span>
            <span class="enlab-score-pill">${SEC.escapeHtml(growth.rank.label)} ・ 熟度${growth.score}pt</span>
          </div>
          <strong style="font-size:16.5px;">${SEC.escapeHtml(ib.displayTitle || room.title)}</strong>
          ${ib.catchcopy ? `<div style="font-size:13px;font-weight:900;color:var(--accent);">「${SEC.escapeHtml(ib.catchcopy)}」</div>` : ""}
          ${ib.intro ? `<p style="margin:0;font-size:12.5px;line-height:1.55;">${SEC.escapeHtml(ib.intro)}</p>` : ""}

          ${
            ps.showRoadmap
              ? `
            <div style="padding:9px 11px;border-radius:12px;background:#FFFFFF;border:1px solid var(--line);">
              <div style="font-size:11.5px;font-weight:900;margin-bottom:6px;">🗺️ 公開開発ルート（現在：${SEC.escapeHtml(ROADMAP_AREAS[curIdx]?.name || "")}）</div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                ${ROADMAP_AREAS.map(
                  (a) =>
                    `<span class="enlab-type-badge ${a.stepIdx < curIdx ? "is-group" : a.stepIdx === curIdx ? "is-solo" : ""}">${a.stepIdx < curIdx ? "✓" : a.icon} ${SEC.escapeHtml(a.short)}</span>`
                ).join("")}
              </div>
            </div>
          `
              : ""
          }

          ${
            ps.showMedals
              ? `
            <div style="padding:9px 11px;border-radius:12px;background:#FFFFFF;border:1px solid var(--line);display:flex;flex-direction:column;gap:6px;">
              <strong style="font-size:11.5px;">🏅 獲得メダル ＆ 本気度ステータス</strong>
              <div class="enlab-medal-grid">
                ${growth.medals
                  .filter((m) => m.earned)
                  .map((m) => `<span class="enlab-medal-chip is-earned">${m.icon} ${SEC.escapeHtml(m.label)}</span>`)
                  .join("") || `<span class="muted-text" style="font-size:11px;">これから獲得予定</span>`}
              </div>
            </div>
          `
              : ""
          }

          ${
            visAlbum.length
              ? `
            <div class="enlab-album-rail">
              ${visAlbum
                .map((a) => {
                  const src = safeImgSrc(a.url);
                  return `
                    <div class="enlab-album-item" style="flex:0 0 138px;">
                      <div class="enlab-album-img">
                        ${src ? `<img src="${SEC.escapeHtml(src)}" alt="" />` : ""}
                        <span class="enlab-album-stage">${SEC.escapeHtml(a.stage)}</span>
                      </div>
                      <div class="enlab-album-meta"><div class="enlab-album-cap">${SEC.escapeHtml(a.caption)}</div></div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          `
              : ""
          }

          ${
            visMenu.length
              ? `
            <div class="enlab-menu-board is-${SEC.escapeHtml(mb.style || "kraft")}" style="padding:12px;">
              <div class="enlab-menu-head" style="padding-bottom:6px;">
                <span class="enlab-menu-kicker">MENU BOARD</span>
                ${mb.headerNote ? `<span style="font-size:11px;opacity:0.88;">${SEC.escapeHtml(mb.headerNote)}</span>` : ""}
              </div>
              ${visMenu
                .map((it) => {
                  const pTxt = Number(it.priceYen || 0) === 0 ? "無料" : `¥${Number(it.priceYen).toLocaleString()}`;
                  return `
                    <div class="enlab-menu-row" style="padding:7px 9px;">
                      <div class="enlab-menu-row-top">
                        <strong style="font-size:12.5px;">${SEC.escapeHtml(it.name)}</strong>
                        <span class="enlab-menu-price" style="font-size:13.5px;">${pTxt}</span>
                      </div>
                      ${it.spec ? `<div style="font-size:10.5px;opacity:0.84;">${SEC.escapeHtml(it.spec)}</div>` : ""}
                    </div>
                  `;
                })
                .join("")}
            </div>
          `
              : ""
          }

          ${visCards
            .map(
              (c) => `
              <div style="padding:8px 10px;border-radius:10px;background:#FFFFFF;border:1px solid var(--line);">
                <strong style="font-size:12px;">[${SEC.escapeHtml(c.kind)}] ${SEC.escapeHtml(c.title)}</strong>
                <div style="font-size:12px;color:var(--ink-sub);margin-top:2px;">${SEC.escapeHtml(c.body)}</div>
              </div>
            `
            )
            .join("")}

          ${
            visLogs.length
              ? `
            <div style="display:flex;flex-direction:column;gap:5px;">
              <strong style="font-size:12px;">🧠 公開中の思考の軌跡</strong>
              ${visLogs
                .map(
                  (lg) => `
                  <div style="padding:8px 10px;border-radius:10px;background:#FFFBF5;border:1px solid rgba(224,109,31,0.28);">
                    <strong style="font-size:12px;">[${SEC.escapeHtml(lg.area)}] ${SEC.escapeHtml(lg.title)}</strong>
                    <div style="font-size:11.5px;color:var(--ink-sub);margin-top:2px;">${SEC.escapeHtml(lg.body)}</div>
                  </div>
                `
                )
                .join("")}
            </div>
          `
              : ""
          }

          <div class="enlab-proof-strip">
            <span class="enlab-proof-tag">試作記録 ${growth.stats.protoCount}回</span>
            <span class="enlab-proof-tag">📋 法規点検 ${growth.stats.doneChecks}/${growth.stats.allChecks}</span>
          </div>
        </div>

        <p class="muted-text" style="margin:0;font-size:11.5px;">🔒 非公開保護（TEAM_ONLY）：原価金額・配合秘密・ゆる約束メモ・ルーム内トーク・非表示パーツは外へ一切出ません。</p>

        <div style="display:grid;grid-template-columns:1fr auto;gap:8px;">
          <button type="button" class="btn btn-primary btn-sm" id="wsShareToCommBtn">📣 みんなへ進捗リザルト投稿</button>
          <button type="button" class="enlab-ws-pill-btn is-danger" id="wsPrevEmergencyBtn">✋ 緊急非公開</button>
        </div>
      `,
      (b) => {
        b.querySelector("#wsShareToCommBtn")?.addEventListener("click", async () => {
          const areaNow = ROADMAP_AREAS[curIdx]?.name || "開発中";
          const medalCnt = growth.medals.filter((m) => m.earned).length;
          const body = `【enLAB開発リザルト】「${ib.displayTitle || room.title}」は現在 ${areaNow}（${growth.rank.label}・熟度${growth.score}pt・メダル${medalCnt}個）まで育ちました！${ib.catchcopy ? `\n「${ib.catchcopy}」` : ""} #enLAB #商品開発`;
          const res = await STORE.postCommunityTweet({
            category: "report",
            body,
            photoUrl: visAlbum[0]?.url || ""
          });
          SHELL.closeModal();
          SHELL.showToast(res.ok ? "📣 『みんな』のつぶやきへ進捗リザルトを投稿しました！" : res.error || "投稿できませんでした");
        });
        b.querySelector("#wsPrevEmergencyBtn")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, room.id, { emergencyUnpublish: true });
          SHELL.closeModal();
          SHELL.showToast("✋ 緊急非公開を実行しました（すべての外見えをOFFに戻しました）");
          await renderEnlab();
        });
      }
    );
  }

  function openEditImageBoardBasicModal(threadId, room) {
    const ib = room.imageBoard || {};
    openSafeModal(
      "✏️ イメージボード基本情報を編集",
      `
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">お客さん向け商品名</label>
          <input id="ibTitleIn" class="field-input" maxlength="80" value="${SEC.escapeHtml(ib.displayTitle || room.title)}" />
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">キャッチコピー</label>
          <input id="ibCopyIn" class="field-input" maxlength="90" value="${SEC.escapeHtml(ib.catchcopy || "")}" placeholder="例：噛むほど甘みが溢れる、天日塩だけの濃厚セミドライ。" />
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">紹介ストーリー</label>
          <textarea id="ibIntroIn" class="field-textarea" rows="4" maxlength="300">${SEC.escapeHtml(ib.intro || "")}</textarea>
        </div>
        <button type="button" class="btn btn-primary btn-full" id="ibBasicSaveBtn">イメージボードへ反映する</button>
      `,
      (b) => {
        b.querySelector("#ibBasicSaveBtn")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, room.id, {
            imageBoard: {
              displayTitle: b.querySelector("#ibTitleIn")?.value || room.title,
              catchcopy: b.querySelector("#ibCopyIn")?.value || "",
              intro: b.querySelector("#ibIntroIn")?.value || ""
            }
          });
          SHELL.closeModal();
          SHELL.showToast("✨ イメージボードを更新しました（📣 伝わる力UP）");
          await renderEnlab();
        });
      }
    );
  }

  function openEditMenuBoardHeadModal(threadId, room) {
    const mb = room.menuBoard || {};
    openSafeModal(
      "✏️ お品書きの見出しメモを編集",
      `
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">ボード上部のひとこと案内</label>
          <input id="mbHeadIn" class="field-input" maxlength="120" value="${SEC.escapeHtml(mb.headerNote || "")}" placeholder="例：枚方マルシェ限定・すべて無添加＆朝採れ完熟トマト使用" />
        </div>
        <button type="button" class="btn btn-primary btn-full" id="mbHeadSaveBtn">保存する</button>
      `,
      (b) => {
        b.querySelector("#mbHeadSaveBtn")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, room.id, {
            menuBoard: { headerNote: b.querySelector("#mbHeadIn")?.value || "" }
          });
          SHELL.closeModal();
          SHELL.showToast("お品書きの見出しを更新しました");
          await renderEnlab();
        });
      }
    );
  }

  function openMenuBoardItemModal(threadId, roomId, existingOrNull) {
    const isEdit = Boolean(existingOrNull);
    openSafeModal(
      isEdit ? "✏️ お品書き品目を修正" : "🍽️ お品書きへ品目を追加",
      `
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">メニュー名</label>
          <input id="mbNameIn" class="field-input" maxlength="60" value="${SEC.escapeHtml(existingOrNull?.name || "")}" placeholder="例：濃厚セミドライトマト（お試し袋）" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div>
            <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">内容量・仕様</label>
            <input id="mbSpecIn" class="field-input" maxlength="40" value="${SEC.escapeHtml(existingOrNull?.spec || "")}" placeholder="例：40g・窓付き袋" />
          </div>
          <div>
            <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">価格（円／0で無料）</label>
            <input id="mbPriceIn" class="field-input" type="number" min="0" value="${Number(existingOrNull?.priceYen ?? 550)}" />
          </div>
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">おすすめバッジ（任意）</label>
          <input id="mbTagIn" class="field-input" maxlength="24" value="${SEC.escapeHtml(existingOrNull?.tag || "")}" placeholder="例：一番人気、手土産◎、試食無料" />
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">ひとこと説明・おすすめの食べ方</label>
          <textarea id="mbNoteIn" class="field-textarea" rows="2" maxlength="120">${SEC.escapeHtml(existingOrNull?.note || "")}</textarea>
        </div>
        <button type="button" class="btn btn-primary btn-full" id="mbItemSaveBtn">${isEdit ? "修正を保存する" : "お品書きへ追加する"}</button>
      `,
      (b) => {
        b.querySelector("#mbItemSaveBtn")?.addEventListener("click", async () => {
          const name = b.querySelector("#mbNameIn")?.value || "";
          if (!name.trim()) return SHELL.showToast("メニュー名を入力してください");
          const item = {
            name,
            spec: b.querySelector("#mbSpecIn")?.value || "",
            priceYen: Number(b.querySelector("#mbPriceIn")?.value || 0),
            tag: b.querySelector("#mbTagIn")?.value || "",
            note: b.querySelector("#mbNoteIn")?.value || ""
          };
          STORE.updateDevRoom(threadId, roomId, {
            menuBoard: isEdit ? { updateItem: { id: existingOrNull.id, ...item } } : { addItem: item }
          });
          SHELL.closeModal();
          SHELL.showToast(isEdit ? "メニュー品目を修正しました" : "✨ お品書きへ追加しました（📣 伝わる力UP）");
          await renderEnlab();
        });
      }
    );
  }

  function openAddThoughtLogModal(threadId, room) {
    const curArea = ROADMAP_AREAS[Math.max(0, Math.min(4, Number(room.stepIdx || 0)))]?.name || "開発記録";
    openSafeModal(
      "🧠 思考の軌跡を記録する（初期は非公開）",
      `
        <p class="muted-text" style="margin:0;font-size:12px;">「こんな壁があったけど、こう考えて突破した！」という開発ストーリーを貯めておけます（最初は非公開で保存され、アトリエから公開を選べます）。</p>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">エリア名</label>
          <input id="tlAreaIn" class="field-input" maxlength="24" value="${SEC.escapeHtml(curArea)}" />
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">見出し</label>
          <input id="tlTitleIn" class="field-input" maxlength="70" placeholder="例：硬すぎた初回試作を低温60℃で突破！" />
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">気づき・工夫の内容（※原価や配合秘密は書かずに外見え向けで）</label>
          <textarea id="tlBodyIn" class="field-textarea" rows="3" maxlength="220" placeholder="どんな工夫で美味しくなったかをひとことで"></textarea>
        </div>
        <button type="button" class="btn btn-primary btn-full" id="tlSaveBtn">🧠 非公開ログとして保存する</button>
      `,
      (b) => {
        b.querySelector("#tlSaveBtn")?.addEventListener("click", async () => {
          const title = b.querySelector("#tlTitleIn")?.value || "";
          const body = b.querySelector("#tlBodyIn")?.value || "";
          if (!title.trim() && !body.trim()) return SHELL.showToast("見出しまたは内容を入力してください");
          STORE.updateDevRoom(threadId, room.id, {
            publicShare: {
              addThoughtLog: {
                area: b.querySelector("#tlAreaIn")?.value || curArea,
                title,
                body,
                visible: false
              }
            }
          });
          SHELL.closeModal();
          SHELL.showToast("🧠 思考の軌跡を保存しました（アトリエの公開設定から外へ見せられます）");
          await renderEnlab();
        });
      }
    );
  }

  function openAddAlbumPhotoModal(threadId, room) {
    openSafeModal(
      "📸 成長アルバムへ写真を追加（EXIF自動除去）",
      `
        <p class="muted-text" style="margin:0;font-size:12px;">素材→試作→包材→完成の写真を残すと、ビフォーアフターの成長ストーリーが育ちます（位置情報EXIFは自動削除されます）。</p>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">ステージ見出し</label>
          <select id="albStageSel" class="field-select">
            <option value="STEP 1 素材">STEP 1 素材</option>
            <option value="STEP 2 企画ラフ">STEP 2 企画ラフ</option>
            <option value="STEP 3 試作テスト" selected>STEP 3 試作テスト</option>
            <option value="STEP 4 包材・ラベル">STEP 4 包材・ラベル</option>
            <option value="STEP 5 完成品">STEP 5 完成品</option>
          </select>
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">ひとこと説明</label>
          <input id="albCapIn" class="field-input" maxlength="80" placeholder="例：60℃×10時間で試作した2回目の仕上がり" />
        </div>
        <div>
          <label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">写真ファイル</label>
          <input id="albFileIn" class="field-input" type="file" accept="image/*" />
        </div>
        <button type="button" class="btn btn-primary btn-full" id="albUploadBtn">📸 アルバムに追加する</button>
      `,
      (b) => {
        b.querySelector("#albUploadBtn")?.addEventListener("click", async () => {
          const file = b.querySelector("#albFileIn")?.files?.[0];
          if (!file) return SHELL.showToast("写真ファイルを選択してください");
          const stage = b.querySelector("#albStageSel")?.value || "試作";
          const cap = b.querySelector("#albCapIn")?.value || "";
          try {
            const res = await STORE.addDevRoomAlbumPhoto(threadId, room.id, file, stage, cap);
            if (res.ok) {
              SHELL.closeModal();
              SHELL.showToast("✨ 成長アルバムへ追加しました（EXIF除去済・伝わる力UP）");
              await renderEnlab();
            } else {
              SHELL.showToast(res.error || "追加できませんでした");
            }
          } catch {
            SHELL.showToast("画像の変換に失敗しました");
          }
        });
      }
    );
  }

  function openEditAlbumItemModal(threadId, roomId, item) {
    openSafeModal(
      "✏️ 成長アルバムの説明を修正",
      `
        <div><label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">ステージ見出し</label><input id="albEditStage" class="field-input" maxlength="20" value="${SEC.escapeHtml(item.stage || "")}" /></div>
        <div><label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">ひとこと説明</label><input id="albEditCap" class="field-input" maxlength="80" value="${SEC.escapeHtml(item.caption || "")}" /></div>
        <button type="button" class="btn btn-primary btn-full" id="albEditSave">修正を保存する</button>
      `,
      (b) => {
        b.querySelector("#albEditSave")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, roomId, {
            imageBoard: {
              updateAlbum: {
                id: item.id,
                stage: b.querySelector("#albEditStage")?.value || item.stage,
                caption: b.querySelector("#albEditCap")?.value || ""
              }
            }
          });
          SHELL.closeModal();
          SHELL.showToast("アルバムの説明を修正しました");
          await renderEnlab();
        });
      }
    );
  }

  function openImageBoardCardModal(threadId, roomId, existingOrNull) {
    const isEdit = Boolean(existingOrNull);
    openSafeModal(
      isEdit ? "✏️ 紹介パーツを修正" : "🧩 紹介パーツを追加",
      `
        <div><label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">ラベル（種別）</label><input id="ibcKindIn" class="field-input" maxlength="20" value="${SEC.escapeHtml(existingOrNull?.kind || "こだわり素材")}" /></div>
        <div><label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">見出し</label><input id="ibcTitleIn" class="field-input" maxlength="60" value="${SEC.escapeHtml(existingOrNull?.title || "")}" /></div>
        <div><label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">内容</label><textarea id="ibcBodyIn" class="field-textarea" rows="3" maxlength="240">${SEC.escapeHtml(existingOrNull?.body || "")}</textarea></div>
        <button type="button" class="btn btn-primary btn-full" id="ibcSaveBtn">${isEdit ? "修正を保存する" : "パーツを追加する"}</button>
      `,
      (b) => {
        b.querySelector("#ibcSaveBtn")?.addEventListener("click", async () => {
          const kind = b.querySelector("#ibcKindIn")?.value || "こだわり";
          const title = b.querySelector("#ibcTitleIn")?.value || "";
          const body = b.querySelector("#ibcBodyIn")?.value || "";
          if (!title.trim() && !body.trim()) return SHELL.showToast("見出しまたは内容を入力してください");
          STORE.updateDevRoom(threadId, roomId, {
            imageBoard: isEdit
              ? { updateCard: { id: existingOrNull.id, kind, title, body } }
              : { addCard: { kind, title, body } }
          });
          SHELL.closeModal();
          SHELL.showToast(isEdit ? "紹介パーツを修正しました" : "紹介パーツを追加しました");
          await renderEnlab();
        });
      }
    );
  }

  function openAddCalEventModal(threadId, room) {
    const existing = (room.calendarEvents || []).filter((e) => e.date === wsSelectedDate);
    openSafeModal(
      `📅 ${wsSelectedDate} の予定`,
      `
        ${
          existing.length
            ? `<div style="display:flex;flex-direction:column;gap:6px;">${existing
                .map(
                  (ev) => `
                  <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border-radius:10px;border:1px solid var(--line);">
                    <strong style="font-size:13px;">${SEC.escapeHtml(ev.title)}</strong>
                    <button type="button" class="btn btn-soft btn-sm" style="min-height:26px;padding:2px 8px;font-size:11px;" data-del-ev="${SEC.escapeHtml(ev.id)}">削除</button>
                  </div>
                `
                )
                .join("")}</div>`
            : ""
        }
        <div><label style="display:block;font-weight:800;margin-bottom:4px;">日付</label><input id="wsEvDateIn" class="field-input" type="date" value="${SEC.escapeHtml(wsSelectedDate)}" /></div>
        <div><label style="display:block;font-weight:800;margin-bottom:4px;">予定タイトル</label><input id="wsEvTitleIn" class="field-input" type="text" maxlength="60" placeholder="例：サンプル試食レビュー・ラベル入稿" /></div>
        <button type="button" class="btn btn-primary btn-full" id="wsSaveEvBtn">予定を追加する</button>
      `,
      (bodyEl) => {
        bodyEl.querySelectorAll("[data-del-ev]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            STORE.updateDevRoom(threadId, room.id, { removeCalendarEventId: btn.getAttribute("data-del-ev") });
            SHELL.closeModal();
            SHELL.showToast("予定を削除しました");
            await renderEnlab();
          });
        });
        bodyEl.querySelector("#wsSaveEvBtn")?.addEventListener("click", async () => {
          const date = bodyEl.querySelector("#wsEvDateIn")?.value || wsSelectedDate;
          const title = bodyEl.querySelector("#wsEvTitleIn")?.value || "";
          if (!title.trim()) return SHELL.showToast("予定タイトルを入力してください");
          wsSelectedDate = date;
          STORE.updateDevRoom(threadId, room.id, { addCalendarEvent: { date, title } });
          SHELL.closeModal();
          SHELL.showToast("カレンダーに予定を追加しました");
          await renderEnlab();
        });
      }
    );
  }

  function openMessageConvertModal(threadId, roomId, msg) {
    openSafeModal(
      "💡 発言をボード・タスクへ転記",
      `
        <div class="card" style="background:var(--surface-soft);padding:10px 12px;">
          <div class="muted-text" style="font-size:11px;margin-bottom:3px;">${SEC.escapeHtml(msg.author)}</div>
          <div style="font-size:13px;">${SEC.escapeHtml(msg.body)}</div>
        </div>
        <button type="button" class="btn btn-soft btn-full" id="wsConvMemo">📝 ルーム内決定メモへ登録（非公開）</button>
        <button type="button" class="btn btn-soft btn-full" id="wsConvTodo">☑️ ロードマップのやることへ登録</button>
        <button type="button" class="btn btn-soft btn-full" id="wsConvWhy">❓ モヤモヤ分解マップへ登録</button>
        <button type="button" class="btn btn-soft btn-full" id="wsConvIb">🧩 アトリエの紹介パーツへ転記</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#wsConvMemo")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, roomId, { addDecisionMemo: msg.body });
          SHELL.closeModal();
          SHELL.showToast("ルーム内決定メモへ転記しました");
          await renderEnlab();
        });
        bodyEl.querySelector("#wsConvTodo")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, roomId, { addTodo: { text: msg.body.slice(0, 90), assignee: msg.author } });
          SHELL.closeModal();
          SHELL.showToast("やることリストへ転記しました");
          await renderEnlab();
        });
        bodyEl.querySelector("#wsConvWhy")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, roomId, { addWhy: { problem: msg.body.slice(0, 110), whys: [], countermeasure: "検討中" } });
          SHELL.closeModal();
          SHELL.showToast("モヤモヤ分解マップへ転記しました");
          await renderEnlab();
        });
        bodyEl.querySelector("#wsConvIb")?.addEventListener("click", async () => {
          STORE.updateDevRoom(threadId, roomId, {
            imageBoard: { addCard: { kind: "開発ストーリー", title: `${msg.author}のひとこと`, body: msg.body.slice(0, 200) } }
          });
          SHELL.closeModal();
          SHELL.showToast("アトリエの紹介パーツへ転記しました");
          await renderEnlab();
        });
      }
    );
  }

  function openAddPollModal(threadId, roomId) {
    openSafeModal(
      "⚖️ 新規分岐多数決をつくる",
      `
        <div><label style="display:block;font-weight:800;margin-bottom:4px;">決めたいテーマ</label><input id="wsPollTitleIn" class="field-input" type="text" maxlength="60" placeholder="例：初回販売の価格設定" /></div>
        <div><label style="display:block;font-weight:800;margin-bottom:4px;">案A</label><input id="wsPollOptA" class="field-input" type="text" maxlength="50" placeholder="例：480円（手に取りやすさ重視）" /></div>
        <div><label style="display:block;font-weight:800;margin-bottom:4px;">案B</label><input id="wsPollOptB" class="field-input" type="text" maxlength="50" placeholder="例：580円（ギフト感・粗利重視）" /></div>
        <button type="button" class="btn btn-primary btn-full" id="wsCreatePollSubmit">多数決を開始する（初期はルーム限定）</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#wsCreatePollSubmit")?.addEventListener("click", async () => {
          const title = bodyEl.querySelector("#wsPollTitleIn")?.value || "";
          const optA = bodyEl.querySelector("#wsPollOptA")?.value || "";
          const optB = bodyEl.querySelector("#wsPollOptB")?.value || "";
          if (!title.trim() || !optA.trim() || !optB.trim()) return SHELL.showToast("テーマと2つの案を入力してください");
          STORE.updateDevRoom(threadId, roomId, { addPoll: { title, optA, optB } });
          SHELL.closeModal();
          SHELL.showToast("分岐多数決を作成しました");
          await renderEnlab();
        });
      }
    );
  }

  function openAddTodoModal(threadId, roomId) {
    openSafeModal(
      "☑️ やることを追加",
      `
        <div><label style="display:block;font-weight:800;margin-bottom:4px;">やること内容</label><input id="wsTodoTextIn" class="field-input" type="text" maxlength="100" placeholder="例：クラフト袋サンプル50枚を発注する" /></div>
        <div><label style="display:block;font-weight:800;margin-bottom:4px;">担当（任意）</label><input id="wsTodoWhoIn" class="field-input" type="text" maxlength="30" placeholder="空欄なら自分" /></div>
        <button type="button" class="btn btn-primary btn-full" id="wsAddTodoSubmit">追加する</button>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#wsAddTodoSubmit")?.addEventListener("click", async () => {
          const text = bodyEl.querySelector("#wsTodoTextIn")?.value || "";
          if (!text.trim()) return SHELL.showToast("内容を入力してください");
          STORE.updateDevRoom(threadId, roomId, {
            addTodo: { text, assignee: bodyEl.querySelector("#wsTodoWhoIn")?.value || "" }
          });
          SHELL.closeModal();
          SHELL.showToast("やることを追加しました");
          await renderEnlab();
        });
      }
    );
  }

  async function openBoardDetailModal(threadId, roomId, boardKey) {
    const data = await STORE.getEnlabData();
    if (Array.isArray(data?.r2Blueprints)) _v6CachedR2Bps = data.r2Blueprints;
    _liveDevSeedsBank = data.devSeedsBank || null;
    const thread = (data.threads || []).find((t) => t.id === threadId);
    const room = (thread?.devRooms || []).find((r) => r.id === roomId);
    if (!room) return;

    const reopen = async () => {
      await renderEnlab();
      openBoardDetailModal(threadId, roomId, boardKey);
    };

    if (boardKey === "decision") {
      const list = room.decisionMemos || [];
      openSafeModal(
        "📝 ルーム内決定メモ（非公開）",
        `
          <div style="display:flex;gap:6px;">
            <input id="bdDecIn" class="field-input" type="text" maxlength="180" placeholder="決まった方針を記録する" />
            <button type="button" class="btn btn-primary btn-sm" id="bdDecAdd">追加</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${list
              .map(
                (m) => `
                <div class="card" style="padding:10px 12px;display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
                  <div><div style="font-size:13px;font-weight:700;">${SEC.escapeHtml(m.text)}</div><div class="muted-text" style="font-size:11px;margin-top:2px;">${SEC.escapeHtml(m.date || "")}</div></div>
                  <button type="button" class="btn btn-soft btn-sm" style="min-height:26px;padding:2px 8px;font-size:11px;" data-del-dec="${SEC.escapeHtml(m.id)}">削除</button>
                </div>
              `
              )
              .join("") || `<div class="muted-text" style="text-align:center;padding:12px;">まだ決定メモがありません</div>`}
          </div>
        `,
        (b) => {
          b.querySelector("#bdDecAdd")?.addEventListener("click", () => {
            const v = b.querySelector("#bdDecIn")?.value || "";
            if (!v.trim()) return;
            STORE.updateDevRoom(threadId, roomId, { addDecisionMemo: v });
            SHELL.showToast("✨ 記録完了！ 決定メモを追加しました");
            reopen();
          });
          b.querySelectorAll("[data-del-dec]").forEach((btn) => {
            btn.addEventListener("click", () => {
              STORE.updateDevRoom(threadId, roomId, { removeDecisionMemoId: btn.getAttribute("data-del-dec") });
              reopen();
            });
          });
        }
      );
      return;
    }

    if (boardKey === "market") {
      const mp = room.marketPos || {};
      const seed = getGenreSeed(room.genre);
      openSafeModal(
        "📌 市場・ターゲット整理",
        `
          <div class="card" style="background:#FFFBF5;padding:9px 11px;font-size:12px;"><strong>🌱 ${SEC.escapeHtml(room.genre || "加工食品")}の相場ヒント：</strong>${SEC.escapeHtml(seed.priceHint)}</div>
          <div><label style="font-weight:800;font-size:12px;">ターゲット顧客</label><input id="bdMpTarget" class="field-input" value="${SEC.escapeHtml(mp.target || "")}" /></div>
          <div><label style="font-weight:800;font-size:12px;">想定競合</label><input id="bdMpComp" class="field-input" value="${SEC.escapeHtml(mp.competitors || "")}" /></div>
          <div><label style="font-weight:800;font-size:12px;">選ばれる理由（強み）</label><textarea id="bdMpReason" class="field-textarea" rows="3">${SEC.escapeHtml(mp.reason || "")}</textarea></div>
          <div><label style="font-weight:800;font-size:12px;">想定価格帯</label><input id="bdMpPrice" class="field-input" value="${SEC.escapeHtml(mp.priceRange || "")}" /></div>
          <button type="button" class="btn btn-primary btn-full" id="bdMpSave">保存する</button>
        `,
        (b) => {
          b.querySelector("#bdMpSave")?.addEventListener("click", async () => {
            STORE.updateDevRoom(threadId, roomId, {
              marketPos: {
                target: b.querySelector("#bdMpTarget")?.value || "",
                competitors: b.querySelector("#bdMpComp")?.value || "",
                reason: b.querySelector("#bdMpReason")?.value || "",
                priceRange: b.querySelector("#bdMpPrice")?.value || ""
              }
            });
            SHELL.showToast("✨ 記録完了！ 市場・ターゲットを保存しました（💰もうけ力UP）");
            SHELL.closeModal();
            await renderEnlab();
          });
        }
      );
      return;
    }

    if (boardKey === "tree") {
      const list = room.treeGoals || [];
      openSafeModal(
        "🌿 ゴール逆算ツリー（系統図法）",
        `
          <div><input id="bdTreeGoal" class="field-input" placeholder="ゴール・大方針（例：初日で30袋完売）" /></div>
          <div style="display:flex;gap:6px;">
            <input id="bdTreeAct" class="field-input" placeholder="具体アクション（例：試食カップ50個用意）" />
            <button type="button" class="btn btn-primary btn-sm" id="bdTreeAdd">追加</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${list
              .map(
                (t) => `
                <div class="card" style="padding:10px 12px;display:flex;flex-direction:column;gap:5px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <div style="font-size:12px;font-weight:900;color:var(--green);">${SEC.escapeHtml(t.goal)}</div>
                    <button type="button" class="enlab-mini-act" data-tree-todo="${SEC.escapeHtml(t.action)}">☑️ やることへ</button>
                  </div>
                  <div style="font-size:13px;">↳ ${SEC.escapeHtml(t.action)}</div>
                </div>
              `
              )
              .join("") || `<div class="muted-text" style="text-align:center;padding:10px;">まだゴール逆算ツリーがありません</div>`}
          </div>
        `,
        (b) => {
          b.querySelector("#bdTreeAdd")?.addEventListener("click", () => {
            const goal = b.querySelector("#bdTreeGoal")?.value || "";
            const action = b.querySelector("#bdTreeAct")?.value || "";
            if (!goal.trim() || !action.trim()) return SHELL.showToast("ゴールと具体アクションを入力してください");
            STORE.updateDevRoom(threadId, roomId, { addTreeGoal: { goal, action } });
            SHELL.showToast("✨ 記録完了！ 逆算ツリーを追加しました");
            reopen();
          });
          b.querySelectorAll("[data-tree-todo]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              STORE.updateDevRoom(threadId, roomId, { addTodo: { text: btn.getAttribute("data-tree-todo") } });
              SHELL.showToast("ロードマップのやることへ登録しました");
              await renderEnlab();
            });
          });
        }
      );
      return;
    }

    if (boardKey === "posmap") {
      const pts = room.posPoints || [];
      openSafeModal(
        "勝ち筋ポジショニング図（散布図）",
        `
          <p class="muted-text" style="margin:0;font-size:12px;">縦軸：無添加・素材感（上ほど高い） ／ 横軸：ギフト・こだわり価格帯（右ほど高い）</p>
          <div class="enlab-pos-canvas">
            ${pts
              .map(
                (p) => `<div class="enlab-pos-dot ${p.isSelf ? "is-self" : ""}" style="left:${Math.max(12, Math.min(88, Number(p.x || 50)))}%;bottom:${Math.max(10, Math.min(88, Number(p.y || 50)))}%;">${SEC.escapeHtml(p.name)}</div>`
              )
              .join("")}
          </div>
          <div style="display:grid;grid-template-columns:1fr 70px 70px;gap:6px;">
            <input id="bdPosName" class="field-input" placeholder="商品名・競合名" />
            <input id="bdPosX" class="field-input" type="number" min="10" max="90" value="75" />
            <input id="bdPosY" class="field-input" type="number" min="10" max="90" value="80" />
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <label style="font-size:12px;font-weight:800;"><input type="checkbox" id="bdPosSelf" /> 自社商品として強調</label>
            <button type="button" class="btn btn-primary btn-sm" id="bdPosAdd">マップへ配置</button>
          </div>
        `,
        (b) => {
          b.querySelector("#bdPosAdd")?.addEventListener("click", () => {
            const name = b.querySelector("#bdPosName")?.value || "";
            if (!name.trim()) return SHELL.showToast("名前を入力してください");
            STORE.updateDevRoom(threadId, roomId, {
              addPosPoint: {
                name,
                x: Number(b.querySelector("#bdPosX")?.value || 50),
                y: Number(b.querySelector("#bdPosY")?.value || 50),
                isSelf: Boolean(b.querySelector("#bdPosSelf")?.checked)
              }
            });
            SHELL.showToast("✨ 記録完了！ 勝ち筋マップを更新しました");
            reopen();
          });
        }
      );
      return;
    }

    if (boardKey === "cost") {
      const c = room.cost || { materialYen: 0, packageYen: 0, processYen: 0, priceYen: 0 };
      const total = Number(c.materialYen || 0) + Number(c.packageYen || 0) + Number(c.processYen || 0);
      const sell = Number(c.priceYen || 0);
      const profit = sell - total;
      const rate = sell > 0 ? Math.round((total / sell) * 100) : 0;
      const ecNet = Math.round(sell * 0.9 - total);
      const wholesaleNet = Math.round(sell * 0.65 - total);
      const recSell = total > 0 ? Math.ceil((total / 0.45) / 10) * 10 : 500;

      openSafeModal(
        "💰 原価＆ブレ監視メーター（0pt無料試算）",
        `
          <div class="enlab-cost-summary">
            <div><div class="muted-text" style="font-size:11px;">合計原価</div><strong style="font-size:16px;">¥${total.toLocaleString()}</strong></div>
            <div><div class="muted-text" style="font-size:11px;">マルシェ粗利</div><strong style="font-size:16px;color:${profit >= 0 ? "var(--green)" : "#B91C1C"};">¥${profit.toLocaleString()}</strong></div>
            <div><div class="muted-text" style="font-size:11px;">原価率</div><strong style="font-size:16px;color:${rate <= 50 ? "var(--accent)" : "#B91C1C"};">${rate}%</strong></div>
          </div>
          <div class="card" style="padding:9px 12px;background:#FFFBF5;font-size:12px;line-height:1.55;display:grid;gap:5px;">
            <div><strong>販路別 1個手残り：</strong> マルシェ ¥${profit.toLocaleString()} ／ EC(手数料10%) ¥${ecNet.toLocaleString()} ／ 卸(65%) ¥${wholesaleNet.toLocaleString()}</div>
            <div style="color:var(--green);font-weight:800;">💡 原価率45%目安の推奨売価：¥${recSell.toLocaleString()}〜</div>
            <div style="padding-top:5px;border-top:1px dashed var(--line);font-size:11.5px;">
              <strong>📦 EC送料負け診断（お客さん支払総額の比較）：</strong><br/>
              ・厚さ3cm以内ポスト投函(約¥210)：支払 <strong>¥${(sell + 210).toLocaleString()}</strong>（Lv.5送料無料応援枠で実質 <strong>¥${sell.toLocaleString()}</strong>！）<br/>
              ・宅急便コンパクト(約¥520)：支払 <strong>¥${(sell + 520).toLocaleString()}</strong> ／ クール便(約¥950)：2〜3個セット販売推奨
            </div>
          </div>
          <div class="enlab-cost-grid">
            <div><label style="font-weight:800;font-size:12px;">原材料費（円）</label><input id="bdCostMat" class="field-input" type="number" min="0" value="${Number(c.materialYen || 0)}" /></div>
            <div><label style="font-weight:800;font-size:12px;">包材・ラベル（円）</label><input id="bdCostPkg" class="field-input" type="number" min="0" value="${Number(c.packageYen || 0)}" /></div>
            <div><label style="font-weight:800;font-size:12px;">加工・委託費（円）</label><input id="bdCostPrc" class="field-input" type="number" min="0" value="${Number(c.processYen || 0)}" /></div>
            <div><label style="font-weight:800;font-size:12px;">想定売価（円）</label><input id="bdCostSell" class="field-input" type="number" min="0" value="${Number(c.priceYen || 0)}" /></div>
          </div>
          <div class="card" style="padding:9px 11px;background:#FAF8F4;display:grid;gap:5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:11.5px;">3cm資材・シール相場（PR）</strong>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${(STORE.getAffiliateCatalog ? STORE.getAffiliateCatalog("maker").slice(0, 3) : []).map((it) => `<a href="${SEC.escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer sponsored" class="v41-pr-btn" data-cost-aff="${SEC.escapeHtml(it.id)}">${SEC.escapeHtml(it.badge)}を見る ↗</a>`).join("")}
            </div>
          </div>
          <button type="button" class="btn btn-primary btn-full" id="bdCostSave">原価試算を保存する</button>
        `,
        (b) => {
          b.querySelectorAll("[data-cost-aff]").forEach((a) => {
            a.addEventListener("click", () => STORE.recordAffiliateClick?.(a.getAttribute("data-cost-aff"), "enlab_cost"));
          });
          b.querySelector("#bdCostSave")?.addEventListener("click", () => {
            STORE.updateDevRoom(threadId, roomId, {
              cost: {
                materialYen: Number(b.querySelector("#bdCostMat")?.value || 0),
                packageYen: Number(b.querySelector("#bdCostPkg")?.value || 0),
                processYen: Number(b.querySelector("#bdCostPrc")?.value || 0),
                priceYen: Number(b.querySelector("#bdCostSell")?.value || 0)
              }
            });
            SHELL.showToast("✨ 記録完了！ 原価試算を保存しました（💰もうけ力UP）");
            reopen();
          });
        }
      );
      return;
    }

    if (boardKey === "proto") {
      const list = room.protoAB || [];
      openSafeModal(
        "試作A/B 勝ち抜き表（マトリックス図法）",
        `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <input id="bdAbLbl" class="field-input" placeholder="案名（例：試作C案）" />
            <input id="bdAbCost" class="field-input" type="number" min="0" placeholder="原価(円)" />
          </div>
          <input id="bdAbRec" class="field-input" placeholder="配合・製法メモ" />
          <div style="display:flex;gap:6px;">
            <input id="bdAbRate" class="field-input" placeholder="試食評価・感想" />
            <button type="button" class="btn btn-primary btn-sm" id="bdAbAdd">追加</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${list
              .map(
                (p) => `
                <div class="card" style="padding:10px 12px;border-color:${p.adopted ? "var(--accent)" : "var(--line)"};">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong>${SEC.escapeHtml(p.label)}（原価 ¥${Number(p.costYen || 0)}）</strong>
                    <button type="button" class="btn ${p.adopted ? "btn-primary" : "btn-soft"} btn-sm" style="min-height:26px;padding:2px 9px;font-size:11px;" data-adopt-ab="${SEC.escapeHtml(p.id)}">${p.adopted ? "★採用中" : "採用する"}</button>
                  </div>
                  <div style="font-size:12.5px;margin-top:4px;">${SEC.escapeHtml(p.recipe)}</div>
                  <div class="muted-text" style="font-size:12px;margin-top:2px;">評価：${SEC.escapeHtml(p.rating)}</div>
                </div>
              `
              )
              .join("") || `<div class="muted-text" style="text-align:center;padding:10px;">まだ試作記録がありません</div>`}
          </div>
        `,
        (b) => {
          b.querySelector("#bdAbAdd")?.addEventListener("click", () => {
            const recipe = b.querySelector("#bdAbRec")?.value || "";
            if (!recipe.trim()) return SHELL.showToast("配合・製法メモを入力してください");
            STORE.updateDevRoom(threadId, roomId, {
              addProtoAB: {
                label: b.querySelector("#bdAbLbl")?.value || "新案",
                costYen: Number(b.querySelector("#bdAbCost")?.value || 0),
                recipe,
                rating: b.querySelector("#bdAbRate")?.value || "評価待ち"
              }
            });
            SHELL.showToast("✨ 記録完了！ 試作案を追加しました（😋おいしさUP）");
            reopen();
          });
          b.querySelectorAll("[data-adopt-ab]").forEach((btn) => {
            btn.addEventListener("click", () => {
              STORE.updateDevRoom(threadId, roomId, { adoptProtoId: btn.getAttribute("data-adopt-ab") });
              SHELL.showToast("🏅 採用案を決定しました！");
              reopen();
            });
          });
        }
      );
      return;
    }

    if (boardKey === "whiteboard") {
      const notes = room.boardNotes || [];
      openSafeModal(
        "🎨 ひらめき付箋ボード（親和図法）",
        `
          <div style="display:flex;gap:6px;">
            <input id="bdNoteIn" class="field-input" maxlength="160" placeholder="アイデアや方針を付箋に貼る" />
            <button type="button" class="btn btn-primary btn-sm" id="bdNoteAdd">貼る</button>
          </div>
          <div class="enlab-board-grid">
            ${notes
              .map(
                (n) => `
                <div class="enlab-sticky ${n.tone === "green" ? "is-green" : n.tone === "orange" ? "is-orange" : ""}">
                  <div style="font-size:12px;font-weight:700;line-height:1.45;">${SEC.escapeHtml(n.text)}</div>
                  <div style="display:flex;justify-content:space-between;gap:4px;">
                    <button type="button" class="btn btn-sm" style="min-height:22px;padding:1px 7px;font-size:10px;" data-note-to-ib="${SEC.escapeHtml(n.text)}">🧩紹介へ</button>
                    <button type="button" class="btn btn-sm" style="min-height:22px;padding:1px 7px;font-size:10px;" data-del-note="${SEC.escapeHtml(n.id)}">はがす</button>
                  </div>
                </div>
              `
              )
              .join("") || `<div class="muted-text">まだ付箋がありません</div>`}
          </div>
        `,
        (b) => {
          b.querySelector("#bdNoteAdd")?.addEventListener("click", () => {
            const v = b.querySelector("#bdNoteIn")?.value || "";
            if (!v.trim()) return;
            STORE.updateDevRoom(threadId, roomId, { addNote: { tone: "orange", text: v } });
            SHELL.showToast("✨ 付箋を貼りました");
            reopen();
          });
          b.querySelectorAll("[data-note-to-ib]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              const txt = btn.getAttribute("data-note-to-ib") || "";
              STORE.updateDevRoom(threadId, roomId, {
                imageBoard: { addCard: { kind: "こだわり", title: txt.slice(0, 24), body: txt } }
              });
              SHELL.showToast("アトリエの紹介パーツへ追加しました");
              await renderEnlab();
            });
          });
          b.querySelectorAll("[data-del-note]").forEach((btn) => {
            btn.addEventListener("click", () => {
              STORE.updateDevRoom(threadId, roomId, { removeNoteId: btn.getAttribute("data-del-note") });
              reopen();
            });
          });
        }
      );
      return;
    }

    if (boardKey === "why") {
      const list = room.whyList || [];
      openSafeModal(
        "❓ モヤモヤ分解マップ（特性要因・なぜなぜ）",
        `
          <input id="bdWhyProb" class="field-input" placeholder="困りごと（例：試作品の表面が硬すぎる）" />
          <input id="bdWhyReason" class="field-input" placeholder="原因（例：乾燥温度70℃が高すぎた）" />
          <div style="display:flex;gap:6px;">
            <input id="bdWhyFix" class="field-input" placeholder="根本対策（例：60℃・厚み8mmに変更）" />
            <button type="button" class="btn btn-primary btn-sm" id="bdWhyAdd">追加</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${list
              .map(
                (w) => `
                <div class="card" style="padding:10px 12px;">
                  <strong style="font-size:13px;">課題：${SEC.escapeHtml(w.problem)}</strong>
                  ${(w.whys || []).map((x) => `<div class="muted-text" style="font-size:12px;">↳ なぜ：${SEC.escapeHtml(x)}</div>`).join("")}
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px;flex-wrap:wrap;">
                    <span style="font-size:12.5px;font-weight:800;color:var(--green);">✅ 対策：${SEC.escapeHtml(w.countermeasure || "検討中")}</span>
                    <div style="display:flex;gap:4px;">
                      ${w.countermeasure ? `<button type="button" class="enlab-mini-act" data-why-todo="${SEC.escapeHtml(w.countermeasure)}">☑️ やること</button>` : ""}
                      ${w.countermeasure ? `<button type="button" class="enlab-mini-act" data-why-log="${SEC.escapeHtml(w.problem)}::${SEC.escapeHtml(w.countermeasure)}">🧠 軌跡へ</button>` : ""}
                    </div>
                  </div>
                </div>
              `
              )
              .join("") || `<div class="muted-text" style="text-align:center;padding:10px;">まだ課題が登録されていません</div>`}
          </div>
        `,
        (b) => {
          b.querySelector("#bdWhyAdd")?.addEventListener("click", () => {
            const problem = b.querySelector("#bdWhyProb")?.value || "";
            if (!problem.trim()) return SHELL.showToast("困りごとを入力してください");
            const r = b.querySelector("#bdWhyReason")?.value || "";
            STORE.updateDevRoom(threadId, roomId, {
              addWhy: {
                problem,
                whys: r.trim() ? [r.trim()] : [],
                countermeasure: b.querySelector("#bdWhyFix")?.value || ""
              }
            });
            SHELL.showToast("✨ 記録完了！ 原因と対策を記録しました（😋おいしさUP）");
            reopen();
          });
          b.querySelectorAll("[data-why-todo]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              STORE.updateDevRoom(threadId, roomId, { addTodo: { text: btn.getAttribute("data-why-todo") } });
              SHELL.showToast("ロードマップのやることへ登録しました");
              await renderEnlab();
            });
          });
          b.querySelectorAll("[data-why-log]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              const [prob, fix] = String(btn.getAttribute("data-why-log") || "").split("::");
              STORE.updateDevRoom(threadId, roomId, {
                publicShare: {
                  addThoughtLog: {
                    area: "AREA 3 試作の工房",
                    title: `課題を突破！${(fix || "").slice(0, 32)}`,
                    body: `「${prob}」という壁を原因分析し、「${fix}」へ改善しました！`,
                    visible: false
                  }
                }
              });
              SHELL.showToast("🧠 非公開の思考の軌跡へ記録しました（アトリエから公開切替できます）");
              await renderEnlab();
            });
          });
        }
      );
      return;
    }

    if (boardKey === "legal") {
      const checks = room.checks || [];
      const ibText = `${room.imageBoard?.displayTitle || ""} ${room.imageBoard?.catchcopy || ""} ${room.imageBoard?.intro || ""}`;
      const ngHits = [];
      if (/治る|ガン|癌|予防|必ず痩せ|血圧が下が|効く/.test(ibText)) {
        ngHits.push("薬機法NG表現の可能性が見つかりました。食感や素材の美味しさ表現へ言い換えましょう。");
      }
      if (/卵|乳|小麦|えび|かに|そば|落花生|くるみ/.test(ibText)) {
        ngHits.push("特定原材料（8品目アレルゲン）に関する語句が含まれています。ラベル原材料表記を必ず確認してください。");
      }

      openSafeModal(
        "📋 安心・法規シールド（チェックシート＆簡易診断）",
        `
          <div class="card" style="padding:9px 11px;background:${ngHits.length ? "#FEF3C7" : "#F4F9F5"};font-size:12px;line-height:1.5;">
            ${
              ngHits.length
                ? `<strong>⚠️ 簡易赤ペン診断：</strong>${ngHits.map((x) => SEC.escapeHtml(x)).join("<br/>")}`
                : "<strong>✅ 簡易表現診断クリア：</strong>現在の紹介文に薬機法NGキーワードは検出されていません（※最終判断は所轄保健所へご確認ください）。"
            }
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${checks
              .map(
                (chk) => `
                <button type="button" class="enlab-check-row ${chk.done ? "is-done" : ""}" data-chk-id="${SEC.escapeHtml(chk.id)}">
                  <span style="text-align:left;font-size:13px;font-weight:700;">${chk.done ? "✅" : "⬜"} ${SEC.escapeHtml(chk.label)}</span>
                  <span class="muted-text" style="font-size:11px;white-space:nowrap;">${chk.done ? "確認済" : "未確認"}</span>
                </button>
              `
              )
              .join("")}
          </div>
        `,
        (b) => {
          b.querySelectorAll("[data-chk-id]").forEach((btn) => {
            btn.addEventListener("click", () => {
              STORE.updateDevRoom(threadId, roomId, { toggleCheckId: btn.getAttribute("data-chk-id") });
              reopen();
            });
          });
        }
      );
      return;
    }

    if (boardKey === "voice") {
      const voices = [...(room.voiceCounts || [])].sort((a, b) => Number(b.count || 0) - Number(a.count || 0));
      const maxVal = voices.length ? Math.max(1, Number(voices[0].count || 1)) : 1;
      const presets = ["甘くて美味しい", "もう少し柔らかい方が良い", "手土産にちょうど良いサイズ", "ジッパー袋だと嬉しい"];

      openSafeModal(
        "📊 お客さんの声トップ3（パレート図）",
        `
          <p class="muted-text" style="margin:0;font-size:12px;">試食会や初回販売の感想をポチポチ入れると、優先して伸ばす強み・直す課題が順位で見えます。</p>
          <div class="enlab-chip-group">
            ${presets.map((p) => `<button type="button" class="enlab-chip" data-vc-preset="${SEC.escapeHtml(p)}">＋ ${SEC.escapeHtml(p)}</button>`).join("")}
          </div>
          <div style="display:flex;gap:6px;">
            <input id="bdVcIn" class="field-input" maxlength="40" placeholder="その他の声を追加..." />
            <select id="bdVcTone" class="field-select" style="width:92px;"><option value="good">好評</option><option value="improve">改善</option></select>
            <button type="button" class="btn btn-primary btn-sm" id="bdVcAdd">追加</button>
          </div>
          <div class="enlab-pareto-list">
            ${voices
              .map((v, i) => {
                const pct = Math.round((Number(v.count || 0) / maxVal) * 100);
                return `
                  <div class="enlab-pareto-row">
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:800;">
                      <span>${i + 1}位：${SEC.escapeHtml(v.label)}</span>
                      <div style="display:flex;align-items:center;gap:6px;"><span>${Number(v.count || 0)}件</span><button type="button" class="enlab-mini-act" data-vc-plus="${SEC.escapeHtml(v.label)}">＋1</button></div>
                    </div>
                    <div class="enlab-pareto-bar ${v.tone === "good" ? "is-good" : ""}"><i style="width:${pct}%"></i></div>
                  </div>
                `;
              })
              .join("") || `<div class="muted-text" style="text-align:center;padding:12px;">まだ声の記録がありません。</div>`}
          </div>
        `,
        (b) => {
          b.querySelectorAll("[data-vc-preset]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const lbl = btn.getAttribute("data-vc-preset") || "";
              STORE.updateDevRoom(threadId, roomId, { addVoiceFeedback: { label: lbl, tone: /良い|嬉しい/.test(lbl) ? "improve" : "good" } });
              reopen();
            });
          });
          b.querySelectorAll("[data-vc-plus]").forEach((btn) => {
            btn.addEventListener("click", () => {
              STORE.updateDevRoom(threadId, roomId, { addVoiceFeedback: { label: btn.getAttribute("data-vc-plus") || "" } });
              reopen();
            });
          });
          b.querySelector("#bdVcAdd")?.addEventListener("click", () => {
            const label = b.querySelector("#bdVcIn")?.value || "";
            if (!label.trim()) return;
            STORE.updateDevRoom(threadId, roomId, { addVoiceFeedback: { label, tone: b.querySelector("#bdVcTone")?.value || "improve" } });
            reopen();
          });
        }
      );
      return;
    }

    // boardKey === "aidea"
    const ideas = room.aiIdeas || [];
    const seed = getGenreSeed(room.genre);
    openSafeModal(
      "✨ AIディア ＆ 運営王道シード",
      `
        <div class="card" style="background:#FFFBF5;border-color:rgba(224,109,31,0.32);padding:11px 12px;">
          <div style="font-size:12px;font-weight:900;color:var(--accent);">🌱 王道シード辞書（${SEC.escapeHtml(room.genre || "加工食品")}）× PID学習ログ ${Number(data.signalCount || 0)}件</div>
          <p style="margin:5px 0 0;font-size:12.5px;line-height:1.55;">${SEC.escapeHtml(seed.tip)}</p>
        </div>
        <div style="display:flex;gap:6px;">
          <input id="bdAiTheme" class="field-input" placeholder="相談したい切り口（例：単価アップ、ロス削減、ギフト化）" />
          <button type="button" class="btn btn-primary btn-sm" id="bdAiGenBtn">✨ 生成</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${ideas
            .map(
              (ai) => `
              <div class="card" style="padding:11px 12px;">
                <strong style="font-size:13.5px;">${SEC.escapeHtml(ai.title)}</strong>
                <p style="margin:5px 0 8px;font-size:12.5px;line-height:1.55;">${SEC.escapeHtml(ai.summary)}</p>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-soft btn-sm" data-ai-to-note="${SEC.escapeHtml(ai.title)}">🎨 付箋へ貼る</button>
                  <button type="button" class="btn btn-soft btn-sm" data-ai-to-ib="${SEC.escapeHtml(ai.title)}::${SEC.escapeHtml(ai.summary)}">🧩 アトリエ紹介へ</button>
                </div>
              </div>
            `
            )
            .join("") || `<div class="muted-text" style="text-align:center;padding:10px;">上の「✨ 生成」を押すとこの企画向けの次の一手が出ます</div>`}
        </div>
      `,
      (b) => {
        b.querySelector("#bdAiGenBtn")?.addEventListener("click", () => {
          const theme = SEC.sanitizePlainText(b.querySelector("#bdAiTheme")?.value || "テスト販売の勝ち筋", 40);
          const newIdea = {
            title: `【${theme}】${room.title}・30個限定テスト販売パック`,
            summary: `診断（${data.diagType || "計画派"}）× ジャンル「${room.genre || "加工食品"}」の王道ロジック：原価率45%以内を守りつつ、試食の声を『お客さんの声トップ3』で回収して2ロット目を仕上げる構成が最適です。`
          };
          STORE.updateDevRoom(threadId, roomId, { addAiIdea: newIdea });
          SHELL.showToast("✨ 専任ビルダーAIが提案を出力しました！");
          reopen();
        });
        b.querySelectorAll("[data-ai-to-note]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            STORE.updateDevRoom(threadId, roomId, { addNote: { tone: "green", text: `【AIディア】${btn.getAttribute("data-ai-to-note")}` } });
            SHELL.showToast("ひらめき付箋ボードへ貼りました");
            await renderEnlab();
          });
        });
        b.querySelectorAll("[data-ai-to-ib]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const [t, s] = String(btn.getAttribute("data-ai-to-ib") || "").split("::");
            STORE.updateDevRoom(threadId, roomId, { imageBoard: { addCard: { kind: "販売アイデア", title: t || "企画ポイント", body: s || "" } } });
            SHELL.showToast("アトリエの紹介パーツへ追加しました");
            await renderEnlab();
          });
        });
      }
    );
  }

  function openCloneNextGenModal(threadId, room) {
    openSafeModal(
      "🔄 2代目・季節アレンジへ引き継ぐ",
      `
        <p class="muted-text" style="margin:0;font-size:12.5px;">「${SEC.escapeHtml(room.title)}」の原価構造・市場メモ・お品書き・法規ベースを引き継いで新しい開発ルームを作ります。</p>
        <div><label style="display:block;font-weight:800;font-size:12px;margin-bottom:4px;">2代目の商品名</label><input id="wsCloneTitleIn" class="field-input" maxlength="80" value="${SEC.escapeHtml(room.title)}（秋冬アレンジ）" /></div>
        <button type="button" class="btn btn-primary btn-full" id="wsCloneSubmitBtn">🌱 2代目ルームを作成する</button>
      `,
      (b) => {
        b.querySelector("#wsCloneSubmitBtn")?.addEventListener("click", async () => {
          const title = b.querySelector("#wsCloneTitleIn")?.value || "";
          const res = STORE.cloneRoomAsNextGen(threadId, room.id, title);
          if (res.ok && res.thread && res.room) {
            SHELL.closeModal();
            activeWs = { threadId: res.thread.id, roomId: res.room.id };
            wsTab = "room";
            SHELL.showToast("2代目・季節アレンジを作成しました！");
            await renderEnlab();
          } else {
            SHELL.showToast(res.error || "作成できませんでした");
          }
        });
      }
    );
  }

  function openPromoteGroupModal(thread, room, makers) {
    const existingIds = new Set((thread.members || []).map((m) => m.id));
    const candidates = (makers || []).filter((m) => !existingIds.has(m.id));
    if (!candidates.length) return SHELL.showToast("招待できる新しいメンバーが見つかりません");

    openSafeModal(
      thread.type === "group" ? "グループへメンバーを追加" : "メンバー招待してグループトークへ発展",
      `
        <p class="muted-text" style="margin:0;">
          ${thread.type === "group" ? "この開発グループに新しいつくり手を追加します。" : `開発ルーム「${SEC.escapeHtml(room.title)}」を引き継いでグループトークへ発展させます（発展前の1対1履歴は当事者限定）。`}
        </p>
        <div>
          <label style="display:block;font-weight:800;margin-bottom:4px;">招待するつくり手</label>
          <select id="wsPromoteSel" class="field-select">
            ${candidates.map((m) => `<option value="${SEC.escapeHtml(m.id)}">${SEC.escapeHtml(m.name)}（${SEC.escapeHtml(m.area)}・${SEC.escapeHtml(m.roleLabel || "")}）</option>`).join("")}
          </select>
        </div>
        ${thread.type !== "group" ? `<div><label style="display:block;font-weight:800;margin-bottom:4px;">グループ名</label><input id="wsPromoteName" class="field-input" value="${SEC.escapeHtml(room.title)}チーム" /></div>` : ""}
        <button type="button" class="btn btn-primary btn-full" id="wsPromoteSubmit">🤝 招待してグループ化する</button>
      `,
      (b) => {
        b.querySelector("#wsPromoteSubmit")?.addEventListener("click", async () => {
          const pickedId = b.querySelector("#wsPromoteSel")?.value;
          const member = candidates.find((m) => m.id === pickedId);
          const gName = b.querySelector("#wsPromoteName")?.value || "";
          const res = STORE.promoteRoomToGroup(thread.id, room.id, member, gName);
          if (res.ok && res.thread && res.room) {
            activeWs = { threadId: res.thread.id, roomId: res.room.id };
            activeThreadId = res.thread.id;
            SHELL.closeModal();
            SHELL.showToast("グループトークへ発展しました！");
            await renderEnlab();
          } else {
            SHELL.showToast(res.error || "招待できませんでした");
          }
        });
      }
    );
  }
  // === PART 3 END（このすぐ下に Part 4 を貼り付け） ===
  // ---------------------------------------------------------
  // 8. 第1階層②：ご縁さがし（2列リスト ⇄ 淡色マップ＋距離円＋縮尺連動下部カード）
  // ---------------------------------------------------------
  function filterMakers(list) {
    const q = makerQuery.trim().toLowerCase();
    return (list || []).filter((m) => {
      if (!matchesAreaPreset(m.area, makerArea)) return false;
      if (makerRole !== "all" && (m.role || "craft") !== makerRole) return false;
      if (q) {
        const blob = `${m.name} ${m.area} ${m.roleLabel} ${m.bio} ${m.lookingFor || ""} ${(m.tags || []).join(" ")}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }

  function countMakerFilters() {
    let n = 0;
    if (makerQuery.trim()) n += 1;
    if (makerArea !== "all") n += 1;
    if (makerRole !== "all") n += 1;
    return n;
  }

  function buildSingleMakerCardHtml(m, match, likedMakerIds, extraDistKm) {
    const cover = safeImgSrc(m.coverUrl || m.avatarUrl);
    const liked = likedMakerIds.includes(m.id);
    const roleInfo = ROLE_META[m.role] || ROLE_META.craft;
    const isSel = selectedMakerId === m.id;
    const distPill = typeof extraDistKm === "number" && isFinite(extraDistKm) ? `約${Math.max(1, Math.round(extraDistKm))}km` : "";
    return `
      <article class="enlab-maker-card ${isSel ? "is-selected" : ""}" data-open-maker="${SEC.escapeHtml(m.id)}">
        <div class="enlab-maker-media">
          ${cover ? `<img src="${SEC.escapeHtml(cover)}" alt="${SEC.escapeHtml(m.name)}" loading="lazy" />` : `<div style="width:100%;height:100%;display:grid;place-items:center;color:var(--ink-sub);font-weight:800;">${SEC.escapeHtml((m.name || "M").slice(0, 2))}</div>`}
          <span class="enlab-match-pill">仕事相性 ${match.score}%${distPill ? ` ・ ${distPill}` : ""}</span>
          <span class="enlab-maker-area-pill">${SEC.escapeHtml(m.area || "エリア未設定")}</span>
          <button type="button" class="enlab-maker-like-btn ${liked ? "is-liked" : ""}" data-like-maker="${SEC.escapeHtml(m.id)}" aria-label="応援する">${liked ? "♥" : "♡"}</button>
        </div>
        <div class="enlab-maker-info">
          <div class="enlab-maker-name">${SEC.escapeHtml(m.name)}</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            <span class="enlab-maker-tag">${SEC.escapeHtml(m.roleLabel || roleInfo.label)}</span>
            ${m.mapVisible === false ? `<span class="enlab-maker-tag is-nomap">地図非掲載</span>` : ""}
          </div>
          <p class="enlab-maker-bio">${SEC.escapeHtml(m.bio || "")}</p>
        </div>
      </article>
    `;
  }

  function buildMakersListHtml(ranked, likedMakerIds) {
    if (!ranked.length) {
      return `
        <div class="home-empty-card">
          <p style="margin:0;font-weight:800;">条件に合うつくり手が見つかりません</p>
          <button type="button" class="btn btn-soft btn-sm" data-clear-maker="all">絞り込みをリセット</button>
        </div>
      `;
    }
    return `
      <div class="enlab-maker-grid">
        ${ranked.map(({ maker, match }) => buildSingleMakerCardHtml(maker, match, likedMakerIds)).join("")}
      </div>
    `;
  }

  function buildSearchTabHtml(visibleMakers, likedMakerIds, diagType, signalCount) {
    const activeCnt = countMakerFilters();
    const ranked = visibleMakers
      .map((m) => ({ maker: m, match: computeMakerMatch(m, diagType, signalCount) }))
      .sort((a, b) => b.match.score - a.match.score);

    const filterPanelHtml = makerFilterOpen
      ? `
        <div class="enlab-search-panel">
          <div class="comm-search-row">
            <input id="enlabMakerQueryIn" class="field-input" type="search" value="${SEC.escapeHtml(makerQuery)}" placeholder="名前・得意なこと・素材（例：小ロット、みかん）" autocomplete="off" />
            <button type="button" class="btn btn-primary btn-sm" id="enlabMakerSearchApply">適用</button>
          </div>
          <div>
            <div class="muted-text" style="margin-bottom:5px;font-weight:800;">エリア</div>
            <div class="enlab-chip-group">
              ${AREA_PRESETS.map(
                (a) => `<button type="button" class="enlab-chip ${makerArea === a.id ? "active" : ""}" data-maker-area="${SEC.escapeHtml(a.id)}">${SEC.escapeHtml(a.label)}</button>`
              ).join("")}
            </div>
          </div>
          <div>
            <div class="muted-text" style="margin-bottom:5px;font-weight:800;">職種・役割</div>
            <div class="enlab-chip-group">
              <button type="button" class="enlab-chip ${makerRole === "all" ? "active" : ""}" data-maker-role="all">すべて</button>
              ${Object.entries(ROLE_META)
                .map(
                  ([k, v]) => `<button type="button" class="enlab-chip ${makerRole === k ? "active" : ""}" data-maker-role="${k}">${SEC.escapeHtml(v.label)}</button>`
                )
                .join("")}
            </div>
          </div>
        </div>
      `
      : "";

    const contentHtml =
      makerMode === "list"
        ? buildMakersListHtml(ranked, likedMakerIds)
        : `
          <div class="enlab-map-wrap">
            <div class="enlab-map-dist-bar">
              <div class="enlab-chip-group" aria-label="距離フィルタ">
                ${[
                  { km: 5,  label: "5km圏内" },
                  { km: 15, label: "15km圏内" },
                  { km: 30, label: "30km圏内" },
                  { km: 0,  label: "すべて" }
                ]
                  .map(
                    (d) => `<button type="button" class="enlab-sort-chip ${mapDistanceKm === d.km ? "active" : ""}" data-map-dist="${d.km}">${d.label}</button>`
                  )
                  .join("")}
              </div>
              <span class="muted-text" style="font-size:11px;">登録市町村から概算表示</span>
            </div>

            <div class="enlab-map-stage" id="enlabMapStage">
              <div id="enlabLeafletMap"></div>
              <div class="enlab-map-top-left">
                <span class="enlab-map-status-pill" id="enlabMapStatusPill">地図を読み込み中...</span>
              </div>
              <div class="enlab-map-top-right">
                <button type="button" class="enlab-map-ctrl-btn" id="enlabMapFitAllBtn">全体</button>
                <button type="button" class="enlab-map-ctrl-btn" id="enlabMapGpsBtn">📍 現在地</button>
              </div>
            </div>

            <div class="enlab-map-sync-sheet">
              <div class="enlab-map-sync-head">
                <span id="enlabMapSyncLabel">📍 表示エリア内のつくり手</span>
                <span class="muted-text" style="font-size:11px;">地図の移動・縮尺にリアルタイム連動</span>
              </div>
              <div class="enlab-map-sync-rail" id="enlabMapSyncRail"></div>
            </div>
          </div>
        `;

    return `
      <div class="enlab-ai-match-bar">
        <span>✨ <strong>${SEC.escapeHtml(diagType || "性格診断")}</strong> × 行動ログ${Number(signalCount || 0)}件から相性順に提案中</span>
      </div>

      <div class="enlab-toolbar">
        <div class="enlab-seg" role="tablist" aria-label="表示切替">
          <button type="button" class="enlab-seg-btn ${makerMode === "list" ? "active" : ""}" data-maker-mode="list">リスト</button>
          <button type="button" class="enlab-seg-btn ${makerMode === "map" ? "active" : ""}" data-maker-mode="map">マップ</button>
        </div>

        <button type="button" class="enlab-tool-icon-btn ${makerFilterOpen || activeCnt > 0 ? "is-active" : ""}" id="enlabToggleMakerFilter" aria-expanded="${makerFilterOpen ? "true" : "false"}">
          <span>🔍 絞り込み</span>
          ${activeCnt > 0 ? `<span class="enlab-tool-cnt">${activeCnt}</span>` : ""}
        </button>
      </div>

      ${filterPanelHtml}
      ${contentHtml}
    `;
  }

  function openMakerDetailModal(maker, likedMakerIds, diagType, signalCount) {
    if (!maker) return;
    const cover = safeImgSrc(maker.coverUrl || maker.avatarUrl);
    const liked = likedMakerIds.includes(maker.id);
    const match = computeMakerMatch(maker, diagType, signalCount);

    openSafeModal(
      maker.name || "つくり手プロフィール",
      `
        ${cover ? `<img src="${SEC.escapeHtml(cover)}" alt="" style="width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:14px;display:block;border:1px solid var(--line);" />` : ""}
        <div class="enlab-ai-match-bar">
          <span>✨ <strong>仕事相性 ${match.score}%</strong>：${SEC.escapeHtml(match.reason)}</span>
        </div>
        <div class="comm-author-row">
          <span class="comm-cat-badge">${SEC.escapeHtml(maker.roleLabel || "つくり手")}</span>
          <span class="muted-text">📍 ${SEC.escapeHtml(maker.area || "")}</span>
        </div>
        <p style="margin:0;line-height:1.65;">${SEC.escapeHtml(maker.bio || "")}</p>
        ${
          maker.lookingFor
            ? `<div class="card" style="padding:10px 12px;background:var(--surface-soft);"><strong style="font-size:12px;">探している相手・コラボ：</strong><div style="font-size:13px;margin-top:2px;">${SEC.escapeHtml(maker.lookingFor)}</div></div>`
            : ""
        }
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="btn btn-soft" id="enlabMakerLikeModalBtn">${liked ? "♥ 応援済み" : "♡ 応援する"}</button>
          <button type="button" class="btn btn-primary" id="enlabMakerStartTalkBtn">💬 まずトークする</button>
        </div>
      `,
      (bodyEl) => {
        bodyEl.querySelector("#enlabMakerLikeModalBtn")?.addEventListener("click", async () => {
          const res = STORE.toggleMakerLike(maker.id);
          SHELL.closeModal();
          SHELL.showToast(res.active ? `${maker.name}さんを応援しました` : "応援を解除しました");
          await renderEnlab();
        });
        bodyEl.querySelector("#enlabMakerStartTalkBtn")?.addEventListener("click", async () => {
          const res = STORE.startDirectThread(maker);
          SHELL.closeModal();
          if (res.ok && res.thread) {
            mainSubTab = "rooms";
            roomsViewMode = "threads";
            activeThreadId = res.thread.id;
            centerPopOpen = false;
            SHELL.showToast(
              res.isNew
                ? `${maker.name}さんとの1対1トークを始めました！`
                : `${maker.name}さんとのトークルームを開きました`
            );
            await renderEnlab();
          }
        });
      }
    );
  }

  async function mountCleanMap(container, makers, likedMakerIds, diagType, signalCount, myAreaText) {
    destroyMap();
    const stage = container.querySelector("#enlabMapStage");
    const mapEl = container.querySelector("#enlabLeafletMap");
    if (!stage || !mapEl) return;

    const myCenter = resolveAreaCoordsByText(myAreaText) || [34.790, 135.650];

    const allPublicPins = makers
      .filter((m) => m.mapVisible !== false)
      .map((m) => {
        const coords = resolveApproxLatLng(m);
        return {
          maker: m,
          coords,
          distKm: coords ? calcDistanceKm(myCenter, coords) : Infinity,
          match: computeMakerMatch(m, diagType, signalCount)
        };
      })
      .filter((x) => Array.isArray(x.coords));

    const pinTargets =
      mapDistanceKm > 0
        ? allPublicPins.filter((x) => x.distKm <= mapDistanceKm)
        : allPublicPins;

    const hiddenCount = makers.filter((m) => m.mapVisible === false).length;
    const statusPill = container.querySelector("#enlabMapStatusPill");
    if (statusPill) {
      const distLabel = mapDistanceKm > 0 ? `${mapDistanceKm}km圏内 ` : "";
      statusPill.textContent = hiddenCount > 0
        ? `${distLabel}${pinTargets.length}件（非掲載${hiddenCount}件はリスト）`
        : `${distLabel}${pinTargets.length}件`;
    }

    const ok = await ensureLeafletLoaded();
    if (!ok || !document.body.contains(mapEl)) return;

    const L = window.L;
    leafletMap = L.map(mapEl, {
      center: myCenter,
      zoom: mapDistanceKm === 5 ? 12 : mapDistanceKm === 15 ? 11 : 10,
      minZoom: 5,
      maxZoom: 16,
      zoomControl: false,
      attributionControl: true
    });

    let fallbackApplied = false;
    let errCount = 0;
    const gsiPale = L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>'
    }).addTo(leafletMap);

    gsiPale.on("tileerror", () => {
      errCount += 1;
      if (!fallbackApplied && errCount >= 4 && leafletMap) {
        fallbackApplied = true;
        leafletMap.removeLayer(gsiPale);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 18,
          attribution: "&copy; OpenStreetMap contributors"
        }).addTo(leafletMap);
      }
    });

    if (mapDistanceKm > 0) {
      mapDistanceCircle = L.circle(myCenter, {
        radius: mapDistanceKm * 1000,
        color: "#E06D1F",
        weight: 1.5,
        fillColor: "#E06D1F",
        fillOpacity: 0.08,
        dashArray: "5 5"
      }).addTo(leafletMap);
    }

    const makeIcon = (maker, selected) => {
      const role = ROLE_META[maker.role] || ROLE_META.craft;
      return L.divIcon({
        className: "enlab-pin-wrap",
        iconSize: [34, 34],
        iconAnchor: [17, 32],
        html: `<div class="enlab-pin ${selected ? "is-selected" : ""}" style="--pin-color:${role.color};"><span>${SEC.escapeHtml(role.mark)}</span></div>`
      });
    };

    const refreshPinIcons = () => {
      mapMarkers.forEach((item) => {
        item.marker.setIcon(makeIcon(item.maker, item.maker.id === selectedMakerId));
      });
    };

    const syncBottomCards = () => {
      if (!leafletMap) return;
      const rail = container.querySelector("#enlabMapSyncRail");
      const lbl = container.querySelector("#enlabMapSyncLabel");
      if (!rail) return;

      const bounds = leafletMap.getBounds();
      const inView = pinTargets
        .filter((x) => bounds.contains(L.latLng(x.coords[0], x.coords[1])))
        .sort((a, b) => {
          if (a.maker.id === selectedMakerId) return -1;
          if (b.maker.id === selectedMakerId) return 1;
          return b.match.score - a.match.score;
        });

      if (lbl) lbl.textContent = `📍 いま見えている範囲（${inView.length}件）`;

      if (!inView.length) {
        rail.innerHTML = `<div class="muted-text" style="padding:14px 8px;font-size:12px;">この表示範囲にはつくり手ピンがありません。地図を縮小するか「全体」を押してください。</div>`;
        return;
      }

      rail.innerHTML = inView
        .map((x) => buildSingleMakerCardHtml(x.maker, x.match, likedMakerIds, x.distKm))
        .join("");

      rail.querySelectorAll("[data-like-maker]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const res = STORE.toggleMakerLike(btn.getAttribute("data-like-maker"));
          SHELL.showToast(res.active ? "応援を送りました！" : "応援を解除しました");
          renderEnlab();
        });
      });
      rail.querySelectorAll("[data-open-maker]").forEach((el) => {
        el.addEventListener("click", () => {
          const found = makers.find((m) => m.id === el.getAttribute("data-open-maker"));
          if (found) openMakerDetailModal(found, likedMakerIds, diagType, signalCount);
        });
      });
    };

    mapMarkers = pinTargets.map(({ maker, coords }) => {
      const marker = L.marker(coords, { icon: makeIcon(maker, maker.id === selectedMakerId) }).addTo(leafletMap);
      marker.on("click", () => {
        selectedMakerId = maker.id;
        refreshPinIcons();
        leafletMap.panTo(coords, { animate: true });
        syncBottomCards();
      });
      return { maker, coords, marker };
    });

    leafletMap.on("click", () => {
      if (!selectedMakerId) return;
      selectedMakerId = "";
      refreshPinIcons();
      syncBottomCards();
    });
    leafletMap.on("moveend zoomend", syncBottomCards);

    const fitAllPins = () => {
      if (!leafletMap) return;
      if (mapDistanceCircle) {
        leafletMap.fitBounds(mapDistanceCircle.getBounds(), { padding: [24, 24] });
      } else if (pinTargets.length >= 2) {
        leafletMap.fitBounds(L.latLngBounds(pinTargets.map((x) => x.coords)), { padding: [44, 44], maxZoom: 13 });
      } else if (pinTargets.length === 1) {
        leafletMap.setView(pinTargets[0].coords, 12);
      } else {
        leafletMap.setView(myCenter, 11);
      }
      syncBottomCards();
    };

    stage.querySelector("#enlabMapFitAllBtn")?.addEventListener("click", fitAllPins);
    stage.querySelector("#enlabMapGpsBtn")?.addEventListener("click", () => {
      if (!navigator.geolocation) return SHELL.showToast("位置情報が利用できません");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Math.round(pos.coords.latitude * 1000) / 1000;
          const lng = Math.round(pos.coords.longitude * 1000) / 1000;
          leafletMap?.setView([lat, lng], 12, { animate: true });
        },
        () => SHELL.showToast("位置情報が許可されませんでした"),
        { timeout: 6000 }
      );
    });

    setTimeout(() => {
      if (!leafletMap) return;
      leafletMap.invalidateSize();
      fitAllPins();
    }, 80);
  }

  // ---------------------------------------------------------
  // 9. メイン描画（3階層統合制御）＆ 全イベント配線
  // ---------------------------------------------------------
  async function renderEnlab() {
    const container = document.getElementById("view-enlab");
    if (!container) return;

    ensureModalAboveOverlay();
    destroyMap();
    const isImmersive = Boolean(activeWs || (mainSubTab === "rooms" && activeThreadId));
    document.body.classList.toggle("is-immersive-work", isImmersive);
    document.body.classList.toggle("is-enlab-studio", Boolean(activeWs));
    if (isImmersive) SHELL.armBackSentinel?.();

    const data = await STORE.getEnlabData();
    if (Array.isArray(data?.r2Blueprints)) _v6CachedR2Bps = data.r2Blueprints;
    _liveDevSeedsBank = data.devSeedsBank || null;
    _liveRdLicense = data.enlabRdLicense || (STORE.getEnlabRdLicense ? STORE.getEnlabRdLicense() : null);
    const threads = data.threads || [];
    const allRooms = data.allRooms || [];
    const friends = data.friends || [];
    const makers = data.makers || [];
    const likedMakers = data.likedMakerIds || [];
    const currentUserId = data.currentUserId || "me";
    const myArea = data.myArea || "";
    const diagType = data.diagType || "";
    const signalCount = data.signalCount || 0;

    // 第3階層：本格フル画面「開発ルーム」
    if (activeWs) {
      const wsThread = threads.find((t) => t.id === activeWs.threadId);
      const wsRoom = (wsThread?.devRooms || []).find((r) => r.id === activeWs.roomId);
      if (wsThread && wsRoom) {
        container.innerHTML = buildWorkspaceTier3Html(wsThread, wsRoom, threads, currentUserId);
        bindWorkspaceEvents(container, wsThread, wsRoom, threads, makers);
        return;
      }
      activeWs = null;
    }

    // 第2階層：LINE風トーク画面（2人以上）
    if (mainSubTab === "rooms" && activeThreadId) {
      const curThread = threads.find((t) => t.id === activeThreadId && t.type !== "solo");
      if (curThread) {
        container.innerHTML = buildLineChatTier2Html(curThread, threads, currentUserId);
        bindLineChatEvents(container, curThread, threads);
        return;
      }
      activeThreadId = "";
      centerPopOpen = false;
    }

    // 第1階層 v6：フラット1段3タブ（開発ルーム ｜ トーク ｜ 相棒）
    const teamTalkCnt = (threads || []).filter((t) => t.type === "dm" || t.type === "group").length;
    const bodyHtml =
      mainSubTab === "rooms"
        ? buildV6RoomsLobbyBodyHtml(threads, allRooms, friends)
        : buildSearchTabHtml(filterMakers(makers), likedMakers, diagType, signalCount);

    container.innerHTML = `
      <div class="enlab-wrap">
        ${buildV6FlatLobbyBarHtml(allRooms.length, teamTalkCnt)}
        ${bodyHtml}
      </div>
    `;

    container.querySelectorAll("[data-v6-lobby]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.getAttribute("data-v6-lobby");
        if (k === "search") { mainSubTab = "search"; }
        else if (k === "talk") { mainSubTab = "rooms"; roomsViewMode = "threads"; }
        else { mainSubTab = "rooms"; roomsViewMode = "timeline"; }
        renderEnlab();
      });
    });
    const rSearchIn = container.querySelector("#v6RoomSearchIn");
    rSearchIn?.addEventListener("input", () => {
      _v6RoomSearchQ = rSearchIn.value || "";
      const pos = rSearchIn.selectionStart || _v6RoomSearchQ.length;
      renderEnlab().then(() => {
        const el2 = document.getElementById("v6RoomSearchIn");
        if (el2) { el2.focus(); try { el2.setSelectionRange(pos, pos); } catch (_e) {} }
      });
    });
    container.querySelector("#v6OpenBpCatalogBtn")?.addEventListener("click", () => openV6BlueprintCatalogModal(null));
    container.querySelector("#v6MoreRoomsBtn")?.addEventListener("click", () => { _v6RoomListLimit += 12; renderEnlab(); });
    container.querySelectorAll("[data-v6-bp]").forEach((btn) => {
      btn.addEventListener("click", () => spawnRoomFromBlueprint(btn.getAttribute("data-v6-bp"), null));
    });
    container.querySelectorAll("[data-enlab-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.getAttribute("data-enlab-tab");
        if (next === "rooms" || next === "search") {
          mainSubTab = next;
          renderEnlab();
        }
      });
    });

    if (mainSubTab === "rooms") {
      container.querySelectorAll("[data-r-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const m = btn.getAttribute("data-r-mode");
          if (["threads", "timeline", "friends"].includes(m)) {
            roomsViewMode = m;
            renderEnlab();
          }
        });
      });

      container.querySelectorAll("[data-r-sort]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const k = btn.getAttribute("data-r-sort");
          if (["updated", "targetDate", "progress"].includes(k)) {
            roomsSortKey = k;
            renderEnlab();
          }
        });
      });

      container.querySelector("#enlabSoloCreateBtn")?.addEventListener("click", () => openCreateDevRoomModal(null));
      container.querySelector("#enlabEmptySoloBtn")?.addEventListener("click", () => openCreateDevRoomModal(null));
      container.querySelector("#enlabGoSearchBtn")?.addEventListener("click", () => {
        mainSubTab = "search";
        renderEnlab();
      });

      container.querySelectorAll("[data-enter-ws]").forEach((el) => {
        el.addEventListener("click", () => {
          const [tId, rId] = String(el.getAttribute("data-enter-ws") || "").split("::");
          if (tId && rId) {
            activeWs = { threadId: tId, roomId: rId };
            wsTab = "room";
            renderEnlab();
          }
        });
      });

      const sendTlReply = async (key) => {
        const safeKey = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(key) : key;
        const inp = container.querySelector(`[data-tl-in="${safeKey}"]`);
        const val = inp?.value || "";
        if (!val.trim()) return;
        const [tId, rId] = key.split("::");
        const res = STORE.updateDevRoom(tId, rId, { newRoomMessage: val });
        if (res.ok) {
          SHELL.showToast("開発ルームへコメントを送信しました");
          await renderEnlab();
        }
      };
      container.querySelectorAll("[data-tl-send]").forEach((btn) => {
        btn.addEventListener("click", () => sendTlReply(btn.getAttribute("data-tl-send")));
      });
      container.querySelectorAll("[data-tl-in]").forEach((inp) => {
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") sendTlReply(inp.getAttribute("data-tl-in"));
        });
      });

      container.querySelectorAll("[data-open-thread]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeThreadId = btn.getAttribute("data-open-thread") || "";
          centerPopOpen = false;
          renderEnlab();
        });
      });

      container.querySelectorAll("[data-friend-talk]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const mid = btn.getAttribute("data-friend-talk");
          const found = makers.find((m) => m.id === mid);
          if (!found) return;
          const res = STORE.startDirectThread(found);
          if (res.ok && res.thread) {
            roomsViewMode = "threads";
            activeThreadId = res.thread.id;
            centerPopOpen = false;
            await renderEnlab();
          }
        });
      });
    }

    if (mainSubTab === "search") {
      const visibleMakers = filterMakers(makers);

      container.querySelectorAll("[data-maker-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          makerMode = btn.getAttribute("data-maker-mode") === "map" ? "map" : "list";
          renderEnlab();
        });
      });
      container.querySelectorAll("[data-map-dist]").forEach((btn) => {
        btn.addEventListener("click", () => {
          mapDistanceKm = Number(btn.getAttribute("data-map-dist") || 0);
          renderEnlab();
        });
      });
      container.querySelector("#enlabToggleMakerFilter")?.addEventListener("click", () => {
        makerFilterOpen = !makerFilterOpen;
        renderEnlab();
      });
      const mqIn = container.querySelector("#enlabMakerQueryIn");
      container.querySelector("#enlabMakerSearchApply")?.addEventListener("click", () => {
        makerQuery = mqIn?.value || "";
        renderEnlab();
      });
      mqIn?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          makerQuery = mqIn.value || "";
          renderEnlab();
        }
      });
      container.querySelectorAll("[data-maker-area]").forEach((btn) => {
        btn.addEventListener("click", () => {
          makerArea = btn.getAttribute("data-maker-area") || "all";
          renderEnlab();
        });
      });
      container.querySelectorAll("[data-maker-role]").forEach((btn) => {
        btn.addEventListener("click", () => {
          makerRole = btn.getAttribute("data-maker-role") || "all";
          renderEnlab();
        });
      });
      container.querySelectorAll("[data-clear-maker]").forEach((btn) => {
        btn.addEventListener("click", () => {
          makerQuery = "";
          makerArea = "all";
          makerRole = "all";
          mapDistanceKm = 0;
          renderEnlab();
        });
      });
      container.querySelectorAll("[data-like-maker]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const res = STORE.toggleMakerLike(btn.getAttribute("data-like-maker"));
          SHELL.showToast(res.active ? "応援を送りました！（ともだちに追加）" : "応援を解除しました");
          renderEnlab();
        });
      });
      container.querySelectorAll("[data-open-maker]").forEach((el) => {
        el.addEventListener("click", () => {
          const found = makers.find((m) => m.id === el.getAttribute("data-open-maker"));
          if (found) openMakerDetailModal(found, likedMakers, diagType, signalCount);
        });
      });

      if (makerMode === "map") {
        await mountCleanMap(container, visibleMakers, likedMakers, diagType, signalCount, myArea);
      }
    }
  
    /* [v5.4-SYNC-STUDIO-CLASS] */ document.body.classList.toggle("is-enlab-studio", Boolean(activeWs));
  }

  function bindLineChatEvents(container, thread, allThreads) {
    const scrollBox = container.querySelector("#enlabLineScroll");
    if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;

    container.querySelector("#enlabLineBackBtn")?.addEventListener("click", () => {
      activeThreadId = "";
      centerPopOpen = false;
      renderEnlab();
    });
    container.querySelector("#enlabLineBurgerBtn")?.addEventListener("click", () => {
      centerPopOpen = true;
      renderEnlab();
    });
    container.querySelector("#enlabCenterPopClose")?.addEventListener("click", () => {
      centerPopOpen = false;
      renderEnlab();
    });
    container.querySelector("#enlabCenterBackdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "enlabCenterBackdrop") {
        centerPopOpen = false;
        renderEnlab();
      }
    });
    container.querySelectorAll("[data-v6-seedpin]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mid = btn.getAttribute("data-v6-seedpin");
        const msg = (thread.messages || []).find((x) => x.id === mid);
        if (msg && STORE.toggleThreadSeedPin) {
          const r = STORE.toggleThreadSeedPin(thread.id, msg);
          SHELL.showToast(r.pinned ? "発言をタネ留めしました（共同開発室の親和図へ引き継げます）" : "タネ留めを外しました");
          renderEnlab();
        }
      });
    });
    container.querySelector("#enlabLineSpawnRoomBtn")?.addEventListener("click", () => openCreateDevRoomModal(thread));
    container.querySelector("#enlabPopNewDevBtn")?.addEventListener("click", () => openCreateDevRoomModal(thread));
    container.querySelector("#enlabPopParentDmBtn")?.addEventListener("click", () => {
      const parentDm = allThreads.find((t) => t.id === thread.parentDmId);
      if (parentDm) openParentDmHistoryModal(parentDm);
    });
    container.querySelectorAll("[data-enter-ws]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [tId, rId] = String(btn.getAttribute("data-enter-ws") || "").split("::");
        if (tId && rId) {
          centerPopOpen = false;
          activeWs = { threadId: tId, roomId: rId };
          wsTab = "room";
          renderEnlab();
        }
      });
    });

    const sendLineMsg = async () => {
      const inp = container.querySelector("#enlabLineInput");
      const val = inp?.value || "";
      if (!val.trim()) return;
      const res = STORE.sendThreadMessage(thread.id, val);
      if (res.ok) await renderEnlab();
    };
    container.querySelector("#enlabLineSendBtn")?.addEventListener("click", sendLineMsg);
    container.querySelector("#enlabLineInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") sendLineMsg();
    });
  }

  function bindWorkspaceEvents(container, thread, room, allThreads, makers) {
    const growth = evaluateRoomGrowth(room);
    const devCount = getActiveDevMembersCount(thread);

    // 共通ヘッダー・ナビ・ボード・公開確認カード
    container.querySelector("#wsHeadLeftBtn")?.addEventListener("click", () => {
      if (wsTab === "room") activeWs = null;
      else wsTab = "room";
      renderEnlab();
    });
    container.querySelector("#wsCloseOverlayBtn")?.addEventListener("click", () => {
      activeWs = null;
      renderEnlab();
    });
    container.querySelector("#wsOuterPreviewBtn")?.addEventListener("click", () => openOuterPreviewModal(thread.id, room));
    container.querySelectorAll("[data-ws-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        wsTab = btn.getAttribute("data-ws-tab") || "room";
        renderEnlab();
      });
    });
    container.querySelectorAll("[data-ws-go]").forEach((btn) => {
      btn.addEventListener("click", () => {
        wsTab = btn.getAttribute("data-ws-go") || "room";
        renderEnlab();
      });
    });
    container.querySelectorAll("[data-open-board]").forEach((btn) => {
      btn.addEventListener("click", () => openBoardDetailModal(thread.id, room.id, btn.getAttribute("data-open-board")));
    });

    // 公開確認カード（ルーム・トーク・詳細のどこからでも即OK／待った！可能）
    container.querySelectorAll("[data-pub-approve]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        STORE.updateDevRoom(thread.id, room.id, { approvePublishId: btn.getAttribute("data-pub-approve") });
        SHELL.showToast("👍 公開に賛成しました！");
        await renderEnlab();
      });
    });
    container.querySelectorAll("[data-pub-veto]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        STORE.updateDevRoom(thread.id, room.id, { vetoPublishId: btn.getAttribute("data-pub-veto") });
        SHELL.showToast("✋ 待った！を入れました（非公開のまま継続）");
        await renderEnlab();
      });
    });

    const licProg = STORE.recordEnlabRdProgress?.(growth.score);
    if (licProg?.license) _liveRdLicense = licProg.license;
    if (licProg?.newlyUnlocked === "master") {
      SHELL.showToast("👑 祝・本格R&Dマスター認定！ホームに刻印され、次の開発から全モードが初期解放されます！");
    }

    // ① ルームタブ
    if (wsTab === "room") {
      container.querySelectorAll("[data-rd-tier]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const nextT = btn.getAttribute("data-rd-tier") || "easy";
          const ok = isRdTierUnlocked(nextT, _liveRdLicense) || growth.score >= (nextT === "hard" ? 45 : 16);
          if (!ok) {
            SHELL.showToast(nextT === "normal" ? "🔒 やさしい項目を進めて16pt以上になると解放されます！" : "🔒 ふつう項目（4つの引き出しや試作比較）で45pt以上になると解放されます！");
            return;
          }
          STORE.updateDevRoom(thread.id, room.id, { rdTier: nextT });
          await renderEnlab();
        });
      });
      container.querySelectorAll("[data-open-sqc]").forEach((btn) => {
        btn.addEventListener("click", () => openStealthQcModal(thread, room, btn.getAttribute("data-open-sqc")));
      });
      const bite = pickBiteQuest(room, growth);
      if (bite) {
        container.querySelectorAll("[data-bite-idx]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const opt = bite.options[Number(btn.getAttribute("data-bite-idx"))];
            if (!opt) return;
            STORE.updateDevRoom(thread.id, room.id, {
              answerBiteQuest: {
                id: bite.id,
                question: bite.question,
                answer: opt.label,
                param: bite.param,
                autoMemo: opt.memo
              }
            });
            SHELL.showToast("✨ ひとくちクエスト完了！育成スコアが上がりました");
            await renderEnlab();
          });
        });
      }

      container.querySelector("#wsAutoReverseCalBtn")?.addEventListener("click", async () => {
        STORE.updateDevRoom(thread.id, room.id, { autoReverseSchedule: true });
        SHELL.showToast("📅 販売目標日から逆算してマイルストーン予定を配置しました！");
        await renderEnlab();
      });
      container.querySelector("#wsCalPrevBtn")?.addEventListener("click", () => {
        wsCalMonth -= 1;
        if (wsCalMonth < 1) { wsCalMonth = 12; wsCalYear -= 1; }
        renderEnlab();
      });
      container.querySelector("#wsCalNextBtn")?.addEventListener("click", () => {
        wsCalMonth += 1;
        if (wsCalMonth > 12) { wsCalMonth = 1; wsCalYear += 1; }
        renderEnlab();
      });
      container.querySelectorAll("[data-cal-date]").forEach((btn) => {
        btn.addEventListener("click", () => {
          wsSelectedDate = btn.getAttribute("data-cal-date") || wsSelectedDate;
          renderEnlab();
        });
      });
      container.querySelector("#wsAddCalEventBtn")?.addEventListener("click", () => openAddCalEventModal(thread.id, room));
      container.querySelector("#wsCalBarBtn")?.addEventListener("click", () => openAddCalEventModal(thread.id, room));
      mountEnlabAiPartnerBar(container.querySelector(".enlab-ws-inner") || container, thread, room);
}

    // ② トークタブ
    if (wsTab === "talk") {
      const feed = container.querySelector("#wsChatFeed");
      if (feed) feed.scrollTop = feed.scrollHeight;

      container.querySelectorAll("[data-pick-msg]").forEach((el) => {
        el.addEventListener("click", () => {
          const found = (room.messages || []).find((m) => m.id === el.getAttribute("data-pick-msg"));
          if (found) openMessageConvertModal(thread.id, room.id, found);
        });
      });
      container.querySelector("#wsQuickMemoBtn")?.addEventListener("click", () => openBoardDetailModal(thread.id, room.id, "decision"));
      container.querySelector("#wsQuickTodoBtn")?.addEventListener("click", () => openAddTodoModal(thread.id, room.id));
      container.querySelector("#wsQuickPollBtn")?.addEventListener("click", () => openAddPollModal(thread.id, room.id));

      const sendRoomMsg = async () => {
        const inp = container.querySelector("#wsRoomMsgIn");
        const val = inp?.value || "";
        if (!val.trim()) return;
        STORE.updateDevRoom(thread.id, room.id, { newRoomMessage: val });
        await renderEnlab();
      };
      container.querySelector("#wsRoomMsgSend")?.addEventListener("click", sendRoomMsg);
      container.querySelector("#wsRoomMsgIn")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") sendRoomMsg();
      });
    }

    // ③ ロードマップタブ（攻略マップ ＆ やること・公開分岐）
    if (wsTab === "roadmap") {
      container.querySelectorAll("[data-rm-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          roadmapSubMode = btn.getAttribute("data-rm-sub") === "tasks" ? "tasks" : "map";
          renderEnlab();
        });
      });
      container.querySelector("#wsRmAddLogBtn")?.addEventListener("click", () => openAddThoughtLogModal(thread.id, room));
      container.querySelectorAll("[data-set-step]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const nextIdx = Number(btn.getAttribute("data-set-step"));
          if (nextIdx >= 4) {
            const gate = checkMidBossGate(room);
            if (!gate.ok) {
              SHELL.showToast(gate.reason);
              openBoardDetailModal(thread.id, room.id, gate.board);
              return;
            }
          }
          STORE.updateDevRoom(thread.id, room.id, { stepIdx: nextIdx });
          SHELL.showToast(`🎉 ${ROADMAP_AREAS[nextIdx]?.name || "次のエリア"} へ進みました！`);
          await renderEnlab();
        });
      });
      container.querySelectorAll("[data-rm-action]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (btn.getAttribute("data-rm-action") === "poll") {
            roadmapSubMode = "tasks";
            renderEnlab();
          }
        });
      });
      container.querySelector("#wsNewTodoBtn")?.addEventListener("click", () => openAddTodoModal(thread.id, room.id));
      container.querySelectorAll("[data-toggle-todo]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { toggleTodoId: btn.getAttribute("data-toggle-todo") });
          await renderEnlab();
        });
      });
      container.querySelector("#wsNewPollBtn")?.addEventListener("click", () => openAddPollModal(thread.id, room.id));
      container.querySelectorAll("[data-vote-poll]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const [pollId, key] = String(btn.getAttribute("data-vote-poll") || "").split("::");
          STORE.updateDevRoom(thread.id, room.id, { votePoll: { pollId, key } });
          SHELL.showToast("投票しました！");
          await renderEnlab();
        });
      });
      container.querySelectorAll("[data-del-poll]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { removePollId: btn.getAttribute("data-del-poll") });
          await renderEnlab();
        });
      });
      container.querySelectorAll("[data-poll-close-pub]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { closePollPublicId: btn.getAttribute("data-poll-close-pub") });
          SHELL.showToast("🔒 ルーム限定へ戻しました");
          await renderEnlab();
        });
      });
      container.querySelectorAll("[data-poll-propose-pub]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const [pid, title] = String(btn.getAttribute("data-poll-propose-pub") || "").split("::");
          STORE.updateDevRoom(thread.id, room.id, {
            proposePublish: {
              targetType: "publicPoll",
              targetId: pid,
              targetLabel: `公開分岐「${title || "多数決"}」を外のみんなにも聞く`
            }
          });
          SHELL.showToast(devCount > 1 ? "📣 トークへ公開確認カードを送りました（過半数OKで反映）" : "🌐 外のみんなへの公開分岐をONにしました！");
          await renderEnlab();
        });
      });
    }

    // ④ アトリエタブ（展示工房・編集スイッチ式・4ボード切替）
    if (wsTab === "atelier") {
      const ib = room.imageBoard || { album: [], cards: [] };
      const mb = room.menuBoard || { items: [] };
      const ps = room.publicShare || { thoughtLogs: [] };

      container.querySelector("#wsToggleAtelierEditBtn")?.addEventListener("click", () => {
        atelierEditMode = !atelierEditMode;
        renderEnlab();
      });
      container.querySelectorAll("[data-at-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const v = btn.getAttribute("data-at-sub");
          if (["image", "menu", "album", "route"].includes(v)) {
            atelierSubTab = v;
            renderEnlab();
          }
        });
      });

      // イメージボード
      container.querySelector("#wsIbEditBasicBtn")?.addEventListener("click", () => openEditImageBoardBasicModal(thread.id, room));
      container.querySelector("#wsIbAddCardBtn")?.addEventListener("click", () => openImageBoardCardModal(thread.id, room.id, null));
      container.querySelector("#wsIbAutoSyncBtn")?.addEventListener("click", async () => {
        const target = room.marketPos?.target || "素材にこだわるお客さん";
        const reason = room.marketPos?.reason || `${room.genre || "一次産業素材"}の旨みを活かした小ロット仕立て`;
        STORE.updateDevRoom(thread.id, room.id, {
          imageBoard: {
            catchcopy: ib.catchcopy || `${room.title} — ${reason.slice(0, 36)}`,
            intro: ib.intro || `${target}に向けて、試作を重ねて仕上げた「${room.title}」。${reason}（※原価・配合秘密は含まれません）`
          }
        });
        SHELL.showToast("✨ ボード情報から紹介文を下書き生成しました");
        await renderEnlab();
      });
      container.querySelectorAll("[data-ibc-vis]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { imageBoard: { toggleCardVisibleId: btn.getAttribute("data-ibc-vis") } });
          SHELL.showToast("紹介パーツの表示/非表示を切り替えました");
          await renderEnlab();
        });
      });
      container.querySelectorAll("[data-ibc-edit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = (ib.cards || []).find((c) => c.id === btn.getAttribute("data-ibc-edit"));
          if (found) openImageBoardCardModal(thread.id, room.id, found);
        });
      });
      container.querySelectorAll("[data-ibc-del]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { imageBoard: { removeCardId: btn.getAttribute("data-ibc-del") } });
          SHELL.showToast("紹介パーツを削除しました");
          await renderEnlab();
        });
      });

      // メニューボード（お品書き）
      container.querySelectorAll("[data-mb-style]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { menuBoard: { style: btn.getAttribute("data-mb-style") } });
          await renderEnlab();
        });
      });
      container.querySelector("#wsMbEditHeadBtn")?.addEventListener("click", () => openEditMenuBoardHeadModal(thread.id, room));
      container.querySelector("#wsMbAddItemBtn")?.addEventListener("click", () => openMenuBoardItemModal(thread.id, room.id, null));
      container.querySelectorAll("[data-mb-vis]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { menuBoard: { toggleItemVisibleId: btn.getAttribute("data-mb-vis") } });
          SHELL.showToast("お品書き品目の表示/非表示を切り替えました");
          await renderEnlab();
        });
      });
      container.querySelectorAll("[data-mb-edit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = (mb.items || []).find((it) => it.id === btn.getAttribute("data-mb-edit"));
          if (found) openMenuBoardItemModal(thread.id, room.id, found);
        });
      });
      container.querySelectorAll("[data-mb-del]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { menuBoard: { removeItemId: btn.getAttribute("data-mb-del") } });
          SHELL.showToast("お品書き品目を削除しました");
          await renderEnlab();
        });
      });

      // 成長アルバム
      container.querySelector("#wsIbAddAlbumBtn")?.addEventListener("click", () => openAddAlbumPhotoModal(thread.id, room));
      container.querySelectorAll("[data-alb-vis]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { imageBoard: { toggleAlbumVisibleId: btn.getAttribute("data-alb-vis") } });
          SHELL.showToast("写真の公開表示を切り替えました");
          await renderEnlab();
        });
      });
      container.querySelectorAll("[data-alb-edit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = (ib.album || []).find((a) => a.id === btn.getAttribute("data-alb-edit"));
          if (found) openEditAlbumItemModal(thread.id, room.id, found);
        });
      });
      container.querySelectorAll("[data-alb-del]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { imageBoard: { removeAlbumId: btn.getAttribute("data-alb-del") } });
          SHELL.showToast("アルバムから写真を削除しました");
          await renderEnlab();
        });
      });

      // 公開ルート＆思考の軌跡（デフォルトOFF・過半数合意ガード）
      container.querySelector("#wsEmergencyUnpubBtn")?.addEventListener("click", async () => {
        STORE.updateDevRoom(thread.id, room.id, { emergencyUnpublish: true });
        SHELL.showToast("✋ 緊急非公開を実行しました（すべての外見えをOFFに戻しました）");
        await renderEnlab();
      });
      container.querySelectorAll("[data-pub-toggle]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const [key, label] = String(btn.getAttribute("data-pub-toggle") || "").split("::");
          if (!key) return;
          if (ps[key]) {
            STORE.updateDevRoom(thread.id, room.id, { publicShare: { [key]: false } });
            SHELL.showToast("🔒 非公開に戻しました");
          } else {
            STORE.updateDevRoom(thread.id, room.id, { proposePublish: { targetType: key, targetLabel: label || key } });
            SHELL.showToast(devCount > 1 ? "📣 トークへ公開確認カードを送りました（過半数OKで反映）" : "🌐 外見えをONにしました！");
          }
          await renderEnlab();
        });
      });
      container.querySelector("#wsAtAddLogBtn")?.addEventListener("click", () => openAddThoughtLogModal(thread.id, room));
      container.querySelectorAll("[data-log-pub]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const [lgId, title] = String(btn.getAttribute("data-log-pub") || "").split("::");
          const found = (ps.thoughtLogs || []).find((x) => x.id === lgId);
          if (!found) return;
          if (found.visible) {
            STORE.updateDevRoom(thread.id, room.id, { publicShare: { toggleThoughtLogVisibleId: lgId } });
            SHELL.showToast("🔒 この思考の軌跡を非公開へ戻しました");
          } else {
            STORE.updateDevRoom(thread.id, room.id, {
              proposePublish: { targetType: "thoughtLog", targetId: lgId, targetLabel: `思考の軌跡「${title || found.title}」を外に見せる` }
            });
            SHELL.showToast(devCount > 1 ? "📣 公開確認カードを送りました（過半数OKで公開）" : "🌐 この思考の軌跡を公開ONにしました！");
          }
          await renderEnlab();
        });
      });
      container.querySelectorAll("[data-log-del]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { publicShare: { removeThoughtLogId: btn.getAttribute("data-log-del") } });
          SHELL.showToast("思考の軌跡を削除しました");
          await renderEnlab();
        });
      });
      container.querySelector("#wsAtOpenPreviewBtn")?.addEventListener("click", () => openOuterPreviewModal(thread.id, room));
    }

    // ⑤ 詳細タブ（設定・開発/見守り切替・同意書一式・2代目引き継ぎ）
    if (wsTab === "detail") {
      container.querySelector("#wsDetailSaveMetaBtn")?.addEventListener("click", async () => {
        STORE.updateDevRoom(thread.id, room.id, {
          title: container.querySelector("#wsDetailTitleIn")?.value || room.title,
          genre: container.querySelector("#wsDetailGenreSel")?.value || room.genre,
          targetDate: container.querySelector("#wsDetailGoalIn")?.value || ""
        });
        SHELL.showToast("ルーム基本設定を保存しました");
        await renderEnlab();
      });
      container.querySelector("#wsDetailAutoRevBtn")?.addEventListener("click", async () => {
        const gd = container.querySelector("#wsDetailGoalIn")?.value || room.targetDate;
        if (!gd) return SHELL.showToast("先に販売目標日を選択してください");
        STORE.updateDevRoom(thread.id, room.id, { targetDate: gd, autoReverseSchedule: true });
        SHELL.showToast("📅 目標日から逆算した予定をカレンダーへ自動配置しました！");
        await renderEnlab();
      });
      /* v6.3: 旧AIバー重複を廃止し、設計タブの3人合同鬼査読＋AIカルテへ一本化 */
      container.querySelector("#wsTogglePublicBtn")?.addEventListener("click", async () => {
        if (room.publicPreview) {
          STORE.updateDevRoom(thread.id, room.id, { publicPreview: false });
          SHELL.showToast("🔒 外見え公開をOFFにしました（マルシェ販売予定からも即非表示）");
        } else {
          const gate = checkMidBossGate(room);
          if (!gate.ok) {
            SHELL.showToast(gate.reason);
            openBoardDetailModal(thread.id, room.id, gate.board);
            return;
          }
          STORE.updateDevRoom(thread.id, room.id, {
            proposePublish: { targetType: "publicPreview", targetLabel: "外見え全体公開（販売予定へ）をONにする" }
          });
          SHELL.showToast(devCount > 1 ? "📣 公開確認カードを送りました（開発メンバー過半数OKでON）" : "🌐 外見え公開をONにしました！");
        }
        await renderEnlab();
      });
      container.querySelector("#wsOpenPreviewFromDetailBtn")?.addEventListener("click", () => openOuterPreviewModal(thread.id, room));
      container.querySelector("#wsDetailEmergencyBtn")?.addEventListener("click", async () => {
        STORE.updateDevRoom(thread.id, room.id, { emergencyUnpublish: true });
        SHELL.showToast("✋ 緊急非公開を実行しました");
        await renderEnlab();
      });

      container.querySelectorAll("[data-toggle-watcher]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const mid = btn.getAttribute("data-toggle-watcher");
          const res = STORE.toggleThreadMemberWatcher(thread.id, mid);
          if (res.ok) {
            SHELL.showToast(res.isWatcher ? "👀 「見守り」へ切り替えました（合意の分母から除外）" : "🛠️ 「開発メンバー」へ切り替えました");
            await renderEnlab();
          } else {
            SHELL.showToast(res.error || "切り替えできませんでした");
          }
        });
      });

      container.querySelector("#wsDetailAgreeUpdate")?.addEventListener("click", async () => {
        const text = container.querySelector("#wsDetailAgreeText")?.value || "";
        STORE.updateDevRoom(thread.id, room.id, { agreementText: text });
        SHELL.showToast("ゆる約束メモを更新しました（版数アップ・再合意待ち）");
        await renderEnlab();
      });
      container.querySelector("#wsDetailAgreeConfirm")?.addEventListener("click", async () => {
        STORE.updateDevRoom(thread.id, room.id, { confirmAgreement: true });
        SHELL.showToast("ゆる約束メモに合意しました！");
        await renderEnlab();
      });

      container.querySelector("#wsToggleProcessOptBtn")?.addEventListener("click", async () => {
        const next = !room.optIn?.processShare;
        STORE.updateDevRoom(thread.id, room.id, { optIn: { processShare: next } });
        SHELL.showToast(next ? "🔬 匿名プロセス共有をONにしました" : "匿名プロセス共有をOFFにしました");
        await renderEnlab();
      });
      container.querySelectorAll("[data-opt-scope]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          STORE.updateDevRoom(thread.id, room.id, { optIn: { toggleStep5Scope: btn.getAttribute("data-opt-scope") } });
          await renderEnlab();
        });
      });
      container.querySelector("#wsOptThirdPartyChk")?.addEventListener("change", async (e) => {
        STORE.updateDevRoom(thread.id, room.id, { optIn: { step5NoThirdPartySecret: Boolean(e.target.checked) } });
        await renderEnlab();
      });
      container.querySelector("#wsOptStep5ConfirmBtn")?.addEventListener("click", async () => {
        if (!(room.optIn?.step5Scopes || []).length) return SHELL.showToast("提供する項目を1つ以上選択してください");
        if (!room.optIn?.step5NoThirdPartySecret) return SHELL.showToast("第三者の秘密情報を含まない確認チェックを入れてください");
        STORE.updateDevRoom(thread.id, room.id, { optIn: { confirmStep5: true } });
        SHELL.showToast("🎓 STEP 5 匿名ナレッジ提供へ合意しました！");
        await renderEnlab();
      });
      container.querySelector("#wsOptStep5RevokeBtn")?.addEventListener("click", async () => {
        STORE.updateDevRoom(thread.id, room.id, { optIn: { revokeStep5: true } });
        SHELL.showToast("合意を取り消しました");
        await renderEnlab();
      });

      container.querySelector("#wsInviteMemberBtn")?.addEventListener("click", () => openPromoteGroupModal(thread, room, makers));
      container.querySelector("#wsOpenParentDmBtn")?.addEventListener("click", () => {
        const parentDm = allThreads.find((t) => t.id === thread.parentDmId);
        if (parentDm) openParentDmHistoryModal(parentDm);
      });
      container.querySelector("#wsCloneNextGenBtn")?.addEventListener("click", () => openCloneNextGenModal(thread.id, room));
      container.querySelector("#wsBackToLineBtn")?.addEventListener("click", () => {
        activeWs = null;
        activeThreadId = thread.id;
        mainSubTab = "rooms";
        renderEnlab();
      });
    }
  
    /* [v5.4-STUDIO-POST-BIND] */ applyV50StudioWorkspace(container, thread, room, growth);
  }

  // A案再タップ：トーク・開発室を開いていれば一覧へ戻り、一覧最上部なら トークルーム ⇄ ご縁さがし を切替
  if (typeof SHELL.registerSubTabCycler === "function") {
    SHELL.registerSubTabCycler("enlab", () => {
      if (activeWs || activeThreadId) {
        activeWs = null;
        activeThreadId = "";
        centerPopOpen = false;
      } else {
        mainSubTab = mainSubTab === "rooms" ? "search" : "rooms";
      }
      renderEnlab();
    });
  }

  SHELL.registerBackHandler?.(
    "enlab",
    () => {
      if (centerPopOpen) { centerPopOpen = false; renderEnlab(); return true; }
      if (activeWs) {
        if (wsTab !== "room") { wsTab = "room"; renderEnlab(); return true; }
        activeWs = null; renderEnlab(); return true;
      }
      if (activeThreadId) { activeThreadId = ""; renderEnlab(); return true; }
      return false;
    },
    () => Boolean(centerPopOpen || activeWs || (mainSubTab === "rooms" && activeThreadId))
  );

  window.addEventListener("enjoy:navigate", async (e) => {
    if (e.detail?.tab !== "enlab") return;
    activeWs = null; activeThreadId = ""; centerPopOpen = false;
    if (e.detail.subTab === "search") { mainSubTab = "search"; await renderEnlab(); }
    else if (e.detail.subTab === "rooms") {
      mainSubTab = "rooms";
      if (e.detail.roomsMode) roomsViewMode = e.detail.roomsMode;
      await renderEnlab();
    }
    if (e.detail.action === "soloCreate") { openCreateDevRoomModal(null); }
  });

  SHELL.registerViewRenderer("enlab", renderEnlab);


  // [v5.3-ENLAB-NAVIGATE-SMART] ホーム紋章・外部導線から開発ルーム一覧またはスタジオへ直行
  window.addEventListener("enjoy:navigate", async (e) => {
    const d = e.detail || {};
    if (d.tab !== "enlab") return;
    activeWs = null;
    try { if (typeof mainSubTab !== "undefined") mainSubTab = d.subTab || "rooms"; } catch (_e) {}
    await renderEnlab();
    const root = document.getElementById("view-enlab");
    if (!root) return;
    // サブタブボタンが別変数管理の場合でも確実に『開発ルーム』タブをアクティブ化
    const roomsTabBtn = Array.from(root.querySelectorAll("button")).find((b) => /開発ルーム/.test(b.textContent || ""));
    if (roomsTabBtn && !roomsTabBtn.classList.contains("active") && !roomsTabBtn.classList.contains("is-active")) {
      roomsTabBtn.click();
      await new Promise((r) => setTimeout(r, 60));
    }
    if (d.enterStudio) {
      const enterBtn = Array.from(root.querySelectorAll("button")).find((b) => {
        const t = (b.textContent || "").trim();
        if (/^(トーク|開発ルーム|ともだち|新規開発|相棒)/.test(t)) return false;
        return /開発室|開く|入室/.test(t) || Array.from(b.attributes).some((a) => /room|ws/i.test(a.name));
      });
      if (enterBtn) enterBtn.click();
    }
  });

})();