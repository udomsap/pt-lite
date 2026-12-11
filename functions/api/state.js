export async function onRequestGet({ env }) {
  try {
    await env.DB.prepare("ALTER TABLE clients ADD COLUMN line_user_id TEXT DEFAULT ''").run();
  } catch (_) {}
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS availability_slots (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT DEFAULT '',
      is_open INTEGER NOT NULL DEFAULT 1,
      note TEXT DEFAULT ''
    )
  `).run();

  const [packages, clients, bills, appointments, availability] = await Promise.all([
    env.DB.prepare('SELECT * FROM packages').all(),
    env.DB.prepare('SELECT * FROM clients').all(),
    env.DB.prepare('SELECT * FROM bills ORDER BY rowid DESC').all(),
    env.DB.prepare('SELECT * FROM appointments ORDER BY date ASC, time ASC').all(),
    env.DB.prepare('SELECT * FROM availability_slots ORDER BY date ASC, start_time ASC').all()
  ]);

  return Response.json({
    packages: packages.results,
    clients: clients.results,
    bills: bills.results,
    appointments: appointments.results,
    availability: availability.results
  });
}
