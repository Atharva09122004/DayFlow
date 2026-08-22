import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, AreaChart, Area } from 'recharts';
import { BarChart3, TrendingUp } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import mockDb from '@/lib/mockData';
import { subscribe } from '@/lib/mockData';
import { monthName, formatCurrency } from '@/lib/utils';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#a855f7', '#3b82f6'];

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; name: string }>; label?: string }) => {
  if (active && payload && payload.length) {
    return (
      <div className="glass border border-surface rounded-xl px-3 py-2 shadow-card text-sm">
        <p className="text-muted-c mb-1">{label}</p>
        {payload.map((p, i) => (
          <p key={i} className="text-primary-c font-medium">{p.name}: <span style={{ color: COLORS[i] }}>{typeof p.value === 'number' && p.value > 100 ? formatCurrency(p.value) : `${p.value}${p.name === 'Attendance %' ? '%' : ''}`}</span></p>
        ))}
      </div>
    );
  }
  return null;
};

export default function AnalyticsPage() {
  const { session } = useAuth();
  const [, forceUpdate] = useState(0);

  useEffect(() => subscribe(() => forceUpdate(n => n + 1)), []);

  if (!session || session.profile.role !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <BarChart3 className="w-12 h-12 text-muted-c mb-4" />
        <p className="text-secondary-c">Analytics is for admins only.</p>
      </div>
    );
  }

  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const attendanceStats = mockDb.getAttendanceStats(month, year);
  const headcountStats = mockDb.getDepartmentHeadcount();
  const timeOffStats = mockDb.getTimeOffStats();
  const profiles = mockDb.getProfiles();
  const payrolls = mockDb.getPayrollRecords();
  const thisMonthPayroll = payrolls.filter(r => r.month === month && r.year === year);
  const totalPayrollExpense = thisMonthPayroll.reduce((s, r) => s + r.net_pay, 0);
  const avgAttendance = attendanceStats.length > 0
    ? Math.round(attendanceStats.reduce((s, a) => s + a.attendance_pct, 0) / attendanceStats.length)
    : 0;

  // Monthly payroll trend (last 6 months)
  const payrollTrend = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(year, month - 1 - i, 1);
    const m = d.getMonth() + 1;
    const y = d.getFullYear();
    const total = payrolls.filter(r => r.month === m && r.year === y).reduce((s, r) => s + r.net_pay, 0);
    return { month: monthName(m).slice(0, 3), total };
  }).reverse();

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-display font-bold text-primary-c">Analytics</h1>
        <p className="text-sm text-secondary-c">{monthName(month)} {year} · Company Overview</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Employees', value: profiles.length, color: 'text-brand-400', icon: '👥' },
          { label: 'Avg Attendance', value: `${avgAttendance}%`, color: 'text-emerald-400', icon: '✅' },
          { label: 'Pending Leaves', value: mockDb.getTimeOffRequests().filter(r => r.status === 'pending').length, color: 'text-amber-400', icon: '📋' },
          { label: 'Payroll This Month', value: totalPayrollExpense > 0 ? formatCurrency(totalPayrollExpense) : '—', color: 'text-purple-400', icon: '💰' },
        ].map(s => (
          <div key={s.label} className="stat-card flex flex-col gap-1">
            <div className="text-2xl">{s.icon}</div>
            <div className={`text-xl font-display font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-muted-c">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Charts grid */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Attendance % Bar Chart */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-brand-400" />
            <h2 className="text-sm font-semibold text-primary-c">Attendance Rate — {monthName(month)}</h2>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={attendanceStats} margin={{ top: 0, right: 0, left: -30, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="name" tick={{ fill: '#6b6888', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fill: '#6b6888', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="attendance_pct" name="Attendance %" fill="#6366f1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Time Off Distribution Pie */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-primary-c mb-4">Time Off Usage by Type</h2>
          {timeOffStats.every(s => s.value === 0) ? (
            <div className="h-[220px] flex items-center justify-center">
              <p className="text-sm text-muted-c">No approved leaves yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={timeOffStats}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {timeOffStats.map((_, i) => (
                    <Cell key={i} fill={COLORS[i]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => `${v ?? 0} days`} />
                <Legend
                  formatter={(value) => <span className="text-xs text-secondary-c capitalize">{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Headcount by Department Bar */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-primary-c mb-4">Headcount by Department</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={headcountStats} layout="vertical" margin={{ top: 0, right: 20, left: 20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#6b6888', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fill: '#6b6888', fontSize: 11 }} axisLine={false} tickLine={false} width={90} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" name="Employees" fill="#10b981" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Payroll Trend Area Chart */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-primary-c mb-4">Payroll Trend (Last 6 Months)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={payrollTrend} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="payrollGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="month" tick={{ fill: '#6b6888', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#6b6888', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="total" name="Payroll" stroke="#6366f1" fill="url(#payrollGrad)" strokeWidth={2} dot={{ fill: '#6366f1', strokeWidth: 0, r: 4 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
