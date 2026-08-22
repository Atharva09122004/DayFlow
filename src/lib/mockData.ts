// =============================================================
// Dayflow HRMS — Demo / Mock Data Layer
// Used when no real Supabase project is connected.
// All mutations update this in-memory store and trigger re-renders
// via a simple event emitter pattern.
// =============================================================

import type {
  Company, Profile, Attendance, TimeOffBalance, TimeOffRequest,
  SalaryStructure, PayrollRecord, Notification, Document,
  EmployeeStatusToday, MyPay,
} from '@/types/database';
import { dicebearAvatar, computeNetPayLocal, generateTempPassword, padSeq } from '@/lib/utils';

// ---- Seed Data ----

export const DEMO_COMPANY: Company = {
  id: 'company-1',
  name: 'Acme Robotics',
  logo_url: null,
  login_id_prefix: 'AR',
  login_seq: 5,
  created_at: '2024-01-10T09:00:00Z',
};

export const DEMO_ADMIN: Profile = {
  id: 'user-admin-1',
  company_id: 'company-1',
  login_id: 'AR0001',
  full_name: 'Alex Rivera',
  email: 'alex@acmerobotics.com',
  role: 'admin',
  avatar_url: dicebearAvatar('Alex Rivera'),
  phone: '+91 98765 43210',
  address: '42 MG Road, Bengaluru, Karnataka 560001',
  dob: '1988-04-15',
  job_title: 'HR Manager',
  department: 'Human Resources',
  date_of_joining: '2022-03-01',
  is_email_verified: true,
  is_active: true,
  created_at: '2024-01-10T09:00:00Z',
  updated_at: '2024-01-10T09:00:00Z',
};

const employees: Profile[] = [
  {
    id: 'user-emp-2',
    company_id: 'company-1',
    login_id: 'AR0002',
    full_name: 'Priya Sharma',
    email: 'priya@acmerobotics.com',
    role: 'employee',
    avatar_url: dicebearAvatar('Priya Sharma'),
    phone: '+91 87654 32109',
    address: '15 Koramangala, Bengaluru 560034',
    dob: '1993-07-22',
    job_title: 'Software Engineer',
    department: 'Engineering',
    date_of_joining: '2022-06-15',
    is_email_verified: true,
    is_active: true,
    created_at: '2024-01-10T10:00:00Z',
    updated_at: '2024-01-10T10:00:00Z',
  },
  {
    id: 'user-emp-3',
    company_id: 'company-1',
    login_id: 'AR0003',
    full_name: 'Karan Mehta',
    email: 'karan@acmerobotics.com',
    role: 'employee',
    avatar_url: dicebearAvatar('Karan Mehta'),
    phone: '+91 76543 21098',
    address: '8 Indiranagar, Bengaluru 560038',
    dob: '1990-12-05',
    job_title: 'Product Designer',
    department: 'Design',
    date_of_joining: '2023-01-10',
    is_email_verified: true,
    is_active: true,
    created_at: '2024-01-10T11:00:00Z',
    updated_at: '2024-01-10T11:00:00Z',
  },
  {
    id: 'user-emp-4',
    company_id: 'company-1',
    login_id: 'AR0004',
    full_name: 'Sneha Patel',
    email: 'sneha@acmerobotics.com',
    role: 'employee',
    avatar_url: dicebearAvatar('Sneha Patel'),
    phone: '+91 65432 10987',
    address: '22 HSR Layout, Bengaluru 560102',
    dob: '1995-02-18',
    job_title: 'Marketing Lead',
    department: 'Marketing',
    date_of_joining: '2023-04-01',
    is_email_verified: true,
    is_active: true,
    created_at: '2024-01-10T12:00:00Z',
    updated_at: '2024-01-10T12:00:00Z',
  },
  {
    id: 'user-emp-5',
    company_id: 'company-1',
    login_id: 'AR0005',
    full_name: 'Rahul Gupta',
    email: 'rahul@acmerobotics.com',
    role: 'employee',
    avatar_url: dicebearAvatar('Rahul Gupta'),
    phone: '+91 54321 09876',
    address: '5 Whitefield, Bengaluru 560066',
    dob: '1991-09-30',
    job_title: 'Backend Engineer',
    department: 'Engineering',
    date_of_joining: '2022-09-05',
    is_email_verified: true,
    is_active: true,
    created_at: '2024-01-10T13:00:00Z',
    updated_at: '2024-01-10T13:00:00Z',
  },
];

// In-memory mutable store
const store = {
  company: { ...DEMO_COMPANY },
  profiles: [DEMO_ADMIN, ...employees] as Profile[],
  notifications: [] as Notification[],
  timeOffRequests: [] as TimeOffRequest[],
  attendance: [] as Attendance[],
  documents: [] as Document[],
  payrollRecords: [] as PayrollRecord[],
};

// Generate seed attendance for the current month
function seedAttendance() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();

  const allProfiles = store.profiles;
  for (const profile of allProfiles) {
    for (let day = 1; day < today; day++) {
      const date = new Date(year, month, day);
      const dateStr = date.toISOString().split('T')[0];
      const isWeekend = date.getDay() === 0 || date.getDay() === 6;
      if (isWeekend) continue;

      const checkInHour = 8 + Math.floor(Math.random() * 2);
      const checkInMin = Math.floor(Math.random() * 30);
      const workHours = 7.5 + Math.random() * 2.5;
      const checkOutTime = new Date(date);
      checkOutTime.setHours(checkInHour + Math.floor(workHours));
      checkOutTime.setMinutes(checkInMin + Math.round((workHours % 1) * 60));

      const checkIn = new Date(date);
      checkIn.setHours(checkInHour, checkInMin, 0, 0);

      const wh = Math.round(((checkOutTime.getTime() - checkIn.getTime()) / 3600000) * 100) / 100;
      const eh = Math.max(0, Math.round((wh - 8) * 100) / 100);

      store.attendance.push({
        id: `att-${profile.id}-${dateStr}`,
        profile_id: profile.id,
        date: dateStr,
        check_in: checkIn.toISOString(),
        check_out: checkOutTime.toISOString(),
        work_hours: wh,
        extra_hours: eh,
        status: 'present',
        created_at: checkIn.toISOString(),
      });
    }

    // Today: checked-in but not out yet (for admin)
    if (profile.id === DEMO_ADMIN.id) {
      const todayStr = now.toISOString().split('T')[0];
      const checkIn = new Date();
      checkIn.setHours(9, 15, 0, 0);
      store.attendance.push({
        id: `att-${profile.id}-${todayStr}`,
        profile_id: profile.id,
        date: todayStr,
        check_in: checkIn.toISOString(),
        check_out: null,
        work_hours: 0,
        extra_hours: 0,
        status: 'present',
        created_at: checkIn.toISOString(),
      });
    }
  }
}

// Generate seed salary structures
const salaryStructures: SalaryStructure[] = store.profiles.map((p, i) => ({
  id: `sal-${p.id}`,
  profile_id: p.id,
  wage_amount: 80000 + i * 15000,
  wage_type: 'monthly',
  components: [
    { name: 'Base', category: 'earning', type: 'percent', value: 40, of: 'wage' },
    { name: 'HRA', category: 'earning', type: 'percent', value: 20, of: 'wage' },
    { name: 'Special Allowance', category: 'earning', type: 'percent', value: 30, of: 'wage' },
    { name: 'PF', category: 'deduction', type: 'percent', value: 12, of: 'base' },
    { name: 'Professional Tax', category: 'deduction', type: 'fixed', value: 200, of: 'wage' },
  ],
  effective_from: '2024-04-01',
  created_at: '2024-04-01T00:00:00Z',
}));

// Generate seed time-off balances
const timeOffBalances: TimeOffBalance[] = [];
const currentYear = new Date().getFullYear();
for (const profile of store.profiles) {
  timeOffBalances.push(
    { id: `tob-${profile.id}-paid`, profile_id: profile.id, time_off_type: 'paid', year: currentYear, allocated_days: 18, used_days: Math.floor(Math.random() * 5) },
    { id: `tob-${profile.id}-sick`, profile_id: profile.id, time_off_type: 'sick', year: currentYear, allocated_days: 10, used_days: Math.floor(Math.random() * 3) },
    { id: `tob-${profile.id}-unpaid`, profile_id: profile.id, time_off_type: 'unpaid', year: currentYear, allocated_days: 5, used_days: 0 },
  );
}

// Seed some time-off requests
store.timeOffRequests = [
  {
    id: 'tor-1',
    profile_id: 'user-emp-2',
    time_off_type: 'paid',
    start_date: '2025-08-25',
    end_date: '2025-08-26',
    days_requested: 2,
    remarks: 'Family event',
    attachment_url: null,
    status: 'pending',
    reviewed_by: null,
    review_comment: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'tor-2',
    profile_id: 'user-emp-3',
    time_off_type: 'sick',
    start_date: '2025-08-20',
    end_date: '2025-08-21',
    days_requested: 2,
    remarks: 'Fever and flu',
    attachment_url: null,
    status: 'approved',
    reviewed_by: 'user-admin-1',
    review_comment: 'Get well soon!',
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    updated_at: new Date(Date.now() - 86400000).toISOString(),
  },
];

// Seed notifications
store.notifications = [
  {
    id: 'notif-1',
    profile_id: DEMO_ADMIN.id,
    message: 'Priya Sharma submitted a leave request for Aug 25-26.',
    is_read: false,
    created_at: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'notif-2',
    profile_id: DEMO_ADMIN.id,
    message: 'Payroll for July 2025 has been generated successfully.',
    is_read: false,
    created_at: new Date(Date.now() - 7200000).toISOString(),
  },
  {
    id: 'notif-3',
    profile_id: DEMO_ADMIN.id,
    message: 'Karan Mehta updated their profile information.',
    is_read: true,
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
];

seedAttendance();

// ---- Event Emitter for re-renders ----
type Listener = () => void;
const listeners = new Set<Listener>();
export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
function emit() { listeners.forEach(fn => fn()); }

// ================================================================
// MOCK API — mirrors what the Supabase queries return
// ================================================================

export const mockDb = {
  // ---- AUTH ----
  async signIn(loginId: string, password: string): Promise<{ profile: Profile; company: Company } | null> {
    void password; // In demo, any password works
    const profile = store.profiles.find(
      p => p.login_id === loginId.toUpperCase() || p.email === loginId
    );
    if (!profile) return null;
    return { profile, company: store.company };
  },

  async signUp(params: {
    companyName: string;
    prefix: string;
    adminName: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<{ profile: Profile; company: Company; tempPassword?: string }> {
    const company: Company = {
      id: `company-${Date.now()}`,
      name: params.companyName,
      logo_url: null,
      login_id_prefix: params.prefix,
      login_seq: 1,
      created_at: new Date().toISOString(),
    };
    const profile: Profile = {
      id: `user-${Date.now()}`,
      company_id: company.id,
      login_id: `${params.prefix}0001`,
      full_name: params.adminName,
      email: params.email,
      role: 'admin',
      avatar_url: dicebearAvatar(params.adminName),
      phone: params.phone,
      address: null,
      dob: null,
      job_title: 'HR Administrator',
      department: 'Human Resources',
      date_of_joining: new Date().toISOString().split('T')[0],
      is_email_verified: true,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    store.company = company;
    store.profiles = [profile];
    emit();
    return { profile, company };
  },

  // ---- PROFILES ----
  getProfiles(): Profile[] {
    return store.profiles;
  },

  getProfile(id: string): Profile | undefined {
    return store.profiles.find(p => p.id === id);
  },

  updateProfile(id: string, updates: Partial<Profile>): Profile | undefined {
    const idx = store.profiles.findIndex(p => p.id === id);
    if (idx === -1) return undefined;
    store.profiles[idx] = { ...store.profiles[idx], ...updates, updated_at: new Date().toISOString() };
    emit();
    return store.profiles[idx];
  },

  addEmployee(data: {
    fullName: string;
    email: string;
    jobTitle: string;
    department: string;
    phone: string;
    address: string;
    dob: string;
    dateOfJoining: string;
  }): { profile: Profile; tempPassword: string } {
    const company = store.company;
    company.login_seq += 1;
    const loginId = `${company.login_id_prefix}${padSeq(company.login_seq)}`;
    const tempPassword = generateTempPassword();
    const profile: Profile = {
      id: `user-${Date.now()}`,
      company_id: company.id,
      login_id: loginId,
      full_name: data.fullName,
      email: data.email,
      role: 'employee',
      avatar_url: dicebearAvatar(data.fullName),
      phone: data.phone,
      address: data.address,
      dob: data.dob || null,
      job_title: data.jobTitle,
      department: data.department,
      date_of_joining: data.dateOfJoining || new Date().toISOString().split('T')[0],
      is_email_verified: false,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    store.profiles.push(profile);
    // Seed time-off balances for new employee
    timeOffBalances.push(
      { id: `tob-${profile.id}-paid`, profile_id: profile.id, time_off_type: 'paid', year: currentYear, allocated_days: 18, used_days: 0 },
      { id: `tob-${profile.id}-sick`, profile_id: profile.id, time_off_type: 'sick', year: currentYear, allocated_days: 10, used_days: 0 },
      { id: `tob-${profile.id}-unpaid`, profile_id: profile.id, time_off_type: 'unpaid', year: currentYear, allocated_days: 5, used_days: 0 },
    );
    emit();
    return { profile, tempPassword };
  },

  // ---- EMPLOYEE STATUS TODAY ----
  getEmployeeStatusToday(): EmployeeStatusToday[] {
    const todayStr = new Date().toISOString().split('T')[0];
    return store.profiles.map(p => {
      const att = store.attendance.find(a => a.profile_id === p.id && a.date === todayStr);
      const onLeave = store.timeOffRequests.some(
        r => r.profile_id === p.id && r.status === 'approved' &&
          todayStr >= r.start_date && todayStr <= r.end_date
      );
      let statusColor: 'green' | 'yellow' | 'red' = 'red';
      if (att?.check_in) statusColor = 'green';
      else if (onLeave) statusColor = 'yellow';
      return {
        profile_id: p.id,
        company_id: p.company_id,
        check_in: att?.check_in ?? null,
        check_out: att?.check_out ?? null,
        status_color: statusColor,
      };
    });
  },

  // ---- ATTENDANCE ----
  getAttendance(profileId: string, year: number, month: number): Attendance[] {
    return store.attendance.filter(a => {
      const d = new Date(a.date);
      return a.profile_id === profileId && d.getFullYear() === year && d.getMonth() + 1 === month;
    });
  },

  getAllAttendanceForDate(date: string): (Attendance & { profile: Profile })[] {
    const atts = store.attendance.filter(a => a.date === date);
    return atts.map(a => ({
      ...a,
      profile: store.profiles.find(p => p.id === a.profile_id)!,
    }));
  },

  getTodayAttendance(profileId: string): Attendance | undefined {
    const todayStr = new Date().toISOString().split('T')[0];
    return store.attendance.find(a => a.profile_id === profileId && a.date === todayStr);
  },

  checkIn(profileId: string): Attendance {
    const todayStr = new Date().toISOString().split('T')[0];
    const existing = store.attendance.find(a => a.profile_id === profileId && a.date === todayStr);
    if (existing) return existing;
    const att: Attendance = {
      id: `att-${profileId}-${todayStr}`,
      profile_id: profileId,
      date: todayStr,
      check_in: new Date().toISOString(),
      check_out: null,
      work_hours: 0,
      extra_hours: 0,
      status: 'present',
      created_at: new Date().toISOString(),
    };
    store.attendance.push(att);
    emit();
    return att;
  },

  checkOut(profileId: string): Attendance | undefined {
    const todayStr = new Date().toISOString().split('T')[0];
    const att = store.attendance.find(a => a.profile_id === profileId && a.date === todayStr);
    if (!att || !att.check_in) return undefined;
    att.check_out = new Date().toISOString();
    const wh = (new Date(att.check_out).getTime() - new Date(att.check_in).getTime()) / 3600000;
    att.work_hours = Math.round(wh * 100) / 100;
    att.extra_hours = Math.max(0, Math.round((wh - 8) * 100) / 100);
    emit();
    return att;
  },

  // ---- TIME OFF BALANCES ----
  getTimeOffBalances(profileId: string): TimeOffBalance[] {
    return timeOffBalances.filter(b => b.profile_id === profileId && b.year === currentYear);
  },

  updateTimeOffBalance(profileId: string, type: string, delta: number) {
    const bal = timeOffBalances.find(b => b.profile_id === profileId && b.time_off_type === type && b.year === currentYear);
    if (bal) { bal.used_days += delta; emit(); }
  },

  // ---- TIME OFF REQUESTS ----
  getTimeOffRequests(profileId?: string): (TimeOffRequest & { profile?: Profile })[] {
    const reqs = profileId
      ? store.timeOffRequests.filter(r => r.profile_id === profileId)
      : store.timeOffRequests;
    return reqs.map(r => ({ ...r, profile: store.profiles.find(p => p.id === r.profile_id) }));
  },

  createTimeOffRequest(data: Omit<TimeOffRequest, 'id' | 'days_requested' | 'status' | 'reviewed_by' | 'review_comment' | 'created_at' | 'updated_at'>): TimeOffRequest {
    const start = new Date(data.start_date);
    const end = new Date(data.end_date);
    const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    const req: TimeOffRequest = {
      ...data,
      id: `tor-${Date.now()}`,
      days_requested: days,
      status: 'pending',
      reviewed_by: null,
      review_comment: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    store.timeOffRequests.push(req);
    emit();
    return req;
  },

  reviewTimeOffRequest(id: string, status: 'approved' | 'rejected', reviewerId: string, comment?: string): TimeOffRequest | undefined {
    const req = store.timeOffRequests.find(r => r.id === id);
    if (!req) return undefined;
    req.status = status;
    req.reviewed_by = reviewerId;
    req.review_comment = comment ?? null;
    req.updated_at = new Date().toISOString();
    if (status === 'approved') {
      this.updateTimeOffBalance(req.profile_id, req.time_off_type, req.days_requested);
    }
    // Notify employee
    const profile = store.profiles.find(p => p.id === req.profile_id);
    store.notifications.push({
      id: `notif-${Date.now()}`,
      profile_id: req.profile_id,
      message: `Your ${req.time_off_type} leave request for ${req.start_date} – ${req.end_date} has been ${status}.${comment ? ' Note: ' + comment : ''}`,
      is_read: false,
      created_at: new Date().toISOString(),
    });
    void profile;
    emit();
    return req;
  },

  // ---- SALARY STRUCTURES ----
  getSalaryStructures(): SalaryStructure[] { return salaryStructures; }
  ,
  getSalaryStructure(profileId: string): SalaryStructure | undefined {
    return salaryStructures
      .filter(s => s.profile_id === profileId)
      .sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0];
  },

  createSalaryStructure(data: Omit<SalaryStructure, 'id' | 'created_at'>): SalaryStructure {
    const s: SalaryStructure = { ...data, id: `sal-${Date.now()}`, created_at: new Date().toISOString() };
    salaryStructures.push(s);
    emit();
    return s;
  },

  // ---- MY PAY (employee-facing view) ----
  getMyPay(profileId: string): MyPay | undefined {
    const s = this.getSalaryStructure(profileId);
    if (!s) return undefined;
    return {
      profile_id: profileId,
      wage_amount: s.wage_amount,
      wage_type: s.wage_type,
      net_pay: computeNetPayLocal(s.wage_amount, s.components),
      effective_from: s.effective_from,
    };
  },

  // ---- PAYROLL ----
  getPayrollRecords(profileId?: string): (PayrollRecord & { profile?: Profile })[] {
    const records = profileId
      ? store.payrollRecords.filter(r => r.profile_id === profileId)
      : store.payrollRecords;
    return records.map(r => ({ ...r, profile: store.profiles.find(p => p.id === r.profile_id) }));
  },

  generatePayroll(month: number, year: number, adminId: string): PayrollRecord[] {
    void adminId;
    const generated: PayrollRecord[] = [];
    for (const profile of store.profiles) {
      const existing = store.payrollRecords.find(
        r => r.profile_id === profile.id && r.month === month && r.year === year
      );
      if (existing) continue;

      const salary = this.getSalaryStructure(profile.id);
      if (!salary) continue;

      const totalDays = new Date(year, month, 0).getDate();
      const presentDays = store.attendance.filter(a => {
        const d = new Date(a.date);
        return a.profile_id === profile.id && d.getFullYear() === year && d.getMonth() + 1 === month && a.status === 'present';
      }).length;
      const unpaidLeaveDays = store.timeOffRequests
        .filter(r => r.profile_id === profile.id && r.status === 'approved' && r.time_off_type === 'unpaid')
        .reduce((sum, r) => sum + r.days_requested, 0);

      const payableDays = Math.max(0, presentDays - unpaidLeaveDays);
      const grossNetPay = computeNetPayLocal(salary.wage_amount, salary.components);
      const netPay = Math.round((grossNetPay * payableDays / totalDays) * 100) / 100;

      const record: PayrollRecord = {
        id: `pay-${profile.id}-${year}-${month}`,
        profile_id: profile.id,
        month,
        year,
        total_days: totalDays,
        payable_days: payableDays,
        net_pay: netPay,
        slip_url: null,
        status: 'generated',
        created_at: new Date().toISOString(),
      };
      store.payrollRecords.push(record);
      generated.push(record);
    }
    emit();
    return generated;
  },

  // ---- NOTIFICATIONS ----
  getNotifications(profileId: string): Notification[] {
    return store.notifications
      .filter(n => n.profile_id === profileId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  markNotificationRead(id: string) {
    const n = store.notifications.find(n => n.id === id);
    if (n) { n.is_read = true; emit(); }
  },

  markAllNotificationsRead(profileId: string) {
    store.notifications
      .filter(n => n.profile_id === profileId)
      .forEach(n => n.is_read = true);
    emit();
  },

  // ---- DOCUMENTS ----
  getDocuments(profileId: string): Document[] {
    return store.documents.filter(d => d.profile_id === profileId);
  },

  addDocument(doc: Omit<Document, 'id' | 'uploaded_at'>): Document {
    const d: Document = { ...doc, id: `doc-${Date.now()}`, uploaded_at: new Date().toISOString() };
    store.documents.push(d);
    emit();
    return d;
  },

  deleteDocument(id: string) {
    const idx = store.documents.findIndex(d => d.id === id);
    if (idx !== -1) { store.documents.splice(idx, 1); emit(); }
  },

  // ---- Analytics ----
  getAttendanceStats(month: number, year: number) {
    const totalDays = new Date(year, month, 0).getDate();
    const workDays = Array.from({ length: totalDays }, (_, i) => {
      const d = new Date(year, month - 1, i + 1);
      return d.getDay() !== 0 && d.getDay() !== 6;
    }).filter(Boolean).length;

    return store.profiles.map(p => {
      const present = store.attendance.filter(a => {
        const d = new Date(a.date);
        return a.profile_id === p.id && d.getFullYear() === year && d.getMonth() + 1 === month;
      }).length;
      return {
        name: p.full_name.split(' ')[0],
        department: p.department || 'N/A',
        attendance_pct: workDays > 0 ? Math.round((present / workDays) * 100) : 0,
      };
    });
  },

  getDepartmentHeadcount() {
    const depts: Record<string, number> = {};
    for (const p of store.profiles) {
      const dept = p.department || 'Uncategorized';
      depts[dept] = (depts[dept] || 0) + 1;
    }
    return Object.entries(depts).map(([name, count]) => ({ name, count }));
  },

  getTimeOffStats() {
    const stats: Record<string, number> = { paid: 0, sick: 0, unpaid: 0 };
    for (const r of store.timeOffRequests) {
      if (r.status === 'approved') stats[r.time_off_type] += r.days_requested;
    }
    return Object.entries(stats).map(([name, value]) => ({ name, value }));
  },
};

export default mockDb;
