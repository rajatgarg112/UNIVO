import '@testing-library/jest-dom';

beforeEach(() => {
  window.localStorage.clear();
  jest.useFakeTimers({ now: new Date('2026-09-14T12:00:00Z') });
  globalThis.fetch = jest.fn(() => {
    throw new Error('No fetch response configured for this test');
  });
});

afterEach(() => {
  jest.useRealTimers();
});
