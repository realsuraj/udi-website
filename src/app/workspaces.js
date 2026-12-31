import { titles as trackers } from '../modules/tnv-trackers/calendar/fieldCalendar.js';

export const inventoryViews = { inventory: 'back-office', 'inventory-back-office': 'back-office', 'inventory-kiosk': 'kiosk' };
export const compactSidebarQuery = '(max-width: 760px)';
export const superAdminPages = ['field-approvals', 'users', 'field-users', 'admins', 'events', 'backup', 'settings', 'inventory-management', 'incentives'];
export const financePages = ['finance', 'finance-dashboard'];
export const fieldPages = ['field-dashboard', 'brand-master', ...Object.keys(trackers)];
export const sharedPages = ['admins', 'settings', 'events', 'backup', 'users', 'field-users'];
export const workspaceForPage = page => fieldPages.includes(page) || page === 'field-users' || page === 'field-approvals' ? 'field_ops' : financePages.includes(page) ? 'finance' : 'operations';

export function resolveAccess(role, active) {
  const isSuperAdmin = role === 'SUPER_ADMIN';
  const isPromoterManager = role === 'PROMOTER_MANAGER';
  const isInventoryManager = role === 'INVENTORY_MANAGER';
  const isFinance = role === 'FINANCE';
  const isAsm = role === 'ASM';
  const isHo = role === 'HO';
  const isBrandManager = role === 'BRAND_MANAGER';
  const canTrack = isAsm || isHo || isBrandManager || isSuperAdmin || role === 'ADMIN';
  const canManageField = isHo || isSuperAdmin || role === 'ADMIN';
  const canUseFinance = isFinance || isSuperAdmin || role === 'ADMIN';
  const managerPages = isBrandManager ? ['visibility'] : isAsm ? fieldPages.filter(page => page !== 'brand-master') : isHo ? fieldPages : isFinance ? financePages : isPromoterManager ? ['dashboard', 'promoters', 'presence', 'promoter-photos','promoter-issues'] :
    isInventoryManager ? ['dashboard', 'inventory-back-office', 'inventory-kiosk', 'inventory', 'products'] : null;
  const page = managerPages ? (managerPages.includes(active) ? active : managerPages[0]) :
    ((superAdminPages.includes(active) && !isSuperAdmin) || (financePages.includes(active) && !canUseFinance) || (active === 'brand-master' && !canManageField)) ? 'dashboard' : active;
  return { isSuperAdmin, isPromoterManager, isInventoryManager, isFinance, isAsm, isHo, isBrandManager, canTrack, canManageField, canUseFinance, managerPages, page };
}
