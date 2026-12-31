import { request } from '../../../core/http/httpClient.js';

export async function importSales(files) {
  const body = new FormData();
  for (const file of files) body.append('files', file);
  return request('/admin/import/sales', 'POST', body);
}
