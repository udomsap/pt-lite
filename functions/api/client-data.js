async function ensureClientLineColumn(db) {
  try {
    await db.prepare("ALTER TABLE clients ADD COLUMN line_user_id TEXT DEFAULT ''").run();
  } catch (_) {}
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

async function verifyLineToken(request) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const res = await fetch('https://api.line.me/v2/profile', {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) return null;
  return await res.json(); // { userId, displayName, pictureUrl }
}

export async function onRequestGet({ request, env }) {
  await ensureClientLineColumn(env.DB);
  const profile = await verifyLineToken(request);
  if (!profile || !profile.userId) {
    return Response.json({ error: 'Unauthorized: Invalid LINE token' }, { status: 401 });
  }

  const client = await env.DB.prepare('SELECT * FROM clients WHERE line_user_id = ?')
    .bind(profile.userId).first();

  if (!client) {
    return Response.json({
      linked: false,
      line_profile: { displayName: profile.displayName || '', pictureUrl: profile.pictureUrl || '' }
    });
  }

  const [appointments, bills, availability, bookedSlots, packages] = await Promise.all([
    env.DB.prepare('SELECT id, date, time, status FROM appointments WHERE client_id = ? ORDER BY date ASC, time ASC')
      .bind(client.id).all(),
    env.DB.prepare('SELECT id, date, pkg_name, amount, paid_amount, payment_status, sessions FROM bills WHERE client_id = ? ORDER BY rowid DESC')
      .bind(client.id).all(),
    env.DB.prepare('SELECT id, date, start_time, end_time, is_open FROM availability_slots ORDER BY date ASC, start_time ASC').all(),
    env.DB.prepare("SELECT date, time FROM appointments WHERE status IN ('requested', 'confirmed')").all(),
    env.DB.prepare('SELECT id, name, sessions, price FROM packages').all()
  ]);

  return Response.json({
    linked: true,
    line_profile: { displayName: profile.displayName || '', pictureUrl: profile.pictureUrl || '' },
    client,
    appointments: appointments.results,
    bills: bills.results,
    last_bill: bills.results[0] || null,
    packages: packages.results,
    availability: availability.results,
    booked_slots: bookedSlots.results
  });
}
