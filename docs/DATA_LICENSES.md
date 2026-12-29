# Data licences

The full directory is in [DATA-LICENSES.md](../DATA-LICENSES.md). The pipeline enforces it: `license_ok()` in `pipeline/validate.py` rejects a series whose licence does not allow redistribution, and a test covers non-commercial, no-derivatives and missing licences. WHO terms are the one listed exception, because WHO allows free, non-commercial republication with credit on the same terms.
