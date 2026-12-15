# Testing UNIVO

Use Node.js 26 (verified locally on 26.5.0) and npm. From the repository root, run `npm ci` to install the locked dependencies, then `npm test`. No running Vite server, browser session or API key is required.

## Commands

| Command | What runs |
| --- | --- |
| `npm test` | All Node tests followed by Jest. A Node failure stops the command before Jest. Either runner can fail CI. |
| `npm run test:node` | All existing Node tests, including Faculty date utilities. |
| `npm run test:foundation` | Existing top-level tests in `tests/*.test.js`, excluding the Faculty file. |
| `npm run test:react` | All Jest and React Testing Library suites in jsdom. |
| `npm run test:react -- library` | Only the Library component suite. |
| `npm run test:coverage` | Jest with a terminal summary, HTML report and JSON summary. |
| `npm run lint` | Project-wide Oxlint checks using `.oxlintrc.json`. |
| `npm run build` | Production build with the existing Vite configuration. |

For an order-dependence check, run `npm run test:react -- --randomize --seed=173`. Use a different seed to try another order within each file.

## Which runner should I use?

**Node.js tests** use `node:test` and `node:assert/strict`. Put these in `tests/*.test.js` or `src/portals/faculty/pages/*.test.js`. Unit tests exercise individual functions, including credential checks, session sanitization, Faculty date handling and Open Library response normalization. Service and integration tests exercise authorization, storage, migration, notification ownership and workflow rules using disposable fixtures.

**React tests** use Jest, React Testing Library, jest-dom assertions and user-event. Put them in `tests/react/**/*.test.jsx`. Prefer roles and accessible names, wait for lazy pages with `findByRole`, and assert what users can see or what a fresh session can retrieve. The npm scripts use explicit file patterns to keep the suites separate.

An integration test exercises a user action across components and services. For example, the inbox test signs in through the demo form, follows the dashboard bell, marks a message as read and checks the updated bell count. It renders the real router, auth, university data and notification providers together.

| React suite | Behavior exercised |
| --- | --- |
| `auth.test.jsx` | Demo login, mismatched credentials, guest redirects and wrong-role redirects. |
| `library.test.jsx` | Discover Books, metadata and links, loading, empty results, retry, timeout, stale responses, pagination, cache reuse and local loans across remounts. |
| `notifications.test.jsx` | Recipient filtering, individual and bulk reads, persistence, cross-role isolation and an empty inbox. |
| `profile.test.jsx` | Invalid contact data, saved email and skills, session synchronization, persistence across remounts and Hostel Overview email after login. |
| `warden.test.jsx` | Pending and historical gate passes, decision guards, author controls and filters, room eligibility and Warden inbox counts. |
| `gatePass.test.jsx` | Student decision remarks on the correct cards and pending-only cancellation. |

## Configuration and isolation

- `jest.config.cjs` confines Babel to Jest. `babel-jest` transforms JSX, ES modules and dynamic imports for lazy routes. Jest reads JSON directly, mirrors the Vite source aliases and maps styles and asset imports to `tests/react/asset.cjs`. Vite's production pipeline is unchanged.
- `tests/react/environment.cjs` extends Jest's jsdom environment with Node's text codecs and `structuredClone`. `setup.js` loads jest-dom, resets jsdom's own local storage before each test and fixes the clock. React Testing Library unmounts components between tests. The tests never connect to a personal browser.
- `renderApp.jsx` opens a path through the real app. Pass a demo role to start with a saved session. Omit the role on remount to test persistence without overwriting the session. No React test activates a workflow flag. Existing Node migration tests exercise flags only in memory.
- Jest replaces `fetch` before every test. Supply a response or a deferred promise for each expected request. The real Library hook and API client still construct requests, normalize data and handle failures. The Node API suite uses its own per-test fetch mocks. Neither suite contacts Open Library.
- Use `userEvent.setup({ advanceTimers: jest.advanceTimersByTime })` with the fake clock. Advance asynchronous timers inside React's `act` for debounce, request spacing and timeouts. Avoid real sleeps.

## Coverage and limits

Open `coverage/index.html` after running `npm run test:coverage`. The machine-readable summary is `coverage/coverage-summary.json`. Both are ignored by Git. Jest measures all JavaScript and JSX in `src`, including untouched modules and excluding test files. The separate Node runner contributes no counts to this report. There is no minimum coverage gate.

The Task 3 run covered 14.14% of lines, 14.12% of statements, 14.56% of functions and 9.20% of branches across the application. Line coverage reached 100% for ProtectedRoute, shared Notifications and useBookDiscovery, 94.33% for Student Profile, 90.65% for Library and 83.33% for Discover Books. These figures measure executed code, not every possible input or interaction.

Most Faculty screens, other Warden and Student modules, signup and account recovery remain outside these jsdom scenarios. jsdom does not verify responsive layouts, actual image loading, multiple browser tabs or live API availability. See [Library API verification](./LIBRARY_API.md) for separate browser checks.

## Task 4B verification

The default run passed **86 tests** (64 Node and 22 React in six Jest suites). All 79 baseline tests remain. New Node cases exercise a concurrent opt-out, failed backups at each additional gate, a dropped final write, operator upgrades, unresolved room dependencies and invalid hostel actions. The startup test checks the seven successive backups and empty workflow records. The new React case checks Student gate-pass remarks.

### Chrome checks outside npm test

See [browser results](WORKFLOW_READINESS.md#chrome-results) for actual demo-role runs, the live Library search, controlled responses and the separate production preview. For repeat verification, use disposable Chrome profiles and one origin for all logins within each run. Check empty storage before first load, the seven startup flags and backups, then test each row through the UI. Repeat after logout and refresh. Rehearse the [operator procedure](STUDENT_DATA_MIGRATION.md#operator-procedure) separately on copies of prior states. Keep personal browser profiles out of testing.

The optional mobile test checks all three roles, drawer navigation, topbar bounds, light-mode modal colors, theme switching, bells and logout at 390 × 844. Each run uses a disposable Chrome profile. Only requests to the configured application origin reach the network.

Install Google Chrome on the test machine and use an external installation of the `playwright` Node package. The script launches Playwright's `chrome` channel. The project and CI do not install Playwright.

From the repository root in terminal 1, build and start the production preview on the default origin, `http://127.0.0.1:42852`.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 42852 --strictPort
```

In terminal 2, also at the repository root, run the test. If Node cannot resolve Playwright, first set `NODE_PATH` to the external directory containing the `playwright` package, for example `export NODE_PATH="/path/to/external/node_modules"`.

```sh
node -p "require.resolve('playwright')"
node tests/browser/mobile.cjs
```

To use a different origin, stop the preview with Ctrl+C and restart it in terminal 1 on the desired port.

```sh
npm run preview -- --host 127.0.0.1 --port 42853 --strictPort
```

In terminal 2, set `UNIVO_TEST_ORIGIN` for that run to the matching scheme, host and port.

```sh
UNIVO_TEST_ORIGIN=http://127.0.0.1:42853 node tests/browser/mobile.cjs
```

## Continuous integration

`.github/workflows/tests.yml` runs `npm ci` and `npm test` on pull requests and pushes to `develop` or `main`. It uses Node 26 on Ubuntu with read-only repository access. It performs no deployment. Lint, production build and coverage remain available as separate commands.
