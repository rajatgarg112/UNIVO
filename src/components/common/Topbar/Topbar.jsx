import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Menu,
  Search,
  Bell,
  Settings,
  User,
  LogOut,
  X,
  Sun,
  Moon,
  FileText,
  BookOpen,
  Users,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useNotifications } from '../../../context/NotificationContext';
import { useTheme } from '../../../context/ThemeContext';
import { useUniversityData } from '../../../context/UniversityDataContext';

// Import seed data for global search indexing
import initialStudents from '../../../data/students.json';
import initialLibrary from '../../../data/library.json';
import initialClubs from '../../../data/clubs.json';
import initialEvents from '../../../data/events.json';
import './Topbar.css';
import { getNavigation, getPageTitle } from '../../../portals/registry';

// Safely reads notes from the shared data API, returning an empty array when unavailable or on error.
function getSafeNotes(api) {
  if (!api || api.error || typeof api.getNotes !== 'function') {
    return [];
  }

  try {
    const records = api.getNotes();
    return Array.isArray(records) ? records : [];
  } catch {
    return [];
  }
}

// Safely reads student assignments from the shared data API, returning an empty array when unavailable or on error.
function getSafeStudentAssignments(api, userId) {
  if (!api || api.error || !userId || typeof api.getStudentAssignments !== 'function') {
    return [];
  }

  try {
    const records = api.getStudentAssignments(userId);
    return Array.isArray(records) ? records : [];
  } catch {
    return [];
  }
}

const Topbar = ({ isCollapsed, onToggle }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const { isDark, toggleTheme } = useTheme();
  const api = useUniversityData();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const searchContainerRef = useRef(null);

  const pageTitle = getPageTitle(location.pathname, user?.role);

  /* Close dropdowns when clicking outside */
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  /* Global Live Search Algorithm */
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setIsSearchOpen(false);
      return;
    }

    const q = searchQuery.toLowerCase();
    const results = getNavigation(user?.role).flatMap((group) => group.items)
      .filter((item) => item.label.toLowerCase().includes(q))
      .map((item) => ({ id: item.path, title: item.label, subtitle: `${user.role} portal`,
        category: 'Page', path: item.path, icon: <item.icon size={14} /> }));
    if (user?.role !== 'student') {
      setSearchResults(results.slice(0, 8));
      setIsSearchOpen(true);
      return;
    }

    // Helper to get array from localStorage or seed
    const getLocalOrSeed = (key, seedData) => {
      try {
        const saved = localStorage.getItem(key);
        if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed)) return parsed; }
      } catch { /* Fall back to seed data. */ }
      return seedData || [];
    };

    const students = getLocalOrSeed('uv_students_data', initialStudents);
    const assignments = getSafeStudentAssignments(api, user?.id);
    const notes = getSafeNotes(api);

    // 1. Students
    students.forEach((s) => {
      if ((s.name && s.name.toLowerCase().includes(q)) || (s.rollNo && s.rollNo.toLowerCase().includes(q))) {
        results.push({ id: `stu_${s.id}`, title: s.name, subtitle: `Roll: ${s.rollNo} • ${s.department}`, category: 'Student Profile', path: '/student/profile', icon: <User size={14} /> });
      }
    });

    // 2. Assignments
    assignments.forEach((a) => {
      if (
        (a.title && a.title.toLowerCase().includes(q)) ||
        (a.subjectId && a.subjectId.toLowerCase().includes(q))
      ) {
        results.push({ id: `asgn_${a.id}`, title: a.title, subtitle: `Subject: ${a.subjectId || ''} • Status: ${a.status}`, category: 'Assignments', path: '/student/assignments', icon: <FileText size={14} /> });
      }
    });

    // 3. Notes Hub
    notes.forEach((n) => {
      if (
        (n.title && n.title.toLowerCase().includes(q)) ||
        (n.subjectId && n.subjectId.toLowerCase().includes(q)) ||
        (n.description && n.description.toLowerCase().includes(q))
      ) {
        results.push({ id: `nt_${n.id}`, title: n.title, subtitle: `Subject: ${n.subjectId || ''}`, category: 'Notes Resource', path: '/student/notes', icon: <FileText size={14} /> });
      }
    });

    // 4. Library Books
    const libraryBooks = getLocalOrSeed('uv_library_books_v1', initialLibrary);
    libraryBooks.forEach((b) => {
      if ((b.title && b.title.toLowerCase().includes(q)) || (b.author && b.author.toLowerCase().includes(q)) || (b.isbn && b.isbn.toLowerCase().includes(q))) {
        results.push({ id: `lib_${b.id}`, title: b.title, subtitle: `Author: ${b.author} • ${b.category}`, category: 'Library Book', path: '/student/library', icon: <BookOpen size={14} /> });
      }
    });

    // 5. Clubs & Societies
    initialClubs.forEach((c) => {
      if ((c.name && c.name.toLowerCase().includes(q)) || (c.category && c.category.toLowerCase().includes(q))) {
        results.push({ id: `club_${c.id}`, title: c.name, subtitle: `${c.category} Society • ${c.membersCount} Members`, category: 'Club', path: `/student/clubs/${c.id}`, icon: <Users size={14} /> });
      }
    });

    // 6. Events & Activities
    initialEvents.forEach((ev) => {
      if ((ev.title && ev.title.toLowerCase().includes(q)) || (ev.venue && ev.venue.toLowerCase().includes(q)) || (ev.category && ev.category.toLowerCase().includes(q))) {
        results.push({ id: `evt_${ev.id}`, title: ev.title, subtitle: `${ev.displayDate} • ${ev.venue}`, category: 'Event', path: `/student/events/${ev.id}`, icon: <Calendar size={14} /> });
      }
    });

    setSearchResults(results.slice(0, 8));
    setIsSearchOpen(true);
  }, [searchQuery, user?.role, user?.id, api]);

  const handleResultClick = (path) => {
    setIsSearchOpen(false);
    setSearchQuery('');
    navigate(path);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      if (searchResults.length) handleResultClick(searchResults[0].path);
      else setIsSearchOpen(true);
    }
  };

  const handleLogout = () => {
    setIsDropdownOpen(false);
    logout();
    navigate('/login');
  };

  const getInitials = (name = '') =>
    name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

  return (
    <header className={`topbar ${isCollapsed ? 'collapsed' : ''}`}>
      {/* ── Toggle ── */}
      <button className="topbar-toggle" onClick={onToggle} title="Toggle sidebar">
        <Menu size={20} />
      </button>

      {/* ── Page title ── */}
      <span className="topbar-title">{pageTitle}</span>

      {/* ── Right-aligned controls (Search, Theme, Notification, User Avatar) ── */}
      <div className="topbar-right-controls">
        {/* ── Global Search with Dropdown ── */}
        <div ref={searchContainerRef} style={{ position: 'relative', width: '320px' }}>
          <form className="topbar-search" onSubmit={handleSearchSubmit}>
            <span className="topbar-search-icon">
              <Search size={16} />
            </span>
            <input
              type="text"
              className="topbar-search-input"
              placeholder={user?.role === 'student' ? "Search students, assignments, notes..." : "Search this portal..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => searchQuery.trim() && setIsSearchOpen(true)}
            />
            {searchQuery && (
              <button
                type="button"
                className="topbar-search-clear"
                onClick={() => { setSearchQuery(''); setIsSearchOpen(false); }}
              >
                <X size={14} />
              </button>
            )}
          </form>

          {/* Global Live Search Results Dropdown */}
          {isSearchOpen && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                right: 0,
                background: '#0B1220',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '12px',
                padding: '8px',
                zIndex: 1000,
                boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
                maxHeight: '360px',
                overflowY: 'auto'
              }}
            >
              {searchResults.length === 0 ? (
                <div style={{ padding: '12px 16px', color: '#94a3b8', fontSize: '13px', textAlign: 'center' }}>
                  No matching results found across UNIVO.
                </div>
              ) : (
                searchResults.map((res) => (
                  <div
                    key={res.id}
                    onClick={() => handleResultClick(res.path)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'background 0.2s ease',
                      marginBottom: '2px'
                    }}
                    className="topbar-search-result-item"
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(215, 25, 32, 0.15)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ color: '#E8333A', background: 'rgba(215, 25, 32, 0.15)', padding: '6px', borderRadius: '6px' }}>
                        {res.icon}
                      </div>
                      <div>
                        <div style={{ fontSize: '14px', fontWeight: '600', color: '#f8fafc' }}>{res.title}</div>
                        <div style={{ fontSize: '12px', color: '#94a3b8' }}>{res.subtitle}</div>
                      </div>
                    </div>
                    <span style={{ fontSize: '10px', fontWeight: '700', color: '#06b6d4', background: 'rgba(6, 182, 212, 0.15)', padding: '2px 8px', borderRadius: '4px' }}>
                      {res.category}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* ── Actions ── */}
        <div className="topbar-actions">
          {/* Theme Toggle Button */}
          <button
            className="topbar-notif-btn"
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            onClick={toggleTheme}
          >
            {isDark ? <Sun size={20} color="#f59e0b" /> : <Moon size={20} color="#D71920" />}
          </button>

          {/* Notification bell */}
          <button
            className="topbar-notif-btn"
            title="Notifications"
            onClick={() => navigate(user.role === 'student' ? '/student/notifications' : `/${user.role}/announcements`)}
          >
            <Bell size={20} />
            {user?.role === 'student' && unreadCount > 0 && (
              <span className="topbar-notif-badge">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {/* User Avatar & Dropdown */}
          <div className="topbar-user" ref={dropdownRef}>
            <div
              className="topbar-avatar"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            >
              {user?.avatar ? (
                <img src={user.avatar} alt={user.name} />
              ) : (
                getInitials(user?.name || 'User')
              )}
            </div>

            {isDropdownOpen && (
              <div className="topbar-dropdown">
                <div className="topbar-dropdown-header">
                  <p className="topbar-dropdown-name">{user?.name || 'User'}</p>
                  <p className="topbar-dropdown-email">{user?.email || ''}</p>
                </div>
                <div className="topbar-dropdown-divider" />
                <Link
                  to={`/${user.role}/profile`}
                  className="topbar-dropdown-item"
                  onClick={() => setIsDropdownOpen(false)}
                >
                  <User size={16} /> My Profile
                </Link>
                <Link
                  to={`/${user.role}/settings`}
                  className="topbar-dropdown-item"
                  onClick={() => setIsDropdownOpen(false)}
                >
                  <Settings size={16} /> Settings
                </Link>
                <div className="topbar-dropdown-divider" />
                <button className="topbar-dropdown-item logout" onClick={handleLogout}>
                  <LogOut size={16} /> Log Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Topbar;