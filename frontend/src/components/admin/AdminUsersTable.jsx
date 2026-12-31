import React from 'react';
import { HAZARD_STATUSES, STATUS_LABEL_MAP } from '../../utils/constants';
import { formatRelativeDate } from '../../utils/formatters';

export function AdminUsersTable({ users }) {
  return (
    <div className="card mt-5 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Reports</th>
              <th className="px-4 py-3">Civic Points</th>
              <th className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-xs font-semibold uppercase ${
                      u.role === 'admin'
                        ? 'border-signal-100 bg-signal-50 text-signal-700'
                        : 'border-slate-200 bg-slate-100 text-slate-700'
                    }`}
                  >
                    {u.role}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-700">
                  {u.reportsCount ?? 0}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-700">
                  {u.civicPoints ?? 0}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {formatRelativeDate(u.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-500">
        Status workflow enforced on backend:{' '}
        {HAZARD_STATUSES.map((st) => STATUS_LABEL_MAP[st.value]).join(' · ')}
      </p>
    </div>
  );
}
