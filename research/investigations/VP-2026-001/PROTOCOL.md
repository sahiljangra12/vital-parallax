# VP-2026-001: Health spending and life expectancy

Status: computations verified. SCIENTIFIC REVIEW REQUIRED. The question was set in the project brief before the data was downloaded. The plan was not registered in advance.

| Item | Content |
|---|---|
| Objective | Describe how current health spending per person and life expectancy at birth vary across countries, and whether the pattern repeats in changes over time. |
| Background and existing evidence | Preston (1975) described the income curve. Papanicolas et al. (2018) compared high-income systems. Nolte and McKee (2008) used deaths that care can prevent. |
| Research gap | Public charts of spending and life expectancy rarely show how much of the pattern is national income. |
| Question | How do health spending and life expectancy vary across countries, and does the pattern hold over time? |
| Eligibility | Every World Bank economy with both values in the year studied. |
| Population | Whole resident populations. The unit of analysis is the country. |
| Geographic scope | Up to 217 economies |
| Observation period | 2023, with 2000 and 2019 as comparisons |
| Design | Descriptive, cross-sectional or repeated cross-sectional, with published aggregate statistics. No causal effect is estimated. |
| Exposure or grouping | Current health expenditure per person, PPP, current international $ |
| Outcome | Period life expectancy at birth, both sexes |
| Covariates | GDP per person, PPP, constant 2021 international $ |
| Possible confounders | National income, education, HIV, violence, diet, tobacco, age structure, inequality |
| Missing data | Complete cases. Countries without a value are left out and counted. |
| Statistical methods | Spearman correlation with a bootstrap interval. Least squares of life expectancy on log2 spending with HC3 errors, with and without GDP. Spearman correlation between changes from 2000 to 2019. |
| Sampling | No sample is drawn. All available economies are used. |
| Measurement limits | Both variables are estimates in many countries. Current prices include inflation. |
| Sensitivity analyses | Years 2000 and 2019. Without sub-Saharan Africa. Highest third of spenders only. |
| Departures from the brief | The brief named healthy life expectancy as a further outcome. It is left for the 2027 study. |
| Validation | Pass A: `analyze.py` (Python). Pass B: `tests/scientific/research.test.ts` (TypeScript, separate code). Study 1 is also repeated in R. |
| Ethics | Public aggregate statistics only. No human participants and no individual records. No ethics approval was sought or needed for this kind of data. |
| Privacy | Suppressed values stay suppressed. No attempt is made to identify anyone. |
| Reproduction | `make reproduce RESEARCH_ID=VP-2026-001` with the frozen `data.csv.gz` |
| Publication | Allowed as a descriptive study. A medical conclusion would need a named qualified reviewer in `review.json`. |

## Reporting checklist

Checklist used: STROBE. Covered: title and design, background, objective, setting, participants or places, variables, data sources, bias, sample size, statistical methods, missing data, main results with uncertainty, other analyses, limitations, interpretation, generalisability. Funding: none.
Not covered: a flow diagram, and registration of the protocol.
