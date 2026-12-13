import { ensureSchema, thaiTodayISO } from '../_lib/db.js';

export async function onRequestPost({ request, env, data }) {
  await ensureSchema(env.DB);
  const tid = data.user.id;
  const body = await request.json();
  const { client_id, package_id, custom_name, custom_sessions, custom_price, promo_id = '', paid_amount, note = '' } = body;
  const client = await env.DB.prepare('SELECT * FROM clients WHERE id = ? AND trainer_id = ?').bind(client_id, tid).first();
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
      if (promo.promo_condition === 'stack_existing' && promo.target_pkg_id && promo.target_pkg_id !== package_id) {
        return Response.json({ error: `โปรโมชั่น "${promo.name}" ใช้ได้เฉพาะคอร์สมาตรฐานที่กำหนดเท่านั้น` }, { status: 400 });
      }
      promoName = promo.name;
      if (promo.discount_type === 'amount') finalPrice = Math.max(0, basePrice - Number(promo.discount_value || 0));
      if (promo.discount_type === 'percent') finalPrice = Math.max(0, Math.round(basePrice * (1 - Number(promo.discount_value || 0) / 100)));
      if (Number(promo.bonus_sessions || 0) > 0) sessions += Number(promo.bonus_sessions);
    }
  }

  const initialPaid = paid_amount !== undefined && paid_amount !== '' ? Math.max(0, Math.min(finalPrice, Number(paid_amount))) : finalPrice;
  const paymentStatus = initialPaid >= finalPrice ? 'paid' : initialPaid > 0 ? 'partial' : 'unpaid';

  // Safe sequential bill ID using MAX instead of COUNT(*)
  const maxRow = await env.DB.prepare("SELECT MAX(CAST(SUBSTR(id, 3) AS INTEGER)) as max_num FROM bills WHERE id LIKE 'B-%'").first();
  const nextNum = (Number(maxRow?.max_num) || 0) + 1;
  const billId = 'B-' + String(nextNum).padStart(3, '0');
  const today = thaiTodayISO(0);
  const expiryDate = thaiTodayISO(90);

  const stmts = [
    env.DB.prepare('INSERT INTO bills (id, trainer_id, date, client_id, pkg_name, amount, paid_amount, payment_status, sessions, promo_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(billId, tid, today, client_id, pkgName, finalPrice, initialPaid, paymentStatus, sessions, promoName),
    env.DB.prepare('UPDATE clients SET pkg_name = ?, total_sessions = total_sessions + ?, expiry = ? WHERE id = ? AND trainer_id = ?')
      .bind(pkgName, sessions, expiryDate, client_id, tid)
  ];

  if (initialPaid > 0) {
    stmts.push(
      env.DB.prepare('INSERT INTO bill_payments (id, trainer_id, bill_id, client_id, amount, paid_at, note, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .bind('pay' + Date.now(), tid, billId, client_id, initialPaid, today, note || 'ชำระงวดที่ 1', 'verified')
    );
  }

  await env.DB.batch(stmts);
  return Response.json({ id: billId, date: today, client_id, pkg_name: pkgName, amount: finalPrice, paid_amount: initialPaid, payment_status: paymentStatus, sessions, promo_name: promoName });
}
