import { months, pad } from '../../../shared/utils/calendar.js';

export function financeMonths(rows,year) {
  const byMonth = new Map(rows.map(r => [r.month,r]));
  return months.map((month,i) => ({...byMonth.get(year+'-'+pad(i+1)), month}));
}
