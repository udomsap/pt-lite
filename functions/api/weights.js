import { ensureSchema, thaiTodayISO } from '../_lib/db.js';

export async function onRequestPost({ request, env, data }) {
  await ensureSchema(env.DB);
  const tid = data.user.id;
  const { client_id, date, weight, note = '' } = await request.json();
  const w = Number(weight);
  if (!client_id || !w || w <= 0) {
    return Response.json({ error: 'กรุณาระบุน้ำหนักให้ถูกต้อง' }, { status: 400 });
  }
  const id = 'wl' + Date.now();
  const d = date || thaiTodayISO(0);
  await env.DB.prepare('INSERT INTO weight_logs (id, trainer_id, client_id, date, weight, note) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, tid, client_id, d, w, note || '').run();
  return Response.json({ ok: true, id, client_id, date: d, weight: w, note });
}

export async function onRequestDelete({ request, env, data }) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return Response.json({ error: 'Missing id' }, { status: 400 });
  await env.DB.prepare('DELETE FROM weight_logs WHERE id = ? AND trainer_id = ?').bind(id, data.user.id).run();
  return Response.json({ ok: true, id });
}
