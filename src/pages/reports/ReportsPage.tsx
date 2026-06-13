import React, { useState, useEffect, useRef } from 'react';
import { subscribeAllJourneys, getAllVehicles } from '@/lib/firestore';
import {
  FileText,
  Download,
  Calendar,
  MapPin,
  ArrowRight,
  Filter,
  Car,
  AlertTriangle,
  Gauge
} from 'lucide-react';
import { cn, formatDateTime, getStatusColor, getStatusLabel } from '@/lib/utils';
import type { Journey, Vehicle } from '@/types';

export function ReportsPage() {
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [reportType, setReportType] = useState<'journey' | 'vehicle' | 'safety'>('journey');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = subscribeAllJourneys(setJourneys);
    getAllVehicles().then(setVehicles);
    return () => unsub();
  }, []);

  const filteredJourneys = journeys.filter((j) => {
    const d = new Date(j.createdAt);
    const from = dateFrom ? new Date(dateFrom) : new Date(0);
    const to = dateTo ? new Date(dateTo + 'T23:59:59') : new Date(8640000000000000);
    return d >= from && d <= to;
  });

  const exportCSV = () => {
    let csv = '';
    let filename = '';

    if (reportType === 'journey') {
      csv = 'Journey Number,From,To,Distance,Duration,Status,Departure,Created\n';
      filteredJourneys.forEach((j) => {
        csv += `${j.journeyNumber},${j.fromLocation},${j.toLocation},${j.estimatedDistanceKm},${j.plannedDuration},${j.status},${formatDateTime(j.plannedDeparture)},${formatDateTime(j.createdAt)}\n`;
      });
      filename = 'journey-report.csv';
    } else if (reportType === 'vehicle') {
      csv = 'Plate,Make,Model,Status,Max Speed,Registration Expiry,Insurance Expiry,RAS Expiry\n';
      vehicles.forEach((v) => {
        csv += `${v.plateNumber},${v.make},${v.model},${v.status},${v.maxSpeed},${formatDateTime(v.registrationExpiry)},${formatDateTime(v.insuranceExpiry)},${formatDateTime(v.rasExpiry)}\n`;
      });
      filename = 'vehicle-report.csv';
    } else {
      const safetyData = filteredJourneys.filter(
        (j) => j.speedValidationResult?.riskLevel === 'red' || ['expired', 'arrived_late', 'arrival_overdue'].includes(j.status)
      );
      csv = 'Journey Number,From,To,Risk Level,Status,Departure\n';
      safetyData.forEach((j) => {
        csv += `${j.journeyNumber},${j.fromLocation},${j.toLocation},${j.speedValidationResult?.riskLevel || 'N/A'},${j.status},${formatDateTime(j.plannedDeparture)}\n`;
      });
      filename = 'safety-report.csv';
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const safetyData = filteredJourneys.filter(
    (j) => j.speedValidationResult?.riskLevel === 'red' ||
      ['expired', 'arrived_late', 'arrival_overdue'].includes(j.status)
  );

  const expiringVehicles = vehicles.filter((v) => {
    const days30 = 30 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    return (
      (new Date(v.registrationExpiry).getTime() - now < days30 && new Date(v.registrationExpiry) > new Date()) ||
      (new Date(v.insuranceExpiry).getTime() - now < days30 && new Date(v.insuranceExpiry) > new Date()) ||
      (new Date(v.rasExpiry).getTime() - now < days30 && new Date(v.rasExpiry) > new Date())
    );
  });

  return (
    <div className="space-y-6 animate-fade-in" ref={reportRef}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="text-gray-500 text-sm mt-1">Generate and export reports</p>
        </div>
        <button onClick={exportCSV} className="btn-primary">
          <Download size={18} />
          Export CSV
        </button>
      </div>

      {/* Report Type Tabs */}
      <div className="flex gap-2 flex-wrap">
        {[
          { id: 'journey' as const, label: 'Journey Reports', icon: MapPin },
          { id: 'vehicle' as const, label: 'Vehicle Reports', icon: Car },
          { id: 'safety' as const, label: 'Safety Reports', icon: AlertTriangle },
        ].map((rt) => (
          <button
            key={rt.id}
            onClick={() => setReportType(rt.id)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all',
              reportType === rt.id
                ? 'bg-maktoum-900 text-white shadow-sm'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            )}
          >
            <rt.icon size={16} />
            {rt.label}
          </button>
        ))}
      </div>

      {/* Date Filter */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end gap-3">
        <div>
          <label className="label">From</label>
          <input type="date" className="input-field" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div>
          <label className="label">To</label>
          <input type="date" className="input-field" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </div>

      {/* Journey Report */}
      {reportType === 'journey' && (
        <div className="card">
          <div className="card-header">
            <h3 className="font-semibold flex items-center gap-2"><MapPin size={16} /> Journey Report</h3>
          </div>
          <div className="card-body p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Number</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Route</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Distance</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Departure</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredJourneys.slice(0, 50).map((j) => (
                    <tr key={j.journeyId} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono text-xs">{j.journeyNumber}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <span>{j.fromLocation}</span>
                          <ArrowRight size={10} className="text-gray-400" />
                          <span>{j.toLocation}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">{j.estimatedDistanceKm} KM</td>
                      <td className="px-4 py-3">
                        <span className={cn('badge', getStatusColor(j.status))}>{getStatusLabel(j.status)}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">{formatDateTime(j.plannedDeparture)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredJourneys.length === 0 && (
              <div className="empty-state py-8">
                <FileText className="empty-state-icon" />
                <p className="empty-state-text">No journeys found for selected period</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Vehicle Report */}
      {reportType === 'vehicle' && (
        <div className="card">
          <div className="card-header">
            <h3 className="font-semibold flex items-center gap-2"><Car size={16} /> Vehicle Report</h3>
            {expiringVehicles.length > 0 && (
              <span className="badge-yellow text-xs">{expiringVehicles.length} expiring soon</span>
            )}
          </div>
          <div className="card-body p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Plate</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Model</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Max Speed</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Reg Expiry</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Insurance</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">RAS</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {vehicles.map((v) => (
                    <tr key={v.vehicleId} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium">{v.plateNumber}</td>
                      <td className="px-4 py-3 text-gray-600">{v.make} {v.model}</td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          'badge',
                          v.status === 'active' && 'badge-green',
                          v.status === 'suspended' && 'badge-red',
                          v.status === 'maintenance' && 'badge-yellow',
                        )}>{v.status}</span>
                      </td>
                      <td className="px-4 py-3">{v.maxSpeed} KM/H</td>
                      <td className="px-4 py-3 text-xs">{formatDateTime(v.registrationExpiry)}</td>
                      <td className="px-4 py-3 text-xs">{formatDateTime(v.insuranceExpiry)}</td>
                      <td className="px-4 py-3 text-xs">{formatDateTime(v.rasExpiry)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Safety Report */}
      {reportType === 'safety' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="stat-card text-center">
              <p className="stat-value text-red-600">
                {filteredJourneys.filter((j) => j.speedValidationResult?.riskLevel === 'red').length}
              </p>
              <p className="stat-label">High Risk Attempts</p>
            </div>
            <div className="stat-card text-center">
              <p className="stat-value text-orange-600">
                {filteredJourneys.filter((j) => j.status === 'arrived_late').length}
              </p>
              <p className="stat-label">Late Arrivals</p>
            </div>
            <div className="stat-card text-center">
              <p className="stat-value text-gray-600">
                {filteredJourneys.filter((j) => j.status === 'expired').length}
              </p>
              <p className="stat-label">Expired Journeys</p>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="font-semibold flex items-center gap-2"><AlertTriangle size={16} /> Safety Incidents</h3>
            </div>
            <div className="card-body p-0">
              {safetyData.length === 0 ? (
                <div className="empty-state py-8">
                  <Gauge className="empty-state-icon" />
                  <p className="empty-state-text">No safety incidents in selected period</p>
                </div>
              ) : (
                <div className="divide-y">
                  {safetyData.map((j) => (
                    <div key={j.journeyId} className="p-4 flex items-center justify-between hover:bg-gray-50">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-mono text-xs text-gray-400">{j.journeyNumber}</span>
                          {j.speedValidationResult?.riskLevel === 'red' && (
                            <span className="badge-red text-[10px]">HIGH RISK</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-sm">
                          <span>{j.fromLocation}</span>
                          <ArrowRight size={10} className="text-gray-400" />
                          <span>{j.toLocation}</span>
                        </div>
                        <p className="text-[10px] text-gray-400 mt-0.5">{formatDateTime(j.plannedDeparture)}</p>
                      </div>
                      <span className={cn('badge', getStatusColor(j.status))}>{getStatusLabel(j.status)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
