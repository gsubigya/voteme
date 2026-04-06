// api/log.js — Vercel Serverless Function
// Logs visitor data for the CyberAware educational demo.
// Data is stored in-memory per cold-start (use a DB for persistence — see comments below).

const logs = []; // In-memory store. Replace with DB for real persistence.

export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // ── POST /api/log — Save a visit entry ──
  if (req.method === 'POST') {
    try {
      const body = req.body;

      if (!body || typeof body !== 'object') {
        return res.status(400).json({ error: 'Invalid payload' });
      }

      const entry = {
        id: generateId(),
        receivedAt: new Date().toISOString(),
        // IP from request headers (more reliable than client-reported)
        serverSideIp:
          req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
          req.socket?.remoteAddress ||
          'unknown',
        // Client-reported fields (educational — show what client sends)
        clientReportedIp: sanitise(body.ip),
        isp: sanitise(body.isp),
        city: sanitise(body.city),
        region: sanitise(body.region),
        country: sanitise(body.country),
        timezone: sanitise(body.timezone),
        userAgent: sanitise(body.userAgent),
        platform: sanitise(body.platform),
        language: sanitise(body.language),
        screenResolution: sanitise(body.screenResolution),
        viewport: sanitise(body.viewport),
        cores: body.cores,
        deviceMemory: body.deviceMemory,
        referrer: sanitise(body.referrer),
        touchPoints: body.touchPoints,
        pixelRatio: body.pixelRatio,
      };

      logs.push(entry);

      // ── TO PERSIST TO A DATABASE ──
      // Option 1 — Vercel KV (Redis):
      //   import { kv } from '@vercel/kv';
      //   await kv.lpush('cyberaware:logs', JSON.stringify(entry));
      //
      // Option 2 — Supabase:
      //   import { createClient } from '@supabase/supabase-js';
      //   const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
      //   await supabase.from('visits').insert(entry);
      //
      // Option 3 — MongoDB Atlas:
      //   const { MongoClient } = require('mongodb');
      //   const client = new MongoClient(process.env.MONGO_URI);
      //   await client.db('cyberaware').collection('visits').insertOne(entry);

      console.log('[CyberAware] Visit logged:', entry.id, entry.serverSideIp, entry.country);

      return res.status(200).json({ ok: true, id: entry.id });

    } catch (err) {
      console.error('[CyberAware] Log error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  // ── GET /api/log — Review logs (protect with a secret in production!) ──
  if (req.method === 'GET') {
    // ⚠️  In production, add authentication before exposing this!
    // Example: if (req.headers['x-admin-key'] !== process.env.ADMIN_KEY) return res.status(401).end();

    return res.status(200).json({
      total: logs.length,
      note: 'In-memory only. Resets on cold start. Add a DB for persistence.',
      entries: logs.slice(-100), // Last 100 entries
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

function sanitise(val) {
  if (val === null || val === undefined) return null;
  return String(val).slice(0, 500); // Prevent oversized payloads
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
