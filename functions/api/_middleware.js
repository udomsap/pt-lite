import { verifySessionToken } from '../_lib/auth.js';

export async function onRequest(context) {
  const { request, env, next } = context;
  const path = new URL(request.url).pathname;

  // Public or LINE-authenticated routes
  if (
    path === '/api/auth' ||
    path === '/api/config' ||
    path === '/api/forgot-password' ||
    path === '/api/staff-link-line' ||
    path.startsWith('/api/client-')
  ) {
    return next();
  }

  const user = await verifySessionToken(request, env);
  if (!user) {
    return Response.json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }, { status: 401 });
  }

  // STRICT PRIVACY BOUNDARY:
  // 1) /api/admin/* -> ONLY role === 'admin'
  if (path.startsWith('/api/admin/')) {
    if (user.role !== 'admin') {
      return Response.json({ error: 'เฉพาะบัญชี Admin เท่านั้นที่จัดการ ID/Password ได้' }, { status: 403 });
    }
    context.data.user = user;
    return next();
  }

  // 2) All trainer/client data APIs -> ONLY role === 'trainer' (Admin is strictly BLOCKED!)
  if (user.role !== 'trainer') {
    return Response.json({ error: 'บัญชี Admin ไม่สามารถเข้าดูข้อมูลลูกค้าหรือข้อมูลของเทรนเนอร์ได้' }, { status: 403 });
  }

  context.data.user = user;
  return next();
}
