# References

The papers referenced in this project, with full citations (APA style), links, and a note on why each one is useful. 

## Main Paper

**Saunshi, N., Dikkala, N., Li, Z., Kumar, S., & Reddi, S. J. (2025).** Reasoning with latent thoughts: On the power of looped transformers. *International Conference on Learning Representations (ICLR 2025).*
- Proceedings page: https://proceedings.iclr.cc/paper_files/paper/2025/hash/2676109d49d1eb26d6bc584a8f556305-Abstract-Conference.html
- PDF: https://proceedings.iclr.cc/paper_files/paper/2025/file/2676109d49d1eb26d6bc584a8f556305-Paper-Conference.pdf
- arXiv: https://arxiv.org/abs/2502.17416

**Why it's useful:** This is the paper our project explains. It shows that a small block of transformer layers looped several times can reason almost as well as a much deeper model, while being worse at memorizing facts.

---

## Earlier Work

**Dehghani, M., Gouws, S., Vinyals, O., Uszkoreit, J., & Kaiser, Ł. (2019).** Universal transformers. *International Conference on Learning Representations (ICLR 2019).*
- arXiv: https://arxiv.org/abs/1807.03819

**Why it's useful:** This is the original looped transformer. It ran one transformer block repeatedly and let the model decide when to stop. Reading it helps show what was new in the Saunshi et al. paper and what was built on earlier work.

---

## Advancements Since the Paper

**Bae, S., Kim, Y., Bayat, R., Kim, S., Ha, J., Schuster, T., Fisch, A., Harutyunyan, H., Ji, Z., Courville, A., & Yun, S.-Y. (2025).** Mixture-of-recursions: Learning dynamic recursive depths for adaptive token-level computation. *Advances in Neural Information Processing Systems (NeurIPS 2025).*
- arXiv: https://arxiv.org/abs/2507.10524
- Code: https://github.com/raymin0223/mixture_of_recursions

**Why it's useful:** It fixes one of our main critiques of the original paper. Instead of using the same number of loops for every input, it lets each token decide how many loops it needs, so harder words get more thinking time.

**Zhu, R.-J., Wang, Z., Hua, K., Zhang, T., Li, Z., Que, H., Wei, B., et al. (2025).** Scaling latent reasoning via looped language models. *arXiv preprint arXiv:2510.25741.*
- arXiv: https://arxiv.org/abs/2510.25741
- Project page and models: https://ouro-llm.github.io

**Why it's useful:** It shows that looping still works at a much larger scale than the original paper tested (7.7 trillion training tokens), and adds a way for the model to stop early on easy inputs. This answers our question of whether the results hold for bigger models.

