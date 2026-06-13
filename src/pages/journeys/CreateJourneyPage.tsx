import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import {
  getAvailableVehicles,
  createJourney,
  addPassenger,
  getUsersByRole,
  getJourneyRules,
  createAuditLog
} from '@/lib/firestore';
import {
  ArrowLeft,
  MapPin,
  Car,
  Users,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Shield,
  Search,
  Plus,
  Trash2,
  Navigation
} from 'lucide-react';
import { cn, generateJourneyNumber, calculateSpeed, calculateRiskLevel, formatDateTime } from '@/lib/utils';
import toast from 'react-hot-toast';
import type { Vehicle, Passenger, JourneyRule } from '@/types';

interface FormStep {
  id: number;
  label: string;
  icon: React.ReactNode;
}

const steps: FormStep[] = [
  { id: 1, label: 'Journey Details', icon: <MapPin size={18} /> },
  { id: 2, label: 'Vehicle', icon: <Car size={18} /> },
  { id: 3, label: 'Passengers', icon: <Users size={18} /> },
  { id: 4, label: 'Timing', icon: <Clock size={18} /> }
];

const locations = ['Nimr', 'Marmul', 'Amal', 'Rima', 'Safah', 'Qarn Alam', 'Bahja', 'Rabab', 'Harweel', 'Mabrouk', 'Muscat', 'Sohar', 'Salalah', 'Nizwa', 'Sur'];

export function CreateJourneyPage() {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [rules, setRules] = useState<JourneyRule[]>([]);
  const [maxSpeed, setMaxSpeed] = useState(100);

  // Form data
  const [fromLocation, setFromLocation] = useState('');
  const [toLocation, setToLocation] = useState('');
  const [purpose, setPurpose] = useState('');
  const [distance, setDistance] = useState<number>(100);
  const [selectedVehicle, setSelectedVehicle] = useState<string>('');
  const [vehicleError, setVehicleError] = useState('');
  const [plannedDeparture, setPlannedDeparture] = useState('');
  const [plannedDuration, setPlannedDuration] = useState<number>(60);
  const [passengers, setPassengers] = useState<Passenger[]>([]);
  const [passengerName, setPassengerName] = useState('');
  const [passengerCompany, setPassengerCompany] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Speed validation
  const requiredSpeed = calculateSpeed(distance, plannedDuration);
  const riskLevel = calculateRiskLevel(requiredSpeed, maxSpeed);
  const isBlocked = riskLevel === 'red';

  useEffect(() => {
    getAvailableVehicles().then(setVehicles);
    getJourneyRules().then((r) => {
      setRules(r);
      const speedRule = r.find((rule) => rule.key === 'max_speed');
      if (speedRule) setMaxSpeed(Number(speedRule.value));
    });
  }, []);

  const validateVehicle = (vehicleId: string): string | null => {
    const vehicle = vehicles.find((v) => v.vehicleId === vehicleId);
    if (!vehicle) return 'Vehicle not found';
    if (vehicle.status !== 'active') return 'Vehicle is not active';
    if (new Date(vehicle.registrationExpiry) < new Date()) return 'Vehicle registration has expired';
    if (new Date(vehicle.insuranceExpiry) < new Date()) return 'Vehicle insurance has expired';
    if (new Date(vehicle.rasExpiry) < new Date()) return 'Vehicle RAS sticker has expired';
    if (vehicle.serviceDueDate && new Date(vehicle.serviceDueDate) < new Date()) return 'Vehicle service is overdue';
    return null;
  };

  const handleVehicleSelect = (vehicleId: string) => {
    const error = validateVehicle(vehicleId);
    if (error) {
      setVehicleError(error);
      setSelectedVehicle('');
    } else {
      setVehicleError('');
      setSelectedVehicle(vehicleId);
    }
  };

  const addPassengerInternal = () => {
    if (!passengerName.trim()) return;
    const newPassenger: Passenger = {
      passengerId: `p_${Date.now()}`,
      journeyId: '',
      type: 'visitor',
      fullName: passengerName.trim(),
      company: passengerCompany.trim(),
      phone: passengerPhone.trim()
    };
    setPassengers([...passengers, newPassenger]);
    setPassengerName('');
    setPassengerCompany('');
    setPassengerPhone('');
  };

  const removePassenger = (index: number) => {
    setPassengers(passengers.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!userProfile?.uid || isBlocked) return;
    setIsSubmitting(true);

    try {
      const departureTime = new Date(plannedDeparture);
      const expectedArrival = new Date(departureTime.getTime() + plannedDuration * 60000);

      const now = new Date();
      const diffMinutes = (departureTime.getTime() - now.getTime()) / 60000;
      const autoApprovalRule = rules.find((r) => r.key === 'auto_approval_threshold');
      const threshold = autoApprovalRule ? Number(autoApprovalRule.value) : 90;
      const isAutoApprove = diffMinutes >= threshold;

      const journeyManagers = await getUsersByRole('journey_manager');
      const managerId = journeyManagers.length > 0 ? journeyManagers[0].uid : undefined;

      const journey = {
        journeyId: '',
        journeyNumber: generateJourneyNumber(),
        driverId: userProfile.uid,
        managerId,
        vehicleId: selectedVehicle,
        fromLocation,
        toLocation,
        estimatedDistanceKm: distance,
        plannedDeparture: departureTime,
        plannedDuration,
        expectedArrival,
        speedValidationResult: {
          requiredSpeed,
          allowedSpeed: maxSpeed,
          riskLevel
        },
        status: isAutoApprove ? 'auto_approved' : 'pending_approval',
        createdAt: now,
        updatedAt: now
      } as any;

      const journeyId = await createJourney(journey);

      // Add passengers
      for (const p of passengers) {
        await addPassenger({ ...p, journeyId });
      }

      // Audit log
      await createAuditLog({
        logId: '',
        userId: userProfile.uid,
        userEmail: userProfile.email,
        userName: userProfile.fullName,
        action: 'journey_created',
        resource: 'journeys',
        resourceId: journeyId,
        newValue: { journeyNumber: journey.journeyNumber, status: journey.status },
        createdAt: now
      } as any);

      toast.success(isAutoApprove ? 'Journey auto-approved!' : 'Journey submitted for approval');
      navigate(`/journeys/${journeyId}`);
    } catch (err) {
      toast.error('Failed to create journey. Please try again.');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const canProceed = () => {
    switch (currentStep) {
      case 1: return fromLocation && toLocation && fromLocation !== toLocation && distance > 0;
      case 2: return selectedVehicle && !vehicleError;
      case 3: return true;
      case 4: return plannedDeparture && plannedDuration > 0;
      default: return false;
    }
  };

  const expectedArrivalTime = plannedDeparture && plannedDuration > 0
    ? new Date(new Date(plannedDeparture).getTime() + plannedDuration * 60000)
    : null;

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <button onClick={() => navigate('/journeys')} className="btn-ghost -ml-2">
        <ArrowLeft size={18} />
        Back to Journeys
      </button>

      {/* Header */}
      <div>
        <h1 className="page-title">Create New Journey</h1>
        <p className="text-gray-500 text-sm mt-1">Fill in the details below to plan your journey</p>
      </div>

      {/* Progress Steps */}
      <div className="flex items-center justify-between px-2">
        {steps.map((step) => (
          <div key={step.id} className="flex items-center gap-2">
            <div className={cn(
              'w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium transition-colors',
              currentStep === step.id && 'bg-maktoum-900 text-white',
              currentStep > step.id && 'bg-emerald-100 text-emerald-700',
              currentStep < step.id && 'bg-gray-100 text-gray-400'
            )}>
              {currentStep > step.id ? <CheckCircle2 size={16} /> : step.id}
            </div>
            <span className={cn(
              'text-xs font-medium hidden sm:inline',
              currentStep === step.id && 'text-maktoum-900',
              currentStep > step.id && 'text-emerald-700',
              currentStep < step.id && 'text-gray-400'
            )}>
              {step.label}
            </span>
          </div>
        ))}
      </div>

      {/* Step 1: Journey Details */}
      {currentStep === 1 && (
        <div className="card animate-fade-in">
          <div className="card-header"><h3 className="font-semibold">Journey Details</h3></div>
          <div className="card-body space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">From Location</label>
                <select className="input-field" value={fromLocation} onChange={(e) => setFromLocation(e.target.value)}>
                  <option value="">Select origin</option>
                  {locations.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="label">To Location</label>
                <select className="input-field" value={toLocation} onChange={(e) => setToLocation(e.target.value)}>
                  <option value="">Select destination</option>
                  {locations.filter((l) => l !== fromLocation).map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="label">Journey Purpose</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. Site inspection, Crew transfer..."
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Estimated Distance (KM)</label>
              <input
                type="number"
                className="input-field"
                min={1}
                value={distance}
                onChange={(e) => setDistance(Number(e.target.value))}
              />
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Vehicle Selection */}
      {currentStep === 2 && (
        <div className="card animate-fade-in">
          <div className="card-header"><h3 className="font-semibold">Select Vehicle</h3></div>
          <div className="card-body space-y-3">
            {vehicleError && (
              <div className="bg-red-50 text-red-700 text-sm rounded-lg px-4 py-3 border border-red-200 flex items-center gap-2">
                <AlertTriangle size={16} />
                {vehicleError}
              </div>
            )}
            {vehicles.length === 0 ? (
              <div className="empty-state py-6">
                <Car className="empty-state-icon" />
                <p className="empty-state-text">No vehicles available</p>
              </div>
            ) : (
              vehicles.map((v) => (
                <label
                  key={v.vehicleId}
                  className={cn(
                    'flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all',
                    selectedVehicle === v.vehicleId
                      ? 'border-maktoum-500 bg-maktoum-50'
                      : 'border-gray-200 hover:border-gray-300'
                  )}
                >
                  <input
                    type="radio"
                    name="vehicle"
                    value={v.vehicleId}
                    checked={selectedVehicle === v.vehicleId}
                    onChange={() => handleVehicleSelect(v.vehicleId)}
                    className="sr-only"
                  />
                  <div className={cn(
                    'w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0',
                    selectedVehicle === v.vehicleId ? 'border-maktoum-500' : 'border-gray-300'
                  )}>
                    {selectedVehicle === v.vehicleId && <div className="w-2.5 h-2.5 rounded-full bg-maktoum-500" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900">{v.plateNumber} - {v.make} {v.model}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Max Speed: {v.maxSpeed} KM/H | Type: {v.type}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-[10px] text-gray-400">
                      <span>Reg: {formatDateTime(v.registrationExpiry)}</span>
                      <span>Ins: {formatDateTime(v.insuranceExpiry)}</span>
                    </div>
                  </div>
                </label>
              ))
            )}
          </div>
        </div>
      )}

      {/* Step 3: Passengers */}
      {currentStep === 3 && (
        <div className="card animate-fade-in">
          <div className="card-header"><h3 className="font-semibold">Passengers</h3></div>
          <div className="card-body space-y-4">
            <div className="flex gap-2">
              <input
                type="text"
                className="input-field flex-1"
                placeholder="Full Name"
                value={passengerName}
                onChange={(e) => setPassengerName(e.target.value)}
              />
              <button
                type="button"
                onClick={addPassengerInternal}
                className="btn-primary btn-sm"
                disabled={!passengerName.trim()}
              >
                <Plus size={16} />
                Add
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                className="input-field"
                placeholder="Company (optional)"
                value={passengerCompany}
                onChange={(e) => setPassengerCompany(e.target.value)}
              />
              <input
                type="tel"
                className="input-field"
                placeholder="Phone (optional)"
                value={passengerPhone}
                onChange={(e) => setPassengerPhone(e.target.value)}
              />
            </div>

            {passengers.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700">{passengers.length} passenger(s)</p>
                {passengers.map((p, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="text-sm font-medium">{p.fullName}</p>
                      {(p.company || p.phone) && (
                        <p className="text-xs text-gray-500">{[p.company, p.phone].filter(Boolean).join(' · ')}</p>
                      )}
                    </div>
                    <button onClick={() => removePassenger(i)} className="text-gray-400 hover:text-red-500 transition-colors">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {passengers.length === 0 && (
              <p className="text-xs text-gray-400 text-center py-4">
                No passengers added. You can add passengers or skip this step.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Step 4: Timing */}
      {currentStep === 4 && (
        <div className="space-y-4 animate-fade-in">
          <div className="card">
            <div className="card-header"><h3 className="font-semibold">Journey Timing</h3></div>
            <div className="card-body space-y-4">
              <div>
                <label className="label">Planned Departure Date & Time</label>
                <input
                  type="datetime-local"
                  className="input-field"
                  value={plannedDeparture}
                  onChange={(e) => setPlannedDeparture(e.target.value)}
                  min={new Date().toISOString().slice(0, 16)}
                />
              </div>
              <div>
                <label className="label">Planned Journey Duration (minutes)</label>
                <input
                  type="number"
                  className="input-field"
                  min={1}
                  value={plannedDuration}
                  onChange={(e) => setPlannedDuration(Number(e.target.value))}
                />
              </div>
              {expectedArrivalTime && (
                <div className="bg-blue-50 rounded-lg px-4 py-3 text-sm text-blue-800">
                  <span className="font-medium">Expected Arrival:</span>{' '}
                  {expectedArrivalTime.toLocaleString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Speed Validation Card */}
          <div className={cn(
            'speed-card',
            riskLevel === 'green' && 'speed-card-green',
            riskLevel === 'yellow' && 'speed-card-yellow',
            riskLevel === 'red' && 'speed-card-red'
          )}>
            <div className="flex items-center gap-2 mb-3">
              <Navigation size={18} className={cn(
                riskLevel === 'green' && 'text-emerald-600',
                riskLevel === 'yellow' && 'text-yellow-600',
                riskLevel === 'red' && 'text-red-600'
              )} />
              <span className="font-semibold text-sm">Speed Validation</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-gray-500">Distance</span>
                <p className="font-medium">{distance} KM</p>
              </div>
              <div>
                <span className="text-gray-500">Duration</span>
                <p className="font-medium">{plannedDuration} min</p>
              </div>
              <div>
                <span className="text-gray-500">Required Speed</span>
                <p className="font-medium">{requiredSpeed} KM/H</p>
              </div>
              <div>
                <span className="text-gray-500">Allowed Speed</span>
                <p className="font-medium">{maxSpeed} KM/H</p>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-inherit">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Risk Level</span>
                <span className={cn(
                  'font-bold text-sm',
                  riskLevel === 'green' && 'text-emerald-600',
                  riskLevel === 'yellow' && 'text-yellow-600',
                  riskLevel === 'red' && 'text-red-600'
                )}>
                  {riskLevel.toUpperCase()}
                </span>
              </div>
            </div>
            {isBlocked && (
              <div className="mt-3 flex items-start gap-2 text-sm text-red-700 bg-red-100 rounded-lg px-3 py-2">
                <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
                <p>The planned journey duration requires an average speed higher than the company allowed limit.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
          className="btn-secondary"
          disabled={currentStep === 1}
        >
          Previous
        </button>
        {currentStep < 4 ? (
          <button
            onClick={() => setCurrentStep(currentStep + 1)}
            className="btn-primary"
            disabled={!canProceed()}
          >
            Next
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            className={cn('btn-primary', isBlocked && 'opacity-50 cursor-not-allowed')}
            disabled={isBlocked || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <Shield size={18} />
                Submit Journey
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
