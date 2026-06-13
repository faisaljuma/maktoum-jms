import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getVehicle, updateVehicle, createAuditLog } from '@/lib/firestore';
import { useAuth } from '@/hooks/useAuth';
import { ArrowLeft, Car, AlertTriangle, Calendar, Gauge, CheckCircle2 } from 'lucide-react';
import { cn, formatDateTime, daysUntil, isExpired } from '@/lib/utils';
import toast from 'react-hot-toast';
import type { Vehicle } from '@/types';

export function VehicleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Partial<Vehicle>>({});

  useEffect(() => {
    if (!id) return;
    getVehicle(id).then((v) => {
      if (!v) return;
      setVehicle(v);
      setForm({
        maxSpeed: v.maxSpeed,
        registrationExpiry: v.registrationExpiry,
        insuranceExpiry: v.insuranceExpiry,
        rasExpiry: v.rasExpiry,
        serviceDueKm: v.serviceDueKm,
        status: v.status,
        assignedLocation: v.assignedLocation,
        department: v.department
      });
    });
  }, [id]);

  if (!vehicle) {
    return (
      <div className="text-center py-20">
        <Car size={48} className="mx-auto text-gray-300 mb-4" />
        <p className="text-gray-500">Vehicle not found</p>
        <button onClick={() => navigate('/vehicles')} className="btn-primary mt-4">Back to Vehicles</button>
      </div>
    );
  }

  const handleSave = async () => {
    if (!vehicle || !userProfile) return;
    try {
      await updateVehicle(vehicle.vehicleId, {
        ...form,
        updatedAt: new Date()
      });
      await createAuditLog({
        logId: '', userId: userProfile.uid, userEmail: userProfile.email, userName: userProfile.fullName,
        action: 'vehicle_updated', resource: 'vehicles', resourceId: vehicle.vehicleId,
        oldValue: { maxSpeed: vehicle.maxSpeed, status: vehicle.status },
        newValue: form, createdAt: new Date()
      } as any);
      toast.success('Vehicle updated');
      setEditing(false);
      setVehicle({ ...vehicle, ...form } as Vehicle);
    } catch (err) {
      toast.error('Failed to update vehicle');
    }
  };

  const regExpired = isExpired(vehicle.registrationExpiry);
  const insExpired = isExpired(vehicle.insuranceExpiry);
  const rasExpired = isExpired(vehicle.rasExpiry);

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <button onClick={() => navigate('/vehicles')} className="btn-ghost -ml-2">
        <ArrowLeft size={18} /> Back to Vehicles
      </button>

      <div className="card">
        <div className="card-body">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-xl font-bold text-gray-900">{vehicle.plateNumber}</h1>
                <span className={cn(
                  'badge',
                  vehicle.status === 'active' && 'badge-green',
                  vehicle.status === 'suspended' && 'badge-red',
                  vehicle.status === 'maintenance' && 'badge-yellow',
                  vehicle.status === 'retired' && 'badge-gray'
                )}>{vehicle.status}</span>
              </div>
              <p className="text-gray-600">{vehicle.make} {vehicle.model} ({vehicle.year || 'N/A'})</p>
              <p className="text-sm text-gray-500">{vehicle.type} · {vehicle.department}</p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold text-maktoum-900">{vehicle.maxSpeed}</p>
              <p className="text-xs text-gray-500">KM/H Max</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="card">
          <div className="card-header"><h3 className="font-semibold text-sm">Vehicle Info</h3></div>
          <div className="card-body space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">VIN</span><span className="font-mono text-xs">{vehicle.vin}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Location</span><span className="font-medium">{vehicle.assignedLocation}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Department</span><span className="font-medium">{vehicle.department}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Service Due</span><span className="font-medium">{vehicle.serviceDueKm?.toLocaleString()} KM</span></div>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><h3 className="font-semibold text-sm flex items-center gap-2"><Calendar size={14} /> Compliance</h3></div>
          <div className="card-body space-y-3 text-sm">
            <div className={cn('flex justify-between p-2 rounded-lg', regExpired && 'bg-red-50')}>
              <span className="text-gray-500">Registration</span>
              <span className={cn('font-medium', regExpired ? 'text-red-600' : 'text-emerald-600')}>
                {formatDateTime(vehicle.registrationExpiry)}
                {regExpired && ' (Expired)'}
              </span>
            </div>
            <div className={cn('flex justify-between p-2 rounded-lg', insExpired && 'bg-red-50')}>
              <span className="text-gray-500">Insurance</span>
              <span className={cn('font-medium', insExpired ? 'text-red-600' : 'text-emerald-600')}>
                {formatDateTime(vehicle.insuranceExpiry)}
                {insExpired && ' (Expired)'}
              </span>
            </div>
            <div className={cn('flex justify-between p-2 rounded-lg', rasExpired && 'bg-red-50')}>
              <span className="text-gray-500">RAS Sticker</span>
              <span className={cn('font-medium', rasExpired ? 'text-red-600' : 'text-emerald-600')}>
                {formatDateTime(vehicle.rasExpiry)}
                {rasExpired && ' (Expired)'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Form */}
      {editing ? (
        <div className="card">
          <div className="card-header"><h3 className="font-semibold">Edit Vehicle</h3></div>
          <div className="card-body space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Max Speed (KM/H)</label>
                <input type="number" className="input-field" value={form.maxSpeed || 0}
                  onChange={(e) => setForm({ ...form, maxSpeed: Number(e.target.value) })} />
              </div>
              <div>
                <label className="label">Status</label>
                <select className="input-field" value={form.status || 'active'}
                  onChange={(e) => setForm({ ...form, status: e.target.value as any })}>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="retired">Retired</option>
                </select>
              </div>
              <div>
                <label className="label">Registration Expiry</label>
                <input type="date" className="input-field"
                  value={form.registrationExpiry ? new Date(form.registrationExpiry).toISOString().split('T')[0] : ''}
                  onChange={(e) => setForm({ ...form, registrationExpiry: new Date(e.target.value) })} />
              </div>
              <div>
                <label className="label">Insurance Expiry</label>
                <input type="date" className="input-field"
                  value={form.insuranceExpiry ? new Date(form.insuranceExpiry).toISOString().split('T')[0] : ''}
                  onChange={(e) => setForm({ ...form, insuranceExpiry: new Date(e.target.value) })} />
              </div>
              <div>
                <label className="label">RAS Expiry</label>
                <input type="date" className="input-field"
                  value={form.rasExpiry ? new Date(form.rasExpiry).toISOString().split('T')[0] : ''}
                  onChange={(e) => setForm({ ...form, rasExpiry: new Date(e.target.value) })} />
              </div>
              <div>
                <label className="label">Service Due (KM)</label>
                <input type="number" className="input-field" value={form.serviceDueKm || 0}
                  onChange={(e) => setForm({ ...form, serviceDueKm: Number(e.target.value) })} />
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={handleSave} className="btn-primary"><CheckCircle2 size={18} /> Save Changes</button>
              <button onClick={() => setEditing(false)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </div>
      ) : (
        <button onClick={() => setEditing(true)} className="btn-primary w-full">Edit Vehicle</button>
      )}

      {/* Compliance Issues */}
      {(regExpired || insExpired || rasExpired) && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-red-800 text-sm">Compliance Issues</p>
              <ul className="text-sm text-red-600 mt-1 list-disc list-inside">
                {regExpired && <li>Registration has expired</li>}
                {insExpired && <li>Insurance has expired</li>}
                {rasExpired && <li>RAS sticker has expired</li>}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
