// 只告诉前端助手是否可用。绝不返回密钥。

function isEnabled(env) {
  const source = env || process.env;
  const key = source.DEEPSEEK_API_KEY;
  return typeof key === 'string' && key.trim().length > 0;
}

async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  return res.status(200).json({ enabled: isEnabled() });
}

module.exports = handler;
module.exports.isEnabled = isEnabled;
