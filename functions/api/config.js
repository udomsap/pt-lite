export async function onRequestGet({ env }) {
  return Response.json({
    liff_id: env.LIFF_ID || ''
  });
}
