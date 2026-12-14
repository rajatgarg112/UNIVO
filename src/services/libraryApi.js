const SEARCH_URL = 'https://openlibrary.org/search.json';
const FIELDS = 'key,title,author_name,first_publish_year,cover_i,edition_count';
const PAGE_SIZE = 12;

function normalizeBook(doc) {
  // Search returns work IDs either bare or prefixed with /works/.
  const id = typeof doc.key === 'string' && doc.key.match(/^(?:\/works\/)?(OL\d+W)$/)?.[1];
  const authors = Array.isArray(doc.author_name)
    ? doc.author_name.filter(name => typeof name === 'string').map(name => name.trim()).filter(Boolean)
    : [];

  return {
    title: (typeof doc.title === 'string' && doc.title.trim()) || 'Untitled work',
    author: authors.join(', ') || 'Unknown author',
    firstPublishYear: Number.isInteger(doc.first_publish_year) ? doc.first_publish_year : null,
    editionCount: Number.isSafeInteger(doc.edition_count) && doc.edition_count >= 0 ? doc.edition_count : null,
    recordUrl: id ? `https://openlibrary.org/works/${id}` : null,
    coverUrl: Number.isSafeInteger(doc.cover_i) && doc.cover_i > 0
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg?default=false`
      : null,
  };
}

export async function searchBooks(query, { page = 1, signal } = {}) {
  signal?.throwIfAborted();
  if (typeof query !== 'string' || !query.trim()) throw new Error('Enter a search term.');
  if (!Number.isSafeInteger(page) || page < 1) throw new Error('Invalid search page.');

  const params = new URLSearchParams({ q: query.trim(), fields: FIELDS, page, limit: PAGE_SIZE });
  let response;
  try {
    response = await fetch(`${SEARCH_URL}?${params}`, { signal });
  } catch (error) {
    if (signal?.aborted || error.name === 'AbortError') throw error;
    throw new Error('Could not reach Open Library. Check your connection and try again.', { cause: error });
  }
  if (!response.ok) {
    if (response.status === 429) throw new Error('Open Library is limiting requests. Wait a moment before retrying.');
    throw new Error(`Open Library could not complete this search (HTTP ${response.status}).`);
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (signal?.aborted || error.name === 'AbortError') throw error;
    throw new Error('Open Library returned an unreadable response.', { cause: error });
  }
  signal?.throwIfAborted();
  if (!Array.isArray(data?.docs) || data.docs.some(doc => !doc || typeof doc !== 'object' || Array.isArray(doc))) {
    throw new Error('Open Library returned an unexpected response.');
  }

  const books = data.docs.map(normalizeBook);
  const count = [data.numFound, data.num_found].find(n => Number.isSafeInteger(n) && n >= 0);
  const total = data.numFoundExact === false ? null : count ?? null;
  return {
    books,
    total,
    page,
    totalPages: total === null ? null : Math.ceil(total / PAGE_SIZE),
    hasNext: total === null ? books.length === PAGE_SIZE : page * PAGE_SIZE < total,
  };
}
