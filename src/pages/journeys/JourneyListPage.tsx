import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { subscribeJourneysByDriver, subscribeAllJourneys } from '@/lib/firestore';
import {
  PlusCircle,
  MapPin,
  ArrowRight,
  Search,
  Filter
} from 'lucide-react';
import { cn, formatDateTime, getStatusColor, getStatusLabel } from '@/lib/utils';
import type { Journey } from '@/types';

export function JourneyListPage() {
  const { userProfile, userRole } = useAuth();
  const [searchParams] = useSearchParams();
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');

  useEffect(() => {
    if (!userProfile?.uid) return;
    if (userRole === 'driver') {
      return subscribeJourneysByDriver(userProfile.uid, setJourneys);
    } else {
      return subscribeAllJourneys(setJourneys);
    }
  }, [userProfile, userRole]);

  const filtered = journeys.filter((j) => {
    const matchesSearch =
      j.journeyNumber.toLowerCase().includes(search.toLowerCase()) ||
      j.fromLocation.toLowerCase().includes(search.toLowerCase()) ||
      j.toLocation.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || j.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Journeys</h1>
          <p className="text-gray-500 text-sm mt-1">Manage your journey records</p>
        </div>
        {userRole === 'driver' && (
          <Link to="/journeys/create" className="btn-primary">
            <PlusCircle size={18} />
            New Journey
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            className="input-field pl-10"
            placeholder="Search by number or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="relative">
          <Filter size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <select
            className="input-field pl-10 pr-8 min-w-[160px]"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="auto_approved">Auto Approved</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="changes_requested">Changes Requested</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="arrived_early">Arrived Early</option>
            <option value="arrived_late">Arrived Late</option>
            <option value="expired">Expired</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* List */}
      <div className="card">
        <div className="card-body p-0">
          {filtered.length === 0 ? (
            <div className="empty-state py-12">
              <MapPin className="empty-state-icon" />
              <p className="empty-state-text">No journeys found</p>
              {userRole === 'driver' && (
                <Link to="/journeys/create" className="btn-primary mt-4">
                  <PlusCircle size={16} />
                  Create New Journey
                </Link>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filtered.map((journey) => (
                <Link
                  key={journey.journeyId}
                  to={`/journeys/${journey.journeyId}`}
                  className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono text-gray-400">{journey.journeyNumber}</span>
                      <span className={cn('badge', getStatusColor(journey.status))}>
                        {getStatusLabel(journey.status)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <MapPin size={14} className="text-gray-400 flex-shrink-0" />
                      <span className="font-medium text-gray-900">{journey.fromLocation}</span>
                      <ArrowRight size={12} className="text-gray-400 flex-shrink-0" />
                      <span className="font-medium text-gray-900">{journey.toLocation}</span>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                      <span>{formatDateTime(journey.plannedDeparture)}</span>
                      <span>{journey.estimatedDistanceKm} KM</span>
                    </div>
                  </div>
                  <ArrowRight size={16} className="text-gray-300 flex-shrink-0 ml-4" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
