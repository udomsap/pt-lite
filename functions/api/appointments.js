export async function onRequestPost({ request, env }) {
  const { client_id, date, time, status } = await request.json();
  if (!client_id || !date || !time) return Response.json({ error: 'Missing fields' }, { status: 400 });
  const id = 'a' + Date.now();
  const st = status || 'requested';
  await env.DB.prepare('INSERT INTO appointments (id, client_id, date, time, status) VALUES (?, ?, ?, ?, ?)')
    .bind(id, client_id, date, time, st).run();
  return Response.json({ id, client_id, date, time, status: st });
}
