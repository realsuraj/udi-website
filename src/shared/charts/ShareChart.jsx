import React, { useState } from 'react';
import { dashboardChartColor } from './dashboardChartColors.js';
import { shareBreakdown } from './shareBreakdown.js';

const count = new Intl.NumberFormat('en-IN').format;
const percent = new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 }).format;
export function ShareChart({ rows, format = count, totalLabel, label, empty, renderDetail, compact = false, colorFor, ascending = false, onSelect, fullPie = false, maxSlices = 5 }) {
  const { slices, total } = shareBreakdown(rows, maxSlices, ascending);
  const [selected, setSelected] = useState(undefined);
  const [preview, setPreview] = useState(undefined);
  const picked = slices.find(slice => slice.id === selected);
  const highlighted = slices.find(slice => slice.id === preview) || picked;
  const toggle = id => {
    setSelected(current => current === id ? undefined : id);
    onSelect?.(id);
  };
  const color = (slice, index) => colorFor?.(slice.id) || dashboardChartColor(index);
  if (!slices.length) return <p className="dashboard-empty">{empty}</p>;

  return <div className={'dashboard-share' + (compact ? ' dashboard-share-compact' : '') + (fullPie ? ' dashboard-share-full-pie' : '')} role="group" aria-label={label}>
    <div className="dashboard-share-graphic">
      <svg viewBox="0 0 160 160" aria-hidden="true">
        {fullPie && highlighted && <circle
          className="dashboard-share-active-outline"
          cx="80" cy="80" r="40" pathLength="100" fill="none" stroke="var(--surface)"
          strokeWidth="86" strokeDasharray={highlighted.share * 100 + ' 100'}
          strokeDashoffset={-highlighted.offset * 100}
          transform="rotate(-90 80 80)" />}
        {slices.map((slice, index) => <circle key={slice.id ?? 'other'} className="dashboard-share-slice"
          cx="80" cy="80" r={fullPie ? 40 : 63} pathLength="100" fill="none" strokeWidth={fullPie ? 80 : 25}
          stroke={color(slice, index)} strokeDasharray={slice.share * 100 + ' 100'} strokeDashoffset={-slice.offset * 100}
          transform="rotate(-90 80 80)" data-muted={Boolean(highlighted && highlighted !== slice)}
          data-highlighted={Boolean(highlighted && highlighted === slice)}
          onPointerEnter={() => setPreview(slice.id)} onPointerLeave={() => setPreview(undefined)} onClick={() => toggle(slice.id)} />)}
        {fullPie && slices.map(slice => {
          const angle = (-90 + slice.offset * 360) * Math.PI / 180;
          return <line key={`divider-${slice.id ?? 'other'}`} className="dashboard-share-divider"
            x1="80" y1="80" x2={80 + Math.cos(angle) * 80} y2={80 + Math.sin(angle) * 80} />;
        })}
        {fullPie && slices.filter(slice => slice.share >= .08).map(slice => {
          const angle = (-90 + (slice.offset + slice.share / 2) * 360) * Math.PI / 180;
          return <text key={`percentage-${slice.id ?? 'other'}`} className="dashboard-share-percentage"
            x={80 + Math.cos(angle) * 46} y={80 + Math.sin(angle) * 46}
            textAnchor="middle" dominantBaseline="central" fill="#fff">{percent(slice.share)}</text>;
        })}
      </svg>
      {!fullPie && <div className="dashboard-share-center" aria-hidden="true">
        <strong>{highlighted ? percent(highlighted.share) : format(total)}</strong>
        <small title={highlighted?.name}>{highlighted?.name || totalLabel}</small>
      </div>}
    </div>
    <ul className="dashboard-share-legend">
      {slices.map((slice, index) => <li key={slice.id ?? 'other'}>
        <button type="button" aria-pressed={slice.id === selected} className="dashboard-share-key"
          onPointerEnter={() => setPreview(slice.id)} onPointerLeave={() => setPreview(undefined)}
          onFocus={() => setPreview(slice.id)} onBlur={() => setPreview(undefined)} onClick={() => toggle(slice.id)}>
          <span className="dashboard-share-swatch" style={{ backgroundColor: color(slice, index) }} aria-hidden="true" />
          <span className="dashboard-share-name" title={slice.name}>{slice.name}{slice.detail && <small>{slice.detail}</small>}</span>
          <span className="dashboard-share-value"><strong>{format(slice.value)}</strong><small>{percent(slice.share)}</small></span>
        </button>
      </li>)}
    </ul>
    {picked && <div className="dashboard-share-detail">
      <p role="status"><strong>{picked.name}</strong> · {format(picked.value)} · {percent(picked.share)} of {totalLabel}</p>
      {picked.members ? <ul className="dashboard-share-members">{picked.members.map(row => <li key={row.id}>
        {renderDetail ? <details>
          <summary>{row.name}{row.detail && <small>{row.detail}</small>}</summary>
          {renderDetail(row)}
        </details> : <span>{row.name}{row.detail && <small>{row.detail}</small>}</span>}
        <strong>{format(row.value)}</strong>
      </li>)}</ul> : renderDetail?.(picked)}
    </div>}
  </div>;
}
