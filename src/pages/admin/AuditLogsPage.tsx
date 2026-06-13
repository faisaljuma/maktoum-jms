import React, { useState, useEffect } from 'react';
import { getAuditLogs } from '@/lib/firestore';
import { Shield, Search, Filter, ArrowRight } from 'lucide-react';
import { cn, formatDateTime } from '@/lib/utils';
import type { AuditLog } from '@/types';

export function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');

  useEffect(() => {
    getAuditLogs(200).then(setLogs);
  }, []);

  const filtered = logs.filter((log) => {
    const matchesSearch =
      log.userName.toLowerCase().includes(search.toLowerCase()) ||
      log.action.toLowerCase().includes(search.toLowerCase()) ||
      log.resource.toLowerCase().includes(search.toLowerCase());
    const matchesAction = actionFilter === 'all' || log.action === actionFilter;
    return matchesSearch && matchesAction;
  });

  const actions = [...new Set(logs.map((l) => l.action))];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Audit Logs</h1>
          <p className="text-gray-500 text-sm mt-1">Complete audit trail of all system actions</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" className="input-field pl-10" placeholder="Search by user, action, resource..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input-field min-w-[160px]" value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
          <option value="all">All Actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>
          ))}
        </select>
      </div>

      <div className="card">
        <div className="card-body p-0">
          {filtered.length === 0 ? (
            <div className="empty-state py-12">
              <Shield className="empty-state-icon" />
              <p className="empty-state-text">No audit logs found</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filtered.map((log) => (
                <div key={log.logId} className="p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-maktoum-100 flex items-center justify-center flex-shrink-0">
                      <Shield size={14} className="text-maktoum-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm text-gray-900">{log.userName}</span>
                        <span className="text-xs text-gray-500">{log.userEmail}</span>
                        <span className={cn(
                          'badge text-[10px]',
                          log.action.includes('created') && 'badge-green',
                          log.action.includes('approved') && 'badge-blue',
                          log.action.includes('rejected') && 'badge-red',
                          log.action.includes('updated') && 'badge-yellow',
                          log.action.includes('deleted') && 'badge-red',
                          log.action.includes('login') && 'badge-gray',
                        )}>
                          {log.action.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                        <span className="font-medium text-gray-600">{log.resource}</span>
                        {log.resourceId && <span className="font-mono text-[10px] text-gray-400">#{log.resourceId.slice(0, 8)}</span>}
                      </div>
                      {log.oldValue && log.newValue && (
                        <details className="mt-2">
                          <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-600">View changes</summary>
                          <div className="mt-2 p-3 bg-gray-50 rounded-lg text-xs font-mono space-y-1">
                            <p className="text-red-600">- {JSON.stringify(log.oldValue)}</p>
                            <p className="text-emerald-600">+ {JSON.stringify(log.newValue)}</p>
                          </div>
                        </details>
                      )}
                      <p className="text-[10px] text-gray-400 mt-1">{formatDateTime(log.createdAt)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
