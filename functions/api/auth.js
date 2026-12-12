import { getAdminPin, createTrainerToken, verifyTrainerToken } from '../_lib/auth.js';

export async function onRequestGet({ request, env }) {
  const ok = await verifyTrainerToken(request, env);
  return Response.json({ authenticated: ok });
}

export async function onRequestPost({ request, env }) {
  const { pin } = await request.json();
  if (String(pin || '').trim() !== getAdminPin(env)) {
    return Response.json({ error: 'รหัสผ่านไม่ถูกต้อง' }, { status: 401 });
  }
  const token = await createTrainerToken(env);
  return Response.json({ ok: true, token });
}
