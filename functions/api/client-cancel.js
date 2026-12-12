async function verifyLineToken(request) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const res = await fetch('https://api.line.me/v2/profile', {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) return null;
  return await res.json();
}

export async function onRequestPost({ request, env }) {
  const profile = await verifyLineToken(request);
  if (!profile || !profile.userId) {
    return Response.json({ error: 'Unauthorized: Invalid LINE token' }, { status: 401 });
  }

  const client = await env.DB.prepare('SELECT id FROM clients WHERE line_user_id = ?')
    .bind(profile.userId).first();
  if (!client) {
    return Response.json({ error: 'ยังไม่ได้ผูกบัญชีลูกค้า' }, { status: 403 });
  }

  const { appointment_id } = await request.json();
  if (!appointment_id) {
    return Response.json({ error: 'ไม่พบรหัสนัดหมาย' }, { status: 400 });
  }

  const appt = await env.DB.prepare('SELECT * FROM appointments WHERE id = ? AND client_id = ?')
    .bind(appointment_id, client.id).first();
  if (!appt) {
    return Response.json({ error: 'ไม่พบนัดหมายของคุณ' }, { status: 404 });
  }
  if (!['requested', 'confirmed'].includes(appt.status)) {
    return Response.json({ error: 'ไม่สามารถยกเลิกนัดหมายนี้ได้' }, { status: 409 });
  }

  await env.DB.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ?")
    .bind(appointment_id).run();

  return Response.json({ ok: true, id: appointment_id, status: 'cancelled' });
}
