# VP-2026-002: Population aging and the crude death rate

Status: computations verified. SCIENTIFIC REVIEW REQUIRED. The question was set in the project brief before the data was downloaded. The plan was not registered in advance.

| Item | Content |
|---|---|
| Objective | Show how age structure affects comparisons of the crude death rate. |
| Background and existing evidence | Crude rates mix risk and age structure. Luy et al. (2020) explain how life expectancy removes age structure. |
| Research gap | Few public explanations use current values for all countries. |
| Question | How does population aging change comparisons of the crude death rate? |
| Eligibility | Every World Bank economy with a crude death rate, life expectancy and the share aged 65 and over. |
| Population | Whole resident populations |
| Geographic scope | 217 economies |
| Observation period | 2024, and change from 2000 to 2019 |
| Design | Descriptive, cross-sectional or repeated cross-sectional, with published aggregate statistics. No causal effect is estimated. |
| Exposure or grouping | Share of the population aged 65 and over |
| Outcome | Crude deaths per 1,000 people |
| Covariates | Life expectancy at birth |
| Possible confounders | Migration, epidemics, conflict, the oldest ages within the 65 and over group |
| Missing data | Complete cases |
| Statistical methods | Spearman correlations. Share of variance explained by each variable alone and together. Count of economies where both measures rose. |
| Sampling | All available economies |
| Measurement limits | Values come from one demographic model, so part of the fit is built in. |
| Sensitivity analyses | Economies above one million people only. Year 2019. |
| Departures from the brief | A full age standardization needs death rates by age for every country, which the open sources used here do not provide. |
| Validation | Pass A: `analyze.py` (Python). Pass B: `tests/scientific/research.test.ts` (TypeScript, separate code). Study 1 is also repeated in R. |
| Ethics | Public aggregate statistics only. No human participants and no individual records. No ethics approval was sought or needed for this kind of data. |
| Privacy | Suppressed values stay suppressed. No attempt is made to identify anyone. |
| Reproduction | `make reproduce RESEARCH_ID=VP-2026-002` with the frozen `data.csv.gz` |
| Publication | Allowed as a descriptive study. A medical conclusion would need a named qualified reviewer in `review.json`. |

## Reporting checklist

Checklist used: STROBE. Covered: title and design, background, objective, setting, participants or places, variables, data sources, bias, sample size, statistical methods, missing data, main results with uncertainty, other analyses, limitations, interpretation, generalisability. Funding: none.
Not covered: a flow diagram, and registration of the protocol.
