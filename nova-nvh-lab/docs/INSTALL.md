# Install and run Nova NVH Lab

## Requirements

- Node.js 22 or later
- A modern browser
- No API keys for core diagnostics

## Commands

```bash
cd nova-nvh-lab
npm install
npm test
npm run build
npm start
```

Development server:

```bash
npm run dev
```

Open `http://127.0.0.1:4173`.

## Offline use

After `npm run build`, `npm start` serves the static production files from `dist/` on loopback. Core tools, IndexedDB memory, FFT analysis and diagnostic reasoning do not require internet access or an AI subscription.

## Microphone and motion

The Measure mic and Measure accel buttons request browser permissions. Denial is reported as an error. Browser speech recognition is labelled as unverified for offline use.

## Data

Local data lives in IndexedDB database `nova-nvh-lab`. Use Export data to download JSON. Delete requires the confirm control after review.
