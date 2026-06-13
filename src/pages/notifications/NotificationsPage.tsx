import React, { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { subscribeNotifications, markNotificationRead, markAllNotificationsRead } from '@/lib/firestore';
import { Bell, CheckCheck, ArrowRight, Clock, CheckCircle2, XCircle, AlertTriangle, Car } from 'lucide-react';
import { cn, formatDateTime } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';
import type { Notification } from '@/types';

const notificationIcons: Record<string, React.ReactNode> = {
  journey_approved: <CheckCircle2 size={14} className="text-emerald-500" />,
  journey_auto_approved: <CheckCircle2 size={14} className="text-blue-500" />,
  journey_rejected: <XCircle size={14} className="text-red-500" />,
  journey_submitted: <Clock size={14} className="text-yellow-500" />,
  arrival_overdue: <AlertTriangle size={14} className="text-red-500" />,
  departure_overdue: <AlertTriangle size={14} className="text-orange-500" />,
  high_risk_journey: <AlertTriangle size={14} className="text-red-500" />,
  vehicle_expiry: <Car size={14} className="text-amber-500" />,
  company_news: <Bell size={14} className="text-blue-500" />,
};

export function NotificationsPage() {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    if (!userProfile?.uid) return;
    return subscribeNotifications(userProfile.uid, setNotifications);
  }, [userProfile]);

  const filtered = filter === 'all' ? notifications : notifications.filter((n) => !n.isRead);

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
  };

  const handleMarkAllRead = async () => {
    if (!userProfile?.uid) return;
    await markAllNotificationsRead(userProfile.uid);
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="text-gray-500 text-sm mt-1">
            {unreadCount > 0 ? `${unreadCount} unread` : 'No unread notifications'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button onClick={handleMarkAllRead} className="btn-ghost btn-sm">
            <CheckCheck size={16} />
            Mark All Read
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => setFilter('all')}
          className={cn('btn-sm', filter === 'all' ? 'btn-primary' : 'btn-secondary')}
        >
          All
        </button>
        <button
          onClick={() => setFilter('unread')}
          className={cn('btn-sm', filter === 'unread' ? 'btn-primary' : 'btn-secondary')}
        >
          Unread ({unreadCount})
        </button>
      </div>

      <div className="card">
        <div className="card-body p-0">
          {filtered.length === 0 ? (
            <div className="empty-state py-12">
              <Bell className="empty-state-icon" />
              <p className="empty-state-text">No notifications</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filtered.map((n) => (
                <div
                  key={n.notificationId}
                  className={cn(
                    'p-4 transition-colors cursor-pointer hover:bg-gray-50',
                    !n.isRead && 'bg-maktoum-50/30'
                  )}
                  onClick={() => {
                    if (!n.isRead) handleMarkRead(n.notificationId);
                    if (n.relatedJourneyId) navigate(`/journeys/${n.relatedJourneyId}`);
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div className={cn(
                      'w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0',
                      !n.isRead ? 'bg-maktoum-100' : 'bg-gray-100'
                    )}>
                      {notificationIcons[n.type] || <Bell size={14} className="text-gray-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className={cn('text-sm', !n.isRead ? 'font-semibold text-gray-900' : 'text-gray-700')}>
                          {n.title}
                        </p>
                        {!n.isRead && <span className="w-2 h-2 rounded-full bg-maktoum-500 flex-shrink-0" />}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{n.body}</p>
                      <p className="text-[10px] text-gray-400 mt-1">{formatDateTime(n.createdAt)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
