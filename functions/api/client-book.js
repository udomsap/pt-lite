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

  const { date, time } = await request.json();
  if (!date || !time) {
    return Response.json({ error: 'กรุณาเลือกวันที่และเวลา' }, { status: 400 });
  }

  const conflict = await env.DB.prepare(
    "SELECT id FROM appointments WHERE date = ? AND time = ? AND status IN ('requested', 'confirmed')"
  ).bind(date, time).first();
  if (conflict) {
    return Response.json({ error: 'เวลานี้มีคิวจองอยู่แล้ว กรุณาเลือกเวลาอื่น' }, { status: 409 });
  }

  const id = 'a' + Date.now();
  await env.DB.prepare('INSERT INTO appointments (id, client_id, date, time, status) VALUES (?, ?, ?, ?, ?)')
    .bind(id, client.id, date, time, 'requested').run();

  return Response.json({ ok: true, id, date, time, status: 'requested' });
}
