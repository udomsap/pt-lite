export async function onRequestGet({ env }) {
  const [packages, clients, bills, appointments] = await Promise.all([
    env.DB.prepare('SELECT * FROM packages').all(),
    env.DB.prepare('SELECT * FROM clients').all(),
    env.DB.prepare('SELECT * FROM bills ORDER BY rowid DESC').all(),
    env.DB.prepare('SELECT * FROM appointments ORDER BY date ASC, time ASC').all()
  ]);

  return Response.json({
    packages: packages.results,
    clients: clients.results,
    bills: bills.results,
    appointments: appointments.results
  });
}
