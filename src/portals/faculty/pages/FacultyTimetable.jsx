import React, { useMemo, useState } from 'react';
import { Calendar, Clock, LayoutGrid, MapPin } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import {
  getAllFacultyTimetableSlots,
  getFacultyTimetableByDay,
  getTodayTimetableIndex,
  TIMETABLE_DAYS,
  TIMETABLE_DAY_SHORT,
} from './facultyUtils';
import './FacultyShared.css';
import './FacultyTimetable.css';

export default function FacultyTimetable() {
  const { user } = useAuth();
  const api = useUniversityData();
  const subjects = api.getFacultySubjects?.();
  const slotCode = code => subjects && !subjects.some(subject => subject.code === code)
    ? `${code} · Timetable only` : code;
  const [viewMode, setViewMode] = useState('day');
  const [activeDayIndex, setActiveDayIndex] = useState(getTodayTimetableIndex);

  const slotsByDay = useMemo(() => getFacultyTimetableByDay(user), [user]);
  const allSlots = useMemo(() => getAllFacultyTimetableSlots(user), [user]);

  const activeDay = TIMETABLE_DAYS[activeDayIndex];
  const activeDaySlots = slotsByDay[activeDay] || [];

  return (
    <div className="faculty-page">
      <div className="faculty-page-header">
        <div>
          <h1 className="faculty-page-title">Faculty Timetable</h1>
          <p className="faculty-page-subtitle">
            Teaching sessions assigned to {user?.name || 'your account'} from the official
            schedule.
          </p>
        </div>

        <div className="faculty-tt-controls">
          <div className="faculty-header-meta">
            <Calendar size={15} />
            <span>{allSlots.length} Weekly Sessions</span>
          </div>

          <button
            type="button"
            className={`faculty-tt-toggle ${viewMode === 'day' ? 'active' : ''}`}
            onClick={() => setViewMode('day')}
          >
            <Clock size={15} /> Day View
          </button>
          <button
            type="button"
            className={`faculty-tt-toggle ${viewMode === 'week' ? 'active' : ''}`}
            onClick={() => setViewMode('week')}
          >
            <LayoutGrid size={15} /> Week View
          </button>
        </div>
      </div>

      {viewMode === 'day' ? (
        <>
          <div className="faculty-tt-days" role="tablist" aria-label="Select weekday">
            {TIMETABLE_DAYS.map((day, idx) => {
              const count = slotsByDay[day]?.length || 0;
              return (
                <button
                  key={day}
                  type="button"
                  role="tab"
                  aria-selected={activeDayIndex === idx}
                  className={`faculty-tt-day-btn ${activeDayIndex === idx ? 'active' : ''}`}
                  onClick={() => setActiveDayIndex(idx)}
                >
                  <span className="faculty-tt-day-name">{TIMETABLE_DAY_SHORT[idx]}</span>
                  <span className="faculty-tt-day-count">
                    {count} {count === 1 ? 'Class' : 'Classes'}
                  </span>
                </button>
              );
            })}
          </div>

          <section className="faculty-card" aria-label={`${activeDay} teaching schedule`}>
            <div className="faculty-card-header">
              <h2 className="faculty-card-title">
                <Calendar size={18} color="#D71920" /> {activeDay} Schedule
              </h2>
              <Badge variant={activeDaySlots.length > 0 ? 'info' : 'default'}>
                {activeDaySlots.length} {activeDaySlots.length === 1 ? 'Session' : 'Sessions'}
              </Badge>
            </div>

            {activeDaySlots.length === 0 ? (
              <div className="faculty-state-box">
                <Calendar size={34} className="faculty-state-icon" />
                <div className="faculty-state-title">No classes assigned on {activeDay}</div>
                <p className="faculty-state-desc">
                  You have no scheduled lectures or labs on {activeDay}. Switch days or open Week
                  View to see all assigned sessions.
                </p>
              </div>
            ) : (
              <div className="faculty-list">
                {activeDaySlots.map((slot) => {
                  const isLab = String(slot.type || '').toLowerCase() === 'lab';
                  return (
                    <div
                      key={slot.id}
                      className={`faculty-tt-slot ${isLab ? 'type-lab' : 'type-lecture'}`}
                    >
                      <div>
                        <div className="faculty-item-title">
                          {slot.subject} ({slotCode(slot.code)})
                        </div>
                        <div className="faculty-item-sub">
                          <span>
                            <Calendar size={13} /> {activeDay}
                          </span>
                          <span>
                            <Clock size={13} /> {slot.time}
                          </span>
                          <span>
                            <MapPin size={13} /> {slot.room}
                          </span>
                        </div>
                      </div>
                      <Badge variant={isLab ? 'info' : 'purple'}>{slot.type}</Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      ) : (
        <section className="faculty-tt-week-grid" aria-label="Weekly teaching timetable">
          {TIMETABLE_DAYS.map((day) => {
            const daySlots = slotsByDay[day] || [];
            return (
              <div key={day} className="faculty-tt-week-col">
                <div className="faculty-tt-week-head">
                  <span className="faculty-tt-week-day">{day}</span>
                  <Badge variant={daySlots.length > 0 ? 'info' : 'default'}>
                    {daySlots.length}
                  </Badge>
                </div>

                {daySlots.length === 0 ? (
                  <div className="faculty-state-box" style={{ padding: '20px 12px' }}>
                    <span className="faculty-state-desc">No assigned classes</span>
                  </div>
                ) : (
                  <div className="faculty-list">
                    {daySlots.map((slot) => {
                      const isLab = String(slot.type || '').toLowerCase() === 'lab';
                      return (
                        <div
                          key={slot.id}
                          className={`faculty-tt-slot ${isLab ? 'type-lab' : 'type-lecture'}`}
                          style={{ padding: '12px 14px' }}
                        >
                          <div>
                            <div className="faculty-item-title" style={{ fontSize: 14 }}>
                              {slot.subject}
                            </div>
                            <div className="faculty-item-sub">
                              <span>{slotCode(slot.code)}</span>
                              <span>• {slot.time}</span>
                              <span>• {slot.room}</span>
                            </div>
                          </div>
                          <Badge variant={isLab ? 'info' : 'purple'} size="sm">
                            {slot.type}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

