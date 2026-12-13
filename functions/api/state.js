import { ensureSchema, thaiTodayISO } from '../_lib/db.js';

export async function onRequestGet({ env, data }) {
  await ensureSchema(env.DB);
  const tid = data.user.id;
  const availSince = thaiTodayISO(-30);

  // Single D1 batch round-trip using B-Tree indexes
  const [packages, clients, bills, appointments, availability, payments, promotions, weight_logs] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM packages WHERE trainer_id = ?').bind(tid),
    env.DB.prepare('SELECT * FROM clients WHERE trainer_id = ?').bind(tid),
    env.DB.prepare('SELECT * FROM bills WHERE trainer_id = ? ORDER BY rowid DESC').bind(tid),
    env.DB.prepare(`
      SELECT id, client_id, date, time, status, checked_in_at, workout_log,
             CASE WHEN signature_data IS NOT NULL AND signature_data != '' THEN 1 ELSE 0 END AS has_signature
      FROM appointments WHERE trainer_id = ? ORDER BY date ASC, time ASC
    `).bind(tid),
    env.DB.prepare('SELECT * FROM availability_slots WHERE trainer_id = ? AND date >= ? ORDER BY date ASC, start_time ASC').bind(tid, availSince),
    env.DB.prepare(`
      SELECT id, bill_id, client_id, amount, paid_at, note, status,
             CASE WHEN slip_data IS NOT NULL AND slip_data != '' THEN 1 ELSE 0 END AS has_slip
      FROM bill_payments WHERE trainer_id = ? ORDER BY rowid DESC
    `).bind(tid),
    env.DB.prepare('SELECT * FROM promotions WHERE trainer_id = ? ORDER BY rowid DESC').bind(tid),
    env.DB.prepare('SELECT * FROM weight_logs WHERE trainer_id = ? ORDER BY date DESC, rowid DESC').bind(tid)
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
