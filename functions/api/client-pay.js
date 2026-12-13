import { ensureSchema, thaiTodayISO } from '../_lib/db.js';
import { verifyLineToken } from '../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  await ensureSchema(env.DB);
  const profile = await verifyLineToken(request, env);
  if (!profile || !profile.userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const client = await env.DB.prepare('SELECT id, trainer_id FROM clients WHERE line_user_id = ?')
    .bind(profile.userId).first();
  if (!client) return Response.json({ error: 'ยังไม่ได้ผูกบัญชีลูกค้า' }, { status: 403 });
  const tid = client.trainer_id || 'tr_default';

  const { bill_id = '', amount, note = '', slip_data = '' } = await request.json();
  const payAmt = Number(amount);
  if (!payAmt || payAmt <= 0) return Response.json({ error: 'กรุณาระบุยอดเงินที่โอน' }, { status: 400 });

  const today = thaiTodayISO(0);
  const id = 'pay' + Date.now();
  await env.DB.prepare(
    'INSERT INTO bill_payments (id, trainer_id, bill_id, client_id, amount, paid_at, note, slip_data, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, tid, bill_id, client.id, payAmt, today, note || 'แจ้งโอนผ่าน LINE LIFF', slip_data, 'pending').run();

  return Response.json({ ok: true, id, status: 'pending' });
}
