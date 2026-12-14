import React from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  AlertTriangle,
  History,
  Timer,
  Users,
} from 'lucide-react';
import Badge from '../ui/Badge/Badge';
import useCountdown from '../../pages/events/useCountdown';

// Maps an event category name to the matching Badge color variant.
function getCategoryVariant(category) {
  switch (category) {
    case 'Technical':
      return 'info';
    case 'Cultural':
      return 'purple';
    case 'Sports':
      return 'warning';
    case 'Entrepreneurship':
      return 'purple';
    case 'Social Service':
      return 'success';
    default:
      return 'default';
  }
}

// Returns the seat progress bar color based on percentage filled (green < 60%, amber < 90%, red >= 90%).
function getSeatFillColor(fillPercentage) {
  if (fillPercentage < 60) {
    return '#10b981';
  }
  if (fillPercentage < 90) {
    return '#f59e0b';
  }
  return '#ef4444';
}

// Formats remaining days, hours, minutes, and seconds into a steady, readable countdown string.
function formatCountdown(days, hours, minutes, seconds) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

/**
 * EventCard Component
 * Displays an event summary card with seat-fill progress, live deadline countdown, and waitlist status.
 */
function EventCard({ event, isRegistered, waitlistPosition, onJoinWaitlist }) {
  const {
    id,
    title,
    category,
    organiser,
    organiserClubId,
    displayDate,
    time,
    venue,
    shortDescription,
    totalSeats,
    registeredSeats,
    registrationDeadline,
    status,
  } = event;

  const countdown = useCountdown(registrationDeadline);

  const isPast = status === 'Past' || new Date(`${event.date}T23:59:59`) < new Date();
  const filledSeats = Math.min(totalSeats, (registeredSeats || 0) + (isRegistered ? 1 : 0));
  const fillPercentage = totalSeats > 0 ? Math.min(100, (filledSeats / totalSeats) * 100) : 0;
  const seatFillColor = getSeatFillColor(fillPercentage);
  const isSoldOut = filledSeats >= totalSeats;
  const canJoinWaitlist = !isPast && !countdown.isExpired && isSoldOut && !isRegistered && !waitlistPosition;

  return (
    <div className={`event-card ${isPast ? 'past-event' : ''}`}>
      {/* Card Header: Category & Registration Status Badges */}
      <div className="event-card-header">
        <div className="event-card-category-box">
          <Badge variant={getCategoryVariant(category)} size="sm">
            {category}
          </Badge>
          <span className="event-fee-pill">Free</span>
        </div>

        <div className="event-card-status-badges">
          {!isPast && countdown.isClosingSoon && (
            <span className="event-status-badge closing-soon">
              <Timer size={12} /> Closing soon
            </span>
          )}

          {isRegistered ? (
            <span className="event-status-badge registered">
              <CheckCircle2 size={12} /> Registered
            </span>
          ) : waitlistPosition ? (
            <span className="event-status-badge waitlisted">
              <Users size={12} /> Waitlist #{waitlistPosition}
            </span>
          ) : isPast ? (
            <span className="event-status-badge past">
              <History size={12} /> Concluded
            </span>
          ) : countdown.isExpired ? (
            <span className="event-status-badge closed">
              <AlertTriangle size={12} /> Registration closed
            </span>
          ) : isSoldOut ? (
            <span className="event-status-badge full">
              <AlertTriangle size={12} /> Full
            </span>
          ) : (
            <span className="event-status-badge open">
              <Sparkles size={12} /> Open
            </span>
          )}
        </div>
      </div>

      {/* Body: Title, Organiser, Meta info */}
      <div className="event-card-body">
        <h3 className="event-card-title">
          <Link to={`/events/${id}`}>{title}</Link>
        </h3>

        <div className="event-card-organiser">
          <span>By</span>
          {organiserClubId ? (
            <Link to={`/clubs/${organiserClubId}`} className="organiser-link">
              {organiser}
            </Link>
          ) : (
            <span className="organiser-name">{organiser}</span>
          )}
        </div>

        <p className="event-card-description">{shortDescription}</p>

        {/* Date, Time, Venue Specs */}
        <div className="event-card-specs">
          <div className="event-spec-item">
            <Calendar size={14} className="spec-icon" />
            <span>{displayDate}</span>
          </div>
          <div className="event-spec-item">
            <Clock size={14} className="spec-icon" />
            <span>{time}</span>
          </div>
          <div className="event-spec-item">
            <MapPin size={14} className="spec-icon" />
            <span className="truncate" title={venue}>
              {venue}
            </span>
          </div>
        </div>

        {/* Seat-fill progress bar for upcoming events */}
        {!isPast && (
          <div className="event-seats-box">
            <div className="seats-text-row">
              <span className="seats-label">Seats Filled</span>
              <span className="seats-count">
                <strong>{filledSeats}</strong> / {totalSeats} seats filled
              </span>
            </div>
            <div className="seats-progress-bar">
              <div
                className="seats-progress-fill"
                style={{
                  width: `${Math.round(fillPercentage)}%`,
                  background: seatFillColor,
                }}
              />
            </div>

            {waitlistPosition && (
              <div className="event-waitlist-note">
                <Users size={12} />
                <span>Your waitlist position: <strong>#{waitlistPosition}</strong></span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Card Footer: Live Countdown & Action Button */}
      <div className="event-card-footer">
        <span
          className={`event-deadline-notice ${
            !isPast && countdown.isExpired ? 'expired' : ''
          } ${!isPast && countdown.isClosingSoon ? 'urgent' : ''}`}
        >
          {isPast ? (
            'Event Concluded'
          ) : countdown.isExpired ? (
            'Registration closed'
          ) : (
            <span className="event-countdown-inline">
              <Timer size={12} />
              <span>
                {formatCountdown(
                  countdown.days,
                  countdown.hours,
                  countdown.minutes,
                  countdown.seconds
                )}
              </span>
            </span>
          )}
        </span>

        {canJoinWaitlist && onJoinWaitlist ? (
          <button
            type="button"
            className="event-card-action-btn waitlist"
            onClick={() => onJoinWaitlist(event)}
          >
            <span>Join Waitlist</span>
            <ArrowRight size={14} />
          </button>
        ) : (
          <Link to={`/events/${id}`} className="event-card-action-btn">
            <span>
              {isRegistered
                ? 'View Pass'
                : canJoinWaitlist
                ? 'Join Waitlist'
                : 'View Details'}
            </span>
            <ArrowRight size={14} />
          </Link>
        )}
      </div>
    </div>
  );
}

export default EventCard;
