import { ensureSchema } from '../_lib/db.js';

export async function onRequestPost({ request, env, data }) {
  await ensureSchema(env.DB);
  const tid = data.user.id;
  const { name, phone = '', line_id = '', dob = '', occupation = '', emergency_contact = '', training_location = '' } = await request.json();
  if (!name) return Response.json({ error: 'กรุณากรอกชื่อลูกค้า' }, { status: 400 });
  const id = 'c' + Date.now();
  await env.DB.prepare(
    'INSERT INTO clients (id, trainer_id, name, phone, line_id, dob, occupation, emergency_contact, training_location) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, tid, name, phone, line_id, dob, occupation, emergency_contact, training_location).run();
  return Response.json({ id, trainer_id: tid, name, phone, line_id, dob, occupation, emergency_contact, training_location });
}
