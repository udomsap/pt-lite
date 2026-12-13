import { ensureSchema } from '../../_lib/db.js';
import { hashPassword } from '../../_lib/auth.js';

export async function onRequestGet({ env }) {
  await ensureSchema(env.DB);
  const rows = await env.DB.prepare(
    'SELECT id, username, display_name, role, active, phone, line_user_id, reset_requested_at FROM trainers ORDER BY role ASC, rowid ASC'
  ).all();
  const trainers = rows.results.map(t => ({
    id: t.id,
    username: t.username,
    display_name: t.display_name,
    role: t.role,
    active: t.active,
    phone: t.phone || '',
    line_linked: Boolean(t.line_user_id),
    reset_requested_at: t.reset_requested_at || ''
  }));
  return Response.json({ trainers });
}

export async function onRequestPost({ request, env }) {
  await ensureSchema(env.DB);
  const { username, password, display_name, phone } = await request.json();
  const uname = String(username || '').trim().toLowerCase();
  const pass = String(password || '').trim();
  const dname = String(display_name || uname).trim();
  const pnum = String(phone || '').trim();
  if (!uname || !pass) {
    return Response.json({ error: 'กรุณากรอก ID และรหัสผ่านให้ครบถ้วน' }, { status: 400 });
  }
  const exists = await env.DB.prepare('SELECT id FROM trainers WHERE LOWER(username) = ?').bind(uname).first();
  if (exists) {
    return Response.json({ error: 'ID นี้มีอยู่ในระบบแล้ว กรุณาใช้ชื่ออื่น' }, { status: 409 });
  }
  const id = 'tr_' + Date.now();
  const hashedPass = await hashPassword(pass);
  await env.DB.prepare(
    "INSERT INTO trainers (id, username, password, display_name, role, active, phone) VALUES (?, ?, ?, ?, 'trainer', 1, ?)"
  ).bind(id, uname, hashedPass, dname, pnum).run();
  return Response.json({ ok: true, id, username: uname, display_name: dname, role: 'trainer', active: 1, phone: pnum, line_linked: false });
}
