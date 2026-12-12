export async function onRequestPost({ env, params }) {
  const pay = await env.DB.prepare('SELECT * FROM bill_payments WHERE id = ?').bind(params.id).first();
  if (!pay) return Response.json({ error: 'ไม่พบรายการแจ้งโอนนี้' }, { status: 404 });
  await env.DB.prepare("UPDATE bill_payments SET status = 'rejected' WHERE id = ?").bind(pay.id).run();
  return Response.json({ ok: true, id: pay.id, status: 'rejected' });
}
