# Introduction

This README is a guide to the paper *Reasoning with Latent Thoughts: On the Power of Looped Transformers* (Saunshi et al., ICLR 2025). It walks through the problem the paper tackles, how looped transformers work, what the results show, and where the method falls short. It's meant to be read in order, so you can learn the paper from start to finish without needing anything else. There is also an interactive demo as a hands on tool to learn what the paper tested and how looped transformers work and perform. 

**Paper:** Saunshi, Dikkala, Li, Kumar & Reddi. *Reasoning with Latent Thoughts: On the Power of Looped Transformers.* ICLR 2025.

**Presenters:** Emma Deering & Jamie Anderson

**Video presentation:** [ADD LINK]

**Interactive demo:** (https://ecdeer.github.io/GenAI_Final_Project/interactive-site/)

# Looped Transformers: Depth Without Parameters

**The problem:**

In the past, in the development of AI, better meant bigger. Scaling was mostly written in terms of parameter count. Therefore, more weights was treated as the main determiner of capability and power. The way to make AI models smarter and better was to add more parameters. However, parameters have two roles in a transformer, they can store knowledge and they allow the model to reason. In a standard transformer, each layer in a sequential step, and every new step has a new set of weights. So, adding depth to the model means adding size. However, the paper argues that you can build depth without adding size by reusing preexisting layers. By utilizing a looped model, data travels through repeated existing layers, so that the model has depth but a smaller size. 

**Earlier Approaches:**

Reusing the same layers over and over isn't a new idea. The best-known early version is the Universal Transformer (Dehghani et al., 2019), which ran one transformer block repeatedly and let the model decide when to stop. Since then, people have mostly treated looping as a way to save space. If you reuse your layers, you have fewer weights to store. However, it still requires the same amount of computation. Other researchers have shown that looped models can, in principle, run simple algorithms. What hadn't been studied was whether looping makes a model better at reasoning. This paper is the first to test that systematically, including in a real language model.

**Approach:**

The paper writes a looped model as (k ⊗ L). This means a block of k transformer layers that the data passes through L times, using the same weights every time. For example, a 12⊗2 model only has 12 layers of weights, but it does the same amount of computation as a 24-layer model. So, it is as small as the short model but does as much work as a deep one. To test if looping works, the authors compare it to two baselines. The first is the iso-param model (k⊗1), which has the same number of weights but runs only once. The second is the iso-FLOP model (kL⊗1), which does the same amount of computation but has more weights. A looped model is successful if it performs close to the bigger model while only having the weights of the smaller one.

Nothing inside the transformer block changes. Each layer still has layer normalization, multi-head self-attention, a feed-forward network, and residual connections, just like a traditional transformer. The only difference is the wiring. After the last layer of the block, the output goes back into the first layer of the same block instead of moving on to a new layer. Written formally, the model is:

$$p_{\theta,T} = \text{OUTPUT} \circ (\text{TB}_\theta)^T \circ \text{EMBED}$$

This means the tokens are turned into vectors, passed through the transformer block T times, and then turned back into word predictions. Each pass refines the hidden vector for every token. The paper calls these in-between states latent thoughts, because the model is reasoning silently in its vectors instead of writing out its steps as words.

```mermaid
flowchart LR
    subgraph Standard
        direction TB
        E1[Embed] --> L1[Layer 1] --> L2[Layer 2] --> L3[Layer 3] --> L4[Layer 4] --> L5[Layer 5] --> L6[Layer 6] --> U1[Unembed]
    end

    subgraph Looped
        direction TB
        E2[Embed] --> A[Layer A] --> B[Layer B]
        B -->|repeat 3 times| A
        B --> U2[Unembed]
    end

    style L1 fill:#1F4E79,color:#fff
    style L2 fill:#2E75B6,color:#fff
    style L3 fill:#548235,color:#fff
    style L4 fill:#70AD47,color:#fff
    style L5 fill:#BF8F00,color:#fff
    style L6 fill:#C55A11,color:#fff
    style A fill:#1F4E79,color:#fff
    style B fill:#2E75B6,color:#fff
```

*The standard model uses 6 sets of weights for 6 steps. The looped model uses only 2 sets of weights for the same 6 steps.*

**Key technical details:**

In code, the whole method is just one extra loop around the same set of layers. This makes it very easy to implement and compare to a normal transformer.

```python
def looped_forward(tokens, block, L, embed, unembed):
    h = embed(tokens)              # residual stream: (n, d_model)
    for _ in range(L):             # the entire method is this loop
        for layer in block:        # the same k layers every time
            h = h + layer.attn(layer.norm1(h))   # self-attention + residual
            h = h + layer.ffn(layer.norm2(h))    # feed-forward + residual
    return unembed(h)              # logits: (n, vocab_size)
```

Here, `block` is a list of k standard transformer layers, and `L` is the number of loops. Setting L=1 gives a normal transformer, so the same code can run both the looped model and the baseline.

The paper also tests a version called middle looping. In this version, the first and last layers keep their own weights, and only the middle layers are looped. The idea is that the first layer "reads" the tokens and the last layer "writes" the prediction, so only the thinking in the middle needs to repeat. This made the model slightly better at predicting text (perplexity 7.81 vs. 7.90), but slightly worse at math (28.3 vs. 34.3).

Since fully sharing weights hurts how well the model predicts text, the authors also created a softer version of looping called a regularizer. Instead of forcing the layers to be identical, they train a normal deep model and add a term to the loss that rewards neighboring blocks of layers for having similar weights. They measure how similar the weights are using cosine similarity:

$$\mathcal{L} = \mathcal{L}_{\text{CE}} - \lambda_{\text{reg}} \cdot \frac{1}{|\mathcal{G}|}\sum_{G \in \mathcal{G}} \text{sim}\big(\text{block}_i^{G}, \text{block}_{i+1}^{G}\big)$$

Because training tries to make the loss as small as possible, subtracting the similarity term pushes the blocks to become more alike. (The paper prints this equation with a plus sign, but its text makes clear the goal is higher similarity, so we write it with a minus sign. The interactive site notes the same thing.) The λ term works like a dial. When it is 0, the model trains normally. When it is large, the blocks become almost identical, which is basically a looped model. By the end of training, the blocks were about 98% similar.

To compare results fairly across different tasks, the paper measures how much of the gap between the small and big models looping is able to close:

$$\text{Gap} = \frac{\text{Acc(looped)} - \text{Acc(iso-param)}}{\text{Acc(iso-FLOP)} - \text{Acc(iso-param)}}$$

A score of 0% means looping didn't help at all, and 100% means it fully matched the bigger model. A score over 100% means the looped model actually beat the bigger model, even with fewer weights.

**Results:**

First, the authors tested looping on simple reasoning tasks that need multiple steps done in order. In addition (adding up to 32 three-digit numbers), a 2-layer model only scored 49.3/38.8. However, when those same 2 layers were looped six times (2⊗6), the score jumped to 99.7/99.5. Even a single layer looped twelve times (1⊗12) scored 99.9/99.6, which is almost the same as a full 12-layer model (100/100) with one-twelfth of the parameters. In p-hop induction, the model has to follow a chain of clues through the text, like a scavenger hunt, where each step depends on the last one. One layer by itself was basically guessing (48.9/49.0), but looping it six times (1⊗6) brought it to 99.9/99.5. On i-GSM, a set of multi-step math problems, a single layer looped eight times (1⊗8) scored 73.2, which exactly matched an 8-layer model.

Next, the authors trained real language models on the Pile, a large dataset of internet text, and compared looped versions to a standard 24-layer model with about 1 billion parameters. The looped models were slightly worse at predicting text and worse at closed-book QA, which tests memorized facts like trivia (6.7 vs. 11.2). This makes sense, because facts are stored in weights and the looped models have fewer weights. However, they were better at reasoning. The 12⊗2 model scored 34.3 on math compared to the baseline's 29.3, with only half the weights. The 4⊗6 model scored 56.9 on reasoning tasks compared to 47.5, with only one-sixth of the weights. For reasoning, the 12⊗2 model closed 131% of the gap, meaning it actually beat the bigger model.

| Model | Weights | Perplexity ↓ | Math ↑ | Reasoning ↑ |
|---|---|---|---|---|
| Standard (24⊗1) | 24 layers | 7.40 | 29.3 | 47.5 |
| Looped (12⊗2) | 12 layers | 7.90 | 34.3 | 51.2 |
| Looped (4⊗6) | 4 layers | 8.79 | 24.8 | 56.9 |

To show that looped models aren't just worse models, the authors compared them at points in training where both models were equally good at predicting text. At those points, both models memorized facts equally well, but the looped models were consistently better at open-book QA and math. This shows that looping creates an inductive bias toward reasoning, meaning the structure of the model itself pushes it to get better at reasoning.

The regularizer gave the best of both worlds. With k=4 and λ=10, the model predicted text just as well as the baseline (7.38 vs. 7.40), but improved math from 29.3 to 36.4 and reasoning from 47.5 to 57.2, without changing the size of the model at all.

Finally, the authors found that accuracy grows with the effective depth of the model (D = kL):

$$\text{Acc} = \alpha \log D + \beta$$

For reasoning tasks, the looped models had a steeper slope (about 1.19 times the baseline's). So, each extra loop helps reasoning more than each extra new layer does. This is similar to how models get better at reasoning when they "think step by step" for longer.

The paper also includes theory to back up these results. The authors proved that a single layer looped about log₂ p times can solve a p-hop problem, because each loop can double the number of hops the model can follow (1, 2, 4, 8, and so on). They also proved that a looped model with m loops can reproduce m steps of chain-of-thought. So, the step-by-step reasoning that models normally write out as text can instead happen silently inside the model, one loop at a time. This is where the "latent thoughts" in the title comes from.

**Critique:**

The authors are upfront about some limitations. They only tested certain kinds of reasoning and did not look at things like commonsense or image-based reasoning. They also only trained one size of language model (around 1 billion parameters), so it is unclear if these results hold for much larger models. Their math task was simplified and did not use real word problems, and for the addition task they reported their best of three runs instead of the average, which makes the results look better. Their theory also only proves that a looped model can solve these problems, not that training will actually teach it to.

Beyond what the authors mention, we noticed a few other issues. First, looping saves memory but not computation or time. A 12⊗2 model does the same amount of computation as a 24-layer model, so it does not run any faster. This means looping is most useful when memory is limited, like on a phone, rather than when speed matters. Second, the number of loops is the same for every input. An easy question and a very hard question both get the same amount of thinking time, which is wasteful. The Universal Transformer already let the model decide when to stop back in 2019, so this paper actually takes a step back on that. Third, the main finding depends on which tasks the authors decided to call "reasoning" and which they called "memorization." A different grouping of tasks could tell a less clear story. Fourth, being worse at memorizing facts could lead the model to make up answers more often. Looped models might work best when paired with a tool that looks up facts, so the model only has to reason over the information it is given. Lastly, the regularizer was arguably the most useful result, but it was only tested at one model size, so more testing is needed to know if it really works at scale.

**Advancements since this paper:**

Since this paper came out, researchers have mostly worked on fixing the fixed-loop problem. Mixture-of-Recursions (Bae et al., 2025) lets each token decide how many loops it needs, so harder words get more thinking time and easier words exit early. Ouro (Zhu et al., 2025) scaled looping up to 7.7 trillion tokens of training and added a way for the model to stop early on easy inputs. Its small 1.4B and 2.6B models performed like standard models up to 12B in size. Together, these show that the main idea of this paper holds up at a much larger scale, and that the field is moving toward letting the model decide for itself how long to think.

**Interactive component:**

(https://ecdeer.github.io/GenAI_Final_Project/interactive-site/)

Try this site to learn first-hand how looped transformers work and how the paper tests them.

**Start here (about 5 minutes):** the site's opening card links three core activities: **02 Loops vs. layers** (what looping is), **04 Why loops work** (why it helps), and **06 Language models** (what the paper found). The other sections go deeper and are optional.
 You can change the number of layers and loops, guess how looped models compare to standard models on the paper's real results, and see why reusing the same layers can still help a model reason.


**References in README:**

1. Saunshi, N., Dikkala, N., Li, Z., Kumar, S., & Reddi, S. J. (2025). Reasoning with Latent Thoughts: On the Power of Looped Transformers. *International Conference on Learning Representations (ICLR).* https://proceedings.iclr.cc/paper_files/paper/2025/hash/2676109d49d1eb26d6bc584a8f556305-Abstract-Conference.html
   This is the paper our project explains.

2. Bae, S., et al. (2025). Mixture-of-Recursions: Learning Dynamic Recursive Depths for Adaptive Token-Level Computation. *NeurIPS 2025.* https://arxiv.org/abs/2507.10524
   This is useful because it fixes one of our main critiques by giving each token its own number of loops instead of using the same number for every input.

3. Zhu, R.-J., et al. (2025). Scaling Latent Reasoning via Looped Language Models. *arXiv:2510.25741.* https://arxiv.org/abs/2510.25741
   This is useful because it shows looping still works at a much larger scale than the original paper tested, which answers the question of whether the results hold for bigger models.

4. Dehghani, M., Gouws, S., Vinyals, O., Uszkoreit, J., & Kaiser, Ł. (2019). Universal Transformers. *ICLR 2019.* https://arxiv.org/abs/1807.03819
   This is useful background because it is the original looped transformer, and it helps show what was new in this paper and what was built on earlier work.
