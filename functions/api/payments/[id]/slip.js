export async function onRequestGet({ env, params }) {
  const row = await env.DB.prepare('SELECT slip_data FROM bill_payments WHERE id = ?')
    .bind(params.id).first();
  if (!row) return Response.json({ error: 'ไม่พบรายการชำระเงินนี้' }, { status: 404 });
  return Response.json({ slip_data: row.slip_data || '' });
}
