export async function onRequestPost({ request, env, params }) {
  try { await env.DB.prepare("ALTER TABLE appointments ADD COLUMN workout_log TEXT DEFAULT ''").run(); } catch (_) {}

  const { signature_data, workout_log = '' } = await request.json();
  const appt = await env.DB.prepare('SELECT * FROM appointments WHERE id = ?').bind(params.id).first();
  if (!appt) return Response.json({ error: 'ไม่พบนัดหมายนี้' }, { status: 404 });
  if (appt.status === 'done') {
    return Response.json({ error: 'คิวนี้ถูกเซ็นรับและตัดรอบไปแล้ว' }, { status: 409 });
  }
  if (appt.status !== 'confirmed') {
    return Response.json({ error: 'ต้องยืนยันนัดหมายก่อนทำการเซ็นรับ' }, { status: 400 });
  }

  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  await env.DB.batch([
    env.DB.prepare('UPDATE appointments SET status = ?, signature_data = ?, checked_in_at = ?, workout_log = ? WHERE id = ?')
      .bind('done', signature_data || '', now, workout_log || '', params.id),
    env.DB.prepare('UPDATE clients SET used_sessions = MIN(total_sessions, used_sessions + 1) WHERE id = ?')
      .bind(appt.client_id)
  ]);

  return Response.json({ ok: true, checked_in_at: now });
}

export async function onRequestDelete({ env, params }) {
  const appt = await env.DB.prepare('SELECT * FROM appointments WHERE id = ?').bind(params.id).first();
  if (!appt) return Response.json({ error: 'ไม่พบนัดหมายนี้' }, { status: 404 });

  const stmts = [
    env.DB.prepare("UPDATE appointments SET status = 'confirmed', signature_data = '', checked_in_at = '' WHERE id = ?").bind(params.id)
  ];
  if (appt.status === 'done') {
    stmts.push(
      env.DB.prepare('UPDATE clients SET used_sessions = MAX(0, used_sessions - 1) WHERE id = ?').bind(appt.client_id)
    );
  }
  await env.DB.batch(stmts);
  return Response.json({ ok: true, refunded: appt.status === 'done' });
}
