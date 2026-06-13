import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { subscribeJourneysByDriver, subscribeNotifications, getJourneyStats } from '@/lib/firestore';
import {
  PlusCircle,
  PlayCircle,
  Clock,
  CheckCircle2,
  XCircle,
  MapPin,
  Bell,
  ArrowRight,
  AlertTriangle,
  Car,
  Route
} from 'lucide-react';
import { cn, formatDateTime, getStatusColor, getStatusLabel } from '@/lib/utils';
import type { Journey, Notification } from '@/types';

const quickActions = [
  { label: 'New Journey', path: '/journeys/create', icon: PlusCircle, color: 'text-blue-600 bg-blue-50', description: 'Create a new journey request' },
  { label: 'Active Journey', path: '/journeys?status=in_progress', icon: PlayCircle, color: 'text-emerald-600 bg-emerald-50', description: 'View your active journey' },
  { label: 'Pending', path: '/journeys?status=pending_approval', icon: Clock, color: 'text-amber-600 bg-amber-50', description: 'Pending approval journeys' },
  { label: 'Completed', path: '/journeys?status=completed', icon: CheckCircle2, color: 'text-indigo-600 bg-indigo-50', description: 'Completed journeys' },
];

const statCards = [
  { label: 'Pending', key: 'pending', color: 'text-amber-600' },
  { label: 'Approved', key: 'approved', color: 'text-green-600' },
  { label: 'In Progress', key: 'inProgress', color: 'text-indigo-600' },
  { label: 'Completed', key: 'completed', color: 'text-emerald-600' },
  { label: 'Rejected', key: 'rejected', color: 'text-red-600' },
  { label: 'Expired', key: 'expired', color: 'text-gray-500' },
];

export function DriverDashboard() {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [stats, setStats] = useState({ pending: 0, approved: 0, inProgress: 0, completed: 0, rejected: 0, expired: 0 });

  useEffect(() => {
    if (!userProfile?.uid) return;
    const unsubJourneys = subscribeJourneysByDriver(userProfile.uid, (data) => {
      setJourneys(data);
      const s = { pending: 0, approved: 0, inProgress: 0, completed: 0, rejected: 0, expired: 0 };
      data.forEach((j) => {
        if (j.status === 'pending_approval') s.pending++;
        else if (j.status === 'approved' || j.status === 'auto_approved') s.approved++;
        else if (j.status === 'in_progress') s.inProgress++;
        else if (['completed', 'arrived_early', 'arrived_late'].includes(j.status)) s.completed++;
        else if (j.status === 'rejected') s.rejected++;
        else if (j.status === 'expired') s.expired++;
      });
      setStats(s);
    });
    const unsubNotifs = subscribeNotifications(userProfile.uid, (data) => {
      setNotifications(data.filter((n) => !n.isRead).slice(0, 5));
    });
    return () => { unsubJourneys(); unsubNotifs(); };
  }, [userProfile]);

  const recentJourneys = journeys.slice(0, 5);
  const unreadCount = notifications.length;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Welcome */}
      <div className="card bg-gradient-to-r from-maktoum-900 to-maktoum-800 text-white border-0">
        <div className="card-body">
          <h1 className="text-xl md:text-2xl font-bold">
            Welcome back, {userProfile?.fullName?.split(' ')[0] || 'Driver'}
          </h1>
          <p className="text-maktoum-300 text-sm mt-1">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
          {unreadCount > 0 && (
            <div className="flex items-center gap-2 mt-3 text-sm text-oil-400">
              <Bell size={16} />
              <span>You have {unreadCount} unread notification{unreadCount !== 1 ? 's' : ''}</span>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="section-title">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {quickActions.map((action) => (
            <button
              key={action.path}
              onClick={() => navigate(action.path)}
              className="card p-4 text-left hover:shadow-md transition-all group cursor-pointer"
            >
              <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center mb-3', action.color)}>
                <action.icon size={22} />
              </div>
              <p className="font-semibold text-sm text-gray-900">{action.label}</p>
              <p className="text-xs text-gray-500 mt-0.5">{action.description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div>
        <h2 className="section-title">Journey Summary</h2>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
          {statCards.map((stat) => (
            <div key={stat.key} className="stat-card text-center">
              <p className={cn('stat-value', stat.color)}>
                {stats[stat.key as keyof typeof stats]}
              </p>
              <p className="stat-label">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Journeys + Notifications */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Recent Journeys */}
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">Recent Journeys</h3>
            <Link to="/journeys" className="text-sm text-maktoum-600 hover:text-maktoum-800 flex items-center gap-1">
              View All <ArrowRight size={14} />
            </Link>
          </div>
          <div className="card-body p-0">
            {recentJourneys.length === 0 ? (
              <div className="empty-state py-8">
                <Route className="empty-state-icon" />
                <p className="empty-state-text">No journeys yet</p>
                <button onClick={() => navigate('/journeys/create')} className="btn-primary mt-4 text-sm">
                  <PlusCircle size={16} />
                  Create Your First Journey
                </button>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {recentJourneys.map((journey) => (
                  <Link
                    key={journey.journeyId}
                    to={`/journeys/${journey.journeyId}`}
                    className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-mono text-gray-400">{journey.journeyNumber}</span>
                        <span className={cn('badge', getStatusColor(journey.status))}>{getStatusLabel(journey.status)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium text-gray-900">{journey.fromLocation}</span>
                        <ArrowRight size={12} className="text-gray-400 flex-shrink-0" />
                        <span className="font-medium text-gray-900">{journey.toLocation}</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{formatDateTime(journey.plannedDeparture)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Notifications */}
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">Notifications</h3>
            <Link to="/notifications" className="text-sm text-maktoum-600 hover:text-maktoum-800 flex items-center gap-1">
              View All <ArrowRight size={14} />
            </Link>
          </div>
          <div className="card-body p-0">
            {notifications.length === 0 ? (
              <div className="empty-state py-8">
                <Bell className="empty-state-icon" />
                <p className="empty-state-text">No new notifications</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {notifications.map((n) => (
                  <Link
                    key={n.notificationId}
                    to="/notifications"
                    className="flex items-start gap-3 p-4 hover:bg-gray-50 transition-colors"
                  >
                    <div className="w-8 h-8 rounded-full bg-maktoum-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Bell size={14} className="text-maktoum-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900">{n.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.body}</p>
                      <p className="text-[10px] text-gray-400 mt-1">{formatDateTime(n.createdAt)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
