import { thaiTodayISO } from '../../../_lib/db.js';

export async function onRequestPost({ request, env, params }) {
  const bill = await env.DB.prepare('SELECT * FROM bills WHERE id = ?').bind(params.id).first();
  if (!bill) return Response.json({ error: 'ไม่พบบิลนี้' }, { status: 404 });

  const { amount, note = '' } = await request.json();
  const addAmt = Number(amount);
  if (!addAmt || addAmt <= 0) return Response.json({ error: 'กรุณาระบุยอดชำระที่ถูกต้อง' }, { status: 400 });

  const currentPaid = Number(bill.paid_amount ?? bill.amount);
  const newPaid = Math.min(Number(bill.amount), currentPaid + addAmt);
  const newStatus = newPaid >= Number(bill.amount) ? 'paid' : 'partial';
  const today = thaiTodayISO(0);

  await env.DB.batch([
    env.DB.prepare('INSERT INTO bill_payments (id, bill_id, client_id, amount, paid_at, note, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind('pay' + Date.now(), bill.id, bill.client_id, addAmt, today, note || 'ชำระเพิ่ม', 'verified'),
    env.DB.prepare('UPDATE bills SET paid_amount = ?, payment_status = ? WHERE id = ?')
      .bind(newPaid, newStatus, bill.id)
  ]);

  return Response.json({ ok: true, bill_id: bill.id, paid_amount: newPaid, payment_status: newStatus });
}
