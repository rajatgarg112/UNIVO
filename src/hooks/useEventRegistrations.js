import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'uv_event_registrations';
const WAITLIST_STORAGE_KEY = 'uv_event_waitlist';

/**
 * Default initial registration state for realistic portal demonstration.
 * Pre-registers the demo student for HackUNIVO.
 */
const DEFAULT_REGISTRATIONS = [
  {
    id: 'reg_demo_01',
    eventId: 'evt-hackunivo-2026',
    eventTitle: 'HackUNIVO 2026: 36-Hour National Hackathon',
    studentName: 'Aryan Sharma',
    email: 'aryan@universityverse.edu',
    rollNo: 'CS2021001',
    department: 'Computer Science',
    semester: '6th',
    phone: '9876543210',
    notes: 'Excited for the AI/ML track and midnight coding sprints!',
    ticketId: 'UV-HACK77',
    status: 'Confirmed',
    registeredAt: '2026-10-20T14:30:00.000Z',
  },
];

// Reads an array safely from localStorage and falls back to the provided default value if missing or invalid.
function readArrayFromStorage(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    if (stored !== null) {
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : fallback;
    }
  } catch (err) {
    console.error(`Error reading "${key}" from LocalStorage:`, err);
  }
  return fallback;
}

// Checks whether an event is already past or its registration deadline has expired.
function checkRegistrationWindowClosed(event) {
  const now = new Date();
  const isPast =
    event.status === 'Past' ||
    (event.date && new Date(`${event.date}T23:59:59`) < now);

  if (isPast) {
    return 'Registration is closed. This event has already concluded.';
  }

  const isDeadlineExpired =
    event.registrationDeadline &&
    new Date(`${event.registrationDeadline}T23:59:59`) < now;

  if (isDeadlineExpired) {
    return 'Registration is closed. The deadline for this event has passed.';
  }

  return null;
}

/**
 * Custom Hook: useEventRegistrations
 * Handles user event registrations, waitlists, validation, duplicate prevention, and LocalStorage persistence.
 */
export function useEventRegistrations() {
  const [registrations, setRegistrations] = useState(() =>
    readArrayFromStorage(STORAGE_KEY, DEFAULT_REGISTRATIONS)
  );

  const [waitlist, setWaitlist] = useState(() =>
    readArrayFromStorage(WAITLIST_STORAGE_KEY, [])
  );

  // Saves registration changes to LocalStorage whenever the registrations list updates.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(registrations));
    } catch (err) {
      console.error('Error saving event registrations to LocalStorage:', err);
    }
  }, [registrations]);

  // Saves waitlist changes to LocalStorage whenever the waitlist updates.
  useEffect(() => {
    try {
      localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(waitlist));
    } catch (err) {
      console.error('Error saving event waitlist to LocalStorage:', err);
    }
  }, [waitlist]);

  // Checks if the student already has a confirmed registration for the given event ID.
  const isRegistered = useCallback(
    (eventId) => {
      return registrations.some((reg) => reg.eventId === eventId);
    },
    [registrations]
  );

  // Returns the confirmed registration record for a specific event ID, or null if not found.
  const getRegistration = useCallback(
    (eventId) => {
      return registrations.find((reg) => reg.eventId === eventId) || null;
    },
    [registrations]
  );

  // Checks if the student is currently on the waitlist for the given event ID.
  const isWaitlisted = useCallback(
    (eventId) => {
      return waitlist.some((entry) => entry.eventId === eventId);
    },
    [waitlist]
  );

  // Returns the student's waitlist record for a specific event ID, or null if not waitlisted.
  const getWaitlistEntry = useCallback(
    (eventId) => {
      return waitlist.find((entry) => entry.eventId === eventId) || null;
    },
    [waitlist]
  );

  // Calculates the student's 1-based position in the waitlist queue for a given event ID.
  const getWaitlistPosition = useCallback(
    (eventId) => {
      const eventQueue = waitlist.filter((entry) => entry.eventId === eventId);
      if (eventQueue.length === 0) return null;
      return eventQueue[0].position || 1;
    },
    [waitlist]
  );

  // Validates and saves a new confirmed event registration to state and LocalStorage.
  const registerForEvent = useCallback(
    (event, formData) => {
      if (!event || !event.id) {
        return { success: false, message: 'Invalid event information provided.' };
      }

      if (isRegistered(event.id)) {
        return {
          success: false,
          message: 'You are already registered for this event. Check your Registered Events tab.',
        };
      }

      const closedMessage = checkRegistrationWindowClosed(event);
      if (closedMessage) {
        return { success: false, message: closedMessage };
      }

      const availableSeats = Math.max(0, (event.totalSeats || 0) - (event.registeredSeats || 0));
      if (availableSeats <= 0) {
        return {
          success: false,
          message: 'This event is full. Please join the waitlist instead.',
        };
      }

      const ticketId = `UV-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const newRegistration = {
        id: `reg_${Date.now()}`,
        eventId: event.id,
        eventTitle: event.title,
        date: event.date,
        venue: event.venue,
        studentName: formData.studentName?.trim() || 'Student',
        email: formData.email?.trim() || '',
        rollNo: formData.rollNo?.trim() || '',
        department: formData.department?.trim() || '',
        semester: formData.semester?.trim() || '',
        phone: formData.phone?.trim() || '',
        notes: formData.notes?.trim() || '',
        ticketId,
        status: 'Confirmed',
        registeredAt: new Date().toISOString(),
      };

      setRegistrations((prev) => [newRegistration, ...prev]);

      return {
        success: true,
        message: `Registration confirmed! Your Pass ID is ${ticketId}.`,
        registration: newRegistration,
      };
    },
    [isRegistered]
  );

  // Adds the student to the waitlist for a full event and stores their waitlist position in LocalStorage.
  const joinWaitlist = useCallback(
    (event, formData) => {
      if (!event || !event.id) {
        return { success: false, message: 'Invalid event information provided.' };
      }

      if (isRegistered(event.id)) {
        return {
          success: false,
          message: 'You are already registered for this event.',
        };
      }

      if (isWaitlisted(event.id)) {
        const currentPosition = getWaitlistPosition(event.id);
        return {
          success: false,
          message: `You are already on the waitlist at position #${currentPosition}.`,
        };
      }

      const closedMessage = checkRegistrationWindowClosed(event);
      if (closedMessage) {
        return { success: false, message: closedMessage };
      }

      const existingEntriesForEvent = waitlist.filter((entry) => entry.eventId === event.id);
      const nextPosition = existingEntriesForEvent.length + 1;

      const newEntry = {
        id: `wait_${Date.now()}`,
        eventId: event.id,
        eventTitle: event.title,
        date: event.date,
        venue: event.venue,
        studentName: formData.studentName?.trim() || 'Student',
        email: formData.email?.trim() || '',
        rollNo: formData.rollNo?.trim() || '',
        department: formData.department?.trim() || '',
        semester: formData.semester?.trim() || '',
        phone: formData.phone?.trim() || '',
        notes: formData.notes?.trim() || '',
        position: nextPosition,
        status: 'Waitlisted',
        joinedAt: new Date().toISOString(),
      };

      setWaitlist((prev) => [...prev, newEntry]);

      return {
        success: true,
        message: `You have been added to the waitlist at position #${nextPosition}.`,
        entry: newEntry,
        position: nextPosition,
      };
    },
    [isRegistered, isWaitlisted, getWaitlistPosition, waitlist]
  );

  // Removes an existing confirmed registration for the given event ID.
  const cancelRegistration = useCallback((eventId, eventTitle = 'Event') => {
    setRegistrations((prev) => prev.filter((reg) => reg.eventId !== eventId));
    return {
      success: true,
      message: `Registration for "${eventTitle}" has been cancelled.`,
    };
  }, []);

  // Removes the student's waitlist entry for the given event ID.
  const leaveWaitlist = useCallback((eventId, eventTitle = 'Event') => {
    setWaitlist((prev) => prev.filter((entry) => entry.eventId !== eventId));
    return {
      success: true,
      message: `You have been removed from the waitlist for "${eventTitle}".`,
    };
  }, []);

  return {
    registrations,
    waitlist,
    isRegistered,
    getRegistration,
    isWaitlisted,
    getWaitlistEntry,
    getWaitlistPosition,
    registerForEvent,
    joinWaitlist,
    cancelRegistration,
    leaveWaitlist,
    totalRegistered: registrations.length,
  };
}

export default useEventRegistrations;
