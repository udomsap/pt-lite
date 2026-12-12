export async function onRequestPost({ request, env }) {
  const cols = [
    "ALTER TABLE clients ADD COLUMN line_id TEXT DEFAULT ''",
    "ALTER TABLE clients ADD COLUMN dob TEXT DEFAULT ''",
    "ALTER TABLE clients ADD COLUMN occupation TEXT DEFAULT ''",
    "ALTER TABLE clients ADD COLUMN emergency_contact TEXT DEFAULT ''"
  ];
  for (const sql of cols) {
    try { await env.DB.prepare(sql).run(); } catch (_) {}
  }

  const { name, phone = '', line_id = '', dob = '', occupation = '', emergency_contact = '' } = await request.json();
  if (!name) return Response.json({ error: 'กรุณากรอกชื่อลูกค้า' }, { status: 400 });
  const id = 'c' + Date.now();
  await env.DB.prepare(
    'INSERT INTO clients (id, name, phone, line_id, dob, occupation, emergency_contact) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, name, phone, line_id, dob, occupation, emergency_contact).run();
  return Response.json({ id, name, phone, line_id, dob, occupation, emergency_contact });
}
