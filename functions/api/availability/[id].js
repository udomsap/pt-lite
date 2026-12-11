export async function onRequestPatch({ params, request, env }) {
  const { id } = params;
  const body = await request.json();
  if (typeof body.is_open !== 'undefined') {
    await env.DB.prepare('UPDATE availability_slots SET is_open = ? WHERE id = ?')
      .bind(body.is_open ? 1 : 0, id).run();
  }
  return Response.json({ ok: true, id });
}

export async function onRequestDelete({ params, env }) {
  const { id } = params;
  await env.DB.prepare('DELETE FROM availability_slots WHERE id = ?').bind(id).run();
  return Response.json({ ok: true, id });
}
