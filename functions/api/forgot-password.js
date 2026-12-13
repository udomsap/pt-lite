import { ensureSchema, thaiNowStr } from '../_lib/db.js';
import { pushLineMessage } from '../_lib/line.js';
import { hashPassword } from '../_lib/auth.js';

function generateOTP() {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

export async function onRequestPost({ request, env }) {
  await ensureSchema(env.DB);
  const body = await request.json();
  const action = body.action || 'request';
  const username = (body.username || '').trim().toLowerCase();

  if (!username) {
    return Response.json({ error: 'กรุณากรอก ID ผู้ใช้งาน' }, { status: 400 });
  }

  const user = await env.DB.prepare(
    'SELECT id, username, display_name, role, active, line_user_id, reset_otp, reset_otp_exp, reset_otp_attempts FROM trainers WHERE LOWER(username) = ?'
  ).bind(username).first();

  if (!user || !user.active) {
    return Response.json({ error: 'ไม่พบ ID ผู้ใช้งานนี้ในระบบ หรือบัญชีถูกปิดใช้งาน' }, { status: 404 });
  }

  if (action === 'request') {
    const hasLineToken = Boolean(env.LINE_CHANNEL_ACCESS_TOKEN);
    const hasUserLine = Boolean(user.line_user_id);

    // Case 1: User has linked LINE and server has LINE token -> Send 6-digit OTP to user's LINE
    if (hasLineToken && hasUserLine) {
      const otp = generateOTP();
      const expIso = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      await env.DB.prepare(
        'UPDATE trainers SET reset_otp = ?, reset_otp_exp = ?, reset_otp_attempts = 0 WHERE id = ?'
      ).bind(otp, expIso, user.id).run();

      const msg = `🔐 รหัส OTP สำหรับตั้งรหัสผ่านใหม่ PUENFIT\n\nID: ${user.username}\nรหัส OTP: ${otp}\n\n(รหัสมีอายุ 10 นาที ห้ามแจ้งรหัสนี้แก่ผู้อื่น)`;
      const pushed = await pushLineMessage(env, user.line_user_id, msg);
      if (pushed.ok) {
        return Response.json({
          ok: true,
          mode: 'otp',
          message: 'ส่งรหัส OTP 6 หลักไปยัง LINE ของคุณแล้ว กรุณานำมากรอกเพื่อตั้งรหัสผ่านใหม่ (อายุ 10 นาที)'
        });
      }
    }

    // Case 2: Fallback -> Notify Admin (for trainers without LINE or if LINE push failed)
    const nowStr = thaiNowStr();
    await env.DB.prepare('UPDATE trainers SET reset_requested_at = ? WHERE id = ?')
      .bind(nowStr, user.id)
      .run();

    if (user.role === 'trainer') {
      const admin = await env.DB.prepare(
        "SELECT line_user_id FROM trainers WHERE role = 'admin' AND active = 1 LIMIT 1"
      ).first();
      if (admin && admin.line_user_id && hasLineToken) {
        await pushLineMessage(
          env,
          admin.line_user_id,
          `🔔 แจ้งเตือนลืมรหัสผ่าน\n\nเทรนเนอร์: ${user.display_name} (ID: ${user.username})\nเวลา: ${nowStr}\n\nกรุณาเข้าหน้า Admin เพื่อตั้งรหัสผ่านใหม่ให้เทรนเนอร์`
        );
      }
      return Response.json({
        ok: true,
        mode: 'admin_notify',
        message: 'บัญชีนี้ยังไม่ได้ผูก LINE ระบบได้ส่งแจ้งเตือนไปยังหน้า Admin เรียบร้อยแล้ว กรุณารอ Admin ตั้งรหัสผ่านใหม่ให้ครับ'
      });
    }

    return Response.json({
      error: 'บัญชี Admin ยังไม่ได้ผูก LINE หรือยังไม่ได้ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN ใน Cloudflare กรุณาผูก LINE หรือรีเซ็ตผ่าน Cloudflare D1 Console'
    }, { status: 400 });
  }

  if (action === 'verify') {
    const otp = String(body.otp || '').trim();
    const newPassword = String(body.newPassword || '').trim();
    if (!otp || otp.length !== 6) {
      return Response.json({ error: 'กรุณากรอกรหัส OTP 6 หลัก' }, { status: 400 });
    }
    if (!newPassword || newPassword.length < 4) {
      return Response.json({ error: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร' }, { status: 400 });
    }
    if (!user.reset_otp || !user.reset_otp_exp || new Date(user.reset_otp_exp).getTime() < Date.now()) {
      return Response.json({ error: 'รหัส OTP หมดอายุแล้ว กรุณากดขอรหัสใหม่' }, { status: 400 });
    }
    if (user.reset_otp !== otp) {
      const attempts = Number(user.reset_otp_attempts || 0) + 1;
      if (attempts >= 5) {
        await env.DB.prepare(
          "UPDATE trainers SET reset_otp = '', reset_otp_exp = '', reset_otp_attempts = 0 WHERE id = ?"
        ).bind(user.id).run();
        return Response.json({ error: 'กรอกรหัส OTP ผิดครบ 5 ครั้ง รหัสถูกยกเลิกแล้ว กรุณากดขอรหัส OTP ใหม่' }, { status: 429 });
      }
      await env.DB.prepare('UPDATE trainers SET reset_otp_attempts = ? WHERE id = ?')
        .bind(attempts, user.id).run();
      return Response.json({ error: `รหัส OTP ไม่ถูกต้อง (เหลือโอกาสอีก ${5 - attempts} ครั้ง)` }, { status: 400 });
    }

    const hashedPass = await hashPassword(newPassword);
    await env.DB.prepare(
      "UPDATE trainers SET password = ?, reset_otp = '', reset_otp_exp = '', reset_otp_attempts = 0, reset_requested_at = '' WHERE id = ?"
    ).bind(hashedPass, user.id).run();

    return Response.json({
      ok: true,
      message: 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว! สามารถเข้าสู่ระบบด้วยรหัสผ่านใหม่ได้ทันที'
    });
  }

  return Response.json({ error: 'Invalid action' }, { status: 400 });
}
