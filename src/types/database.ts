// =============================================================
// Dayflow HRMS — Database TypeScript Types
// Auto-generated from the Supabase schema definition
// =============================================================

export type UserRole = 'admin' | 'employee';
export type AttendanceStatus = 'present' | 'absent' | 'half_day' | 'leave';
export type TimeOffType = 'paid' | 'sick' | 'unpaid';
export type TimeOffStatus = 'pending' | 'approved' | 'rejected';
export type WageType = 'monthly' | 'yearly';
export type ComponentCategory = 'earning' | 'deduction';

export interface Company {
  id: string;
  name: string;
  logo_url: string | null;
  login_id_prefix: string;
  login_seq: number;
  created_at: string;
}

export interface Profile {
  id: string;
  company_id: string;
  login_id: string;
  full_name: string;
  email: string;
  role: UserRole;
  avatar_url: string | null;
  phone: string | null;
  address: string | null;
  dob: string | null;
  job_title: string | null;
  department: string | null;
  date_of_joining: string;
  is_email_verified: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Document {
  id: string;
  profile_id: string;
  doc_type: string;
  file_url: string;
  uploaded_at: string;
}

export interface Attendance {
  id: string;
  profile_id: string;
  date: string;
  check_in: string | null;
  check_out: string | null;
  work_hours: number;
  extra_hours: number;
  status: AttendanceStatus;
  created_at: string;
}

export interface TimeOffBalance {
  id: string;
  profile_id: string;
  time_off_type: TimeOffType;
  year: number;
  allocated_days: number;
  used_days: number;
}

export interface TimeOffRequest {
  id: string;
  profile_id: string;
  time_off_type: TimeOffType;
  start_date: string;
  end_date: string;
  days_requested: number;
  remarks: string | null;
  attachment_url: string | null;
  status: TimeOffStatus;
  reviewed_by: string | null;
  review_comment: string | null;
  created_at: string;
  updated_at: string;
}

export interface SalaryComponent {
  name: string;
  category: ComponentCategory;
  type: 'percent' | 'fixed';
  value: number;
  of: 'wage' | 'base';
}

export interface SalaryStructure {
  id: string;
  profile_id: string;
  wage_amount: number;
  wage_type: WageType;
  components: SalaryComponent[];
  effective_from: string;
  created_at: string;
}

export interface PayrollRecord {
  id: string;
  profile_id: string;
  month: number;
  year: number;
  total_days: number;
  payable_days: number;
  net_pay: number;
  slip_url: string | null;
  status: string;
  created_at: string;
}

export interface Notification {
  id: string;
  profile_id: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

// ---- View Types ----
export interface EmployeeStatusToday {
  profile_id: string;
  company_id: string;
  check_in: string | null;
  check_out: string | null;
  status_color: 'green' | 'yellow' | 'red';
}

export interface MyPay {
  profile_id: string;
  wage_amount: number;
  wage_type: WageType;
  net_pay: number;
  effective_from: string;
}

// ---- Extended types (joins) ----
export interface ProfileWithStatus extends Profile {
  status_color?: 'green' | 'yellow' | 'red';
  company?: Company;
}

export interface TimeOffRequestWithProfile extends TimeOffRequest {
  profile?: Profile;
}

export interface PayrollRecordWithProfile extends PayrollRecord {
  profile?: Profile;
}

export interface AttendanceWithProfile extends Attendance {
  profile?: Profile;
}
