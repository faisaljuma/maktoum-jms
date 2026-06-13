import React, { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import {
  subscribeAllJourneys,
  subscribeAlerts,
  getAllUsers,
  getAllVehicles,
  getAuditLogs,
  getJourneyRules
} from '@/lib/firestore';
import {
  Users,
  Car,
  MapPin,
  AlertTriangle,
  Shield,
  Settings,
  Activity,
  Database,
  Globe,
  Server
} from 'lucide-react';
import { cn, formatDateTime } from '@/lib/utils';
import type { Journey, Alert, AppUser, Vehicle, AuditLog, JourneyRule } from '@/types';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export function SystemAdminDashboard() {
  const { userProfile } = useAuth();
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [rules, setRules] = useState<JourneyRule[]>([]);
  const [dbStats, setDbStats] = useState<Record<string, number>>({});

  useEffect(() => {
    const unsubJourneys = subscribeAllJourneys(setJourneys);
    const unsubAlerts = subscribeAlerts(setAlerts);
    getAllUsers().then(setUsers);
    getAllVehicles().then(setVehicles);
    getAuditLogs(20).then(setLogs);
    getJourneyRules().then(setRules);

    const getCollectionCounts = async () => {
      const collections = ['users', 'vehicles', 'journeys', 'passengers', 'checklists', 'alerts', 'notifications', 'audit_logs', 'journey_rules', 'news_updates'];
      const counts: Record<string, number> = {};
      for (const name of collections) {
        try {
          const snap = await getDocs(collection(db, name));
          counts[name] = snap.size;
        } catch {
          counts[name] = 0;
        }
      }
      setDbStats(counts);
    };
    getCollectionCounts();

    return () => { unsubJourneys(); unsubAlerts(); };
  }, []);

  const criticalAlerts = alerts.filter((a) => a.priority === 'critical' && !a.resolvedAt);
  const systemJourneys = journeys.filter((j) => ['pending_approval', 'in_progress'].includes(j.status));

  const collectionData = Object.entries(dbStats).map(([name, count]) => ({
    name: name.replace(/_/g, ' '),
    documents: count
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="card bg-gradient-to-r from-maktoum-900 to-maktoum-800 text-white border-0">
        <div className="card-body">
          <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2">
            <Shield size={24} />
            System Administration
          </h1>
          <p className="text-maktoum-300 text-sm mt-1">
            Welcome, {userProfile?.fullName?.split(' ')[0] || 'SysAdmin'}
          </p>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center"><Users size={20} className="text-blue-600" /></div>
          </div>
          <p className="stat-value">{users.length}</p>
          <p className="stat-label">Total Users</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center"><Car size={20} className="text-emerald-600" /></div>
          </div>
          <p className="stat-value">{vehicles.length}</p>
          <p className="stat-label">Total Vehicles</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-indigo-50 rounded-lg flex items-center justify-center"><MapPin size={20} className="text-indigo-600" /></div>
          </div>
          <p className="stat-value">{journeys.length}</p>
          <p className="stat-label">Total Journeys</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center', criticalAlerts.length > 0 ? 'bg-red-50' : 'bg-gray-50')}>
              <AlertTriangle size={20} className={criticalAlerts.length > 0 ? 'text-red-600' : 'text-gray-400'} />
            </div>
          </div>
          <p className={cn('stat-value', criticalAlerts.length > 0 && 'text-red-600')}>{criticalAlerts.length}</p>
          <p className="stat-label">Critical Alerts</p>
        </div>
      </div>

      {/* System Health */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="card">
          <div className="card-header"><h3 className="font-semibold text-gray-900 flex items-center gap-2"><Database size={16} /> Database</h3></div>
          <div className="card-body">
            <div className="space-y-2">
              {collectionData.slice(0, 5).map((c) => (
                <div key={c.name} className="flex justify-between items-center text-sm">
                  <span className="text-gray-600 capitalize">{c.name}</span>
                  <span className="font-medium">{c.documents} docs</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="card">
          <div className="card-header"><h3 className="font-semibold text-gray-900 flex items-center gap-2"><Activity size={16} /> System Status</h3></div>
          <div className="card-body space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Authentication</span>
              <span className="badge-green">Active</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Firestore</span>
              <span className="badge-green">Active</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Cloud Functions</span>
              <span className="badge-green">Active</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">FCM</span>
              <span className="badge-green">Active</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Storage</span>
              <span className="badge-green">Active</span>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="card-header"><h3 className="font-semibold text-gray-900 flex items-center gap-2"><Settings size={16} /> Active Rules</h3></div>
          <div className="card-body">
            <div className="space-y-2">
              {rules.slice(0, 5).map((rule) => (
                <div key={rule.ruleId} className="flex justify-between items-center text-sm">
                  <span className="text-gray-600 capitalize">{rule.key.replace(/_/g, ' ')}</span>
                  <span className="font-medium">{String(rule.value)}</span>
                </div>
              ))}
              {rules.length === 0 && <p className="text-gray-400 text-sm">No rules configured</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Collection Stats Chart */}
      <div className="card">
        <div className="card-header">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Database size={18} />
            Collection Document Counts
          </h3>
        </div>
        <div className="card-body">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={collectionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-20} textAnchor="end" height={60} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="documents" fill="#1e3a5f" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Audit Logs */}
      <div className="card">
        <div className="card-header">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Shield size={18} />
            Recent Audit Logs
          </h3>
        </div>
        <div className="card-body p-0">
          {logs.length === 0 ? (
            <div className="empty-state py-8">
              <Shield className="empty-state-icon" />
              <p className="empty-state-text">No audit logs yet</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {logs.map((log) => (
                <div key={log.logId} className="p-3 hover:bg-gray-50 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-900">{log.userName}</span>
                    <span className="text-gray-500">{log.action}</span>
                    <span className="text-gray-400 text-xs">{log.resource}</span>
                  </div>
                  <p className="text-[10px] text-gray-400 mt-0.5">{formatDateTime(log.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
