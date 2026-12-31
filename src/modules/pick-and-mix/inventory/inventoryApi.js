import { request } from '../../../core/http/httpClient.js';

export function updateProductLocationStocks(product, stocks) {
  return request('/admin/products/' + encodeURIComponent(product.id) + '/stock', 'PATCH', { stocks });
}

export function recordProductPhysicalCount(product, count) {
  return request('/admin/products/' + encodeURIComponent(product.id) + '/physical-count', 'POST', count);
}

export function updateProductMinimums(productId, quantities) {
  return request('/admin/products/' + encodeURIComponent(productId) + '/minimum-stock', 'PATCH', quantities);
}

const backOfficePath = '/admin/back-office-inventory';
export const backOfficeInventory = {
  list: () => request(backOfficePath),
  setStock: (locationId, productId, stock) => request(
    `${backOfficePath}/locations/${encodeURIComponent(locationId)}/products/${encodeURIComponent(productId)}/stock`, 'PUT', stock),
};
