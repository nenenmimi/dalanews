import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default async function handler(req, res) {
  const { path } = req.query;

  if (!path || path === 'index.html') {
    return res.status(200).end();
  }

  const cleanPath = path.replace(/\.mp4$/i, '');

  try {
    const rawData = await redis.get(cleanPath);
    if (!rawData) {
      return res.status(404).send('Short Link Not Found');
    }

    const data = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
    const userAgent = req.headers['user-agent'] || '';

    // সোশ্যাল মিডিয়া স্ক্র্যাপার বট ডিটেকশন
    const isBot = /facebookexternalhit|facebot|twitterbot|xbot|linkedinbot|whatsapp|telegrambot|skypeuripreview|discordbot|slackbot/i.test(userAgent);

    // ১. বট হলে: Open Graph + Twitter Card HTML রিটার্ন (যাতে X, FB, WhatsApp সব জায়গায় কার্ড দেখায়)
    if (isBot) {
      const protocol = req.headers['x-forwarded-proto'] || 'https';
      const host = req.headers.host || '';
      const currentUrl = escapeHtml(`${protocol}://${host}/${path}`);
      const title = escapeHtml(data.metaTitle || data.imageDomain || 'Watch Video');
      const description = escapeHtml(data.metaDescription || '');
      const imageUrl = escapeHtml(data.imageUrl);

      const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${currentUrl}" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:image" content="${imageUrl}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${description}" />
  <meta name="twitter:image" content="${imageUrl}" />
</head>
<body></body>
</html>`;

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.status(200).send(html);
    }

    // ২. আসল মানুষ হলে: মূল গন্তব্য লিংকে রিডাইরেক্ট
    return res.redirect(302, data.mainUrl);

  } catch (err) {
    return res.status(500).send('Server Error');
  }
}
