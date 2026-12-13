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

  // Copy all slots from body.date to the next 7 days
  if (body.action === 'copy_7_days' && body.date) {
    const srcSlots = (await env.DB.prepare('SELECT start_time, end_time, is_open, note FROM availability_slots WHERE date = ?').bind(body.date).all()).results;
    if (srcSlots.length === 0) return Response.json({ error: 'ยังไม่มีคิวในวันนี้ให้คัดลอก' }, { status: 400 });
    const baseMs = new Date(`${body.date}T00:00:00Z`).getTime();
    let count = 0;
    for (let day = 1; day <= 7; day++) {
      const targetDate = new Date(baseMs + day * 86400000).toISOString().slice(0, 10);
      for (let i = 0; i < srcSlots.length; i++) {
        const s = srcSlots[i];
        const existing = await env.DB.prepare('SELECT id FROM availability_slots WHERE date = ? AND start_time = ?')
          .bind(targetDate, s.start_time).first();
        if (!existing) {
          await env.DB.prepare('INSERT INTO availability_slots (id, date, start_time, end_time, is_open, note) VALUES (?, ?, ?, ?, ?, ?)')
            .bind(`av${Date.now()}_${day}_${i}`, targetDate, s.start_time, s.end_time || '', s.is_open, s.note || '').run();
          count++;
        }
      }
    }
    return Response.json({ ok: true, copied: count });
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
