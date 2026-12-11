async function ensureTable(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS availability_slots (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT DEFAULT '',
      is_open INTEGER NOT NULL DEFAULT 1,
      note TEXT DEFAULT ''
    )
  `).run();
}

export async function onRequestPost({ request, env }) {
  await ensureTable(env.DB);
  const body = await request.json();

  // Bulk close/open all slots on a date
  if (body.action === 'set_day_open' && body.date) {
    const isOpen = body.is_open ? 1 : 0;
    await env.DB.prepare('UPDATE availability_slots SET is_open = ? WHERE date = ?')
      .bind(isOpen, body.date).run();
    return Response.json({ ok: true });
  }

  // Bulk add preset times for a date
  if (Array.isArray(body.slots) && body.date) {
    const created = [];
    for (let i = 0; i < body.slots.length; i++) {
      const s = body.slots[i];
      const start_time = typeof s === 'string' ? s : s.start_time;
      const end_time = typeof s === 'string' ? '' : (s.end_time || '');
      if (!start_time) continue;
      const existing = await env.DB.prepare('SELECT id FROM availability_slots WHERE date = ? AND start_time = ?')
        .bind(body.date, start_time).first();
      if (existing) {
        await env.DB.prepare('UPDATE availability_slots SET is_open = 1, end_time = ? WHERE id = ?')
          .bind(end_time, existing.id).run();
        created.push({ id: existing.id, date: body.date, start_time, end_time, is_open: 1 });
      } else {
        const id = 'av' + Date.now() + '_' + i;
        await env.DB.prepare('INSERT INTO availability_slots (id, date, start_time, end_time, is_open, note) VALUES (?, ?, ?, ?, 1, ?)')
          .bind(id, body.date, start_time, end_time, body.note || '').run();
        created.push({ id, date: body.date, start_time, end_time, is_open: 1 });
      }
    }
    return Response.json({ ok: true, created });
  }

  // Single flexible slot add
  const { date, start_time, end_time = '', note = '' } = body;
  if (!date || !start_time) {
    return Response.json({ error: 'Missing date or start_time' }, { status: 400 });
  }
  const existing = await env.DB.prepare('SELECT id FROM availability_slots WHERE date = ? AND start_time = ?')
    .bind(date, start_time).first();
  if (existing) {
    await env.DB.prepare('UPDATE availability_slots SET end_time = ?, is_open = 1, note = ? WHERE id = ?')
      .bind(end_time, note, existing.id).run();
    return Response.json({ id: existing.id, date, start_time, end_time, is_open: 1, note });
  }
  const id = 'av' + Date.now();
  await env.DB.prepare('INSERT INTO availability_slots (id, date, start_time, end_time, is_open, note) VALUES (?, ?, ?, ?, 1, ?)')
    .bind(id, date, start_time, end_time, note).run();
  return Response.json({ id, date, start_time, end_time, is_open: 1, note });
}
