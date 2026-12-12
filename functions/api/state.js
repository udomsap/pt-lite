export async function onRequestGet({ env }) {
  const migrations = [
    "ALTER TABLE clients ADD COLUMN line_user_id TEXT DEFAULT ''",
    "ALTER TABLE clients ADD COLUMN line_id TEXT DEFAULT ''",
    "ALTER TABLE clients ADD COLUMN dob TEXT DEFAULT ''",
    "ALTER TABLE clients ADD COLUMN occupation TEXT DEFAULT ''",
    "ALTER TABLE clients ADD COLUMN emergency_contact TEXT DEFAULT ''",
    "ALTER TABLE bills ADD COLUMN paid_amount INTEGER DEFAULT 0",
    "ALTER TABLE bills ADD COLUMN payment_status TEXT DEFAULT 'paid'",
    "ALTER TABLE bills ADD COLUMN sessions INTEGER DEFAULT 0",
    "ALTER TABLE bills ADD COLUMN promo_name TEXT DEFAULT ''",
    "ALTER TABLE appointments ADD COLUMN workout_log TEXT DEFAULT ''"
  ];
  for (const sql of migrations) {
    try { await env.DB.prepare(sql).run(); } catch (_) {}
  }

  await env.DB.batch([
    env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS availability_slots (
        id TEXT PRIMARY KEY,
        date TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT DEFAULT '',
        is_open INTEGER NOT NULL DEFAULT 1,
        note TEXT DEFAULT ''
      )
    `),
    env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS bill_payments (
        id TEXT PRIMARY KEY,
        bill_id TEXT NOT NULL,
        client_id TEXT NOT NULL,
        amount INTEGER NOT NULL,
        paid_at TEXT NOT NULL,
        note TEXT DEFAULT '',
        slip_data TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'verified'
      )
    `),
    env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS promotions (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        discount_type TEXT NOT NULL DEFAULT 'amount',
        discount_value INTEGER NOT NULL DEFAULT 0,
        bonus_sessions INTEGER NOT NULL DEFAULT 0,
        active INTEGER NOT NULL DEFAULT 1
      )
    `)
  ]);

  const [packages, clients, bills, appointments, availability, payments, promotions] = await Promise.all([
    env.DB.prepare('SELECT * FROM packages').all(),
    env.DB.prepare('SELECT * FROM clients').all(),
    env.DB.prepare('SELECT * FROM bills ORDER BY rowid DESC').all(),
    env.DB.prepare('SELECT * FROM appointments ORDER BY date ASC, time ASC').all(),
    env.DB.prepare('SELECT * FROM availability_slots ORDER BY date ASC, start_time ASC').all(),
    env.DB.prepare('SELECT * FROM bill_payments ORDER BY rowid DESC').all(),
    env.DB.prepare('SELECT * FROM promotions ORDER BY rowid DESC').all()
  ]);

  return Response.json({
    packages: packages.results,
    clients: clients.results,
    bills: bills.results,
    appointments: appointments.results,
    availability: availability.results,
    payments: payments.results,
    promotions: promotions.results
  });
}
