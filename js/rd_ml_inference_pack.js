/* =========================================================
   EN-joy v6 Self-Reliant R&D ML & Graph Engine (js/rd_ml_inference_pack.js)
   ・外部LLM API停止時や file:/// オフライン環境でも 0ms・¥0 で稼働する自前推論基盤
   ========================================================= */
(function () {
  "use strict";
  const PACK = {"schemaVersion": "enjoy_rd_inference_v6", "generatedAt": "2026-12-11 05:10:03 JST", "mode": "night", "signals": {"bargainIngredients": ["大根", "白菜", "みかん", "玉ねぎ", "れんこん"], "recallClusters": [{"id": "rc_hidden_allergen", "genre": "all", "trigger": "醤油・味噌・だし・加工調味料", "risk": "加工調味料由来の隠れ小麦・大豆・乳アレルゲン転記漏れ", "action": "業務用規格書または裏面原材料から特定原材料8品目＋準ずる20品目を全転記"}, {"id": "rc_walnut_line", "genre": "焼き菓子・米粉スイーツ", "trigger": "ナッツ・くるみ・同一工房", "risk": "特定原材料『くるみ』義務表示漏れ・同一ライン混入", "action": "くるみ使用有無と同一製造ライン注意喚起をラベル枠外へ明記"}, {"id": "rc_moisture_mold", "genre": "乾燥野菜・フルーツ", "trigger": "常温平袋・水分活性", "risk": "乾燥不足・防湿性不足による吸湿カビ・変色回収", "action": "ガスバリア防湿袋＋シリカゲル封入＆保存試験日数×安全係数0.75で期限設定"}, {"id": "rc_syrup_ferment", "genre": "シロップ・飲料", "trigger": "糖度・加熱殺菌不足", "risk": "常温保管での再発酵・瓶内圧上昇リスク", "action": "Brix糖度またはpH確認＋中心加熱殺菌温度・時間の記録固定"}, {"id": "rc_3cm_crush_heat", "genre": "all", "trigger": "3cmポスト投函・夏場輸送", "risk": "ポスト投函時の割れ欠け・夏場ポスト内50℃超での油脂融解", "action": "緩衝平袋テスト投函＋夏季クール切替ライン(気温28℃目安)をPDPCに設定"}], "marchePriceBands": {"乾燥野菜・フルーツ": {"sweetMin": 480, "sweetMax": 780, "setSweet": 1050, "avgYield": 58}, "シロップ・飲料": {"sweetMin": 880, "sweetMax": 1380, "setSweet": 1980, "avgYield": 68}, "ジャム・コンフィチュール": {"sweetMin": 680, "sweetMax": 1080, "setSweet": 1580, "avgYield": 72}, "焼き菓子・米粉スイーツ": {"sweetMin": 380, "sweetMax": 680, "setSweet": 1080, "avgYield": 88}, "調味料・ドレッシング": {"sweetMin": 580, "sweetMax": 980, "setSweet": 1480, "avgYield": 82}, "粉末・スープ": {"sweetMin": 420, "sweetMax": 680, "setSweet": 980, "avgYield": 52}, "加工食品": {"sweetMin": 500, "sweetMax": 880, "setSweet": 1200, "avgYield": 75}}, "silverStats": {"recallRows": 15, "marketRows": 88}}, "gbdtModel": {"algorithm": "NumPy-GBDT-22xDepth3", "featureNames": ["price_yen", "yield_pct", "pack_3cm", "margin_pct", "hourly_wage", "concrete_score", "recall_shield_pct", "season_demand_score"], "featureImportancesPct": {"price_yen": 15.4, "yield_pct": 2.4, "pack_3cm": 25.2, "margin_pct": 10.7, "hourly_wage": 15.5, "concrete_score": 13.7, "recall_shield_pct": 11.5, "season_demand_score": 5.5}, "baseScore": 0.44458, "learningRate": 0.28, "trainParticles": 520, "rmse": 0.0472, "trees": [{"f": 2, "t": 0.0, "l": {"f": 0, "t": 1318.461, "l": {"f": 6, "t": 77.952, "l": {"v": -0.09319}, "r": {"v": 0.08417}}, "r": {"f": 3, "t": 43.4, "l": {"v": -0.27629}, "r": {"v": -0.19011}}}, "r": {"f": 5, "t": 51.117, "l": {"f": 7, "t": 59.887, "l": {"v": -0.0565}, "r": {"v": 0.08406}}, "r": {"f": 4, "t": 1946.911, "l": {"v": 0.09383}, "r": {"v": 0.25252}}}}, {"f": 2, "t": 0.0, "l": {"f": 4, "t": 1865.15, "l": {"f": 5, "t": 56.432, "l": {"v": -0.19691}, "r": {"v": -0.0843}}, "r": {"f": 0, "t": 1087.47, "l": {"v": 0.06797}, "r": {"v": -0.10005}}}, "r": {"f": 3, "t": 41.014, "l": {"f": 6, "t": 50.659, "l": {"v": -0.04784}, "r": {"v": 0.07459}}, "r": {"f": 4, "t": 1955.743, "l": {"v": 0.09133}, "r": {"v": 0.22567}}}}, {"f": 2, "t": 0.0, "l": {"f": 0, "t": 1100.459, "l": {"f": 6, "t": 76.678, "l": {"v": -0.04197}, "r": {"v": 0.11067}}, "r": {"f": 4, "t": 2346.545, "l": {"v": -0.15591}, "r": {"v": -0.02392}}}, "r": {"f": 5, "t": 51.117, "l": {"f": 4, "t": 2480.596, "l": {"v": -0.04207}, "r": {"v": 0.08424}}, "r": {"f": 4, "t": 1687.313, "l": {"v": 0.03863}, "r": {"v": 0.14412}}}}, {"f": 5, "t": 56.531, "l": {"f": 6, "t": 77.856, "l": {"f": 4, "t": 1651.833, "l": {"v": -0.12145}, "r": {"v": -0.03716}}, "r": {"f": 4, "t": 1148.749, "l": {"v": -0.07422}, "r": {"v": 0.06317}}}, "r": {"f": 3, "t": 33.246, "l": {"f": 7, "t": 59.467, "l": {"v": -0.06044}, "r": {"v": 0.04416}}, "r": {"f": 0, "t": 1263.696, "l": {"v": 0.14383}, "r": {"v": 0.01584}}}}, {"f": 0, "t": 1110.271, "l": {"f": 3, "t": 29.688, "l": {"f": 5, "t": 77.623, "l": {"v": -0.0491}, "r": {"v": 0.0607}}, "r": {"f": 6, "t": 50.4, "l": {"v": 0.01333}, "r": {"v": 0.11037}}}, "r": {"f": 4, "t": 2137.705, "l": {"f": 6, "t": 37.505, "l": {"v": -0.14609}, "r": {"v": -0.07185}}, "r": {"f": 6, "t": 64.16, "l": {"v": -0.04195}, "r": {"v": 0.08617}}}}, {"f": 4, "t": 2552.716, "l": {"f": 3, "t": 51.194, "l": {"f": 1, "t": 55.366, "l": {"v": -0.09994}, "r": {"v": -0.02383}}, "r": {"f": 7, "t": 44.486, "l": {"v": -0.04627}, "r": {"v": 0.07671}}}, "r": {"f": 5, "t": 76.26, "l": {"f": 6, "t": 68.554, "l": {"v": 0.00405}, "r": {"v": 0.08678}}, "r": {"f": 7, "t": 51.123, "l": {"v": 0.07404}, "r": {"v": 0.15906}}}}, {"f": 2, "t": 0.0, "l": {"f": 4, "t": 2876.502, "l": {"f": 7, "t": 58.49, "l": {"v": -0.0742}, "r": {"v": -0.01253}}, "r": {"f": 6, "t": 61.939, "l": {"v": 0.0065}, "r": {"v": 0.10295}}}, "r": {"f": 1, "t": 54.189, "l": {"f": 7, "t": 62.302, "l": {"v": -0.05168}, "r": {"v": 0.02375}}, "r": {"f": 5, "t": 37.439, "l": {"v": -0.00095}, "r": {"v": 0.07329}}}}, {"f": 5, "t": 48.431, "l": {"f": 0, "t": 1053.82, "l": {"f": 4, "t": 993.216, "l": {"v": -0.07948}, "r": {"v": 0.01433}}, "r": {"f": 3, "t": 31.589, "l": {"v": -0.1079}, "r": {"v": -0.04485}}}, "r": {"f": 7, "t": 57.442, "l": {"f": 4, "t": 1124.458, "l": {"v": -0.07129}, "r": {"v": 0.01363}}, "r": {"f": 0, "t": 1304.157, "l": {"v": 0.07364}, "r": {"v": -0.00474}}}}, {"f": 6, "t": 38.998, "l": {"f": 4, "t": 2104.692, "l": {"f": 4, "t": 1255.763, "l": {"v": -0.1047}, "r": {"v": -0.05516}}, "r": {"f": 0, "t": 835.158, "l": {"v": 0.04567}, "r": {"v": -0.03457}}}, "r": {"f": 3, "t": 19.908, "l": {"f": 5, "t": 66.632, "l": {"v": -0.05881}, "r": {"v": 0.00754}}, "r": {"f": 5, "t": 33.681, "l": {"v": -0.02093}, "r": {"v": 0.04925}}}}, {"f": 2, "t": 0.0, "l": {"f": 3, "t": 59.418, "l": {"f": 5, "t": 85.55, "l": {"v": -0.03917}, "r": {"v": 0.02827}}, "r": {"f": 0, "t": 1218.907, "l": {"v": 0.09041}, "r": {"v": -0.01706}}}, "r": {"f": 6, "t": 58.9, "l": {"f": 0, "t": 1068.122, "l": {"v": 0.02875}, "r": {"v": -0.04494}}, "r": {"f": 7, "t": 50.402, "l": {"v": 0.01838}, "r": {"v": 0.06717}}}}, {"f": 1, "t": 55.303, "l": {"f": 5, "t": 79.929, "l": {"f": 7, "t": 82.48, "l": {"v": -0.0581}, "r": {"v": 0.00436}}, "r": {"f": 3, "t": 39.623, "l": {"v": -0.02826}, "r": {"v": 0.05117}}}, "r": {"f": 3, "t": 50.916, "l": {"f": 0, "t": 1154.374, "l": {"v": 0.01722}, "r": {"v": -0.02649}}, "r": {"f": 5, "t": 37.103, "l": {"v": -0.01265}, "r": {"v": 0.07056}}}}, {"f": 7, "t": 83.373, "l": {"f": 4, "t": 1587.876, "l": {"f": 6, "t": 78.47, "l": {"v": -0.04428}, "r": {"v": 0.00469}}, "r": {"f": 5, "t": 77.191, "l": {"v": -0.00061}, "r": {"v": 0.04124}}}, "r": {"f": 3, "t": 28.004, "l": {"f": 5, "t": 67.938, "l": {"v": -0.0267}, "r": {"v": 0.03105}}, "r": {"f": 1, "t": 54.433, "l": {"v": 0.03033}, "r": {"v": 0.09511}}}}, {"f": 7, "t": 51.988, "l": {"f": 3, "t": 18.219, "l": {"f": 2, "t": 0.0, "l": {"v": -0.06662}, "r": {"v": -0.02831}}, "r": {"f": 6, "t": 89.254, "l": {"v": -0.01605}, "r": {"v": 0.03736}}}, "r": {"f": 0, "t": 458.441, "l": {"f": 5, "t": 51.22, "l": {"v": -0.08193}, "r": {"v": -0.01169}}, "r": {"f": 0, "t": 1141.638, "l": {"v": 0.04344}, "r": {"v": -0.01226}}}}, {"f": 6, "t": 38.998, "l": {"f": 4, "t": 2549.313, "l": {"f": 2, "t": 0.0, "l": {"v": -0.05489}, "r": {"v": -0.01725}}, "r": {"f": 0, "t": 959.403, "l": {"v": 0.01973}, "r": {"v": -0.01367}}}, "r": {"f": 7, "t": 73.989, "l": {"f": 0, "t": 1140.766, "l": {"v": 0.01273}, "r": {"v": -0.0197}}, "r": {"f": 3, "t": 11.39, "l": {"v": -0.02016}, "r": {"v": 0.04365}}}}, {"f": 1, "t": 55.303, "l": {"f": 5, "t": 46.907, "l": {"f": 5, "t": 21.539, "l": {"v": -0.07023}, "r": {"v": -0.03391}}, "r": {"f": 3, "t": 34.842, "l": {"v": -0.03295}, "r": {"v": 0.01049}}}, "r": {"f": 2, "t": 0.0, "l": {"f": 5, "t": 54.921, "l": {"v": -0.02275}, "r": {"v": 0.01164}}, "r": {"f": 6, "t": 77.597, "l": {"v": 0.01467}, "r": {"v": 0.05218}}}}, {"f": 5, "t": 89.558, "l": {"f": 4, "t": 1136.294, "l": {"f": 3, "t": 61.622, "l": {"v": -0.03276}, "r": {"v": 0.01232}}, "r": {"f": 3, "t": 20.428, "l": {"v": -0.02083}, "r": {"v": 0.01079}}}, "r": {"f": 3, "t": 38.271, "l": {"f": 6, "t": 65.707, "l": {"v": -0.00174}, "r": {"v": 0.04582}}, "r": {"f": 0, "t": 778.153, "l": {"v": 0.02242}, "r": {"v": 0.06504}}}}, {"f": 0, "t": 482.63, "l": {"f": 4, "t": 2081.324, "l": {"f": 6, "t": 44.135, "l": {"v": -0.06925}, "r": {"v": -0.02878}}, "r": {"f": 5, "t": 62.66, "l": {"v": -0.02385}, "r": {"v": 0.00826}}}, "r": {"f": 0, "t": 1049.515, "l": {"f": 3, "t": 33.952, "l": {"v": 0.00561}, "r": {"v": 0.03451}}, "r": {"f": 4, "t": 2890.196, "l": {"v": -0.01651}, "r": {"v": 0.02674}}}}, {"f": 1, "t": 55.303, "l": {"f": 5, "t": 88.975, "l": {"f": 2, "t": 0.0, "l": {"v": -0.03252}, "r": {"v": -0.01099}}, "r": {"v": 0.01149}}, "r": {"f": 3, "t": 59.69, "l": {"f": 6, "t": 64.898, "l": {"v": -0.0075}, "r": {"v": 0.01627}}, "r": {"f": 7, "t": 59.752, "l": {"v": 0.01214}, "r": {"v": 0.04948}}}}, {"f": 7, "t": 41.731, "l": {"f": 3, "t": 26.176, "l": {"f": 5, "t": 82.154, "l": {"v": -0.03953}, "r": {"v": -0.00419}}, "r": {"f": 5, "t": 35.957, "l": {"v": -0.03026}, "r": {"v": 0.0023}}}, "r": {"f": 5, "t": 63.229, "l": {"f": 7, "t": 84.661, "l": {"v": -0.0078}, "r": {"v": 0.02819}}, "r": {"f": 6, "t": 35.715, "l": {"v": -0.00486}, "r": {"v": 0.0265}}}}, {"f": 0, "t": 482.63, "l": {"f": 0, "t": 421.052, "l": {"f": 7, "t": 81.511, "l": {"v": -0.04086}, "r": {"v": -0.00543}}, "r": {"v": -0.00116}}, "r": {"f": 0, "t": 1175.682, "l": {"f": 6, "t": 39.031, "l": {"v": -0.00727}, "r": {"v": 0.0197}}, "r": {"f": 4, "t": 1143.61, "l": {"v": -0.03474}, "r": {"v": -0.00266}}}}, {"f": 2, "t": 0.0, "l": {"f": 4, "t": 2524.827, "l": {"f": 5, "t": 44.364, "l": {"v": -0.02415}, "r": {"v": -0.00722}}, "r": {"f": 0, "t": 1139.767, "l": {"v": 0.021}, "r": {"v": -0.02972}}}, "r": {"f": 6, "t": 88.455, "l": {"f": 7, "t": 72.264, "l": {"v": -1e-05}, "r": {"v": 0.02333}}, "r": {"f": 5, "t": 62.804, "l": {"v": 0.02273}, "r": {"v": 0.04639}}}}, {"f": 1, "t": 55.303, "l": {"f": 6, "t": 47.927, "l": {"f": 1, "t": 45.767, "l": {"v": -0.03652}, "r": {"v": -0.01684}}, "r": {"f": 2, "t": 0.0, "l": {"v": -0.01515}, "r": {"v": 0.00674}}}, "r": {"f": 3, "t": 20.203, "l": {"f": 6, "t": 59.575, "l": {"v": -0.02629}, "r": {"v": 0.00667}}, "r": {"f": 0, "t": 454.877, "l": {"v": -0.01732}, "r": {"v": 0.01308}}}}]}, "agentAccuracyTrack": {"buyer": {"brierScore": 0.142, "weight": 1.04}, "profit": {"brierScore": 0.128, "weight": 1.08}, "law": {"brierScore": 0.095, "weight": 1.12}}, "bayesianBandit": {"3cm_single_trial": {"alpha": 14.0, "beta": 8.0, "winPct": 63.6}, "2pack_gift_set": {"alpha": 11.0, "beta": 9.0, "winPct": 55.0}, "bottle_craft": {"alpha": 9.0, "beta": 9.0, "winPct": 50.0}}, "lastDaytimeBayesAt": "2026-12-11 05:10:04 JST"};
  const VAGUE_WORDS = ["美味しい", "おいしい", "こだわり", "丁寧", "優しい", "みんな", "幅広い", "いろいろ", "高品質", "安心安全"];

  function evalTree(node, x) {
    let cur = node;
    while (cur && typeof cur.f === "number") {
      cur = x[cur.f] <= cur.t ? cur.l : cur.r;
    }
    return Number(cur?.v || 0);
  }

  function scoreLanguageDensity(text) {
    const s = String(text || "").trim();
    if (!s) return { score: 0, vagueHits: [], hasNumber: false, hasTarget: false };
    const vagueHits = VAGUE_WORDS.filter((w) => s.includes(w));
    const hasNumber = /[0-9０-９]+(%|g|ml|cm|円|分|時間|日|個|袋|歳|代|度)/i.test(s);
    const hasTarget = /(朝|夜|週末|マルシェ|手土産|晩酌|弁当|仕事帰り|子育て|農家|皮|端材|割れ|平袋|無添加)/.test(s);
    let sc = Math.min(52, s.length * 1.35) + (hasNumber ? 26 : 0) + (hasTarget ? 24 : 0) - vagueHits.length * 16;
    return { score: Math.max(5, Math.min(100, Math.round(sc))), vagueHits, hasNumber, hasTarget };
  }

  function analyzeRelationDag(nodes, edges) {
    const nList = Array.isArray(nodes) ? nodes : [];
    const eList = Array.isArray(edges) ? edges : [];
    const inDeg = Object.create(null);
    const outDeg = Object.create(null);
    const adj = Object.create(null);
    nList.forEach((n) => { inDeg[n.id] = 0; outDeg[n.id] = 0; adj[n.id] = []; });
    eList.forEach((e) => {
      if (adj[e.from] && inDeg[e.to] !== undefined && e.from !== e.to) {
        adj[e.from].push(e.to);
        outDeg[e.from] += 1;
        inDeg[e.to] += 1;
      }
    });

    const state = Object.create(null);
    let hasCycle = false;
    const dfs = (u) => {
      state[u] = 1;
      for (const v of (adj[u] || [])) {
        if (state[v] === 1) { hasCycle = true; return; }
        if (!state[v]) dfs(v);
      }
      state[u] = 2;
    };
    nList.forEach((n) => { if (!state[n.id]) dfs(n.id); });

    let rootId = "", bestRootScore = -999;
    let sinkId = "", bestSinkScore = -999;
    nList.forEach((n) => {
      const o = outDeg[n.id] || 0, i = inDeg[n.id] || 0;
      if (o + i === 0) return;
      const rScore = o * 3 - i * 2;
      if (o > 0 && rScore > bestRootScore) { bestRootScore = rScore; rootId = n.id; }
      const sScore = i * 3 - o * 2;
      if (i > 0 && sScore > bestSinkScore) { bestSinkScore = sScore; sinkId = n.id; }
    });

    return { inDeg, outDeg, hasCycle, primaryCauseId: rootId, finalEffectId: sinkId, edgeCount: eList.length };
  }

  function simulateEconomics(params) {
    const price = Math.max(0, Number(params?.priceYen ?? 580));
    const rawMat = Math.max(0, Number(params?.rawMaterialYen ?? 120));
    const yieldPct = Math.max(20, Math.min(100, Number(params?.yieldPct ?? 75)));
    const packYen = Math.max(0, Number(params?.packageYen ?? 48));
    const batchQty = Math.max(5, Number(params?.batchQty ?? 30));
    const batchMin = Math.max(10, Number(params?.batchMinutes ?? 90));
    const is3cm = params?.is3cm !== false;

    const effMatYen = Math.round(rawMat / (yieldPct / 100));
    const unitDirectCost = effMatYen + packYen;
    const handProfit = price - unitDirectCost;
    const marginPct = price > 0 ? Math.round((handProfit / price) * 100) : -100;
    const ecFee = Math.round(price * 0.1);
    const ec3cmProfit = price - ecFee - unitDirectCost - (is3cm ? 0 : 120);
    const wholesaleProfit = Math.round(price * 0.65) - unitDirectCost;
    const totalBatchProfit = handProfit * batchQty;
    const hourlyWage = Math.round((totalBatchProfit / batchMin) * 60);
    const totalBatchOutlay = unitDirectCost * batchQty;
    const breakEvenSold = price > 0 ? Math.min(batchQty + 1, Math.ceil(totalBatchOutlay / price)) : batchQty + 1;
    const maxUnsoldSafe = Math.max(0, batchQty - breakEvenSold);

    return {
      price, rawMat, yieldPct, effMatYen, packYen, unitDirectCost,
      handProfit, marginPct, ec3cmProfit, wholesaleProfit,
      batchQty, batchMin, hourlyWage, breakEvenSold, maxUnsoldSafe, is3cm
    };
  }

  function matchRecallRisks(room) {
    const clusters = PACK.signals?.recallClusters || [];
    const genre = String(room?.genre || "加工食品");
    const blob = JSON.stringify(room?.qcPipeline || {}) + " " + String(room?.title || "");
    return clusters
      .filter((c) => c.genre === "all" || c.genre === genre)
      .map((c) => ({
        ...c,
        triggered: /醤油|味噌|だし|くるみ|ナッツ|常温|平袋|シロップ|夏/.test(blob) || c.genre === genre
      }));
  }

  function predictMarketWinProb(room, eco, concreteScore, legalShieldPct, bayesOverride) {
    const m = PACK.gbdtModel;
    const bargains = PACK.signals?.bargainIngredients || [];
    const titleBlob = `${room?.title || ""} ${JSON.stringify(room?.qcPipeline?.affinity || {})}`;
    const hasSeasonHit = bargains.some((b) => b && titleBlob.includes(b));
    const seasonScore = hasSeasonHit ? 84 : 58;

    const x = [
      eco.price, eco.yieldPct, eco.is3cm ? 1 : 0, eco.marginPct,
      eco.hourlyWage, concreteScore, legalShieldPct, seasonScore
    ];
    let pred = Number(m?.baseScore || 0.52);
    const lr = Number(m?.learningRate || 0.28);
    (m?.trees || []).forEach((tr) => { pred += lr * evalTree(tr, x); });
    let prob = Math.max(0.08, Math.min(0.94, pred));

    if (bayesOverride && (bayesOverride.alpha + bayesOverride.beta) > 4) {
      const post = bayesOverride.alpha / (bayesOverride.alpha + bayesOverride.beta);
      const w = Math.min(0.65, (bayesOverride.alpha + bayesOverride.beta - 4) / 24);
      prob = prob * (1 - w) + post * w;
    }
    return {
      winPct: Math.round(prob * 100),
      seasonHit: hasSeasonHit,
      bargainIngredients: bargains.slice(0, 4),
      featureVector: x
    };
  }

  function runLocalThreeAgentAudit(stepKey, room) {
    const qc = room?.qcPipeline || {};
    const af = qc.affinity || { cards: [], nameplate: "" };
    const rl = qc.relation || { nodes: [], edges: [], mechanism: "" };
    const tr = qc.tree || { branches: [], spec: "", discard: "", eco: {} };
    const pd = qc.pdpc || { risks: [], rule: "" };

    const eco = simulateEconomics({ ...(room?.cost || {}), ...(tr.eco || {}) });
    const textBlob = [af.nameplate, rl.mechanism, tr.spec, tr.discard, pd.rule].filter(Boolean).join(" ");
    const lang = scoreLanguageDensity(textBlob);
    const dag = analyzeRelationDag(rl.nodes, rl.edges);
    const checks = Array.isArray(room?.checks) ? room.checks : [];
    const legalPct = Math.round((checks.filter((c) => c.done).length / Math.max(1, checks.length || 7)) * 100);
    const pred = predictMarketWinProb(room, eco, lang.score, legalPct);
    const band = PACK.signals?.marchePriceBands?.[room?.genre] || { sweetMin: 480, sweetMax: 880, setSweet: 1080 };

    const buyerTargetNode = stepKey === "affinity" ? "表札" : stepKey === "relation" ? (dag.primaryCauseId || "因果線") : stepKey === "tree" ? "独自仕様" : "販売失速分岐";
    let buyerCrit = "";
    if (lang.vagueHits.length) {
      buyerCrit = `『${lang.vagueHits[0]}』は逃げ言葉だ。誰が何秒で手を取る場面か数値と固有名詞で絞れ。`;
    } else if (eco.price > band.sweetMax && !/セット|2種|ギフト/.test(tr.spec || room?.title || "")) {
      buyerCrit = `単袋¥${eco.price}はマルシェ初見の上限(¥${band.sweetMax})超え。小袋お試し枠か2種食べ比べに切れ。`;
    } else {
      buyerCrit = `市況余剰(${pred.bargainIngredients.slice(0, 2).join("・")})と接続よし。袋表面3秒で食べ方が伝わる一文へ削れ。`;
    }

    let profitCrit = "";
    if (eco.yieldPct < 68) {
      profitCrit = `歩留${eco.yieldPct}%で実質原料費が¥${eco.rawMat}から¥${eco.effMatYen}に膨張中。皮・端材も可食化して回収せよ。`;
    } else if (eco.hourlyWage < 1100) {
      profitCrit = `実質時給¥${eco.hourlyWage}/hで自家労働が赤字水準。工程を削るか単価を¥${Math.ceil((eco.unitDirectCost / 0.45) / 10) * 10}へ上げろ。`;
    } else if (eco.wholesaleProfit <= 0) {
      profitCrit = `手売り粗利¥${eco.handProfit}だが卸65%掛率で¥${eco.wholesaleProfit}赤字。包材ロット単価と3cm送料壁を詰めろ。`;
    } else {
      profitCrit = `3販路黒字(時給¥${eco.hourlyWage}/h)。${eco.batchQty}個中${eco.maxUnsoldSafe}個超売れ残ると赤字転落する点だけ死守せよ。`;
    }

    const recalls = matchRecallRisks(room);
    const topRecall = recalls[0] || { risk: "加工調味料由来アレルゲン漏れ", action: "裏面原材料の全転記確認" };
    const lawCrit = legalPct < 100
      ? `表示7項目が未完(${legalPct}%)。直近回収が多い『${topRecall.risk.slice(0, 26)}』をPDPCで先に潰せ（※所轄保健所確認）。`
      : `7項目確認済だが油断禁物。保存試験日数×安全係数0.75と夏場ポスト投函変質テストをロット前に固定せよ。`;

    const optAPrice = Math.max(380, Math.round(band.sweetMin / 10) * 10);
    const optBPrice = Math.max(optAPrice + 250, Math.round(band.setSweet / 10) * 10);
    const conflictSummary = `初動勝率重視の『¥${optAPrice}小袋お試し(バイヤー推)』 vs 時給・送料回収重視の『¥${optBPrice}食べ比べ2種(採算鬼推)』`;

    return {
      stepKey,
      winPct: pred.winPct,
      agents: [
        { key: "buyer",  name: "バイヤーAI", target: buyerTargetNode, critique: buyerCrit, predPct: Math.min(88, pred.winPct + 8) },
        { key: "profit", name: "採算鬼AI",   target: `歩留${eco.yieldPct}%/時給`, critique: profitCrit, predPct: Math.max(22, pred.winPct - 9) },
        { key: "law",    name: "法規AI",     target: "表示・保存防衛", critique: lawCrit, riskCount: legalPct < 100 ? 2 : 1 }
      ],
      conflict: {
        summary: conflictSummary,
        pollQuestion: `【開発室2択】${room?.title || "新作クラフト"}、マルシェで最初に手を取るならどっち？`,
        optionA: `¥${optAPrice} 食べきり3cm平袋（まず1袋お試し）`,
        optionB: `¥${optBPrice} 定番＋味変の2袋食べ比べセット`
      }
    };
  }

  window.ENJOY_RD_ML = Object.freeze({
    pack: PACK,
    scoreLanguageDensity,
    analyzeRelationDag,
    simulateEconomics,
    matchRecallRisks,
    predictMarketWinProb,
    runLocalThreeAgentAudit
  });
})();
