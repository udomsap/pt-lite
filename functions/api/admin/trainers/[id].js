export async function onRequestPatch({ request, env, params }) {
  const { password, display_name, active } = await request.json();
  const target = await env.DB.prepare('SELECT * FROM trainers WHERE id = ?').bind(params.id).first();
  if (!target) return Response.json({ error: 'ไม่พบบัญชีนี้' }, { status: 404 });

  const newPass = password ? String(password).trim() : target.password;
  const newName = display_name !== undefined ? String(display_name).trim() : target.display_name;
  const newActive = active !== undefined ? (active ? 1 : 0) : target.active;

  await env.DB.prepare('UPDATE trainers SET password = ?, display_name = ?, active = ? WHERE id = ?')
    .bind(newPass, newName, newActive, params.id).run();
  return Response.json({ ok: true, id: params.id });
}

export async function onRequestDelete({ env, params, data }) {
  if (params.id === data.user.id || params.id === 'tr_admin') {
    return Response.json({ error: 'ไม่สามารถลบบัญชี Admin หลักได้' }, { status: 400 });
  }
  await env.DB.prepare('DELETE FROM trainers WHERE id = ?').bind(params.id).run();
  return Response.json({ ok: true, id: params.id });
}
