import React, {createContext,useContext} from 'react';
import {useUniversityData} from './UniversityDataContext';
const NotificationContext=createContext(null);
export function NotificationProvider({children}) {
 const service=useUniversityData();
 const notifications=service.getNotifications?.() || [];
 const value={notifications,unreadCount:notifications.filter(n=>!n.isRead).length,
 addNotification:data=>service.addNotification?.(data),markAsRead:id=>service.changeNotifications?.('one',id),
 markAllAsRead:()=>service.changeNotifications?.('all'),clearAll:()=>service.changeNotifications?.('clear')};
 return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}
// oxlint-disable-next-line react/only-export-components -- Existing hook API.
export function useNotifications(){const value=useContext(NotificationContext);if(!value)throw new Error('NotificationProvider required.');return value;}
export default NotificationContext;
