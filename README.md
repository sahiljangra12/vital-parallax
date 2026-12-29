# VitalParallax

A new perspective on human health. Population health statistics with dates, sources and uncertainty. A division of [Sahil Lab](https://sahillab.com).

**Site:** https://sahillab.com/vital-parallax/ (GitHub Pages of this repository)

This project shows statistics about populations, for education and research. It gives no medical advice, diagnosis or personal risk. No clinician or epidemiologist has reviewed it yet.

## What is in it

- 165 health indicators for 217 countries and economies, from the World Bank, WHO and Eurostat, with numerator, denominator, age adjustment and published intervals
- Access to care in Baltimore's census tracts, health by household wealth, population pyramids to 2050, US mortality since 1900 and scored flu forecasts
- Observatory (globe, map, table), Compare, Chart Studio, a biostatistics workbench, plain-language search and an evidence library
- Five short studies with frozen data, protocols and two separate calculations

## Run it

```
npm ci && pip install -r pipeline/requirements.txt
git fetch origin data && mkdir -p snapshot && git archive FETCH_HEAD | tar -x -C snapshot   # verified data
npm run build && npm run serve                    # http://localhost:4321/vital-parallax/
npm test && python -m unittest discover -s tests/pipeline
npm run e2e
make reproduce RESEARCH_ID=VP-2026-001
```

## How it stays current

GitHub Actions reads the official sources, validates every series, cross-checks them, saves a versioned snapshot on the `data` branch and then builds, tests and deploys the site. A series that fails stays at its last good version. See [docs/AUTOMATION_STATUS.md](docs/AUTOMATION_STATUS.md) and [docs/OPERATIONS.md](docs/OPERATIONS.md).

## Documents

Start with [IMPLEMENTATION_STATUS](docs/IMPLEMENTATION_STATUS.md), [MEDICAL_SCOPE](docs/MEDICAL_SCOPE.md), [KNOWN_LIMITATIONS](docs/KNOWN_LIMITATIONS.md) and [DATA-LICENSES](DATA-LICENSES.md).

Parts of the chart engine, build scripts and pipeline were adapted from AsankhOrbit, another Sahil Lab project. That repository was read and not changed.
