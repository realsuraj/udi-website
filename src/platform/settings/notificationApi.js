import { request } from '../../core/http/httpClient.js';

const notificationPath = '/admin/settings/notifications';
export const notificationSettings = {
  get: signal => request(notificationPath, 'GET', undefined, true, { signal }),
  save: preferences => request(notificationPath, 'PUT', preferences),
  getSender: signal => request(notificationPath + '/sender', 'GET', undefined, true, { signal }),
  saveSender: sender => request(notificationPath + '/sender', 'PUT', sender),
};
