# Time Capsule

A little of today, saved for tomorrow. A MERN app for writing notes to your future self, sealing them until a chosen time, and opening them when that time arrives.

![Time Capsule desktop interface](docs/screenshots/desktop.png)

## What it does

- Create a capsule with a title, a message of up to 1,000 characters, and a future unlock date.
- Use **1 minute** to demonstrate the full experience quickly. Tomorrow and one-week shortcuts are also available.
- Watch live countdowns, filter sealed or ready capsules, and read unlocked messages in a letter-style dialog.
- Delete a capsule with confirmation.
- Get inline field errors and clear API/network errors; failed submissions preserve the draft.
- Use the same screen on desktop and mobile, with keyboard-accessible controls and native dialogs.

**Locking is enforced by the API.** Changing the browser clock or bypassing the interface cannot make the server release a message early. List and creation responses contain metadata only. The detail endpoint returns the message only when the server clock reaches the unlock date.

## Stack

React, Vite, plain CSS, and Lucide icons on the frontend; Node.js, Express 5, MongoDB, and Mongoose on the backend. Jest + Supertest test the API against a disposable MongoDB instance. React Testing Library + Vitest test the form. Playwright exercises the complete app in a browser.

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

Coverage includes creation and persistence, required fields and length boundaries, invalid/past dates, malformed JSON, locked access, unlocked access, the exact unlock boundary, list-response privacy, deletion, missing IDs/routes, and central server errors. Form tests cover inline errors, one-minute creation, reset after success, and draft preservation after API failure.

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

GitHub Actions runs a clean dependency installation, formatting checks, API/form tests, and the production build on pushes to `main` and pull requests. Browser checks are available locally and are not part of the default CI job.

### Dependency audit

At verification, `npm audit --omit=dev` reported **zero production vulnerabilities**. The full audit reported **18 moderate advisories in the Jest development dependency tree** (including transitive glob/minimatch packages). They remain a development-tooling limitation; no blanket forced upgrades were applied. Recheck with `npm audit` as upstream fixes become available.

## Screenshots

Screenshots are captured from the running app using a disposable database with sample content, not from mockups.

### An opened capsule

![Opened capsule showing its letter](docs/screenshots/opened-capsule.png)

### Mobile

<img src="docs/screenshots/mobile.png" alt="Time Capsule mobile form and capsule list" width="340" />

## Project layout

```text
client/src/
  api/                 Fetch wrapper and consistent API errors
  components/          Form, capsule card, and native dialog
  tests/               React Testing Library form tests
  App.jsx              Single-screen state and API integration
  styles.css           Responsive paper-and-sage visual design
server/src/
  middleware/          Input validation and central error handler
  models/              Mongoose capsule schema
  routes/              Capsule endpoints and response shaping
  app.js               Express configuration, independent of startup
  server.js            Environment loading and database/server startup
server/tests/          Jest and Supertest integration tests
e2e/                   Playwright browser tests
scripts/               Disposable browser-test server
docs/screenshots/      Actual desktop, message, and mobile captures
```

## How Code0 helped — review notes pending

**Current status:** Code0 has not yet been used on this implementation. This section is a project-specific review plan, not a claim of completed Code0 work. Complete a real review in the extension and replace the pending notes before submitting an assignment that requires its use.

### A focused Code0 review

Use this prompt inside Code0 with the repository loaded:

> Review the Time Capsule app without changing files. Trace POST /api/capsules, GET /api/capsules, and GET /api/capsules/:id from the React interface to the Mongoose model. Check that locked messages never reach API responses, that the server decides the unlock state, and that validation returns useful field errors. Inspect the Jest, React Testing Library, and browser tests. Identify any missing edge cases and cite the relevant files. Propose a small review plan before making changes.

Record the results here after actually running it:

| Review area     | Evidence to record                                                | Status  |
| --------------- | ----------------------------------------------------------------- | ------- |
| Message privacy | Route/model files traced and any findings                         | Pending |
| Date handling   | UTC conversion, future validation, and boundary behavior reviewed | Pending |
| Test coverage   | Suggested edge cases and tests actually run                       | Pending |
| Human review    | Suggestions accepted or rejected, with reasons                    | Pending |

Keep one short example of a useful Code0 suggestion and link its resulting commit if a change is made. If the review finds no necessary changes, record that outcome honestly with the review evidence.

## Scope and limitations

This is a single shared collection for the assignment, with no authentication or per-user ownership. Anyone with API access can list capsule titles, open unlocked capsules, and delete capsules. Messages are stored as plain text in MongoDB; the time lock controls API access and is not encryption. Authentication, access control, encryption at rest, and notifications are outside this submission's scope. Fonts load from Google Fonts when available, with local fallbacks.
