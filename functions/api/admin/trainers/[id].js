import { pushLineMessage } from '../../../_lib/line.js';
import { hashPassword } from '../../../_lib/auth.js';

export async function onRequestPatch({ request, env, params }) {
  const { username, password, display_name, active, phone } = await request.json();
  const target = await env.DB.prepare('SELECT * FROM trainers WHERE id = ?').bind(params.id).first();
  if (!target) return Response.json({ error: 'ไม่พบบัญชีนี้' }, { status: 404 });

  let newUser = target.username;
  if (username !== undefined && String(username).trim()) {
    const cleanU = String(username).trim().toLowerCase();
    if (cleanU !== target.username.toLowerCase()) {
      const dup = await env.DB.prepare('SELECT id FROM trainers WHERE LOWER(username) = ? AND id != ?')
        .bind(cleanU, params.id).first();
      if (dup) return Response.json({ error: 'ID นี้มีผู้ใช้งานแล้ว กรุณาใช้ชื่ออื่น' }, { status: 409 });
      newUser = cleanU;
    }
  }

  const plainNewPass = password ? String(password).trim() : '';
  const newPass = plainNewPass ? await hashPassword(plainNewPass) : target.password;
  const newName = display_name !== undefined ? String(display_name).trim() : target.display_name;
  const newActive = active !== undefined ? (active ? 1 : 0) : target.active;
  const newPhone = phone !== undefined ? String(phone).trim() : (target.phone || '');
  const clearReset = plainNewPass ? '' : (target.reset_requested_at || '');

  await env.DB.prepare(
    'UPDATE trainers SET username = ?, password = ?, display_name = ?, active = ?, phone = ?, reset_requested_at = ? WHERE id = ?'
  ).bind(newUser, newPass, newName, newActive, newPhone, clearReset, params.id).run();

  if (plainNewPass && target.line_user_id && env.LINE_CHANNEL_ACCESS_TOKEN) {
    await pushLineMessage(
      env,
      target.line_user_id,
      `🔑 Admin ได้ตั้งรหัสผ่านใหม่ให้บัญชีของคุณแล้ว\n\nID: ${newUser}\nรหัสผ่านใหม่: ${plainNewPass}\n\nสามารถเข้าสู่ระบบได้ทันทีครับ`
    );
  }

  return Response.json({ ok: true, id: params.id });
}

export async function onRequestDelete({ env, params, data }) {
  if (params.id === data.user.id || params.id === 'tr_admin') {
    return Response.json({ error: 'ไม่สามารถลบบัญชี Admin หลักได้' }, { status: 400 });
  }
  await env.DB.prepare('DELETE FROM trainers WHERE id = ?').bind(params.id).run();
  return Response.json({ ok: true, id: params.id });
}
