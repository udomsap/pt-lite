export async function onRequestPost({ request, env }) {
  const { client_id, package_id } = await request.json();
  const client = await env.DB.prepare('SELECT * FROM clients WHERE id = ?').bind(client_id).first();
  const pkg = await env.DB.prepare('SELECT * FROM packages WHERE id = ?').bind(package_id).first();
  if (!client || !pkg) return Response.json({ error: 'Not found' }, { status: 404 });

  const { c: count } = await env.DB.prepare('SELECT COUNT(*) as c FROM bills').first();
  const billId = 'B-' + String(count + 1).padStart(3, '0');
  const today = new Date().toISOString().slice(0, 10);
  const expiryDate = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);

  await env.DB.batch([
    env.DB.prepare('INSERT INTO bills (id, date, client_id, pkg_name, amount) VALUES (?, ?, ?, ?, ?)')
      .bind(billId, today, client_id, pkg.name, pkg.price),
    env.DB.prepare('UPDATE clients SET pkg_name = ?, total_sessions = total_sessions + ?, expiry = ? WHERE id = ?')
      .bind(pkg.name, pkg.sessions, expiryDate, client_id)
  ]);

  return Response.json({ id: billId, date: today, client_id, pkg_name: pkg.name, amount: pkg.price });
}
