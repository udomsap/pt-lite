export async function pushLineMessage(env, toUserId, text) {
  const token = env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token || !toUserId) return { ok: false, reason: 'missing_config' };
  try {
    const res = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        to: toUserId,
        messages: [{ type: 'text', text }]
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      return { ok: false, reason: errText };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: e.message };
  }
}

export function normalizePhone(p) {
  return String(p || '').replace(/[^0-9]/g, '');
}
