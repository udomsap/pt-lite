export async function onRequestPost({ request, env }) {
  const { name, sessions, price } = await request.json();
  if (!name || !sessions || !price) return Response.json({ error: 'Missing fields' }, { status: 400 });
  const id = 'p' + Date.now();
  await env.DB.prepare('INSERT INTO packages (id, name, sessions, price) VALUES (?, ?, ?, ?)')
    .bind(id, name, Number(sessions), Number(price)).run();
  return Response.json({ id, name, sessions: Number(sessions), price: Number(price) });
}
