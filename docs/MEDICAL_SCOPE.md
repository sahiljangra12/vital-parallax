# Medical scope

VitalParallax publishes statistics about populations.

| Does | Does not |
|---|---|
| Show published population estimates with sources and intervals | Diagnose, treat, triage or suggest a dose |
| Compare countries, regions and neighborhoods | Predict anyone's own risk |
| Score past public forecasts | Forecast disease or submit forecasts |
| Explain how health statistics work | Collect or store patient information |

## How the limit is enforced

- `personal()` in `src/lib/ask.ts` catches questions about one person's health and answers with a referral. Questions about self-harm get helpline information. Tests cover both. The check uses fixed word patterns, so unusual wording can slip through. In that case the search only finds an indicator or reports no match, because it cannot write free text.
- `scripts/release-gate.mjs` blocks advice, claims of cure, personal risk and clinical validation in studies. A study marked as consequential cannot be built into the site without a named qualified reviewer in `review.json`.
- Every page carries the scope statement in the footer. Exported charts say that they cannot show a person's own risk.

## Status

QUALIFIED MEDICAL REVIEW REQUIRED. No clinician, epidemiologist or biostatistician outside the project has reviewed the site. No regulator or institution has approved it, and none is claimed.
