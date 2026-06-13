import React, { useState, useEffect } from 'react';
import { getJourneyRules, updateJourneyRule, createAuditLog } from '@/lib/firestore';
import { useAuth } from '@/hooks/useAuth';
import { Settings, Save, AlertTriangle, Clock, Gauge, Route, Moon, Bell } from 'lucide-react';
import toast from 'react-hot-toast';
import type { JourneyRule } from '@/types';

const ruleIcons: Record<string, React.ReactNode> = {
  auto_approval_threshold: <Clock size={16} />,
  departure_window: <Clock size={16} />,
  arrival_overdue_threshold: <AlertTriangle size={16} />,
  max_speed: <Gauge size={16} />,
  night_journey_restriction: <Moon size={16} />,
  route_restrictions: <Route size={16} />,
  risk_threshold_green: <Gauge size={16} />,
  risk_threshold_yellow: <Gauge size={16} />,
};

export function SettingsPage() {
  const { userProfile } = useAuth();
  const [rules, setRules] = useState<JourneyRule[]>([]);
  const [editedRules, setEditedRules] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getJourneyRules().then((r) => {
      setRules(r);
      const vals: Record<string, string> = {};
      r.forEach((rule) => { vals[rule.key] = String(rule.value); });
      setEditedRules(vals);
    });
  }, []);

  const handleSave = async () => {
    if (!userProfile) return;
    setSaving(true);
    try {
      for (const rule of rules) {
        const newVal = editedRules[rule.key];
        if (newVal !== String(rule.value)) {
          await updateJourneyRule(rule.ruleId, {
            value: isNaN(Number(newVal)) ? newVal : Number(newVal),
            updatedBy: userProfile.uid,
            updatedAt: new Date()
          });
          await createAuditLog({
            logId: '', userId: userProfile.uid, userEmail: userProfile.email, userName: userProfile.fullName,
            action: 'rule_updated', resource: 'journey_rules', resourceId: rule.ruleId,
            oldValue: { [rule.key]: rule.value }, newValue: { [rule.key]: newVal }, createdAt: new Date()
          } as any);
        }
      }
      toast.success('Rules updated successfully');
    } catch (err) {
      toast.error('Failed to update rules');
    } finally {
      setSaving(false);
    }
  };

  // Default rules if none configured
  const displayRules = rules.length > 0 ? rules : [
    { ruleId: '1', key: 'auto_approval_threshold', value: 90, description: 'Minutes before departure for auto approval', updatedBy: '', updatedAt: new Date() },
    { ruleId: '2', key: 'departure_window', value: 90, description: 'Departure window in minutes before/after planned time', updatedBy: '', updatedAt: new Date() },
    { ruleId: '3', key: 'arrival_overdue_threshold', value: 60, description: 'Minutes after expected arrival before alert', updatedBy: '', updatedAt: new Date() },
    { ruleId: '4', key: 'max_speed', value: 100, description: 'Maximum allowed speed in KM/H', updatedBy: '', updatedAt: new Date() },
    { ruleId: '5', key: 'risk_threshold_green', value: 90, description: 'Percentage of max speed for green risk level', updatedBy: '', updatedAt: new Date() },
    { ruleId: '6', key: 'risk_threshold_yellow', value: 100, description: 'Percentage of max speed for yellow risk level', updatedBy: '', updatedAt: new Date() },
    { ruleId: '7', key: 'night_journey_restriction', value: 'false', description: 'Restrict journeys during night hours (22:00 - 05:00)', updatedBy: '', updatedAt: new Date() },
  ];

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">System Settings</h1>
          <p className="text-gray-500 text-sm mt-1">Configure journey rules and system parameters</p>
        </div>
        <button onClick={handleSave} className="btn-primary" disabled={saving}>
          {saving ? (
            <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving...</>
          ) : (
            <><Save size={18} /> Save Changes</>
          )}
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="font-semibold flex items-center gap-2"><Settings size={18} /> Journey Rules</h3>
        </div>
        <div className="card-body space-y-4">
          {displayRules.map((rule) => (
            <div key={rule.key} className="flex items-start gap-4 p-4 rounded-xl bg-gray-50">
              <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center flex-shrink-0 shadow-sm">
                {ruleIcons[rule.key] || <Settings size={16} className="text-gray-400" />}
              </div>
              <div className="flex-1 min-w-0">
                <label className="font-medium text-sm text-gray-900 capitalize block">
                  {rule.key.replace(/_/g, ' ')}
                </label>
                <p className="text-xs text-gray-500 mt-0.5">{rule.description}</p>
                <input
                  type="text"
                  className="input-field mt-2"
                  value={editedRules[rule.key] || ''}
                  onChange={(e) => setEditedRules({ ...editedRules, [rule.key]: e.target.value })}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="font-semibold text-sm flex items-center gap-2"><AlertTriangle size={16} className="text-yellow-500" /> Important Notes</h3>
        </div>
        <div className="card-body text-sm text-gray-600 space-y-2">
          <p>• Changes to journey rules take effect immediately for new journey requests.</p>
          <p>• The auto-approval threshold determines how many minutes before departure a journey can be automatically approved.</p>
          <p>• The departure window controls how early or late a driver can depart relative to planned time.</p>
          <p>• Speed thresholds are calculated as percentages of the maximum allowed speed per vehicle.</p>
          <p>• Night journey restrictions apply to journeys with departure or arrival between 22:00 and 05:00.</p>
        </div>
      </div>
    </div>
  );
}
