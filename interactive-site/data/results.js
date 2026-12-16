/*
 * Benchmark values transcribed from:
 *   Saunshi, Dikkala, Li, Kumar & Reddi (2025). "Reasoning with Latent Thoughts:
 *   On the Power of Looped Transformers." ICLR 2025.
 *
 * Notation: "k x L" means a k-layer block looped L times, written (k ⊗ L) in the paper.
 * Every value below is copied from the table named in `source`. Accuracies are percentages.
 * Loaded as a plain script (window.RESULTS) so the site also works from file:// with no server.
 */
window.RESULTS = {
  citation:
    "Saunshi, N., Dikkala, N., Li, Z., Kumar, S., & Reddi, S. J. (2025). Reasoning with Latent Thoughts: On the Power of Looped Transformers. International Conference on Learning Representations (ICLR 2025).",

  // ---------------------------------------------------------------- Table 1
  table1: {
    addition: {
      source: "Table 1 (left)",
      title: "Addition of 32 three-digit numbers",
      metric: "Exact-match accuracy, n = 32 operands",
      chance: "No meaningful chance baseline (the answer must be exactly right).",
      // the anonymous-bar game uses these three
      game: [
        { id: "1x1", label: "1 layer, run once (1⊗1)", params: "1x", flops: "1x", acc: 0.0 },
        { id: "1x12", label: "1 layer looped 12× (1⊗12)", params: "1x", flops: "12x", acc: 99.6 },
        { id: "12x1", label: "12 distinct layers (12⊗1)", params: "12x", flops: "12x", acc: 100.0 }
      ],
      columns: ["n = 24", "n = 32"],
      full: [
        ["Base (12⊗1)", "12x / 12x", 100.0, 100.0],
        ["Base (1⊗1)", "1x / 1x", 0.1, 0.0],
        ["Loop (1⊗12)", "1x / 12x", 99.9, 99.6],
        ["Base (2⊗1)", "2x / 2x", 49.3, 38.8],
        ["Loop (2⊗6)", "2x / 12x", 99.7, 99.5],
        ["Base (3⊗1)", "3x / 3x", 69.2, 60.7],
        ["Loop (3⊗4)", "3x / 12x", 97.0, 96.6]
      ]
    },
    phop: {
      source: "Table 1 (middle)",
      title: "p-hop induction, p = 32, sequence length n = 256",
      metric: "Accuracy",
      chance: "Random guessing scores at least 25% (alphabet of 4 letters).",
      game: [
        { id: "1x1", label: "1 layer, run once (1⊗1)", params: "1x", flops: "1x", acc: 49.0 },
        { id: "1x6", label: "1 layer looped 6× (1⊗6)", params: "1x", flops: "6x", acc: 99.5 },
        { id: "6x1", label: "6 distinct layers (6⊗1)", params: "6x", flops: "6x", acc: 99.6 }
      ],
      columns: ["p = 16", "p = 32"],
      full: [
        ["Base (6⊗1)", "6x / 6x", 99.9, 99.6],
        ["Base (1⊗1)", "1x / 1x", 48.9, 49.0],
        ["Loop (1⊗6)", "1x / 6x", 99.9, 99.5],
        ["Base (2⊗1)", "2x / 2x", 68.8, 59.4],
        ["Loop (2⊗3)", "2x / 6x", 99.9, 99.8],
        ["Base (3⊗1)", "3x / 3x", 97.2, 73.0],
        ["Loop (3⊗2)", "3x / 6x", 99.9, 99.5]
      ]
    },
    igsm: {
      source: "Table 1 (right)",
      title: "i-GSM: synthetic grade-school math (arithmetic mod 7)",
      metric: "Accuracy",
      chance: "Random guessing scores at least 14% (answers are mod 7).",
      game: [
        { id: "1x1", label: "1 layer, run once (1⊗1)", params: "1x", flops: "1x", acc: 24.5 },
        { id: "1x2", label: "1 layer looped 2× (1⊗2)", params: "1x", flops: "2x", acc: 52.3 },
        { id: "1x4", label: "1 layer looped 4× (1⊗4)", params: "1x", flops: "4x", acc: 69.9 },
        { id: "1x8", label: "1 layer looped 8× (1⊗8)", params: "1x", flops: "8x", acc: 73.2 },
        { id: "8x1", label: "8 distinct layers (8⊗1)", params: "8x", flops: "8x", acc: 73.2 }
      ],
      columns: ["Accuracy"],
      full: [
        ["Base (8⊗1)", "8x / 8x", 73.2],
        ["Base (1⊗1)", "1x / 1x", 24.5],
        ["Loop (1⊗2)", "1x / 2x", 52.3],
        ["Loop (1⊗4)", "1x / 4x", 69.9],
        ["Loop (1⊗8)", "1x / 8x", 73.2],
        ["Base (2⊗1)", "2x / 2x", 54.0],
        ["Loop (2⊗2)", "2x / 4x", 66.9],
        ["Loop (2⊗4)", "2x / 8x", 73.6],
        ["Base (4⊗1)", "4x / 4x", 71.3],
        ["Loop (4⊗2)", "4x / 8x", 71.6]
      ]
    }
  },

  // ---------------------------------------------------------------- Table 2
  // 1B-parameter language models pretrained on 250B tokens of the Pile.
  // Accuracies are task-group means. gap = Equation (1), as printed in the paper.
  table2: {
    source: "Table 2",
    groups: [
      { key: "closed", label: "Closed-book QA", note: "memorization", tasks: 4 },
      { key: "open", label: "Open-book QA", note: "reading + inference", tasks: 5 },
      { key: "math", label: "Math word problems", note: "multi-step", tasks: 6 },
      { key: "prim", label: "Reasoning primitives", note: "pure reasoning, synthetic", tasks: 4 }
    ],
    baseline: { label: "24 distinct layers (24⊗1)", params: "24x", flops: "24x", ppl: 7.4, closed: 11.2, open: 33.9, math: 29.3, all: 26.0, prim: 47.5 },
    budgets: {
      12: {
        base: { label: "12 distinct layers (12⊗1)", params: "12x", flops: "12x", ppl: 8.16, closed: 8.2, open: 26.9, math: 26.7, all: 21.8, prim: 35.7 },
        loop: { label: "12 layers looped 2× (12⊗2)", params: "12x", flops: "24x", ppl: 7.9, closed: 9.3, open: 30.8, math: 34.3, all: 26.5, prim: 51.2 },
        gap: { ppl: 34, closed: 37, open: 56, math: 282, all: 110, prim: 131 }
      },
      8: {
        base: { label: "8 distinct layers (8⊗1)", params: "8x", flops: "8x", ppl: 8.75, closed: 6.3, open: 22.7, math: 17.1, all: 16.1, prim: 33.0 },
        loop: { label: "8 layers looped 3× (8⊗3)", params: "8x", flops: "24x", ppl: 8.19, closed: 8.5, open: 30.8, math: 28.4, all: 23.9, prim: 55.3 },
        gap: { ppl: 41, closed: 44, open: 72, math: 92, all: 78, prim: 153 }
      },
      6: {
        base: { label: "6 distinct layers (6⊗1)", params: "6x", flops: "6x", ppl: 9.25, closed: 4.0, open: 19.3, math: 17.7, all: 14.6, prim: 24.1 },
        loop: { label: "6 layers looped 4× (6⊗4)", params: "6x", flops: "24x", ppl: 8.42, closed: 8.2, open: 28.7, math: 29.8, all: 23.7, prim: 56.1 },
        gap: { ppl: 44, closed: 58, open: 64, math: 104, all: 80, prim: 136 }
      },
      4: {
        base: { label: "4 distinct layers (4⊗1)", params: "4x", flops: "4x", ppl: 10.12, closed: 1.8, open: 13.8, math: 9.7, all: 9.0, prim: 19.4 },
        loop: { label: "4 layers looped 6× (4⊗6)", params: "4x", flops: "24x", ppl: 8.79, closed: 6.7, open: 26.2, math: 24.8, all: 20.4, prim: 56.9 },
        gap: { ppl: 48, closed: 52, open: 61, math: 77, all: 67, prim: 133 }
      }
    }
  },

  // ---------------------------------------------------------------- Table 3
  // 24-layer 1B model trained with the looping-inspired regularizer (Section 4).
  table3: {
    source: "Table 3",
    rows: [
      { label: "Baseline (no regularizer)", ppl: 7.4, closed: 11.2, open: 33.9, math: 29.3, all: 26.0, prim: 47.5 },
      { label: "Regularized k = 4, λ = 1", ppl: 7.41, closed: 11.2, open: 34.8, math: 31.6, all: 27.2, prim: 42.5 },
      { label: "Regularized k = 4, λ = 10", ppl: 7.38, closed: 12.5, open: 36.2, math: 36.4, all: 30.0, prim: 57.2, highlight: true },
      { label: "Regularized k = 6, λ = 10", ppl: 7.4, closed: 12.0, open: 35.8, math: 31.0, all: 27.5, prim: 55.8 },
      { label: "Regularized k = 8, λ = 10", ppl: 7.43, closed: 11.3, open: 34.4, math: 32.8, all: 27.6, prim: 56.3 },
      { label: "Regularized k = 12, λ = 10", ppl: 7.51, closed: 10.1, open: 34.1, math: 32.3, all: 27.0, prim: 50.7 }
    ]
  }
};
