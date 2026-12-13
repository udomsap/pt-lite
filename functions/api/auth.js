import { ensureSchema } from '../_lib/db.js';
import { createSessionToken, verifySessionToken, verifyPassword, hashPassword } from '../_lib/auth.js';

export async function onRequestGet({ request, env }) {
  const user = await verifySessionToken(request, env);
  if (!user) return Response.json({ authenticated: false });
  return Response.json({ authenticated: true, user });
}

export async function onRequestPost({ request, env }) {
  await ensureSchema(env.DB);
  const { username, password, pin } = await request.json();
  const uname = String(username || 'coach1').trim().toLowerCase();
  const pass = String(password || pin || '').trim();

  const acc = await env.DB.prepare('SELECT * FROM trainers WHERE LOWER(username) = ? AND active = 1')
    .bind(uname).first();
  if (!acc) {
    return Response.json({ error: 'ชื่อผู้ใช้ (ID) หรือรหัสผ่านไม่ถูกต้อง' }, { status: 401 });
  }
  const check = await verifyPassword(pass, acc.password);
  if (!check.ok) {
    return Response.json({ error: 'ชื่อผู้ใช้ (ID) หรือรหัสผ่านไม่ถูกต้อง' }, { status: 401 });
  }
  if (check.needsUpgrade) {
    const hashed = await hashPassword(pass);
    await env.DB.prepare('UPDATE trainers SET password = ? WHERE id = ?').bind(hashed, acc.id).run();
  }

  const token = await createSessionToken(env, acc);
  return Response.json({
    ok: true,
    token,
    user: { id: acc.id, username: acc.username, role: acc.role, display_name: acc.display_name }
  });
}
