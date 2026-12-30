import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  Legend
} from 'recharts';
import { CATEGORY_LABEL_MAP, STATUS_LABEL_MAP } from '../../utils/constants';
import { PRIORITY_STYLE } from '../../utils/priority';

const STATUS_BAR_COLOR = '#0f172a';
const CATEGORY_BAR_COLOR = '#ea580c';

export function AdminCharts({ charts }) {
  if (!charts) return null;

  const categoryData = (charts.byCategory || []).map((item) => ({
    name: CATEGORY_LABEL_MAP[item.category] || item.category,
    count: item.count
  }));

  const statusData = (charts.byStatus || []).map((item) => ({
    name: STATUS_LABEL_MAP[item.status] || item.status,
    count: item.count
  }));

  const priorityData = (charts.byPriority || []).filter((p) => p.count > 0);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="card p-5 lg:col-span-2">
        <h2 className="text-sm font-bold text-slate-900">Reports by Category</h2>
        <p className="text-xs text-slate-500">Live counts grouped from MongoDB</p>
        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData} margin={{ top: 8, right: 12, left: -16, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#475569' }}
                angle={-20}
                textAnchor="end"
                interval={0}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
              <Tooltip
                contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }}
              />
              <Bar dataKey="count" fill={CATEGORY_BAR_COLOR} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="text-sm font-bold text-slate-900">Priority Distribution</h2>
        <p className="text-xs text-slate-500">Scored bands across all reports</p>
        <div className="mt-4 h-64">
          {priorityData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              No reports yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={priorityData}
                  dataKey="count"
                  nameKey="band"
                  cx="50%"
                  cy="45%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {priorityData.map((entry) => (
                    <Cell
                      key={entry.band}
                      fill={PRIORITY_STYLE[entry.band]?.hex || '#64748b'}
                    />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="card p-5 lg:col-span-3">
        <h2 className="text-sm font-bold text-slate-900">Lifecycle Status Overview</h2>
        <p className="text-xs text-slate-500">Distribution across verification and resolution stages</p>
        <div className="mt-4 h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={statusData} margin={{ top: 8, right: 12, left: -16, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
              <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              <Bar dataKey="count" fill={STATUS_BAR_COLOR} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
