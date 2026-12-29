# VP-2026-003: Accuracy of FluSight forecasts by horizon

Status: computations verified. SCIENTIFIC REVIEW REQUIRED. The question was set in the project brief before the data was downloaded. The plan was not registered in advance.

| Item | Content |
|---|---|
| Objective | Score past public forecasts of influenza hospital admissions at each horizon. |
| Background and existing evidence | Mathis et al. (2024), Bracher et al. (2021), Bosse et al. (2023). |
| Research gap | No open page scores the seasons since 2023 with both scales and coverage. |
| Question | How accurately did published FluSight forecasts perform at each horizon? |
| Eligibility | Forecasts with all 23 quantiles for weekly hospital admissions, horizons 0 to 3, from the baseline and the ensemble, with a final outcome. |
| Population | Hospital admissions with confirmed influenza |
| Geographic scope | 50 states, DC, Puerto Rico and the national total |
| Observation period | October 2023 to December 2026 |
| Design | Descriptive, cross-sectional or repeated cross-sectional, with published aggregate statistics. No causal effect is estimated. |
| Exposure or grouping | Forecast model and horizon |
| Outcome | Weighted interval score, relative score, coverage of the 50% and 95% ranges |
| Covariates | None |
| Possible confounders | Changes in hospital reporting rules, season severity |
| Missing data | Only targets that both models forecast are compared. |
| Statistical methods | Mean score and ratio to the baseline on common targets, on counts and on the log scale. Block bootstrap of four-week blocks for the overall ratio. |
| Sampling | All eligible forecasts |
| Measurement limits | Outcomes are final values. Teams saw earlier versions. |
| Sensitivity analyses | By season and by scale |
| Departures from the brief | Trio, a model of Sahil Lab, is shown for its few scored weeks. The conflict of interest is stated in the text. |
| Validation | Pass A: `analyze.py` (Python). Pass B: `tests/scientific/research.test.ts` (TypeScript, separate code). Study 1 is also repeated in R. |
| Ethics | Public aggregate statistics only. No human participants and no individual records. No ethics approval was sought or needed for this kind of data. |
| Privacy | Suppressed values stay suppressed. No attempt is made to identify anyone. |
| Reproduction | `make reproduce RESEARCH_ID=VP-2026-003` with the frozen `data.csv.gz` |
| Publication | Allowed as a descriptive study. A medical conclusion would need a named qualified reviewer in `review.json`. |

## Reporting checklist

Checklist used: EPIFORGE items on data, methods and evaluation. Covered: title and design, background, objective, setting, participants or places, variables, data sources, bias, sample size, statistical methods, missing data, main results with uncertainty, other analyses, limitations, interpretation, generalisability. Funding: none.
Not covered: a flow diagram, and registration of the protocol.
