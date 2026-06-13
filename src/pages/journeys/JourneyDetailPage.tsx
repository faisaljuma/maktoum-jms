import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import {
  getJourney,
  updateJourney,
  getPassengersByJourney,
  getChecklistByJourney,
  createChecklist,
  createAuditLog,
  createNotification,
  createAlert,
  getVehicle,
  getUser
} from '@/lib/firestore';
import {
  ArrowLeft,
  MapPin,
  Car,
  Users,
  Clock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Navigation,
  PlayCircle,
  StopCircle,
  Edit3,
  Send,
  Shield,
  Calendar,
  Gauge
} from 'lucide-react';
import { cn, formatDateTime, formatTime, getStatusColor, getStatusLabel } from '@/lib/utils';
import toast from 'react-hot-toast';
import type { Journey, Passenger, Checklist, ChecklistItem, Vehicle } from '@/types';

export function JourneyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { userProfile, userRole } = useAuth();
  const [journey, setJourney] = useState<Journey | null>(null);
  const [passengers, setPassengers] = useState<Passenger[]>([]);
  const [checklist, setChecklist] = useState<Checklist | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [driverName, setDriverName] = useState('');
  const [loading, setLoading] = useState(true);

  // Approval form
  const [showApproveForm, setShowApproveForm] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [changesRequested, setChangesRequested] = useState('');

  // Departure/Arrival
  const [departureNotes, setDepartureNotes] = useState('');
  const [arrivalNotes, setArrivalNotes] = useState('');
  const [arrivalReason, setArrivalReason] = useState('');
  const [arrivedEarlyReason, setArrivedEarlyReason] = useState('');

  // Checklist
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([
    { label: 'Vehicle inspection completed', checked: false, category: 'safety' },
    { label: 'Seatbelts functional for all passengers', checked: false, category: 'safety' },
    { label: 'First aid kit present', checked: false, category: 'safety' },
    { label: 'Fire extinguisher present', checked: false, category: 'safety' },
    { label: 'Communication device available', checked: false, category: 'safety' },
    { label: 'Journey route confirmed', checked: false, category: 'planning' },
    { label: 'Weather conditions checked', checked: false, category: 'planning' },
    { label: 'Fuel level adequate', checked: false, category: 'vehicle' },
    { label: 'Tire pressure checked', checked: false, category: 'vehicle' },
    { label: 'Emergency contact informed', checked: false, category: 'communication' },
  ]);

  useEffect(() => {
    if (!id) return;
    const loadData = async () => {
      const j = await getJourney(id);
      if (!j) { setLoading(false); return; }
      setJourney(j);
      const [p, c, v] = await Promise.all([
        getPassengersByJourney(id),
        getChecklistByJourney(id),
        j.vehicleId ? getVehicle(j.vehicleId) : null,
      ]);
      setPassengers(p);
      setChecklist(c);
      setVehicle(v);
      if (c) setChecklistItems(c.items);
      if (j.driverId) {
        const driver = await getUser(j.driverId);
        if (driver) setDriverName(driver.fullName);
      }
      setLoading(false);
    };
    loadData();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-maktoum-900 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!journey) {
    return (
      <div className="text-center py-20">
        <AlertTriangle size={48} className="mx-auto text-gray-300 mb-4" />
        <p className="text-gray-500">Journey not found</p>
        <button onClick={() => navigate('/journeys')} className="btn-primary mt-4">
          Back to Journeys
        </button>
      </div>
    );
  }

  const isDriver = userRole === 'driver' && userProfile?.uid === journey.driverId;
  const isManager = userRole === 'journey_manager';
  const isAdmin = userRole === 'admin' || userRole === 'system_admin';

  const canApprove = isManager && journey.status === 'pending_approval';
  const canDepart = isDriver && (journey.status === 'approved' || journey.status === 'auto_approved');
  const canArrive = isDriver && journey.status === 'in_progress';
  const canCancel = isDriver && ['pending_approval', 'approved', 'auto_approved'].includes(journey.status);

  const now = new Date();
  const departureTime = new Date(journey.plannedDeparture);
  const windowStart = new Date(departureTime.getTime() - 90 * 60000);
  const windowEnd = new Date(departureTime.getTime() + 90 * 60000);
  const departureAllowed = now >= windowStart && now <= windowEnd;

  const handleApprove = async () => {
    if (!journey || !userProfile) return;
    try {
      await updateJourney(journey.journeyId, { status: 'approved', updatedAt: new Date() });
      await createAuditLog({
        logId: '', userId: userProfile.uid, userEmail: userProfile.email, userName: userProfile.fullName,
        action: 'journey_approved', resource: 'journeys', resourceId: journey.journeyId,
        newValue: { status: 'approved' }, createdAt: new Date()
      } as any);
      toast.success('Journey approved');
      setShowApproveForm(false);
    } catch (err) {
      toast.error('Failed to approve');
    }
  };

  const handleReject = async () => {
    if (!journey || !userProfile || !rejectReason.trim()) return;
    try {
      await updateJourney(journey.journeyId, { status: 'rejected', rejectedReason: rejectReason, updatedAt: new Date() });
      await createNotification({
        notificationId: '', userId: journey.driverId, type: 'journey_rejected',
        title: 'Journey Rejected', body: `Journey ${journey.journeyNumber} has been rejected. Reason: ${rejectReason}`,
        relatedJourneyId: journey.journeyId, isRead: false, createdAt: new Date()
      } as any);
      toast.success('Journey rejected');
      setShowApproveForm(false);
    } catch (err) {
      toast.error('Failed to reject');
    }
  };

  const handleRequestChanges = async () => {
    if (!journey || !userProfile || !changesRequested.trim()) return;
    try {
      await updateJourney(journey.journeyId, { status: 'changes_requested', changesRequested, updatedAt: new Date() });
      toast.success('Changes requested');
      setShowApproveForm(false);
    } catch (err) {
      toast.error('Failed to request changes');
    }
  };

  const handleDepart = async () => {
    if (!journey || !userProfile) return;
    const allChecked = checklistItems.every((item) => item.checked);
    if (!allChecked) {
      toast.error('Please complete all checklist items before departure');
      return;
    }
    try {
      // Save checklist
      if (!checklist) {
        await createChecklist({
          checklistId: '', journeyId: journey.journeyId, driverId: userProfile.uid,
          items: checklistItems, createdAt: new Date()
        } as any);
      }

      navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        await updateJourney(journey.journeyId, {
          status: 'in_progress',
          actualDeparture: new Date(),
          gpsStart: { latitude, longitude, address: `${latitude}, ${longitude}` },
          deviceInfo: navigator.userAgent,
          departureNotes,
          updatedAt: new Date()
        });
        await createAlert({
          alertId: '', type: 'journey', priority: 'low',
          title: 'Journey Started',
          description: `Journey ${journey.journeyNumber} from ${journey.fromLocation} to ${journey.toLocation} has started.`,
          relatedJourneyId: journey.journeyId, isRead: false, createdAt: new Date()
        } as any);
        toast.success('Journey started! Safe travels.');
      }, () => {
        // Fallback if GPS not available
        updateJourney(journey.journeyId, {
          status: 'in_progress',
          actualDeparture: new Date(),
          departureNotes,
          updatedAt: new Date()
        }).then(() => {
          toast.success('Journey started!');
        });
      }, { enableHighAccuracy: true, timeout: 10000 });
    } catch (err) {
      toast.error('Failed to start journey');
    }
  };

  const handleArrive = async () => {
    if (!journey || !userProfile) return;
    try {
      const actualArrival = new Date();
      const expectedArrival = new Date(journey.expectedArrival);
      const diffMs = actualArrival.getTime() - expectedArrival.getTime();
      const isEarly = diffMs < -60000;
      const isLate = diffMs > 60000;

      let status: string;
      if (isEarly) {
        if (!arrivedEarlyReason.trim()) {
          toast.error('Please provide a reason for early arrival');
          return;
        }
        status = 'arrived_early';
      } else if (isLate) {
        if (!arrivalReason.trim()) {
          toast.error('Please provide a reason for late arrival');
          return;
        }
        status = 'arrived_late';
      } else {
        status = 'completed';
      }

      navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        await updateJourney(journey.journeyId, {
          status: status as any,
          actualArrival,
          gpsEnd: { latitude, longitude, address: `${latitude}, ${longitude}` },
          arrivalNotes: arrivalNotes,
          ...(isEarly ? { arrivalReason: arrivedEarlyReason } : {}),
          ...(isLate ? { arrivalReason } : {}),
          updatedAt: new Date()
        });
        toast.success(status === 'completed' ? 'Journey completed!' : `Arrived ${isEarly ? 'early' : 'late'}`);
      }, () => {
        updateJourney(journey.journeyId, {
          status: status as any,
          actualArrival,
          arrivalNotes,
          ...(isEarly ? { arrivalReason: arrivedEarlyReason } : {}),
          ...(isLate ? { arrivalReason } : {}),
          updatedAt: new Date()
        }).then(() => {
          toast.success(status === 'completed' ? 'Journey completed!' : `Arrived ${isEarly ? 'early' : 'late'}`);
        });
      });
    } catch (err) {
      toast.error('Failed to record arrival');
    }
  };

  const handleRevalidate = async () => {
    if (!journey || !userProfile) return;
    try {
      await updateJourney(journey.journeyId, {
        status: 'pending_approval',
        plannedDeparture: new Date(),
        updatedAt: new Date()
      });
      toast.success('Journey revalidated and sent for approval');
    } catch (err) {
      toast.error('Failed to revalidate');
    }
  };

  const handleApproveEarlyDeparture = async () => {
    if (!journey || !userProfile) return;
    try {
      await updateJourney(journey.journeyId, {
        earlyDepartureApproved: true,
        earlyDepartureApprovedBy: userProfile.uid,
        updatedAt: new Date()
      });
      toast.success('Early departure approved');
    } catch (err) {
      toast.error('Failed to approve early departure');
    }
  };

  const handleCancel = async () => {
    if (!confirm('Are you sure you want to cancel this journey?')) return;
    try {
      await updateJourney(journey.journeyId, { status: 'cancelled', updatedAt: new Date() });
      toast.success('Journey cancelled');
    } catch (err) {
      toast.error('Failed to cancel');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <button onClick={() => navigate('/journeys')} className="btn-ghost -ml-2">
        <ArrowLeft size={18} />
        Back to Journeys
      </button>

      {/* Header */}
      <div className="card">
        <div className="card-body">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-xl font-bold text-gray-900">{journey.journeyNumber}</h1>
                <span className={cn('badge', getStatusColor(journey.status))}>{getStatusLabel(journey.status)}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <MapPin size={14} />
                <span className="font-medium text-gray-700">{journey.fromLocation}</span>
                <ArrowLeft size={12} />
                <span className="font-medium text-gray-700">{journey.toLocation}</span>
              </div>
            </div>
            {journey.speedValidationResult && (
              <div className={cn(
                'px-4 py-2 rounded-xl text-center',
                journey.speedValidationResult.riskLevel === 'green' && 'bg-emerald-50',
                journey.speedValidationResult.riskLevel === 'yellow' && 'bg-yellow-50',
                journey.speedValidationResult.riskLevel === 'red' && 'bg-red-50',
              )}>
                <p className={cn(
                  'text-xs font-medium',
                  journey.speedValidationResult.riskLevel === 'green' && 'text-emerald-700',
                  journey.speedValidationResult.riskLevel === 'yellow' && 'text-yellow-700',
                  journey.speedValidationResult.riskLevel === 'red' && 'text-red-700',
                )}>
                  RISK LEVEL
                </p>
                <p className={cn(
                  'text-lg font-bold',
                  journey.speedValidationResult.riskLevel === 'green' && 'text-emerald-600',
                  journey.speedValidationResult.riskLevel === 'yellow' && 'text-yellow-600',
                  journey.speedValidationResult.riskLevel === 'red' && 'text-red-600',
                )}>
                  {journey.speedValidationResult.riskLevel.toUpperCase()}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Journey Details Grid */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="card">
          <div className="card-header"><h3 className="font-semibold text-sm flex items-center gap-2"><MapPin size={16} /> Route</h3></div>
          <div className="card-body space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">From</span><span className="font-medium">{journey.fromLocation}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">To</span><span className="font-medium">{journey.toLocation}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Distance</span><span className="font-medium">{journey.estimatedDistanceKm} KM</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Driver</span><span className="font-medium">{driverName || 'N/A'}</span></div>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><h3 className="font-semibold text-sm flex items-center gap-2"><Gauge size={16} /> Speed Validation</h3></div>
          <div className="card-body space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">Required Speed</span><span className="font-medium">{journey.speedValidationResult?.requiredSpeed || 0} KM/H</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Allowed Speed</span><span className="font-medium">{journey.speedValidationResult?.allowedSpeed || 0} KM/H</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Risk Level</span>
              <span className={cn(
                'font-medium',
                journey.speedValidationResult?.riskLevel === 'green' && 'text-emerald-600',
                journey.speedValidationResult?.riskLevel === 'yellow' && 'text-yellow-600',
                journey.speedValidationResult?.riskLevel === 'red' && 'text-red-600',
              )}>{journey.speedValidationResult?.riskLevel?.toUpperCase() || 'N/A'}</span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><h3 className="font-semibold text-sm flex items-center gap-2"><Clock size={16} /> Timing</h3></div>
          <div className="card-body space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">Planned Departure</span><span className="font-medium">{formatDateTime(journey.plannedDeparture)}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Planned Duration</span><span className="font-medium">{journey.plannedDuration} min</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Expected Arrival</span><span className="font-medium">{formatDateTime(journey.expectedArrival)}</span></div>
            {journey.actualDeparture && <div className="flex justify-between"><span className="text-gray-500">Actual Departure</span><span className="font-medium">{formatDateTime(journey.actualDeparture)}</span></div>}
            {journey.actualArrival && <div className="flex justify-between"><span className="text-gray-500">Actual Arrival</span><span className="font-medium">{formatDateTime(journey.actualArrival)}</span></div>}
          </div>
        </div>

        {vehicle && (
          <div className="card">
            <div className="card-header"><h3 className="font-semibold text-sm flex items-center gap-2"><Car size={16} /> Vehicle</h3></div>
            <div className="card-body space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Plate</span><span className="font-medium">{vehicle.plateNumber}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Model</span><span className="font-medium">{vehicle.make} {vehicle.model}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Max Speed</span><span className="font-medium">{vehicle.maxSpeed} KM/H</span></div>
            </div>
          </div>
        )}
      </div>

      {/* Passengers */}
      {passengers.length > 0 && (
        <div className="card">
          <div className="card-header"><h3 className="font-semibold text-sm flex items-center gap-2"><Users size={16} /> Passengers ({passengers.length})</h3></div>
          <div className="card-body p-0">
            <div className="divide-y divide-gray-100">
              {passengers.map((p) => (
                <div key={p.passengerId} className="px-6 py-3 flex items-center justify-between text-sm">
                  <span className="font-medium">{p.fullName}</span>
                  <span className="text-gray-500 text-xs">{p.type === 'internal' ? 'Internal' : 'Visitor'}{p.company ? ` - ${p.company}` : ''}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Checklist */}
      {canDepart && (
        <div className="card border-2 border-maktoum-200">
          <div className="card-header">
            <h3 className="font-semibold text-sm flex items-center gap-2"><Shield size={16} /> Pre-Departure Checklist</h3>
          </div>
          <div className="card-body space-y-3">
            {checklistItems.map((item, index) => (
              <label key={index} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => {
                    const updated = [...checklistItems];
                    updated[index] = { ...updated[index], checked: !updated[index].checked };
                    setChecklistItems(updated);
                  }}
                  className="w-4 h-4 rounded border-gray-300 text-maktoum-900 focus:ring-maktoum-500"
                />
                <span className={cn('text-sm', item.checked && 'line-through text-gray-400')}>{item.label}</span>
                <span className="ml-auto text-[10px] text-gray-400 capitalize">{item.category}</span>
              </label>
            ))}
            <div className="pt-2">
              <label className="label">Departure Notes (optional)</label>
              <textarea
                className="input-field"
                rows={2}
                value={departureNotes}
                onChange={(e) => setDepartureNotes(e.target.value)}
                placeholder="Any notes before departure..."
              />
            </div>
          </div>
        </div>
      )}

      {/* Early Arrival Form */}
      {canArrive && (
        <div className="card border-2 border-amber-200">
          <div className="card-header"><h3 className="font-semibold text-sm">Arrival Notes</h3></div>
          <div className="card-body space-y-3">
            <textarea
              className="input-field"
              rows={2}
              value={arrivalNotes}
              onChange={(e) => setArrivalNotes(e.target.value)}
              placeholder="Arrival notes..."
            />
            <div>
              <label className="label">If arriving early, please provide reason:</label>
              <textarea
                className="input-field"
                rows={2}
                value={arrivedEarlyReason}
                onChange={(e) => setArrivedEarlyReason(e.target.value)}
                placeholder="Reason for early arrival..."
              />
            </div>
            <div>
              <label className="label">If arriving late, please provide reason:</label>
              <textarea
                className="input-field"
                rows={2}
                value={arrivalReason}
                onChange={(e) => setArrivalReason(e.target.value)}
                placeholder="Reason for delay..."
              />
            </div>
          </div>
        </div>
      )}

      {/* Rejection / Changes Reason */}
      {journey.rejectedReason && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <XCircle size={18} className="text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-red-800 text-sm">Rejection Reason</p>
              <p className="text-red-600 text-sm mt-1">{journey.rejectedReason}</p>
            </div>
          </div>
        </div>
      )}

      {journey.changesRequested && (
        <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <Edit3 size={18} className="text-orange-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-orange-800 text-sm">Changes Requested</p>
              <p className="text-orange-600 text-sm mt-1">{journey.changesRequested}</p>
            </div>
          </div>
        </div>
      )}

      {/* Approval Form */}
      {canApprove && !showApproveForm && (
        <button onClick={() => setShowApproveForm(true)} className="btn-primary w-full">
          <Shield size={18} />
          Review & Approve
        </button>
      )}

      {canApprove && showApproveForm && (
        <div className="card border-2 border-maktoum-200 animate-fade-in">
          <div className="card-header"><h3 className="font-semibold">Review Journey</h3></div>
          <div className="card-body space-y-4">
            <div className="space-y-2">
              <button onClick={handleApprove} className="btn-success w-full">
                <CheckCircle2 size={18} />
                Approve Journey
              </button>
              <div>
                <label className="label">Request Changes</label>
                <textarea
                  className="input-field"
                  rows={2}
                  value={changesRequested}
                  onChange={(e) => setChangesRequested(e.target.value)}
                  placeholder="Describe what changes are needed..."
                />
                <button onClick={handleRequestChanges} className="btn-warning w-full mt-2" disabled={!changesRequested.trim()}>
                  <Edit3 size={18} />
                  Request Changes
                </button>
              </div>
              <div>
                <label className="label">Rejection Reason</label>
                <textarea
                  className="input-field"
                  rows={2}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Reason for rejection..."
                />
                <button onClick={handleReject} className="btn-danger w-full mt-2" disabled={!rejectReason.trim()}>
                  <XCircle size={18} />
                  Reject Journey
                </button>
              </div>
            </div>
            <button onClick={() => setShowApproveForm(false)} className="btn-ghost w-full">Cancel</button>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3">
        {canDepart && (
          <>
            {!departureAllowed && !journey.earlyDepartureApproved && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800 mb-2 w-full">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={16} />
                  <span>Departure window: {formatTime(windowStart)} - {formatTime(windowEnd)}. Contact your Journey Manager for early departure approval.</span>
                </div>
                {isManager && (
                  <button onClick={handleApproveEarlyDeparture} className="btn-warning btn-sm mt-2">
                    <CheckCircle2 size={14} />
                    Approve Early Departure
                  </button>
                )}
              </div>
            )}
            {(departureAllowed || journey.earlyDepartureApproved) && (
              <button onClick={handleDepart} className="btn-success btn-lg w-full sm:w-auto">
                <PlayCircle size={20} />
                Depart Now
              </button>
            )}
          </>
        )}

        {canArrive && (
          <button onClick={handleArrive} className="btn-primary btn-lg w-full sm:w-auto">
            <StopCircle size={20} />
            Mark Arrival
          </button>
        )}

        {journey.status === 'expired' && isDriver && (
          <button onClick={handleRevalidate} className="btn-warning w-full">
            <Send size={18} />
            Revalidate Journey
          </button>
        )}

        {canCancel && (
          <button onClick={handleCancel} className="btn-secondary w-full sm:w-auto">
            <XCircle size={18} />
            Cancel Journey
          </button>
        )}

        {isManager && ['approved', 'auto_approved', 'changes_requested'].includes(journey.status) && (
          <button onClick={() => setShowApproveForm(true)} className="btn-secondary w-full sm:w-auto">
            <Edit3 size={18} />
            Modify
          </button>
        )}
      </div>

      {/* GPS Info */}
      {(journey.gpsStart || journey.gpsEnd) && (
        <div className="card">
          <div className="card-header"><h3 className="font-semibold text-sm flex items-center gap-2"><MapPin size={16} /> Location Data</h3></div>
          <div className="card-body space-y-2 text-sm">
            {journey.gpsStart && (
              <div>
                <p className="text-gray-500 text-xs">Start Location</p>
                <p className="font-mono text-xs">Lat: {journey.gpsStart.latitude}, Lng: {journey.gpsStart.longitude}</p>
              </div>
            )}
            {journey.gpsEnd && (
              <div>
                <p className="text-gray-500 text-xs">End Location</p>
                <p className="font-mono text-xs">Lat: {journey.gpsEnd.latitude}, Lng: {journey.gpsEnd.longitude}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
