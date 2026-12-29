# Reports, 2026-12-29

## Tests
106 unit and scientific tests, 22 pipeline tests, 70 reference values in R, 5 studies reproduced (5,634 values, 0 differences), 78 browser tests passed and 1 skipped (a phone-only test in the desktop project) in Chromium, a phone profile, Firefox and WebKit. Widths from 320 to 3,440 pixels.

## Accessibility
axe-core with WCAG 2.0 to 2.2 A and AA rules on 51 pages in both themes: no violations. Keyboard use of menu, search and charts is tested. Automated rules find only part of all barriers. No conformance is claimed.

## Performance, Lighthouse on the live site
| Page | Mobile | Desktop | Accessibility | LCP mobile |
|---|---|---|---|---|
| Home | 78 | 100 | 100 | 1.2 s |
| Observatory | 80 | 98 | 100 | 0.9 s |
| India | 100 | 100 | 100 | 1.2 s |
| Baltimore | 100 | 100 | 100 | 1.1 s |
| Chart Studio | 98 | 100 | 100 | 1.1 s |
| Study 1 | 100 | 100 | 100 | 1.1 s |

Home and the observatory lose points on simulated slow phones, because their figures draw thousands of shapes. A lighter phone version of the home figure followed these measurements.

## Security
Static site, no accounts, no cookies, no third-party requests, content security policy, escaped output, formula-safe CSV and Excel files, pinned actions, least-privilege workflow tokens, secret pattern scan at every build, monthly dependency updates. The policy still allows inline scripts, because Astro and the theme switch use them.

## Cost
Money: 0. Actions minutes are free for public repositories. A full release takes about 15 to 30 minutes. Expected use: roughly 400 to 700 minutes a month. Site 206 MB of the 1 GB Pages limit. The `data` branch holds one commit, so it does not grow. API use: about 1,000 requests for a full refresh, and a few on a quiet day. Risk: GitHub could change its free terms.
