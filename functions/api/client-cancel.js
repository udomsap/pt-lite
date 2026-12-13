import { verifyLineToken } from '../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  const profile = await verifyLineToken(request, env);
  if (!profile || !profile.userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const client = await env.DB.prepare('SELECT id FROM clients WHERE line_user_id = ?')
    .bind(profile.userId).first();
  if (!client) return Response.json({ error: 'ยังไม่ได้ผูกบัญชีลูกค้า' }, { status: 403 });

  const { appointment_id } = await request.json();
  if (!appointment_id) return Response.json({ error: 'ไม่พบรหัสนัดหมาย' }, { status: 400 });

  const appt = await env.DB.prepare('SELECT * FROM appointments WHERE id = ? AND client_id = ?')
    .bind(appointment_id, client.id).first();
  if (!appt) return Response.json({ error: 'ไม่พบนัดหมายของคุณ' }, { status: 404 });
  if (!['requested', 'confirmed'].includes(appt.status)) {
    return Response.json({ error: 'ไม่สามารถยกเลิกนัดหมายนี้ได้' }, { status: 409 });
  }

  // Lock client self-cancel if less than 6 hours before appointment (Thai UTC+7)
  const apptMs = new Date(`${appt.date}T${appt.time}:00+07:00`).getTime();
  const diffHours = (apptMs - Date.now()) / 3600000;
  if (diffHours < 6) {
    return Response.json({ error: 'เหลือน้อยกว่า 6 ชม. ก่อนถึงเวลานัด ไม่สามารถยกเลิกเองได้ กรุณาทักแชทแจ้งโค้ชโดยตรงครับ' }, { status: 400 });
  }

  await env.DB.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ?")
    .bind(appointment_id).run();

  return Response.json({ ok: true, id: appointment_id, status: 'cancelled' });
}
