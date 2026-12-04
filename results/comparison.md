# AX333 Three-Model Comparison (Frontier vs DeepSeek-V4.1-Flash vs MiniMax-M4)

- **Scope**: Symmetric 7-framework × 4-task blinded 3-phase matrix (28 trials per model, 84 trials total). Identical prompts, graders, performance budgets (`idle<=1`, `active<=25`, `nodes<=145`), and PPSSPPHeadless 333MHz interactive measurements.

## 1. Mode Switch Comparison — Modern Hardware (PSP OFF) vs 333MHz Physics (PSP ON)

| Framework | Frontier Modern | Frontier 333MHz | DeepSeek Modern | DeepSeek 333MHz | MiniMax-M4 Modern | MiniMax-M4 333MHz |
|---|---:|---:|---:|---:|---:|---:|
| **SolidJS** | #1 **100.0** | #1 **100.0** | #7 **51.9** | #6 **46.9** | #2 **84.4** | #2 **76.2** |
| **Vanilla** | #5 **81.1** | #2 **81.1** | #1 **85.8** | #1 **85.8** | #1 **87.1** | #1 **87.1** |
| **Svelte 5** | #3 **89.9** | #3 **71.3** | #3 **80.8** | #2 **62.6** | #5 **60.0** | #3 **54.2** |
| **Vue Vapor** | #6 **73.6** | #4 **69.2** | #6 **69.1** | #4 **57.3** | #7 **45.2** | #5 **45.2** |
| **React 19** | #4 **84.7** | #5 **62.6** | #4 **80.3** | #5 **56.8** | #6 **55.3** | #6 **36.7** |
| **Effect UI** | #2 **100.0** | #6 **55.8** | #2 **81.8** | #3 **59.4** | #3 **79.3** | #4 **50.0** |
| **Angular 22** | #7 **62.5** | #7 **0.0** | #5 **74.5** | #7 **0.0** | #4 **76.5** | #7 **0.0** |

## 2. Independent Token Efficiency Leaderboard (kTok / Modern Pt)

| Framework | Frontier Total | Frontier kTok/Pt | DeepSeek Total | DeepSeek kTok/Pt | MiniMax-M4 Total | MiniMax-M4 kTok/Pt |
|---|---:|---:|---:|---:|---:|---:|
| **React 19** | 11.93M | **141k** | 49.25M | **613k** | 32.32M | **584k** |
| **SolidJS** | 14.31M | **143k** | 54.34M | **1047k** | 38.85M | **460k** |
| **Svelte 5** | 16.58M | **184k** | 51.43M | **636k** | 46.26M | **771k** |
| **Vanilla** | 15.78M | **195k** | 59.26M | **691k** | 32.71M | **376k** |
| **Angular 22** | 12.89M | **206k** | 56.53M | **759k** | 41.27M | **540k** |
| **Vue Vapor** | 16.14M | **219k** | 72.84M | **1054k** | 49.88M | **1103k** |
| **Effect UI** | 22.72M | **227k** | 53.58M | **655k** | 47.31M | **597k** |

## 3. Grand Token Totals (28 Trials per Model)

| Model | Trials | Uncached Input | Cache Read | Cache Rate | Output | Total Tokens | Avg / Trial |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Frontier** (`gemini-4-neon-high`) | 28 | 6.57M | 100.27M | 90.9% | 3.51M | **110.35M** | 3.94M |
| **DeepSeek-V4.1-Flash** (`deepseek-flash`) | 28 | 2.38M | 390.16M | 98.2% | 4.69M | **397.23M** | 14.19M |
| **MiniMax-M4** (`MiniMax-M4`, thinking=high) | 28 | 1.71M | 283.17M | 98.1% | 3.72M | **288.59M** | 10.31M |
