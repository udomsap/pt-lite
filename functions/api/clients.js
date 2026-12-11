export async function onRequestPost({ request, env }) {
  const { name, phone } = await request.json();
  if (!name) return Response.json({ error: 'Missing name' }, { status: 400 });
  const id = 'c' + Date.now();
  await env.DB.prepare('INSERT INTO clients (id, name, phone) VALUES (?, ?, ?)')
    .bind(id, name, phone || '').run();
  return Response.json({ id, name, phone: phone || '' });
}
