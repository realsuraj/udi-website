import React from 'react';

export function NavLink({ page, value, icon: Icon, children }) {
  const current = page === value;
  return <a href={`#${value}`} className={current ? 'active' : undefined}
    aria-current={current ? 'page' : undefined} title={children}>
    <Icon aria-hidden="true" /><span>{children}</span>
  </a>;
}

export function SectionNavigation({ label, page, sections }) {
  return <nav className="section-navigation" aria-label={label}>
    {sections.map(([value, title, icon]) =>
      <NavLink key={value} page={page} value={value} icon={icon}>{title}</NavLink>)}
  </nav>;
}
