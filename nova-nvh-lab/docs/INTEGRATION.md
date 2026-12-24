# Command Center integration

This candidate is the Nova NVH Lab web runtime. It is designed to sit beside VF Command Center rather than replace the locked dashboard.

## Data accepted later

A future adapter may ingest already-decoded, read-only samples with:

- signal ID, value, unit
- source ID
- observation time
- verification status
- freshness policy

Until a source is validated, samples cannot be marked `verified_live`.

## Not integrated in this change

- `braydonpurdy1-arch/vf-ui` production tree
- Android launcher / dashboard
- iOS companion
- Backend AI routing

Those repositories remain under owner control. Native contract files in `native/` describe the intended typed boundary.
