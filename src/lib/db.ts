// =============================================================
// Dayflow HRMS — Central Supabase Data Access Layer
// All app data goes through these async functions.
// =============================================================

import { supabase } from './supabase';
import { sendEmployeeCredentialsEmail, sendLeaveDecisionEmail } from './email';
import type {
  Profile, Company, Attendance, TimeOffBalance, TimeOffRequest,
  SalaryStructure, SalaryComponent, PayrollRecord, Document,
  EmployeeStatusToday, MyPay,
} from '@/types/database';

// ---- PROFILES ----

export async function getProfiles(companyId: string): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('company_id', companyId)
    .eq('is_active', true)
    .order('full_name');
  if (error) throw error;
  return data ?? [];
}

export async function getProfile(id: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) return null;
  return data;
}

export async function updateProfile(id: string, updates: Partial<Profile>): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

/** Admin adds an employee.
 *  Steps:
 *  1. Save admin session tokens
 *  2. auth.signUp() for new employee (replaces current session)
 *  3. Profile + leave balances created via SECURITY DEFINER RPC (bypasses RLS)
 *  4. Admin session restored via setSession()
 *  5. Dispatch credentials email
 */
export async function addEmployee(params: {
  fullName: string;
  email: string;
  jobTitle: string;
  department: string;
  phone: string;
  address: string;
  dob: string;
  dateOfJoining: string;
  companyId: string;
  tempPassword: string;
  loginId: string;
}): Promise<Profile> {
  // 1. Snapshot admin's current session so we can restore it after
  const { data: { session: adminSession } } = await supabase.auth.getSession();

  // 2. Create auth user for the new employee (this replaces the browser session)
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: params.email,
    password: params.tempPassword,
    options: { data: { full_name: params.fullName } },
  });
  if (authError || !authData.user) throw new Error(authError?.message ?? 'Auth sign-up failed');

  const avatarUrl = `https://api.dicebear.com/8.x/initials/svg?seed=${encodeURIComponent(params.fullName)}&backgroundColor=4f46e5,7c3aed`;

  // 3. Insert profile + leave balances via SECURITY DEFINER RPC.
  //    Runs as DB owner so RLS is bypassed regardless of current session.
  const { error: rpcError } = await supabase.rpc('add_employee_profile', {
    p_user_id:         authData.user.id,
    p_company_id:      params.companyId,
    p_login_id:        params.loginId,
    p_full_name:       params.fullName,
    p_email:           params.email,
    p_phone:           params.phone ?? '',
    p_address:         params.address ?? '',
    p_dob:             params.dob ?? '',
    p_job_title:       params.jobTitle,
    p_department:      params.department,
    p_date_of_joining: params.dateOfJoining,
    p_avatar_url:      avatarUrl,
  });
  if (rpcError) throw new Error(rpcError.message);

  // 4. Restore admin session (undo the session swap from signUp)
  if (adminSession) {
    await supabase.auth.setSession({
      access_token:  adminSession.access_token,
      refresh_token: adminSession.refresh_token,
    });
  }

  // 5. Fetch company name for email
  const { data: comp } = await supabase
    .from('companies')
    .select('name')
    .eq('id', params.companyId)
    .maybeSingle();

  // 6. Send credentials email
  sendEmployeeCredentialsEmail({
    toEmail: params.email,
    employeeName: params.fullName,
    loginId: params.loginId,
    temporaryPassword: params.tempPassword,
    companyName: comp?.name || 'DayFlow HRMS',
  }).catch(err => console.warn('Failed to send credentials email:', err));

  // 7. Return the newly created profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authData.user.id)
    .maybeSingle();

  return profile!;
}

// ---- ATTENDANCE ----

export async function getTodayAttendance(profileId: string): Promise<Attendance | null> {
  const today = new Date().toISOString().split('T')[0];
  const { data, error } = await supabase
    .from('attendance')
    .select('*')
    .eq('profile_id', profileId)
    .eq('date', today)
    .maybeSingle();
  if (error) return null;
  return data;
}

export async function checkIn(profileId: string): Promise<void> {
  const today = new Date().toISOString().split('T')[0];
  const now = new Date().toISOString();
  const { error } = await supabase
    .from('attendance')
    .upsert(
      { profile_id: profileId, date: today, check_in: now, status: 'present' },
      { onConflict: 'profile_id,date' }
    );
  if (error) throw error;
}

export async function checkOut(profileId: string): Promise<void> {
  const today = new Date().toISOString().split('T')[0];
  const now = new Date().toISOString();
  const { error } = await supabase
    .from('attendance')
    .update({ check_out: now })
    .eq('profile_id', profileId)
    .eq('date', today);
  if (error) throw error;
}

export async function getAttendance(
  profileId: string,
  year: number,
  month: number
): Promise<Attendance[]> {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endDate = new Date(year, month, 0).toISOString().split('T')[0];
  const { data, error } = await supabase
    .from('attendance')
    .select('*')
    .eq('profile_id', profileId)
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function getAllAttendanceForDate(date: string, companyId: string): Promise<Attendance[]> {
  // Fetch profiles in this company, then their attendance for the date
  const { data, error } = await supabase
    .from('attendance')
    .select('*, profiles!inner(company_id)')
    .eq('date', date)
    .eq('profiles.company_id', companyId);
  if (error) throw error;
  return (data ?? []) as unknown as Attendance[];
}

export async function getEmployeeStatusToday(companyId: string): Promise<EmployeeStatusToday[]> {
  const { data, error } = await supabase
    .from('employee_status_today')
    .select('*')
    .eq('company_id', companyId);
  if (error) return [];
  return data ?? [];
}

// ---- TIME OFF ----

export async function getTimeOffBalances(profileId: string): Promise<TimeOffBalance[]> {
  const year = new Date().getFullYear();
  const { data, error } = await supabase
    .from('time_off_balances')
    .select('*')
    .eq('profile_id', profileId)
    .eq('year', year);
  if (error) return [];
  return data ?? [];
}

export async function getTimeOffRequests(params?: {
  profileId?: string;
  companyId?: string;
  status?: string;
}): Promise<(TimeOffRequest & { profile?: Pick<Profile, 'full_name' | 'avatar_url' | 'login_id'> })[]> {
  try {
    // 1. Try fetching with explicit foreign key disambiguation
    let query = supabase
      .from('time_off_requests')
      .select('*, profile:profiles!profile_id(full_name, avatar_url, login_id)')
      .order('created_at', { ascending: false });

    if (params?.profileId) {
      query = query.eq('profile_id', params.profileId);
    }
    if (params?.status) {
      query = query.eq('status', params.status);
    }

    const { data, error } = await query;
    if (!error && data) {
      return data as unknown as (TimeOffRequest & { profile?: Pick<Profile, 'full_name' | 'avatar_url' | 'login_id'> })[];
    }

    // 2. Fallback: if embedding failed, query raw time_off_requests and fetch profiles separately
    console.warn('time_off_requests join error, attempting fallback:', error?.message);
    let fallbackQuery = supabase
      .from('time_off_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (params?.profileId) {
      fallbackQuery = fallbackQuery.eq('profile_id', params.profileId);
    }
    if (params?.status) {
      fallbackQuery = fallbackQuery.eq('status', params.status);
    }

    const { data: rawRequests, error: rawError } = await fallbackQuery;
    if (rawError || !rawRequests) {
      console.error('Failed to load time off requests:', rawError);
      return [];
    }

    // Fetch profiles for the requests
    const profileIds = Array.from(new Set(rawRequests.map(r => r.profile_id)));
    if (profileIds.length === 0) return [];

    const { data: profilesList } = await supabase
      .from('profiles')
      .select('id, full_name, avatar_url, login_id')
      .in('id', profileIds);

    const profileMap = new Map(profilesList?.map(p => [p.id, p]) ?? []);
    return rawRequests.map(r => ({
      ...r,
      profile: profileMap.get(r.profile_id),
    })) as (TimeOffRequest & { profile?: Pick<Profile, 'full_name' | 'avatar_url' | 'login_id'> })[];
  } catch (err) {
    console.error('getTimeOffRequests unexpected error:', err);
    return [];
  }
}

export async function createTimeOffRequest(params: {
  profile_id: string;
  time_off_type: string;
  start_date: string;
  end_date: string;
  remarks: string | null;
  attachment_url: string | null;
}): Promise<void> {
  // Validate remaining balance for non-unpaid leave types
  if (params.time_off_type !== 'unpaid') {
    const daysReq = Math.max(0, Math.round((new Date(params.end_date).getTime() - new Date(params.start_date).getTime()) / 86400000) + 1);
    const balances = await getTimeOffBalances(params.profile_id);
    const bal = balances.find(b => b.time_off_type === params.time_off_type);
    const remaining = bal ? Math.max(0, bal.allocated_days - bal.used_days) : 0;

    if (daysReq > remaining) {
      throw new Error(`Requested ${daysReq} days exceeds your available ${params.time_off_type} leave balance (${remaining} days remaining).`);
    }
  }

  const { error } = await supabase.from('time_off_requests').insert({
    profile_id: params.profile_id,
    time_off_type: params.time_off_type,
    start_date: params.start_date,
    end_date: params.end_date,
    remarks: params.remarks,
    attachment_url: params.attachment_url,
    status: 'pending',
  });
  if (error) {
    console.error('createTimeOffRequest error:', error);
    throw error;
  }
}

export async function reviewTimeOffRequest(
  id: string,
  status: 'approved' | 'rejected',
  reviewedBy: string,
  comment: string
): Promise<void> {
  // Fetch existing request with employee profile for email payload
  const { data: req } = await supabase
    .from('time_off_requests')
    .select('*, profile:profiles!profile_id(full_name, email)')
    .eq('id', id)
    .maybeSingle();

  const { error } = await supabase
    .from('time_off_requests')
    .update({
      status,
      reviewed_by: reviewedBy,
      review_comment: comment || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) throw error;

  // Send leave decision email
  if (req && (req as any).profile?.email) {
    const profile = (req as any).profile;
    sendLeaveDecisionEmail({
      toEmail: profile.email,
      employeeName: profile.full_name,
      leaveType: req.time_off_type,
      startDate: req.start_date,
      endDate: req.end_date,
      daysRequested: req.days_requested || 1,
      status,
      comment,
    }).catch(err => console.warn('Failed to send leave decision email:', err));
  }
}

// ---- SALARY / PAYROLL ----

export async function getSalaryStructure(profileId: string): Promise<SalaryStructure | null> {
  const { data, error } = await supabase
    .from('salary_structures')
    .select('*')
    .eq('profile_id', profileId)
    .order('effective_from', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return null;
  return data;
}

export async function saveSalaryStructure(params: {
  profile_id: string;
  wage_amount: number;
  wage_type: 'monthly' | 'yearly';
  components: SalaryComponent[];
  effective_from: string;
}): Promise<void> {
  const { error } = await supabase.from('salary_structures').insert(params);
  if (error) throw error;
}

export async function getMyPay(profileId: string): Promise<MyPay | null> {
  const { data, error } = await supabase
    .from('my_pay')
    .select('*')
    .eq('profile_id', profileId)
    .maybeSingle();
  if (error) return null;
  return data;
}

export async function getPayrollRecords(params?: {
  profileId?: string;
  month?: number;
  year?: number;
}): Promise<(PayrollRecord & { profile?: Pick<Profile, 'full_name' | 'department' | 'job_title' | 'avatar_url' | 'login_id'> })[]> {
  let query = supabase
    .from('payroll_records')
    .select('*, profile:profiles(full_name, department, job_title, avatar_url, login_id)')
    .order('year', { ascending: false })
    .order('month', { ascending: false });

  if (params?.profileId) query = query.eq('profile_id', params.profileId);
  if (params?.month) query = query.eq('month', params.month);
  if (params?.year) query = query.eq('year', params.year);

  const { data, error } = await query;
  if (error) return [];
  return (data ?? []) as unknown as (PayrollRecord & { profile?: Pick<Profile, 'full_name' | 'department' | 'job_title' | 'avatar_url' | 'login_id'> })[];
}

export async function generatePayroll(
  month: number,
  year: number,
  companyId: string
): Promise<number> {
  // Fetch all active employees with salary structures
  const profiles = await getProfiles(companyId);
  const totalDays = new Date(year, month, 0).getDate();

  let count = 0;
  for (const p of profiles) {
    // Skip if already generated
    const existing = await supabase
      .from('payroll_records')
      .select('id')
      .eq('profile_id', p.id)
      .eq('month', month)
      .eq('year', year)
      .maybeSingle();
    if (existing.data) continue;

    // Get salary structure
    const salary = await getSalaryStructure(p.id);
    if (!salary) continue;

    // Get attendance for payable days
    const att = await getAttendance(p.id, year, month);
    const presentDays = att.filter(a => a.status === 'present' || a.status === 'half_day').length;
    const halfDays = att.filter(a => a.status === 'half_day').length;
    const payableDays = presentDays - halfDays * 0.5;

    // Compute net pay using same logic as DB function
    const netPay = computeNetPayLocal(salary.wage_amount, salary.components as SalaryComponent[]);

    const { error } = await supabase.from('payroll_records').insert({
      profile_id: p.id,
      month,
      year,
      total_days: totalDays,
      payable_days: payableDays,
      net_pay: netPay,
      status: 'generated',
    });
    if (!error) count++;
  }
  return count;
}

// ---- DOCUMENTS ----

export async function getDocuments(profileId: string): Promise<Document[]> {
  const { data, error } = await supabase
    .from('documents')
    .select('*')
    .eq('profile_id', profileId)
    .order('uploaded_at', { ascending: false });
  if (error) return [];
  return data ?? [];
}

// ---- ANALYTICS ----

export async function getAttendanceStats(
  month: number,
  year: number,
  companyId: string
): Promise<{ name: string; attendance_pct: number }[]> {
  const profiles = await getProfiles(companyId);
  const totalWorkDays = getWorkDaysInMonth(year, month);
  const results: { name: string; attendance_pct: number }[] = [];

  for (const p of profiles) {
    const att = await getAttendance(p.id, year, month);
    const presentDays = att.filter(a => a.status === 'present').length;
    const pct = totalWorkDays > 0 ? Math.round((presentDays / totalWorkDays) * 100) : 0;
    results.push({ name: p.full_name.split(' ')[0], attendance_pct: pct });
  }
  return results;
}

export async function getDepartmentHeadcount(
  companyId: string
): Promise<{ name: string; count: number }[]> {
  const profiles = await getProfiles(companyId);
  const map: Record<string, number> = {};
  for (const p of profiles) {
    const dept = p.department || 'Other';
    map[dept] = (map[dept] ?? 0) + 1;
  }
  return Object.entries(map).map(([name, count]) => ({ name, count }));
}

export async function getTimeOffStats(
  companyId: string
): Promise<{ name: string; value: number }[]> {
  const profiles = await getProfiles(companyId);
  const ids = profiles.map(p => p.id);

  const { data } = await supabase
    .from('time_off_requests')
    .select('time_off_type, days_requested')
    .in('profile_id', ids)
    .eq('status', 'approved');

  const map: Record<string, number> = { paid: 0, sick: 0, unpaid: 0 };
  for (const r of data ?? []) {
    map[r.time_off_type] = (map[r.time_off_type] ?? 0) + Number(r.days_requested);
  }
  return Object.entries(map).map(([name, value]) => ({ name, value }));
}

// ---- LOCAL HELPERS ----

export function computeNetPayLocal(wage: number, components: SalaryComponent[]): number {
  const baseComp = components.find(c => c.name === 'Base');
  const baseAmount = baseComp
    ? baseComp.type === 'percent' ? wage * baseComp.value / 100 : baseComp.value
    : 0;

  let earnings = 0;
  let deductions = 0;
  for (const c of components) {
    let amt: number;
    if (c.type === 'fixed') {
      amt = c.value;
    } else if (c.of === 'base') {
      amt = baseAmount * c.value / 100;
    } else {
      amt = wage * c.value / 100;
    }
    if (c.category === 'earning') earnings += amt;
    else deductions += amt;
  }
  return Math.round((earnings - deductions) * 100) / 100;
}

function getWorkDaysInMonth(year: number, month: number): number {
  const days = new Date(year, month, 0).getDate();
  let count = 0;
  for (let d = 1; d <= days; d++) {
    const day = new Date(year, month - 1, d).getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count;
}
