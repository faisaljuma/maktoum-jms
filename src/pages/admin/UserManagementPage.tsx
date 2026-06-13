import React, { useState, useEffect } from 'react';
import { getAllUsers, updateUser, createAuditLog, createUser } from '@/lib/firestore';
import { useAuth } from '@/hooks/useAuth';
import {
  Users,
  Search,
  Plus,
  Shield,
  Edit3,
  CheckCircle2,
  XCircle,
  UserPlus,
  Mail,
  Phone,
  BadgeCheck
} from 'lucide-react';
import { cn, formatDateTime, getRoleLabel } from '@/lib/utils';
import toast from 'react-hot-toast';
import type { AppUser, UserRole } from '@/types';

export function UserManagementPage() {
  const { userProfile } = useAuth();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [editingUser, setEditingUser] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<AppUser>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [newUser, setNewUser] = useState({
    employeeId: '',
    fullName: '',
    email: '',
    phone: '',
    role: 'driver' as UserRole,
    status: 'active' as 'active' | 'inactive'
  });

  useEffect(() => {
    getAllUsers().then(setUsers);
  }, []);

  const filtered = users.filter((u) => {
    const matchesSearch = 
      u.fullName.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.employeeId.toLowerCase().includes(search.toLowerCase());
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const handleEdit = (user: AppUser) => {
    setEditingUser(user.uid);
    setEditForm({
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      status: user.status
    });
  };

  const handleSave = async (uid: string) => {
    if (!userProfile) return;
    try {
      await updateUser(uid, editForm);
      await createAuditLog({
        logId: '', userId: userProfile.uid, userEmail: userProfile.email, userName: userProfile.fullName,
        action: 'user_updated', resource: 'users', resourceId: uid,
        oldValue: { ...users.find((u) => u.uid === uid) },
        newValue: editForm, createdAt: new Date()
      } as any);
      toast.success('User updated');
      setEditingUser(null);
    } catch (err) {
      toast.error('Failed to update user');
    }
  };

  const handleAddUser = async () => {
    if (!userProfile || !newUser.fullName || !newUser.email || !newUser.employeeId) {
      toast.error('Please fill in all required fields');
      return;
    }
    try {
      const uid = `pending_${Date.now()}`;
      await createUser({
        uid,
        employeeId: newUser.employeeId,
        fullName: newUser.fullName,
        email: newUser.email,
        phone: newUser.phone,
        role: newUser.role,
        status: newUser.status,
        createdAt: new Date(),
        updatedAt: new Date()
      } as AppUser);
      toast.success('User created successfully. They can log in after their Firebase Auth account is created.');
      setShowAddForm(false);
      setNewUser({ employeeId: '', fullName: '', email: '', phone: '', role: 'driver', status: 'active' });
    } catch (err) {
      toast.error('Failed to create user');
    }
  };

  const toggleStatus = async (user: AppUser) => {
    const newStatus = user.status === 'active' ? 'inactive' : 'active';
    try {
      await updateUser(user.uid, { status: newStatus });
      await createAuditLog({
        logId: '', userId: userProfile?.uid || '', userEmail: userProfile?.email || '', userName: userProfile?.fullName || '',
        action: `user_${newStatus === 'active' ? 'activated' : 'deactivated'}`, resource: 'users', resourceId: user.uid,
        newValue: { status: newStatus }, createdAt: new Date()
      } as any);
      toast.success(`User ${newStatus === 'active' ? 'activated' : 'deactivated'}`);
    } catch (err) {
      toast.error('Failed to update user status');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="text-gray-500 text-sm mt-1">Manage system users and roles</p>
        </div>
        <button onClick={() => setShowAddForm(true)} className="btn-primary">
          <UserPlus size={18} />
          Add User
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" className="input-field pl-10" placeholder="Search by name, email, or employee ID..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input-field min-w-[160px]" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="all">All Roles</option>
          <option value="driver">Driver</option>
          <option value="journey_manager">Journey Manager</option>
          <option value="admin">Admin</option>
          <option value="system_admin">System Admin</option>
        </select>
      </div>

      {/* Add User Modal */}
      {showAddForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowAddForm(false)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 animate-scale-in" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold text-lg mb-4 flex items-center gap-2"><UserPlus size={20} /> Add New User</h3>
            <div className="space-y-3">
              <div>
                <label className="label">Employee ID *</label>
                <input type="text" className="input-field" value={newUser.employeeId}
                  onChange={(e) => setNewUser({ ...newUser, employeeId: e.target.value })} />
              </div>
              <div>
                <label className="label">Full Name *</label>
                <input type="text" className="input-field" value={newUser.fullName}
                  onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} />
              </div>
              <div>
                <label className="label">Email *</label>
                <input type="email" className="input-field" value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
              </div>
              <div>
                <label className="label">Phone</label>
                <input type="tel" className="input-field" value={newUser.phone}
                  onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Role</label>
                  <select className="input-field" value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}>
                    <option value="driver">Driver</option>
                    <option value="journey_manager">Journey Manager</option>
                    <option value="admin">Admin</option>
                    <option value="system_admin">System Admin</option>
                  </select>
                </div>
                <div>
                  <label className="label">Status</label>
                  <select className="input-field" value={newUser.status}
                    onChange={(e) => setNewUser({ ...newUser, status: e.target.value as 'active' | 'inactive' })}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={handleAddUser} className="btn-primary flex-1"><CheckCircle2 size={18} /> Create User</button>
              <button onClick={() => setShowAddForm(false)} className="btn-secondary flex-1">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* User List */}
      <div className="card">
        <div className="card-body p-0">
          {filtered.length === 0 ? (
            <div className="empty-state py-12">
              <Users className="empty-state-icon" />
              <p className="empty-state-text">No users found</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filtered.map((user) => (
                <div key={user.uid} className="p-4">
                  {editingUser === user.uid ? (
                    <div className="space-y-3">
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="label">Name</label>
                          <input type="text" className="input-field" value={editForm.fullName || ''}
                            onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} />
                        </div>
                        <div>
                          <label className="label">Phone</label>
                          <input type="tel" className="input-field" value={editForm.phone || ''}
                            onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
                        </div>
                        <div>
                          <label className="label">Role</label>
                          <select className="input-field" value={editForm.role || 'driver'}
                            onChange={(e) => setEditForm({ ...editForm, role: e.target.value as UserRole })}>
                            <option value="driver">Driver</option>
                            <option value="journey_manager">Journey Manager</option>
                            <option value="admin">Admin</option>
                            <option value="system_admin">System Admin</option>
                          </select>
                        </div>
                        <div>
                          <label className="label">Status</label>
                          <select className="input-field" value={editForm.status || 'active'}
                            onChange={(e) => setEditForm({ ...editForm, status: e.target.value as 'active' | 'inactive' })}>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                          </select>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => handleSave(user.uid)} className="btn-primary btn-sm">
                          <CheckCircle2 size={16} /> Save
                        </button>
                        <button onClick={() => setEditingUser(null)} className="btn-secondary btn-sm">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-maktoum-100 flex items-center justify-center flex-shrink-0">
                        <span className="text-sm font-semibold text-maktoum-700">{user.fullName.charAt(0)}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 text-sm">{user.fullName}</p>
                        <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5">
                          <span className="flex items-center gap-1"><Mail size={10} />{user.email}</span>
                          {user.phone && <span className="flex items-center gap-1"><Phone size={10} />{user.phone}</span>}
                        </div>
                      </div>
                      <div className="text-right flex items-center gap-3">
                        <div className="text-right hidden sm:block">
                          <span className="text-xs text-gray-400 block">{user.employeeId}</span>
                          <span className={cn('badge text-[10px]', user.role === 'system_admin' && 'badge-blue', user.role === 'admin' && 'badge-yellow', user.role === 'journey_manager' && 'badge-green', user.role === 'driver' && 'badge-gray')}>
                            {getRoleLabel(user.role)}
                          </span>
                        </div>
                        <span className={cn('badge text-[10px]', user.status === 'active' ? 'badge-green' : 'badge-gray')}>
                          {user.status}
                        </span>
                        <div className="flex gap-1">
                          <button onClick={() => handleEdit(user)} className="btn-ghost btn-sm p-1.5">
                            <Edit3 size={14} />
                          </button>
                          <button onClick={() => toggleStatus(user)} className="btn-ghost btn-sm p-1.5">
                            {user.status === 'active' ? <XCircle size={14} className="text-red-400" /> : <CheckCircle2 size={14} className="text-emerald-400" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
