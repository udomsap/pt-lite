import { ensureSchema } from '../_lib/db.js';

export async function onRequestPost({ request, env }) {
  await ensureSchema(env.DB);
  const { name, phone = '', line_id = '', dob = '', occupation = '', emergency_contact = '', training_location = '' } = await request.json();
  if (!name) return Response.json({ error: 'กรุณากรอกชื่อลูกค้า' }, { status: 400 });
  const id = 'c' + Date.now();
  await env.DB.prepare(
    'INSERT INTO clients (id, name, phone, line_id, dob, occupation, emergency_contact, training_location) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, name, phone, line_id, dob, occupation, emergency_contact, training_location).run();
  return Response.json({ id, name, phone, line_id, dob, occupation, emergency_contact, training_location });
}
