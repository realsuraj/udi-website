import { request } from '../../../core/http/httpClient.js';

export function recordReportExport(resource, filename, rows, filters) {
  return request('/admin/report-exports', 'POST', { resource, filename, rows, filters });
}
