export async function onRequestPatch({ request, env, params }) {
  const { active } = await request.json();
  await env.DB.prepare('UPDATE promotions SET active = ? WHERE id = ?')
    .bind(active ? 1 : 0, params.id).run();
  return Response.json({ ok: true });
}

export async function onRequestDelete({ env, params }) {
  await env.DB.prepare('DELETE FROM promotions WHERE id = ?').bind(params.id).run();
  return Response.json({ ok: true });
}
