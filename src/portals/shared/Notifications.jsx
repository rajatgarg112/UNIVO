import React from 'react';
import { useNotifications } from '../../context/NotificationContext';
import Badge from '../../components/ui/Badge/Badge';

export default function Notifications() {
  const { notifications, markAsRead, markAllAsRead } = useNotifications();
  return <section className="page-header">
    <h1 className="page-title">Notifications</h1>
    <p className="page-subtitle">Your existing campus updates.</p>
    <button className="btn-primary" onClick={markAllAsRead}>Mark all as read</button>
    {notifications.length === 0 && <p>No notifications.</p>}
    {notifications.map((item) => <article key={item.id}>
      <h2>{item.title}</h2><p>{item.message}</p>
      {item.isRead ? <Badge>Read</Badge> : <button className="btn-primary" onClick={() => markAsRead(item.id)}>Mark as read</button>}
    </article>)}
  </section>;
}
