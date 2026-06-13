import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import {
  LayoutDashboard,
  MapPin,
  Car,
  Bell,
  Users,
  Settings,
  FileText,
  AlertTriangle,
  LogOut,
  Menu,
  X,
  Shield
} from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types';

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  roles: UserRole[];
}

const navItems: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard size={20} />, roles: ['driver', 'journey_manager', 'admin', 'system_admin'] },
  { label: 'Journeys', path: '/journeys', icon: <MapPin size={20} />, roles: ['driver', 'journey_manager', 'admin', 'system_admin'] },
  { label: 'Vehicles', path: '/vehicles', icon: <Car size={20} />, roles: ['journey_manager', 'admin', 'system_admin'] },
  { label: 'Alerts', path: '/alerts', icon: <AlertTriangle size={20} />, roles: ['journey_manager', 'admin', 'system_admin'] },
  { label: 'Reports', path: '/reports', icon: <FileText size={20} />, roles: ['journey_manager', 'admin', 'system_admin'] },
  { label: 'Users', path: '/admin/users', icon: <Users size={20} />, roles: ['admin', 'system_admin'] },
  { label: 'Settings', path: '/admin/settings', icon: <Settings size={20} />, roles: ['system_admin'] },
  { label: 'Audit Logs', path: '/admin/audit', icon: <Shield size={20} />, roles: ['system_admin'] },
  { label: 'Notifications', path: '/notifications', icon: <Bell size={20} />, roles: ['driver', 'journey_manager', 'admin', 'system_admin'] },
];

export function AppLayout() {
  const { userProfile, signOut, userRole } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const visibleItems = navItems.filter(
    (item) => userRole && item.roles.includes(userRole as UserRole)
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar - Desktop */}
      <aside className="sidebar">
        <div className="p-4 border-b border-maktoum-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-oil-500 rounded-lg flex items-center justify-center flex-shrink-0">
              <span className="text-white font-bold text-lg">M</span>
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">MAKTOOM</p>
              <p className="text-[10px] text-maktoum-400 truncate">Journey Management</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1 scrollbar-hide">
          {visibleItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn('sidebar-link', isActive && 'active')
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-maktoum-800">
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="w-8 h-8 bg-maktoum-700 rounded-full flex items-center justify-center text-xs font-medium text-white">
              {userProfile?.fullName?.charAt(0) || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-white truncate">{userProfile?.fullName}</p>
              <p className="text-[10px] text-maktoum-400 capitalize truncate">{userProfile?.role?.replace('_', ' ')}</p>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-400 hover:text-white hover:bg-maktoum-800 rounded-lg transition-colors"
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 bg-maktoum-900 text-white z-50 px-4 py-3 flex items-center justify-between">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-1 hover:bg-maktoum-800 rounded-lg transition-colors"
        >
          {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-oil-500 rounded-md flex items-center justify-center">
            <span className="text-white font-bold text-xs">M</span>
          </div>
          <span className="font-semibold text-sm">MAKTOOM JMS</span>
        </div>
        <button
          onClick={() => navigate('/notifications')}
          className="p-1 hover:bg-maktoum-800 rounded-lg transition-colors relative"
        >
          <Bell size={20} />
        </button>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Mobile Sidebar Drawer */}
      <div
        className={cn(
          'md:hidden fixed top-0 left-0 bottom-0 w-72 bg-maktoum-900 text-white z-50 transform transition-transform duration-300',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="p-4 border-b border-maktoum-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-oil-500 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">M</span>
            </div>
            <div>
              <p className="font-semibold text-sm">MAKTOOM</p>
              <p className="text-[10px] text-maktoum-400">Journey Management</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="p-1 hover:bg-maktoum-800 rounded-lg">
            <X size={20} />
          </button>
        </div>
        <nav className="p-3 space-y-1 overflow-y-auto" style={{ height: 'calc(100% - 180px)' }}>
          {visibleItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                cn('sidebar-link', isActive && 'active')
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-maktoum-800 absolute bottom-0 left-0 right-0 bg-maktoum-900">
          <button
            onClick={handleSignOut}
            className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-400 hover:text-white hover:bg-maktoum-800 rounded-lg transition-colors"
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="mobile-nav">
        {visibleItems.slice(0, 5).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              cn('mobile-nav-item', isActive && 'active')
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Main Content */}
      <main className="md:ml-64 pt-14 md:pt-0">
        <div className="page-container">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
