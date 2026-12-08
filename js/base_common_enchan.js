/* =========================================================
   EN•joy Base Common Enchan Engine (js/base_common_enchan.js)
   ・1日3スロット（朝・昼・夜）でランダムな1タブへおでかけ＋巣＆カード3枚目に置き手紙
   ・置き手紙に書かれた指定タブを開いた時だけ、下タブの上をトコトコ＆端から「ちらっ…」
   ・捕まえて巣へ帰還している間は、ホーム3枚目カード内を60fpsおもち物理でトコトコ歩行
   ・右上ひょっこりエンちゃん通知（入力中・モーダル表示中は自動保留）
   ・全データは window.ENJOY_STORE 経由のみ（localStorage直書きゼロ・本番汚染ゼロ）
   ========================================================= */

(function () {
  "use strict";

  const SEC = window.ENJOY_SECURITY;
  const STORE = window.ENJOY_STORE;
  const SHELL = window.ENJOY_SHELL;

  if (!SEC || !STORE || !SHELL) return;

  const TAB_LABELS = Object.freeze({
    community: "みんな",
    enlab: "enLAB",
    season: "食の知恵袋",
    marche: "マルシェ"
  });

  const ROAM_TABS = Object.freeze(["community", "enlab", "season", "marche"]);

  const MODE_LABELS = Object.freeze({
    lively:    { name: "にぎやか", sub: "お散歩＋巣", desc: "1日3回お散歩・ひょっこり通知＋名刺3枚目の巣（標準）" },
    nest_only: { name: "ひかえめ", sub: "巣だけ表示", desc: "作業中のお散歩・ひょっこりOFF・名刺3枚目の巣だけ会える" },
    simple:    { name: "シンプル", sub: "キャラOFF",  desc: "動きや通知を停止して静かに表示します" }
  });

  const TAB_QUOTES = Object.freeze({
    community: [
      "あ、みつかっちゃった！すてきなご縁ないかな〜ってお散歩してたよ",
      "みんなのつぶやき、あったかくて好きだな〜。そろそろ巣に帰ろうっと！"
    ],
    enlab: [
      "わっ！ラボの会議をのぞき見してたのバレちゃった",
      "ワクワクする企みの匂いがしたんだよ〜！巣で待ってるね！"
    ],
    season: [
      "旬のおいしいもの調べてたら夢中になっちゃった",
      "おなかすいてきちゃったな〜。巣に帰ってひと休みするね！"
    ],
    marche: [
      "マルシェの甘〜い匂いに釣られてきちゃった",
      "巣立ちした商品、キラキラしてたよ！おうちに帰ろうっと"
    ]
  });

  const IDLE_ROAM_LINES = Object.freeze([
    "とことこ…",
    "いいことあるかな？",
    "きょろきょろ…",
    "ぽかぽかだね〜",
    "だれかいるかな？"
  ]);

  const ITEM_LAYERS = Object.freeze({
    none: { label: "なし（そのまま）", desc: "すっぴんエンちゃん", svg: "" },
    leaf: {
      label: "わかば",
      desc: "頭のうえに小さな若葉",
      svg: `<g class="en-item-head">
              <path d="M60 20 Q60 11 54 8" fill="none" stroke="#4d7c0f" stroke-width="2.4" stroke-linecap="round"/>
              <path d="M54 8 C47 6 44 12 49 15 C53 17 57 14 57 11 Z" fill="#84cc16" stroke="#3f6212" stroke-width="1.6"/>
              <path d="M60 14 C65 7 73 9 71 15 C69 19 63 18 60 15 Z" fill="#65a30d" stroke="#3f6212" stroke-width="1.6"/>
            </g>`
    },
    tomato: {
      label: "ミニトマト",
      desc: "そばに完熟ミニトマト",
      svg: `<g class="en-item-side">
              <circle cx="93" cy="91" r="9.5" fill="#ef4444" stroke="#4b3629" stroke-width="2.2"/>
              <circle cx="90" cy="87.5" r="2.2" fill="#ffffff" opacity="0.65"/>
              <path d="M93 81 L90 78 M93 81 L96 78 M93 81 L93 76.5" stroke="#15803d" stroke-width="2" stroke-linecap="round"/>
            </g>`
    },
    flower: {
      label: "ちいさなお花",
      desc: "頭のそばに黄色い小花",
      svg: `<g class="en-item-head" transform="translate(80,26)">
              <circle cx="0" cy="-6" r="4.2" fill="#fde047" stroke="#4b3629" stroke-width="1.5"/>
              <circle cx="5.7" cy="-1.8" r="4.2" fill="#fde047" stroke="#4b3629" stroke-width="1.5"/>
              <circle cx="3.5" cy="4.8" r="4.2" fill="#fde047" stroke="#4b3629" stroke-width="1.5"/>
              <circle cx="-3.5" cy="4.8" r="4.2" fill="#fde047" stroke="#4b3629" stroke-width="1.5"/>
              <circle cx="-5.7" cy="-1.8" r="4.2" fill="#fde047" stroke="#4b3629" stroke-width="1.5"/>
              <circle cx="0" cy="0" r="3.4" fill="#f97316"/>
            </g>`
    }
  });

  const EC_SVG = Object.freeze({
    check:   `<path d="M20 6 9 17l-5-5"/>`,
    book:    `<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>`,
    sparkle: `<path d="M12 3l1.8 4.8L18.5 9.5l-4.7 1.7L12 16l-1.8-4.8L5.5 9.5l4.7-1.7L12 3z"/>`,
    chevL:   `<path d="m15 18-6-6 6-6"/>`,
    chevR:   `<path d="m9 18 6-6-6-6"/>`,
    compass: `<circle cx="12" cy="12" r="9"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/>`,
    heart:   `<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.3l7.8-7.8 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>`,
    users:   `<circle cx="9" cy="8" r="3.5"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a4.5 4.5 0 0 1 5 4.5"/>`,
    lab:     `<path d="M9 3h6M10 3v6.5L5.2 18.2A2 2 0 0 0 7 21h10a2 2 0 0 0 1.8-2.8L14 9.5V3"/><path d="M8.5 14h7"/>`,
    x:       `<path d="M18 6 6 18M6 6l12 12"/>`,
    moon:    `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>`
  });

  const GUIDE_SLIDES = Object.freeze([
    {
      step: "STEP 1 / 3",
      mood: "walk",
      title: "まずは「みんな」で仲間と出会おう",
      desc: "地域のマップや検索から相棒を探せるよ。エンちゃんも1日3回どこかをお散歩してるから見つけてね！",
      points: [
        "気になる相手に「応援」「保存」「縁を繋ぐ」で合図",
        "お互いの合意でマッチ成立・専用ルームが開設",
        "みんなのつぶやきから企画のタネを発見"
      ]
    },
    {
      step: "STEP 2 / 3",
      mood: "normal",
      title: "非公開「enLAB」で安心して試作",
      desc: "マッチした仲間だけの安全な開発ルームで、原価・試作・食品表示まで一緒に形にしていけるよ。",
      points: [
        "トーク・原価・ゆる約束メモは参加者だけの秘密保護",
        "食品表示チェックやボードで抜け漏れゼロ",
        "進行中プロジェクトはエンちゃんの巣にたまごとして並ぶよ"
      ]
    },
    {
      step: "STEP 3 / 3",
      mood: "happy",
      title: "完成したら「マルシェ」へ巣立ち！",
      desc: "名刺の3枚目がエンちゃんの「巣」だよ。毎日の2択投票やスタンプもホームから1タップで楽しめるよ！",
      points: [
        "巣立ち公開するとたまごが孵化してマルシェへ",
        "ご近所レスキュー便や関西の週末マルシェもチェック",
        "50:50応援シェアでつくり手と応援者が一緒にハッピー"
      ]
    }
  ]);

  function ecSvg(name, cls = "") {
    return `<svg class="en-ec-svg ${cls}" viewBox="0 0 24 24" aria-hidden="true">${EC_SVG[name] || ""}</svg>`;
  }

  function normalizeItemKey(raw) {
    if (raw === "sprout") return "leaf";
    return ITEM_LAYERS[raw] ? raw : "none";
  }

  function getDisplayMode() {
    const mode = STORE.getPreferences?.().enchan || "lively";
    return MODE_LABELS[mode] ? mode : "lively";
  }

  function getEnchanStateSafe() {
    if (typeof STORE.getEnchanState === "function") return STORE.getEnchanState();
    return {
      name: "マイ・エンちゃん",
      bondLv: 1,
      bondExpPct: 0,
      affectionRank: 1,
      affectionPct: 0,
      walksDone: 0,
      walksMax: 3,
      sleeping: false,
      accessory: "none",
      nestLabel: "Lv1〜2：あたたかい小枝の巣",
      moodText: "巣でのんびり中",
      labEggs: [],
      visitors: []
    };
  }

  function computeNestTier(bondLv) {
    const lv = Number(bondLv || 1);
    if (lv >= 8) return { tier: 4, label: "Lv8〜：古民家縁側テラス「en.」" };
    if (lv >= 5) return { tier: 3, label: "Lv5〜7：木組みシェルフ付きの巣" };
    if (lv >= 3) return { tier: 2, label: "Lv3〜4：わかばとお花の巣" };
    return { tier: 1, label: "Lv1〜2：あたたかい小枝の巣" };
  }

  // ---------------------------------------------------------
  // 0. 1日3スロット（朝・昼・夜）のおでかけスケジュール管理
  //    ※未許可localStorageは増やさず、日付ベースの決定論割当＋メモリ管理
  // ---------------------------------------------------------
  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function currentSlotKey() {
    const h = new Date().getHours();
    return h < 11 ? "morning" : h < 17 ? "noon" : "night";
  }

  function createDaySchedule(ymd) {
    // 日付ごとに4タブを安定シャッフル（同じ日にリロードしても行先がブレない）
    let seed = 0;
    for (let i = 0; i < ymd.length; i += 1) seed = (seed * 31 + ymd.charCodeAt(i)) % 9973;
    const pool = [...ROAM_TABS];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const j = seed % (i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return {
      date: ymd,
      slots: {
        morning: { tab: pool[0], returned: false },
        noon:    { tab: pool[1], returned: false },
        night:   { tab: pool[2], returned: false }
      },
      manualOutTab: ""
    };
  }

  let daySchedule = createDaySchedule(todayKey());

  function ensureTodaySchedule() {
    const today = todayKey();
    if (daySchedule.date !== today) {
      daySchedule = createDaySchedule(today);
    }
    return daySchedule;
  }

  // 今おでかけ中の「特定の1タブ」を返す（巣にいる時は ""）
  function getActiveRoamTab() {
    if (getDisplayMode() !== "lively") return "";
    const sched = ensureTodaySchedule();
    if (sched.manualOutTab) return sched.manualOutTab;
    const en = getEnchanStateSafe();
    if (Number(en.walksDone || 0) >= Number(en.walksMax || 3)) return "";
    const slot = sched.slots[currentSlotKey()];
    return slot && !slot.returned ? slot.tab : "";
  }

  function markReturnedToNest() {
    const sched = ensureTodaySchedule();
    if (sched.manualOutTab) {
      sched.manualOutTab = "";
    } else if (sched.slots[currentSlotKey()]) {
      sched.slots[currentSlotKey()].returned = true;
    }
    return typeof STORE.updateEnchanAction === "function"
      ? STORE.updateEnchanAction("walk")
      : getEnchanStateSafe();
  }

  // ---------------------------------------------------------
  // 1. 生きた透過SVGエンちゃん（旧 patch_enchan.js v5 そのまま）
  // ---------------------------------------------------------
  function buildLiveEnchanHtml({ mood = "normal", dir = "right", item = null, size = "100%", tint = "" } = {}) {
    const curAcc = item !== null ? normalizeItemKey(item) : normalizeItemKey(getEnchanStateSafe().accessory);
    const itemSvg = ITEM_LAYERS[curAcc]?.svg || "";
    const shadeColor = tint || "#f4ead9";
    const safeMood = ["normal", "walk", "happy", "angry", "sad", "sleep", "surprise"].includes(mood) ? mood : "normal";
    const safeDir = dir === "left" ? "left" : "right";

    return `
      <div class="en-live-enchan" data-mood="${safeMood}" data-dir="${safeDir}" style="width:${size};height:${size};">
        <svg class="en-char-svg" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <ellipse cx="60" cy="108" rx="31" ry="5.5" fill="rgba(45, 32, 22, 0.14)"/>
          <g class="en-char-body-rig">
            <g class="en-char-foot-l"><path d="M38 100 C37 104 40 107 43 105 C45 108 49 107 49 103 C51 105 53 103 51 99 Z" fill="#5c5652" stroke="#3c3531" stroke-width="2" stroke-linejoin="round"/></g>
            <g class="en-char-foot-r"><path d="M69 99 C67 103 69 105 71 103 C71 107 75 108 77 105 C80 107 83 104 82 100 Z" fill="#5c5652" stroke="#3c3531" stroke-width="2" stroke-linejoin="round"/></g>
            <path d="M60 20 C79 20 91 34 94 52 C99 63 102 74 99 86 C96 97 82 103 60 103 C38 103 24 97 21 86 C18 74 21 63 26 52 C29 34 41 20 60 20 Z" fill="#ffffff"/>
            <path d="M93 52 C98 63 101 74 98 86 C95 96 81 102 60 102 C43 102 31 98 25 91 C34 96 47 97 62 96 C82 95 92 84 91 64 Z" fill="${shadeColor}" opacity="0.9"/>
            <path d="M60 20 C79 20 91 34 94 52 C99 63 102 74 99 86 C96 97 82 103 60 103 C38 103 24 97 21 86 C18 74 21 63 26 52 C29 34 41 20 60 20 Z" fill="none" stroke="#4b3629" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
            <path class="en-char-n-mark" d="M52.5 89 L52.5 76.5 C52.5 71 65.5 71 65.5 77.5 L65.5 89" fill="none" stroke="#c7a783" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>

            <g class="en-face-set en-face-normal">
              <ellipse cx="38.5" cy="56.5" rx="5" ry="2.3" fill="#f3a6a6" opacity="0.78"/><ellipse cx="81.5" cy="56.5" rx="5" ry="2.3" fill="#f3a6a6" opacity="0.78"/>
              <g class="en-char-eyes-norm"><circle cx="46.5" cy="50.5" r="3.4" fill="#3a291f"/><circle cx="45.4" cy="49.3" r="1.1" fill="#ffffff"/><circle cx="73.5" cy="50.5" r="3.4" fill="#3a291f"/><circle cx="72.4" cy="49.3" r="1.1" fill="#ffffff"/></g>
              <path d="M54.5 52 Q60 47.5 65.5 52 Q60 59.5 54.5 52 Z" fill="#474442" stroke="#332e2b" stroke-width="1.3" stroke-linejoin="round"/>
            </g>
            <g class="en-face-set en-face-happy">
              <ellipse cx="37.5" cy="56.5" rx="6" ry="2.9" fill="#f48b94" opacity="0.88"/><ellipse cx="82.5" cy="56.5" rx="6" ry="2.9" fill="#f48b94" opacity="0.88"/>
              <path d="M41.5 51.5 Q46.5 45.5 51.5 51.5" fill="none" stroke="#3a291f" stroke-width="2.8" stroke-linecap="round"/>
              <path d="M68.5 51.5 Q73.5 45.5 78.5 51.5" fill="none" stroke="#3a291f" stroke-width="2.8" stroke-linecap="round"/>
              <path d="M54.5 52 Q60 47.5 65.5 52 Q60 61.5 54.5 52 Z" fill="#474442" stroke="#332e2b" stroke-width="1.3"/><path d="M57 54.5 Q60 58 63 54.5" fill="#f28482"/>
            </g>
            <g class="en-face-set en-face-angry">
              <ellipse cx="38" cy="57" rx="5.5" ry="2.6" fill="#f87171" opacity="0.8"/><ellipse cx="82" cy="57" rx="5.5" ry="2.6" fill="#f87171" opacity="0.8"/>
              <circle cx="46.5" cy="51.5" r="3.2" fill="#3a291f"/><circle cx="73.5" cy="51.5" r="3.2" fill="#3a291f"/>
              <path d="M42.5 45.5 L50.5 48.5 M77.5 45.5 L69.5 48.5" stroke="#3a291f" stroke-width="2.5" stroke-linecap="round"/>
              <path d="M55.5 53 Q60 49.5 64.5 53 Q60 57.5 55.5 53 Z" fill="#474442"/>
            </g>
            <g class="en-face-set en-face-sad">
              <ellipse cx="39" cy="58" rx="4.5" ry="2" fill="#f3a6a6" opacity="0.5"/><ellipse cx="81" cy="58" rx="4.5" ry="2" fill="#f3a6a6" opacity="0.5"/>
              <circle cx="46.5" cy="53" r="3.1" fill="#3a291f"/><circle cx="73.5" cy="53" r="3.1" fill="#3a291f"/>
              <path d="M42 48.5 L49.5 46.5 M78 48.5 L70.5 46.5" stroke="#3a291f" stroke-width="2.1" stroke-linecap="round"/>
              <path d="M55.5 55 Q60 52 64.5 55 Q60 58.5 55.5 55 Z" fill="#474442"/>
            </g>
            <g class="en-face-set en-face-sleep">
              <ellipse cx="38.5" cy="57" rx="5.2" ry="2.4" fill="#f3a6a6" opacity="0.72"/><ellipse cx="81.5" cy="57" rx="5.2" ry="2.4" fill="#f3a6a6" opacity="0.72"/>
              <path d="M42 51.5 Q46.5 55.5 51 51.5" fill="none" stroke="#3a291f" stroke-width="2.5" stroke-linecap="round"/>
              <path d="M69 51.5 Q73.5 55.5 78 51.5" fill="none" stroke="#3a291f" stroke-width="2.5" stroke-linecap="round"/>
              <path d="M55.5 53.5 Q60 50.5 64.5 53.5 Q60 58 55.5 53.5 Z" fill="#474442"/>
            </g>
            <g class="en-face-set en-face-surprise">
              <ellipse cx="38.5" cy="56.5" rx="5" ry="2.3" fill="#f3a6a6" opacity="0.82"/><ellipse cx="81.5" cy="56.5" rx="5" ry="2.3" fill="#f3a6a6" opacity="0.82"/>
              <circle cx="46.5" cy="49.5" r="4" fill="#3a291f"/><circle cx="45.2" cy="48.2" r="1.4" fill="#ffffff"/>
              <circle cx="73.5" cy="49.5" r="4" fill="#3a291f"/><circle cx="72.2" cy="48.2" r="1.4" fill="#ffffff"/>
              <circle cx="60" cy="54" r="3.4" fill="#474442"/>
            </g>

            <g class="en-char-item-layer">${itemSvg}</g>
          </g>

          <g class="en-fx-layer">
            <g class="en-fx-group en-fx-happy">
              <path d="M21 25 L23 20 L25 25 L30 27 L25 29 L23 34 L21 29 L16 27 Z" fill="#f59e0b"/>
              <path d="M97 22 L98.5 18.5 L100 22 L103.5 23.5 L100 25 L98.5 28.5 L97 25 L93.5 23.5 Z" fill="#f97316"/>
              <path d="M101 40 V29 L109 27 V36" fill="none" stroke="#ec4899" stroke-width="2.2" stroke-linecap="round"/>
              <circle cx="99" cy="40.5" r="2.6" fill="#ec4899"/><circle cx="107" cy="36.5" r="2.6" fill="#ec4899"/>
            </g>
            <g class="en-fx-group en-fx-angry"><path d="M89 19 Q92 24 87 26 M98 19 Q95 24 100 26 M88 30 Q92 27 91 33 M99 30 Q95 27 96 33" fill="none" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round"/></g>
            <g class="en-fx-group en-fx-sad"><path d="M92 33 C92 33 96 39 96 42 A4 4 0 0 1 88 42 C88 39 92 33 92 33 Z" fill="#60a5fa"/></g>
            <g class="en-fx-group en-fx-sleep"><text class="en-fx-sleep-1" x="85" y="34" font-size="13" font-weight="900" fill="#64748b">z</text><text class="en-fx-sleep-2" x="95" y="24" font-size="16" font-weight="900" fill="#94a3b8">Z</text></g>
            <g class="en-fx-group en-fx-surprise"><path d="M60 4 L60 13" stroke="#f97316" stroke-width="3.6" stroke-linecap="round"/><circle cx="60" cy="17.5" r="2" fill="#f97316"/></g>
          </g>
        </svg>
      </div>
    `;
  }

  function buildEnchanSvg(opts = {}) {
    const sizePx = `${Number(opts.size || 52)}px`;
    const mood = opts.mood || (opts.sleeping ? "sleep" : "normal");
    return buildLiveEnchanHtml({
      mood,
      dir: opts.dir || "right",
      item: opts.accessory ?? null,
      size: sizePx,
      tint: opts.tint || ""
    });
  }

  function buildTwigNestSvg(cls = "en-nest-twig-svg") {
    return `
      <svg class="${cls}" viewBox="0 0 140 34" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <ellipse cx="70" cy="22" rx="56" ry="10" fill="#a16207" opacity="0.25"/>
        <path d="M16 14 Q70 34 124 14 Q118 29 70 31 Q22 29 16 14 Z" fill="#b07d4f" stroke="#6d4728" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M22 18 Q54 27 88 21 M36 25 Q72 30 112 20 M12 16 Q32 24 54 24 M90 25 Q114 23 129 15" fill="none" stroke="#6d4728" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M28 14 Q70 25 112 14" fill="none" stroke="#d4a373" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `;
  }

  function buildEggSvg(pct = 25, color = "#f97316") {
    const p = Number(pct || 0);
    const cracked = p >= 55;
    return `
      <svg class="en-egg-svg ${p >= 25 ? "is-wobble" : ""}" width="38" height="40" viewBox="0 0 44 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <ellipse cx="22" cy="43" rx="13" ry="3.5" fill="rgba(45,32,22,0.16)"/>
        <path d="M22 4 C33 4 38 20 38 30 C38 39 31 43 22 43 C13 43 6 39 6 30 C6 20 11 4 22 4 Z" fill="#fffdf8" stroke="#4b3629" stroke-width="2.4"/>
        <circle cx="15" cy="22" r="3" fill="${color}" opacity="0.35"/>
        <circle cx="29" cy="29" r="3.6" fill="${color}" opacity="0.35"/>
        ${cracked ? `<path d="M14 19 L19 23 L23 18 L28 24 L32 21" fill="none" stroke="#4b3629" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>` : ""}
      </svg>
    `;
  }

  // ---------------------------------------------------------
  // 2. 3枚目カード内制御
  //    ・おでかけ中：置き手紙（「〇〇」を見に行ってるよ〜！）→ タップでそのタブへ直行
  //    ・巣にいる時：カード内を60fpsおもち物理でトコトコ歩行＆時々小枝の巣で居眠り
  // ---------------------------------------------------------
  let cardWalkTimer = null;
  let cardArriveTimer = null;
  let cardBubbleTimer = null;
  let cardTapMoodTimer = null;

  function stopCardWalker() {
    if (cardWalkTimer) { clearInterval(cardWalkTimer); cardWalkTimer = null; }
    if (cardArriveTimer) { clearTimeout(cardArriveTimer); cardArriveTimer = null; }
    if (cardBubbleTimer) { clearTimeout(cardBubbleTimer); cardBubbleTimer = null; }
    if (cardTapMoodTimer) { clearTimeout(cardTapMoodTimer); cardTapMoodTimer = null; }
  }

  function startCardWalker(stageEl, enData) {
    stopCardWalker();
    if (!stageEl) return;

    const actor = stageEl.querySelector("[data-enchan-walker]");
    const bubble = stageEl.querySelector("[data-enchan-bubble]");
    stageEl.querySelector(".hero-enchan-out-note")?.remove();
    if (!actor) return;

    // おでかけ中なら、カード3枚目の中を「置き手紙」表示にしてエンちゃんを留守にする
    const roamTab = getActiveRoamTab();
    if (roamTab) {
      actor.hidden = true;
      actor.innerHTML = "";
      const note = document.createElement("button");
      note.type = "button";
      note.className = "hero-enchan-out-note";
      note.innerHTML = `
        <strong>おでかけ置き手紙：</strong>
        <span>「${SEC.escapeHtml(TAB_LABELS[roamTab] || roamTab)}」を見に行ってるよ〜！（タップでさがす）</span>
      `;
      note.addEventListener("click", (e) => {
        e.stopPropagation();
        SHELL.switchTab(roamTab);
      });
      stageEl.appendChild(note);
      return;
    }

    actor.hidden = false;
    const mode = getDisplayMode();
    const acc = normalizeItemKey(enData?.accessory || getEnchanStateSafe().accessory);

    const mountLive = (mood, dir) => {
      actor.innerHTML = buildLiveEnchanHtml({ mood, dir, item: acc, size: "52px" });
    };

    const setMoodDir = (mood, dir) => {
      const live = actor.querySelector(".en-live-enchan");
      if (!live) {
        mountLive(mood, dir);
        return;
      }
      if (mood) live.setAttribute("data-mood", mood);
      if (dir) live.setAttribute("data-dir", dir);
    };

    const sayInCard = (text, holdMs = 1900) => {
      if (!bubble) return;
      bubble.textContent = text;
      bubble.classList.add("is-show");
      clearTimeout(cardBubbleTimer);
      cardBubbleTimer = setTimeout(() => bubble.classList.remove("is-show"), holdMs);
    };

    if (mode === "simple") {
      actor.style.left = "12%";
      mountLive("normal", "right");
      return;
    }

    let posPct = enData?.sleeping ? 12 : 46;
    let sleepingNow = Boolean(enData?.sleeping);
    actor.style.left = `${posPct}%`;
    mountLive(sleepingNow ? "sleep" : "normal", "right");

    actor.addEventListener("click", (e) => {
      e.stopPropagation();
      sleepingNow = false;
      clearTimeout(cardArriveTimer);
      clearTimeout(cardTapMoodTimer);
      setMoodDir("happy", "right");
      const lines = ["わーい なでてくれた！", "ぽよん いいご縁あるよ", "いっしょに進めよ〜", "えへへ、うれしいな"];
      sayInCard(lines[Math.floor(Math.random() * lines.length)], 2000);
      cardTapMoodTimer = setTimeout(() => {
        if (document.body.contains(actor)) setMoodDir("normal");
      }, 1700);
    });

    cardWalkTimer = setInterval(() => {
      if (!document.body.contains(stageEl)) {
        stopCardWalker();
        return;
      }
      clearTimeout(cardArriveTimer);

      if (!sleepingNow && Math.random() < 0.26) {
        const dir = posPct > 12 ? "left" : "right";
        posPct = 12;
        sleepingNow = true;
        setMoodDir("walk", dir);
        actor.style.left = "12%";
        cardArriveTimer = setTimeout(() => {
          if (document.body.contains(actor)) setMoodDir("sleep", "right");
        }, 1850);
        return;
      }

      const nextPct = Math.round(22 + Math.random() * 60);
      const dir = nextPct < posPct ? "left" : "right";
      posPct = nextPct;
      sleepingNow = false;
      setMoodDir("walk", dir);
      actor.style.left = `${posPct}%`;

      if (Math.random() < 0.3) {
        sayInCard(IDLE_ROAM_LINES[Math.floor(Math.random() * IDLE_ROAM_LINES.length)], 1600);
      }

      cardArriveTimer = setTimeout(() => {
        if (document.body.contains(actor)) setMoodDir("normal");
      }, 1850);
    }, 3100);
  }

  // ---------------------------------------------------------
  // 3. 指定タブ限定：下タブの上をトコトコお散歩＆端から「ちらっ…」
  // ---------------------------------------------------------
  let roamTimer = null;
  let roamBubbleTimer = null;
  let roamCaught = false;
  let roamX = 40;

  function getCurrentMainTab() {
    const activeSec = document.querySelector("#appMain .view-section.active");
    return activeSec ? activeSec.id.replace("view-", "") : "home";
  }

  function clearRoamTimers() {
    if (roamTimer) { clearTimeout(roamTimer); roamTimer = null; }
    if (roamBubbleTimer) { clearTimeout(roamBubbleTimer); roamBubbleTimer = null; }
  }

  function removeRoamActor() {
    clearRoamTimers();
    document.getElementById("en-roam-layer")?.remove();
  }

  function syncRoamForCurrentTab() {
    const roamTab = getActiveRoamTab();
    const curTab = getCurrentMainTab();

    // 置き手紙に書かれた「その1タブ」にいる時だけ出現
    if (!roamTab || curTab !== roamTab) {
      removeRoamActor();
      return;
    }
    if (document.getElementById("enRoamActor")) return;

    roamCaught = false;
    const layer = document.createElement("div");
    layer.id = "en-roam-layer";
    const maxW = Math.max(120, window.innerWidth - 88);
    roamX = Math.round(24 + Math.random() * Math.max(20, maxW - 40));
    const initDir = roamX > maxW / 2 ? "left" : "right";

    layer.innerHTML = `
      <div class="en-roam-actor" id="enRoamActor" style="left:${roamX}px;" title="エンちゃんを見つけた！タップしてみて">
        <div class="en-roam-bubble" id="enRoamBubble"></div>
        ${buildLiveEnchanHtml({ mood: "normal", dir: initDir, size: "68px" })}
      </div>
    `;
    document.body.appendChild(layer);

    const actor = layer.querySelector("#enRoamActor");
    const bubble = layer.querySelector("#enRoamBubble");
    const liveEl = actor.querySelector(".en-live-enchan");

    const say = (text, holdMs = 2600) => {
      clearTimeout(roamBubbleTimer);
      bubble.textContent = text;
      actor.classList.add("has-bubble");
      if (holdMs > 0) {
        roamBubbleTimer = setTimeout(() => actor.classList.remove("has-bubble"), holdMs);
      }
    };

    const nextWanderStep = () => {
      if (roamCaught || !document.body.contains(actor)) return;
      const roll = Math.random();
      const boundW = Math.max(120, window.innerWidth - 84);

      if (roll < 0.62) {
        const targetX = Math.round(16 + Math.random() * Math.max(20, boundW - 20));
        const durSec = Math.max(1.2, Math.min(3.8, Math.abs(targetX - roamX) / 68));
        actor.classList.remove("is-peeking");
        actor.style.transform = "";
        actor.style.transition = `left ${durSec.toFixed(2)}s linear`;
        liveEl.setAttribute("data-dir", targetX >= roamX ? "right" : "left");
        liveEl.setAttribute("data-mood", "walk");
        roamX = targetX;
        actor.style.left = `${roamX}px`;
        if (Math.random() < 0.38) {
          say(IDLE_ROAM_LINES[Math.floor(Math.random() * IDLE_ROAM_LINES.length)], 1800);
        }
        roamTimer = setTimeout(() => {
          if (roamCaught) return;
          liveEl.setAttribute("data-mood", "normal");
          roamTimer = setTimeout(nextWanderStep, 1100 + Math.random() * 1400);
        }, durSec * 1000 + 80);
      } else if (roll < 0.84) {
        const goRightEdge = Math.random() < 0.5;
        actor.classList.add("is-peeking");
        roamX = goRightEdge ? window.innerWidth - 42 : -22;
        liveEl.setAttribute("data-dir", goRightEdge ? "left" : "right");
        liveEl.setAttribute("data-mood", "normal");
        actor.style.left = `${roamX}px`;
        actor.style.transform = goRightEdge ? "rotate(-16deg)" : "rotate(16deg)";
        say("ちらっ…", 1700);
        roamTimer = setTimeout(() => {
          if (!roamCaught) {
            actor.style.transform = "";
            nextWanderStep();
          }
        }, 2500);
      } else {
        actor.style.transform = "";
        liveEl.setAttribute("data-mood", "normal");
        roamTimer = setTimeout(nextWanderStep, 1800 + Math.random() * 1200);
      }
    };

    roamTimer = setTimeout(nextWanderStep, 550);

    actor.addEventListener("click", (e) => {
      e.stopPropagation();
      if (roamCaught) return;
      roamCaught = true;
      clearRoamTimers();

      const rect = actor.getBoundingClientRect();
      actor.style.transition = "none";
      actor.style.transform = "";
      actor.style.left = `${Math.round(rect.left)}px`;

      liveEl.setAttribute("data-mood", "surprise");
      say("あっ！みつかった！", 900);

      setTimeout(() => {
        if (!document.body.contains(actor)) return;
        liveEl.setAttribute("data-mood", "happy");
        const quotes = TAB_QUOTES[curTab] || TAB_QUOTES.community;
        say(quotes[Math.floor(Math.random() * quotes.length)], 3000);
      }, 380);

      setTimeout(() => {
        if (!document.body.contains(actor)) return;
        const exitRight = rect.left > window.innerWidth / 2;
        liveEl.setAttribute("data-dir", exitRight ? "right" : "left");
        actor.classList.add("is-running-home");
        actor.style.left = exitRight ? `${window.innerWidth + 90}px` : `-90px`;
        actor.style.opacity = "0";

        const updated = markReturnedToNest();
        SHELL.showToast(
          `エンちゃんが喜んで巣へ帰りました（お散歩 ${Number(updated.walksDone || 0)}/${Number(updated.walksMax || 3)}・なつき度UP）`
        );
        setTimeout(() => removeRoamActor(), 980);
      }, 2150);
    });
  }

  // ---------------------------------------------------------
  // 4. 右上ひょっこりエンちゃん通知（入力・モーダル中は自動保留）
  // ---------------------------------------------------------
  let peekQueue = [];
  let peekHideTimer = null;

  function isUserBusy() {
    const ae = document.activeElement;
    if (ae && (/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) || ae.isContentEditable)) return true;
    const modalBd = document.getElementById("commonModalBackdrop");
    if (modalBd && !modalBd.hidden) return true;
    const nestModal = document.getElementById("en-nest-modal");
    if (nestModal && nestModal.classList.contains("open")) return true;
    const guideModal = document.getElementById("en-enchan-guide-modal");
    if (guideModal && guideModal.classList.contains("open")) return true;
    return false;
  }

  function ensurePeekToastDom() {
    let el = document.getElementById("enEnchanPeekToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "enEnchanPeekToast";
      el.setAttribute("role", "status");
      el.innerHTML = `
        <div class="en-peek-avatar" id="enPeekAvatar"></div>
        <div style="min-width:0;flex:1;">
          <div class="en-peek-title" id="enPeekTitle">エンちゃんよりお知らせ</div>
          <div class="en-peek-body" id="enPeekBody"></div>
        </div>
      `;
      document.body.appendChild(el);
    }
    return el;
  }

  function showPeekNotice(title, body, targetTab = "home") {
    if (getDisplayMode() !== "lively") return;
    if (isUserBusy()) {
      peekQueue.push({ title, body, targetTab });
      return;
    }
    const el = ensurePeekToastDom();
    el.querySelector("#enPeekAvatar").innerHTML = buildLiveEnchanHtml({ mood: "happy", dir: "left", size: "44px" });
    el.querySelector("#enPeekTitle").textContent = String(title || "エンちゃんよりお知らせ");
    el.querySelector("#enPeekBody").textContent = String(body || "");
    el.onclick = () => {
      el.classList.remove("is-show");
      if (targetTab) SHELL.switchTab(targetTab);
    };
    el.classList.add("is-show");
    clearTimeout(peekHideTimer);
    peekHideTimer = setTimeout(() => el.classList.remove("is-show"), 4600);
  }

  function flushPeekQueue() {
    if (!peekQueue.length || isUserBusy()) return;
    const count = peekQueue.length;
    const last = peekQueue[peekQueue.length - 1];
    peekQueue = [];
    const body = count > 1 ? `${last.body}（ほか${count - 1}件）` : last.body;
    showPeekNotice("おつかれさま！お知らせが来てるよ", body, last.targetTab);
  }

  // ---------------------------------------------------------
  // 5. 3コマ案内モーダル ＆ 小物きせかえモーダル
  // ---------------------------------------------------------
  let guideIdx = 0;

  function closeGuideModal() {
    document.getElementById("en-enchan-guide-modal")?.classList.remove("open");
  }

  function openGuideModal(startIdx = 0, onReturnNest) {
    guideIdx = Math.max(0, Math.min(GUIDE_SLIDES.length - 1, startIdx));
    let modal = document.getElementById("en-enchan-guide-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "en-enchan-guide-modal";
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeGuideModal();
      });
      document.body.appendChild(modal);
    }

    const renderSlide = () => {
      const s = GUIDE_SLIDES[guideIdx];
      const isLast = guideIdx === GUIDE_SLIDES.length - 1;
      modal.innerHTML = `
        <div class="en-guide-card">
          <div class="en-guide-top">
            <button type="button" class="nav-back-pill" id="enGuideBackTopBtn">← 戻る</button>
            <span class="en-guide-step-pill">${SEC.escapeHtml(s.step)}</span>
            <button type="button" class="en-guide-skip" id="enGuideSkipBtn">閉じる</button>
          </div>
          <div class="en-guide-stage" id="enGuideSwipeArea">
            <div class="en-guide-visual">${buildLiveEnchanHtml({ mood: s.mood, dir: "right", size: "112px" })}</div>
            <h3 class="en-guide-title">${SEC.escapeHtml(s.title)}</h3>
            <p class="en-guide-desc">${SEC.escapeHtml(s.desc)}</p>
            <div class="en-guide-points">
              ${s.points.map((pt) => `<div class="en-guide-point-row">${ecSvg("check", "sm")}<span>${SEC.escapeHtml(pt)}</span></div>`).join("")}
            </div>
          </div>
          <div class="en-guide-mode-hint">※お散歩やキャラ表示は設定からいつでも「ひかえめ」「シンプル（OFF）」にできます</div>
          <div class="en-guide-dots">
            ${GUIDE_SLIDES.map((_, i) => `<button type="button" class="en-guide-dot ${i === guideIdx ? "active" : ""}" data-gdot="${i}" aria-label="${i + 1}枚目"></button>`).join("")}
          </div>
          <div class="en-guide-foot">
            ${guideIdx > 0 ? `<button type="button" class="en-guide-btn" id="enGuidePrevBtn">${ecSvg("chevL", "sm")} 前へ</button>` : ""}
            <button type="button" class="en-guide-btn primary" id="enGuideNextBtn">
              ${isLast ? `${ecSvg("check", "sm")} 巣へ戻る` : `つぎへ ${ecSvg("chevR", "sm")}`}
            </button>
          </div>
        </div>
      `;

      const finish = () => {
        closeGuideModal();
        if (typeof onReturnNest === "function") onReturnNest();
      };

      modal.querySelector("#enGuideBackTopBtn")?.addEventListener("click", finish);
      modal.querySelector("#enGuideSkipBtn")?.addEventListener("click", finish);
      modal.querySelector("#enGuidePrevBtn")?.addEventListener("click", () => {
        guideIdx = Math.max(0, guideIdx - 1);
        renderSlide();
      });
      modal.querySelector("#enGuideNextBtn")?.addEventListener("click", () => {
        if (isLast) finish();
        else {
          guideIdx += 1;
          renderSlide();
        }
      });
      modal.querySelectorAll("[data-gdot]").forEach((b) => {
        b.addEventListener("click", () => {
          guideIdx = Number(b.getAttribute("data-gdot"));
          renderSlide();
        });
      });

      const sw = modal.querySelector("#enGuideSwipeArea");
      if (sw) {
        let sx = 0;
        sw.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
        sw.addEventListener("touchend", (e) => {
          const dx = e.changedTouches[0].clientX - sx;
          if (dx < -40 && guideIdx < GUIDE_SLIDES.length - 1) { guideIdx += 1; renderSlide(); }
          else if (dx > 40 && guideIdx > 0) { guideIdx -= 1; renderSlide(); }
        }, { passive: true });
      }
    };

    renderSlide();
    modal.classList.add("open");
    SHELL.armBackSentinel?.();
  }

  function openAccessoryModal(onHomeRefresh) {
    const en = getEnchanStateSafe();
    const curAcc = normalizeItemKey(en.accessory);
    closeNestModal();

    SHELL.openModal(
      "マイ・エンちゃん 小物レイヤー",
      `
        <div style="display:flex;justify-content:center;padding:6px 0;">
          ${buildLiveEnchanHtml({ mood: "happy", dir: "right", item: curAcc, size: "100px" })}
        </div>
        <p class="muted-text" style="margin:0;text-align:center;">動きや喜怒哀楽に合わせて自動で一緒に揺れます。</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          ${Object.entries(ITEM_LAYERS)
            .map(([k, v]) => `
              <button type="button" class="card en-acc-btn ${curAcc === k ? "is-active" : ""}" data-pick-acc="${k}">
                <strong>${SEC.escapeHtml(v.label)}</strong>
                <span class="muted-text" style="font-size:11.5px;">${SEC.escapeHtml(v.desc)}</span>
              </button>
            `)
            .join("")}
        </div>
        <button type="button" class="btn btn-soft btn-full" id="enAccBackBtn">マイ・エンちゃんの巣へ戻る</button>
      `,
      (bodyEl) => {
        bodyEl.querySelectorAll("[data-pick-acc]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const acc = btn.getAttribute("data-pick-acc");
            STORE.updateEnchanAction("set_accessory", acc);
            SHELL.showToast(`小物を「${ITEM_LAYERS[acc]?.label || "なし"}」にしました`);
            if (typeof onHomeRefresh === "function") onHomeRefresh();
            openAccessoryModal(onHomeRefresh);
          });
        });
        bodyEl.querySelector("#enAccBackBtn")?.addEventListener("click", () => {
          SHELL.closeModal();
          openNestModal(onHomeRefresh);
        });
      }
    );
  }

  // ---------------------------------------------------------
  // 6. 完全版「マイ・エンちゃんの巣」モーダル（置き手紙＆さがしに行く連動）
  // ---------------------------------------------------------
  let nestPokeCount = 0;
  let nestPokeResetTimer = null;
  let nestMoodOverride = "";
  let nestSpeechOverride = "";
  let nestMoodTimer = null;

  function closeNestModal() {
    document.getElementById("en-nest-modal")?.classList.remove("open");
    setTimeout(flushPeekQueue, 300);
  }

  function renderNestModal(onHomeRefresh) {
    let modal = document.getElementById("en-nest-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "en-nest-modal";
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeNestModal();
      });
      document.body.appendChild(modal);
    }

    const mode = getDisplayMode();
    const en = getEnchanStateSafe();
    const roamTab = getActiveRoamTab();
    const tierInfo = computeNestTier(en.bondLv);
    const eggs = Array.isArray(en.labEggs) ? en.labEggs : [];
    const visitors = Array.isArray(en.visitors) ? en.visitors : [];
    const curMood = nestMoodOverride || (en.sleeping ? "sleep" : "normal");

    let speech = nestSpeechOverride;
    if (!speech) {
      if (roamTab) {
        speech = `「${TAB_LABELS[roamTab]}」をお散歩中！見つけてタップしてね`;
      } else if (curMood === "sleep") {
        speech = "すやすや… いい夢みてるよ（タップで起こす）";
      } else {
        speech = "ただいま！なでなでしてね（連打するとぷんすか！）";
      }
    }

    const eggColors = ["#f97316", "#10b981", "#3b82f6", "#a855f7"];
    const guestTints = ["#dbeafe", "#fee2e2", "#fef3c7", "#dcfce7"];

    modal.innerHTML = `
      <div class="en-nest-modal-shell" role="dialog" aria-modal="true" aria-label="マイ・エンちゃんの巣">
        <div class="en-nest-mhead">
          <button type="button" class="nav-back-pill" id="enNestModalBack">← 戻る</button>
          <strong style="font-size:14px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;gap:5px;">
            ${ecSvg("heart", "sm")} マイ・エンちゃんの巣
          </strong>
          <button type="button" class="icon-btn" id="enNestModalClose" aria-label="閉じる">${ecSvg("x", "sm")}</button>
        </div>

        <div class="en-nest-mbody">
          <!-- 1) 進化する巣ステージ（おでかけ中は置き手紙） -->
          <div class="en-nest-room-stage" data-tier="${tierInfo.tier}" id="enNestModalStage">
            <div class="en-nest-speech">${SEC.escapeHtml(speech)}</div>
            ${
              roamTab
                ? `
                  <div class="en-nest-note">
                    おでかけ置き手紙：<br>「${SEC.escapeHtml(TAB_LABELS[roamTab])}」をうろうろしてるよ〜！
                  </div>
                `
                : `
                  <div class="en-nest-actor-slot">
                    ${buildLiveEnchanHtml({ mood: curMood, dir: "right", size: "96px" })}
                  </div>
                `
            }
            ${buildTwigNestSvg("en-nest-twig-svg")}
            <span class="en-nest-tier-tag">${SEC.escapeHtml(en.nestLabel || tierInfo.label)}</span>
          </div>

          <!-- 2) 操作ボタン -->
          <div class="en-nest-controls">
            ${
              roamTab
                ? `<button type="button" class="en-nest-mini-btn primary" id="enNmGoFind">${ecSvg("compass", "sm")} さがしに行く</button>`
                : `
                  ${mode === "lively" ? `<button type="button" class="en-nest-mini-btn primary" id="enNmSendWalk">${ecSvg("compass", "sm")} お散歩へ出す</button>` : ""}
                  <button type="button" class="en-nest-mini-btn" id="enNmSleep">${ecSvg("moon", "sm")} ${curMood === "sleep" ? "起こす" : "ねんね"}</button>
                `
            }
            <button type="button" class="en-nest-mini-btn" id="enNmItem">${ecSvg("sparkle", "sm")} 小物</button>
            <button type="button" class="en-nest-mini-btn" id="enNmGuide">${ecSvg("book", "sm")} 3コマ案内</button>
          </div>

          <!-- 3) ご縁Lv ＆ なつき度 2大ゲージ -->
          <div class="en-nest-stats-grid">
            <div class="en-nest-stat-card">
              <div class="en-between">
                <strong style="font-size:12.5px;">ご縁 Lv.${Number(en.bondLv || 1)}</strong>
                <span class="muted-text" style="font-size:11px;">${Number(en.bondExpPct || 0)}%</span>
              </div>
              <div class="en-nest-bar-track"><i style="width:${Math.max(6, Math.min(100, Number(en.bondExpPct || 0)))}%"></i></div>
              <span class="muted-text" style="font-size:10.5px;">投票・ラボ・応援で巣が進化</span>
            </div>

            <div class="en-nest-stat-card">
              <div class="en-between">
                <strong style="font-size:12.5px;">なつき度 Rank.${Number(en.affectionRank || 1)}</strong>
                <span class="muted-text" style="font-size:11px;">お散歩 ${Number(en.walksDone || 0)}/${Number(en.walksMax || 3)}</span>
              </div>
              <div class="en-nest-bar-track green"><i style="width:${Math.max(8, Math.min(100, Number(en.affectionPct || 0)))}%"></i></div>
              <span class="muted-text" style="font-size:10.5px;">お散歩発見・なでなででUP</span>
            </div>
          </div>

          <!-- 4) マイラボのたまご棚 -->
          <div class="en-nest-sec">
            <div class="en-between">
              <strong style="font-size:13px;display:inline-flex;align-items:center;gap:4px;">${ecSvg("lab", "sm")} マイラボのたまご棚（${eggs.length}）</strong>
              <span class="muted-text" style="font-size:11px;">巣立ち公開で孵化します</span>
            </div>
            ${
              eggs.length
                ? `
                  <div class="en-egg-shelf">
                    ${eggs
                      .map(
                        (eg, idx) => `
                        <button type="button" class="en-egg-card" data-egglab="enlab">
                          <div class="en-egg-icon-box">
                            ${Number(eg.progressPct || 0) >= 100
                              ? buildLiveEnchanHtml({ mood: "happy", size: "42px", item: "flower", tint: "#fef3c7" })
                              : buildEggSvg(eg.progressPct, eggColors[idx % eggColors.length])}
                          </div>
                          <div class="en-egg-txt">
                            <div class="en-egg-name">${SEC.escapeHtml(eg.title)}</div>
                            <div class="en-egg-sub">完成度 ${Number(eg.progressPct || 0)}% ・ 開発室へ</div>
                          </div>
                        </button>
                      `
                      )
                      .join("")}
                  </div>
                `
                : `<div class="muted-text" style="font-size:12px;">進行中ラボを作るとたまごが増えます</div>`
            }
          </div>

          <!-- 5) 巣へ遊びに来ている仲間 -->
          <div class="en-nest-sec">
            <div class="en-between">
              <strong style="font-size:13px;display:inline-flex;align-items:center;gap:4px;">${ecSvg("users", "sm")} 巣へ遊びに来ている仲間</strong>
              <span class="muted-text" style="font-size:11px;">タップで相手タブへ</span>
            </div>
            ${
              visitors.length
                ? `
                  <div class="en-guest-row">
                    ${visitors
                      .map(
                        (v, idx) => `
                        <button type="button" class="en-guest-chip" data-guesttab="community">
                          <div style="width:48px;height:48px;">${buildLiveEnchanHtml({ mood: "normal", size: "48px", item: normalizeItemKey(v.accessory), tint: guestTints[idx % guestTints.length] })}</div>
                          <div class="en-guest-name">${SEC.escapeHtml(v.name)}</div>
                          <div class="en-guest-role">遊びに来てるよ</div>
                        </button>
                      `
                      )
                      .join("")}
                  </div>
                `
                : `<div class="muted-text" style="font-size:12px;">仲間と繋がると、仲間のエンちゃんが遊びに来てくれます</div>`
            }
          </div>

          <!-- 6) 3段階表示モード切替 -->
          <div class="en-nest-sec">
            <strong style="font-size:12.5px;">エンちゃん表示モード（いつでも変更OK）</strong>
            <div class="en-mode-seg">
              ${["lively", "nest_only", "simple"]
                .map(
                  (k) => `
                  <button type="button" class="en-mode-seg-btn ${mode === k ? "active" : ""}" data-setecmode="${k}">
                    <span>${MODE_LABELS[k].name}</span>
                    
                  </button>
                `
                )
                .join("")}
            </div>
            <div class="muted-text" style="font-size:11px;">${SEC.escapeHtml(MODE_LABELS[mode].desc)}</div>
          </div>
        </div>
      </div>
    `;

    // イベント結線
    modal.querySelector("#enNestModalBack")?.addEventListener("click", closeNestModal);
    modal.querySelector("#enNestModalClose")?.addEventListener("click", closeNestModal);

    modal.querySelector("#enNestModalStage")?.addEventListener("click", () => {
      if (roamTab) {
        closeNestModal();
        SHELL.switchTab(roamTab);
        return;
      }

      clearTimeout(nestPokeResetTimer);
      clearTimeout(nestMoodTimer);
      nestPokeCount += 1;
      nestPokeResetTimer = setTimeout(() => { nestPokeCount = 0; }, 4200);

      if (nestMoodOverride === "angry") {
        nestPokeCount = 0;
        nestMoodOverride = "happy";
        nestSpeechOverride = "えへへ… もう許しちゃう";
        STORE.updateEnchanAction("pet");
        nestMoodTimer = setTimeout(() => {
          nestMoodOverride = "";
          nestSpeechOverride = "";
          renderNestModal(onHomeRefresh);
        }, 2500);
      } else if (nestPokeCount >= 4) {
        nestMoodOverride = "angry";
        nestSpeechOverride = "ぷんすか！ツンツンしすぎだよ〜！";
        nestMoodTimer = setTimeout(() => {
          nestMoodOverride = "";
          nestSpeechOverride = "";
          renderNestModal(onHomeRefresh);
        }, 3200);
      } else if (curMood === "sleep") {
        STORE.updateEnchanAction("toggle_sleep");
        nestMoodOverride = "surprise";
        nestSpeechOverride = "ふぁあ… おはよ〜！もう起きるね";
        nestMoodTimer = setTimeout(() => {
          nestMoodOverride = "happy";
          nestSpeechOverride = "なでてくれてありがとう";
          STORE.updateEnchanAction("pet");
          renderNestModal(onHomeRefresh);
          if (typeof onHomeRefresh === "function") onHomeRefresh();
          nestMoodTimer = setTimeout(() => {
            nestMoodOverride = "";
            nestSpeechOverride = "";
            renderNestModal(onHomeRefresh);
          }, 2100);
        }, 620);
      } else {
        nestMoodOverride = "happy";
        const lines = ["わーい なでなで気持ちいいな〜", "ぽよん 今日もいいご縁あるよ！", "えへへ、うれしいな〜"];
        nestSpeechOverride = lines[Math.floor(Math.random() * lines.length)];
        STORE.updateEnchanAction("pet");
        nestMoodTimer = setTimeout(() => {
          nestMoodOverride = "";
          nestSpeechOverride = "";
          renderNestModal(onHomeRefresh);
        }, 2200);
      }

      if (typeof onHomeRefresh === "function") onHomeRefresh();
      renderNestModal(onHomeRefresh);
    });

    modal.querySelector("#enNmGoFind")?.addEventListener("click", () => {
      closeNestModal();
      if (roamTab) SHELL.switchTab(roamTab);
    });

    modal.querySelector("#enNmSendWalk")?.addEventListener("click", () => {
      const sched = ensureTodaySchedule();
      const picked = ROAM_TABS[Math.floor(Math.random() * ROAM_TABS.length)];
      sched.manualOutTab = picked;
      nestMoodOverride = "";
      nestSpeechOverride = "";
      SHELL.showToast(`エンちゃんが「${TAB_LABELS[picked]}」へお散歩に出かけました！`);
      if (typeof onHomeRefresh === "function") onHomeRefresh();
      renderNestModal(onHomeRefresh);
    });

    modal.querySelector("#enNmSleep")?.addEventListener("click", () => {
      clearTimeout(nestMoodTimer);
      nestMoodOverride = "";
      nestSpeechOverride = "";
      STORE.updateEnchanAction("toggle_sleep");
      if (typeof onHomeRefresh === "function") onHomeRefresh();
      renderNestModal(onHomeRefresh);
    });

    modal.querySelector("#enNmItem")?.addEventListener("click", () => openAccessoryModal(onHomeRefresh));

    modal.querySelector("#enNmGuide")?.addEventListener("click", () => {
      closeNestModal();
      openGuideModal(0, () => openNestModal(onHomeRefresh));
    });

    modal.querySelectorAll("[data-egglab]").forEach((el) => {
      el.addEventListener("click", () => {
        closeNestModal();
        SHELL.switchTab("enlab");
      });
    });

    modal.querySelectorAll("[data-guesttab]").forEach((el) => {
      el.addEventListener("click", () => {
        closeNestModal();
        SHELL.switchTab("community");
      });
    });

    modal.querySelectorAll("[data-setecmode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextMode = btn.getAttribute("data-setecmode");
        STORE.setEnchanMode(nextMode);
        if (nextMode !== "lively") {
          ensureTodaySchedule().manualOutTab = "";
          removeRoamActor();
        }
        SHELL.showToast(`表示モードを「${MODE_LABELS[nextMode]?.name}」に変更しました`);
        if (typeof onHomeRefresh === "function") onHomeRefresh();
        if (nextMode === "simple") closeNestModal();
        else renderNestModal(onHomeRefresh);
      });
    });
  }

  function openNestModal(onHomeRefresh) {
    renderNestModal(onHomeRefresh);
    document.getElementById("en-nest-modal")?.classList.add("open");
    SHELL.armBackSentinel?.();
  }

  // ---------------------------------------------------------
  // 7. タブ切替監視（shell.js 無改変で自動連動）＆ 起動時ひょっこり通知
  // ---------------------------------------------------------
  function initGlobalHooks() {
    const mainEl = document.getElementById("appMain");
    if (mainEl) {
      const obs = new MutationObserver(() => {
        setTimeout(syncRoamForCurrentTab, 90);
      });
      mainEl.querySelectorAll(".view-section").forEach((sec) => {
        obs.observe(sec, { attributes: true, attributeFilter: ["class"] });
      });
    }

    document.addEventListener("focusout", () => setTimeout(flushPeekQueue, 350));

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeGuideModal();
        closeNestModal();
        closeWelcomeConcierge();
      }
    });

    setTimeout(() => {
      const notifs = typeof STORE.getNotifications === "function" ? STORE.getNotifications() : [];
      const unread = notifs.filter((n) => n && n.unread);
      if (unread.length > 0) {
        showPeekNotice(
          "おかえり！エンちゃんだよ",
          `未確認のお知らせが${unread.length}件あるよ。タップしてチェックしよう！`,
          unread[0].targetTab || "home"
        );
      }
    }, 1500);
  }

  window.addEventListener("DOMContentLoaded", initGlobalHooks);

  // ---------------------------------------------------------
  // 6-B. 初回入場「エンちゃん3択コンシェルジュ」（詳細説明 / 30秒案内 / 自分で触る）
  // ---------------------------------------------------------
  function closeWelcomeConcierge() {
    document.getElementById("en-welcome-concierge")?.classList.remove("open");
  }

  function openWelcomeConciergeModal() {
    let modal = document.getElementById("en-welcome-concierge");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "en-welcome-concierge";
      modal.addEventListener("click", (e) => {
        if (e.target === modal) {
          STORE.setOnboardingDone?.(true);
          closeWelcomeConcierge();
        }
      });
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="en-concierge-card" role="dialog" aria-modal="true" aria-label="エンちゃんのはじめて案内">
        <div class="en-concierge-head">
          <button type="button" class="nav-back-pill" id="enConciergeBackBtn">← 戻る</button>
          <span class="en-guide-step-pill">WELCOME</span>
        </div>
        <div class="en-concierge-hero">
          <div style="width:92px;height:92px;">${buildLiveEnchanHtml({ mood: "happy", dir: "right", size: "92px" })}</div>
          <h3 class="en-concierge-title">EN•joy</h3>
        </div>
        <div class="en-concierge-choices">
          <button type="button" class="en-concierge-choice" id="enChoiceManualBtn">
            <strong style="display:inline-flex;align-items:center;gap:7px;">${window.ENJOY_SVG ? window.ENJOY_SVG.icon("book", 16) : ""} 逆引き辞書</strong>
          </button>
          <button type="button" class="en-concierge-choice" id="enChoice30SecBtn">
            <strong style="display:inline-flex;align-items:center;gap:7px;">${window.ENJOY_SVG ? window.ENJOY_SVG.icon("bolt", 16) : ""} 3コマ案内</strong>
          </button>
          <button type="button" class="en-concierge-choice is-primary" id="enChoiceExploreBtn">
            <strong style="display:inline-flex;align-items:center;gap:7px;">${window.ENJOY_SVG ? window.ENJOY_SVG.icon("arrowRight", 16) : ""} すぐ始める</strong>
          </button>
        </div>
      </div>
    `;

    const markAndClose = () => {
      STORE.setOnboardingDone?.(true);
      closeWelcomeConcierge();
    };

    modal.querySelector("#enConciergeBackBtn")?.addEventListener("click", markAndClose);
    modal.querySelector("#enChoiceManualBtn")?.addEventListener("click", () => {
      markAndClose();
      SHELL.openQuickManualModal?.();
    });
    modal.querySelector("#enChoice30SecBtn")?.addEventListener("click", () => {
      markAndClose();
      openGuideModal(0);
    });
    modal.querySelector("#enChoiceExploreBtn")?.addEventListener("click", () => {
      markAndClose();
      SHELL.showToast("困った時は右上「☰ メニュー ＞ 逆引き説明書」からいつでも呼んでね");
    });

    modal.classList.add("open");
    SHELL.armBackSentinel?.();
  }

  function maybeShowWelcomeConcierge() {
    if (getDisplayMode() === "simple") return;
    if (STORE.isOnboardingDone?.()) return;
    const modalBd = document.getElementById("commonModalBackdrop");
    if (modalBd && !modalBd.hidden) return;
    openWelcomeConciergeModal();
  }

  window.ENJOY_ENCHAN = Object.freeze({
    closeGuideModal,
    closeNestModal,
    closeWelcomeConcierge,
    openWelcomeConciergeModal,
    maybeShowWelcomeConcierge,
    buildLiveEnchanHtml,
    buildEnchanSvg,
    buildEggSvg,
    startCardWalker,
    stopCardWalker,
    openNestModal,
    openGuideModal,
    showPeekNotice,
    syncRoamForCurrentTab,
    getActiveRoamTab
  });
})();