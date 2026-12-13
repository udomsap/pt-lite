import { ensureSchema } from '../../_lib/db.js';

export async function onRequestGet({ env }) {
  await ensureSchema(env.DB);
  const rows = await env.DB.prepare(
    'SELECT id, username, display_name, role, active FROM trainers ORDER BY role ASC, rowid ASC'
  ).all();
  return Response.json({ trainers: rows.results });
}

export async function onRequestPost({ request, env }) {
  await ensureSchema(env.DB);
  const { username, password, display_name } = await request.json();
  const uname = String(username || '').trim().toLowerCase();
  const pass = String(password || '').trim();
  const dname = String(display_name || uname).trim();
  if (!uname || !pass) {
    return Response.json({ error: 'กรุณากรอก ID และรหัสผ่านให้ครบถ้วน' }, { status: 400 });
  }
  const exists = await env.DB.prepare('SELECT id FROM trainers WHERE LOWER(username) = ?').bind(uname).first();
  if (exists) {
    return Response.json({ error: 'ID นี้มีอยู่ในระบบแล้ว กรุณาใช้ชื่ออื่น' }, { status: 409 });
  }
  const id = 'tr_' + Date.now();
  await env.DB.prepare(
    "INSERT INTO trainers (id, username, password, display_name, role, active) VALUES (?, ?, ?, ?, 'trainer', 1)"
  ).bind(id, uname, pass, dname).run();
  return Response.json({ ok: true, id, username: uname, display_name: dname, role: 'trainer', active: 1 });
}
