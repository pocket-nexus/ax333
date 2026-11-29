# AX333 `deepseek-flash` Benchmark Results

- **Model**: `deepseek-flash` (DeepSeek-V4.1-Flash, constant across all 32 trials)
- **Harness**: `@earendil-works/pi-coding-agent@1.7.0` (`--no-extensions --no-skills --no-mcp --no-context-files`)
- **Difficulty**: `preset=hard` (`phases=3`, `maxTurns=32/phase`, `perf=strict(idle<=1, active<=45, nodes<=145)`, `psp=60fps`, `scaffold=minimal`, `dualModality=true`, `POCKETJS_MINIFY=1`)

## 1. Master Leaderboard (4 Tasks × 8 Frameworks = 32 Trials)

| Rank | Framework | AX333 Avg | `clear` (19) | `linear` (12) | `lody` (12) | `affine` (12) | Strict Pass | PSP 60fps |
|---:|---|---:|---:|---:|---:|---:|:---:|:---:|
| 1 | **React 19** (`react`) | **69.3** | **76.8** (18/19) | 85.1 (10/12) | **88.8** (11/12) | 26.4 (4/12) | 0/4 | **4/4** |
| 2 | **SolidJS** (`solid`) | **67.4** | 66.1 (16/19) | 89.9 (11/12) | 78.4 (11/12) | 35.1 (6/12) | 0/4 | **4/4** |
| 3 | **Effect UI** (`effect-ui`) | **65.7** | 74.9 (18/19) | **94.5 (12/12)** | 7.1 (0/12) | **86.1 (12/12)** | **2/4** | **4/4** |
| 4 | **Vanilla** (`vanilla`) | **55.0** | 2.7 (crash) | 63.5 (8/12) | 77.9 (11/12) | 75.9 (11/12) | 0/4 | **4/4** |
| 5 | **Svelte 5** (`svelte`) | **40.3** | 0.0 (5/19, PSP) | 10.9 (2/12) | 79.1 (11/12) | 71.3 (10/12) | 0/4 | 3/4 |
| 6 | **Octane** (`octane`) | **36.9** | 42.8 (**19/19**, Perf) | 11.2 (2/12) | 9.3 (1/12) | 84.3 (**12/12**) | 1/4 | **4/4** |
| 7 | **Vue Vapor** (`vue-vapor`) | **35.0** | 43.6 (18/19, Perf) | 24.7 (6/12, Perf) | 38.8 (11/12, Perf) | 32.9 (10/12, Perf) | 0/4 | **4/4** |
| 8 | **Angular 22** (`angular`) | **0.0** | 0.0 (15/19, PSP) | 0.0 (11/12, PSP) | 0.0 (11/12, PSP) | 0.0 (**12/12**, PSP) | 0/4 | **0/4** |

## 2. Pairwise Task Orthogonality (Pearson Correlation Across 8 Frameworks)

```text
          clear   linear   lody   affine
clear     1.00     0.72    0.03    0.03
linear    0.72     1.00    0.39    0.15
lody      0.03     0.39    1.00   -0.03
affine    0.03     0.15   -0.03    1.00
```

## 3. Task 4 (`affine` — AFFiNE Edgeless Canvas) DeepSeek Telemetry

| Framework | Composite | Checks | Strict Pass | Live Nodes | Idle / Drag Ops | JS Bundle | PSP Cold Eval | PSP Work/f | PSP Arena |
|---|---:|---:|:---:|---:|---:|---:|---:|---:|---:|
| **Effect UI** | **86.1** | 12/12 | PASS | 136 | 0 / 17.1 | 629 KB | 6768 ms | 5.0 ms | 1.04 MB |
| **Octane** | **84.3** | 12/12 | PASS | 137 | 0 / 22.4 | 209 KB | 1073 ms | 4.9 ms | 0.41 MB |
| **Vanilla** | **75.9** | 11/12 | FAIL | 111 | 0 / 6.3 | 86 KB | 393 ms | 6.4 ms | 0.18 MB |
| **Svelte 5** | **71.3** | 10/12 | FAIL | 131 | 0 / 6.4 | 159 KB | 819 ms | 5.1 ms | 0.33 MB |
| **SolidJS** | **35.1** | 6/12 | FAIL | 114 | 0 / 14.8 | 104 KB | 506 ms | 4.4 ms | 0.22 MB |
| **Vue Vapor** | **32.9** | 10/12 | FAIL (Perf) | 266 | 0 / 21.9 | 210 KB | 1162 ms | 5.2 ms | 0.51 MB |
| **React 19** | **26.4** | 4/12 | FAIL | 136 | 0 / 0.0 | 233 KB | 1023 ms | 9.6 ms | 0.48 MB |
| **Angular 22** | **0.0** | 12/12 | FAIL (PSP) | 122 | 0 / 12.9 | 1028 KB | Boot timeout | — | — |

## 4. Controlled PSP 333MHz 25-Row Stress Microbenchmark (`verify:psp --rows=25`)

Identical 480×272 list updating 25 visible rows per frame (unminified, `PPSSPPHeadless --graphics=software`):

| Framework | Bundle | Cold Eval | JS/Frame | Total Work/Frame | Arena | 60fps Gate |
|---|---:|---:|---:|---:|---:|:---:|
| **Vanilla** | 136 KB | 345 ms | 2.91 ms | 6.26 ms | 0.16 MB | PASS |
| **SolidJS** | 188 KB | 445 ms | 2.41 ms | 6.78 ms | 0.20 MB | PASS |
| **Vue Vapor** | 352 KB | 1031 ms | 2.64 ms | 7.20 ms | 0.48 MB | PASS |
| **Svelte 5** | 326 KB | 841 ms | 2.84 ms | 7.25 ms | 0.32 MB | PASS |
| **Octane** | 409 KB | 1028 ms | 13.24 ms | 16.05 ms (max 163.7 ms) | 0.39 MB | PASS (GC spike) |
| **Effect UI** | 1368 KB | 10389 ms | 2.26 ms | 26.79 ms | 1.02 MB | FAIL (> 16.67 ms) |
| **React 19** | 588 KB | 1155 ms | 24.86 ms | 29.30 ms | 0.44 MB | FAIL (> 16.67 ms) |
| **Angular 22** | 2330 KB (1001 KB min) | — | — | — | — | FAIL (boot timeout) |
