import { ensureSchema } from '../_lib/db.js';
import { normalizePhone } from '../_lib/line.js';

export async function onRequestPost({ request, env }) {
  await ensureSchema(env.DB);
  const { phone, accessToken } = await request.json();
  const cleanPhone = normalizePhone(phone);
  if (!cleanPhone || cleanPhone.length < 9) {
    return Response.json({ error: 'กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง' }, { status: 400 });
  }
  if (!accessToken) {
    return Response.json({ error: 'ไม่พบ LINE Access Token กรุณาเปิดผ่านแอป LINE' }, { status: 400 });
  }

  // Verify LINE access token
  const profileRes = await fetch('https://api.line.me/v2/profile', {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!profileRes.ok) {
    return Response.json({ error: 'ยืนยันตัวตนกับ LINE ไม่สำเร็จ กรุณาลองใหม่' }, { status: 401 });
  }
  const profile = await profileRes.json();
  const lineUserId = profile.userId;
  if (!lineUserId) {
    return Response.json({ error: 'ไม่พบ LINE User ID' }, { status: 400 });
  }

  // Find matching trainer or admin by normalized phone
  const { results } = await env.DB.prepare(
    'SELECT id, username, display_name, role, phone FROM trainers WHERE active = 1'
  ).all();

  const matched = results.find(t => normalizePhone(t.phone) === cleanPhone);
  if (!matched) {
    return Response.json({
      error: 'ไม่พบเบอร์โทรนี้ในระบบทีมงาน กรุณาแจ้ง Admin ให้บันทึกเบอร์โทรในบัญชีก่อน'
    }, { status: 404 });
  }

  await env.DB.prepare('UPDATE trainers SET line_user_id = ? WHERE id = ?')
    .bind(lineUserId, matched.id)
    .run();

  return Response.json({
    ok: true,
    username: matched.username,
    display_name: matched.display_name,
    role: matched.role,
    line_name: profile.displayName || ''
  });
}
