CREATE TABLE IF NOT EXISTS packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sessions INTEGER NOT NULL,
  price INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  pkg_name TEXT DEFAULT 'ยังไม่มีแพ็คเกจ',
  total_sessions INTEGER DEFAULT 0,
  used_sessions INTEGER DEFAULT 0,
  expiry TEXT DEFAULT '-',
  line_user_id TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS bills (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  client_id TEXT NOT NULL,
  pkg_name TEXT NOT NULL,
  amount INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested',
  signature_data TEXT DEFAULT '',
  checked_in_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS availability_slots (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT DEFAULT '',
  is_open INTEGER NOT NULL DEFAULT 1,
  note TEXT DEFAULT ''
);

INSERT OR IGNORE INTO packages (id, name, sessions, price) VALUES
  ('p1', 'PT 10 ครั้ง', 10, 12000),
  ('p2', 'PT 20 ครั้ง (ประหยัด)', 20, 21000),
  ('p3', 'PT 5 ครั้ง ทดลอง', 5, 6500);

INSERT OR IGNORE INTO clients (id, name, phone, pkg_name, total_sessions, used_sessions, expiry) VALUES
  ('c1', 'ต้น', '081-111-2222', 'PT 20 ครั้ง (ประหยัด)', 20, 18, '2026-12-30'),
  ('c2', 'ปิ่น', '089-333-4444', 'PT 10 ครั้ง', 10, 4, '2027-02-15'),
  ('c3', 'บอส', '086-555-6666', 'PT 10 ครั้ง', 10, 9, '2026-12-25');

INSERT OR IGNORE INTO bills (id, date, client_id, pkg_name, amount) VALUES
  ('B-001', '2026-10-01', 'c1', 'PT 20 ครั้ง (ประหยัด)', 21000),
  ('B-002', '2026-11-01', 'c2', 'PT 10 ครั้ง', 12000),
  ('B-003', '2026-11-10', 'c3', 'PT 10 ครั้ง', 12000);

INSERT OR IGNORE INTO appointments (id, client_id, date, time, status) VALUES
  ('a1', 'c1', '2026-12-10', '07:00', 'confirmed'),
  ('a2', 'c2', '2026-12-10', '18:00', 'confirmed'),
  ('a3', 'c3', '2026-12-11', '09:00', 'requested');
