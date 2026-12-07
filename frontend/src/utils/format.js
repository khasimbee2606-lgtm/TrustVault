export function formatBytes(bytes) {
  const value = Number(bytes || 0);
  if (value === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const formatted = value / Math.pow(1024, i);
  return `${formatted >= 10 || i === 0 ? formatted.toFixed(0) : formatted.toFixed(1)} ${units[i]}`;
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(dateInput) {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatActionLabel(action) {
  const map = {
    USER_REGISTER: 'Account Registered',
    USER_LOGIN: 'User Login',
    USER_LOGOUT: 'User Logout',
    USER_PASSWORD_CHANGE: 'Password Updated',
    DOCUMENT_UPLOAD: 'Document Uploaded',
    DOCUMENT_ACCESS: 'Document Accessed',
    DOCUMENT_DOWNLOAD: 'Document Downloaded',
    DOCUMENT_SHARE: 'Document Shared',
    ACCESS_REVOKE: 'Access Revoked',
    DOCUMENT_RENAME: 'Document Renamed',
    DOCUMENT_TRASH: 'Moved to Trash',
    DOCUMENT_RESTORE: 'Document Restored',
    DOCUMENT_DELETE: 'Document Deleted',
  };
  return map[action] || action;
}
