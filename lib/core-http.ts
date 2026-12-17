export interface Organization { id: string; name: string; roles: string[]; require_staff_mfa: boolean }
export interface SessionUser { id: string; name: string; email: string; organization_id: string | null; organizations: Organization[]; roles: string[]; aal: string; mfa_required: boolean }
export interface TaskRecord {
  record_id: string; platform: string; source: string; client_name: string; inquiry: string; ai_draft: string | null;
  status: string; assigned_operator: string | null; represented_employee_id: string | null; assigned_freelancer_id: string | null;
  payment_status: string; delivery_status: string; operator_notes: string | null; version: number; created_at: string;
}
export interface Page<T> { items: T[]; total: number; page: number; limit: number }
export interface Member { id: string; name: string; email: string; roles: string[]; active: boolean; version: number }
const messages: Record<string,string> = {
  portal_review_required: 'Review the saved portal draft before posting. A draft or review alone is not a posted reply.',
  notification_context_changed: 'This notification no longer matches the current conversation or assignment. Refresh and review the current work.',
  conversation_changed: 'A client replied after this draft was saved. Save a new draft using the current conversation before reviewing.',
  direct_conversation_only: 'This request must use its permitted source-platform conversation. Direct portal messaging is unavailable.',
  invalid_participant: 'Choose a current active client and VA from this organization.',
  pricing_scope_unknown: 'This receipt uses a different model or pricing scope. Keep the hold for account review; do not apply the configured standard price.',
  generation_disabled: 'There are no current owner-approved generation settings. Ask your owner to review the configuration.',
  employee_evidence_required: 'Approval needs an active employee with reviewed facts and current availability. Save a new draft using the current evidence first.',
  invalid_transition: 'This review decision is closed or already recorded. Save a new draft version to reopen review.',
  invalid_session: 'Your session has ended. Sign in again.', invalid_credentials_or_code: 'The credentials or verification code were not accepted.',
  membership_required: 'This account has no active Novesix membership. Ask the organization owner for an invitation.',
  forbidden: 'Your account cannot perform this action.', mfa_required: 'Verify your authenticator before continuing.',
  organization_required: 'Choose your organization first.', last_owner: 'At least one active owner must remain.',
  organization_context_changed: 'Your organization changed in another tab. Reload and review before continuing.',
  version_or_idempotency_conflict: 'This record changed or the request key was already used for different content. Reload and review before trying again.',
  recovery_browser_or_code_invalid: 'Request a new recovery link and open it in the same browser.',
  workflow_not_implemented: 'This workflow is not available yet.', invalid_fields: 'The request contains unsupported or missing fields.',
  auth_rate_limited: 'Too many authentication attempts. Wait before trying again.', rate_limited: 'Too many requests. Wait before trying again.',
  signout_unconfirmed: 'Sign-out could not be confirmed. Try again before leaving a shared computer.',
  password_changed_signout_unconfirmed: 'Your password changed, but sign-out could not be confirmed. Contact your organization owner before using a shared computer.',
  website_intake_not_configured: 'Online intake is unavailable. Your submission has not been confirmed.',
  intake_rate_limited: 'Too many submissions. Wait before trying again.',
  invalid_submission: 'Check the required details and consent before submitting.',
  invalid_portfolio_url: 'Use an HTTPS portfolio URL without embedded login details.',
};
export class CoreError extends Error { constructor(public status: number, public code: string) { super(messages[code] || `The request could not be completed (${status}).`); } }
export async function coreRequest<T>(path: string, options: RequestInit = {}, notify = true): Promise<T> {
  const response = await fetch(`/api${path}`, { ...options, credentials: 'same-origin', cache: 'no-store',
    headers: { ...(options.body ? { 'Content-Type':'application/json' } : {}), ...options.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if ((response.status === 401 || data.password_updated === true) && notify && typeof window !== 'undefined') window.dispatchEvent(new Event('jobnme-auth-changed'));
    throw new CoreError(response.status, typeof data.error === 'string' ? data.error : 'request_failed');
  }
  return data as T;
}
export const jsonCommand = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });
export function scopedRequest<T>(organization: string | null | undefined,path: string,options:RequestInit={}):Promise<T> {
  return coreRequest<T>(path,{...options,headers:{...options.headers,'X-Organization-ID':organization||''}});
}
