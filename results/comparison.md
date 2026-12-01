# AX333 Dual-Model Comparison (Frontier vs DeepSeek-V4.1-Flash)

- **Scope**: Symmetric 7-framework × 4-task blinded 3-phase matrix (28 trials per model, 56 trials total). Identical prompts, graders, performance budgets (`idle<=1`, `active<=25`, `nodes<=145`), and PPSSPPHeadless 333MHz interactive measurements.

## 1. Mode Switch Comparison — Modern Hardware (PSP OFF) vs 333MHz Physics (PSP ON)

| Framework | Frontier Modern | Frontier 333MHz | DeepSeek Modern | DeepSeek 333MHz | Δ 333MHz (F − D) |
|---|---:|---:|---:|---:|---:|
| **SolidJS** | #3 **86.1** | #1 **86.1** | #7 **51.9** | #6 **46.9** | +39.2 |
| **Vanilla** | #5 **81.1** | #2 **81.1** | #4 **76.2** | #1 **76.2** | +4.9 |
| **Svelte 5** | #2 **89.9** | #3 **71.3** | #1 **80.8** | #2 **62.6** | +8.7 |
| **Vue Vapor** | #6 **73.6** | #4 **69.2** | #6 **62.1** | #3 **56.9** | +12.3 |
| **React 19** | #4 **84.7** | #5 **62.6** | #2 **80.3** | #4 **56.8** | +5.8 |
| **Effect UI** | #1 **100.0** | #6 **55.8** | #3 **77.5** | #5 **55.8** | +0.0 |
| **Angular 22** | #7 **62.5** | #7 **0.0** | #5 **67.6** | #7 **0.0** | +0.0 |

## 2. Independent Token Efficiency Leaderboard (kTok / Modern Pt)

| Framework | Frontier Rank | Frontier Total | Frontier kTok/Pt | Frontier kOut/Chk | DeepSeek Rank | DeepSeek Total | DeepSeek kTok/Pt | DeepSeek kOut/Chk |
|---|:---:|---:|---:|---:|:---:|---:|---:|---:|
| **React 19** | #1 | 11.93M | **141k** | 7.0k | #1 | 49.25M | **613k** | 9.1k |
| **SolidJS** | #2 | 14.31M | **166k** | 7.2k | #6 | 54.34M | **1047k** | 12.3k |
| **Svelte 5** | #3 | 16.58M | **184k** | 8.2k | #2 | 51.43M | **636k** | 12.7k |
| **Vanilla** | #4 | 15.78M | **195k** | 8.4k | #4 | 59.26M | **778k** | 12.0k |
| **Angular 22** | #5 | 12.89M | **206k** | 10.3k | #5 | 56.53M | **836k** | 11.7k |
| **Vue Vapor** | #6 | 16.14M | **219k** | 7.8k | #7 | 72.84M | **1173k** | 16.7k |
| **Effect UI** | #7 | 22.72M | **227k** | 8.0k | #3 | 53.58M | **691k** | 11.1k |

## 3. Grand Token Totals (28 Trials per Model)

| Model | Trials | Uncached Input | Cache Read | Cache Rate | Output | Total Tokens | Avg / Trial |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Frontier** (`gemini-4-neon-high`) | 28 | 6.57M | 100.27M | 90.9% | 3.51M | **110.35M** | 3.94M |
| **DeepSeek-V4.1-Flash** (`deepseek-flash`) | 28 | 2.38M | 390.16M | 98.2% | 4.69M | **397.23M** | 14.19M |
