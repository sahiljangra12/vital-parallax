# VP-2026-004: Access to care across Baltimore neighborhoods

Status: computations verified. SCIENTIFIC REVIEW REQUIRED. The question was set in the project brief before the data was downloaded. The plan was not registered in advance.

| Item | Content |
|---|---|
| Objective | Describe how published access indicators vary across census tracts grouped by poverty. |
| Background and existing evidence | Penchansky and Thomas (1981), Levesque et al. (2013), Robinson (1950, reprinted 2009), PLACES documentation. |
| Research gap | Public maps often show clinics alone and read distance as access. |
| Question | How do published access indicators vary across Baltimore neighborhoods? |
| Eligibility | Census tracts of Baltimore city with residents and a published poverty rate. |
| Population | Civilian residents of 198 tracts |
| Geographic scope | Baltimore city, Maryland |
| Observation period | ACS 2020 to 2024, PLACES 2025 release, HRSA and CMS files of late 2026 |
| Design | Descriptive, cross-sectional or repeated cross-sectional, with published aggregate statistics. No causal effect is estimated. |
| Exposure or grouping | Tract poverty rate, in fifths of equal population |
| Outcome | Uninsured share, households without a vehicle, distance to the nearest health center and hospital, shortage designation |
| Covariates | None |
| Possible confounders | Age structure, transit, housing history, Medicaid eligibility |
| Missing data | Tracts without a published estimate stay blank. Suppressed values are not rebuilt. |
| Statistical methods | Population-weighted means by fifth. Intervals from published margins of error. Spearman correlations with bootstrap intervals. |
| Sampling | ACS is a sample survey with published margins of error. |
| Measurement limits | Small tract samples. PLACES values are model output. Distances are straight lines. |
| Sensitivity analyses | Survey against model values for insurance. Hospitals as well as health centers. |
| Departures from the brief | Travel time by bus was planned and needs a transit network. It is listed for 2027. |
| Validation | Pass A: `analyze.py` (Python). Pass B: `tests/scientific/research.test.ts` (TypeScript, separate code). Study 1 is also repeated in R. |
| Ethics | Public aggregate statistics only. No human participants and no individual records. No ethics approval was sought or needed for this kind of data. |
| Privacy | Suppressed values stay suppressed. No attempt is made to identify anyone. |
| Reproduction | `make reproduce RESEARCH_ID=VP-2026-004` with the frozen `data.csv.gz` |
| Publication | Allowed as a descriptive study. A medical conclusion would need a named qualified reviewer in `review.json`. |

## Reporting checklist

Checklist used: STROBE. Covered: title and design, background, objective, setting, participants or places, variables, data sources, bias, sample size, statistical methods, missing data, main results with uncertainty, other analyses, limitations, interpretation, generalisability. Funding: none.
Not covered: a flow diagram, and registration of the protocol.
