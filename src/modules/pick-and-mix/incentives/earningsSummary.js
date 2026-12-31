export function earningsSummary(records, today, month = today.slice(0, 7)) {
  const current = month === today.slice(0, 7);
  const people = new Map();

  for (const row of records) {
    const period = row.period_start.slice(0, 7);
    const monthly = row.incentive_type === 'MONTHLY_TARGET';
    if (period !== month) continue;
    if (!people.has(row.promoter_id)) {
      people.set(row.promoter_id, { id: row.promoter_id, name: row.promoter_name, cells: {}, grandTotalPaise: 0 });
    }
    const person = people.get(row.promoter_id);
    const { cells } = person;
    person.grandTotalPaise += Math.round(Number(row.earned_amount) * 100);
    // Separate overlapping rules so a sale eligible for both isn't presented as two sales.
    function add(key, units = row.actual_quantity, amount = row.earned_amount) {
      const cell = cells[key] ??= new Map();
      const total = cell.get(row.assignment_id) ?? {
        id: row.assignment_id, name: row.incentive_name, units: 0, target: 0, paise: 0,
      };
      total.units += Number(units);
      total.target += Number(row.target_quantity || 0);
      total.paise += Math.round(Number(amount) * 100);
      cell.set(row.assignment_id, total);
    }
    if (monthly) add('monthly');
    if (row.incentive_type === 'DAILY_TARGET') {
      add('dailyTotal');
      if (row.period_start === today) add('daily');
    }
    if (row.incentive_type === 'PER_PACKET') {
      add('packetTotal');
      if (current && row.today_quantity != null) {
        add('packet', row.today_quantity, row.today_quantity * row.rate_per_packet);
      }
    }
  }
  return [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
}
