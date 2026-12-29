# Research roadmap 2027

Twelve proposed studies, one a month. All are PROPOSED. None has started, and no result is implied. A study is published only when it passes its checks and the release gate, whatever the date.

Done in 2026: VP-2026-001 to VP-2026-005, see `research/investigations/`. All five are waiting for outside review.

## VP-2027-001, January: Global healthcare spending and life expectancy

- Question: How do healthcare expenditure and reported life expectancy vary across countries after accounting for relevant differences in definitions and population characteristics?
- Why: A first look is published as VP-2026-001. The full study adds within-country change, age structure and different definitions of spending.
- Data: `health-spending-pc-ppp`, `life-expectancy`, `healthy-life-expectancy`, `population-65-plus`
- Method: Panel models with country effects, checked against first differences and alternative outcomes.
- Known limits: Reverse causation and income cannot be separated with country averages.
- Literature: Search to be run and logged before the protocol is fixed.
- Review needed: A health economist
- Privacy: aggregate public data only
- Next action: write `PROTOCOL.md` on 1 January 2027

## VP-2027-002, February: Baltimore healthcare accessibility

- Question: How do publicly available healthcare access indicators vary across Baltimore neighborhoods?
- Why: A first look is published as VP-2026-004. The full study adds travel time by public transport and several ACS releases.
- Data: `uhc-index`
- Method: Tract-level description with survey margins of error, and network travel times from open transit schedules.
- Known limits: Survey samples are small in single tracts. Facility lists do not show capacity.
- Literature: Search to be run and logged before the protocol is fixed.
- Review needed: A health services researcher and a community reviewer
- Privacy: aggregate public data only
- Next action: write `PROTOCOL.md` on 1 February 2027

## VP-2027-003, March: Historical public health forecast evaluation

- Question: How accurately did eligible previously published aggregate forecasts perform across different forecast horizons?
- Why: A first look is published as VP-2026-003. The full study compares every eligible team on common targets.
- Data: results of the year’s studies
- Method: Weighted interval score, coverage and pairwise comparison following the FluSight evaluation rules.
- Known limits: Outcomes are revised after first publication. The lab enters this challenge itself, which is a conflict of interest to disclose.
- Literature: Search to be run and logged before the protocol is fixed.
- Review needed: A forecasting researcher outside the lab
- Privacy: aggregate public data only
- Next action: write `PROTOCOL.md` on 1 March 2027

## VP-2027-004, April: Maternal healthcare inequality

- Question: How do published maternal health indicators vary across regions and income groups?
- Why: Averages hide who is left without a skilled attendant at birth.
- Data: `maternal-mortality`, `skilled-birth`, `prenatal-care-four`
- Method: Slope and concentration indices on survey wealth groups, with survey uncertainty.
- Known limits: Many surveys are old. Modelled mortality has wide intervals.
- Literature: Search to be run and logged before the protocol is fixed.
- Review needed: A maternal health epidemiologist
- Privacy: aggregate public data only
- Next action: write `PROTOCOL.md` on 1 April 2027

## VP-2027-005, May: Population aging

- Question: How does changing population age structure affect comparisons of mortality and healthcare demand indicators?
- Why: A first look is published as VP-2026-002. The full study uses direct standardization by age.
- Data: `population-65-plus`, `dependency-ratio-old`, `death-rate`
- Method: Direct standardization and decomposition of rate differences.
- Known limits: Needs age-specific death rates that are not yet connected.
- Literature: Search to be run and logged before the protocol is fixed.
- Review needed: A demographer
- Privacy: aggregate public data only
- Next action: write `PROTOCOL.md` on 1 May 2027

## VP-2027-006, June: Mental healthcare accessibility

- Question: What geographic differences exist in published mental healthcare access and workforce indicators?
- Why: Staff counts are the only comparable measure for many countries.
- Data: `psychiatrists`, `psychologists`, `mental-health-nurses`
- Method: Descriptive comparison by income group, with coverage maps and sensitivity to missing countries.
- Known limits: The WHO atlas values date from 2013 to 2017.
- Literature: Search to be run and logged before the protocol is fixed.
- Review needed: A mental health services researcher
- Privacy: aggregate public data only
- Next action: write `PROTOCOL.md` on 1 June 2027

## VP-2027-007, July: Environmental health

- Question: How do neighborhood environmental indicators and aggregate population health measures vary geographically?
- Why: Heat, trees and air differ sharply inside one city.
- Data: `pm25-exposure`
- Method: Spatial description with spatial autocorrelation checks.
- Known limits: Neighborhood averages cannot explain individual illness.
- Literature: Search to be run and logged before the protocol is fixed.
- Review needed: An environmental epidemiologist
- Privacy: aggregate public data only
- Next action: write `PROTOCOL.md` on 1 July 2027

## VP-2027-008, August: Healthcare financial protection

- Question: How do out-of-pocket health expenditures differ across countries and economic groups?
- Why: People can be covered on paper and still pay most of the bill.
- Data: `out-of-pocket-share`, `financial-hardship`, `catastrophic-10`
- Method: Comparison by income group and over time, with definitions side by side.
- Known limits: Household surveys differ in how they ask about spending.
- Literature: Search to be run and logged before the protocol is fixed.
- Review needed: A health economist
- Privacy: aggregate public data only
- Next action: write `PROTOCOL.md` on 1 August 2027

## VP-2027-009, September: Nutrition and development

- Question: What associations exist between published population nutrition indicators and socioeconomic development measures?
- Why: Stunting has fallen more slowly in some fast-growing economies.
- Data: `stunting`, `wasting`, `undernourishment`, `gdp-per-capita-ppp`
- Method: Cross-country and within-country association with robust errors.
- Known limits: Association does not show cause.
- Literature: Search to be run and logged before the protocol is fixed.
- Review needed: A nutrition epidemiologist
- Privacy: aggregate public data only
- Next action: write `PROTOCOL.md` on 1 September 2027

## VP-2027-010, October: Healthcare workforce

- Question: How do published healthcare workforce densities vary across regions and urbanization levels?
- Why: National averages hide where staff actually work.
- Data: `physicians`, `nurses`, `urban-population`
- Method: Comparison by region and income, with checks on definitions of practising staff.
- Known limits: Countries count staff in different ways.
- Literature: Search to be run and logged before the protocol is fixed.
- Review needed: A health workforce researcher
- Privacy: aggregate public data only
- Next action: write `PROTOCOL.md` on 1 October 2027

## VP-2027-011, November: International health data comparability

- Question: How do missing observations, age standardization and changing definitions affect international health comparisons?
- Why: A first look at missing data is published as VP-2026-005.
- Data: `obesity`, `obesity-crude`, `maternal-mortality-national`, `maternal-mortality`
- Method: Compare rankings under crude and standardized values and under different sources.
- Known limits: Only a few indicators exist in both versions.
- Literature: Search to be run and logged before the protocol is fixed.
- Review needed: A biostatistician
- Privacy: aggregate public data only
- Next action: write `PROTOCOL.md` on 1 November 2027

## VP-2027-012, December: VitalParallax Annual Global Health Intelligence Report

- Question: What did the year's studies find, fail to find and correct?
- Why: One place for completed, inconclusive and corrected work.
- Data: results of the year’s studies
- Method: Synthesis of completed studies, reproductions, corrections and open gaps.
- Known limits: Covers only studies that passed review.
- Literature: Search to be run and logged before the protocol is fixed.
- Review needed: An external reader
- Privacy: aggregate public data only
- Next action: write `PROTOCOL.md` on 1 December 2027
