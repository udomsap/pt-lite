import { verifyLineToken } from '../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  const profile = await verifyLineToken(request, env);
  if (!profile || !profile.userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const client = await env.DB.prepare('SELECT id, trainer_id FROM clients WHERE line_user_id = ?')
    .bind(profile.userId).first();
  if (!client) return Response.json({ error: 'ยังไม่ได้ผูกบัญชีลูกค้า' }, { status: 403 });
  const tid = client.trainer_id || 'tr_default';

  const { date, time } = await request.json();
  if (!date || !time) return Response.json({ error: 'กรุณาเลือกวันที่และเวลา' }, { status: 400 });

  const conflict = await env.DB.prepare(
    "SELECT id FROM appointments WHERE trainer_id = ? AND date = ? AND time = ? AND status IN ('requested', 'confirmed')"
  ).bind(tid, date, time).first();
  if (conflict) return Response.json({ error: 'เวลานี้มีคิวจองอยู่แล้ว กรุณาเลือกเวลาอื่น' }, { status: 409 });

  const id = 'a' + Date.now();
  await env.DB.prepare('INSERT INTO appointments (id, trainer_id, client_id, date, time, status) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, tid, client.id, date, time, 'requested').run();

  return Response.json({ ok: true, id, date, time, status: 'requested' });
}
