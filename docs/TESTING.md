# Testing UNIVO

Use Node.js 26 (verified locally on 26.5.0) and npm. From the repository root, run `npm ci` to install the locked dependencies, then `npm test`. No running Vite server, browser session or API key is required.

## Commands

| Command | What runs |
| --- | --- |
| `npm test` | All 47 Node tests followed by 16 Jest tests. A Node failure stops the command before Jest. Either runner can fail CI. |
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
| `profile.test.jsx` | Invalid contact data, saved email and skills, session synchronization and remounting the shared student record. |

## Configuration and isolation

- `jest.config.cjs` confines Babel to Jest. `babel-jest` transforms JSX, ES modules and dynamic imports for lazy routes. Jest reads JSON directly, mirrors the Vite source aliases and maps styles and asset imports to `tests/react/asset.cjs`. Vite's production pipeline is unchanged.
- `tests/react/environment.cjs` extends Jest's jsdom environment with Node's text codecs and `structuredClone`. `setup.js` loads jest-dom, resets jsdom's own local storage before each test and fixes the clock. React Testing Library unmounts components between tests. The tests never connect to a personal browser.
- `renderApp.jsx` opens a path through the real app. Pass a demo role to start with a saved session. Omit the role on remount to test persistence without overwriting the session. No React test activates a workflow flag. Existing Node migration tests exercise flags only in memory.
- Jest replaces `fetch` before every test. Supply a response or a deferred promise for each expected request. The real Library hook and API client still construct requests, normalize data and handle failures. The Node API suite uses its own per-test fetch mocks. Neither suite contacts Open Library.
- Use `userEvent.setup({ advanceTimers: jest.advanceTimersByTime })` with the fake clock. Advance asynchronous timers inside React's `act` for debounce, request spacing and timeouts. Avoid real sleeps.

## Coverage and limits

Open `coverage/index.html` after running `npm run test:coverage`. The machine-readable summary is `coverage/coverage-summary.json`. Both are ignored by Git. Jest measures all JavaScript and JSX in `src`, including untouched modules and excluding test files. The separate Node runner contributes no counts to this report. There is no minimum coverage gate.

The Task 3 run covered 14.14% of lines, 14.12% of statements, 14.56% of functions and 9.20% of branches across the application. Line coverage reached 100% for ProtectedRoute, shared Notifications and useBookDiscovery, 94.33% for Student Profile, 90.65% for Library and 83.33% for Discover Books. These figures measure executed code, not every possible input or interaction.

Most Faculty and Warden screens, other Student modules, signup and account recovery remain outside these UI scenarios. jsdom does not verify responsive layouts, actual image loading, multiple browser tabs or live API availability. See [Library API verification](./LIBRARY_API.md) for separate browser checks.

## Continuous integration

`.github/workflows/tests.yml` runs `npm ci` and `npm test` on pull requests and pushes to `develop` or `main`. It uses Node 26 on Ubuntu with read-only repository access. It performs no deployment. Lint, production build and coverage remain available as separate commands.
