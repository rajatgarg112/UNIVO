import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Library from '@pages/Library/Library';

const pride = {
  key: '/works/OL66554W', title: 'Pride and Prejudice', author_name: ['Jane Austen'],
  first_publish_year: 1813, edition_count: 42,
};

const response = (docs, numFound = docs.length) => ({
  ok: true, json: async () => ({ docs, numFound }),
});

const button = name => screen.getByRole('button', { name });
const advance = ms => act(() => jest.advanceTimersByTimeAsync(ms));

async function discover() {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  render(<Library />);
  await user.click(button('Discover Books'));
  const search = screen.getByRole('searchbox', { name: /Search Open Library/ });
  return { user, search };
}

async function startSearch(user, search, query) {
  await user.type(search, query);
  await advance(500); // debounce
  await advance(0); // request scheduled after React commits the debounced query
}

test('Discover Books waits for a query and renders the work metadata and external record', async () => {
  fetch.mockResolvedValueOnce(response([pride]));
  const { user, search } = await discover();
  expect(button('Discover Books')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('heading', { name: 'What would you like to read?' })).toBeVisible();
  expect(fetch).not.toHaveBeenCalled();

  await startSearch(user, search, 'Pride and Prejudice');
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(new URL(fetch.mock.calls[0][0]).searchParams.get('q')).toBe('Pride and Prejudice');
  expect(screen.getByRole('status')).toHaveTextContent('1 result');
  expect(screen.getByRole('heading', { name: pride.title })).toBeVisible();
  expect(screen.getByText('Jane Austen')).toBeVisible();
  expect(screen.getByText(/First published 1813/)).toHaveTextContent('42 editions');
  expect(screen.getByRole('link', { name: /View Pride and Prejudice/ }))
    .toHaveAttribute('href', 'https://openlibrary.org/works/OL66554W');
  expect(screen.queryByRole('button', { name: 'Borrow' })).not.toBeInTheDocument();
});

test('pending searches show progress, then an empty state that clears with the query', async () => {
  const pending = Promise.withResolvers();
  fetch.mockReturnValueOnce(pending.promise);
  const { user, search } = await discover();
  await startSearch(user, search, 'No such book');
  expect(screen.getByRole('status')).toHaveTextContent('Searching Open Library');
  expect(screen.queryByText('No books found')).not.toBeInTheDocument();

  await act(async () => pending.resolve(response([])));
  expect(screen.getByRole('heading', { name: 'No books found' })).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('0 results');
  expect(button('Next')).toBeDisabled();
  await user.clear(search);
  expect(screen.queryByText('No books found')).not.toBeInTheDocument();
  expect(button('Algorithms')).toBeVisible();
});

test('retry recovers from a service error without retyping or changing the request', async () => {
  fetch.mockResolvedValueOnce({ ok: false, status: 503 }).mockResolvedValueOnce(response([pride]));
  const { user, search } = await discover();
  await startSearch(user, search, 'Austen');
  expect(screen.getByRole('alert')).toHaveTextContent('HTTP 503');
  await user.click(button('Retry'));
  await advance(1000);

  expect(fetch.mock.calls[1][0]).toBe(fetch.mock.calls[0][0]);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: pride.title })).toBeVisible();
});

test('a timed-out search offers a retry and ignores a subsequent late result', async () => {
  const slow = Promise.withResolvers();
  fetch.mockReturnValueOnce(slow.promise);
  const { user, search } = await discover();
  await startSearch(user, search, 'Austen');
  await advance(15000);
  expect(screen.getByRole('alert')).toHaveTextContent('Open Library took too long');
  expect(button('Retry')).toBeEnabled();

  await act(async () => slow.resolve(response([pride])));
  expect(screen.queryByText(pride.title)).not.toBeInTheDocument();
  expect(screen.getByRole('alert')).toBeVisible();
});

test('pagination requests the next page and restores the cached first page', async () => {
  fetch.mockResolvedValueOnce(response([pride], 13))
    .mockResolvedValueOnce(response([{ title: 'Persuasion' }], 13));
  const { user, search } = await discover();
  await startSearch(user, search, 'Austen');
  expect(button('Previous')).toBeDisabled();
  expect(screen.getByText('Page 1 of 2')).toBeVisible();
  await user.click(button('Next'));
  await advance(1000);

  expect(new URL(fetch.mock.calls[1][0]).searchParams.get('page')).toBe('2');
  expect(screen.getByText('Page 2 of 2')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Persuasion' })).toBeVisible();
  expect(screen.queryByText(pride.title)).not.toBeInTheDocument();
  expect(button('Next')).toBeDisabled();
  await user.click(button('Previous'));
  expect(screen.getByRole('heading', { name: pride.title })).toBeVisible();
  expect(fetch).toHaveBeenCalledTimes(2);
});

test('a late response cannot overwrite a newer search', async () => {
  const slow = Promise.withResolvers();
  fetch.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(response([pride]));
  const { user, search } = await discover();
  await startSearch(user, search, 'Algorithms');
  expect(fetch).toHaveBeenCalledTimes(1);
  await user.clear(search);
  await startSearch(user, search, 'Austen');
  await advance(1000);

  expect(screen.getByRole('heading', { name: pride.title })).toBeVisible();
  await act(async () => slow.resolve(response([{ title: 'Late result' }])));
  expect(screen.queryByText('Late result')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: pride.title })).toBeVisible();
});

test('the local catalogue retains a loan across discovery and remount, then restores stock on return', async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  const { unmount } = render(<Library />);
  await user.type(screen.getByRole('textbox'), '978-0262033848');
  expect(screen.getByRole('heading', { name: 'Introduction to Algorithms' })).toBeVisible();
  expect(screen.getByText('3/5 copies')).toBeVisible();
  await user.click(button('Borrow'));
  await user.click(button('Confirm Borrow'));
  await user.click(button('Discover Books'));
  await user.click(button('Book Catalog'));
  expect(button('Already Borrowed')).toBeDisabled();
  expect(screen.getByText('2/5 copies')).toBeVisible();
  unmount();

  render(<Library />);
  await user.click(button('My Borrowings (1)'));
  expect(screen.getByRole('heading', { name: 'Introduction to Algorithms' })).toBeVisible();
  await user.click(button('Return Book'));
  expect(screen.getByRole('heading', { name: 'No active borrowings' })).toBeVisible();
  await user.click(button('Book Catalog'));
  await user.type(screen.getByRole('textbox'), '978-0262033848');
  expect(button('Borrow')).toBeEnabled();
  expect(screen.getByText('3/5 copies')).toBeVisible();
  expect(fetch).not.toHaveBeenCalled();
});
