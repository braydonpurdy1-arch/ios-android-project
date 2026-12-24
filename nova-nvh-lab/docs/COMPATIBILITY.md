# Compatibility report

This report records what was actually exercised in the build environment. It is not a claim of vehicle or head-unit compatibility.

| Surface | Status | Evidence |
| --- | --- | --- |
| Desktop browser UI | Candidate | Production build and automated tests; browser preview recorded separately |
| 1280×720 layout | CSS target | Layout rules included; physical TS display not connected |
| iPhone / Android tablet layout | CSS target | Responsive breakpoints included; physical devices not connected |
| IndexedDB | Implemented | Persistence test uses IndexedDB in the test runtime |
| Microphone | Browser API | Requires permission; not hardware-verified here unless a capture succeeds in preview |
| Accelerometer | DeviceMotion | Typically unavailable on desktop |
| OBD-II / CAN / RAISE decoder | Unavailable | No vehicle interface opened |
| GM 6L50 identity | Unverified | Recorded as subject to vehicle-specific verification |
| On-device LLM | Not installed | Provider reports unavailable |
| Cloud Gemini / OpenAI / Grok | Disabled | No frontend credentials |
| Android Kotlin module | Source contract only | Not compiled in this environment |
| iOS Swift module | Source contract only | Not compiled in this environment |
| vf-ui Command Center | Not modified | Integration contracts documented; production repo untouched |
