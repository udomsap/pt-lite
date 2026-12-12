export async function onRequestPatch({ request, env, params }) {
  const { name, sessions, price } = await request.json();
  if (!name || !sessions || !price) return Response.json({ error: 'กรุณากรอกข้อมูลให้ครบ' }, { status: 400 });
  await env.DB.prepare('UPDATE packages SET name = ?, sessions = ?, price = ? WHERE id = ?')
    .bind(name, Number(sessions), Number(price), params.id).run();
  return Response.json({ ok: true, id: params.id });
}

export async function onRequestDelete({ env, params }) {
  await env.DB.prepare('DELETE FROM packages WHERE id = ?').bind(params.id).run();
  return Response.json({ ok: true, id: params.id });
}
