import { ensureSchema, thaiNowStr } from '../../../_lib/db.js';

export async function onRequestPost({ request, env, params }) {
  await ensureSchema(env.DB);
  const { signature_data, workout_log = '' } = await request.json();
  const appt = await env.DB.prepare('SELECT * FROM appointments WHERE id = ?').bind(params.id).first();
  if (!appt) return Response.json({ error: 'ไม่พบนัดหมายนี้' }, { status: 404 });
  if (appt.status === 'done') return Response.json({ error: 'คิวนี้ถูกเซ็นรับและตัดรอบไปแล้ว' }, { status: 409 });
  if (appt.status !== 'confirmed') return Response.json({ error: 'ต้องยืนยันนัดหมายก่อนทำการเซ็นรับ' }, { status: 400 });

  const client = await env.DB.prepare('SELECT total_sessions, used_sessions FROM clients WHERE id = ?')
    .bind(appt.client_id).first();
  if (client && (Number(client.total_sessions) - Number(client.used_sessions)) <= 0) {
    return Response.json({ error: 'จำนวนครั้งคงเหลือของลูกค้าหมดแล้ว (0 ครั้ง) กรุณาต่อคอร์สก่อนตัดรอบ' }, { status: 400 });
  }

  const now = thaiNowStr();
  await env.DB.batch([
    env.DB.prepare('UPDATE appointments SET status = ?, signature_data = ?, checked_in_at = ?, workout_log = ? WHERE id = ?')
      .bind('done', signature_data || '', now, workout_log || '', params.id),
    env.DB.prepare('UPDATE clients SET used_sessions = MIN(total_sessions, used_sessions + 1) WHERE id = ?')
      .bind(appt.client_id)
  ]);

  return Response.json({ ok: true, checked_in_at: now });
}
