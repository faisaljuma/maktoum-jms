import React, { useState, useEffect } from 'react';
import { subscribeAlerts, resolveAlert } from '@/lib/firestore';
import { AlertTriangle, Bell, Car, CheckCircle2, Search, Filter } from 'lucide-react';
import { cn, formatDateTime, getPriorityColor } from '@/lib/utils';
import toast from 'react-hot-toast';
import type { Alert } from '@/types';

export function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [filter, setFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'journey' | 'vehicle' | 'compliance'>('all');

  useEffect(() => {
    return subscribeAlerts((data) => setAlerts(data));
  }, []);

  const filtered = alerts.filter((a) => {
    const matchesPriority = filter === 'all' || a.priority === filter;
    const matchesType = typeFilter === 'all' || a.type === typeFilter;
    return matchesPriority && matchesType;
  });

  const handleResolve = async (alertId: string) => {
    try {
      await resolveAlert(alertId);
      toast.success('Alert resolved');
    } catch (err) {
      toast.error('Failed to resolve alert');
    }
  };

  const stats = {
    critical: alerts.filter((a) => a.priority === 'critical' && !a.resolvedAt).length,
    high: alerts.filter((a) => a.priority === 'high' && !a.resolvedAt).length,
    total: alerts.length
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Alerts</h1>
          <p className="text-gray-500 text-sm mt-1">System alerts and notifications</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="stat-card text-center">
          <p className="stat-value text-red-600">{stats.critical}</p>
          <p className="stat-label">Critical</p>
        </div>
        <div className="stat-card text-center">
          <p className="stat-value text-orange-600">{stats.high}</p>
          <p className="stat-label">High Priority</p>
        </div>
        <div className="stat-card text-center">
          <p className="stat-value">{stats.total}</p>
          <p className="stat-label">Total Alerts</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <select className="input-field min-w-[140px]" value={filter} onChange={(e) => setFilter(e.target.value as any)}>
          <option value="all">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select className="input-field min-w-[140px]" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)}>
          <option value="all">All Types</option>
          <option value="journey">Journey</option>
          <option value="vehicle">Vehicle</option>
          <option value="compliance">Compliance</option>
        </select>
      </div>

      {/* Alerts List */}
      <div className="card">
        <div className="card-body p-0">
          {filtered.length === 0 ? (
            <div className="empty-state py-12">
              <Bell className="empty-state-icon" />
              <p className="empty-state-text">No alerts found</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filtered.map((alert) => (
                <div key={alert.alertId} className={cn(
                  'p-4 transition-colors',
                  !alert.resolvedAt && 'bg-white',
                  alert.resolvedAt && 'bg-gray-50 opacity-60'
                )}>
                  <div className="flex items-start gap-3">
                    <div className={cn(
                      'w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0',
                      alert.type === 'journey' && 'bg-indigo-50',
                      alert.type === 'vehicle' && 'bg-emerald-50',
                      alert.type === 'compliance' && 'bg-amber-50'
                    )}>
                      {alert.type === 'journey' ? <AlertTriangle size={18} className="text-indigo-600" /> :
                       alert.type === 'vehicle' ? <Car size={18} className="text-emerald-600" /> :
                       <Bell size={18} className="text-amber-600" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-gray-900 text-sm">{alert.title}</span>
                        <span className={cn('badge text-[10px]', getPriorityColor(alert.priority))}>
                          {alert.priority}
                        </span>
                        {alert.resolvedAt && <span className="badge-gray text-[10px]">Resolved</span>}
                      </div>
                      <p className="text-sm text-gray-600">{alert.description}</p>
                      <p className="text-[10px] text-gray-400 mt-1">{formatDateTime(alert.createdAt)}</p>
                    </div>
                    {!alert.resolvedAt && (
                      <button
                        onClick={() => handleResolve(alert.alertId)}
                        className="btn-ghost btn-sm flex-shrink-0"
                        title="Resolve"
                      >
                        <CheckCircle2 size={16} />
                      </button>
                    )}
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
