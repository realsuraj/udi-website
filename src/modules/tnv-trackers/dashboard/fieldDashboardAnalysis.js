import { asmKey, filterRows, months, pad } from '../calendar/fieldCalendar.js';

export const fieldRate = (part, total) => total ? part / total : null;
const clean = value => String(value ?? '').trim();
const normalized = value => clean(value).toLocaleLowerCase('en-IN');
const countDistinct = values => new Set(values.filter(Boolean)).size;
const overlaps = (row, period) => row.start <= period.to && row.end >= period.from;
const executed = row => row.status === 'Live' || row.status === 'Completed';
const cityBase = city => normalized(city).split(',')[0].trim();
function cityIdentity(values) {
  const fullNames = new Map();
  for (const value of values) {
    if (!clean(value).includes(',')) continue;
    const base = cityBase(value);
    const names = fullNames.get(base) ?? new Set();
    names.add(normalized(value));
    fullNames.set(base, names);
  }
  return value => {
    const name = normalized(value);
    const matches = fullNames.get(cityBase(value));
    return !name.includes(',') && matches?.size === 1 ? [...matches][0] : name;
  };
}

export function fieldCityOptions(values) {
  const identity = cityIdentity(values);
  const names = new Map();
  for (const value of values.filter(value => clean(value))) {
    const key = identity(value);
    if (!names.has(key) || clean(value).includes(',')) names.set(key, clean(value));
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b));
}
const yesterday = date => {
  const day = new Date(date + 'T00:00:00Z');
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
};

export function fieldPeriod(year, month = 0) {
  if (!month) return { from: `${year}-01-01`, to: `${year}-12-31` };
  return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(new Date(Date.UTC(year, month, 0)).getUTCDate())}` };
}

export function fieldScope(data, filters = {}) {
  const common = { asm: filters.asm, zone: filters.zone };
  const identity = cityIdentity([...data.travel.rows.map(row => row.city), ...data.visibility.rows.map(row => row.city), filters.city]);
  const matchesCity = row => !filters.city || identity(row.city) === identity(filters.city);
  return {
    travel: filterRows(data.travel.rows, common).filter(matchesCity),
    visibility: filterRows(data.visibility.rows, { ...common, brand: filters.brand, channel: filters.channel, displayType: filters.displayType, store: filters.store }).filter(matchesCity),
  };
}

export function fieldMeasures(travel, visibility, period, today) {
  const dueThrough = [period.to, yesterday(today)].sort()[0];
  const startedThrough = [period.to, today].sort()[0];
  const dueTrips = travel.filter(row => row.end <= dueThrough);
  const completedTrips = dueTrips.filter(row => row.status === 'Completed');
  const overdueTrips = dueTrips.filter(row => row.status === 'Planned');
  const startedDisplays = visibility.filter(row => row.start <= startedThrough);
  const executedDisplays = startedDisplays.filter(executed);
  const lateDisplays = startedDisplays.filter(row => row.status === 'Planned' && row.start <= dueThrough);
  const missingEvidence = executedDisplays.filter(row => !row.hasPhoto);
  const notExecuted = visibility.filter(row => row.status === 'Not executed');
  const all = [...travel, ...visibility];
  const identifyCity = cityIdentity(all.map(row => row.city));
  const stores = visibility.filter(row => clean(row.store)).map(row => JSON.stringify([normalized(row.store), identifyCity(row.city)]));
  return {
    trips: travel.length, displays: visibility.length,
    cities: countDistinct(all.map(row => identifyCity(row.city))), stores: countDistinct(stores),
    people: countDistinct(all.filter(row => row.asmId || clean(row.asmName)).map(asmKey)),
    dueTrips: dueTrips.length, completedTrips: completedTrips.length,
    tripRate: fieldRate(completedTrips.length, dueTrips.length),
    startedDisplays: startedDisplays.length, executedDisplays: executedDisplays.length,
    displayRate: fieldRate(executedDisplays.length, startedDisplays.length),
    live: visibility.filter(row => row.status === 'Live').length,
    evidence: executedDisplays.length - missingEvidence.length,
    evidenceRate: fieldRate(executedDisplays.length - missingEvidence.length, executedDisplays.length),
    overdueTrips, lateDisplays, missingEvidence, notExecuted,
    unassignedZone: all.filter(row => !clean(row.zone)).length,
    unassignedChannel: visibility.filter(row => !clean(row.channel)).length,
  };
}

function splitRows(travel, visibility, key, period, today) {
  const groups = new Map();
  const identifyCity = key === 'city' ? cityIdentity([...travel, ...visibility].map(row => row.city)) : null;
  for (const [kind, rows] of [['travel', travel], ['visibility', visibility]]) {
    for (const row of rows) {
      const id = key === 'asm' ? asmKey(row) : identifyCity ? identifyCity(row.city) || 'Unassigned' : clean(row[key]) || 'Unassigned';
      const group = groups.get(id) ?? { id, name: key === 'asm' ? clean(row.asmName) || 'Unassigned' : identifyCity ? clean(row.city) || 'Unassigned' : id, travel: [], visibility: [] };
      if (identifyCity && clean(row.city).includes(',')) group.name = clean(row.city);
      group[kind].push(row);
      groups.set(id, group);
    }
  }
  return [...groups.values()].map(group => ({ id: group.id, name: group.name, ...fieldMeasures(group.travel, group.visibility, period, today) }))
    .sort((a, b) => b.trips + b.displays - a.trips - a.displays || a.name.localeCompare(b.name));
}

export function fieldBreakdown(rows, dimension) {
  const groups = new Map();
  for (const row of rows) {
    const id = clean(row[dimension]) || 'Unassigned';
    const group = groups.get(id) ?? { id, name: id, value: 0, executed: 0 };
    group.value++;
    if (executed(row)) group.executed++;
    groups.set(id, group);
  }
  return [...groups.values()].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
}

export function analyzeFieldDashboard(data, year, month, filters, today) {
  const period = fieldPeriod(year, month);
  const scope = fieldScope(data, filters);
  const travel = scope.travel.filter(row => overlaps(row, period));
  const visibility = scope.visibility.filter(row => overlaps(row, period));
  const measures = fieldMeasures(travel, visibility, period, today);
  const trend = months.map((label, index) => {
    const interval = fieldPeriod(year, index + 1);
    const trips = scope.travel.filter(row => overlaps(row, interval));
    const displays = scope.visibility.filter(row => overlaps(row, interval));
    return { month: label, index: index + 1, trips: trips.length, displays: displays.length,
      completed: trips.filter(row => row.status === 'Completed').length,
      executed: displays.filter(executed).length };
  });
  const exceptions = [
    ...measures.overdueTrips.map(row => ({ row, tracker: 'travel', reason: 'Overdue trip', date: row.end })),
    ...measures.lateDisplays.map(row => ({ row, tracker: 'visibility', reason: 'Display start overdue', date: row.start })),
    ...measures.notExecuted.map(row => ({ row, tracker: 'visibility', reason: 'Not executed', date: row.start })),
    ...measures.missingEvidence.map(row => ({ row, tracker: 'visibility', reason: 'Photo missing', date: row.start })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.reason.localeCompare(b.reason) || a.row.serial - b.row.serial);
  return { period, travel, visibility, measures, trend, exceptions,
    zones: splitRows(travel, visibility, 'zone', period, today),
    asms: splitRows(travel, visibility, 'asm', period, today),
    cities: splitRows(travel, visibility, 'city', period, today) };
}
