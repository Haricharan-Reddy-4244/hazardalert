'use strict';

require('./setupEnv');

const express = require('express');
const request = require('supertest');
const { makeLimiter } = require('../src/middleware/rateLimiter');

describe('Rate Limiter Middleware (unit)', () => {
  it('returns 429 RATE_LIMITED with standard headers when limit is exceeded', async () => {
    const miniApp = express();
    miniApp.use(
      '/limited',
      makeLimiter(60_000, 2, 'Slow down test limit', { forceEnable: true }),
      (_req, res) => res.json({ ok: true })
    );

    const r1 = await request(miniApp).get('/limited');
    const r2 = await request(miniApp).get('/limited');
    const r3 = await request(miniApp).get('/limited');

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.body.code).toBe('RATE_LIMITED');
    expect(r3.headers['ratelimit-limit']).toBe('2');
    expect(r3.headers['ratelimit-remaining']).toBe('0');
  });

  it('tracks counters separately per client IP', async () => {
    const miniApp = express();
    miniApp.set('trust proxy', 1);
    miniApp.use(
      '/ip-limited',
      makeLimiter(60_000, 1, 'One request per IP', { forceEnable: true }),
      (_req, res) => res.json({ ok: true })
    );

    const ip1First = await request(miniApp).get('/ip-limited').set('X-Forwarded-For', '203.0.113.10');
    const ip1Second = await request(miniApp).get('/ip-limited').set('X-Forwarded-For', '203.0.113.10');
    const ip2First = await request(miniApp).get('/ip-limited').set('X-Forwarded-For', '203.0.113.20');

    expect(ip1First.status).toBe(200);
    expect(ip1Second.status).toBe(429);
    expect(ip2First.status).toBe(200);
  });
});
