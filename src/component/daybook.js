import React, { useEffect, useState } from 'react';
import { API_URL, apiFetch } from '../api';
import { fmtNum } from './format';

// Daily Book: every entry of a day (or a few days) in one list, in time order:
// purchases, sales, party payments and shop expenses, with the day's totals.

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// API dates are UTC timestamps; use the local calendar date
const localDate = v => (v ? new Date(v).toLocaleDateString('en-CA') : '');
const todayISO = () => new Date().toLocaleDateString('en-CA');
const shiftDay = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
const showDate = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${d}/${MONTHS[+m - 1]}/${y.slice(2)}`; };
const showTime = t => {
  if (!t) return '';
  const [h, m] = String(t).split(':').map(Number);
  if (Number.isNaN(h)) return '';
  return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const Rs = n => 'Rs ' + fmtNum(Math.round(n || 0));
// "Party Payment", "Advance Payment"... pay suppliers; anything with "exp" is a shop expense (same rule as Stock vs Dues)
const isExpense = t => /exp/i.test(t || '');

const TYPES = {
  Sale:     { badge: 'bg-green-100 text-green-800', amount: 'text-green-700' },
  Purchase: { badge: 'bg-blue-100 text-blue-800',   amount: 'text-blue-800' },
  Payment:  { badge: 'bg-amber-100 text-amber-800', amount: 'text-amber-800' },
  Expense:  { badge: 'bg-red-100 text-red-700',     amount: 'text-red-600' },
};

export default function DayBook() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(todayISO());
  const [dateTo, setDateTo] = useState(todayISO());
  const [type, setType] = useState('');

  useEffect(() => {
    Promise.all(['purchases', 'sales', 'payments'].map(u => apiFetch(`${API_URL}/api/${u}`).then(r => r.json()).catch(() => [])))
      .then(([pur, sal, pay]) => {
        const list = [
          ...(Array.isArray(pur) ? pur : []).map(r => ({
            type: 'Purchase', key: 'p' + r.id, date: localDate(r.purchase_date), time: r.purchase_time,
            ref: r.purchase_no || r.challan_no || '', party: r.party_name,
            detail: `${r.design_name || ''} · ${fmtNum(parseFloat(r.pieces) || 0)} pcs × Rs ${fmtNum(parseFloat(r.wholesale_rate) || 0)}${r.challan_no ? ` · Challan ${r.challan_no}` : ''}`,
            amount: parseFloat(r.purchase_total) || 0,
          })),
          ...(Array.isArray(sal) ? sal : []).map(r => ({
            type: 'Sale', key: 's' + r.id, date: localDate(r.sale_date), time: r.sale_time,
            ref: r.sale_id || '', party: r.party_name,
            detail: `${r.design_name || ''} · ${fmtNum(parseFloat(r.sale_pieces) || 0)} pcs × Rs ${fmtNum(parseFloat(r.sale_rate) || 0)}${parseFloat(r.discount) ? ` − ${parseFloat(r.discount)}%` : ''}`,
            amount: parseFloat(r.sale_total) || 0,
          })),
          ...(Array.isArray(pay) ? pay : []).map(r => ({
            type: isExpense(r.payment_type) ? 'Expense' : 'Payment', key: 'y' + r.id, date: localDate(r.payment_date), time: r.payment_time,
            ref: r.payment_id || '', party: r.party_name,
            detail: [r.payment_type, r.bank, r.cheque_no ? `Chq ${r.cheque_no}` : '', r.remarks].filter(Boolean).join(' · '),
            amount: parseFloat(r.amount) || 0,
          })),
        ];
        setEntries(list);
        setLoading(false);
      });
  }, []);

  if (loading) return <div className="p-12 text-center text-gray-400 text-sm">Loading...</div>;

  const from = dateFrom <= dateTo ? dateFrom : dateTo;
  const to = dateFrom <= dateTo ? dateTo : dateFrom;
  const inDays = entries.filter(e => e.date >= from && e.date <= to);
  const shown = inDays.filter(e => !type || e.type === type)
    .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const total = t => inDays.filter(e => e.type === t).reduce((a, e) => a + e.amount, 0);
  const count = t => inDays.filter(e => e.type === t).length;
  const oneDay = from === to;
  const goDay = n => { const d = shiftDay(from, n); setDateFrom(d); setDateTo(d); };

  const iCls = 'px-2 h-8 border border-slate-400 rounded-md bg-slate-50 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500';
  const btn = 'px-3 h-8 text-sm font-bold rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100';
  const th = 'px-3 py-2 text-left text-xs font-bold text-white whitespace-nowrap';

  return (
    <div className="space-y-2">
      {/* day picker */}
      <div className="flex flex-wrap items-end gap-2 bg-white rounded-lg border border-gray-200 shadow-sm px-3 py-2">
        <button type="button" className={btn} onClick={() => goDay(-1)} title="Previous day">‹ Previous day</button>
        <label className="text-xs font-bold text-gray-700">From<br /><input type="date" className={iCls} value={dateFrom} onChange={e => setDateFrom(e.target.value)} /></label>
        <label className="text-xs font-bold text-gray-700">To<br /><input type="date" className={iCls} value={dateTo} onChange={e => setDateTo(e.target.value)} /></label>
        <button type="button" className={btn} onClick={() => goDay(1)} title="Next day">Next day ›</button>
        <button type="button" className={btn} onClick={() => { setDateFrom(todayISO()); setDateTo(todayISO()); }}>Today</button>
        <label className="text-xs font-bold text-gray-700">Show<br />
          <select className={iCls} value={type} onChange={e => setType(e.target.value)}>
            <option value="">All entries</option>
            {Object.keys(TYPES).map(t => <option key={t} value={t}>{t === 'Sale' ? 'Sales' : t === 'Purchase' ? 'Purchases' : t + 's'}</option>)}
          </select>
        </label>
        <span className="ml-auto text-sm font-bold text-gray-800">{oneDay ? showDate(from) : `${showDate(from)} – ${showDate(to)}`}</span>
      </div>

      {/* the day's totals */}
      <div className="report-cards grid grid-cols-2 md:grid-cols-4 gap-2">
        {[['Sales', 'Sale', 'text-green-700'], ['Purchases', 'Purchase', 'text-blue-800'], ['Party Payments', 'Payment', 'text-amber-800'], ['Expenses', 'Expense', 'text-red-600']].map(([label, t, cls]) => (
          <div key={t} className="bg-white rounded-lg border border-gray-200 shadow-sm px-3 py-1.5">
            <p className="text-xs text-gray-500">{label}</p>
            <p className={`text-lg font-bold ${cls}`}>{Rs(total(t))}</p>
            <p className="text-[11px] text-gray-500">{count(t)} {count(t) === 1 ? 'entry' : 'entries'}</p>
          </div>
        ))}
      </div>

      {/* every entry, in time order */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-blue-700">
            <tr>
              <th className={th}>#</th>
              {!oneDay && <th className={th}>Date</th>}
              <th className={th}>Time</th>
              <th className={th}>Entry</th>
              <th className={th}>Ref No</th>
              <th className={th}>Party</th>
              <th className={th}>Details</th>
              <th className={th + ' text-right'}>Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {shown.length === 0 && (
              <tr><td colSpan={8} className="px-3 py-8 text-center text-gray-400">No entries {oneDay ? `on ${showDate(from)}` : 'in these days'}</td></tr>
            )}
            {shown.map((e, i) => (
              <tr key={e.key} className="hover:bg-blue-50">
                <td className="px-3 py-1.5 text-xs text-gray-400">{i + 1}</td>
                {!oneDay && <td className="px-3 py-1.5 whitespace-nowrap text-gray-700">{showDate(e.date)}</td>}
                <td className="px-3 py-1.5 whitespace-nowrap text-gray-600">{showTime(e.time) || '—'}</td>
                <td className="px-3 py-1.5"><span className={`px-2 py-0.5 rounded-full text-xs font-bold ${TYPES[e.type].badge}`}>{e.type}</span></td>
                <td className="px-3 py-1.5 font-mono text-xs text-gray-600 whitespace-nowrap">{e.ref}</td>
                <td className="px-3 py-1.5 font-semibold text-gray-800 whitespace-nowrap">{e.party}</td>
                <td className="px-3 py-1.5 text-gray-700">{e.detail}</td>
                <td className={`px-3 py-1.5 text-right font-bold whitespace-nowrap ${TYPES[e.type].amount}`}>{Rs(e.amount)}</td>
              </tr>
            ))}
          </tbody>
          {shown.length > 0 && (
            <tfoot>
              <tr className="bg-gray-900 text-white font-bold">
                <td colSpan={oneDay ? 6 : 7} className="px-3 py-2 text-xs">TOTAL — {shown.length} entries</td>
                {/* sales and purchases are not added together: the total shows only when one kind of entry is chosen */}
                <td className="px-3 py-2 text-right whitespace-nowrap">{type ? Rs(shown.reduce((a, e) => a + e.amount, 0)) : ''}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
