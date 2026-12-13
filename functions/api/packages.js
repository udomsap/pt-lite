import { ensureSchema } from '../_lib/db.js';

export async function onRequestPost({ request, env, data }) {
  await ensureSchema(env.DB);
  const tid = data.user.id;
  const { name, sessions, price } = await request.json();
  if (!name || !sessions || !price) return Response.json({ error: 'Missing fields' }, { status: 400 });
  const id = 'p' + Date.now();
  await env.DB.prepare('INSERT INTO packages (id, trainer_id, name, sessions, price) VALUES (?, ?, ?, ?, ?)')
    .bind(id, tid, name, Number(sessions), Number(price)).run();
  return Response.json({ id, trainer_id: tid, name, sessions: Number(sessions), price: Number(price) });
}
