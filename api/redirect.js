import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

export default async function handler(req, res) {
  const { path } = req.query;

  if (!path || path === 'index.html') {
    return res.status(200).end();
  }

  try {
    const rawData = await redis.get(path);
    if (!rawData) {
      return res.status(404).send('Short Link Not Found');
    }

    const data = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
    const userAgent = req.headers['user-agent'] || '';

    // সোশ্যাল মিডিয়া স্ক্র্যাপার বট ডিটেকশন
    const isBot = /facebookexternalhit|twitterbot|linkedinbot|whatsapp|telegrambot|skypeuripreview|discordbot/i.test(userAgent);

    // ১. বট হলে: ডাইরেক্ট ইমেজ রিডাইরেক্ট (ডোমেইন মাস্কিং বা স্পুফিংয়ের জন্য)
    if (isBot) {
      return res.redirect(302, data.imageUrl);
    }

    // ২. আসল মানুষ হলে: মূল গন্তব্য লিংকে রিডাইরেক্ট
    return res.redirect(302, data.mainUrl);

  } catch (err) {
    return res.status(500).send('Server Error');
  }
}
