export const toDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Only selectable categories: Shopping is replaced by its subcategories.
export const getCategories = (db) =>
  db.getAllAsync(`
    SELECT * FROM categories c
    WHERE NOT EXISTS (SELECT 1 FROM categories s WHERE s.parent_id = c.id)
    ORDER BY id
  `);

export const addExpense = (db, { amount, categoryId, date = toDay(), note, photoUri = null }) =>
  db.runAsync(
    'INSERT INTO expenses (amount, category_id, date, note, photo_uri) VALUES (?, ?, ?, ?, ?)',
    [amount, categoryId, date, note, photoUri]
  );

export const getMonthTotal = async (db) => {
  const row = await db.getFirstAsync(
    'SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE substr(date, 1, 7) = ?',
    [toDay().slice(0, 7)]
  );
  return row.total;
};

export const getTodayTotal = async (db) => {
  const row = await db.getFirstAsync(
    'SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE date = ?',
    [toDay()]
  );
  return row.total;
};

export const getWeekTotal = async (db) => {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - diff);
  const row = await db.getFirstAsync(
    'SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE date >= ?',
    [toDay(d)]
  );
  return row.total;
};

export const getRecent = (db) =>
  db.getAllAsync(`
    SELECT e.id, e.category_id, e.amount, e.date, e.note, e.photo_uri, c.name, c.color, c.icon
    FROM expenses e JOIN categories c ON c.id = e.category_id
    ORDER BY e.date DESC, e.id DESC LIMIT 4
  `);

export const getAllExpenses = (db) =>
  db.getAllAsync(`
    SELECT e.id, e.amount, e.date, e.note, e.photo_uri, c.name, c.color, c.icon
    FROM expenses e JOIN categories c ON c.id = e.category_id
    ORDER BY e.date DESC, e.id DESC
  `);

export const deleteExpense = (db, id) =>
  db.runAsync('DELETE FROM expenses WHERE id = ?', [id]);

export const getExpenseById = (db, id) =>
  db.getFirstAsync('SELECT * FROM expenses WHERE id = ?', [id]);

export const updateExpense = (db, { id, amount, categoryId, date, note, photoUri = null }) =>
  db.runAsync(
    'UPDATE expenses SET amount = ?, category_id = ?, date = ?, note = ?, photo_uri = ? WHERE id = ?',
    [amount, categoryId, date, note, photoUri, id]
  );

export const getSetting = async (db, key) => {
  const row = await db.getFirstAsync('SELECT value FROM settings WHERE key = ?', [key]);
  return row ? row.value : null;
};

export const getCategoryBudgets = async (db) => {
  const rows = await db.getAllAsync('SELECT category_id, amount FROM budgets WHERE category_id IS NOT NULL');
  const map = {};
  for (const r of rows) map[r.category_id] = r.amount;
  return map;
};

export const setCategoryBudgets = async (db, items) => {
  await db.runAsync('DELETE FROM budgets WHERE category_id IS NOT NULL');
  for (const { categoryId, amount } of items) {
    if (amount > 0) {
      await db.runAsync('INSERT INTO budgets (category_id, amount) VALUES (?, ?)', [categoryId, amount]);
    }
  }
};

export const setSetting = (db, key, value) =>
  db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);

export const getMonthByCategory = (db) =>
  db.getAllAsync(
    `SELECT c.id, c.name, c.color, c.icon, COALESCE(SUM(e.amount), 0) AS total
     FROM expenses e JOIN categories c ON c.id = e.category_id
     WHERE substr(e.date, 1, 7) = ?
     GROUP BY c.id
     ORDER BY total DESC`,
    [toDay().slice(0, 7)]
  );

export const getPeriodTotal = async (db, sinceDate) => {
  const row = await db.getFirstAsync(
    'SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE date >= ?',
    [sinceDate]
  );
  return row.total;
};

export const getPeriodByCategory = (db, sinceDate) =>
  db.getAllAsync(
    `SELECT c.id, c.name, c.color, c.icon, COALESCE(SUM(e.amount), 0) AS total
     FROM expenses e JOIN categories c ON c.id = e.category_id
     WHERE e.date >= ?
     GROUP BY c.id
     ORDER BY total DESC`,
    [sinceDate]
  );

export const getPeriodTotalRange = async (db, startDate, endDate) => {
  const row = await db.getFirstAsync(
    'SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE date >= ? AND date <= ?',
    [startDate, endDate]
  );
  return row.total;
};

export const getPeriodByCategoryRange = (db, startDate, endDate) =>
  db.getAllAsync(
    `SELECT c.id, c.name, c.color, c.icon, COALESCE(SUM(e.amount), 0) AS total
     FROM expenses e JOIN categories c ON c.id = e.category_id
     WHERE e.date >= ? AND e.date <= ?
     GROUP BY c.id
     ORDER BY total DESC`,
    [startDate, endDate]
  );

export const getMonthlyTrend = (db, sinceMonth, endMonth) =>
  db.getAllAsync(
    `SELECT substr(date, 1, 7) AS month, COALESCE(SUM(amount), 0) AS total
     FROM expenses
     WHERE substr(date, 1, 7) >= ? AND substr(date, 1, 7) <= ?
     GROUP BY month
     ORDER BY month ASC`,
    [sinceMonth, endMonth]
  );

export const getDailyTrend = (db, startDate, endDate) =>
  db.getAllAsync(
    `SELECT date AS day, COALESCE(SUM(amount), 0) AS total
     FROM expenses
     WHERE date >= ? AND date <= ?
     GROUP BY day
     ORDER BY day ASC`,
    [startDate, endDate]
  );

export const getAllCategories = (db) =>
  db.getAllAsync('SELECT * FROM categories ORDER BY COALESCE(parent_id, id), parent_id IS NOT NULL, id');

export const addCategory = (db, { name, color, icon }) =>
  db.runAsync('INSERT INTO categories (name, color, icon) VALUES (?, ?, ?)', [name, color, icon]);

export const getBudget = async (db) => {
  const row = await db.getFirstAsync('SELECT amount FROM budgets WHERE category_id IS NULL LIMIT 1');
  return row ? row.amount : 0;
};

export const setBudget = async (db, amount) => {
  const existing = await db.getFirstAsync('SELECT id FROM budgets WHERE category_id IS NULL LIMIT 1');
  if (existing) {
    return db.runAsync('UPDATE budgets SET amount = ? WHERE id = ?', [amount, existing.id]);
  }
  return db.runAsync('INSERT INTO budgets (category_id, amount) VALUES (NULL, ?)', [amount]);
};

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
