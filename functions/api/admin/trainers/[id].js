import { pushLineMessage } from '../../../_lib/line.js';

export async function onRequestPatch({ request, env, params }) {
  const { password, display_name, active, phone } = await request.json();
  const target = await env.DB.prepare('SELECT * FROM trainers WHERE id = ?').bind(params.id).first();
  if (!target) return Response.json({ error: 'ไม่พบบัญชีนี้' }, { status: 404 });

  const newPass = password ? String(password).trim() : target.password;
  const newName = display_name !== undefined ? String(display_name).trim() : target.display_name;
  const newActive = active !== undefined ? (active ? 1 : 0) : target.active;
  const newPhone = phone !== undefined ? String(phone).trim() : (target.phone || '');
  const clearReset = password ? '' : (target.reset_requested_at || '');

  await env.DB.prepare(
    'UPDATE trainers SET password = ?, display_name = ?, active = ?, phone = ?, reset_requested_at = ? WHERE id = ?'
  ).bind(newPass, newName, newActive, newPhone, clearReset, params.id).run();

  if (password && target.line_user_id && env.LINE_CHANNEL_ACCESS_TOKEN) {
    await pushLineMessage(
      env,
      target.line_user_id,
      `🔑 Admin ได้ตั้งรหัสผ่านใหม่ให้บัญชีของคุณแล้ว\n\nID: ${target.username}\nรหัสผ่านใหม่: ${newPass}\n\nสามารถเข้าสู่ระบบได้ทันทีครับ`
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
