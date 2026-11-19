export const AUDIT_LABELS = {
  'admin.user_update': 'Member access updated',
  'admin.flag_review': 'Safety flag reviewed',
  'admin.report_status': 'Report status overridden',
  'user.register': 'Account created',
  'user.login': 'Signed in',
  'user.login_2fa': 'Signed in with email code',
  'user.login_failed': 'Sign-in failed',
  'user.login_2fa_challenge': 'Two-factor challenge issued',
  'user.2fa_request': 'Two-factor code requested',
  'user.2fa_enable': 'Two-factor enabled',
  'user.2fa_disable': 'Two-factor disabled',
  'user.logout': 'Signed out',
  'user.logout_all': 'Signed out on all devices',
  'user.password_change': 'Password changed',
  'user.otp_request': 'Email control code requested',
  'user.otp_verify': 'Email control code verified',
  'user.update_profile': 'Profile updated',
  'user.delete_account': 'Account deleted',
  'match.decision': 'Match suggestion reviewed',
  'claim.submit': 'Claim submitted',
  'claim.review': 'Claim reviewed',
  'watchlist.add': 'Report added to watchlist',
  'watchlist.remove': 'Report removed from watchlist',
  'saved_search.create': 'Search saved',
  'saved_search.delete': 'Saved search removed',
  'org.create': 'Workspace created',
  'org.join': 'Workspace joined',
  'org.member_role': 'Workspace member role changed',
  'qr.create': 'QR tag created',
  'qr.disable': 'QR tag disabled',
  'recovery.confirm': 'Handover confirmed',
  'recovery.dispute': 'Handover disputed',
  'report.create': 'Report filed',
  'report.update': 'Report updated',
  'report.close': 'Report closed'
};

export function humanize(value) {
  const text = String(value || '').replaceAll('_', ' ').trim();
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}

export function actionLabel(action) {
  if (AUDIT_LABELS[action]) return AUDIT_LABELS[action];
  return humanize(String(action || '').replaceAll('.', ' '));
}
