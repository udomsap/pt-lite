import { ensureSchema } from '../../_lib/db.js';

export async function onRequestPatch({ request, env, params }) {
  await ensureSchema(env.DB);
  const { name, phone = '', line_id = '', dob = '', occupation = '', emergency_contact = '' } = await request.json();
  if (!name) return Response.json({ error: 'กรุณากรอกชื่อลูกค้า' }, { status: 400 });
  await env.DB.prepare(
    'UPDATE clients SET name = ?, phone = ?, line_id = ?, dob = ?, occupation = ?, emergency_contact = ? WHERE id = ?'
  ).bind(name, phone, line_id, dob, occupation, emergency_contact, params.id).run();
  return Response.json({ ok: true, id: params.id });
}
