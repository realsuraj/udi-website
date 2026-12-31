import { request, base } from '../../core/http/httpClient.js';

export const fullBackup = {
  status: signal => request('/admin/backup', 'GET', undefined, true, { signal }),
  start: () => request('/admin/backup', 'POST', {}),
  downloadUrl: id => `${base}/auth/admin/backup-download/${encodeURIComponent(id)}`,
  restoreUrl: `${base}/auth/admin/backup-upload`,
};
