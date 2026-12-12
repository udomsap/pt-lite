export async function onRequestGet({ env, params }) {
  const row = await env.DB.prepare('SELECT signature_data FROM appointments WHERE id = ?')
    .bind(params.id).first();
  if (!row) return Response.json({ error: 'ไม่พบนัดหมายนี้' }, { status: 404 });
  return Response.json({ signature_data: row.signature_data || '' });
}
