import * as XLSX from 'xlsx';
import { API_URL, apiFetch } from '../api';

// Backup: downloads everything in the accounts (purchases, sales, payments, parties) as one Excel file,
// one sheet each, with every column as it is saved on the server.
const SHEETS = [
  ['Purchases', 'purchases'],
  ['Sales', 'sales'],
  ['Payments', 'payments'],
  ['Parties', 'parties'],
];

export async function downloadBackup() {
  const data = await Promise.all(SHEETS.map(async ([, path]) => {
    const res = await apiFetch(`${API_URL}/api/${path}`);
    if (!res.ok) throw new Error(`Could not read ${path} (${res.status})`);
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  }));
  const wb = XLSX.utils.book_new();
  SHEETS.forEach(([name], i) => {
    const ws = XLSX.utils.json_to_sheet(data[i].length ? data[i] : [{ note: 'No entries' }]);
    XLSX.utils.book_append_sheet(wb, ws, name);
  });
  const stamp = new Date().toLocaleString('sv-SE').slice(0, 16).replace(' ', '_').replace(':', '-');
  XLSX.writeFile(wb, `Khurram-Studio-Accounts-Backup-${stamp}.xlsx`);
  return SHEETS.map(([name], i) => `${data[i].length} ${name.toLowerCase()}`).join(', ');
}
