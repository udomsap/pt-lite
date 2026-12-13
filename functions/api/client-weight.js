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

  const { weight, note = '' } = await request.json();
  const w = Number(weight);
  if (!w || w <= 0) return Response.json({ error: 'กรุณาระบุน้ำหนักให้ถูกต้อง' }, { status: 400 });

  const id = 'wl' + Date.now();
  const date = thaiTodayISO(0);
  await env.DB.prepare('INSERT INTO weight_logs (id, trainer_id, client_id, date, weight, note) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, tid, client.id, date, w, note || 'บันทึกเองผ่าน LINE').run();

  return Response.json({ ok: true, id, date, weight: w });
}
