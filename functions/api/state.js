import { ensureSchema } from '../_lib/db.js';

export async function onRequestGet({ env }) {
  await ensureSchema(env.DB);

  const [packages, clients, bills, appointments, availability, payments, promotions, weight_logs] = await Promise.all([
    env.DB.prepare('SELECT * FROM packages').all(),
    env.DB.prepare('SELECT * FROM clients').all(),
    env.DB.prepare('SELECT * FROM bills ORDER BY rowid DESC').all(),
    env.DB.prepare(`
      SELECT id, client_id, date, time, status, checked_in_at, workout_log,
             CASE WHEN signature_data IS NOT NULL AND signature_data != '' THEN 1 ELSE 0 END AS has_signature
      FROM appointments ORDER BY date ASC, time ASC
    `).all(),
    env.DB.prepare('SELECT * FROM availability_slots ORDER BY date ASC, start_time ASC').all(),
    env.DB.prepare(`
      SELECT id, bill_id, client_id, amount, paid_at, note, status,
             CASE WHEN slip_data IS NOT NULL AND slip_data != '' THEN 1 ELSE 0 END AS has_slip
      FROM bill_payments ORDER BY rowid DESC
    `).all(),
    env.DB.prepare('SELECT * FROM promotions ORDER BY rowid DESC').all(),
    env.DB.prepare('SELECT * FROM weight_logs ORDER BY date DESC, rowid DESC').all()
  ]);

  return Response.json({
    packages: packages.results,
    clients: clients.results,
    bills: bills.results,
    appointments: appointments.results,
    availability: availability.results,
    payments: payments.results,
    promotions: promotions.results,
    weight_logs: weight_logs.results
  });
}
