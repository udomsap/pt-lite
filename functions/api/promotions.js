import { ensureSchema } from '../_lib/db.js';

export async function onRequestPost({ request, env, data }) {
  await ensureSchema(env.DB);
  const tid = data.user.id;
  const { name, discount_type = 'amount', discount_value = 0, bonus_sessions = 0, promo_condition = 'no_min', min_amount = 0, target_pkg_id = '', start_date = '', end_date = '' } = await request.json();
  if (!name) return Response.json({ error: 'กรุณากรอกชื่อโปรโมชั่น' }, { status: 400 });
  const id = 'pr' + Date.now();
  await env.DB.prepare(
    'INSERT INTO promotions (id, trainer_id, name, discount_type, discount_value, bonus_sessions, promo_condition, min_amount, target_pkg_id, start_date, end_date, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)'
  ).bind(id, tid, name, discount_type, Number(discount_value || 0), Number(bonus_sessions || 0), promo_condition, Number(min_amount || 0), target_pkg_id || '', start_date || '', end_date || '').run();
  return Response.json({ id, trainer_id: tid, name, active: 1 });
}
