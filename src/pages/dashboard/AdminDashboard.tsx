import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { subscribeAllJourneys, subscribeAlerts, getAllUsers, getAllVehicles } from '@/lib/firestore';
import {
  Users,
  Car,
  MapPin,
  AlertTriangle,
  Route,
  ArrowRight,
  TrendingUp,
  Activity
} from 'lucide-react';
import { cn, formatDateTime, getStatusColor, getStatusLabel } from '@/lib/utils';
import type { Journey, Alert, AppUser, Vehicle } from '@/types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export function AdminDashboard() {
  const { userProfile } = useAuth();
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  useEffect(() => {
    const unsubJourneys = subscribeAllJourneys(setJourneys);
    const unsubAlerts = subscribeAlerts((data) => setAlerts(data.filter((a) => !a.resolvedAt)));
    getAllUsers().then(setUsers);
    getAllVehicles().then(setVehicles);
    return () => { unsubJourneys(); unsubAlerts(); };
  }, []);

  const activeUsers = users.filter((u) => u.status === 'active');
  const activeVehicles = vehicles.filter((v) => v.status === 'active');
  const inProgressJourneys = journeys.filter((j) => j.status === 'in_progress');
  const criticalAlerts = alerts.filter((a) => a.priority === 'critical');

  const chartData = [
    { name: 'Mon', journeys: 4 },
    { name: 'Tue', journeys: 7 },
    { name: 'Wed', journeys: 5 },
    { name: 'Thu', journeys: 8 },
    { name: 'Fri', journeys: 6 },
    { name: 'Sat', journeys: 3 },
    { name: 'Sun', journeys: 2 },
  ];

  const recentJourneys = journeys.slice(0, 5);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="card bg-gradient-to-r from-maktoum-900 to-maktoum-800 text-white border-0">
        <div className="card-body">
          <h1 className="text-xl md:text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-maktoum-300 text-sm mt-1">
            Welcome, {userProfile?.fullName?.split(' ')[0] || 'Admin'}
          </p>
          <p className="text-maktoum-400 text-xs mt-1">System overview and monitoring</p>
        </div>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
              <Users size={20} className="text-blue-600" />
            </div>
          </div>
          <p className="stat-value">{activeUsers.length}</p>
          <p className="stat-label">Active Users</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center">
              <Car size={20} className="text-emerald-600" />
            </div>
          </div>
          <p className="stat-value">{activeVehicles.length}</p>
          <p className="stat-label">Active Vehicles</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-indigo-50 rounded-lg flex items-center justify-center">
              <Route size={20} className="text-indigo-600" />
            </div>
          </div>
          <p className="stat-value">{inProgressJourneys.length}</p>
          <p className="stat-label">Active Journeys</p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-2">
            <div className={cn(
              'w-10 h-10 rounded-lg flex items-center justify-center',
              criticalAlerts.length > 0 ? 'bg-red-50' : 'bg-gray-50'
            )}>
              <AlertTriangle size={20} className={criticalAlerts.length > 0 ? 'text-red-600' : 'text-gray-400'} />
            </div>
          </div>
          <p className={cn('stat-value', criticalAlerts.length > 0 && 'text-red-600')}>{criticalAlerts.length}</p>
          <p className="stat-label">Critical Alerts</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Chart */}
        <div className="card">
          <div className="card-header">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <TrendingUp size={18} />
              Weekly Journey Activity
            </h3>
          </div>
          <div className="card-body">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="journeys" fill="#1e3a5f" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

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
                <MapPin className="empty-state-icon" />
                <p className="empty-state-text">No journeys yet</p>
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
                        <span className="font-medium">{journey.fromLocation}</span>
                        <ArrowRight size={12} className="text-gray-400" />
                        <span className="font-medium">{journey.toLocation}</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{formatDateTime(journey.plannedDeparture)}</p>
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
