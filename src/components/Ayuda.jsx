import React from 'react';

export default function Ayuda({ titulo = '¿Qué se configura aquí?', children }) {
  return (
    <details className="mb-5 rounded-2xl border border-teal-100 bg-teal-50/60 px-4 py-3 text-sm text-slate-700">
      <summary className="cursor-pointer font-bold text-teal-700">{titulo}</summary>
      <div className="mt-2 space-y-2">{children}</div>
    </details>
  );
}
