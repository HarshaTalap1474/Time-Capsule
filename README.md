# Time Capsule

[![CI](https://github.com/HarshaTalap1474/Time-Capsule/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/HarshaTalap1474/Time-Capsule/actions/workflows/ci.yml)

A little of today, saved for tomorrow. A MERN app for writing notes to your future self, sealing them until a chosen time, and opening them when that time arrives.

![Time Capsule desktop interface](docs/screenshots/desktop.png)

## Features

- Create a capsule with a title, a message of up to 1,000 characters, and a future unlock date.
- Use **1 minute** to demonstrate the full experience quickly. Tomorrow and one-week shortcuts are also available.
- Watch live countdowns, filter sealed or ready capsules, and read unlocked messages in a letter-style dialog.
- Delete a capsule with confirmation.
- Get inline field errors and clear API/network errors; failed submissions preserve the draft.
- Use the same screen on desktop and mobile, with keyboard-accessible controls and native dialogs.

**Locking is enforced by the API.** Changing the browser clock or bypassing the interface cannot make the server release a message early. List and creation responses contain metadata only. The detail endpoint returns the message only when the server clock reaches the unlock date.

## Tech stack

React, Vite, plain CSS, and Lucide icons on the frontend; Node.js, Express 5, MongoDB, and Mongoose on the backend. Jest + Supertest test the API against a disposable MongoDB instance. React Testing Library + Vitest test the form. Playwright exercises the complete app in a browser.

## Architecture

```text
React form -> fetch POST /api/capsules -> Express route
  -> validateCapsule middleware -> Mongoose Capsule model -> MongoDB
  <- JSON metadata response <-------------------------------------+

Validation / route / database error -> central error handler
  -> JSON error + HTTP status -> fetch wrapper -> inline errors / UI alert
```

`CapsuleForm` checks the input and calls `onCreate` in `App.jsx`. The fetch wrapper in `client/src/api/capsules.js` sends JSON to Express. In `server/src/routes/capsules.js`, the POST route runs `validateCapsule` before calling `Capsule.create`. The middleware validates required fields, length limits, and a future unlock time; Mongoose applies the schema and persists the capsule in MongoDB. The API returns metadata, and React adds the new capsule to the list. Quick options store a duration and calculate the timestamp at submission; manually entered dates are interpreted in IST and sent as UTC timestamps.

Validation errors, route errors, and database failures reach the single `errorHandler` in `server/src/middleware/errors.js`. It sends a consistent `{ error: { message, fields? } }` response with the appropriate HTTP status. The frontend fetch wrapper turns failed responses into `ApiError` objects, and the form or screen displays field errors and API alerts while preserving a failed submission's draft.

### How locked messages are protected

The Mongoose schema in `server/src/models/Capsule.js` sets `select: false` on `message`, excluding it from ordinary query results. List queries explicitly select only title and unlock date, and creation responses are shaped as metadata, so neither endpoint returns message text.

The detail route in `server/src/routes/capsules.js` explicitly requests the message with `.select('+message')`, then compares `capsule.unlockDate.getTime()` with the server's `Date.now()`. If the unlock time is still in the future, it throws a `403` error before sending any capsule data. Only an unlocked capsule returns its message. `select: false` is a default query safeguard; the route's server-time check enforces access to the explicitly selected message. The browser countdown is only a display and cannot override that check.

### Main folders

```text
client/src/             React screen, API calls, components, and styles
client/src/tests/       React Testing Library tests for form and time display
server/src/routes/     Express capsule endpoints and lock checks
server/src/middleware/ Input validation and central error responses
server/src/models/     Mongoose capsule schema and persistence model
server/tests/          Jest and Supertest API integration tests
e2e/                   Playwright browser tests
scripts/               Disposable browser-test server and sample data
docs/screenshots/      Desktop, opened-message, and mobile screenshots
```

## Prerequisites

- Node.js **22.12 or newer**; development and verification used Node.js 24.
- npm and Git.
- A running MongoDB server, or a MongoDB Atlas connection string, for normal app use.
- Internet access for dependency installation and the first automatic download of the test MongoDB binary.

## Setup and development

```bash
git clone https://github.com/HarshaTalap1474/Time-Capsule.git
cd Time-Capsule
npm ci
```

Create the backend environment file:

```bash
# macOS / Linux
cp server/.env.example server/.env
```

```powershell
# Windows PowerShell
Copy-Item server/.env.example server/.env
```

Set `MONGODB_URI` in `server/.env` to your local or Atlas database. For local MongoDB, start your MongoDB service first. With Docker already installed, an alternative is:

```bash
docker run --name time-capsule-mongo -p 127.0.0.1:27017:27017 -v time-capsule-data:/data/db -d mongo:8
```

Then run both workspaces:

```bash
npm run dev
```

Open **http://127.0.0.1:5173**. The API runs on port **5000**; Vite proxies `/api` to it. If PowerShell blocks `npm.ps1`, use `npm.cmd` in place of `npm` for these commands.

### Environment variables

| Variable      | Required                | Default / example                        | Purpose                    |
| ------------- | ----------------------- | ---------------------------------------- | -------------------------- |
| `MONGODB_URI` | Yes, for normal startup | `mongodb://127.0.0.1:27017/time_capsule` | Database connection string |
| `PORT`        | No                      | `5000`                                   | Express HTTP port          |

No frontend environment variables are required: requests use the relative `/api` path. If you change the development API port, update the proxy target in `client/vite.config.js` as well. `.env` files are ignored by Git; the example file contains no credentials.

### Production build

```bash
npm run build
npm start
```

Open **http://127.0.0.1:5000**. Express serves the built React app and API from the same origin. Build before starting the server. Production use needs the configured MongoDB connection too.

## One-minute demo

1. Enter a title and message.
2. Click **1 minute**, finish your note, then **Seal this capsule**. Quick options store a duration; the unlock timestamp is calculated when you submit, so typing for more than a minute does not make the selection expire.
3. The card appears with a live countdown. Reloading preserves the capsule.
4. After the countdown reaches zero, click **Open capsule** to read the message.
5. Optionally delete the capsule and confirm the deletion.

The date input and displayed unlock times use **India Standard Time (IST, Asia/Kolkata, UTC+05:30)**, regardless of the browser's timezone. For example, 2:30 pm IST is sent as `09:00:00.000Z` on the same day. API timestamps and MongoDB storage retain UTC to represent the same instant consistently. The countdown uses the browser clock; the API always makes the final unlock decision using server time.

## API

Base path: `/api/capsules`. Requests and responses use JSON, except successful deletion, which has no body.

| Method | Path                | Success | Behavior                                                      |
| ------ | ------------------- | ------- | ------------------------------------------------------------- |
| POST   | `/api/capsules`     | `201`   | Create; return metadata only                                  |
| GET    | `/api/capsules`     | `200`   | List metadata, newest first; never include messages           |
| GET    | `/api/capsules/:id` | `200`   | Return metadata and message when unlocked; `403` while locked |
| DELETE | `/api/capsules/:id` | `204`   | Delete an existing capsule                                    |

Example request body:

```json
{
  "title": "A note for next year",
  "message": "Remember how far you have come.",
  "unlockDate": "2030-01-01T09:00:00.000Z"
}
```

Choose a future timestamp when trying the example. A metadata object contains `_id`, `title`, `unlockDate`, and `isLocked`. A detail response adds `message` only after unlocking.

Validation rules:

- Title must be a nonblank string; it is trimmed and limited to **100 characters**.
- Message must be a nonblank string of at most **1,000 characters**. Its original whitespace and line breaks are preserved.
- Unlock date must be a real calendar date in an ISO timestamp with an explicit timezone, strictly later than the server's current time at creation.
- Character counts use JavaScript string length (UTF-16 code units), consistently with the form's `maxLength`.
- Invalid bodies, malformed JSON, and oversized bodies return `400`.
- Missing or malformed capsule IDs and unknown routes return `404`.

One central error middleware produces this shape:

```json
{
  "error": {
    "message": "Please check the highlighted fields.",
    "fields": {
      "title": "Give your capsule a title."
    }
  }
}
```

`fields` is included only when applicable. API responses use `Cache-Control: no-store`, and unexpected errors return a generic message without internal details.

## Tests and checks

```bash
npm test                    # Jest/Supertest API tests + React Testing Library form tests
npm run test -w server       # API only
npm run test -w client       # Form only
npm run build               # Production bundle
npm run format:check        # Source formatting
```

The API suite uses `mongodb-memory-server` to start a real, disposable MongoDB process. It does not read your development `MONGODB_URI` or touch your data. The first run downloads a platform-specific MongoDB binary and may take longer. Later runs reuse the cached binary. Tests use real timers and supply an explicit OS adapter to address the MongoDB driver's [Jest compatibility issue NODE-7832](https://jira.mongodb.org/browse/NODE-7832).

Coverage includes creation and persistence, required fields and length boundaries, invalid/past dates, malformed JSON, locked access, unlocked access, the exact unlock boundary, list-response privacy, deletion, missing IDs/routes, and central server errors. React tests cover inline errors, one-minute creation after a two-minute typing delay, reset after success, draft preservation after API failure, replacing a quick option with an explicit IST date, and IST date rollover without changing the countdown.

### Browser checks and screenshots

```bash
npx playwright install chromium
npm run test:e2e
```

The browser suite builds the app, starts it on port **4173**, and creates its own temporary database with three sample capsules. It checks a real one-minute unlock, reload persistence, message privacy, opening/deletion, mobile overflow, and visible network errors. Allow roughly 1–2 minutes. Its fixture server is only for tests and does not run during normal startup.

To use an already-installed Chrome on Windows and regenerate the committed screenshots:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'chrome'
$env:CAPTURE_SCREENSHOTS = 'true'
npm.cmd run test:e2e
```

On macOS/Linux:

```bash
CAPTURE_SCREENSHOTS=true npm run test:e2e
```

GitHub Actions uses Node.js 24 LTS on pushes to `main` and pull requests targeting `main`. A root-level `npm ci --include=dev` installs dependencies for both npm workspaces and the root tooling from the committed lockfile. Separate steps run the API tests with `mongodb-memory-server`, client tests, production build, and formatting check. No Atlas credentials or external MongoDB service are required for CI. Browser checks are available locally and are not part of the default CI job.

### Dependency audit

At verification, `npm audit --omit=dev` reported **zero production vulnerabilities**. The full audit reported **18 moderate advisories in the Jest development dependency tree** (including transitive glob/minimatch packages). They remain a development-tooling limitation; no blanket forced upgrades were applied. Recheck with `npm audit` as upstream fixes become available.

## Screenshots

Screenshots are captured from the running app using a disposable database with sample content, not from mockups.

### An opened capsule

![Opened capsule showing its letter](docs/screenshots/opened-capsule.png)

### Mobile

<img src="docs/screenshots/mobile.png" alt="Time Capsule mobile form and capsule list" width="340" />

## Known limitations

- **No user accounts or ownership:** this is a shared collection. Anyone with app/API access can see the list of capsule titles, read unlocked messages, and delete capsules.
- **Unlocking depends on server time:** the server clock must be accurate. Input and display use IST; stored timestamps use UTC. A browser clock that differs from the server may show a capsule as ready before the API allows it to open.
- **No email notification on unlock:** users revisit the app to see ready capsules. Email reminders are a possible next step.
- **The time lock is API access control, not encryption:** messages are stored as plain text in MongoDB. Authentication, per-user authorization, and additional data protection are outside the current scope.
- **Fonts use an external service:** Google Fonts loads when available, with local fallbacks.

## AI development experience: Code0

These are draft review notes for the three selected tasks. Actual Code0 session notes were not supplied, so the prompts, expected assistance, and personal checks below are proposals to confirm after using the extension. The project results describe verified repository behavior; they do not establish that Code0 performed the work or that the author personally ran the checks.

### a) Understanding errors

- **What I asked Code0 — suggested prompt:** “Trace a failed capsule request from the React form to Express. Explain the difference between a validation error, a locked capsule, a missing capsule, and a database failure. Show where each error becomes an HTTP response and how the UI displays it.”
- **How it helped — expected assistance to confirm:** Connect the `validateCapsule` middleware, route errors, central `errorHandler`, and frontend `ApiError` wrapper to make the error flow easier to understand. Record the explanation Code0 actually provides after the review.
- **What I verified myself — proposed personal checks:** Submit an empty form, request a locked capsule directly, and request a nonexistent ID. Check for inline field errors, `403`, and `404` respectively, then run `npm test` and inspect the central-error-handler test. Confirm only the checks personally completed.
- **Final outcome — verified project result:** The existing API tests pass for validation, locked access, missing IDs/routes, and unexpected database errors. The React tests pass for visible errors and preservation of failed drafts. Code0's contribution to this review is not yet confirmed.

### b) Understanding the project and Git structure

- **What I asked Code0 — suggested prompt:** “Explain the client and server workspaces, trace capsule creation through their main files, and show how the npm scripts run them. Review the Git history and explain the feature commits, the main branch, and which local files are excluded from Git.”
- **How it helped — expected assistance to confirm:** Map the repository's folders to their responsibilities and relate each feature commit to the files it changed. Use the explanation to distinguish application code, tests, screenshots, and local environment configuration.
- **What I verified myself — proposed personal checks:** Compare the explanation with `package.json`, the Architecture section, `git log --oneline`, and `git status --short`. Run `git check-ignore server/.env` to confirm the credentials file is ignored, without printing its contents.
- **Final outcome — verified project result:** The repository has separate React and Express workspaces, automated tests, documented startup commands, and feature commits on `main`. The local environment file is ignored by Git. Code0's repository walkthrough and the author's personal checks still need confirmation.

### c) Fixing the 1-minute bug

- **What I asked Code0 — suggested prompt:** “Review why selecting 1 minute and then spending more than a minute writing made the unlock date expire. Check the fix that stores a duration and computes the timestamp on submission. Confirm that manual IST dates still work and that backend validation and locking are unchanged.”
- **How it helped — expected assistance to confirm:** Explain the distinction between a fixed timestamp created at selection and a relative duration resolved at submission. Review how typing a manual date clears the quick option and why the server must still validate the final timestamp.
- **What I verified myself — proposed personal checks:** Select **1 minute**, wait more than a minute before sealing, and confirm that the new capsule starts with about one minute remaining. Also enter a manual IST date and run the React tests. Record these as personal verification only after performing them.
- **Final outcome — verified project result:** The delayed-submission regression test failed before the fix and passes after it. A simulated two-minute typing delay now produces an unlock time one minute after submission. IST conversion tests, the existing API tests, and the production build also pass. These results verify the implementation; they do not confirm Code0 participation.
