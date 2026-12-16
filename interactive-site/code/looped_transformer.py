"""
looped_transformer.py: a minimal, documented forward pass of a (k ⊗ L) looped transformer.

Paper: Saunshi, Dikkala, Li, Kumar & Reddi (2025),
       "Reasoning with Latent Thoughts: On the Power of Looped Transformers", ICLR 2025.

What this file shows
--------------------
Definition 5.2 of the paper defines a looped transformer as

    p_{θ,T} = OUTPUT ∘ (TB_θ)^T ∘ EMBED

where TB_θ is a k-layer transformer block (Definition 5.1) and T is the number of loops.
In the paper's experimental notation this is written (k ⊗ L): k distinct layers, looped L times.

  * (k ⊗ L) stores the block parameters of a (k ⊗ 1) model   -> "iso-param"
  * (k ⊗ L) does the layer computation of a (kL ⊗ 1) model   -> "iso-FLOP"

The ONLY difference between a looped model and a standard deep model is whether the
loop body reuses one set of weights or indexes a fresh layer each time. This file
implements both so that you can compare them line by line.

Scope: forward pass only, with random (untrained) weights and NumPy only. It is meant
to make the core step implementable. It is not a training recipe.

Run:  python code/looped_transformer.py
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np


# --------------------------------------------------------------------------- building blocks


def layer_norm(x: np.ndarray, eps: float = 1e-5) -> np.ndarray:
    """Normalize each token vector to zero mean and unit variance (no learned scale, for brevity)."""
    mean = x.mean(axis=-1, keepdims=True)
    var = x.var(axis=-1, keepdims=True)
    return (x - mean) / np.sqrt(var + eps)


def softmax(x: np.ndarray, axis: int = -1) -> np.ndarray:
    x = x - x.max(axis=axis, keepdims=True)
    e = np.exp(x)
    return e / e.sum(axis=axis, keepdims=True)


def gelu(x: np.ndarray) -> np.ndarray:
    return 0.5 * x * (1.0 + np.tanh(0.7978845608 * (x + 0.044715 * x**3)))


@dataclass
class TransformerLayer:
    """One transformer layer: (id + FF) ∘ (id + MHA), as in Definition 5.1 (pre-norm variant).

    Shapes: d = d_model, h = number of heads, d_ff = MLP hidden width.
    """

    Wq: np.ndarray  # (d, d)
    Wk: np.ndarray  # (d, d)
    Wv: np.ndarray  # (d, d)
    Wo: np.ndarray  # (d, d)
    W1: np.ndarray  # (d, d_ff)
    W2: np.ndarray  # (d_ff, d)
    n_heads: int

    @staticmethod
    def init(d: int, d_ff: int, n_heads: int, rng: np.random.Generator) -> "TransformerLayer":
        s = 1.0 / np.sqrt(d)
        return TransformerLayer(
            Wq=rng.normal(0, s, (d, d)),
            Wk=rng.normal(0, s, (d, d)),
            Wv=rng.normal(0, s, (d, d)),
            Wo=rng.normal(0, s, (d, d)),
            W1=rng.normal(0, s, (d, d_ff)),
            W2=rng.normal(0, 1.0 / np.sqrt(d_ff), (d_ff, d)),
            n_heads=n_heads,
        )

    def n_params(self) -> int:
        return sum(w.size for w in (self.Wq, self.Wk, self.Wv, self.Wo, self.W1, self.W2))

    def attention(self, x: np.ndarray) -> np.ndarray:
        """Causal multi-head self-attention. x: (n, d) -> (n, d)."""
        n, d = x.shape
        hd = d // self.n_heads
        # project, then split the feature dimension into heads: (heads, n, hd)
        q = (x @ self.Wq).reshape(n, self.n_heads, hd).transpose(1, 0, 2)
        k = (x @ self.Wk).reshape(n, self.n_heads, hd).transpose(1, 0, 2)
        v = (x @ self.Wv).reshape(n, self.n_heads, hd).transpose(1, 0, 2)
        scores = q @ k.transpose(0, 2, 1) / np.sqrt(hd)           # (heads, n, n)
        mask = np.triu(np.ones((n, n), dtype=bool), k=1)           # True above diagonal
        scores = np.where(mask, -np.inf, scores)                   # position i sees only j <= i
        out = softmax(scores, axis=-1) @ v                         # (heads, n, hd)
        return out.transpose(1, 0, 2).reshape(n, d) @ self.Wo

    def ffn(self, x: np.ndarray) -> np.ndarray:
        """Position-wise MLP. x: (n, d) -> (n, d)."""
        return gelu(x @ self.W1) @ self.W2

    def __call__(self, h: np.ndarray) -> np.ndarray:
        h = h + self.attention(layer_norm(h))   # (id + MHA)
        h = h + self.ffn(layer_norm(h))         # (id + FF)
        return h


@dataclass
class Block:
    """A k-layer transformer block TB_θ: k distinct layers applied in sequence."""

    layers: list[TransformerLayer]

    def __call__(self, h: np.ndarray) -> np.ndarray:
        for layer in self.layers:
            h = layer(h)
        return h

    def n_params(self) -> int:
        return sum(layer.n_params() for layer in self.layers)


# --------------------------------------------------------------------------- the models


class LoopedTransformer:
    """(k ⊗ L): ONE k-layer block, applied L times. Implements OUTPUT ∘ (TB)^L ∘ EMBED."""

    def __init__(self, vocab: int, d: int, d_ff: int, n_heads: int, k: int, L: int, max_len: int, seed: int = 0):
        rng = np.random.default_rng(seed)
        self.L = L
        self.tok_emb = rng.normal(0, 1, (vocab, d))
        self.pos_emb = rng.normal(0, 0.5, (max_len, d))
        # >>> The key line: the block is created ONCE, outside any loop. <<<
        self.shared_block = Block([TransformerLayer.init(d, d_ff, n_heads, rng) for _ in range(k)])
        self.head = rng.normal(0, 1.0 / np.sqrt(d), (d, vocab))

    def forward(self, tokens: list[int], return_states: bool = False):
        h = self.tok_emb[tokens] + self.pos_emb[: len(tokens)]   # EMBED: (n, d)
        states = [h]
        for _ in range(self.L):                                  # (TB)^L
            h = self.shared_block(h)                             # same weights every pass
            states.append(h)
        logits = layer_norm(h[-1]) @ self.head                   # OUTPUT: predict next token
        probs = softmax(logits)
        return (probs, states) if return_states else probs

    def block_params(self) -> int:
        return self.shared_block.n_params()


class StandardTransformer:
    """(kL ⊗ 1): kL distinct layers, each with its own weights. The iso-FLOP baseline."""

    def __init__(self, vocab: int, d: int, d_ff: int, n_heads: int, n_layers: int, max_len: int, seed: int = 0):
        rng = np.random.default_rng(seed)
        self.tok_emb = rng.normal(0, 1, (vocab, d))
        self.pos_emb = rng.normal(0, 0.5, (max_len, d))
        self.layers = [TransformerLayer.init(d, d_ff, n_heads, rng) for _ in range(n_layers)]
        self.head = rng.normal(0, 1.0 / np.sqrt(d), (d, vocab))

    def forward(self, tokens: list[int]):
        h = self.tok_emb[tokens] + self.pos_emb[: len(tokens)]
        for layer in self.layers:                                # a different layer each time
            h = layer(h)
        return softmax(layer_norm(h[-1]) @ self.head)

    def block_params(self) -> int:
        return sum(layer.n_params() for layer in self.layers)


# --------------------------------------------------------------------------- demo


def _demo() -> None:
    vocab, d, d_ff, heads, max_len = 12, 32, 128, 4, 16
    k, L = 4, 3
    tokens = [3, 10, 5, 11]  # e.g. "3 + 5 =" in a toy vocabulary (0-9, '+', '=')

    looped = LoopedTransformer(vocab, d, d_ff, heads, k=k, L=L, max_len=max_len, seed=0)
    deep = StandardTransformer(vocab, d, d_ff, heads, n_layers=k * L, max_len=max_len, seed=0)
    small = StandardTransformer(vocab, d, d_ff, heads, n_layers=k, max_len=max_len, seed=0)

    print(f"Model                 block params   layer applications")
    print(f"looped  ({k} ⊗ {L})       {looped.block_params():>10,}   {k * L}")
    print(f"deep    ({k * L} ⊗ 1)      {deep.block_params():>10,}   {k * L}")
    print(f"small   ({k} ⊗ 1)       {small.block_params():>10,}   {k}")
    saving = 1 - looped.block_params() / deep.block_params()
    print(f"\nBlock-weight saving vs deep: {saving:.1%}  (= 1 - 1/L = {1 - 1 / L:.1%}; embeddings/head excluded)")

    # The hidden state changes every pass, even though the weights do not.
    probs, states = looped.forward(tokens, return_states=True)
    print("\nHidden state of the last token, first 4 dims, after each pass:")
    for t, h in enumerate(states):
        label = "embed " if t == 0 else f"pass {t}"
        print(f"  {label}: {np.round(h[-1, :4], 3)}")
    assert probs.shape == (vocab,) and np.isclose(probs.sum(), 1.0)
    print("\n(Untrained weights: the output distribution is meaningless. Only the computation's structure matters.)")

    # Sanity check: (k ⊗ L) is exactly a kL-layer model whose layers are tied block-by-block.
    tied = StandardTransformer(vocab, d, d_ff, heads, n_layers=k * L, max_len=max_len, seed=0)
    tied.tok_emb, tied.pos_emb, tied.head = looped.tok_emb, looped.pos_emb, looped.head
    tied.layers = looped.shared_block.layers * L
    assert np.allclose(tied.forward(tokens), looped.forward(tokens))
    print("Check passed: looping == weight-tying a kL-layer model across its L blocks.")


if __name__ == "__main__":
    _demo()
