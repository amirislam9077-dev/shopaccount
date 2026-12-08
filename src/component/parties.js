import React, { useState } from 'react';
import SectionCard, { sectionIcons, FormHeader } from './sectioncard';
import PhoneInput, { formatPhone } from './phoneinput';
import { fmtNum, titleCase, designKey } from './format';
import { showSuccess } from './toast';
import { API_URL, apiFetch } from '../api';

// ── Parties: one record per party (purchase / expense / other) ────────────────
// Name, type, balance forward (opening balance), phone, WhatsApp, address.
// The balance forward is only kept on the party; it is not added to any report.

export const PARTY_TYPES = ['Purchase', 'Expense', 'Other'];
const BALANCE_SIDES = ['To Pay', 'To Receive'];

const todayISO = () => new Date().toISOString().slice(0, 10);
const isoToDisplay = iso => {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(m) - 1];
  return mon ? `${d}/${mon}/${String(y).slice(2)}` : iso;
};

// A party row from the server, in the shape the rest of the app uses
export function mapPartyRow(r) {
  return {
    id: r.id,
    name: r.name,
    type: r.party_type || 'Purchase',
    openingBalance: Number(r.opening_balance) || 0,
    balanceSide: r.balance_side || 'To Pay',
    openingDate: r.opening_date ? String(r.opening_date).slice(0, 10) : '',
    contact: r.phone_no || '',
    whatsapp: r.whatsapp || '',
    address: r.address || '',
    remarks: r.remarks || '',
  };
}

const blankForm = () => ({
  id: null, name: '', type: 'Purchase', openingBalance: '', balanceSide: 'To Pay', openingDate: todayISO(),
  contact: '', whatsapp: '', address: '', remarks: '',
});

const typeBadge = {
  Purchase: 'bg-blue-100 text-blue-800',
  Expense: 'bg-amber-100 text-amber-800',
  Other: 'bg-slate-200 text-slate-700',
};

export default function Parties({ parties = [], knownNames = [], onChanged }) {
  const [form, setForm] = useState(blankForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const clear = () => { setForm(blankForm()); setError(''); };

  async function save() {
    const name = titleCase(String(form.name || '').trim().replace(/\s+/g, ' '));
    if (!name) { setError('Please enter the party name'); return; }
    const dup = parties.find(p => designKey(p.name) === designKey(name) && p.id !== form.id);
    if (dup) { setError(`Party "${dup.name}" already exists — open it from the list below to change it`); return; }
    setSaving(true); setError('');
    try {
      const body = {
        name, party_type: form.type,
        opening_balance: parseFloat(form.openingBalance) || 0, balance_side: form.balanceSide,
        opening_date: form.openingDate || null,
        phone_no: form.contact, whatsapp: form.whatsapp, address: form.address.trim(), remarks: form.remarks.trim(),
      };
      const res = await apiFetch(`${API_URL}/api/parties${form.id ? `/${form.id}` : ''}`, {
        method: form.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save the party');
      showSuccess(form.id ? 'Party updated' : 'Party saved', name);
      clear();
      onChanged && onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(p) {
    if (!window.confirm(`Delete party "${p.name}"?\nIts purchases, sales and payments are not deleted.`)) return;
    try {
      const res = await apiFetch(`${API_URL}/api/parties/${p.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not delete');
      if (form.id === p.id) clear();
      onChanged && onChanged();
    } catch (err) {
      alert(err.message);
    }
  }

  const edit = p => {
    setForm({ ...p, openingBalance: p.openingBalance ? String(p.openingBalance) : '' });
    setError('');
    document.querySelector('.parties-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const q = search.trim().toLowerCase();
  const shown = parties
    .filter(p => !typeFilter || p.type === typeFilter)
    .filter(p => !q || [p.name, p.contact, p.whatsapp, p.address].some(v => String(v || '').toLowerCase().includes(q)) || formatPhone(p.contact).includes(q));
  // names already used in purchases / payments but not yet saved as a party: offered while typing
  const savedKeys = new Set(parties.map(p => designKey(p.name)));
  const suggestions = [...new Set(knownNames.filter(n => n && n !== 'Cash' && !savedKeys.has(designKey(n))))].sort();

  const inputCls = 'w-full px-2.5 py-1 border border-slate-500 rounded-md bg-slate-100 text-sm font-semibold text-gray-900 placeholder:font-normal placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-600 focus:bg-white';
  const labelCls = 'block text-xs font-bold text-gray-800 mb-0.5';
  const balanceText = p => (p.openingBalance ? `Rs ${fmtNum(p.openingBalance)} ${p.balanceSide}` : '—');

  return (
    <div className="space-y-3">
      <div className="parties-form xl-one no-print bg-white rounded-lg shadow-sm border border-gray-200 p-2.5">
        <FormHeader icon={sectionIcons.customer} title={form.id ? `Edit Party — ${form.name}` : 'Party Entry'}
          subtitle="Purchase, expense and other parties: name, balance forward, phone and address"
          onClear={clear} clearLabel={form.id ? 'Cancel Edit' : 'Clear Form'}
          onSave={save} saving={saving} saveLabel={form.id ? 'Update Party' : 'Save Party'} />

        {error && <p className="mb-2 px-3 py-1.5 rounded-md bg-red-50 border border-red-200 text-sm font-semibold text-red-700">{error}</p>}

        <div className="grid grid-cols-1 gap-2">
          <SectionCard title="Party Details" accent="blue" icon={sectionIcons.customer}>
            <div className="xl-rows grid grid-cols-1 gap-2">
              <div>
                <label className={labelCls}>Party Name <span className="text-red-500">*</span></label>
                <input className={inputCls} list="party-name-suggestions" value={form.name}
                  onChange={e => set('name', e.target.value)} placeholder="Enter party name" />
                <datalist id="party-name-suggestions">{suggestions.map(n => <option key={n} value={n} />)}</datalist>
              </div>
              <div>
                <label className={labelCls}>Party Type</label>
                <div className="flex rounded-md border border-slate-500 overflow-hidden">
                  {PARTY_TYPES.map(t => (
                    <button key={t} type="button" onClick={() => set('type', t)}
                      className={`flex-1 py-1 text-sm font-bold transition-colors ${form.type === t ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className={labelCls}>Balance Forward (Rs)</label>
                <div className="flex gap-1">
                  <input type="number" min="0" step="0.01" className={inputCls} value={form.openingBalance}
                    onChange={e => set('openingBalance', e.target.value)} placeholder="0" />
                  <select className={inputCls + ' !w-36 shrink-0'} value={form.balanceSide} onChange={e => set('balanceSide', e.target.value)}>
                    {BALANCE_SIDES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className={labelCls}>Balance As On</label>
                <input type="date" className={inputCls} value={form.openingDate} onChange={e => set('openingDate', e.target.value)} />
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Contact & Address" accent="emerald" highlight icon={sectionIcons.customer}>
            <div className="xl-rows grid grid-cols-1 gap-2">
              <div>
                <label className={labelCls}>Phone No</label>
                <PhoneInput className={inputCls} value={form.contact}
                  onChange={val => setForm(f => ({ ...f, contact: val, whatsapp: !f.whatsapp || f.whatsapp === f.contact ? val : f.whatsapp }))} />
              </div>
              <div>
                <label className={labelCls}>WhatsApp</label>
                <PhoneInput className={inputCls} value={form.whatsapp} onChange={val => set('whatsapp', val)} />
              </div>
              <div>
                <label className={labelCls}>Address</label>
                <input className={inputCls} value={form.address} onChange={e => set('address', e.target.value)} placeholder="Party address" />
              </div>
              <div>
                <label className={labelCls}>Remarks</label>
                <input className={inputCls} value={form.remarks} onChange={e => set('remarks', e.target.value)} placeholder="Notes" />
              </div>
            </div>
          </SectionCard>
        </div>
      </div>

      {/* list */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
          {[['', 'All'], ...PARTY_TYPES.map(t => [t, t])].map(([v, label]) => (
            <button key={label} type="button" onClick={() => setTypeFilter(v)}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${typeFilter === v ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              {label} ({v ? parties.filter(p => p.type === v).length : parties.length})
            </button>
          ))}
        </div>
        <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, phone, address"
          className="w-full sm:w-64 px-3 py-1.5 border border-gray-300 rounded-md text-xs bg-white focus:outline-none focus:ring-1 focus:ring-blue-500" />
      </div>

      {/* phones: cards */}
      <div className="sm:hidden space-y-2">
        {shown.length === 0 && <p className="text-center text-xs text-gray-500 py-4 bg-white rounded-lg border border-gray-200">No parties found</p>}
        {shown.map(p => (
          <div key={p.id} className="bg-white rounded-lg border border-gray-200 shadow-sm p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-sm text-gray-900">{p.name}</div>
                <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${typeBadge[p.type] || typeBadge.Other}`}>{p.type}</span>
              </div>
              <div className="text-right shrink-0">
                <div className={`font-extrabold text-sm ${p.balanceSide === 'To Pay' ? 'text-red-600' : 'text-green-700'}`}>{balanceText(p)}</div>
                {p.openingBalance > 0 && p.openingDate && <div className="text-[11px] text-gray-500">as on {isoToDisplay(p.openingDate)}</div>}
              </div>
            </div>
            {(p.contact || p.whatsapp) && <div className="mt-1 text-xs text-gray-700">📞 {formatPhone(p.contact || p.whatsapp)}</div>}
            {p.address && <div className="mt-0.5 text-xs text-gray-600">{p.address}</div>}
            <div className="mt-2 flex justify-end gap-2">
              <button onClick={() => edit(p)} className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md">Edit</button>
              <button onClick={() => remove(p)} className="px-3 py-1.5 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-md">Delete</button>
            </div>
          </div>
        ))}
      </div>

      {/* tablets / computers: table */}
      <div className="hidden sm:block bg-white rounded-lg shadow-sm border border-gray-200 overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-blue-50">
            <tr>
              {['#', 'Party Name', 'Type', 'Balance Forward', 'As On', 'Phone', 'WhatsApp', 'Address', 'Actions'].map(h => (
                <th key={h} className="px-3 py-2 text-left font-semibold text-gray-700 uppercase tracking-wider whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {shown.length === 0 && <tr><td colSpan={9} className="px-3 py-6 text-center text-gray-400">No parties found</td></tr>}
            {shown.map((p, i) => (
              <tr key={p.id} className={`hover:bg-gray-50 ${form.id === p.id ? 'bg-blue-50' : ''}`}>
                <td className="px-3 py-2 text-gray-500">{i + 1}</td>
                <td className="px-3 py-2 font-semibold text-gray-900 whitespace-nowrap">{p.name}</td>
                <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${typeBadge[p.type] || typeBadge.Other}`}>{p.type}</span></td>
                <td className={`px-3 py-2 font-bold whitespace-nowrap ${p.balanceSide === 'To Pay' ? 'text-red-600' : 'text-green-700'}`}>{balanceText(p)}</td>
                <td className="px-3 py-2 text-gray-600 whitespace-nowrap">{p.openingBalance ? isoToDisplay(p.openingDate) : ''}</td>
                <td className="px-3 py-2 text-gray-700 whitespace-nowrap font-mono">{formatPhone(p.contact)}</td>
                <td className="px-3 py-2 text-gray-700 whitespace-nowrap font-mono">{formatPhone(p.whatsapp)}</td>
                <td className="px-3 py-2 text-gray-600 max-w-xs truncate" title={p.address}>{p.address}</td>
                <td className="px-3 py-2">
                  <div className="flex gap-2">
                    <button onClick={() => edit(p)} className="px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded">Edit</button>
                    <button onClick={() => remove(p)} className="px-2 py-1 text-[11px] font-semibold text-red-600 bg-red-50 border border-red-200 rounded">Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
