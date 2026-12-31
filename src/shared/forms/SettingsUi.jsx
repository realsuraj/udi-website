import { Check } from 'lucide-react';
import React from 'react';

export function SectionTitle({ title, description, children }) {
  return <header className="settings-section-heading">
    <div><h2>{title}</h2><p>{description}</p></div>
    {children}
  </header>;
}

export function Status({ message, error }) {
  if (error) return <p className="error" role="alert">{error}</p>;
  if (message) return <p className="settings-success" role="status"><Check size={15} aria-hidden="true" />{message}</p>;
  return null;
}

