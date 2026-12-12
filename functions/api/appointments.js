export async function onRequestPost({ request, env }) {
  const { client_id, date, time, status } = await request.json();
  if (!client_id || !date || !time) {
    return Response.json({ error: 'กรุณาระบุลูกค้า วันที่ และเวลา' }, { status: 400 });
  }

  const conflict = await env.DB.prepare(
    "SELECT id FROM appointments WHERE date = ? AND time = ? AND status IN ('requested', 'confirmed')"
  ).bind(date, time).first();
  if (conflict) {
    return Response.json({ error: 'เวลานี้มีคิวจองอยู่แล้ว กรุณาเลือกเวลาอื่น' }, { status: 409 });
  }

  const id = 'a' + Date.now();
  const st = status || 'requested';
  await env.DB.prepare('INSERT INTO appointments (id, client_id, date, time, status) VALUES (?, ?, ?, ?, ?)')
    .bind(id, client_id, date, time, st).run();
  return Response.json({ id, client_id, date, time, status: st });
}
