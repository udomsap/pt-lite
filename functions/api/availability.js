import { ensureSchema } from '../_lib/db.js';

export async function onRequestPost({ request, env, data }) {
  await ensureSchema(env.DB);
  const tid = data.user.id;
  const body = await request.json();

  if (body.action === 'set_day_open' && body.date) {
    const isOpen = body.is_open ? 1 : 0;
    await env.DB.prepare('UPDATE availability_slots SET is_open = ? WHERE trainer_id = ? AND date = ?')
      .bind(isOpen, tid, body.date).run();
    return Response.json({ ok: true });
  }

  if (body.action === 'copy_7_days' && body.date) {
    const srcSlots = (await env.DB.prepare('SELECT start_time, end_time, is_open, note FROM availability_slots WHERE trainer_id = ? AND date = ?').bind(tid, body.date).all()).results;
    if (srcSlots.length === 0) return Response.json({ error: 'ยังไม่มีคิวในวันนี้ให้คัดลอก' }, { status: 400 });
    const baseMs = new Date(`${body.date}T00:00:00Z`).getTime();
    let count = 0;
    for (let day = 1; day <= 7; day++) {
      const targetDate = new Date(baseMs + day * 86400000).toISOString().slice(0, 10);
      for (let i = 0; i < srcSlots.length; i++) {
        const s = srcSlots[i];
        const existing = await env.DB.prepare('SELECT id FROM availability_slots WHERE trainer_id = ? AND date = ? AND start_time = ?')
          .bind(tid, targetDate, s.start_time).first();
        if (!existing) {
          await env.DB.prepare('INSERT INTO availability_slots (id, trainer_id, date, start_time, end_time, is_open, note) VALUES (?, ?, ?, ?, ?, ?, ?)')
            .bind(`av${Date.now()}_${day}_${i}`, tid, targetDate, s.start_time, s.end_time || '', s.is_open, s.note || '').run();
          count++;
        }
      }
    }
    return Response.json({ ok: true, copied: count });
  }

  if (Array.isArray(body.slots) && body.date) {
    for (let i = 0; i < body.slots.length; i++) {
      const s = body.slots[i];
      const start_time = typeof s === 'string' ? s : s.start_time;
      const end_time = typeof s === 'string' ? '' : (s.end_time || '');
      if (!start_time) continue;
      const existing = await env.DB.prepare('SELECT id FROM availability_slots WHERE trainer_id = ? AND date = ? AND start_time = ?')
        .bind(tid, body.date, start_time).first();
      if (existing) {
        await env.DB.prepare('UPDATE availability_slots SET is_open = 1, end_time = ? WHERE id = ?').bind(end_time, existing.id).run();
      } else {
        await env.DB.prepare('INSERT INTO availability_slots (id, trainer_id, date, start_time, end_time, is_open, note) VALUES (?, ?, ?, ?, ?, 1, ?)')
          .bind('av' + Date.now() + '_' + i, tid, body.date, start_time, end_time, body.note || '').run();
      }
    }
    return Response.json({ ok: true });
  }

  const { date, start_time, end_time = '', note = '' } = body;
  if (!date || !start_time) return Response.json({ error: 'Missing date or start_time' }, { status: 400 });
  const existing = await env.DB.prepare('SELECT id FROM availability_slots WHERE trainer_id = ? AND date = ? AND start_time = ?')
    .bind(tid, date, start_time).first();
  if (existing) {
    await env.DB.prepare('UPDATE availability_slots SET end_time = ?, is_open = 1, note = ? WHERE id = ?')
      .bind(end_time, note, existing.id).run();
    return Response.json({ id: existing.id, date, start_time, end_time, is_open: 1 });
  }
  const id = 'av' + Date.now();
  await env.DB.prepare('INSERT INTO availability_slots (id, trainer_id, date, start_time, end_time, is_open, note) VALUES (?, ?, ?, ?, ?, 1, ?)')
    .bind(id, tid, date, start_time, end_time, note).run();
  return Response.json({ id, date, start_time, end_time, is_open: 1 });
}
