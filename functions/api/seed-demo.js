export async function onRequestPost({ env }) {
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
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS availability_slots (id TEXT PRIMARY KEY, date TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT DEFAULT '', is_open INTEGER NOT NULL DEFAULT 1, note TEXT DEFAULT '')`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS bill_payments (id TEXT PRIMARY KEY, bill_id TEXT NOT NULL, client_id TEXT NOT NULL, amount INTEGER NOT NULL, paid_at TEXT NOT NULL, note TEXT DEFAULT '', slip_data TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'verified')`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS promotions (id TEXT PRIMARY KEY, name TEXT NOT NULL, discount_type TEXT NOT NULL DEFAULT 'amount', discount_value INTEGER NOT NULL DEFAULT 0, bonus_sessions INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1)`)
  ]);

  const fmtDate = (offsetDays) => {
    const d = new Date(Date.now() + offsetDays * 86400000);
    return d.toISOString().slice(0, 10);
  };
  const today = fmtDate(0);
  const tomorrow = fmtDate(1);
  const yesterday = fmtDate(-1);

  await env.DB.batch([
    // Packages
    env.DB.prepare("INSERT OR REPLACE INTO packages (id, name, sessions, price) VALUES ('demo_p1', 'PT 5 ครั้ง ทดลองเรียน', 5, 3900)"),
    env.DB.prepare("INSERT OR REPLACE INTO packages (id, name, sessions, price) VALUES ('demo_p2', 'PT 10 ครั้ง', 10, 7000)"),
    env.DB.prepare("INSERT OR REPLACE INTO packages (id, name, sessions, price) VALUES ('demo_p3', 'PT 20 ครั้ง (สุดคุ้ม)', 20, 12900)"),

    // Promotions
    env.DB.prepare("INSERT OR REPLACE INTO promotions (id, name, discount_type, discount_value, bonus_sessions, active) VALUES ('demo_pr1', 'ลูกค้าใหม่ ลดทันที 500 บาท', 'amount', 500, 0, 1)"),
    env.DB.prepare("INSERT OR REPLACE INTO promotions (id, name, discount_type, discount_value, bonus_sessions, active) VALUES ('demo_pr2', 'ต่อคอร์สก่อนหมด แถมฟรี 1 ครั้ง', 'amount', 0, 1, 1)"),
    env.DB.prepare("INSERT OR REPLACE INTO promotions (id, name, discount_type, discount_value, bonus_sessions, active) VALUES ('demo_pr3', 'โปรช่วงบ่าย Off-Peak ลด 10%', 'percent', 10, 0, 1)"),

    // Clients (Full 6 fields)
    env.DB.prepare("INSERT OR REPLACE INTO clients (id, name, phone, line_id, dob, occupation, emergency_contact, pkg_name, total_sessions, used_sessions, expiry, line_user_id) VALUES ('demo_c1', 'ปิ่น', '089-333-4444', '@pin_fit', '1995-04-18', 'พนักงานบริษัท', 'คุณแม่ 081-222-3333', 'PT 10 ครั้ง', 10, 4, ?, '')").bind(fmtDate(65)),
    env.DB.prepare("INSERT OR REPLACE INTO clients (id, name, phone, line_id, dob, occupation, emergency_contact, pkg_name, total_sessions, used_sessions, expiry, line_user_id) VALUES ('demo_c2', 'ต้น', '081-111-2222', '@ton_runner', '1991-09-22', 'เจ้าของธุรกิจ', 'คุณแนน 086-444-5555', 'PT 10 ครั้ง (ราคาเดิมพิเศษ)', 10, 8, ?, 'U_DEMO_TON')").bind(fmtDate(18)),
    env.DB.prepare("INSERT OR REPLACE INTO clients (id, name, phone, line_id, dob, occupation, emergency_contact, pkg_name, total_sessions, used_sessions, expiry, line_user_id) VALUES ('demo_c3', 'บอส', '086-555-6666', '@boss_gym', '1998-01-10', 'โปรแกรมเมอร์', 'คุณพ่อ 082-777-8888', 'PT 5 ครั้ง ทดลองเรียน', 5, 4, ?, 'U_DEMO_BOSS')").bind(fmtDate(12)),
    env.DB.prepare("INSERT OR REPLACE INTO clients (id, name, phone, line_id, dob, occupation, emergency_contact, pkg_name, total_sessions, used_sessions, expiry, line_user_id) VALUES ('demo_c4', 'มายด์', '092-888-9999', '@mild_yoga', '1996-11-05', 'ดีไซเนอร์', 'พี่สาว 089-111-0000', 'PT 20 ครั้ง (สุดคุ้ม)', 20, 4, ?, '')").bind(fmtDate(82)),

    // Bills (Full paid + Partial installment + Custom price)
    env.DB.prepare("INSERT OR REPLACE INTO bills (id, date, client_id, pkg_name, amount, paid_amount, payment_status, sessions, promo_name) VALUES ('B-101', ?, 'demo_c1', 'PT 10 ครั้ง', 7000, 7000, 'paid', 10, '')").bind(fmtDate(-15)),
    env.DB.prepare("INSERT OR REPLACE INTO bills (id, date, client_id, pkg_name, amount, paid_amount, payment_status, sessions, promo_name) VALUES ('B-102', ?, 'demo_c2', 'PT 10 ครั้ง (ราคาเดิมพิเศษ)', 6500, 6500, 'paid', 10, 'ลูกค้าใหม่ ลดทันที 500 บาท')").bind(fmtDate(-28)),
    env.DB.prepare("INSERT OR REPLACE INTO bills (id, date, client_id, pkg_name, amount, paid_amount, payment_status, sessions, promo_name) VALUES ('B-103', ?, 'demo_c3', 'PT 5 ครั้ง ทดลองเรียน', 3900, 2000, 'partial', 5, '')").bind(fmtDate(-7)),
    env.DB.prepare("INSERT OR REPLACE INTO bills (id, date, client_id, pkg_name, amount, paid_amount, payment_status, sessions, promo_name) VALUES ('B-104', ?, 'demo_c4', 'PT 20 ครั้ง (สุดคุ้ม)', 12900, 12900, 'paid', 20, '')").bind(fmtDate(-5)),

    // Payments (Verified + Pending LINE transfer for B-103)
    env.DB.prepare("INSERT OR REPLACE INTO bill_payments (id, bill_id, client_id, amount, paid_at, note, status) VALUES ('demo_pay1', 'B-101', 'demo_c1', 7000, ?, 'ชำระเต็มจำนวน', 'verified')").bind(fmtDate(-15)),
    env.DB.prepare("INSERT OR REPLACE INTO bill_payments (id, bill_id, client_id, amount, paid_at, note, status) VALUES ('demo_pay2', 'B-102', 'demo_c2', 6500, ?, 'ชำระเต็มจำนวน', 'verified')").bind(fmtDate(-28)),
    env.DB.prepare("INSERT OR REPLACE INTO bill_payments (id, bill_id, client_id, amount, paid_at, note, status) VALUES ('demo_pay3', 'B-103', 'demo_c3', 2000, ?, 'ชำระงวดที่ 1', 'verified')").bind(fmtDate(-7)),
    env.DB.prepare("INSERT OR REPLACE INTO bill_payments (id, bill_id, client_id, amount, paid_at, note, slip_data, status) VALUES ('demo_pay4', 'B-103', 'demo_c3', 1900, ?, 'แจ้งโอนงวดที่ 2 ผ่าน LINE LIFF', ?, 'pending')").bind(
      today,
      'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="360" height="460" viewBox="0 0 360 460"><rect width="360" height="460" rx="18" fill="#f8fafc"/><rect x="16" y="16" width="328" height="428" rx="14" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/><rect x="16" y="16" width="328" height="72" rx="14" fill="#162544"/><text x="180" y="50" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="18" font-weight="bold">E-SLIP โอนเงินสำเร็จ</text><text x="180" y="72" text-anchor="middle" fill="#F26522" font-family="sans-serif" font-size="12" font-weight="bold">DEMO TRANSFER SLIP</text><text x="180" y="130" text-anchor="middle" fill="#16a34a" font-family="sans-serif" font-size="15" font-weight="bold">✓ ทำรายการสำเร็จ</text><text x="180" y="170" text-anchor="middle" fill="#0f172a" font-family="sans-serif" font-size="32" font-weight="bold">฿1,900.00</text><line x1="36" y1="196" x2="324" y2="196" stroke="#e2e8f0" stroke-dasharray="4 4"/><text x="40" y="228" fill="#64748b" font-family="sans-serif" font-size="13">จากบัญชี:</text><text x="320" y="228" text-anchor="end" fill="#0f172a" font-family="sans-serif" font-size="13" font-weight="bold">นาย บอส (Demo)</text><text x="40" y="258" fill="#64748b" font-family="sans-serif" font-size="13">ไปยังบัญชี:</text><text x="320" y="258" text-anchor="end" fill="#0f172a" font-family="sans-serif" font-size="13" font-weight="bold">PUENFIT STUDIO</text><text x="40" y="288" fill="#64748b" font-family="sans-serif" font-size="13">เลขที่อ้างอิง:</text><text x="320" y="288" text-anchor="end" fill="#0f172a" font-family="sans-serif" font-size="13" font-weight="bold">PF-${today.replace(/-/g,'')}-0190</text><text x="40" y="318" fill="#64748b" font-family="sans-serif" font-size="13">หมายเหตุ:</text><text x="320" y="318" text-anchor="end" fill="#0f172a" font-family="sans-serif" font-size="13">ชำระงวดที่ 2 บิล B-103</text><rect x="130" y="350" width="100" height="64" rx="8" fill="#f1f5f9" stroke="#cbd5e1"/><text x="180" y="388" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="11">QR VERIFIED</text></svg>`)
    ),
    env.DB.prepare("INSERT OR REPLACE INTO bill_payments (id, bill_id, client_id, amount, paid_at, note, status) VALUES ('demo_pay5', 'B-104', 'demo_c4', 12900, ?, 'ชำระเต็มจำนวน', 'verified')").bind(fmtDate(-5)),

    // Availability Slots (Today & Tomorrow)
    env.DB.prepare("INSERT OR REPLACE INTO availability_slots (id, date, start_time, end_time, is_open) VALUES ('demo_av1', ?, '09:00', '10:00', 1)").bind(today),
    env.DB.prepare("INSERT OR REPLACE INTO availability_slots (id, date, start_time, end_time, is_open) VALUES ('demo_av2', ?, '10:30', '11:30', 1)").bind(today),
    env.DB.prepare("INSERT OR REPLACE INTO availability_slots (id, date, start_time, end_time, is_open) VALUES ('demo_av3', ?, '14:00', '15:00', 0)").bind(today),
    env.DB.prepare("INSERT OR REPLACE INTO availability_slots (id, date, start_time, end_time, is_open) VALUES ('demo_av4', ?, '17:30', '18:30', 1)").bind(today),
    env.DB.prepare("INSERT OR REPLACE INTO availability_slots (id, date, start_time, end_time, is_open) VALUES ('demo_av5', ?, '19:00', '20:00', 1)").bind(today),
    env.DB.prepare("INSERT OR REPLACE INTO availability_slots (id, date, start_time, end_time, is_open) VALUES ('demo_av6', ?, '08:30', '09:30', 1)").bind(tomorrow),
    env.DB.prepare("INSERT OR REPLACE INTO availability_slots (id, date, start_time, end_time, is_open) VALUES ('demo_av7', ?, '10:00', '11:00', 1)").bind(tomorrow),
    env.DB.prepare("INSERT OR REPLACE INTO availability_slots (id, date, start_time, end_time, is_open) VALUES ('demo_av8', ?, '16:00', '17:00', 1)").bind(tomorrow),

    // Appointments (All statuses: requested, confirmed, done, cancelled)
    env.DB.prepare("INSERT OR REPLACE INTO appointments (id, client_id, date, time, status) VALUES ('demo_a1', 'demo_c1', ?, '09:00', 'confirmed')").bind(today),
    env.DB.prepare("INSERT OR REPLACE INTO appointments (id, client_id, date, time, status) VALUES ('demo_a2', 'demo_c2', ?, '17:30', 'requested')").bind(today),
    env.DB.prepare("INSERT OR REPLACE INTO appointments (id, client_id, date, time, status) VALUES ('demo_a3', 'demo_c3', ?, '19:00', 'confirmed')").bind(today),
    env.DB.prepare("INSERT OR REPLACE INTO appointments (id, client_id, date, time, status) VALUES ('demo_a4', 'demo_c4', ?, '10:00', 'confirmed')").bind(tomorrow),
    env.DB.prepare("INSERT OR REPLACE INTO appointments (id, client_id, date, time, status, checked_in_at, workout_log) VALUES ('demo_a5', 'demo_c1', ?, '10:00', 'done', ?, ?)").bind(
      yesterday, yesterday + ' 11:00',
      'Barbell Squat (4 เซต · 10 ครั้ง/เซต · นน. 30/35/40/40 kg)\nRomanian Deadlift (3 เซต · 12 ครั้ง/เซต · นน. 30 kg)\nWalking Lunges (3 เซต · 12 ครั้ง/เซต · นน. 10 kg)\nโน้ต: โฟกัสลงลึกขึ้น ฟอร์มหลังตรงดีมาก'
    ),
    env.DB.prepare("INSERT OR REPLACE INTO appointments (id, client_id, date, time, status, checked_in_at, workout_log) VALUES ('demo_a7', 'demo_c1', ?, '10:00', 'done', ?, ?)").bind(
      fmtDate(-4), fmtDate(-4) + ' 11:00',
      'Dumbbell Bench Press (3 เซต · 12 ครั้ง/เซต · นน. 12/14/14 kg)\nLat Pulldown (4 เซต · 12 ครั้ง/เซต · นน. 25/30/30/30 kg)\nPlank (3 เซต · 60 วินาที)'
    ),
    env.DB.prepare("INSERT OR REPLACE INTO appointments (id, client_id, date, time, status, checked_in_at, workout_log) VALUES ('demo_a8', 'demo_c2', ?, '18:00', 'done', ?, ?)").bind(
      fmtDate(-2), fmtDate(-2) + ' 19:00',
      'Incline Barbell Press (4 เซต · 10 ครั้ง/เซต · นน. 40/45/50/50 kg)\nSeated Cable Row (4 เซต · 12 ครั้ง/เซต · นน. 45 kg)\nFace Pull (3 เซต · 15 ครั้ง/เซต · นน. 20 kg)\nโน้ต: เพิ่มน้ำหนักอกบนได้อีก 5kg สัปดาห์หน้า'
    ),
    env.DB.prepare("INSERT OR REPLACE INTO appointments (id, client_id, date, time, status) VALUES ('demo_a6', 'demo_c3', ?, '14:00', 'cancelled')").bind(yesterday)
  ]);

  return Response.json({ ok: true, seeded: true });
}
