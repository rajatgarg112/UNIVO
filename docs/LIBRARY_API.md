# Student Library and Open Library discovery

Open **Student → Library → Discover Books**. Enter a title, author or subject, or select a suggested search. Follow the Open Library link on a result to view the work in a new tab. University inventory, copy counts and loans remain in **Book Catalog** and **My Borrowings**.

## Remote REST requests

`searchBooks(query, { page = 1, signal } = {})` in [libraryApi.js](../src/services/libraryApi.js) uses native `fetch` and `URLSearchParams` for an asynchronous GET to [Open Library Search](https://openlibrary.org/dev/docs/api/search). No API key or backend is required.

```http
GET https://openlibrary.org/search.json?q=Jane+Austen&fields=key%2Ctitle%2Cauthor_name%2Cfirst_publish_year%2Ccover_i%2Cedition_count&page=1&limit=12
```

| Parameter | Behavior |
| --- | --- |
| `q` | Trimmed search text. URLSearchParams encodes spaces, punctuation and Unicode. |
| `fields` | Only `key`, `title`, `author_name`, `first_publish_year`, `cover_i` and `edition_count`. |
| `page` | One-based page selected by the user. |
| `limit` | 12 works per response. Pagination happens on the server. |

The service returns `{ books, page, total, totalPages, hasNext }`. Each book has `title`, `author`, `firstPublishYear`, `editionCount`, `recordUrl` and `coverUrl`. Author names are joined. A missing title, author or year gets a visible fallback. Unknown edition counts are omitted. Only recognized work keys such as `OL123W` or `/works/OL123W` produce a record link.

[Open Library Covers](https://openlibrary.org/dev/docs/api/covers) supplies lazy-loaded images via `https://covers.openlibrary.org/b/id/{cover_i}-M.jpg?default=false`. A book icon fills the space while a cover loads. Missing covers and failed image requests show “No cover” without hiding the work.

## Search behavior and limits

- [DiscoverBooks.jsx](../src/pages/Library/DiscoverBooks.jsx) mounts only while discovery is selected. An empty input sends no request. Suggestions populate the input and trigger a real search.
- [useBookDiscovery.js](../src/pages/Library/useBookDiscovery.js) reuses `useDebounce` with a 500 ms delay. Editing resets the page to 1. Previous and Next select a server page. Uncached request starts are spaced at least one second apart within the mounted tab, following [Open Library usage guidance](https://openlibrary.org/developers/api). The in-memory cache holds up to 20 successful query/page results for two minutes each. Leaving the tab discards it.
- Each pending search has an AbortController. Input changes, page changes and unmounting cancel scheduled work and abort in-flight requests. Matching responses to the current request prevents stale completions from replacing newer results.
- The UI recognizes `numFound` and `num_found`. When totals are absent, invalid or marked inexact, it displays the number on the current page and enables Next only for a full page. An exact multiple of 12 with no reliable total can produce an empty final page. Previous remains available there.
- Loading, empty results and failures have distinct states. Connection failures, non-success HTTP statuses, malformed responses and a 15-second request timeout show errors. A 429 asks the reader to wait. Retry repeats the same query and page. Failed responses are never cached or replaced with sample records.
- Service availability and metadata completeness depend on Open Library. Search text is sent to Open Library. No UNIVO student, loan or inventory details are included. This is an interactive lookup feature with no bulk import or offline remote search.

## Local data boundary

[Library.jsx](../src/pages/Library/Library.jsx) retains the existing local CRUD behavior. The university catalogue starts with [library.json](../src/data/library.json) and uses `uv_library_books_v1`. Borrowing creates a record in `uv_library_borrowings_v1` and decrements available copies. Returning marks the loan returned, retains its history and restores the copy. Filters, details, inventory statistics and the 14-day loan policy remain local.

The external integration is **read-only GET**. Discovery has no Borrow action, does not change the local collections and makes no remote POST, PUT, PATCH or DELETE requests. An Open Library edition count describes publications, never university stock. Local workflows remain usable if the API fails.

## Verification

Run `node --test tests/libraryApi.test.js` for mocked fetch coverage or `npm test` for the complete suite. These tests do not contact Open Library. For a live check, search in a disposable browser profile and inspect the search.json responses for two successive pages. Confirm that the work links and cover images render. Separately block search requests to check error recovery, then switch to Book Catalog and verify that borrowing and returning still work.
