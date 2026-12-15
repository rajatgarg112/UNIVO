import { useEffect, useRef, useState } from 'react';
import useDebounce from '../../hooks/useDebounce';
import { searchBooks } from '../../services/libraryApi';

const CACHE_TTL = 2 * 60 * 1000;
const MAX_PAGES = 20;

export default function useBookDiscovery() {
  const [request, setRequest] = useState({ query: '', page: 1 });
  const [response, setResponse] = useState(null);
  const cache = useRef(new Map());
  const nextSearchAt = useRef(0);
  const query = request.query.trim();
  const debounced = useDebounce(query, 500);

  useEffect(() => {
    if (!query || query !== debounced) return;
    const key = JSON.stringify([query, request.page]);
    const pages = cache.current;
    const cached = pages.get(key);
    if (cached && cached.expires > Date.now()) {
      setResponse({ request, result: cached.result });
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    // Space uncached searches, including rapid pagination and retries.
    let timeout;
    const timer = setTimeout(async () => {
      nextSearchAt.current = Date.now() + 1000;
      timeout = setTimeout(() => {
        controller.abort();
        setResponse({ request, error: 'Open Library took too long to respond. Try again.' });
      }, 15000);
      try {
        const result = await searchBooks(query, { page: request.page, signal });
        if (signal.aborted) return;
        pages.delete(key);
        if (pages.size >= MAX_PAGES) pages.delete(pages.keys().next().value);
        pages.set(key, { result, expires: Date.now() + CACHE_TTL });
        setResponse({ request, result });
      } catch (error) {
        if (!signal.aborted) setResponse({ request, error: error.message });
      } finally {
        clearTimeout(timeout);
      }
    }, Math.max(0, nextSearchAt.current - Date.now()));

    return () => {
      clearTimeout(timer);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, debounced, request]);

  // Never show a previous request's data during debounce or an out-of-order completion.
  const current = response?.request === request ? response : null;
  return {
    query: request.query,
    page: request.page,
    result: current?.result,
    error: current?.error,
    loading: Boolean(query && !current),
    setQuery: value => setRequest({ query: value, page: 1 }),
    goToPage: page => setRequest({ query: request.query, page }),
    retry: () => setRequest({ ...request }),
  };
}
