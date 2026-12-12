export async function onRequestPost({ env, params }) {
  const pay = await env.DB.prepare('SELECT * FROM bill_payments WHERE id = ?').bind(params.id).first();
  if (!pay) return Response.json({ error: 'ไม่พบรายการแจ้งโอนนี้' }, { status: 404 });
  if (pay.status === 'verified') return Response.json({ ok: true });

  const stmts = [
    env.DB.prepare("UPDATE bill_payments SET status = 'verified' WHERE id = ?").bind(pay.id)
  ];

  if (pay.bill_id) {
    const bill = await env.DB.prepare('SELECT * FROM bills WHERE id = ?').bind(pay.bill_id).first();
    if (bill) {
      const currentPaid = Number(bill.paid_amount ?? 0);
      const newPaid = Math.min(Number(bill.amount), currentPaid + Number(pay.amount));
      const newStatus = newPaid >= Number(bill.amount) ? 'paid' : 'partial';
      stmts.push(
        env.DB.prepare('UPDATE bills SET paid_amount = ?, payment_status = ? WHERE id = ?')
          .bind(newPaid, newStatus, bill.id)
      );
    }
  }

  await env.DB.batch(stmts);
  return Response.json({ ok: true });
}
