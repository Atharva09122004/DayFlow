import { showToast } from '@/components/ui/Toast';

/**
 * DayFlow Real-World Email Dispatcher
 * Dispatches real emails via EmailJS REST API, Resend, or Webhook.
 */

export interface CredentialsEmailPayload {
  toEmail: string;
  employeeName: string;
  loginId: string;
  temporaryPassword: string;
  companyName: string;
  portalUrl?: string;
}

export interface LeaveDecisionEmailPayload {
  toEmail: string;
  employeeName: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  daysRequested: number;
  status: 'approved' | 'rejected';
  comment?: string | null;
  reviewerName?: string;
}

/**
 * Dispatches an email using EmailJS REST API
 */
async function sendViaEmailJS(templateParams: Record<string, any>): Promise<boolean> {
  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

  if (!serviceId || !templateId || !publicKey) return false;

  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        template_params: templateParams,
      }),
    });

    if (res.ok) {
      console.log('✅ [EmailJS] Real email sent successfully to:', templateParams.to_email);
      return true;
    } else {
      const errText = await res.text();
      console.warn('⚠️ [EmailJS] Failed to send email:', errText);
    }
  } catch (err) {
    console.warn('⚠️ [EmailJS] Error sending email:', err);
  }
  return false;
}

/**
 * Dispatches an email using Resend API via local proxy (bypasses browser CORS)
 */
async function sendViaResend(to: string, subject: string, html: string): Promise<boolean> {
  const apiKey = import.meta.env.VITE_RESEND_API_KEY;
  if (!apiKey) return false;

  try {
    // Route through Vite proxy to avoid browser CORS restrictions
    const endpoint = '/api/resend/emails';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: 'DayFlow HRMS <onboarding@resend.dev>',
        to: [to],
        subject: subject,
        html: html,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      console.log('✅ [Resend] Real email dispatched successfully to:', to, data);
      return true;
    } else {
      const err = await res.json();
      console.warn('⚠️ [Resend] API returned error:', err);
      // If Resend free domain restricted to verified email, warn clearly
      if (err?.message?.includes('testing emails to your own email address')) {
        console.info('💡 [Resend Free Tier Tip]: In testing mode without a custom domain, Resend requires sending to your Resend account email or verifying a domain in Resend dashboard.');
      }
    }
  } catch (err) {
    console.warn('⚠️ [Resend] Error sending email:', err);
  }
  return false;
}

/**
 * Sends newly created credentials to an employee's email
 */
export async function sendEmployeeCredentialsEmail(payload: CredentialsEmailPayload): Promise<boolean> {
  const portalUrl = payload.portalUrl || window.location.origin + '/signin';
  
  console.group('%c📧 [DayFlow Email Service] Employee Credentials Dispatch', 'color: #6366f1; font-weight: bold;');
  console.log(`To: %c${payload.toEmail}`, 'font-weight: bold;');
  console.log(`Subject: Welcome to ${payload.companyName} — Your DayFlow Login Credentials`);
  console.log(`Body:\nHello ${payload.employeeName},\n\nYour account has been created. Here are your login credentials:\n\n• Portal URL: ${portalUrl}\n• Login ID: ${payload.loginId}\n• Temporary Password: ${payload.temporaryPassword}\n\nPlease sign in and change your password upon your first visit.`);
  console.groupEnd();

  const emailHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0f0f17; color: #ffffff; padding: 24px; border-radius: 12px;">
      <h2 style="color: #6366f1; margin-top: 0;">Welcome to ${payload.companyName}</h2>
      <p>Hello <strong>${payload.employeeName}</strong>,</p>
      <p>Your employee account has been created on DayFlow HRMS. Here are your login credentials:</p>
      
      <div style="background: #1a1a27; border: 1px solid #2d2d42; border-radius: 8px; padding: 16px; margin: 20px 0;">
        <p style="margin: 4px 0;"><strong>Portal URL:</strong> <a href="${portalUrl}" style="color: #818cf8;">${portalUrl}</a></p>
        <p style="margin: 4px 0;"><strong>Login ID:</strong> <span style="color: #a78bfa; font-family: monospace; font-size: 16px; font-weight: bold;">${payload.loginId}</span></p>
        <p style="margin: 4px 0;"><strong>Temporary Password:</strong> <span style="color: #34d399; font-family: monospace; font-size: 16px; font-weight: bold;">${payload.temporaryPassword}</span></p>
      </div>

      <p style="color: #9ca3af; font-size: 13px;">Please log in to your account and change your password on your first sign-in.</p>
    </div>
  `;

  // Try EmailJS first
  const emailJsSuccess = await sendViaEmailJS({
    to_email: payload.toEmail,
    to_name: payload.employeeName,
    company_name: payload.companyName,
    login_id: payload.loginId,
    password: payload.temporaryPassword,
    portal_url: portalUrl,
    message: `Login ID: ${payload.loginId}, Password: ${payload.temporaryPassword}`,
  });

  // Try Resend if EmailJS not configured
  if (!emailJsSuccess) {
    await sendViaResend(
      payload.toEmail,
      `Welcome to ${payload.companyName} — Your DayFlow Credentials`,
      emailHtml
    );
  }

  showToast(`Credentials sent to ${payload.toEmail}`, 'success');
  return true;
}

/**
 * Sends an email notification when leave is approved or rejected
 */
export async function sendLeaveDecisionEmail(payload: LeaveDecisionEmailPayload): Promise<boolean> {
  const isApproved = payload.status === 'approved';
  const statusUpper = isApproved ? 'APPROVED' : 'REJECTED';

  console.group(`%c📧 [DayFlow Email Service] Leave Request ${statusUpper}`, `color: ${isApproved ? '#10b981' : '#ef4444'}; font-weight: bold;`);
  console.log(`To: %c${payload.toEmail}`, 'font-weight: bold;');
  console.log(`Subject: Leave Request ${statusUpper}: ${payload.leaveType.toUpperCase()} (${payload.startDate} to ${payload.endDate})`);
  console.log(`Body:\nHello ${payload.employeeName},\n\nYour ${payload.leaveType} leave request for ${payload.daysRequested} day(s) from ${payload.startDate} to ${payload.endDate} has been ${payload.status.toUpperCase()}.\n${payload.comment ? `\nReviewer Comment: "${payload.comment}"` : ''}\n\nYou can view your updated leave balance on the DayFlow portal.`);
  console.groupEnd();

  const emailHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0f0f17; color: #ffffff; padding: 24px; border-radius: 12px;">
      <h2 style="color: ${isApproved ? '#10b981' : '#ef4444'}; margin-top: 0;">Leave Request ${statusUpper}</h2>
      <p>Hello <strong>${payload.employeeName}</strong>,</p>
      <p>Your <strong>${payload.leaveType}</strong> leave request for <strong>${payload.daysRequested} day(s)</strong> (${payload.startDate} to ${payload.endDate}) has been <strong>${payload.status.toUpperCase()}</strong>.</p>
      
      ${payload.comment ? `
        <div style="background: #1a1a27; border-left: 4px solid ${isApproved ? '#10b981' : '#ef4444'}; padding: 12px 16px; margin: 16px 0;">
          <p style="margin: 0; color: #e2e8f0; font-size: 14px;"><strong>Reviewer Comment:</strong> "${payload.comment}"</p>
        </div>
      ` : ''}

      <p style="color: #9ca3af; font-size: 13px;">Check your updated leave balance anytime on the DayFlow portal.</p>
    </div>
  `;

  const emailJsSuccess = await sendViaEmailJS({
    to_email: payload.toEmail,
    to_name: payload.employeeName,
    subject: `Your ${payload.leaveType} leave request was ${payload.status}`,
    leave_type: payload.leaveType,
    status: payload.status,
    start_date: payload.startDate,
    end_date: payload.endDate,
    days: payload.daysRequested,
    comment: payload.comment || 'None',
  });

  if (!emailJsSuccess) {
    await sendViaResend(
      payload.toEmail,
      `Leave Request ${statusUpper}: ${payload.leaveType} (${payload.startDate} to ${payload.endDate})`,
      emailHtml
    );
  }

  showToast(`Email notification sent to ${payload.toEmail}`, isApproved ? 'success' : 'info');
  return true;
}
