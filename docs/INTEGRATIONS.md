# Integration specifications

Nothing here is connected. VitalParallax works alone. Other projects can read these stable public files. No other repository was changed.

| Division | Could read | File |
|---|---|---|
| AsankhOrbit | Population denominators, health indicators, country metadata | `data/v1/indicators/{id}.json`, `data/v1/countries.json` |
| ProofGravity | Validation reports, study records, reference checks | `data/v1/validation/{id}.json`, `data/v1/crosscheck.json`, `research-files/{study}/` |
| StrataDynamo | Air quality and water indicators by country | `data/v1/indicators/pm25-exposure.json` |
| TheoremDrive | Worked biostatistics with reference values | `tests/scientific/epi.json`, `src/lib/epi.ts` |
| TensorIgnition | Clean CSV files with units and sources | `data/v1/csv/{id}.csv` |
| BodhFoundry | Lessons on rates, standardization and missing data | study pages and `/methods/` |
| NaadForge | Verified charts and study texts | Chart Studio exports |

Contract: `data/v1/` keeps its field names. A breaking change would get a new folder `v2`. Files are static JSON or CSV and need no key. WHO series keep their non-commercial licence.

MedBio and the flu forecasts are linked from the home page. Their code, data and workflows are not used.
