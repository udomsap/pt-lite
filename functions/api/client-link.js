async function ensureClientLineColumn(db) {
  try {
    await db.prepare("ALTER TABLE clients ADD COLUMN line_user_id TEXT DEFAULT ''").run();
  } catch (_) {}
}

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

const normalizePhone = (p) => String(p || '').replace(/\D/g, '');

export async function onRequestPost({ request, env }) {
  await ensureClientLineColumn(env.DB);
  const profile = await verifyLineToken(request);
  if (!profile || !profile.userId) {
    return Response.json({ error: 'Unauthorized: Invalid LINE token' }, { status: 401 });
  }

  const { phone } = await request.json();
  const targetDigits = normalizePhone(phone);
  if (targetDigits.length < 9) {
    return Response.json({ error: 'กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง' }, { status: 400 });
  }

  const allClients = await env.DB.prepare('SELECT * FROM clients').all();
  const matched = allClients.results.find(c => normalizePhone(c.phone) === targetDigits);

  if (!matched) {
    return Response.json({ error: 'ไม่พบเบอร์โทรนี้ในระบบ กรุณาแจ้งโค้ชให้เพิ่มเบอร์โทรของคุณก่อนครับ' }, { status: 404 });
  }

  if (matched.line_user_id && matched.line_user_id !== profile.userId) {
    return Response.json({ error: 'เบอร์โทรนี้ถูกผูกกับบัญชี LINE อื่นแล้ว กรุณาติดต่อโค้ชครับ' }, { status: 409 });
  }

  await env.DB.prepare('UPDATE clients SET line_user_id = ? WHERE id = ?')
    .bind(profile.userId, matched.id).run();

  return Response.json({ ok: true, client_id: matched.id, name: matched.name });
}
