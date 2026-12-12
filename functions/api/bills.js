export async function onRequestPost({ request, env }) {
  try { await env.DB.prepare("ALTER TABLE bills ADD COLUMN paid_amount INTEGER DEFAULT 0").run(); } catch (_) {}
  try { await env.DB.prepare("ALTER TABLE bills ADD COLUMN payment_status TEXT DEFAULT 'paid'").run(); } catch (_) {}
  try { await env.DB.prepare("ALTER TABLE bills ADD COLUMN sessions INTEGER DEFAULT 0").run(); } catch (_) {}
  await env.DB.prepare(`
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
  `).run();

  const body = await request.json();
  const { client_id, package_id, paid_amount, note = '' } = body;
  const client = await env.DB.prepare('SELECT * FROM clients WHERE id = ?').bind(client_id).first();
  const pkg = await env.DB.prepare('SELECT * FROM packages WHERE id = ?').bind(package_id).first();
  if (!client || !pkg) return Response.json({ error: 'ไม่พบข้อมูลลูกค้าหรือแพ็คเกจ' }, { status: 404 });

  const totalAmount = Number(pkg.price);
  const initialPaid = paid_amount !== undefined && paid_amount !== '' ? Math.max(0, Math.min(totalAmount, Number(paid_amount))) : totalAmount;
  const paymentStatus = initialPaid >= totalAmount ? 'paid' : initialPaid > 0 ? 'partial' : 'unpaid';

  const { c: count } = await env.DB.prepare('SELECT COUNT(*) as c FROM bills').first();
  const billId = 'B-' + String(count + 1).padStart(3, '0');
  const today = new Date().toISOString().slice(0, 10);
  const expiryDate = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);

  const stmts = [
    env.DB.prepare('INSERT INTO bills (id, date, client_id, pkg_name, amount, paid_amount, payment_status, sessions) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(billId, today, client_id, pkg.name, totalAmount, initialPaid, paymentStatus, pkg.sessions),
    env.DB.prepare('UPDATE clients SET pkg_name = ?, total_sessions = total_sessions + ?, expiry = ? WHERE id = ?')
      .bind(pkg.name, pkg.sessions, expiryDate, client_id)
  ];

  if (initialPaid > 0) {
    stmts.push(
      env.DB.prepare('INSERT INTO bill_payments (id, bill_id, client_id, amount, paid_at, note, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind('pay' + Date.now(), billId, client_id, initialPaid, today, note || 'ชำระงวดที่ 1', 'verified')
    );
  }

  await env.DB.batch(stmts);
  return Response.json({ id: billId, date: today, client_id, pkg_name: pkg.name, amount: totalAmount, paid_amount: initialPaid, payment_status: paymentStatus });
}
