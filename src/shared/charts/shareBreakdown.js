export function shareBreakdown(rows, limit = 5, ascending = false) {
  const ranked = rows.filter(row => Number.isFinite(row.value) && row.value > 0)
    .sort((a, b) => (ascending ? a.value - b.value : b.value - a.value) || a.name.localeCompare(b.name));
  const total = ranked.reduce((sum, row) => sum + row.value, 0);
  const remainder = ranked.length > limit + 1 ? ranked.slice(limit) : [];
  const visible = remainder.length ? [
    ...ranked.slice(0, limit),
    { id: null, name: `Other (${remainder.length})`, value: remainder.reduce((sum, row) => sum + row.value, 0), members: remainder },
  ] : ranked;
  let offset = 0;
  const slices = visible.map(row => {
    const share = row.value / total;
    const slice = { ...row, share, offset };
    offset += share;
    return slice;
  });
  return { total, slices };
}
