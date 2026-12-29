# VP-2026-005: Missing data in global health comparisons

Status: computations verified. SCIENTIFIC REVIEW REQUIRED. The question was set in the project brief before the data was downloaded. The plan was not registered in advance.

| Item | Content |
|---|---|
| Objective | Measure how many countries have recent values for modelled and measured indicators, and what happens if gaps are dropped. |
| Background and existing evidence | GATHER statement (2016). Alkema et al. (2016) on maternal mortality estimates. |
| Research gap | Maps rarely tell readers which values are measured. |
| Question | How do missing observations affect international health comparisons? |
| Eligibility | 194 countries. Fourteen indicators from this library chosen before the analysis, 4 modelled and 10 measured. |
| Population | Countries |
| Geographic scope | World |
| Observation period | Values from 2021 to 2025 count as recent |
| Design | Descriptive, cross-sectional or repeated cross-sectional, with published aggregate statistics. No causal effect is estimated. |
| Exposure or grouping | Type of indicator, income group, a figure for death registration since 2016 |
| Outcome | Share of countries with a recent value, median maternal mortality ratio |
| Covariates | Income group |
| Possible confounders | Which surveys are run in which countries |
| Missing data | Missingness is the subject of the study. |
| Statistical methods | Counts, percentages and medians. No model is fitted. |
| Sampling | All countries |
| Measurement limits | “Modelled” and “measured” are simple labels. |
| Sensitivity analyses | Values from any year instead of the last five |
| Departures from the brief | None |
| Validation | Pass A: `analyze.py` (Python). Pass B: `tests/scientific/research.test.ts` (TypeScript, separate code). Study 1 is also repeated in R. |
| Ethics | Public aggregate statistics only. No human participants and no individual records. No ethics approval was sought or needed for this kind of data. |
| Privacy | Suppressed values stay suppressed. No attempt is made to identify anyone. |
| Reproduction | `make reproduce RESEARCH_ID=VP-2026-005` with the frozen `data.csv.gz` |
| Publication | Allowed as a descriptive study. A medical conclusion would need a named qualified reviewer in `review.json`. |

## Reporting checklist

Checklist used: GATHER and STROBE. Covered: title and design, background, objective, setting, participants or places, variables, data sources, bias, sample size, statistical methods, missing data, main results with uncertainty, other analyses, limitations, interpretation, generalisability. Funding: none.
Not covered: a flow diagram, and registration of the protocol.
