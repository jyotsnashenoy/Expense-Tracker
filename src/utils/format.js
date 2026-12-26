import { CURRENCY } from '../../assets/theme';
import { toDay } from '../db/queries';

export const formatMoney = (n) => {
  const isWhole = Number.isInteger(n);
  return `${CURRENCY}${n.toLocaleString('en-IN', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

export const formatDate = (dateStr) => {
  const today = toDay();
  if (dateStr === today) return 'Today';
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  if (dateStr === toDay(yest)) return 'Yesterday';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

export const formatShortDate = (d) =>
  d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

export const groupExpensesByDate = (items) => {
  const groups = [];
  const map = new Map();
  let lastMonth = '';

  for (const item of items) {
    const monthKey = item.date.slice(0, 7);
    if (!map.has(item.date)) {
      const [y, m, d] = item.date.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const monthLabel = monthKey !== lastMonth
        ? dt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
        : null;
      lastMonth = monthKey;
      const dayLabel = dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short' });
      const section = { date: item.date, monthLabel, dayLabel, total: 0, data: [] };
      map.set(item.date, section);
      groups.push(section);
    }
    const sec = map.get(item.date);
    sec.data.push(item);
    sec.total += item.amount;
  }
  return groups;
};

