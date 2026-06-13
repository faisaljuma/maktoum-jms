import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import {
  subscribeJourneysByManager,
  subscribeAlerts,
  getJourneyStats
} from '@/lib/firestore';
import {
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  MapPin,
  ArrowRight,
  Edit3,
  Eye
} from 'lucide-react';
import { cn, formatDateTime, getStatusColor, getStatusLabel, formatTime } from '@/lib/utils';
import type { Journey, Alert } from '@/types';

export function JourneyManagerDashboard() {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [stats, setStats] = useState({ pending: 0, approved: 0, inProgress: 0, completed: 0, rejected: 0, expired: 0 });

  useEffect(() => {
    if (!userProfile?.uid) return;
    const unsubJourneys = subscribeJourneysByManager(userProfile.uid, (data) => {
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
    const unsubAlerts = subscribeAlerts((data) => {
      setAlerts(data.filter((a) => !a.resolvedAt).slice(0, 8));
    });
    return () => { unsubJourneys(); unsubAlerts(); };
  }, [userProfile]);

  const pendingJourneys = journeys.filter((j) => j.status === 'pending_approval');
  const criticalAlerts = alerts.filter((a) => a.priority === 'critical');

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="card bg-gradient-to-r from-maktoum-900 to-maktoum-800 text-white border-0">
        <div className="card-body">
          <h1 className="text-xl md:text-2xl font-bold">Journey Manager Dashboard</h1>
          <p className="text-maktoum-300 text-sm mt-1">
            Welcome back, {userProfile?.fullName?.split(' ')[0] || 'Manager'}
          </p>
          {pendingJourneys.length > 0 && (
            <div className="flex items-center gap-2 mt-3 text-sm text-oil-400">
              <Clock size={16} />
              <span>{pendingJourneys.length} journey{pendingJourneys.length !== 1 ? 's' : ''} pending your approval</span>
            </div>
          )}
        </div>
      </div>

      {/* Critical Alerts Banner */}
      {criticalAlerts.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle size={20} className="text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-800 text-sm">Critical Alerts</p>
              <p className="text-red-600 text-xs mt-1">{criticalAlerts.length} critical alert{criticalAlerts.length !== 1 ? 's' : ''} require attention</p>
            </div>
            <Link to="/alerts" className="ml-auto text-sm text-red-700 hover:text-red-900 font-medium flex items-center gap-1">
              View <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
        {[
          { label: 'Pending', value: stats.pending, color: 'text-amber-600' },
          { label: 'Approved', value: stats.approved, color: 'text-green-600' },
          { label: 'In Progress', value: stats.inProgress, color: 'text-indigo-600' },
          { label: 'Completed', value: stats.completed, color: 'text-emerald-600' },
          { label: 'Rejected', value: stats.rejected, color: 'text-red-600' },
          { label: 'Expired', value: stats.expired, color: 'text-gray-500' },
        ].map((stat) => (
          <div key={stat.label} className="stat-card text-center">
            <p className={cn('stat-value', stat.color)}>{stat.value}</p>
            <p className="stat-label">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Pending Approvals */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">Pending Approvals</h3>
          {pendingJourneys.length > 0 && (
            <span className="badge bg-amber-100 text-amber-800">{pendingJourneys.length}</span>
          )}
        </div>
        <div className="card-body p-0">
          {pendingJourneys.length === 0 ? (
            <div className="empty-state py-8">
              <CheckCircle className="empty-state-icon text-emerald-300" />
              <p className="empty-state-text">No pending approvals</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {pendingJourneys.slice(0, 10).map((journey) => (
                <div key={journey.journeyId} className="p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-mono text-gray-400">{journey.journeyNumber}</span>
                        <span className={cn('badge', getStatusColor(journey.status))}>{getStatusLabel(journey.status)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <MapPin size={12} className="text-gray-400" />
                        <span className="font-medium">{journey.fromLocation}</span>
                        <ArrowRight size={12} className="text-gray-400" />
                        <span className="font-medium">{journey.toLocation}</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Departure: {formatDateTime(journey.plannedDeparture)}
                      </p>
                      {journey.speedValidationResult && (
                        <div className="flex items-center gap-2 mt-1">
                          <span className={cn(
                            'text-xs font-medium px-1.5 py-0.5 rounded',
                            journey.speedValidationResult.riskLevel === 'green' && 'bg-emerald-100 text-emerald-700',
                            journey.speedValidationResult.riskLevel === 'yellow' && 'bg-yellow-100 text-yellow-700',
                            journey.speedValidationResult.riskLevel === 'red' && 'bg-red-100 text-red-700',
                          )}>
                            {journey.speedValidationResult.riskLevel.toUpperCase()} RISK
                          </span>
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => navigate(`/journeys/${journey.journeyId}`)}
                      className="btn-primary btn-sm flex-shrink-0"
                    >
                      <Eye size={14} />
                      Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Alerts */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">Recent Alerts</h3>
          <Link to="/alerts" className="text-sm text-maktoum-600 hover:text-maktoum-800 flex items-center gap-1">
            View All <ArrowRight size={14} />
          </Link>
        </div>
        <div className="card-body p-0">
          {alerts.length === 0 ? (
            <div className="empty-state py-8">
              <AlertTriangle className="empty-state-icon" />
              <p className="empty-state-text">No alerts</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {alerts.map((alert) => (
                <div key={alert.alertId} className="p-4 flex items-start gap-3 hover:bg-gray-50 transition-colors">
                  <div className={cn(
                    'w-2 h-2 rounded-full mt-1.5 flex-shrink-0',
                    alert.priority === 'critical' && 'bg-red-500',
                    alert.priority === 'high' && 'bg-orange-500',
                    alert.priority === 'medium' && 'bg-yellow-500',
                    alert.priority === 'low' && 'bg-blue-500',
                  )} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900">{alert.title}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{alert.description}</p>
                    <p className="text-[10px] text-gray-400 mt-1">{formatDateTime(alert.createdAt)}</p>
                  </div>
                  <span className={cn(
                    'badge text-[10px]',
                    alert.priority === 'critical' && 'bg-red-100 text-red-700',
                    alert.priority === 'high' && 'bg-orange-100 text-orange-700',
                    alert.priority === 'medium' && 'bg-yellow-100 text-yellow-700',
                    alert.priority === 'low' && 'bg-blue-100 text-blue-700',
                  )}>
                    {alert.priority}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
