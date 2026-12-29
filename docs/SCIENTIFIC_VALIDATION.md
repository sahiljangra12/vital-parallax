# Scientific validation

Automated checks by this project. They are not peer review.

## Data, every release
1. Licence, unit, dates, entity codes, duplicates, ranges, jumps and constant series (`pipeline/validate.py`)
2. Comparison with the previous release. Changed units, large shifts or lost data put a series on hold
3. Cross-checks between series, listed below
4. Random values fetched a second time by another program (`pipeline/crosscheck.py`)
5. Published files compared value by value with the snapshot (`tests/scientific/data.test.ts`)

| Cross-check, version 2026.12.29.1928 | Values | Result |
|---|---|---|
| Health spending share equals spending per person divided by GDP per person | 4,534 | explained: 4014 of 4534 values agree. WHO divides by the GDP it held at the time, and the World Bank has revised GDP since, so some gaps are expected. |
| Out-of-pocket share equals out-of-pocket spending divided by total spending | 4,561 | agrees |
| Government share of GDP equals its share of health spending times the health share of GDP | 4,546 | agrees |
| Old-age dependency ratio equals ages 65 and over divided by ages 15 to 64 | 14,292 | agrees |
| Child dependency ratio equals ages 0 to 14 divided by ages 15 to 64 | 14,292 | agrees |
| The three age groups add up to 100% | 17,490 | agrees |
| Government, private and external health spending add up to 100% | 4,547 | agrees |
| Newborn mortality is never above infant mortality | 11,743 | agrees |
| Infant mortality is never above under-five mortality | 13,510 | agrees |
| Healthy life expectancy is never above life expectancy (WHO) | 4,464 | agrees |
| Safely managed water never exceeds basic water | 4,411 | agrees |
| Safely managed sanitation never exceeds basic sanitation | 4,317 | agrees |
| Controlled high blood pressure never exceeds treated | 5,790 | agrees |
| Severe food insecurity never exceeds moderate or severe | 1,513 | agrees |
| Population growth equals the log change of population | 14,073 | agrees |
| Countries add up to the published world population | 66 | agrees |
| Member countries add up to the published population: East Asia & Pacific | 66 | agrees |
| Member countries add up to the published population: Europe & Central Asia | 66 | agrees |
| Member countries add up to the published population: Latin America & Caribbean | 66 | agrees |
| Member countries add up to the published population: Middle East, North Africa, Afghanistan & Pakistan | 66 | agrees |
| Member countries add up to the published population: North America | 66 | agrees |
| Member countries add up to the published population: South Asia | 66 | agrees |
| Member countries add up to the published population: Sub-Saharan Africa | 66 | agrees |
| Population-weighted world average rebuilt: Urban population | 16 | agrees |
| Population-weighted world average rebuilt: Basic drinking water | 15 | agrees |
| Population-weighted world average rebuilt: Tuberculosis incidence | 15 | agrees |
| Life expectancy: World Bank (UN Population Division) against WHO | 4,440 | agrees |
| Maternal mortality: World Bank against WHO | 4,656 | agrees |
| Diabetes: International Diabetes Federation against WHO | 207 | agrees |
| Random values fetched again from the official API | 25 | agrees |

## Studies
| Study | Pass A | Pass B | R | Outside review |
|---|---|---|---|---|
| VP-2026-001 | Python | TypeScript, agrees | agrees | SCIENTIFIC REVIEW REQUIRED |
| VP-2026-002 | Python | TypeScript, agrees | not run | SCIENTIFIC REVIEW REQUIRED |
| VP-2026-003 | Python | TypeScript, agrees | not run | SCIENTIFIC REVIEW REQUIRED |
| VP-2026-004 | Python | TypeScript, agrees | not run | SCIENTIFIC REVIEW REQUIRED |
| VP-2026-005 | Python | TypeScript, agrees | not run | SCIENTIFIC REVIEW REQUIRED |

Pass B uses the same frozen data and separate code. Both passes were written by the same AI system, so a shared misunderstanding of a method is possible. That is what the outside review is for. Pass B rebuilds the main estimates. Bootstrap intervals exist only in Pass A.

## Forecast scoring
49,078 forecasts matched to their target week, 0 misaligned. For 378 pairs of forecast and target, the first public outcome came after the forecast was due. The score is tested against the definition in Bracher et al. 2021 with 200 random forecasts.

## References
28 papers compared with PubMed by `pipeline/references.py` for title, year, first author, DOI and retraction. The job runs every Saturday.
