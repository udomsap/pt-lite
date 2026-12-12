import { verifyTrainerToken } from '../_lib/auth.js';

export async function onRequest(context) {
  const { request, env, next } = context;
  const path = new URL(request.url).pathname;

  // Public or LINE-authenticated routes
  if (
    path === '/api/auth' ||
    path === '/api/config' ||
    path.startsWith('/api/client-')
  ) {
    return next();
  }

  // All trainer/admin APIs require a valid trainer token
  const ok = await verifyTrainerToken(request, env);
  if (!ok) {
    return Response.json({ error: 'กรุณาเข้าสู่ระบบโค้ชก่อนใช้งาน' }, { status: 401 });
  }
  return next();
}
