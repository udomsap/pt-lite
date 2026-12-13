import { ensureSchema } from '../_lib/db.js';
import { verifyLineToken } from '../_lib/auth.js';

export async function onRequestGet({ request, env }) {
  await ensureSchema(env.DB);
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

  const tid = client.trainer_id || 'tr_default';
  const [appointments, bills, availability, bookedSlots, packages, weight_logs] = await Promise.all([
    env.DB.prepare('SELECT id, date, time, status, workout_log FROM appointments WHERE client_id = ? ORDER BY date ASC, time ASC')
      .bind(client.id).all(),
    env.DB.prepare('SELECT id, date, pkg_name, amount, paid_amount, payment_status, sessions FROM bills WHERE client_id = ? ORDER BY rowid DESC')
      .bind(client.id).all(),
    env.DB.prepare('SELECT id, date, start_time, end_time, is_open FROM availability_slots WHERE trainer_id = ? ORDER BY date ASC, start_time ASC').bind(tid).all(),
    env.DB.prepare("SELECT date, time FROM appointments WHERE trainer_id = ? AND status IN ('requested', 'confirmed')").bind(tid).all(),
    env.DB.prepare('SELECT id, name, sessions, price FROM packages WHERE trainer_id = ?').bind(tid).all(),
    env.DB.prepare('SELECT id, date, weight, note FROM weight_logs WHERE client_id = ? ORDER BY date DESC, rowid DESC')
      .bind(client.id).all()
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
    booked_slots: bookedSlots.results,
    weight_logs: weight_logs.results
  });
}
