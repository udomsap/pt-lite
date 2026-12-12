async function ensureTable(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS promotions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      discount_type TEXT NOT NULL DEFAULT 'amount',
      discount_value INTEGER NOT NULL DEFAULT 0,
      bonus_sessions INTEGER NOT NULL DEFAULT 0,
      promo_condition TEXT NOT NULL DEFAULT 'no_min',
      min_amount INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    )
  `).run();
  try { await db.prepare("ALTER TABLE promotions ADD COLUMN promo_condition TEXT NOT NULL DEFAULT 'no_min'").run(); } catch (_) {}
  try { await db.prepare("ALTER TABLE promotions ADD COLUMN min_amount INTEGER NOT NULL DEFAULT 0").run(); } catch (_) {}
  try { await db.prepare("ALTER TABLE promotions ADD COLUMN target_pkg_id TEXT NOT NULL DEFAULT ''").run(); } catch (_) {}
  try { await db.prepare("ALTER TABLE promotions ADD COLUMN start_date TEXT NOT NULL DEFAULT ''").run(); } catch (_) {}
  try { await db.prepare("ALTER TABLE promotions ADD COLUMN end_date TEXT NOT NULL DEFAULT ''").run(); } catch (_) {}
}

export async function onRequestPost({ request, env }) {
  await ensureTable(env.DB);
  const { name, discount_type = 'amount', discount_value = 0, bonus_sessions = 0, promo_condition = 'no_min', min_amount = 0, target_pkg_id = '', start_date = '', end_date = '' } = await request.json();
  if (!name) return Response.json({ error: 'กรุณากรอกชื่อโปรโมชั่น' }, { status: 400 });
  const id = 'pr' + Date.now();
  await env.DB.prepare(
    'INSERT INTO promotions (id, name, discount_type, discount_value, bonus_sessions, promo_condition, min_amount, target_pkg_id, start_date, end_date, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)'
  ).bind(id, name, discount_type, Number(discount_value || 0), Number(bonus_sessions || 0), promo_condition, Number(min_amount || 0), target_pkg_id || '', start_date || '', end_date || '').run();
  return Response.json({ id, name, discount_type, discount_value: Number(discount_value || 0), bonus_sessions: Number(bonus_sessions || 0), promo_condition, min_amount: Number(min_amount || 0), target_pkg_id: target_pkg_id || '', start_date: start_date || '', end_date: end_date || '', active: 1 });
}
