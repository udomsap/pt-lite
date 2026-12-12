const ALLOWED_STATUSES = ['requested', 'confirmed', 'rejected', 'cancelled'];

export async function onRequestPatch({ request, env, params }) {
  const { status } = await request.json();
  if (!ALLOWED_STATUSES.includes(status)) {
    return Response.json({ error: 'สถานะไม่ถูกต้อง' }, { status: 400 });
  }

  const appt = await env.DB.prepare('SELECT * FROM appointments WHERE id = ?').bind(params.id).first();
  if (!appt) return Response.json({ error: 'ไม่พบนัดหมายนี้' }, { status: 404 });
  if (appt.status === 'done') {
    return Response.json({ error: 'คิวนี้เซ็นรับและตัดรอบไปแล้ว ไม่สามารถเปลี่ยนสถานะได้' }, { status: 409 });
  }

  await env.DB.prepare('UPDATE appointments SET status = ? WHERE id = ?')
    .bind(status, params.id).run();
  return Response.json({ ok: true, id: params.id, status });
}

export async function onRequestDelete({ env, params }) {
  await env.DB.prepare('DELETE FROM appointments WHERE id = ?').bind(params.id).run();
  return Response.json({ ok: true, id: params.id });
}
