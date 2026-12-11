export async function onRequestPost({ request, env, params }) {
  const { signature_data } = await request.json();
  const appt = await env.DB.prepare('SELECT * FROM appointments WHERE id = ?').bind(params.id).first();
  if (!appt) return Response.json({ error: 'Appointment not found' }, { status: 404 });

  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  await env.DB.batch([
    env.DB.prepare('UPDATE appointments SET status = ?, signature_data = ?, checked_in_at = ? WHERE id = ?')
      .bind('done', signature_data || '', now, params.id),
    env.DB.prepare('UPDATE clients SET used_sessions = MIN(total_sessions, used_sessions + 1) WHERE id = ?')
      .bind(appt.client_id)
  ]);

  return Response.json({ ok: true, checked_in_at: now });
}
