# Execution checklist

## Mandatory tests
| # | Test | Where | Result |
|---|---|---|---|
| 01 | India profile, value, year, unit, CSV | e2e 01 (uses health spending), data.test (life expectancy) | passed |
| 02 | Canada and US spending, currency, year, denominator | e2e 02b | passed |
| 03 | Unlike age standardization | core.test, e2e compare | passed |
| 04 | Missing is not zero | e2e 03, epi.test | passed |
| 05 | Suppressed or absent estimate stays blank | e2e 05b, data.test | passed |
| 06 | Population-weighted average | epi.test, verify.R | passed |
| 07 | Percentage points and percent change | epi.test, e2e calculator | passed |
| 08 | Age standardization | epi.test, verify.R | passed |
| 09, 10 | Forecast alignment, no later information | test_pipeline, special dataset checks | passed |
| 11 | Source down keeps verified data | test_pipeline Recovery | passed |
| 12 | Invalid denominator refused | epi.test, e2e calculator | passed |
| 13 | Unsupported medical conclusion blocked | gate.test | passed |
| 14 | Source and dates in exports | e2e 04, core.test | passed |
| 15 | Deep links under the base path | e2e sitemap, live smoke | passed |
| 16 | No personal data collected | e2e network and cookies | passed |
| 17 | Phone charts | e2e phone project | passed |
| 18 | Local data can be cleared | e2e | passed |
| 19 | Citations match real records | references.yml | passed |
| 20 | Studies reproduce in a clean environment | deploy.yml | passed |
| 21 | Release cannot touch other repositories | test_pipeline Guard, workflow token is limited to this repository | passed |

## Release gates
Gates 01 to 12 and 14 to 20: met, with the evidence above and in REPORTS.md. Gate 08 covers direct standardization and labels, because the sources do the adjusting. **Gate 13, qualified review: not met.** Only descriptive studies are published, with a visible label. The gate blocks everything that would need the review.
