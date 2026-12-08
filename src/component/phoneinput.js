import React from 'react';

export const PK_PREFIX = '+92';

// Digits typed after the +92 prefix (max 10). Accepts pasted full numbers
// like 03001234567 / 923001234567 / +923001234567 and strips their prefix.
function normalizeRest(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.length > 10) {
    if (d.startsWith('92')) d = d.slice(2);
    else if (d.startsWith('0')) d = d.slice(1);
  }
  return d.slice(0, 10);
}

function phoneRest(value) {
  const v = String(value || '');
  return v.startsWith(PK_PREFIX) ? normalizeRest(v.slice(PK_PREFIX.length)) : normalizeRest(v);
}

export function toPkPhone(rest) {
  const d = normalizeRest(rest);
  return d ? PK_PREFIX + d : '';
}

// Update phone; WhatsApp follows it unless the user has typed a different WhatsApp number.
export function withContact(prev, contact) {
  const follow = !prev.whatsapp || prev.whatsapp === prev.contact;
  return { ...prev, contact, whatsapp: follow ? contact : prev.whatsapp };
}

// Party contact info where each field comes from the newest record that has it:
// parties added this session first, then purchase records (newest first).
export function lookupPartyInfo(name, parties, purchases) {
  const sources = [
    ...(parties || []).filter(p => p.name === name).reverse(),
    ...(purchases || []).filter(p => p.partyName === name).sort((a, b) => b.id - a.id),
  ];
  const info = {};
  for (const field of ['contact', 'whatsapp', 'facebook', 'instagram', 'address']) {
    info[field] = (sources.find(s => s[field]) || {})[field] || '';
  }
  return info;
}

// How a number is shown: 0322-205-9077 (it is still saved as +923222059077).
// Accepts a saved number (+92...), a full number (0322..., 92322...) or what is being typed.
export function formatPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('92') && d.length > 10) d = d.slice(2);
  if (d && !d.startsWith('0')) d = '0' + d;
  d = d.slice(0, 11);
  if (d.length > 7) return `${d.slice(0, 4)}-${d.slice(4, 7)}-${d.slice(7)}`;
  return d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4)}` : d;
}

// The 10 digits after the leading 0 of what was typed (0322-2059077 -> 3222059077)
function typedRest(text) {
  const d = String(text || '').replace(/\D/g, '');
  return (d.startsWith('0') ? d.slice(1) : d).slice(0, 10);
}

export default function PhoneInput({ value, onChange, className = '', ...inputProps }) {
  // keep what is typed (e.g. a lone "0") while the saved value stays +92...
  const [text, setText] = React.useState(() => formatPhone(value));
  React.useEffect(() => {
    if (phoneRest(value) !== typedRest(text)) setText(formatPhone(value));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <input type="tel" inputMode="numeric" className={className}
      value={text} placeholder="0300-123-4567"
      onChange={e => {
        const shown = formatPhone(e.target.value);
        setText(shown);
        onChange(toPkPhone(typedRest(shown)));
      }} {...inputProps} />
  );
}
