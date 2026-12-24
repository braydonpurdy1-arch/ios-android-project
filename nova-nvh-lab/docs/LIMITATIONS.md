# Known limitations and remaining blockers

## Limitations

- No live vehicle telemetry, DTC reader, RAISE decode map or TS-series service binding.
- 6L50 identification is unverified. Published family ratios are not used as vehicle facts.
- No local language model is installed. Replies come from the deterministic orchestrator.
- Browser speech recognition is not claimed to be offline.
- Desktop machines usually lack a usable accelerometer.
- Native Android/iOS modules are contracts, not running apps.
- The existing `vf-ui` repository was not modified.

## Blockers

- Physical verification on the Lenovo mule and TS-series head unit.
- Discovery of a lawful read-only vehicle-data path.
- Owner entry of service history, modifications and symptoms.
- Optional cloud provider enablement with credentials stored off-frontend, if desired later.
