import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { subscribeVehicles } from '@/lib/firestore';
import { Car, PlusCircle, Search, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { cn, formatDateTime, daysUntil, isExpired } from '@/lib/utils';
import type { Vehicle } from '@/types';

export function VehicleListPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'suspended' | 'expired'>('all');

  useEffect(() => {
    return subscribeVehicles(setVehicles);
  }, []);

  const filtered = vehicles.filter((v) => {
    const matchesSearch = v.plateNumber.toLowerCase().includes(search.toLowerCase()) ||
      v.make.toLowerCase().includes(search.toLowerCase()) ||
      v.model.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' ||
      (filter === 'expired' && (isExpired(v.registrationExpiry) || isExpired(v.insuranceExpiry) || isExpired(v.rasExpiry))) ||
      v.status === filter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Vehicle Management</h1>
          <p className="text-gray-500 text-sm mt-1">Manage fleet vehicles and compliance</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" className="input-field pl-10" placeholder="Search by plate, make, model..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input-field min-w-[140px]" value={filter} onChange={(e) => setFilter(e.target.value as any)}>
          <option value="all">All Vehicles</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="expired">Expired Compliance</option>
        </select>
      </div>

      <div className="card">
        <div className="card-body p-0">
          {filtered.length === 0 ? (
            <div className="empty-state py-12">
              <Car className="empty-state-icon" />
              <p className="empty-state-text">No vehicles found</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filtered.map((v) => {
                const regExpired = isExpired(v.registrationExpiry);
                const insExpired = isExpired(v.insuranceExpiry);
                const rasExpired = isExpired(v.rasExpiry);
                const hasIssues = regExpired || insExpired || rasExpired || v.status !== 'active';
                return (
                  <Link key={v.vehicleId} to={`/vehicles/${v.vehicleId}`} className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-gray-900">{v.plateNumber}</span>
                        <span className={cn(
                          'badge text-[10px]',
                          v.status === 'active' && 'badge-green',
                          v.status === 'suspended' && 'badge-red',
                          v.status === 'maintenance' && 'badge-yellow',
                          v.status === 'retired' && 'badge-gray'
                        )}>{v.status}</span>
                        {hasIssues && <AlertTriangle size={14} className="text-red-500" />}
                      </div>
                      <p className="text-sm text-gray-600">{v.make} {v.model} · {v.type}</p>
                      <div className="flex items-center gap-3 mt-1 text-[10px] text-gray-400">
                        <span className={regExpired ? 'text-red-500 font-medium' : ''}>
                          Reg: {formatDateTime(v.registrationExpiry)}
                        </span>
                        <span className={insExpired ? 'text-red-500 font-medium' : ''}>
                          Ins: {formatDateTime(v.insuranceExpiry)}
                        </span>
                        <span className={rasExpired ? 'text-red-500 font-medium' : ''}>
                          RAS: {formatDateTime(v.rasExpiry)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right text-xs text-gray-400 flex-shrink-0 ml-4">
                      <p>Max: {v.maxSpeed} KM/H</p>
                      <p>{v.assignedLocation}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
