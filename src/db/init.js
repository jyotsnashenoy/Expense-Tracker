const PARENTS = [
  { name: 'Food', color: '#42A5F5', icon: 'Food' },
  { name: 'Transport', color: '#FF7043', icon: 'Transport' },
  { name: 'Shopping', color: null, icon: 'Shopping' },
  { name: 'Phone Bill', color: '#7E57C2', icon: 'Phone' },
  { name: 'Others', color: '#78909C', icon: 'Others' },
];

const SHOPPING_CHILDREN = [
  { name: 'Grocery', color: '#66BB6A', icon: 'Grocery' },
  { name: 'Clothes & Skin', color: '#EC407A', icon: 'Clothes' },
];

export async function initDb(db) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      color TEXT,
      icon TEXT NOT NULL,
      parent_id INTEGER
    );
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL,
      category_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      note TEXT,
      photo_uri TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER,
      amount REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
    CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category_id);
  `);

  const row = await db.getFirstAsync('SELECT COUNT(*) AS n FROM categories');
  if (row.n > 0) {
    await db.runAsync("UPDATE categories SET color = '#42A5F5' WHERE name = 'Food' AND color = '#FF7043'");
    await db.runAsync("UPDATE categories SET color = '#FF7043' WHERE name = 'Transport' AND color = '#42A5F5'");
    return;
  }

  for (const c of PARENTS) {
    const res = await db.runAsync(
      'INSERT INTO categories (name, color, icon) VALUES (?, ?, ?)',
      [c.name, c.color, c.icon]
    );
    if (c.name === 'Shopping') {
      for (const s of SHOPPING_CHILDREN) {
        await db.runAsync(
          'INSERT INTO categories (name, color, icon, parent_id) VALUES (?, ?, ?, ?)',
          [s.name, s.color, s.icon, res.lastInsertRowId]
        );
      }
    }
  }
}