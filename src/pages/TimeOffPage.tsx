import { useState, useEffect, useCallback } from 'react';
import { Calendar, Plus, Search, X, Check, XCircle, Upload } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';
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
  profile?: Pick<Profile, 'full_name' | 'avatar_url' | 'login_id'>;
};

function LeaveRequestModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: () => void }) {
  const { session } = useAuth();
  const [balances, setBalances] = useState<TimeOffBalance[]>([]);
  const [form, setForm] = useState<{ time_off_type: TimeOffType; start_date: string; end_date: string; remarks: string }>({
    time_off_type: 'paid', start_date: '', end_date: '', remarks: '',
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (session) getTimeOffBalances(session.profile.id).then(setBalances);
  }, [session]);

  if (!session) return null;

  function validate() {
    const e: Record<string, string> = {};
    if (!form.start_date) e.start_date = 'Required';
    if (!form.end_date) e.end_date = 'Required';
    if (form.end_date && form.start_date && form.end_date < form.start_date) {
      e.end_date = 'End date must be on or after start date';
    }
    const daysReq = getDays();
    const currentBal = balances.find(b => b.time_off_type === form.time_off_type);
    const rem = currentBal ? Math.max(0, currentBal.allocated_days - currentBal.used_days) : 0;
    if (form.time_off_type !== 'unpaid' && daysReq > rem) {
      e.end_date = `Exceeds available balance (${rem} day${rem === 1 ? '' : 's'} remaining)`;
    }
    return e;
  }

  function getDays() {
    if (!form.start_date || !form.end_date) return 0;
    return Math.max(0, Math.round((new Date(form.end_date).getTime() - new Date(form.start_date).getTime()) / 86400000) + 1);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    const daysReq = getDays();
    const currentBal = balances.find(b => b.time_off_type === form.time_off_type);
    const rem = currentBal ? Math.max(0, currentBal.allocated_days - currentBal.used_days) : 0;
    if (form.time_off_type !== 'unpaid' && daysReq > rem) {
      showToast(`Cannot request ${daysReq} days. You only have ${rem} ${form.time_off_type} day(s) left.`, 'error');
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
        attachment_url: null,
      });
      showToast('Leave request submitted!', 'success');
      onSubmit();
      onClose();
    } catch (err: any) {
      showToast(err.message ?? 'Failed to submit', 'error');
    } finally { setLoading(false); }
  }

  const days = getDays();
  const bal = balances.find(b => b.time_off_type === form.time_off_type);
  const remaining = bal ? Math.max(0, bal.allocated_days - bal.used_days) : 0;
  const isExceeded = form.time_off_type !== 'unpaid' && (days > remaining || remaining === 0);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="label">Leave Type</label>
        <div className="grid grid-cols-3 gap-2">
          {(['paid', 'sick', 'unpaid'] as TimeOffType[]).map(type => (
            <button
              key={type} type="button"
              onClick={() => {
                setForm(f => ({ ...f, time_off_type: type }));
                setErrors({});
              }}
              className={`py-2 px-3 rounded-xl text-sm font-medium border transition-all capitalize ${
                form.time_off_type === type
                  ? 'bg-brand-600 border-brand-500 text-white'
                  : 'border-surface text-secondary-c hover:border-brand-500/40'
              }`}
            >{type}</button>
          ))}
        </div>
        {bal && (
          <p className="text-xs text-muted-c mt-1.5">
            Balance: <span className={remaining === 0 ? 'text-red-400 font-bold' : 'text-emerald-400 font-medium'}>
              {remaining} day{remaining === 1 ? '' : 's'} remaining
            </span>
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Start Date</label>
          <input type="date" value={form.start_date} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} className="input" min={new Date().toISOString().split('T')[0]} />
          {errors.start_date && <p className="text-xs text-red-400 mt-1">{errors.start_date}</p>}
        </div>
        <div>
          <label className="label">End Date</label>
          <input type="date" value={form.end_date} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))} className="input" min={form.start_date || new Date().toISOString().split('T')[0]} />
          {errors.end_date && <p className="text-xs text-red-400 mt-1">{errors.end_date}</p>}
        </div>
      </div>
      {days > 0 && (
        <div className={`border rounded-xl px-3 py-2 text-sm ${
          isExceeded ? 'bg-red-500/10 border-red-500/30' : 'bg-brand-500/10 border-brand-500/20'
        }`}>
          <span className={`font-semibold ${isExceeded ? 'text-red-400' : 'text-brand-400'}`}>
            {days} day{days !== 1 ? 's' : ''} requested
          </span>
          {isExceeded ? (
            <span className="text-red-400 font-medium block text-xs mt-0.5">
              ⛔ Exceeds remaining balance of {remaining} day(s). Request cannot be submitted.
            </span>
          ) : (
            <span className="text-muted-c text-xs block mt-0.5">
              Remaining after approval: {remaining - days} day(s)
            </span>
          )}
        </div>
      )}
      <div>
        <label className="label">Remarks (optional)</label>
        <textarea value={form.remarks} onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))} className="input resize-none" rows={2} placeholder="Reason for leave..." />
      </div>
      {form.time_off_type === 'sick' && (
        <div className="border-2 border-dashed border-surface rounded-xl p-4 flex flex-col items-center gap-2 cursor-pointer hover:border-brand-500/40 transition-colors">
          <Upload className="w-5 h-5 text-muted-c" />
          <p className="text-xs text-muted-c text-center">Upload medical certificate (optional)</p>
          <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" />
        </div>
      )}
      <div className="flex gap-2 pt-1">
        <button type="button" onClick={onClose} className="btn-secondary btn-md flex-1">Cancel</button>
        <button
          type="submit"
          disabled={loading || (days > 0 && isExceeded)}
          className={`btn-md flex-1 ${
            isExceeded && days > 0
              ? 'bg-surface-700 text-muted-c cursor-not-allowed opacity-60'
              : 'btn-primary'
          }`}
        >
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Submit Request'}
        </button>
      </div>
    </form>
  );
}

function ReviewModal({ request, onClose }: { request: RequestWithProfile; onClose: () => void }) {
  const { session } = useAuth();
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState<'approve' | 'reject' | null>(null);

  async function handleReview(action: 'approved' | 'rejected') {
    if (!session) return;
    setLoading(action === 'approved' ? 'approve' : 'reject');
    try {
      await reviewTimeOffRequest(request.id, action, session.profile.id, comment);
      showToast(`Leave ${action}!`, action === 'approved' ? 'success' : 'error');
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
        <textarea value={comment} onChange={e => setComment(e.target.value)} className="input resize-none" rows={2} placeholder="Message to employee..." />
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

export default function TimeOffPage() {
  const { session } = useAuth();
  const [showRequest, setShowRequest] = useState(false);
  const [reviewReq, setReviewReq] = useState<RequestWithProfile | null>(null);
  const [adminTab, setAdminTab] = useState<AdminTab>('pending');
  const [search, setSearch] = useState('');
  const [requests, setRequests] = useState<RequestWithProfile[]>([]);
  const [balances, setBalances] = useState<TimeOffBalance[]>([]);
  const [loading, setLoading] = useState(true);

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
  const { profile } = session;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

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
            <p className="text-sm text-secondary-c">Review and manage leave requests</p>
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
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search employee..." className="input pl-9 pr-8 text-sm" />
            {search && <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-c"><X className="w-4 h-4" /></button>}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 text-center card">
            <Calendar className="w-10 h-10 text-muted-c mx-auto mb-3" />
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
                    <p className="text-xs text-muted-c">{req.remarks || 'No remarks'}</p>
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
                  >Review</button>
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

  // Employee View
  const approvedDays: Date[] = [];
  const pendingDays: Date[] = [];
  for (const req of requests) {
    const start = new Date(req.start_date + 'T12:00:00');
    const end = new Date(req.end_date + 'T12:00:00');
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      if (req.status === 'approved') approvedDays.push(new Date(d));
      else if (req.status === 'pending') pendingDays.push(new Date(d));
    }
  }

  const typeColors: Record<string, string> = { paid: 'bg-brand-500', sick: 'bg-amber-500', unpaid: 'bg-surface-400' };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-primary-c">Time Off</h1>
          <p className="text-sm text-secondary-c">Manage your leave requests</p>
        </div>
        <button id="request-leave-btn" onClick={() => setShowRequest(true)} className="btn-primary btn-md">
          <Plus className="w-4 h-4" /> Request Leave
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {balances.length === 0 ? (
          <div className="col-span-3 card p-6 text-center">
            <p className="text-sm text-muted-c">No leave balances assigned yet. Contact your admin.</p>
          </div>
        ) : balances.map(bal => {
          const remaining = bal.allocated_days - bal.used_days;
          const pct = bal.allocated_days > 0 ? (remaining / bal.allocated_days) * 100 : 0;
          return (
            <div key={bal.id} className="card p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className={`w-2 h-2 rounded-full ${typeColors[bal.time_off_type]}`} />
                <span className="text-xs font-medium text-secondary-c capitalize">{bal.time_off_type} Leave</span>
              </div>
              <p className="text-2xl font-display font-bold text-primary-c">{remaining}<span className="text-sm text-muted-c">/{bal.allocated_days}</span></p>
              <p className="text-xs text-muted-c mt-0.5">days remaining</p>
              <div className="mt-3 h-1 rounded-full bg-surface-600">
                <div className={`h-full rounded-full ${typeColors[bal.time_off_type]} transition-all`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card p-5">
          <h2 className="text-sm font-medium text-secondary-c mb-4">Leave Calendar</h2>
          <DayPicker
            month={new Date()}
            modifiers={{ approved: approvedDays, pending: pendingDays }}
            modifiersClassNames={{
              approved: '!bg-emerald-500/20 !text-emerald-400 rounded-lg',
              pending: '!bg-amber-500/20 !text-amber-400 rounded-lg',
            }}
            className="w-full"
          />
          <div className="flex gap-4 mt-3 text-xs text-muted-c">
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded bg-emerald-500/30" /> Approved</div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded bg-amber-500/30" /> Pending</div>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-medium text-secondary-c mb-4">My Requests</h2>
          {requests.length === 0 ? (
            <div className="py-8 text-center">
              <Calendar className="w-8 h-8 text-muted-c mx-auto mb-2" />
              <p className="text-sm text-muted-c">No leave requests yet</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto scrollbar-hide">
              {requests.map(r => (
                <div key={r.id} className="flex items-start gap-3">
                  <div className={`w-1 rounded-full self-stretch min-h-[40px] ${r.status === 'approved' ? 'bg-emerald-500' : r.status === 'rejected' ? 'bg-red-500' : 'bg-amber-500'}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-primary-c capitalize">{r.time_off_type} Leave</span>
                      <span className={`badge text-[11px] ${r.status === 'approved' ? 'badge-success' : r.status === 'rejected' ? 'badge-danger' : 'badge-warning'} capitalize`}>
                        {r.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted-c">{formatDate(r.start_date)} – {formatDate(r.end_date)} · {r.days_requested}d</p>
                    {r.remarks && <p className="text-xs text-secondary-c mt-0.5 truncate">{r.remarks}</p>}
                    {r.review_comment && <p className="text-xs text-brand-400 mt-0.5">Review: {r.review_comment}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={showRequest} onClose={() => setShowRequest(false)} title="Request Leave" maxWidth="sm">
        <LeaveRequestModal onClose={() => setShowRequest(false)} onSubmit={load} />
      </Modal>
    </div>
  );
}
