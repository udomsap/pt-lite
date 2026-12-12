export async function onRequestPost({ request, env }) {
  try { await env.DB.prepare("ALTER TABLE bills ADD COLUMN paid_amount INTEGER DEFAULT 0").run(); } catch (_) {}
  try { await env.DB.prepare("ALTER TABLE bills ADD COLUMN payment_status TEXT DEFAULT 'paid'").run(); } catch (_) {}
  try { await env.DB.prepare("ALTER TABLE bills ADD COLUMN sessions INTEGER DEFAULT 0").run(); } catch (_) {}
  try { await env.DB.prepare("ALTER TABLE bills ADD COLUMN promo_name TEXT DEFAULT ''").run(); } catch (_) {}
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
  const { client_id, package_id, custom_name, custom_sessions, custom_price, promo_id = '', paid_amount, note = '' } = body;
  const client = await env.DB.prepare('SELECT * FROM clients WHERE id = ?').bind(client_id).first();
  if (!client) return Response.json({ error: 'ไม่พบข้อมูลลูกค้า' }, { status: 404 });

  let pkgName = custom_name || 'คอร์สกำหนดเอง';
  let sessions = Number(custom_sessions || 0);
  let basePrice = Number(custom_price || 0);

  if (package_id && package_id !== 'custom') {
    const pkg = await env.DB.prepare('SELECT * FROM packages WHERE id = ?').bind(package_id).first();
    if (!pkg) return Response.json({ error: 'ไม่พบแพ็คเกจ' }, { status: 404 });
    pkgName = custom_name || pkg.name;
    sessions = custom_sessions ? Number(custom_sessions) : Number(pkg.sessions);
    basePrice = custom_price !== undefined && custom_price !== '' ? Number(custom_price) : Number(pkg.price);
  }

  if (sessions <= 0 || basePrice < 0) {
    return Response.json({ error: 'กรุณาระบุจำนวนครั้งและราคาให้ถูกต้อง' }, { status: 400 });
  }

  let promoName = '';
  let finalPrice = basePrice;
  if (promo_id) {
    const promo = await env.DB.prepare('SELECT * FROM promotions WHERE id = ?').bind(promo_id).first();
    if (promo) {
      const minAmt = Number(promo.min_amount || 0);
      if (promo.promo_condition === 'min_spend' && basePrice < minAmt) {
        return Response.json({ error: `โปรโมชั่น "${promo.name}" ต้องมียอดขั้นต่ำ ฿${minAmt.toLocaleString()}` }, { status: 400 });
      }
      promoName = promo.name;
      if (promo.discount_type === 'amount') finalPrice = Math.max(0, basePrice - Number(promo.discount_value || 0));
      if (promo.discount_type === 'percent') finalPrice = Math.max(0, Math.round(basePrice * (1 - Number(promo.discount_value || 0) / 100)));
      if (Number(promo.bonus_sessions || 0) > 0) sessions += Number(promo.bonus_sessions);
    }
  }

  const initialPaid = paid_amount !== undefined && paid_amount !== '' ? Math.max(0, Math.min(finalPrice, Number(paid_amount))) : finalPrice;
  const paymentStatus = initialPaid >= finalPrice ? 'paid' : initialPaid > 0 ? 'partial' : 'unpaid';

  const { c: count } = await env.DB.prepare('SELECT COUNT(*) as c FROM bills').first();
  const billId = 'B-' + String(count + 1).padStart(3, '0');
  const today = new Date().toISOString().slice(0, 10);
  const expiryDate = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);

  const stmts = [
    env.DB.prepare('INSERT INTO bills (id, date, client_id, pkg_name, amount, paid_amount, payment_status, sessions, promo_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(billId, today, client_id, pkgName, finalPrice, initialPaid, paymentStatus, sessions, promoName),
    env.DB.prepare('UPDATE clients SET pkg_name = ?, total_sessions = total_sessions + ?, expiry = ? WHERE id = ?')
      .bind(pkgName, sessions, expiryDate, client_id)
  ];

  if (initialPaid > 0) {
    stmts.push(
      env.DB.prepare('INSERT INTO bill_payments (id, bill_id, client_id, amount, paid_at, note, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind('pay' + Date.now(), billId, client_id, initialPaid, today, note || 'ชำระงวดที่ 1', 'verified')
    );
  }

  await env.DB.batch(stmts);
  return Response.json({ id: billId, date: today, client_id, pkg_name: pkgName, amount: finalPrice, paid_amount: initialPaid, payment_status: paymentStatus, sessions, promo_name: promoName });
}
