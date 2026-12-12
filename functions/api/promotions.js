async function ensureTable(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS promotions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      discount_type TEXT NOT NULL DEFAULT 'amount',
      discount_value INTEGER NOT NULL DEFAULT 0,
      bonus_sessions INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    )
  `).run();
}

export async function onRequestPost({ request, env }) {
  await ensureTable(env.DB);
  const { name, discount_type = 'amount', discount_value = 0, bonus_sessions = 0 } = await request.json();
  if (!name) return Response.json({ error: 'กรุณากรอกชื่อโปรโมชั่น' }, { status: 400 });
  const id = 'pr' + Date.now();
  await env.DB.prepare(
    'INSERT INTO promotions (id, name, discount_type, discount_value, bonus_sessions, active) VALUES (?, ?, ?, ?, ?, 1)'
  ).bind(id, name, discount_type, Number(discount_value || 0), Number(bonus_sessions || 0)).run();
  return Response.json({ id, name, discount_type, discount_value: Number(discount_value || 0), bonus_sessions: Number(bonus_sessions || 0), active: 1 });
}
