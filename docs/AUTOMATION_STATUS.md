# Automation status

All times America/New_York unless marked UTC. GitHub can start scheduled runs late, so this is not real-time monitoring.

| Workflow | Schedule | Does | Tried on 2026-12-29 |
|---|---|---|---|
| Refresh data | daily 03:17. WHO and Eurostat on Mondays | Fetch, validate, compare, cross-check, publish the snapshot, start a deployment | success |
| Test and deploy | after a data change or a code change | Build, gate, all tests, R, three browsers, deploy, live check | success |
| Operations, health | daily 22:11 UTC | Live check, missed refresh, keeps schedules on | success |
| Operations, weekly and audit | Sunday 13:43 UTC | Cross-checks, reruns all studies, links, report, Lighthouse | success |
| Operations, archive | 2 January, April, July, October, 14:27 UTC | Data release | success, `data-2026.12.29.1928` |
| References | Saturday 17:07 UTC. New papers on the first Saturday | Compares papers with PubMed | success |

The directive suggests separate jobs at fixed hours from 02:00 to 22:00 and themed weekdays. They are combined, because each step depends on the one before and most sources change a few times a year. Research and review tasks on the calendar need a person and are not automated.

Failures: the site keeps the last good version, and one issue per problem type is opened. The scheduled runs themselves have not happened yet. Each job was started by hand once.
