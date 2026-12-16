/* Think Again: interactive modules.
 * Plain JavaScript, no dependencies, no network calls. Works from file:// and from GitHub Pages.
 * Published numbers come only from window.RESULTS (data/results.js).
 * Each interactive writes a plain-language line into its ".narrate" element explaining what just happened.
 */
(function () {
  "use strict";

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const R = window.RESULTS;

  /* ------------------------------------------------------------------ colors
   * One violet family = shared (looped) layers. Independent layers get other hues.
   * Inside a looped block of k layers, each of the k layers has its own violet shade,
   * and that shade repeats on every loop because the same weights are reused. */
  function sharedColor(j, k) {
    const l = k === 1 ? 50 : 34 + (j * 36) / (k - 1);
    return `hsl(256, 60%, ${l.toFixed(0)}%)`;
  }
  // Curated hues with no violet/purple, which is reserved for shared weights.
  const INDEP_HUES = [178, 36, 350, 100, 200, 18, 58, 160, 8, 190, 80, 28];
  function indepColor(i) {
    const h = INDEP_HUES[i % INDEP_HUES.length];
    const l = [50, 64, 38][Math.floor(i / INDEP_HUES.length) % 3];
    return `hsl(${h}, 48%, ${l}%)`;
  }
  function chipsHTML(colors, opts = {}) {
    const dense = colors.length > 40 ? " dense" : "";
    return `<div class="chips${dense}" aria-hidden="true">${colors
      .map((c, i) => {
        let cls = "chip";
        if (opts.on === i) cls += " on";
        else if (opts.doneBefore !== undefined && i < opts.doneBefore) cls += " done";
        return `<span class="${cls}" style="background:${c}"></span>`;
      })
      .join("")}</div>`;
  }

  /* ================================================================== 01 CHALLENGE */
  (function challenge() {
    const opts = [
      { id: "a", title: "Small model", k: 4, L: 1, desc: "4 layers, run once" },
      { id: "b", title: "Deep model", k: 12, L: 1, desc: "12 layers, run once" },
      { id: "c", title: "Looped model", k: 4, L: 3, desc: "4 layers, looped 3 times" }
    ];
    const wrap = $("#challengeChoices");
    wrap.innerHTML = opts
      .map((o) => {
        const shared = o.L > 1;
        const stored = range(o.k).map((j) => (shared ? sharedColor(j, o.k) : indepColor(j)));
        const applied = range(o.k * o.L).map((i) => (shared ? sharedColor(i % o.k, o.k) : indepColor(i)));
        return `<button class="choice" type="button" data-id="${o.id}" aria-pressed="false">
          <h3>${o.title}</h3>
          <p class="nt">(${o.k} ⊗ ${o.L}) · ${o.desc}</p>
          <p class="row-label">Stores ${o.k} layers</p>${chipsHTML(stored)}
          <p class="row-label">Runs ${o.k * o.L} layers</p>${chipsHTML(applied)}
        </button>`;
      })
      .join("");

    const result = $("#challengeResult");
    wrap.addEventListener("click", (e) => {
      const btn = e.target.closest(".choice");
      if (!btn) return;
      $$(".choice", wrap).forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      const o = opts.find((x) => x.id === btn.dataset.id);
      const fitsStorage = o.k <= 4;
      const fitsDepth = o.k * o.L >= 12;
      const mark = (ok) => (ok ? '<span class="ok">✓ fits</span>' : '<span class="no">✗ doesn\'t fit</span>');
      let verdict;
      if (fitsStorage && fitsDepth) verdict = "Both fit. It stores 4 layers but runs them 3 times, giving 12 layers of work.";
      else if (!fitsStorage) verdict = "Enough work, but it needs 12 layers of storage, 3× your budget.";
      else verdict = "Fits in memory, but only 4 layers of work, not 12.";
      result.innerHTML = `<p><strong>${o.title} (${o.k} ⊗ ${o.L})</strong></p>
        <ul class="checks">
          <li>Storage: ${o.k} of 4 layers ${mark(fitsStorage)}</li>
          <li>Work: ${o.k * o.L} of 12 layers ${mark(fitsDepth)}</li>
        </ul><p>${verdict}</p>`;
      result.hidden = false;
    });

    const rev = $("#challengeReveal");
    rev.addEventListener("click", () => {
      const claim = $("#challengeClaim");
      claim.hidden = !claim.hidden;
      rev.setAttribute("aria-expanded", String(!claim.hidden));
      rev.textContent = claim.hidden ? "Show the paper's main claim" : "Hide the claim";
    });
  })();

  /* ================================================================== 02 BUILDER */
  (function builder() {
    const S = { k: 4, L: 3, s: 0, timer: null };
    const kS = $("#kSlider"), LS = $("#LSlider");

    function stop() {
      clearInterval(S.timer);
      S.timer = null;
      $("#buildRun").textContent = "Run";
    }

    function render() {
      const { k, L, s } = S;
      const total = k * L;
      $("#kOut").textContent = k;
      $("#LOut").textContent = L;
      const models = [
        { title: "Small", nt: `(${k} ⊗ 1)`, stored: range(k).map(indepColor), seq: range(k).map(indepColor) },
        { title: "Looped", nt: `(${k} ⊗ ${L})`, stored: range(k).map((j) => sharedColor(j, k)), seq: range(total).map((i) => sharedColor(i % k, k)), shared: true },
        { title: "Deep", nt: `(${total} ⊗ 1)`, stored: range(total).map(indepColor), seq: range(total).map(indepColor) }
      ];
      $("#modelGrid").innerHTML = models
        .map((m) => {
          const n = m.seq.length;
          const cur = s >= 1 && s <= n ? s - 1 : undefined;
          let stat = "";
          if (s > 0 && s <= n) stat = m.shared ? `Pass ${Math.ceil(s / k)} of ${L}, reusing layer ${((s - 1) % k) + 1}` : `Running layer ${s}`;
          else if (s > n) stat = `Done: ${n} layers of work.`;
          const storedOn = m.shared && cur !== undefined ? cur % k : cur;
          return `<article class="model${m.shared ? " featured" : ""}">
            <h3>${m.title} <span class="nt-inline">${m.nt}</span></h3>
            <p class="row-label">Stores <strong>${m.stored.length}</strong> layer${m.stored.length > 1 ? "s" : ""}</p>
            ${chipsHTML(m.stored, { on: storedOn })}
            <p class="row-label">Runs <strong>${n}</strong> layer${n > 1 ? "s" : ""}</p>
            ${chipsHTML(m.seq, { on: cur, doneBefore: Math.min(s, n + 1) - (cur !== undefined ? 1 : 0) })}
            <p class="stat">${stat}</p>
          </article>`;
        })
        .join("");

      const save = Math.round(100 * (1 - 1 / L));
      $("#buildNarrate").innerHTML =
        L === 1
          ? `With <strong>L = 1</strong> there's no loop, so the looped model is just the small model.`
          : `The looped model <strong>stores ${k}</strong> layers like the small model, but <strong>runs ${total}</strong> like the deep model. That's ${save}% less memory for the same amount of work.`;
    }

    kS.addEventListener("input", () => { stop(); S.k = +kS.value; S.s = 0; render(); });
    LS.addEventListener("input", () => { stop(); S.L = +LS.value; S.s = 0; render(); });
    $("#buildReset").addEventListener("click", () => { stop(); S.s = 0; render(); });
    $("#buildRun").addEventListener("click", () => {
      if (S.timer) return stop();
      if (S.s > S.k * S.L) S.s = 0;
      if (reduceMotion()) { S.s = S.k * S.L + 1; render(); return; }
      $("#buildRun").textContent = "Pause";
      const delay = Math.max(60, Math.min(260, 2600 / (S.k * S.L)));
      S.timer = setInterval(() => {
        S.s++;
        render();
        if (S.s > S.k * S.L) stop();
      }, delay);
    });
    render();
  })();

  /* ================================================================== 03 FORWARD PASS
   * A genuine (tiny, untrained) pre-norm transformer block, computed in the browser. */
  (function forwardPass() {
    const D = 8, DFF = 16, L = 3;
    const TOKENS = ["3", "+", "5", "="];
    const VOCAB = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "+", "="];

    function mulberry32(a) {
      return function () {
        a |= 0; a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function randn(r) { let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
    const randMat = (rows, cols, r, sc) => range(rows).map(() => range(cols).map(() => randn(r) * sc));
    const matmul = (A, B) => A.map((row) => range(B[0].length).map((j) => row.reduce((s, x, i) => s + x * B[i][j], 0)));
    const add = (A, B) => A.map((row, i) => row.map((x, j) => x + B[i][j]));
    const layerNorm = (H) => H.map((row) => {
      const m = row.reduce((a, b) => a + b, 0) / row.length;
      const v = row.reduce((a, b) => a + (b - m) ** 2, 0) / row.length;
      return row.map((x) => (x - m) / Math.sqrt(v + 1e-5));
    });
    const softmax = (v) => { const mx = Math.max(...v); const e = v.map((x) => Math.exp(x - mx)); const s = e.reduce((a, b) => a + b, 0); return e.map((x) => x / s); };
    const gelu = (x) => 0.5 * x * (1 + Math.tanh(0.7978845608 * (x + 0.044715 * x ** 3)));
    function fingerprint(M) {
      let h = 2166136261;
      M.flat().forEach((x) => { h ^= Math.round(x * 1e4) & 0xffff; h = Math.imul(h, 16777619); });
      return ("0000" + (h >>> 0).toString(16)).slice(-4);
    }

    const blockCache = {};
    function block(seed) {
      if (blockCache[seed]) return blockCache[seed];
      const r = mulberry32(seed), s = 1 / Math.sqrt(D);
      const b = { seed, Wq: randMat(D, D, r, s), Wk: randMat(D, D, r, s), Wv: randMat(D, D, r, s), Wo: randMat(D, D, r, 0.7 * s), W1: randMat(D, DFF, r, s), W2: randMat(DFF, D, r, 0.7 / Math.sqrt(DFF)) };
      b.id = fingerprint(b.Wq.concat(b.W1));
      return (blockCache[seed] = b);
    }
    const r0 = mulberry32(7);
    const EMB = randMat(VOCAB.length, D, r0, 1);
    const POS = randMat(TOKENS.length, D, r0, 0.5);
    const HEAD = randMat(D, 10, r0, 1 / Math.sqrt(D));

    function attention(b, X) {
      const Q = matmul(X, b.Wq), K = matmul(X, b.Wk), V = matmul(X, b.Wv);
      const P = Q.map((q, i) => softmax(K.map((kk, j) => (j <= i ? q.reduce((s, x, d) => s + x * kk[d], 0) / Math.sqrt(D) : -Infinity))));
      return matmul(matmul(P, V), b.Wo);
    }
    const ffn = (b, X) => matmul(matmul(X, b.W1).map((r) => r.map(gelu)), b.W2);

    const CODE = {
      shared: [
        ['<span class="kw">shared_block</span> = TransformerBlock()', "built ONCE"],
        ["h = embed(tokens) + positions", ""],
        ['<span class="kw">for</span> t <span class="kw">in</span> range(L):', "same weights each time"],
        ["    h = h + <span class=\"kw\">shared_block</span>.attn(norm(h))", ""],
        ["    h = h + <span class=\"kw\">shared_block</span>.ffn(norm(h))", ""],
        ["logits = output_head(norm(h[-1]))", ""],
        ["probs = softmax(logits)", ""]
      ],
      indep: [
        ['layers = [TransformerBlock() <span class="kw">for</span> _ <span class="kw">in</span> range(L)]', "L weight sets"],
        ["h = embed(tokens) + positions", ""],
        ['<span class="kw">for</span> t <span class="kw">in</span> range(L):', "different weights each time"],
        ["    h = h + layers[t].attn(norm(h))", ""],
        ["    h = h + layers[t].ffn(norm(h))", ""],
        ["logits = output_head(norm(h[-1]))", ""],
        ["probs = softmax(logits)", ""]
      ]
    };
    const STAGE = { 1: "weights", 2: "embed", 3: "loop", 4: "attn", 5: "ffn", 6: "head", 7: "softmax" };

    const S = { mode: "shared", idx: 0, timer: null };
    const STEPS = (() => {
      const out = [{ line: 1 }, { line: 2 }];
      range(L).forEach((t) => [3, 4, 5].forEach((line) => out.push({ line, t })));
      out.push({ line: 6 }, { line: 7 });
      return out;
    })();
    const blocks = () => (S.mode === "shared" ? [block(101)] : range(L).map((t) => block(101 + t)));

    function compute() {
      const st = { line: null, H: null, probs: null, pass: 0, bi: null, created: false };
      const bl = blocks();
      let logits;
      for (let i = 0; i < S.idx; i++) {
        const step = STEPS[i];
        st.line = step.line;
        switch (step.line) {
          case 1: st.created = true; break;
          case 2: st.H = add(TOKENS.map((t) => EMB[VOCAB.indexOf(t)]), POS); break;
          case 3: st.pass = step.t + 1; st.bi = S.mode === "shared" ? 0 : step.t; break;
          case 4: st.H = add(st.H, attention(bl[st.bi], layerNorm(st.H))); break;
          case 5: st.H = add(st.H, ffn(bl[st.bi], layerNorm(st.H))); break;
          case 6: logits = matmul(layerNorm([st.H[st.H.length - 1]]), HEAD)[0]; break;
          case 7: st.probs = softmax(logits); break;
        }
      }
      return st;
    }

    function narrate(st) {
      const shared = S.mode === "shared";
      const id = blocks()[st.bi ?? 0].id;
      switch (st.line) {
        case null: return "Press <strong>Step</strong> to run the first line.";
        case 1: return shared ? "Create <strong>one</strong> block of weights. It will be reused on every pass and never changes."
                              : `Create <strong>${L} separate</strong> blocks of weights, one for each layer.`;
        case 2: return "Turn each token into a list of 8 numbers, plus its position. That grid is the <strong>hidden state h</strong>.";
        case 3: return `Start pass ${st.pass} of ${L}, using ${shared ? `the <strong>same</strong> block (ID ${id})` : `<code>layers[${st.pass - 1}]</code>, with its <strong>own</strong> weights (ID ${id})`}.`;
        case 4: return "<strong>Attention:</strong> each token looks back at earlier tokens and mixes in their information. The result is added to h, so the heatmap changes.";
        case 5: return `<strong>Feed-forward:</strong> a small network updates each token's numbers on its own. Pass ${st.pass} is done${st.pass < L ? ", and h goes back into the loop" : ""}.`;
        case 6: return "Use the last token's numbers to score every possible next token.";
        case 7: {
          const top = st.probs.indexOf(Math.max(...st.probs));
          return `Turn the scores into probabilities. Top guess: <strong>${top}</strong> (${(st.probs[top] * 100).toFixed(0)}%). The weights are random, so this guess means nothing. What matters is how the computation flows.`;
        }
      }
      return "";
    }

    function heatColor(v) {
      const a = Math.min(1, Math.abs(v) / 2.2);
      return v >= 0 ? `rgba(27,138,138,${a.toFixed(3)})` : `rgba(194,119,43,${a.toFixed(3)})`;
    }

    function render() {
      const st = compute();
      const total = STEPS.length;
      $("#fpCode").innerHTML = CODE[S.mode]
        .map(([code, cm], i) => `<span class="ln${st.line === i + 1 ? " cur" : ""}"><span class="no">${i + 1}</span>${code}${cm ? `   <span class="cm"># ${cm}</span>` : ""}</span>`)
        .join("");
      $("#fpStatus").textContent = S.idx === 0 ? "" : S.idx >= total ? "done" : st.pass ? `pass ${st.pass} of ${L}` : "";
      $("#fpNarrate").innerHTML = narrate(st);

      const stage = st.line ? STAGE[st.line] : null;
      const p = (id, label) => `<span class="pipe${stage === id ? " on" : ""}">${label}</span>`;
      const arrow = '<span class="pipe-arrow" aria-hidden="true">→</span>';
      $("#fpPipeline").innerHTML = `${p("embed", "embed")}${arrow}
        <span class="pipe-block${S.mode === "indep" ? " indep" : ""}">${p("attn", "attention")}${p("ffn", "feed-forward")}
        <span class="times">${S.mode === "shared" ? `× ${L}, same block` : `${L} different layers`}</span></span>${arrow}${p("head", "output")}`;

      const bl = blocks();
      $("#fpWeights").innerHTML = st.created
        ? bl.map((b, i) => `<span class="wobj${st.bi === i && st.pass ? " on" : ""}"><i style="background:${S.mode === "shared" ? "var(--violet)" : indepColor(i)}"></i>${S.mode === "shared" ? "shared_block" : `layers[${i}]`} · ID ${b.id}</span>`).join("") +
          `<p class="wcount">${bl.length} block${bl.length > 1 ? "s" : ""} stored.</p>`
        : '<p class="empty">Nothing yet.</p>';

      $("#fpHidden").innerHTML = st.H
        ? st.H.map((row, i) => `<span>${TOKENS[i]}</span><div class="heat-row" style="grid-template-columns:repeat(${D},1fr)">${row.map((v) => `<span class="cell" title="${v.toFixed(2)}" style="background:${heatColor(v)}"></span>`).join("")}</div>`).join("")
        : '<p class="empty" style="grid-column:1/-1">Appears at line 2.</p>';
      $("#fpStep").disabled = S.idx >= total;
    }

    function stop() { clearInterval(S.timer); S.timer = null; $("#fpRun").textContent = "Run to end"; }
    $$('input[name="fpMode"]').forEach((r) => r.addEventListener("change", () => { stop(); S.mode = r.value; S.idx = 0; render(); }));
    $("#fpStep").addEventListener("click", () => { stop(); S.idx++; render(); });
    $("#fpReset").addEventListener("click", () => { stop(); S.idx = 0; render(); });
    $("#fpRun").addEventListener("click", () => {
      if (S.timer) return stop();
      if (S.idx >= STEPS.length) S.idx = 0;
      if (reduceMotion()) { S.idx = STEPS.length; render(); return; }
      $("#fpRun").textContent = "Pause";
      S.timer = setInterval(() => { S.idx++; render(); if (S.idx >= STEPS.length) stop(); }, 900);
    });
    render();
  })();

  /* ================================================================== 04 REDUCTION GAME */
  (function reduction() {
    const S = { n: 8, rows: [], r: 0, predicted: null };
    const done = () => S.rows[S.r].length === 1;
    const say = (html) => { $("#redNarrate").innerHTML = html; };

    function newGame() {
      S.rows = [range(S.n).map(() => 10 + Math.floor(Math.random() * 90))];
      S.rows.push(Array(S.n / 2).fill(null));
      S.r = 0;
      say(`<strong>${S.n} numbers.</strong> Click a highlighted pair to add it, or press <em>Run one round</em> to add every pair at once.`);
      render();
    }
    function finishRoundIfFull() {
      const next = S.rows[S.r + 1];
      if (!next || next.some((v) => v === null)) return false;
      S.r++;
      if (S.rows[S.r].length > 1) S.rows.push(Array(S.rows[S.r].length / 2).fill(null));
      else S.rows.length = S.r + 1;
      return true;
    }
    function afterRound() {
      if (done()) {
        const rounds = Math.log2(S.n);
        let pred = "";
        if (S.predicted !== null) pred = S.predicted === rounds ? ` You guessed ${S.predicted}: correct!` : ` You guessed ${S.predicted}.`;
        say(`<strong>Done in ${rounds} rounds.</strong>${pred} Adding one number at a time would take ${S.n - 1} steps. Each round did all of its additions at once, and every round used the same rule.`);
      } else {
        const len = S.rows[S.r].length;
        say(`<strong>Round ${S.r} done:</strong> ${len * 2} numbers became ${len}. Same rule again next round.`);
      }
    }
    function sumPair(p) {
      if (done() || S.rows[S.r + 1][p] !== null) return;
      S.rows[S.r + 1][p] = S.rows[S.r][2 * p] + S.rows[S.r][2 * p + 1];
      if (finishRoundIfFull()) afterRound();
      render();
    }
    function runRound() {
      if (done()) return;
      const cur = S.rows[S.r], next = S.rows[S.r + 1];
      next.forEach((v, p) => { if (v === null) next[p] = cur[2 * p] + cur[2 * p + 1]; });
      finishRoundIfFull();
      afterRound();
      render();
    }

    function render() {
      $("#redBoard").innerHTML = S.rows.map((row, i) => {
        const label = i === 0 ? "Start" : `Round ${i}`;
        let cells;
        if (i === S.r && !done()) {
          const next = S.rows[i + 1];
          cells = range(row.length / 2).map((p) => {
            const used = next[p] !== null;
            return `<button class="pair${used ? " used" : ""}" data-p="${p}" ${used ? "disabled" : ""} aria-label="Add ${row[2 * p]} and ${row[2 * p + 1]}"><span class="num">${row[2 * p]}</span><span class="num">${row[2 * p + 1]}</span></button>`;
          }).join("");
        } else {
          cells = row.map((v) => `<span class="num${v === null ? " unknown" : ""}${row.length === 1 && v !== null ? " final" : ""}">${v === null ? "?" : v}</span>`).join("");
        }
        return `<div class="red-row"><span class="red-label">${label}</span><div class="red-cells">${cells}</div></div>`;
      }).join("");
      $("#redRound").disabled = done();
    }

    $("#redBoard").addEventListener("click", (e) => { const b = e.target.closest(".pair"); if (b && !b.disabled) sumPair(+b.dataset.p); });
    $("#redRound").addEventListener("click", runRound);
    $("#redNew").addEventListener("click", newGame);
    $("#redLock").addEventListener("click", () => {
      const v = parseInt($("#redPredict").value, 10);
      if (!Number.isFinite(v) || v < 1) { $("#redPredict").focus(); return; }
      S.predicted = v;
      $("#redLock").textContent = `Locked: ${v}`;
    });
    $$('input[name="redN"]').forEach((r) => r.addEventListener("change", () => {
      S.n = +r.value; S.predicted = null; $("#redLock").textContent = "Lock in"; $("#redPredict").value = ""; newGame();
    }));

    const ds = $("#depthSlider");
    function depth() {
      const n = 2 ** +ds.value;
      $("#depthN").textContent = n;
      const serial = n - 1, loops = Math.ceil(Math.log2(n)), max = 1023;
      $("#depthBars").innerHTML = `
        <div class="dbar"><span>One at a time</span><span class="track"><span class="fill serial" style="width:${Math.max(0.4, (100 * serial) / max)}%"></span></span><strong>${serial}</strong></div>
        <div class="dbar"><span>Rounds (log₂ n)</span><span class="track"><span class="fill loop" style="width:${Math.max(0.4, (100 * loops) / max)}%"></span></span><strong>${loops}</strong></div>`;
    }
    ds.addEventListener("input", depth);
    depth();
    newGame();
  })();

  /* ================================================================== 05 SYNTHETIC (Table 1)
   * The 1-layer model is "looped" step by step; the deep model is the fixed reference. */
  (function synthetic() {
    const SEQ = { addition: ["1x1", "1x12"], phop: ["1x1", "1x6"], igsm: ["1x1", "1x2", "1x4", "1x8"] };
    const DEEP = { addition: "12x1", phop: "6x1", igsm: "8x1" };
    const S = { task: "addition", i: 0, guess: null };
    const loopsOf = (id) => +id.split("x")[1];

    function render() {
      const T = R.table1[S.task];
      const find = (id) => T.game.find((g) => g.id === id);
      const seq = SEQ[S.task];
      const cur = find(seq[S.i]);
      const deep = find(DEEP[S.task]);
      const deepLayers = +DEEP[S.task].split("x")[0];
      const atEnd = S.i === seq.length - 1;
      const next = atEnd ? null : loopsOf(seq[S.i + 1]);
      const L = loopsOf(cur.id);

      const guesses = [["yes", "Yes, it catches up"], ["partly", "Partly"], ["no", "No, it stays far behind"]];
      const guessHTML = `<div class="guess-row"><span>Prediction: if we loop the 1-layer model, will it catch up to the deep model?</span>
        <div class="buttons">${guesses.map(([v, t]) => `<button class="btn ghost guess" data-guess="${v}" aria-pressed="${S.guess === v}">${t}</button>`).join("")}</div></div>`;

      let msg;
      if (S.i === 0) msg = `Right now the 1-layer model runs <strong>once</strong> and scores <strong>${cur.acc.toFixed(1)}%</strong>. The deep model has ${deepLayers}× the weights and scores <strong>${deep.acc.toFixed(1)}%</strong>. ${T.chance}`;
      else {
        msg = `Same single layer, now looped <strong>${L}×</strong>: <strong>${cur.acc.toFixed(1)}%</strong>. It still stores 1 layer, but now does ${L} layers of work.`;
        if (atEnd) {
          const verdict = S.guess === "yes" ? " Your prediction was right." : S.guess ? " It caught up, so the answer was “yes”." : "";
          msg += ` That ${cur.acc >= deep.acc ? "ties" : "nearly matches"} the deep model (${deep.acc.toFixed(1)}%) with 1/${deepLayers} of the weights.${verdict}`;
        }
      }

      const fullCols = T.columns.map((c) => `<th scope="col">${c}</th>`).join("");
      const fullRows = T.full.map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td>${r.slice(2).map((v) => `<td>${v.toFixed(1)}</td>`).join("")}</tr>`).join("");

      $("#synPanel").innerHTML = `
        <div class="syn-meta"><h3>${T.title}</h3><span class="muted">${T.metric} · ${T.source}</span></div>
        ${guessHTML}
        <div class="bars two">
          <div class="vbar ${L > 1 ? "shared" : "small"}">
            <div class="col"><div class="fill" style="height:${Math.max(1, cur.acc)}%"></div><span class="val">${cur.acc.toFixed(1)}%</span></div>
            <div class="bar-label"><strong>1 layer${L > 1 ? `, looped ${L}×` : ", run once"}</strong><br><span class="muted">stores 1 · runs ${L}</span></div>
          </div>
          <div class="vbar indep">
            <div class="col"><div class="fill" style="height:${Math.max(1, deep.acc)}%"></div><span class="val">${deep.acc.toFixed(1)}%</span></div>
            <div class="bar-label"><strong>Deep: ${deepLayers} separate layers</strong><br><span class="muted">stores ${deepLayers} · runs ${deepLayers}</span></div>
          </div>
        </div>
        <div class="buttons">
          <button class="btn" id="synLoop" ${atEnd ? "disabled" : ""}>${atEnd ? "Fully looped" : `Loop it ${next}×`}</button>
          <button class="btn ghost" id="synReset">Reset</button>
        </div>
        <p class="narrate" aria-live="polite">${msg}</p>
        <details style="margin-top:12px"><summary>See every model in ${T.source} for this task</summary>
          <p class="muted" style="font-size:0.85rem">“Params / FLOPs” = layers stored / layers run, relative to one layer.</p>
          <div class="table-wrap"><table class="data"><thead><tr><th scope="col">Model</th><th scope="col">Params / FLOPs</th>${fullCols}</tr></thead><tbody>${fullRows}</tbody></table></div>
        </details>`;
    }

    $("#synPanel").addEventListener("click", (e) => {
      const g = e.target.closest(".guess");
      if (g) { S.guess = g.dataset.guess; render(); return; }
      if (e.target.id === "synLoop") { S.i++; render(); }
      if (e.target.id === "synReset") { S.i = 0; S.guess = null; render(); }
    });
    $$("#synthetic .tab").forEach((t) => t.addEventListener("click", () => {
      $$("#synthetic .tab").forEach((x) => x.setAttribute("aria-selected", String(x === t)));
      S.task = t.dataset.task; S.i = 0; S.guess = null; render();
    }));
    render();
  })();

  /* ================================================================== 06 LANGUAGE MODELS (Table 2)
   * The learner predicts big vs. looped for each category; the small model appears only in the reveal. */
  (function language() {
    const T = R.table2;
    const CATS = [{ key: "ppl", label: "Predicting text", note: "perplexity · lower is better", lower: true }].concat(
      T.groups.map((g) => ({ key: g.key, label: g.label, note: g.note }))
    );
    const S = { k: 12, picks: {}, revealed: false };

    function render() {
      const big = T.baseline, b = T.budgets[S.k], loop = b.loop, small = b.base;
      const L = 24 / S.k;
      const cards = CATS.map((c) => {
        const bv = big[c.key], lv = loop[c.key], sv = small[c.key];
        const winner = c.lower ? (lv < bv ? "loop" : "big") : lv > bv ? "loop" : "big";
        const pick = S.picks[c.key];
        let body;
        if (!S.revealed) {
          body = `<label><input type="radio" name="lm-${c.key}" value="big" ${pick === "big" ? "checked" : ""}> Big (24 layers)</label>
                  <label><input type="radio" name="lm-${c.key}" value="loop" ${pick === "loop" ? "checked" : ""}> Looped (${S.k} × ${L})</label>`;
        } else {
          const scale = c.lower ? 12 : 60;
          const bar = (name, v, cls, isWin) => `<div class="hbar${isWin ? " win" : ""}"><span>${name}</span><span class="track"><span class="fill ${cls}" style="width:${(100 * v) / scale}%"></span></span><span>${c.lower ? v.toFixed(2) : v.toFixed(1)}</span></div>`;
          body = bar("Big", bv, "c-base24", winner === "big") + bar("Looped", lv, "c-loop", winner === "loop") + bar("Small", sv, "c-basek", false) +
            `<p class="verdict">${pick ? (pick === winner ? '<span class="ok">✓ You called it</span>' : '<span class="no">✗ Not quite</span>') : ""} ${winner === "loop" ? "Looped wins" : "Big wins"}</p>` +
            (c.lower ? "" : `<p class="gap">Looping closes ${b.gap[c.key]}% of the small→big gap</p>`);
        }
        return `<div class="lm-group${c.lower ? " ppl" : ""}"><h4>${c.label}</h4><p class="note">${c.note}</p>${body}</div>`;
      }).join("");

      let summary = "";
      if (S.revealed) {
        const wins = T.groups.filter((g) => loop[g.key] > big[g.key]).map((g) => g.label.toLowerCase());
        summary = `<p class="narrate">The looped model stores only <strong>${S.k} layers</strong> (vs. 24) and is <strong>worse at predicting text</strong> (${loop.ppl.toFixed(2)} vs ${big.ppl.toFixed(2)}).
          ${wins.length ? `Yet it <strong>beats</strong> the big model on ${wins.join(" and ")}.` : "It doesn't beat the big model here, but it closes most of the gap on reasoning categories."}
          Look at the “% of gap” lines: the gains are largest on reasoning and smallest on closed-book facts.</p>`;
      }

      $("#lmPanel").innerHTML = `
        <div class="lm-key"><span><i style="background:#2f8f8a"></i>Big: stores 24, runs 24</span><span><i style="background:var(--violet)"></i>Looped: stores ${S.k}, runs 24</span>${S.revealed ? `<span><i style="background:#b9a98f"></i>Small: stores ${S.k}, runs ${S.k}</span>` : ""}</div>
        <div class="lm-groups">${cards}</div>
        <div class="buttons">
          <button class="btn" id="lmReveal" ${S.revealed ? "disabled" : ""}>Reveal</button>
          <button class="btn ghost" id="lmReset">Reset</button>
        </div>
        ${summary}`;
    }

    $("#lmPanel").addEventListener("change", (e) => { const r = e.target; if (r.name && r.name.startsWith("lm-")) S.picks[r.name.slice(3)] = r.value; });
    $("#lmPanel").addEventListener("click", (e) => {
      if (e.target.id === "lmReveal") { S.revealed = true; render(); }
      if (e.target.id === "lmReset") { S.picks = {}; S.revealed = false; render(); }
    });
    $$("#language .tab").forEach((t) => t.addEventListener("click", () => {
      $$("#language .tab").forEach((x) => x.setAttribute("aria-selected", String(x === t)));
      S.k = +t.dataset.k; S.picks = {}; S.revealed = false; render();
    }));
    render();
  })();

  /* ================================================================== 07 TWO WAYS TO THINK (illustration) */
  (function latent() {
    const Q = ["23", "+", "48", "+", "17", "+", "12", "="];
    const COT = ["23+48=71", "71+17=88", "88+12=100"];
    const STEPS = 3;
    const S = { s: 0, fresh: false };

    // deterministic pseudo-random values for the ILLUSTRATIVE vectors
    function vals(key) {
      let h = 2166136261;
      for (const c of key) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
      return range(5).map(() => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 2000) / 1000 - 1; });
    }
    const col = (v) => (v >= 0 ? `rgba(27,138,138,${(0.15 + 0.85 * v).toFixed(2)})` : `rgba(194,119,43,${(0.15 + 0.85 * -v).toFixed(2)})`);
    const vecHTML = (key) => `<span class="vec" aria-hidden="true">${vals(key).map((v) => `<i style="background:${col(v)}"></i>`).join("")}</span>`;
    const tok = (text, cls, key) => `<span class="tok ${cls}" title="${text}">${vecHTML(key)}<span>${text}</span></span>`;

    function render() {
      const s = S.s;
      // CoT: earlier positions never change (causal attention); each step appends one new token
      let cot = Q.map((t, i) => tok(t, "", `q${i}${t}`))
        .concat(COT.slice(0, s).map((t, i) => tok(t, `thought${S.fresh && i === s - 1 ? " fresh" : ""}`, `c${i}${t}`)));
      if (s === STEPS) cot.push('<span class="tok answer fresh"><span>→ 100</span></span>');
      $("#ltCot").innerHTML = cot.join("");
      $("#ltCotMeters").innerHTML = `<span>Passes: <strong>${s}</strong></span><span>Length: <strong>${Q.length + s}</strong> tokens</span>`;

      // Looped: fixed sequence; every pass updates every position's vector
      let loop = Q.map((t, i) => tok(t, S.fresh ? "pulse" : "", `l${s}p${i}${t}`));
      if (s === STEPS) loop.push('<span class="tok answer fresh"><span>→ 100</span></span>');
      $("#ltLoop").innerHTML = loop.join("");
      $("#ltLoopMeters").innerHTML = `<span>Passes: <strong>${s}</strong></span><span>Length: <strong>${Q.length}</strong> tokens</span>`;

      let msg;
      if (s === 0) msg = "Both start with the same 8 question tokens. Each token carries a vector (the small colored column) that the model works with.";
      else {
        msg = `<strong>Step ${s}.</strong> Chain-of-thought wrote one new token, “${COT[s - 1]}”, so its sequence grew to ${Q.length + s}. Its old vectors stayed the same. The looped model ran its block again and <strong>updated all 8 vectors</strong>, while its length stayed at 8.`;
        if (s === STEPS) msg += " Both reach the answer, 100: one by writing its steps, the other by keeping them hidden.";
      }
      $("#ltNarrate").innerHTML = msg;
      $("#ltStep").disabled = s >= STEPS;
      S.fresh = false;
    }

    $("#ltStep").addEventListener("click", () => { if (S.s < STEPS) { S.s++; S.fresh = true; render(); } });
    $("#ltReset").addEventListener("click", () => { S.s = 0; render(); });
    render();
  })();

  /* ================================================================== 08 REGULARIZATION */
  (function regularize() {
    const START = 70;
    const S = { angle: START, lambda: 1, last: null };
    const BASE = 20; // degrees, direction of block 1
    const svg = $("#regSvg");
    const pt = (deg, r) => [r * Math.cos((deg * Math.PI) / 180), -r * Math.sin((deg * Math.PI) / 180)];

    function render() {
      const a = BASE, b = BASE + S.angle;
      const [ax, ay] = pt(a, 95), [bx, by] = pt(b, 95);
      const [m1x, m1y] = pt(a, 34), [m2x, m2y] = pt(b, 34);
      const [lx, ly] = pt(BASE + S.angle / 2, 50);
      const cos = Math.cos((S.angle * Math.PI) / 180);
      svg.innerHTML = `<title id="regSvgTitle">Two weight vectors ${S.angle.toFixed(0)} degrees apart, similarity ${cos.toFixed(2)}.</title>
        <defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker></defs>
        <circle r="100" fill="none" stroke="#ddd5c8" stroke-dasharray="3 4"/>
        <path d="M ${m1x} ${m1y} A 34 34 0 0 0 ${m2x} ${m2y}" fill="none" stroke="#7a7486" stroke-width="1.5"/>
        <text x="${lx}" y="${ly}" font-size="11" text-anchor="middle" fill="#4a4558">${S.angle.toFixed(0)}°</text>
        <line x1="0" y1="0" x2="${ax}" y2="${ay}" stroke="#2f8f8a" stroke-width="4" marker-end="url(#ah)"/>
        <line x1="0" y1="0" x2="${bx}" y2="${by}" stroke="#c48a2c" stroke-width="4" marker-end="url(#ah)"/>
        <text x="${ax * 1.08}" y="${ay * 1.08 + 16}" font-size="11" fill="#2f8f8a" text-anchor="${ax >= 0 ? "start" : "end"}">block 1</text>
        <text x="${bx * 1.08}" y="${by * 1.08 - 8}" font-size="11" fill="#c48a2c" text-anchor="${bx >= 0 ? "start" : "end"}">block 2</text>`;

      $("#regLambdaOut").textContent = S.lambda;
      $("#regReadout").innerHTML = `<dt>Similarity (cosine)</dt><dd>${cos.toFixed(2)} <span class="muted">· 1.00 = same direction</span></dd>
        <dt>Blocks stored</dt><dd>2 <span class="muted">· nudging saves no memory</span></dd>`;

      let msg;
      if (S.last === null) msg = "The two blocks start out pointing in different directions, because they learned different things.";
      else if (S.lambda === 0) msg = "With <strong>λ = 0</strong> there's no nudge, so nothing changes. That's ordinary training.";
      else if (cos > 0.98) msg = "They now point almost the same way, like a looped model, but they're still <strong>two separate blocks</strong> that can differ slightly.";
      else msg = `The nudge turned block 2 by <strong>${S.last.toFixed(1)}°</strong> toward block 1. A bigger λ gives a bigger nudge.`;
      $("#regNarrate").innerHTML = msg;

      const zone = S.lambda === 0 ? 0 : S.angle < 0.5 ? 2 : 1;
      $$(".spec-cell").forEach((c) => c.classList.toggle("on", +c.dataset.zone === zone));
    }

    $("#regLambda").addEventListener("input", (e) => { S.lambda = +e.target.value; render(); });
    $("#regStep").addEventListener("click", () => {
      const th = (S.angle * Math.PI) / 180;
      const nextAngle = Math.max(0, ((th - 0.05 * S.lambda * Math.sin(th)) * 180) / Math.PI);
      S.last = S.angle - nextAngle;
      S.angle = nextAngle;
      render();
    });
    $("#regReset").addEventListener("click", () => { S.angle = START; S.lambda = 1; S.last = null; $("#regLambda").value = 1; render(); });
    render();

    // Table 3
    const rows = R.table3.rows, base = rows[0];
    const keys = ["ppl", "closed", "open", "math", "all", "prim"];
    $("#t3Table tbody").innerHTML = rows.map((r, i) => `<tr class="${r.highlight ? "hl" : ""}"><th scope="row">${r.label}</th>${keys.map((k) => {
      const better = i > 0 && (k === "ppl" ? r[k] < base[k] : r[k] > base[k]);
      return `<td class="${better ? "better" : ""}">${k === "ppl" ? r[k].toFixed(2) : r[k].toFixed(1)}</td>`;
    }).join("")}</tr>`).join("");
  })();

  /* ================================================================== 09 DISCUSSION */
  (function discuss() {
    let timer = null, left = 0;
    const btn = $("#discTimer"), clock = $("#discClock");
    btn.addEventListener("click", () => {
      if (timer) { clearInterval(timer); timer = null; btn.textContent = "Start 30-second timer"; clock.textContent = ""; return; }
      left = 30; clock.textContent = "30s"; btn.textContent = "Stop timer";
      timer = setInterval(() => {
        left--;
        clock.textContent = left > 0 ? `${left}s` : "Time's up. What did you choose?";
        if (left <= 0) { clearInterval(timer); timer = null; btn.textContent = "Start 30-second timer"; }
      }, 1000);
    });
    const rev = $("#discReveal");
    rev.addEventListener("click", () => {
      const a = $("#discAnswer");
      a.hidden = !a.hidden;
      rev.setAttribute("aria-expanded", String(!a.hidden));
      rev.textContent = a.hidden ? "Reveal answer" : "Hide answer";
    });
  })();

  /* ================================================================== citation, nav, progress */
  $("#citation").textContent = R.citation;

  const fill = $("#progressFill");
  function onScroll() {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    fill.style.width = `${max > 0 ? (100 * h.scrollTop) / max : 0}%`;
  }
  document.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const links = $$("#navlist a");
  const byId = Object.fromEntries(links.map((a) => [a.getAttribute("href").slice(1), a]));
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting && byId[en.target.id]) {
        links.forEach((a) => a.classList.remove("active"));
        const nav = $("#navlist"), a = byId[en.target.id];
        a.classList.add("active");
        nav.scrollLeft += a.getBoundingClientRect().left - nav.getBoundingClientRect().left - nav.clientWidth / 2 + a.offsetWidth / 2;
      }
    });
  }, { rootMargin: "-40% 0px -55% 0px" });
  $$("section.exhibit").forEach((s) => obs.observe(s));
})();
