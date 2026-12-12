async function verifyLineToken(request) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const res = await fetch('https://api.line.me/v2/profile', {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) return null;
  return await res.json();
}

export async function onRequestPost({ request, env }) {
  const profile = await verifyLineToken(request);
  if (!profile || !profile.userId) {
    return Response.json({ error: 'Unauthorized: Invalid LINE token' }, { status: 401 });
  }

  const client = await env.DB.prepare('SELECT * FROM clients WHERE line_user_id = ?')
    .bind(profile.userId).first();
  if (!client) return Response.json({ error: 'ยังไม่ได้ผูกบัญชีลูกค้า' }, { status: 403 });

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS bill_payments (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL,
      client_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      paid_at TEXT NOT NULL,
      note TEXT DEFAULT '',
      slip_data TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'verified'
    )
  `).run();

  const { bill_id = '', amount, note = '', slip_data = '' } = await request.json();
  const payAmt = Number(amount);
  if (!payAmt || payAmt <= 0) return Response.json({ error: 'กรุณาระบุยอดเงินที่โอน' }, { status: 400 });

  const today = new Date().toISOString().slice(0, 10);
  const id = 'pay' + Date.now();
  await env.DB.prepare(
    'INSERT INTO bill_payments (id, bill_id, client_id, amount, paid_at, note, slip_data, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, bill_id, client.id, payAmt, today, note || 'แจ้งโอนผ่าน LINE LIFF', slip_data, 'pending').run();

  return Response.json({ ok: true, id, status: 'pending' });
}
