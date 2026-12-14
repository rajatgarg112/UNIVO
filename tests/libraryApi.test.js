import test from 'node:test';
import assert from 'node:assert/strict';
import { searchBooks } from '../src/services/libraryApi.js';

function mockResponse(t, data) {
  return t.mock.method(globalThis, 'fetch', async () => Response.json(data));
}

test('Open Library GET encodes the query and requests only work metadata for the selected page', async t => {
  const fetch = mockResponse(t, { docs: [] });
  const query = 'C++ & C# / García? page=9';
  const signal = new AbortController().signal;
  await searchBooks('  ' + query + '  ', { page: 3, signal });
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  const parsed = new URL(url);
  assert.equal(parsed.origin + parsed.pathname, 'https://openlibrary.org/search.json');
  assert.deepEqual(Object.fromEntries(parsed.searchParams), {
    q: query, fields: 'key,title,author_name,first_publish_year,cover_i,edition_count', page: '3', limit: '12',
  });
  assert.equal(options.method ?? 'GET', 'GET');
  assert.equal(options.signal, signal);
});

test('normalizes multiple authors, real work links, publication metadata and cover IDs', async t => {
  mockResponse(t, { numFound: 2, docs: [
    { key: '/works/OL123W', title: ' Algorithms ', author_name: [' A ', '', 'B', null],
      first_publish_year: 1990, edition_count: 5, cover_i: 12345 },
    { key: 'OL456W' },
  ] });
  const result = await searchBooks('Algorithms');
  assert.deepEqual(result.books[0], {
    title: 'Algorithms', author: 'A, B', firstPublishYear: 1990, editionCount: 5,
    recordUrl: 'https://openlibrary.org/works/OL123W',
    coverUrl: 'https://covers.openlibrary.org/b/id/12345-M.jpg?default=false',
  });
  assert.equal(result.books[1].recordUrl, 'https://openlibrary.org/works/OL456W');
  assert.equal(result.total, 2);
});

test('missing or invalid metadata has safe fallbacks and cannot produce an arbitrary link', async t => {
  mockResponse(t, { docs: [{}, { title: ' ', author_name: 5, cover_i: -1,
    first_publish_year: 'unknown', edition_count: -3, key: '//other.example/OL1W' }] });
  const result = await searchBooks('rare work');
  const fallback = { title:'Untitled work', author:'Unknown author', firstPublishYear:null,
    editionCount:null, recordUrl:null, coverUrl:null };
  assert.deepEqual(result.books, [fallback, fallback]);
  assert.equal(result.total, null);
  assert.equal(result.hasNext, false);
});

test('empty results preserve a zero total', async t => {
  mockResponse(t, { num_found: 0, docs: [] });
  assert.deepEqual(await searchBooks('nothing'), {
    books: [], total: 0, page: 1, totalPages: 0, hasNext: false,
  });
});

test('pagination supports both total spellings and stops on the last page', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    const page = new URL(url).searchParams.get('page');
    return Response.json(page === '1'
      ? { docs: Array(12).fill({}), num_found: 13 }
      : { docs: [{ title: 'Last book' }], numFound: 13 });
  });
  const first = await searchBooks('history');
  const last = await searchBooks('history', { page: 2 });
  assert.equal(first.totalPages, 2);
  assert.equal(first.hasNext, true);
  assert.equal(last.books[0].title, 'Last book');
  assert.equal(last.page, 2);
  assert.equal(last.hasNext, false);
});

test('inexact counts are hidden and a full page still permits looking ahead', async t => {
  mockResponse(t, { numFound: 12, numFoundExact: false, docs: Array(12).fill({}) });
  const result = await searchBooks('history');
  assert.equal(result.total, null);
  assert.equal(result.totalPages, null);
  assert.equal(result.hasNext, true);
});

test('empty queries and invalid page numbers never reach the network', async t => {
  const fetch = mockResponse(t, {});
  await assert.rejects(searchBooks('   '), /search term/);
  for (const page of [0, -1, 1.5, NaN]) await assert.rejects(searchBooks('books', { page }), /page/);
  assert.equal(fetch.mock.callCount(), 0);
});

test('HTTP errors and rate limits are distinct from empty results', async t => {
  let status = 503;
  t.mock.method(globalThis, 'fetch', async () => new Response('Unavailable', { status }));
  await assert.rejects(searchBooks('books'), /HTTP 503/);
  status = 429;
  await assert.rejects(searchBooks('books'), /limiting requests/);
});

test('a network failure gives a connection message and permits a successful retry', async t => {
  const fetch = mockResponse(t, { docs: [{ title: 'Recovered' }] });
  fetch.mock.mockImplementationOnce(async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(searchBooks('books'), /connection/);
  assert.equal((await searchBooks('books')).books[0].title, 'Recovered');
});

test('invalid JSON or an unexpected API shape is reported as an error', async t => {
  const fetch = mockResponse(t, { message: 'error' });
  fetch.mock.mockImplementationOnce(async () => new Response('<html>'));
  await assert.rejects(searchBooks('books'), /unreadable/);
  await assert.rejects(searchBooks('books'), /unexpected/);
});

test('cancellation before or during fetch preserves AbortError', async t => {
  const controller = new AbortController();
  const fetch = t.mock.method(globalThis, 'fetch', (_url, { signal }) =>
    new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })));
  const request = searchBooks('books', { signal: controller.signal });
  controller.abort();
  await assert.rejects(request, { name: 'AbortError' });
  await assert.rejects(searchBooks('books', { signal: controller.signal }), { name: 'AbortError' });
  assert.equal(fetch.mock.callCount(), 1);
});

test('late data is discarded even when the transport ignores cancellation', async t => {
  mockResponse(t, { docs: [{ title: 'Stale' }] });
  const controller = new AbortController();
  const request = searchBooks('old search', { signal: controller.signal });
  controller.abort();
  await assert.rejects(request, { name: 'AbortError' });
});
