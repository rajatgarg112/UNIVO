import React, { useState } from 'react';
import {
  AlertTriangle, BookOpen, ChevronLeft, ChevronRight, ExternalLink,
  Library, LoaderCircle, RotateCcw, Search,
} from 'lucide-react';
import useBookDiscovery from './useBookDiscovery';

function DiscoveredBook({ book }) {
  const [coverState, setCoverState] = useState(book.coverUrl ? 'loading' : 'missing');
  return (
    <article className="library-book-card discovery-book">
      <div className="discovery-cover">
        {coverState !== 'loaded' && <BookOpen size={28} aria-hidden="true" />}
        {coverState === 'missing' ? <span>No cover</span> : (
          <img
            src={book.coverUrl}
            loading="lazy"
            alt=""
            onLoad={() => setCoverState('loaded')}
            onError={() => setCoverState('missing')}
          />
        )}
      </div>
      <div className="discovery-info">
        <h4 className="book-card-title">{book.title}</h4>
        <p className="book-card-author">{book.author}</p>
        <p className="discovery-meta">
          {book.firstPublishYear == null ? 'Year unknown' : `First published ${book.firstPublishYear}`}
          {book.editionCount != null && ` · ${book.editionCount} ${book.editionCount === 1 ? 'edition' : 'editions'}`}
        </p>
        {book.recordUrl ? (
          <a href={book.recordUrl} target="_blank" rel="noopener noreferrer"
            aria-label={`View ${book.title} on Open Library (opens in a new tab)`}>
            Open Library <ExternalLink size={14} aria-hidden="true" />
          </a>
        ) : <span className="discovery-meta">Record link unavailable</span>}
      </div>
    </article>
  );
}

export default function DiscoverBooks() {
  const { query, page, result, error, loading, setQuery, goToPage, retry } = useBookDiscovery();
  const initial = !query.trim();

  return (
    <section className="library-discovery" aria-labelledby="discovery-heading">
      <h3 id="discovery-heading">Search Open Library</h3>
      <p className="library-page-subtitle">
        These external records are for research. Use Book Catalog to check university copies and borrow books.
      </p>
      <div className="library-search-wrapper">
        <Search size={16} className="library-search-icon" aria-hidden="true" />
        <input
          type="search"
          className="library-search-input"
          aria-label="Search Open Library by title, author or subject"
          placeholder="Search by title, author or subject…"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
      </div>

      {initial && (
        <div className="library-empty-box">
          <Library size={36} aria-hidden="true" />
          <h3>What would you like to read?</h3>
          <p>Enter a search above or try a suggestion.</p>
          <div className="discovery-suggestions">
            {['Algorithms', 'Jane Austen', 'Astrophysics'].map(term => (
              <button key={term} className="book-details-btn" onClick={() => setQuery(term)}>{term}</button>
            ))}
          </div>
        </div>
      )}

      {loading && (
        <div role="status" className="library-empty-box">
          <LoaderCircle className="discovery-spinner" size={32} aria-hidden="true" />
          <p>Searching Open Library…</p>
        </div>
      )}

      {error && (
        <div role="alert" className="library-empty-box">
          <AlertTriangle size={30} aria-hidden="true" />
          <h3>Search unavailable</h3>
          <p>{error}</p>
          <button className="discovery-retry" onClick={retry}>
            <RotateCcw size={14} aria-hidden="true" /> Retry
          </button>
        </div>
      )}

      {result && (
        <>
          <div className="discovery-summary">
            <p role="status">
              {result.total === null
                ? `${result.books.length} on this page`
                : `${result.total.toLocaleString()} ${result.total === 1 ? 'result' : 'results'}`}
            </p>
            <nav aria-label="Open Library pages">
              <button className="book-details-btn" disabled={page === 1} onClick={() => goToPage(page - 1)}>
                <ChevronLeft size={15} aria-hidden="true" /> Previous
              </button>
              <span aria-live="polite">
                Page {page}{result.totalPages > 0 && ` of ${result.totalPages.toLocaleString()}`}
              </span>
              <button className="book-details-btn" disabled={!result.hasNext} onClick={() => goToPage(page + 1)}>
                Next <ChevronRight size={15} aria-hidden="true" />
              </button>
            </nav>
          </div>
          {result.books.length === 0 ? (
            <div className="library-empty-box">
              <Search size={32} aria-hidden="true" />
              <h3>{page === 1 ? 'No books found' : 'No more books'}</h3>
              <p>{page === 1 ? 'Try fewer words or another spelling.' : 'Go back to the previous page or change your search.'}</p>
            </div>
          ) : (
            <div className="library-book-grid">
              {result.books.map((book, index) => (
                <DiscoveredBook key={book.recordUrl || index} book={book} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
