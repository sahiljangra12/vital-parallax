# Biostatistical validation

| Method | Code | Compared with | Test |
|---|---|---|---|
| Wilson interval | `epi.ts` | SciPy, R `prop.test` | `epi.test.ts`, `verify.R` |
| Risk ratio, Katz interval | `epi.ts` | SciPy, R log-binomial model | same |
| Odds ratio, Woolf interval | `epi.ts` | SciPy, R logistic model | same |
| Risk difference, Wald interval | `epi.ts` | NumPy | `epi.test.ts` |
| Rate ratio | `epi.ts` | NumPy, R Poisson model | both |
| Direct age standardization | `epi.ts` | NumPy, R `weighted.mean` | both, and a population standardized to itself returns its crude rate |
| Percentage points and percent change | `epi.ts` | worked example | `epi.test.ts` |
| Population-weighted average with missing values | `epi.ts` | NumPy, R | both |
| Slope and concentration index | `equity.ts` | NumPy, R `lm` | both |
| Mean, variance, quantiles, correlations, regression, HC3 errors | `stats.ts` | SciPy, NumPy, R | `stats.test.ts`, `verify.R` |
| Weighted interval score | `pipeline/flu.py` | the definition with interval scores | `test_pipeline.py` |

Zero or negative denominators, more cases than people, empty cells and mismatched lengths are refused with a message.

Rate intervals in the workbench use the normal approximation on the log scale, which is rough below about ten events. Not implemented: indirect standardization, survey design effects, hierarchical or small-area models, survival analysis.
