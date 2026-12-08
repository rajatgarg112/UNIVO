import { useState, useEffect } from 'react';

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

// Converts a deadline string into a timestamp in milliseconds so date-only strings end at 23:59:59 local time.
function parseDeadlineTimestamp(deadline) {
  if (!deadline) return null;

  const normalized =
    typeof deadline === 'string' && !deadline.includes('T')
      ? `${deadline}T23:59:59`
      : deadline;

  const timestamp = new Date(normalized).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

// Breaks a remaining millisecond duration into days, hours, minutes, seconds, and status flags.
function buildCountdownState(targetTimestamp, currentTime) {
  if (!targetTimestamp) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalMs: 0,
      isExpired: true,
      isClosingSoon: false,
    };
  }

  const remainingMs = Math.max(0, targetTimestamp - currentTime);
  const isExpired = remainingMs <= 0;

  if (isExpired) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalMs: 0,
      isExpired: true,
      isClosingSoon: false,
    };
  }

  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    totalMs: remainingMs,
    isExpired: false,
    isClosingSoon: remainingMs < FORTY_EIGHT_HOURS_MS,
  };
}

/**
 * Custom Hook: useCountdown
 * Tracks live remaining time until a registration deadline using setInterval and cleans up on unmount.
 */
export function useCountdown(deadline) {
  const targetTimestamp = parseDeadlineTimestamp(deadline);
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  // Runs a 1-second interval while the deadline is in the future and clears it when expired or unmounted.
  useEffect(() => {
    if (!targetTimestamp || targetTimestamp <= Date.now()) {
      return undefined;
    }

    const intervalId = setInterval(() => {
      const now = Date.now();
      setCurrentTime(now);

      if (now >= targetTimestamp) {
        clearInterval(intervalId);
      }
    }, 1000);

    return () => clearInterval(intervalId);
  }, [targetTimestamp]);

  return buildCountdownState(targetTimestamp, currentTime);
}

export default useCountdown;
