import React from 'react';

// Entries saved from this browser are marked "NEW" in the lists under the forms for a day.
// The purchase and sale tables have no "created at" time, so the app remembers the database
// id the server gives back when a new entry is saved.

const KEY = 'ksNewEntries';
const KEEP_MS = 24 * 60 * 60 * 1000;

function load() {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}');
    const now = Date.now();
    const fresh = {};
    for (const [k, t] of Object.entries(all)) if (now - t < KEEP_MS) fresh[k] = t;
    return fresh;
  } catch {
    return {};
  }
}

// kind: 'purchase' | 'sale' | 'payment'; id: the database id from the save response
export function markNew(kind, id) {
  if (id === undefined || id === null) return;
  const all = load();
  all[`${kind}:${id}`] = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage full or blocked: no badge */ }
}

export function isNew(kind, id) {
  return id !== undefined && id !== null && Boolean(load()[`${kind}:${id}`]);
}

export function NewBadge() {
  return (
    <span className="new-badge ml-1.5 inline-block rounded-full bg-emerald-500 px-1.5 py-px align-middle text-[9px] font-extrabold leading-tight tracking-wider text-white">
      NEW
    </span>
  );
}

// row class for a new entry: soft green background and a green left edge
export const newRowCls = 'new-row';
