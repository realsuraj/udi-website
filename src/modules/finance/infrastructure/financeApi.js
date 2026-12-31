import { request, base } from '../../../core/http/httpClient.js';

export const financeApi = {
  entries: (query, signal) => request('/admin/finance/entries?' + query, 'GET', undefined, true, { signal }),
  dashboard: (query, signal) => request('/admin/finance/dashboard?' + query, 'GET', undefined, true, { signal }),
  imports: signal => request('/admin/finance/imports', 'GET', undefined, true, { signal }),
  beginImport: (id, metadata) => request('/admin/finance/row-imports/' + id, 'PUT', metadata),
  sendImportRows: (id, index, rows) => request(`/admin/finance/row-imports/${id}/batches/${index}`, 'PUT', rows),
  completeImport: id => request(`/admin/finance/row-imports/${id}/complete`, 'POST'),
  cancelImport: id => request(`/admin/finance/row-imports/${id}`, 'DELETE'),
  exportUrl: query => base + '/auth/admin/finance-export?' + query,
};
