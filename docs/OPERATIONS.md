# Operations for the owner

**Normally nothing needs doing.** GitHub sends an e-mail when a workflow fails, and one issue is opened for each kind of problem.

| Task | How |
|---|---|
| Refresh data now | Actions → Refresh data → Run workflow |
| Pause all automation | Settings → Secrets and variables → Actions → Variables: `AUTOMATION_PAUSED` = `true` |
| Accept a unit change that put a series on hold | Add it to `registry/approved-changes.json` |
| Add an indicator | Add a line to `registry/indicators.tsv` and push |
| Withhold a wrong value | Add a rule to `registry/data-rules.json` |
| Record a correction | Add an entry to `src/content/corrections.json` |
| Release a study with a medical conclusion | A qualified person fills `reviewed_by`, `reviewer_role` and `date` in `review.json` |

## Recovery

- **Bad data went out:** the `data` branch holds `previous/` and `previous-special/`. Copy them over `current/` and `special/`, push the branch, and run Test and deploy.
- **Bad code went out:** revert the commit on `main`. Every release is rebuilt from the repository. The last good deployment stays online until the new one passes its tests.
- **A source is down:** nothing changes on the site. The refresh keeps the last good series and lists it under Updates.
- **Schedules stopped:** GitHub pauses schedules after 60 days without activity. The daily health check switches them on again and restarts a refresh that is more than 40 hours old.

## Reviewers wanted

An epidemiologist or biostatistician for the five studies, a clinician for the wording on disease pages, and a person who uses a screen reader.
