import React from 'react';

const groups = [
  ['PER_PACKET', 'Per packet', 'packet', 'packetTotal'],
  ['DAILY_TARGET', 'Daily target', 'daily', 'dailyTotal'],
  ['MONTHLY_TARGET', 'Monthly target', 'monthly'],
];

function Result({ cell, money }) {
  if (!cell) return <span aria-label="No applicable record">—</span>;
  return [...cell.values()].map(item => <div className="earning-result" key={item.id}>
    {cell.size > 1 && <small>{item.name}</small>}
    <strong>{money(item.paise / 100)}</strong>
    <small>{item.units.toLocaleString('en-IN')}{item.target ? ' / ' + item.target.toLocaleString('en-IN') + ' units' : ' packets'}</small>
  </div>);
}

export default function EarningsTable({ rows, offset, money, current, type, loading, empty }) {
  const sections = groups.filter(([key]) => !type || type === key).map(([key, title, first, second]) => ({
    key, title, columns: key === 'MONTHLY_TARGET'
      ? [[first, current ? 'This month' : 'Selected month']]
      : current ? [[first, 'Today'], [second, 'Total this month']] : [[second, 'Selected month total']],
  }));
  const columns = sections.flatMap(group => group.columns);
  return <table className="earnings-summary" aria-busy={loading}>
    <thead>
      <tr>
        <th rowSpan={2} scope="col">#</th>
        <th rowSpan={2} scope="col">Promoter</th>
        {sections.map(group => <th scope="colgroup" key={group.key} colSpan={group.columns.length}>{group.title}</th>)}
        <th rowSpan={2} scope="col" className="earning-result grand-total">
          Grand total<small>{current ? 'This month' : 'Selected month'}</small>
        </th>
      </tr>
      <tr>{columns.map(([key, label]) => <th key={key} scope="col">{label}</th>)}</tr>
    </thead>
    <tbody>
      {rows.map((person, index) => <tr key={person.id}>
        <td>{offset + index + 1}</td><td>{person.name}</td>
        {columns.map(([key]) => <td key={key}><Result cell={person.cells[key]} money={money} /></td>)}
        <td><strong>{person.grandTotalPaise == null ? '—' : money(person.grandTotalPaise / 100)}</strong></td>
      </tr>)}
      {!rows.length && <tr><td className="empty" colSpan={columns.length + 3}>{empty}</td></tr>}
    </tbody>
  </table>;
}
