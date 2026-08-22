import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calendar as CalendarIcon, Plus, Search, X, Check, XCircle,
  Upload, ChevronLeft, ChevronRight, Info, FileText
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  getTimeOffBalances, getTimeOffRequests, createTimeOffRequest, reviewTimeOffRequest,
} from '@/lib/db';
import { formatDate } from '@/lib/utils';
import Modal from '@/components/ui/Modal';
import { showToast } from '@/components/ui/Toast';
import type { TimeOffType, TimeOffRequest, TimeOffBalance, Profile } from '@/types/database';

type AdminTab = 'pending' | 'all';

type RequestWithProfile = TimeOffRequest & {
  profile?: Pick<Profile, 'full_name' | 'avatar_url' | 'login_id' | 'email'>;
};

// Standard Public Holidays for current year
const PUBLIC_HOLIDAYS: { date: string; name: string }[] = [
  { date: '2026-01-26', name: 'Republic Day' },
  { date: '2026-03-25', name: 'Holi Festival' },
  { date: '2026-04-14', name: 'Ambedkar Jayanti' },
  { date: '2026-05-01', name: 'Labour Day' },
  { date: '2026-08-15', name: 'Independence Day' },
  { date: '2026-10-02', name: 'Gandhi Jayanti' },
  { date: '2026-11-01', name: 'Diwali' },
  { date: '2026-11-15', name: 'Bhai Dooj' },
  { date: '2026-12-25', name: 'Christmas' },
];

/**
 * Redesigned Time Off Request Modal matching Excalidraw mockup
 */
function LeaveRequestModal({
  onClose, onSubmit, initialDate,
}: { onClose: () => void; onSubmit: () => void; initialDate?: string }) {
  const { session } = useAuth();
  const [balances, setBalances] = useState<TimeOffBalance[]>([]);
  const [form, setForm] = useState<{
    time_off_type: TimeOffType;
    start_date: string;
    end_date: string;
    remarks: string;
  }>({
    time_off_type: 'paid',
    start_date: initialDate || new Date().toISOString().split('T')[0],
    end_date: initialDate || new Date().toISOString().split('T')[0],
    remarks: '',
  });
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (session) getTimeOffBalances(session.profile.id).then(setBalances);
  }, [session]);

  if (!session) return null;

  function getDays() {
    if (!form.start_date || !form.end_date) return 0;
    return Math.max(
      0,
      Math.round((new Date(form.end_date).getTime() - new Date(form.start_date).getTime()) / 86400000) + 1
    );
  }

  const days = getDays();
  const bal = balances.find(b => b.time_off_type === form.time_off_type);
  const remaining = bal ? Math.max(0, bal.allocated_days - bal.used_days) : (form.time_off_type === 'paid' ? 12 : form.time_off_type === 'sick' ? 6 : 999);
  const isExceeded = form.time_off_type !== 'unpaid' && (days > remaining || remaining === 0);

  function validate() {
    const e: Record<string, string> = {};
    if (!form.start_date) e.start_date = 'Required';
    if (!form.end_date) e.end_date = 'Required';
    if (form.end_date && form.start_date && form.end_date < form.start_date) {
      e.end_date = 'End date must be on or after start date';
    }
    if (form.time_off_type !== 'unpaid' && days > remaining) {
      e.end_date = `Exceeds available balance (${remaining} day${remaining === 1 ? '' : 's'} remaining)`;
    }
    return e;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    if (form.time_off_type !== 'unpaid' && days > remaining) {
      showToast(`Cannot request ${days} days. You only have ${remaining} ${form.time_off_type} day(s) left.`, 'error');
      return;
    }

    setLoading(true);
    try {
      await createTimeOffRequest({
        profile_id: session!.profile.id,
        time_off_type: form.time_off_type,
        start_date: form.start_date,
        end_date: form.end_date,
        remarks: form.remarks || null,
        attachment_url: attachmentName ? 'uploaded' : null,
      });
      showToast('Leave request submitted successfully!', 'success');
      onSubmit();
      onClose();
    } catch (err: any) {
      showToast(err.message ?? 'Failed to submit', 'error');
    } finally { setLoading(false); }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Employee Field (Read-only) */}
      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-muted-c">Employee</label>
        <div className="mt-1 px-3.5 py-2.5 rounded-xl bg-surface-700/40 border border-surface text-primary-c font-medium text-sm flex items-center justify-between">
          <span>{session.profile.full_name}</span>
          <span className="text-xs text-muted-c font-mono">{session.profile.login_id}</span>
        </div>
      </div>

      {/* Time off Type Selector */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-c">Time off Type</label>
          <span className={`text-xs font-medium ${remaining === 0 ? 'text-red-400' : 'text-emerald-400'}`}>
            {remaining} days available
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { type: 'paid' as TimeOffType, label: 'Paid Time Off' },
            { type: 'sick' as TimeOffType, label: 'Sick Leave' },
            { type: 'unpaid' as TimeOffType, label: 'Unpaid Leaves' },
          ].map(t => (
            <button
              key={t.type}
              type="button"
              onClick={() => { setForm(f => ({ ...f, time_off_type: t.type })); setErrors({}); }}
              className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all text-center ${
                form.time_off_type === t.type
                  ? 'bg-brand-600 border-brand-500 text-white shadow-glow-sm'
                  : 'border-surface text-secondary-c hover:border-brand-500/40 hover:bg-surface-700/20'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Validity Period */}
      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-muted-c block mb-1.5">Validity Period</label>
        <div className="grid grid-cols-2 gap-3 items-center">
          <div>
            <span className="text-[11px] text-muted-c block mb-1">From</span>
            <input
              type="date"
              value={form.start_date}
              onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))}
              className="input text-sm"
              min={new Date().toISOString().split('T')[0]}
            />
            {errors.start_date && <p className="text-xs text-red-400 mt-1">{errors.start_date}</p>}
          </div>
          <div>
            <span className="text-[11px] text-muted-c block mb-1">To</span>
            <input
              type="date"
              value={form.end_date}
              onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))}
              className="input text-sm"
              min={form.start_date || new Date().toISOString().split('T')[0]}
            />
            {errors.end_date && <p className="text-xs text-red-400 mt-1">{errors.end_date}</p>}
          </div>
        </div>
      </div>

      {/* Allocation / Days Requested */}
      <div className={`rounded-xl p-3 border flex items-center justify-between ${
        isExceeded ? 'bg-red-500/10 border-red-500/30' : 'bg-brand-500/10 border-brand-500/20'
      }`}>
        <div>
          <span className="text-xs text-muted-c block font-medium">Allocation</span>
          <span className={`text-base font-bold font-mono ${isExceeded ? 'text-red-400' : 'text-brand-400'}`}>
            {String(days).padStart(2, '0')}.00 Days
          </span>
        </div>
        {isExceeded ? (
          <span className="text-xs text-red-400 font-medium">⛔ Limit exceeded</span>
        ) : (
          <span className="text-xs text-muted-c">Remaining after: {remaining - days}d</span>
        )}
      </div>

      {/* Attachment (for sick leave certificate) */}
      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-muted-c block mb-1.5">
          Attachment {form.time_off_type === 'sick' ? '(Medical Certificate)' : '(Optional)'}
        </label>
        <label className="border-2 border-dashed border-surface hover:border-brand-500/40 rounded-xl p-3 flex items-center justify-center gap-2 cursor-pointer transition-colors text-xs text-secondary-c bg-surface-700/20">
          <Upload className="w-4 h-4 text-brand-400" />
          <span>{attachmentName || 'Click to upload document (PDF, PNG, JPG)'}</span>
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            className="hidden"
            onChange={e => {
              if (e.target.files?.[0]) setAttachmentName(e.target.files[0].name);
            }}
          />
        </label>
      </div>

      {/* Remarks */}
      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-muted-c block mb-1.5">Remarks</label>
        <textarea
          value={form.remarks}
          onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))}
          className="input text-sm resize-none"
          rows={2}
          placeholder="Reason for time off..."
        />
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="btn-secondary btn-md flex-1"
        >
          Discard
        </button>
        <button
          type="submit"
          disabled={loading || (days > 0 && isExceeded)}
          className={`btn-md flex-1 ${
            isExceeded && days > 0
              ? 'bg-surface-700 text-muted-c cursor-not-allowed opacity-60'
              : 'btn-primary'
          }`}
        >
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Submit'}
        </button>
      </div>
    </form>
  );
}

/**
 * Review Leave Request Modal (Admin)
 */
function ReviewModal({ request, onClose }: { request: RequestWithProfile; onClose: () => void }) {
  const { session } = useAuth();
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState<'approve' | 'reject' | null>(null);

  async function handleReview(action: 'approved' | 'rejected') {
    if (!session) return;
    setLoading(action === 'approved' ? 'approve' : 'reject');
    try {
      await reviewTimeOffRequest(request.id, action, session.profile.id, comment);
      showToast(`Leave request ${action}!`, action === 'approved' ? 'success' : 'error');
      onClose();
    } catch (err: any) {
      showToast(err.message ?? 'Failed', 'error');
    } finally { setLoading(null); }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <img src={request.profile?.avatar_url ?? ''} alt={request.profile?.full_name} className="w-10 h-10 rounded-full" />
        <div>
          <p className="font-medium text-primary-c">{request.profile?.full_name}</p>
          <p className="text-xs text-muted-c capitalize">{request.time_off_type} leave · {request.days_requested} days</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="bg-surface-700/30 rounded-xl p-3">
          <p className="text-muted-c text-xs mb-1">From</p>
          <p className="font-medium text-primary-c">{formatDate(request.start_date)}</p>
        </div>
        <div className="bg-surface-700/30 rounded-xl p-3">
          <p className="text-muted-c text-xs mb-1">To</p>
          <p className="font-medium text-primary-c">{formatDate(request.end_date)}</p>
        </div>
      </div>
      {request.remarks && (
        <div className="bg-surface-700/30 rounded-xl p-3">
          <p className="text-xs text-muted-c mb-1">Remarks</p>
          <p className="text-sm text-primary-c">{request.remarks}</p>
        </div>
      )}
      <div>
        <label className="label">Review Comment (optional)</label>
        <textarea
          value={comment}
          onChange={e => setComment(e.target.value)}
          className="input resize-none"
          rows={2}
          placeholder="Message to employee (will be included in email)..."
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => handleReview('rejected')} disabled={loading !== null} className="btn-danger btn-md">
          {loading === 'reject' ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><XCircle className="w-4 h-4" /> Reject</>}
        </button>
        <button onClick={() => handleReview('approved')} disabled={loading !== null} className="btn-success btn-md">
          {loading === 'approve' ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><Check className="w-4 h-4" /> Approve</>}
        </button>
      </div>
    </div>
  );
}

/**
 * 12-Month Year Calendar Grid Component for Employee View
 */
function YearCalendarView({
  year,
  requests,
  onDateClick,
}: {
  year: number;
  requests: TimeOffRequest[];
  onDateClick: (dateStr: string) => void;
}) {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Map dates to statuses
  const dateStatusMap = useMemo(() => {
    const map = new Map<string, { status: string; type: TimeOffType }>();
    for (const req of requests) {
      const start = new Date(req.start_date + 'T12:00:00');
      const end = new Date(req.end_date + 'T12:00:00');
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const iso = d.toISOString().split('T')[0];
        map.set(iso, { status: req.status, type: req.time_off_type });
      }
    }
    return map;
  }, [requests]);

  const holidayMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const h of PUBLIC_HOLIDAYS) {
      map.set(h.date, h.name);
    }
    return map;
  }, []);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {monthNames.map((monthName, monthIndex) => {
        const firstDayOfMonth = new Date(year, monthIndex, 1).getDay();
        const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
        const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

        return (
          <div key={monthName} className="card p-3.5 bg-surface-800/60 border border-surface hover:border-surface-400 transition-colors">
            <h3 className="text-xs font-bold text-primary-c mb-2 text-center tracking-wide">
              {monthName} {year}
            </h3>

            {/* Weekday headers */}
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-muted-c mb-1">
              <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {/* Empty leading padding */}
              {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                <div key={`empty-${i}`} className="h-6 w-6" />
              ))}

              {days.map(dayNum => {
                const dateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                const leaveInfo = dateStatusMap.get(dateStr);
                const holidayName = holidayMap.get(dateStr);
                const isToday = new Date().toISOString().split('T')[0] === dateStr;

                let dayClass = 'text-secondary-c hover:bg-surface-700/60';
                if (holidayName) {
                  dayClass = 'bg-rose-500/20 text-rose-300 font-bold border border-rose-500/30';
                } else if (leaveInfo?.status === 'approved') {
                  if (leaveInfo.type === 'paid') dayClass = 'bg-emerald-500 text-white font-bold shadow-sm';
                  else if (leaveInfo.type === 'sick') dayClass = 'bg-amber-500 text-white font-bold shadow-sm';
                  else dayClass = 'bg-purple-500 text-white font-bold shadow-sm';
                } else if (leaveInfo?.status === 'pending') {
                  dayClass = 'bg-brand-500/30 text-brand-300 font-bold border border-brand-500/40 animate-pulse';
                } else if (isToday) {
                  dayClass = 'border border-brand-400 font-bold text-brand-400';
                }

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => onDateClick(dateStr)}
                    title={holidayName ? `Holiday: ${holidayName}` : leaveInfo ? `${leaveInfo.type} leave (${leaveInfo.status})` : `Click to request leave for ${dateStr}`}
                    className={`h-6 w-6 rounded-md flex items-center justify-center text-[11px] mx-auto transition-all ${dayClass}`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function TimeOffPage() {
  const { session } = useAuth();
  const [showRequest, setShowRequest] = useState(false);
  const [selectedInitialDate, setSelectedInitialDate] = useState<string | undefined>(undefined);
  const [reviewReq, setReviewReq] = useState<RequestWithProfile | null>(null);
  const [adminTab, setAdminTab] = useState<AdminTab>('pending');
  const [search, setSearch] = useState('');
  const [requests, setRequests] = useState<RequestWithProfile[]>([]);
  const [balances, setBalances] = useState<TimeOffBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

  const isAdmin = session?.profile.role === 'admin';

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      if (isAdmin) {
        const reqs = await getTimeOffRequests();
        setRequests(reqs as RequestWithProfile[]);
      } else {
        const [reqs, bals] = await Promise.all([
          getTimeOffRequests({ profileId: session.profile.id }),
          getTimeOffBalances(session.profile.id),
        ]);
        setRequests(reqs as RequestWithProfile[]);
        setBalances(bals);
      }
    } finally { setLoading(false); }
  }, [session, isAdmin]);

  useEffect(() => { load(); }, [load]);

  if (!session) return null;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // ================= ADMIN VIEW =================
  if (isAdmin) {
    const filtered = requests.filter(r => {
      const matchTab = adminTab === 'pending' ? r.status === 'pending' : true;
      const matchSearch = (r.profile?.full_name ?? '').toLowerCase().includes(search.toLowerCase());
      return matchTab && matchSearch;
    });

    return (
      <div className="space-y-5 animate-fade-in">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-primary-c">Time Off</h1>
            <p className="text-sm text-secondary-c">Review and manage company leave requests</p>
          </div>
        </div>

        <div className="flex gap-2 items-center flex-wrap">
          {(['pending', 'all'] as AdminTab[]).map(t => (
            <button
              key={t} onClick={() => setAdminTab(t)}
              className={`btn-sm px-4 py-2 rounded-xl text-sm font-medium capitalize transition-all ${
                adminTab === t ? 'bg-brand-600 text-white shadow-glow-sm' : 'btn-secondary'
              }`}
            >
              {t === 'pending' ? `Pending (${requests.filter(r => r.status === 'pending').length})` : 'All Requests'}
            </button>
          ))}
          <div className="relative ml-auto max-w-xs flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-c" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search employee..."
              className="input pl-9 pr-8 text-sm"
            />
            {search && <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-c"><X className="w-4 h-4" /></button>}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 text-center card">
            <CalendarIcon className="w-10 h-10 text-muted-c mx-auto mb-3" />
            <p className="text-secondary-c">{adminTab === 'pending' ? 'No pending requests' : 'No requests found'}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map(req => (
              <div key={req.id} className="card p-4 flex items-center gap-4 hover:border-surface-400 transition-colors">
                <img src={req.profile?.avatar_url ?? ''} alt={req.profile?.full_name} className="w-10 h-10 rounded-full flex-shrink-0" />
                <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <p className="text-sm font-medium text-primary-c">{req.profile?.full_name}</p>
                    <p className="text-xs text-muted-c capitalize">{req.time_off_type} · {req.days_requested}d</p>
                  </div>
                  <div className="text-sm">
                    <p className="text-primary-c">{formatDate(req.start_date)}</p>
                    <p className="text-muted-c text-xs">to {formatDate(req.end_date)}</p>
                  </div>
                  <div className="hidden sm:block">
                    <p className="text-xs text-muted-c truncate">{req.remarks || 'No remarks'}</p>
                  </div>
                  <div className="flex items-center justify-end">
                    <span className={`badge ${req.status === 'approved' ? 'badge-success' : req.status === 'rejected' ? 'badge-danger' : 'badge-warning'} capitalize`}>
                      {req.status}
                    </span>
                  </div>
                </div>
                {req.status === 'pending' && (
                  <button
                    onClick={() => setReviewReq(req)}
                    className="btn-secondary btn-sm flex-shrink-0"
                  >
                    Review
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <Modal isOpen={!!reviewReq} onClose={() => { setReviewReq(null); load(); }} title="Review Leave Request" maxWidth="sm">
          {reviewReq && <ReviewModal request={reviewReq} onClose={() => { setReviewReq(null); load(); }} />}
        </Modal>
      </div>
    );
  }

  // ================= EMPLOYEE VIEW (EXACT EXCALIDRAW LAYOUT) =================
  const paidBal = balances.find(b => b.time_off_type === 'paid');
  const sickBal = balances.find(b => b.time_off_type === 'sick');
  const paidRem = paidBal ? Math.max(0, paidBal.allocated_days - paidBal.used_days) : 12;
  const sickRem = sickBal ? Math.max(0, sickBal.allocated_days - sickBal.used_days) : 6;

  function handleOpenNewModal(initialDate?: string) {
    setSelectedInitialDate(initialDate);
    setShowRequest(true);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Subheader / Action Bar matching Mockup */}
      <div className="flex items-center justify-between pb-2 border-b border-surface">
        <div className="flex items-center gap-3">
          <span className="px-3.5 py-1 rounded-lg bg-pink-500/15 border border-pink-500/30 text-pink-300 font-bold text-sm tracking-wide">
            Time Off
          </span>
          <button
            id="new-leave-btn"
            onClick={() => handleOpenNewModal()}
            className="px-5 py-1.5 rounded-lg bg-gradient-brand text-white font-bold text-sm shadow-glow-sm hover:opacity-90 transition-all flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> NEW
          </button>
        </div>

        {/* Year Selector */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedYear(y => y - 1)}
            className="p-1.5 rounded-lg bg-surface-700 hover:bg-surface-600 text-secondary-c transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-display font-bold text-primary-c text-base px-2">{selectedYear}</span>
          <button
            onClick={() => setSelectedYear(y => y + 1)}
            className="p-1.5 rounded-lg bg-surface-700 hover:bg-surface-600 text-secondary-c transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Top Balance Banner matching Mockup */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5 bg-gradient-to-br from-brand-900/40 to-surface-800 border-brand-500/30 shadow-card">
          <p className="text-xs uppercase tracking-wider font-semibold text-brand-300">Paid time Off</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-display font-bold text-primary-c">
              {String(paidRem).padStart(2, '0')}
            </span>
            <span className="text-sm font-medium text-brand-200">Days Available</span>
          </div>
          <p className="text-xs text-muted-c mt-1">Total allocated: {paidBal?.allocated_days ?? 12} days</p>
        </div>

        <div className="card p-5 bg-gradient-to-br from-amber-950/30 to-surface-800 border-amber-500/30 shadow-card">
          <p className="text-xs uppercase tracking-wider font-semibold text-amber-300">Sick time off</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-display font-bold text-primary-c">
              {String(sickRem).padStart(2, '0')}
            </span>
            <span className="text-sm font-medium text-amber-200">Days Available</span>
          </div>
          <p className="text-xs text-muted-c mt-1">Total allocated: {sickBal?.allocated_days ?? 6} days</p>
        </div>
      </div>

      {/* 12-Month Year Calendar & Legend Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5 items-start">
        {/* Main 12-Month Calendar Grid */}
        <div className="xl:col-span-3">
          <YearCalendarView
            year={selectedYear}
            requests={requests}
            onDateClick={handleOpenNewModal}
          />
        </div>

        {/* Right Sidebar: Legend & Public Holidays List */}
        <div className="space-y-4">
          {/* Legend Box */}
          <div className="card p-4 space-y-3 bg-surface-800/80 border border-surface">
            <h4 className="text-xs font-bold uppercase tracking-wider text-primary-c">Legend</h4>
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded bg-emerald-500 flex-shrink-0" />
                <span className="text-secondary-c">Paid Leave (Approved)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded bg-amber-500 flex-shrink-0" />
                <span className="text-secondary-c">Sick Leave (Approved)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded bg-brand-500/40 border border-brand-500/50 flex-shrink-0" />
                <span className="text-secondary-c">Pending Request</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded bg-rose-500/30 border border-rose-500/40 flex-shrink-0" />
                <span className="text-secondary-c">Public Holiday</span>
              </div>
            </div>
          </div>

          {/* Public Holidays List */}
          <div className="card p-4 space-y-3 bg-surface-800/80 border border-surface">
            <h4 className="text-xs font-bold uppercase tracking-wider text-primary-c flex items-center justify-between">
              <span>Public Holidays</span>
              <span className="text-[10px] text-muted-c">{selectedYear}</span>
            </h4>
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {PUBLIC_HOLIDAYS.map(h => (
                <div key={h.date} className="text-xs flex items-center justify-between py-1 border-b border-surface/50 last:border-0">
                  <span className="text-primary-c font-medium truncate mr-2">{h.name}</span>
                  <span className="text-muted-c font-mono text-[11px] flex-shrink-0">{formatDate(h.date)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* My Recent Requests Summary */}
          <div className="card p-4 space-y-3 bg-surface-800/80 border border-surface">
            <h4 className="text-xs font-bold uppercase tracking-wider text-primary-c">My Requests</h4>
            {requests.length === 0 ? (
              <p className="text-xs text-muted-c py-2">No leave requests submitted yet.</p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {requests.slice(0, 5).map(r => (
                  <div key={r.id} className="p-2 rounded-lg bg-surface-700/30 text-xs flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-primary-c capitalize">{r.time_off_type} Leave</p>
                      <p className="text-[11px] text-muted-c">{formatDate(r.start_date)} - {formatDate(r.end_date)}</p>
                    </div>
                    <span className={`badge text-[10px] ${r.status === 'approved' ? 'badge-success' : r.status === 'rejected' ? 'badge-danger' : 'badge-warning'} capitalize`}>
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Redesigned Request Modal */}
      <Modal
        isOpen={showRequest}
        onClose={() => setShowRequest(false)}
        title="Time off Type Request"
        maxWidth="md"
      >
        <LeaveRequestModal
          onClose={() => setShowRequest(false)}
          onSubmit={load}
          initialDate={selectedInitialDate}
        />
      </Modal>
    </div>
  );
}
