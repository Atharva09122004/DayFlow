import { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Search, X, LogIn, LogOut } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  getTodayAttendance, checkIn, checkOut,
  getAllAttendanceForDate, getProfiles, getEmployeeStatusToday, getAttendance,
} from '@/lib/db';
import { formatTime, formatHours, monthName } from '@/lib/utils';
import { showToast } from '@/components/ui/Toast';
import type { Attendance, Profile, EmployeeStatusToday } from '@/types/database';

function CheckInOutButton({ profileId, onRefresh }: { profileId: string; onRefresh: () => void }) {
  const [loading, setLoading] = useState(false);
  const [todayAtt, setTodayAtt] = useState<Attendance | null>(null);

  const load = useCallback(async () => {
    const att = await getTodayAttendance(profileId);
    setTodayAtt(att);
  }, [profileId]);

  useEffect(() => { load(); }, [load]);

  async function handleCheckIn() {
    setLoading(true);
    try {
      await checkIn(profileId);
      showToast('Checked in successfully!', 'success');
      await load();
      onRefresh();
    } catch (e: any) {
      showToast(e.message ?? 'Check-in failed', 'error');
    } finally { setLoading(false); }
  }

  async function handleCheckOut() {
    setLoading(true);
    try {
      await checkOut(profileId);
      showToast('Checked out successfully!', 'success');
      await load();
      onRefresh();
    } catch (e: any) {
      showToast(e.message ?? 'Check-out failed', 'error');
    } finally { setLoading(false); }
  }

  if (!todayAtt?.check_in) {
    return (
      <button id="check-in-btn" onClick={handleCheckIn} disabled={loading} className="btn-success btn-lg">
        {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><LogIn className="w-5 h-5" /> Check In</>}
      </button>
    );
  }

  if (!todayAtt.check_out) {
    return (
      <div className="flex items-center gap-3">
        <div className="card p-3 flex items-center gap-2">
          <div className="status-dot-green" />
          <div>
            <p className="text-xs text-muted-c">Checked in at</p>
            <p className="text-sm font-semibold text-emerald-400">{formatTime(todayAtt.check_in!)}</p>
          </div>
        </div>
        <button id="check-out-btn" onClick={handleCheckOut} disabled={loading} className="btn-danger btn-lg">
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><LogOut className="w-5 h-5" /> Check Out</>}
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <div className="card p-3 flex items-center gap-2 border-emerald-500/20">
        <div className="status-dot-green" />
        <div>
          <p className="text-xs text-muted-c">Work Hours Today</p>
          <p className="text-sm font-semibold text-emerald-400">{formatHours(todayAtt.work_hours)}</p>
        </div>
      </div>
      <span className="badge badge-success text-sm py-2 px-3">Day Completed ✓</span>
    </div>
  );
}

export default function AttendancePage() {
  const { session } = useAuth();
  const [adminDate, setAdminDate] = useState(new Date().toISOString().split('T')[0]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [adminRecords, setAdminRecords] = useState<Attendance[]>([]);
  const [monthAtt, setMonthAtt] = useState<Attendance[]>([]);
  const [statusList, setStatusList] = useState<EmployeeStatusToday[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  const now = new Date();
  const isAdmin = session?.profile.role === 'admin';

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      if (isAdmin) {
        const [p, att, s] = await Promise.all([
          getProfiles(session.company.id),
          getAllAttendanceForDate(adminDate, session.company.id),
          getEmployeeStatusToday(session.company.id),
        ]);
        setProfiles(p);
        setAdminRecords(att);
        setStatusList(s);
      } else {
        const month = now.getMonth() + 1;
        const year = now.getFullYear();
        const att = await getAttendance(session.profile.id, year, month);
        setMonthAtt(att);
      }
    } finally {
      setLoading(false);
    }
  }, [session, isAdmin, adminDate, refreshKey]);

  useEffect(() => { load(); }, [load]);

  if (!session) return null;
  const { profile } = session;

  function shiftDate(delta: number) {
    const d = new Date(adminDate + 'T12:00:00');
    d.setDate(d.getDate() + delta);
    setAdminDate(d.toISOString().split('T')[0]);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isAdmin) {
    const dateObj = new Date(adminDate + 'T12:00:00');
    const allRows = profiles
      .filter(p =>
        p.full_name.toLowerCase().includes(search.toLowerCase()) ||
        (p.department ?? '').toLowerCase().includes(search.toLowerCase())
      )
      .map(p => {
        const att = adminRecords.find(r => r.profile_id === p.id);
        return { profile: p, att };
      });

    const presentCount = allRows.filter(r => r.att?.check_in).length;
    const absentCount = allRows.length - presentCount;

    return (
      <div className="space-y-5 animate-fade-in">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-display font-bold text-primary-c">Attendance</h1>
            <p className="text-sm text-secondary-c">
              {dateObj.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="badge badge-success">{presentCount} Present</div>
            <div className="badge badge-danger">{absentCount} Absent</div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 card p-1">
            <button onClick={() => shiftDate(-1)} className="btn-ghost btn-sm p-1.5 rounded-lg"><ChevronLeft className="w-4 h-4" /></button>
            <input
              type="date"
              value={adminDate}
              onChange={e => setAdminDate(e.target.value)}
              className="bg-transparent text-sm text-primary-c font-medium border-none outline-none px-2"
            />
            <button onClick={() => shiftDate(1)} className="btn-ghost btn-sm p-1.5 rounded-lg" disabled={adminDate >= now.toISOString().split('T')[0]}>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button onClick={() => setAdminDate(now.toISOString().split('T')[0])} className="btn-secondary btn-sm">Today</button>
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-c" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search employee..." className="input pl-9 pr-8 text-sm" />
            {search && <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-c hover:text-primary-c"><X className="w-4 h-4" /></button>}
          </div>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Check In</th>
                <th>Check Out</th>
                <th>Work Hours</th>
                <th>Extra Hours</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {allRows.map(({ profile: p, att }) => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <img src={p.avatar_url ?? ''} alt={p.full_name} className="w-7 h-7 rounded-full flex-shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-primary-c">{p.full_name}</p>
                        <p className="text-xs text-muted-c">{p.department}</p>
                      </div>
                    </div>
                  </td>
                  <td><span className={att?.check_in ? 'text-emerald-400' : 'text-muted-c'}>{att?.check_in ? formatTime(att.check_in) : '—'}</span></td>
                  <td><span className={att?.check_out ? 'text-primary-c' : 'text-muted-c'}>{att?.check_out ? formatTime(att.check_out) : att?.check_in ? 'Working...' : '—'}</span></td>
                  <td><span className="text-primary-c">{att?.work_hours ? formatHours(att.work_hours) : '—'}</span></td>
                  <td><span className="text-amber-400">{att?.extra_hours && att.extra_hours > 0 ? formatHours(att.extra_hours) : '—'}</span></td>
                  <td>
                    {att?.check_in
                      ? <span className="badge badge-success capitalize">{att.check_out ? att.status : 'Working'}</span>
                      : <span className="badge badge-danger">Absent</span>
                    }
                  </td>
                </tr>
              ))}
              {allRows.length === 0 && (
                <tr><td colSpan={6} className="text-center py-8 text-muted-c">No employees found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Employee view
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const presentDays = monthAtt.filter(a => a.status === 'present').length;
  const totalDays = new Date(year, month, 0).getDate();
  const workDays = Array.from({ length: totalDays }, (_, i) => {
    const d = new Date(year, month - 1, i + 1);
    return d.getDay() !== 0 && d.getDay() !== 6;
  }).filter(Boolean).length;
  const totalHours = monthAtt.reduce((s, a) => s + (a.work_hours ?? 0), 0);
  const extraHours = monthAtt.reduce((s, a) => s + (a.extra_hours ?? 0), 0);

  const calendarDays = Array.from({ length: totalDays }, (_, i) => {
    const date = new Date(year, month - 1, i + 1);
    const dateStr = date.toISOString().split('T')[0];
    const att = monthAtt.find(a => a.date === dateStr);
    const isWeekend = date.getDay() === 0 || date.getDay() === 6;
    const isToday = dateStr === now.toISOString().split('T')[0];
    return { day: i + 1, date, dateStr, att, isWeekend, isToday };
  });

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-display font-bold text-primary-c">My Attendance</h1>
          <p className="text-sm text-secondary-c">{monthName(month)} {year}</p>
        </div>
        <CheckInOutButton profileId={profile.id} onRefresh={() => setRefreshKey(k => k + 1)} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Days Present', value: presentDays, sub: `of ${workDays} work days`, color: 'text-emerald-400' },
          { label: 'Days Absent', value: workDays - presentDays, color: 'text-red-400' },
          { label: 'Total Hours', value: formatHours(totalHours), color: 'text-brand-400' },
          { label: 'Extra Hours', value: formatHours(extraHours), color: 'text-amber-400' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <p className={`text-xl font-display font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-muted-c mt-0.5">{s.label}</p>
            {s.sub && <p className="text-xs text-muted-c">{s.sub}</p>}
          </div>
        ))}
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Check In</th>
              <th>Check Out</th>
              <th>Work Hours</th>
              <th>Extra Hours</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {calendarDays.filter(d => !d.isWeekend).reverse().map(({ day, date, att, isToday }) => (
              <tr key={day} className={isToday ? 'bg-brand-500/5' : ''}>
                <td>
                  <div className="flex items-center gap-2">
                    {isToday && <div className="status-dot-green" />}
                    <span className="text-sm text-primary-c">
                      {date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short' })}
                    </span>
                  </div>
                </td>
                <td><span className={att?.check_in ? 'text-emerald-400' : 'text-muted-c'}>{att?.check_in ? formatTime(att.check_in) : '—'}</span></td>
                <td><span className="text-primary-c">{att?.check_out ? formatTime(att.check_out) : att?.check_in ? 'Working...' : '—'}</span></td>
                <td><span className="text-primary-c">{att?.work_hours ? formatHours(att.work_hours) : '—'}</span></td>
                <td><span className="text-amber-400">{att?.extra_hours && att.extra_hours > 0 ? formatHours(att.extra_hours) : '—'}</span></td>
                <td>
                  {att?.check_in
                    ? <span className="badge badge-success capitalize">{att.check_out ? 'Present' : 'Working'}</span>
                    : new Date(date) < now
                      ? <span className="badge badge-danger">Absent</span>
                      : <span className="text-muted-c text-xs">—</span>
                  }
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
