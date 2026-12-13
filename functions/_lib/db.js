let schemaReady = false;

export function thaiTodayISO(offsetDays = 0) {
  const d = new Date(Date.now() + 7 * 3600000 + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

export function thaiNowStr() {
  const d = new Date(Date.now() + 7 * 3600000);
  return d.toISOString().slice(0, 16).replace('T', ' ');
}

export async function ensureSchema(db) {
  if (schemaReady) return;
  try {
    const chk = await db.prepare(
      "SELECT (SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND name='idx_promos_trainer') AS has_idx, (SELECT reset_otp_attempts FROM trainers LIMIT 1) AS otp_col"
    ).first();
    if (chk && chk.has_idx > 0) {
      schemaReady = true;
      return;
    }
  } catch (_) {}
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS trainers (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, password TEXT NOT NULL, display_name TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'trainer', active INTEGER NOT NULL DEFAULT 1, phone TEXT DEFAULT '', line_user_id TEXT DEFAULT '', reset_otp TEXT DEFAULT '', reset_otp_exp TEXT DEFAULT '', reset_requested_at TEXT DEFAULT '')`),
    db.prepare(`CREATE TABLE IF NOT EXISTS packages (id TEXT PRIMARY KEY, trainer_id TEXT NOT NULL DEFAULT 'tr_default', name TEXT NOT NULL, sessions INTEGER NOT NULL, price INTEGER NOT NULL)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS clients (id TEXT PRIMARY KEY, trainer_id TEXT NOT NULL DEFAULT 'tr_default', name TEXT NOT NULL, phone TEXT DEFAULT '', pkg_name TEXT DEFAULT 'ยังไม่มีแพ็คเกจ', total_sessions INTEGER DEFAULT 0, used_sessions INTEGER DEFAULT 0, expiry TEXT DEFAULT '-', line_user_id TEXT DEFAULT '', line_id TEXT DEFAULT '', dob TEXT DEFAULT '', occupation TEXT DEFAULT '', emergency_contact TEXT DEFAULT '', training_location TEXT DEFAULT '')`),
    db.prepare(`CREATE TABLE IF NOT EXISTS bills (id TEXT PRIMARY KEY, trainer_id TEXT NOT NULL DEFAULT 'tr_default', date TEXT NOT NULL, client_id TEXT NOT NULL, pkg_name TEXT NOT NULL, amount INTEGER NOT NULL, paid_amount INTEGER DEFAULT 0, payment_status TEXT DEFAULT 'paid', sessions INTEGER DEFAULT 0, promo_name TEXT DEFAULT '')`),
    db.prepare(`CREATE TABLE IF NOT EXISTS appointments (id TEXT PRIMARY KEY, trainer_id TEXT NOT NULL DEFAULT 'tr_default', client_id TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'requested', signature_data TEXT DEFAULT '', checked_in_at TEXT DEFAULT '', workout_log TEXT DEFAULT '')`),
    db.prepare(`CREATE TABLE IF NOT EXISTS availability_slots (id TEXT PRIMARY KEY, trainer_id TEXT NOT NULL DEFAULT 'tr_default', date TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT DEFAULT '', is_open INTEGER NOT NULL DEFAULT 1, note TEXT DEFAULT '')`),
    db.prepare(`CREATE TABLE IF NOT EXISTS bill_payments (id TEXT PRIMARY KEY, trainer_id TEXT NOT NULL DEFAULT 'tr_default', bill_id TEXT NOT NULL, client_id TEXT NOT NULL, amount INTEGER NOT NULL, paid_at TEXT NOT NULL, note TEXT DEFAULT '', slip_data TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'verified')`),
    db.prepare(`CREATE TABLE IF NOT EXISTS promotions (id TEXT PRIMARY KEY, trainer_id TEXT NOT NULL DEFAULT 'tr_default', name TEXT NOT NULL, discount_type TEXT NOT NULL DEFAULT 'amount', discount_value INTEGER NOT NULL DEFAULT 0, bonus_sessions INTEGER NOT NULL DEFAULT 0, promo_condition TEXT NOT NULL DEFAULT 'no_min', min_amount INTEGER NOT NULL DEFAULT 0, target_pkg_id TEXT NOT NULL DEFAULT '', start_date TEXT NOT NULL DEFAULT '', end_date TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS weight_logs (id TEXT PRIMARY KEY, trainer_id TEXT NOT NULL DEFAULT 'tr_default', client_id TEXT NOT NULL, date TEXT NOT NULL, weight REAL NOT NULL, note TEXT DEFAULT '')`)
  ]);
  const migrations = [
    "ALTER TABLE packages ADD COLUMN trainer_id TEXT NOT NULL DEFAULT 'tr_default'",
    "ALTER TABLE clients ADD COLUMN trainer_id TEXT NOT NULL DEFAULT 'tr_default'",
    "ALTER TABLE bills ADD COLUMN trainer_id TEXT NOT NULL DEFAULT 'tr_default'",
    "ALTER TABLE appointments ADD COLUMN trainer_id TEXT NOT NULL DEFAULT 'tr_default'",
    "ALTER TABLE availability_slots ADD COLUMN trainer_id TEXT NOT NULL DEFAULT 'tr_default'",
    "ALTER TABLE bill_payments ADD COLUMN trainer_id TEXT NOT NULL DEFAULT 'tr_default'",
    "ALTER TABLE promotions ADD COLUMN trainer_id TEXT NOT NULL DEFAULT 'tr_default'",
    "ALTER TABLE weight_logs ADD COLUMN trainer_id TEXT NOT NULL DEFAULT 'tr_default'",
    "ALTER TABLE clients ADD COLUMN line_user_id TEXT DEFAULT ''",
    "ALTER TABLE clients ADD COLUMN line_id TEXT DEFAULT ''",
    "ALTER TABLE clients ADD COLUMN dob TEXT DEFAULT ''",
    "ALTER TABLE clients ADD COLUMN occupation TEXT DEFAULT ''",
    "ALTER TABLE clients ADD COLUMN emergency_contact TEXT DEFAULT ''",
    "ALTER TABLE clients ADD COLUMN training_location TEXT DEFAULT ''",
    "ALTER TABLE bills ADD COLUMN paid_amount INTEGER DEFAULT 0",
    "ALTER TABLE bills ADD COLUMN payment_status TEXT DEFAULT 'paid'",
    "ALTER TABLE bills ADD COLUMN sessions INTEGER DEFAULT 0",
    "ALTER TABLE bills ADD COLUMN promo_name TEXT DEFAULT ''",
    "ALTER TABLE appointments ADD COLUMN workout_log TEXT DEFAULT ''",
    "ALTER TABLE promotions ADD COLUMN promo_condition TEXT NOT NULL DEFAULT 'no_min'",
    "ALTER TABLE promotions ADD COLUMN min_amount INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE promotions ADD COLUMN target_pkg_id TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE promotions ADD COLUMN start_date TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE promotions ADD COLUMN end_date TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE trainers ADD COLUMN phone TEXT DEFAULT ''",
    "ALTER TABLE trainers ADD COLUMN line_user_id TEXT DEFAULT ''",
    "ALTER TABLE trainers ADD COLUMN reset_otp TEXT DEFAULT ''",
    "ALTER TABLE trainers ADD COLUMN reset_otp_exp TEXT DEFAULT ''",
    "ALTER TABLE trainers ADD COLUMN reset_requested_at TEXT DEFAULT ''",
    "ALTER TABLE trainers ADD COLUMN reset_otp_attempts INTEGER DEFAULT 0"
  ];
  for (const sql of migrations) {
    try { await db.prepare(sql).run(); } catch (_) {}
  }
  // Seed default Admin + default Trainer + create high-speed B-Tree indexes for scale
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO trainers (id, username, password, display_name, role, active) VALUES ('tr_admin', 'admin', 'admin1234', 'ผู้ดูแลระบบ (Admin)', 'admin', 1)"),
    db.prepare("INSERT OR IGNORE INTO trainers (id, username, password, display_name, role, active) VALUES ('tr_default', 'coach1', '1234', 'โค้ชหลัก (Coach 1)', 'trainer', 1)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_clients_trainer ON clients(trainer_id)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_clients_line ON clients(line_user_id)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_appts_trainer_date ON appointments(trainer_id, date, time)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_appts_client_date ON appointments(client_id, date, time)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_avail_trainer_date ON availability_slots(trainer_id, date, start_time)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_bills_trainer ON bills(trainer_id)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_bills_client ON bills(client_id)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_payments_trainer ON bill_payments(trainer_id)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_payments_bill ON bill_payments(bill_id)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_payments_client ON bill_payments(client_id)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_weights_trainer_date ON weight_logs(trainer_id, date DESC)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_weights_client_date ON weight_logs(client_id, date DESC)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_packages_trainer ON packages(trainer_id)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_promos_trainer ON promotions(trainer_id)")
  ]);
  schemaReady = true;
}
