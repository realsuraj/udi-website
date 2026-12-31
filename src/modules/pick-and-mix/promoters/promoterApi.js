import { request } from '../../../core/http/httpClient.js';

export function readPromoterPhoto(imageUrl, {thumbnail = false, signal} = {}) {
  if (!/^\/api\/v1\/photos\/[\da-f-]{36}$/.test(imageUrl)) throw new Error('Invalid photo URL.');
  return request(imageUrl.slice('/api/v1'.length) + (thumbnail ? '?thumbnail=true' : ''), 'GET', undefined, true, {binary:true, signal});
}
