export async function onRequestPatch({ request, env, params }) {
  const { status } = await request.json();
  if (status === 'rejected') {
    await env.DB.prepare('DELETE FROM appointments WHERE id = ?').bind(params.id).run();
  } else {
    await env.DB.prepare('UPDATE appointments SET status = ? WHERE id = ?').bind(status, params.id).run();
  }
  return Response.json({ ok: true });
}
