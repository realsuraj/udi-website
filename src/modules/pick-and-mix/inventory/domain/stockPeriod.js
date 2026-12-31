import { offsetDate, rangeLength } from '../../dashboard/domain/dashboardAnalysis.js';

export function stockPeriod(mode, anchor, today) {
  if (!Number.isFinite(rangeLength(anchor, anchor)) || anchor > today) return { from: '', to: '' };
  const date = new Date(anchor);
  let from = anchor, to = anchor;
  if (mode === 'Weekly') {
    // Sunday is outside the Monday–Saturday stock week.
    if (date.getUTCDay() === 0) return { from: anchor, to: anchor };
    from = offsetDate(anchor, 1 - date.getUTCDay());
    to = offsetDate(from, 5);
  } else if (mode === 'Monthly') {
    from = anchor.slice(0, 7) + '-01';
    date.setUTCMonth(date.getUTCMonth() + 1, 0);
    to = date.toISOString().slice(0, 10);
  }
  return { from, to: to > today ? today : to };
}
