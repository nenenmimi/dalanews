import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { mainUrl, imageUrl, count = 1, metaTitle, metaDescription } = req.body;

    if (!mainUrl || !imageUrl) {
      return res.status(400).json({ error: 'Main URL and Image URL are required' });
    }

    // সর্বোচ্চ ৫০টি পর্যন্ত একসাথে তৈরি করার লিমিট
    const totalToGenerate = Math.min(Math.max(parseInt(count) || 1, 1), 50);

    let imageDomain = 'i.imgur.com';
    try {
      imageDomain = new URL(imageUrl).hostname;
    } catch (e) {}

    const dataPayload = {
      mainUrl,
      metaTitle: metaTitle || imageDomain,
      metaDescription: metaDescription || '',
      imageUrl,
      imageDomain
    };

    const host = req.headers.host;
    const protocol = req.headers['x-forwarded-proto'] || 'https';
    const generatedUrls = [];

    // লুপ চালিয়ে আলাদা আলাদা shortId জেনারেট এবং Redis-এ সেভ করা
    for (let i = 0; i < totalToGenerate; i++) {
      const shortId = Math.random().toString(36).substring(2, 8);
      await redis.set(shortId, JSON.stringify(dataPayload));
      generatedUrls.push(`${protocol}://${host}/${shortId}`);
    }

    return res.status(200).json({ shortUrls: generatedUrls });
  } catch (err) {
    return res.status(500).json({ error: 'Database Error', details: err.message });
  }
}
