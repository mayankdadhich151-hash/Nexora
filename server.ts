import express, { type Request, type Response } from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Cached FX rate state (USD -> INR)
interface FxCache {
  usdToInr: number;
  updatedAt: string;
  fetchedAtMs: number;
  provider: string;
  live: boolean;
}

const FALLBACK_USD_TO_INR = 84.5;
let fxCache: FxCache = {
  usdToInr: FALLBACK_USD_TO_INR,
  updatedAt: new Date().toISOString(),
  fetchedAtMs: 0,
  provider: 'fallback',
  live: false,
};

async function fetchLiveUsdToInr(): Promise<FxCache> {
  const now = Date.now();
  // Cache live FX rate for 60 minutes
  if (fxCache.live && now - fxCache.fetchedAtMs < 60 * 60 * 1000) {
    return fxCache;
  }

  const providers: Array<{ name: string; url: string; extract: (json: unknown) => number | null }> = [
    {
      name: 'open.er-api.com',
      url: 'https://open.er-api.com/v6/latest/USD',
      extract: (json: unknown) => {
        const rates = (json as { rates?: Record<string, unknown> })?.rates;
        return typeof rates?.INR === 'number' && rates.INR > 10 && rates.INR < 500 ? rates.INR : null;
      },
    },
    {
      name: 'api.frankfurter.app',
      url: 'https://api.frankfurter.app/latest?from=USD&to=INR',
      extract: (json: unknown) => {
        const rates = (json as { rates?: Record<string, unknown> })?.rates;
        return typeof rates?.INR === 'number' && rates.INR > 10 && rates.INR < 500 ? rates.INR : null;
      },
    },
  ];

  for (const p of providers) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const resp = await fetch(p.url, { signal: controller.signal });
      clearTimeout(timeout);
      if (!resp.ok) continue;
      const data: unknown = await resp.json();
      const rate = p.extract(data);
      if (rate !== null) {
        fxCache = {
          usdToInr: Number(rate.toFixed(4)),
          updatedAt: new Date().toISOString(),
          fetchedAtMs: now,
          provider: p.name,
          live: true,
        };
        return fxCache;
      }
    } catch {
      // Try next provider
    }
  }

  return fxCache;
}

function detectCountryFromRequest(req: Request): string | null {
  const candidates = [
    req.headers['x-vercel-ip-country'],
    req.headers['cf-ipcountry'],
    req.headers['x-appengine-country'],
    req.headers['x-country-code'],
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && /^[A-Z]{2}$/i.test(c.trim())) {
      return c.trim().toUpperCase();
    }
  }
  return null;
}

// GET /api/currency — Live FX rate + detected country code
app.get('/api/currency', async (req: Request, res: Response) => {
  const fx = await fetchLiveUsdToInr();
  const detectedCountryCode = detectCountryFromRequest(req);
  const suggestedCurrency = detectedCountryCode === 'IN' ? 'INR' : detectedCountryCode ? 'USD' : null;
  res.json({
    base: 'USD',
    usdToInr: fx.usdToInr,
    inrToUsd: Number((1 / fx.usdToInr).toFixed(6)),
    updatedAt: fx.updatedAt,
    provider: fx.provider,
    live: fx.live,
    detectedCountryCode,
    suggestedCurrency,
  });
});

// GET /api/payments/config — Public gateway readiness (never exposes secrets)
app.get('/api/payments/config', (_req: Request, res: Response) => {
  const razorpayKeyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const razorpaySecretPresent = Boolean(process.env.RAZORPAY_KEY_SECRET?.trim());
  const stripeSecretPresent = Boolean(process.env.STRIPE_SECRET_KEY?.trim());

  res.json({
    razorpay: {
      configured: Boolean(razorpayKeyId && razorpaySecretPresent),
      keyId: razorpayKeyId && razorpaySecretPresent ? razorpayKeyId : null,
      requiredEnvVars: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'],
    },
    stripe: {
      configured: stripeSecretPresent,
      requiredEnvVars: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
    },
    cod: {
      enabled: true,
      eligibleCountry: 'India',
      maxOrderINR: 50000,
    },
  });
});

// POST /api/payments/razorpay/create-order — Real Razorpay Orders API call
app.post('/api/payments/razorpay/create-order', async (req: Request, res: Response) => {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!keyId || !keySecret) {
    res.status(503).json({
      error: 'Razorpay is not configured on the server.',
      configured: false,
      requiredEnvVars: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'],
    });
    return;
  }

  const { amountINR, receipt } = req.body as { amountINR?: unknown; receipt?: unknown };
  if (typeof amountINR !== 'number' || !Number.isFinite(amountINR) || amountINR <= 0 || amountINR > 5000000) {
    res.status(400).json({ error: 'Invalid order amount.' });
    return;
  }
  const safeReceipt =
    typeof receipt === 'string' && /^[A-Za-z0-9_\-]{3,40}$/.test(receipt)
      ? receipt
      : `NXR-${Date.now()}`;

  try {
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(amountINR * 100),
        currency: 'INR',
        receipt: safeReceipt,
      }),
    });
    const rzpData = (await rzpRes.json()) as Record<string, unknown>;
    if (!rzpRes.ok) {
      res.status(502).json({
        error: 'Razorpay order creation failed.',
        details: (rzpData.error as { description?: string } | undefined)?.description || 'Gateway error',
      });
      return;
    }

    res.json({
      orderId: rzpData.id,
      amount: rzpData.amount,
      currency: rzpData.currency,
      keyId,
    });
  } catch {
    res.status(502).json({ error: 'Unable to reach Razorpay API.' });
  }
});

// POST /api/payments/razorpay/verify — Real HMAC-SHA256 cryptographic signature check
app.post('/api/payments/razorpay/verify', (req: Request, res: Response) => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keySecret) {
    res.status(503).json({
      verified: false,
      error: 'Razorpay verification secret is not configured.',
      requiredEnvVars: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'],
    });
    return;
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body as Record<string, unknown>;
  if (
    typeof razorpay_order_id !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_signature !== 'string' ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    res.status(400).json({ verified: false, error: 'Missing Razorpay verification parameters.' });
    return;
  }

  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const providedBuf = Buffer.from(razorpay_signature, 'utf8');

  const isValid =
    expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!isValid) {
    res.status(400).json({ verified: false, error: 'Invalid Razorpay payment signature.' });
    return;
  }

  res.json({
    verified: true,
    paymentReference: razorpay_payment_id,
    orderReference: razorpay_order_id,
  });
});

// POST /api/payments/stripe/create-session — Real Stripe Checkout Session creation
app.post('/api/payments/stripe/create-session', async (req: Request, res: Response) => {
  const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!stripeSecret) {
    res.status(503).json({
      error: 'Stripe is not configured on the server.',
      configured: false,
      requiredEnvVars: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
    });
    return;
  }

  const { amountUSD, orderNumber, customerEmail, originUrl } = req.body as {
    amountUSD?: unknown;
    orderNumber?: unknown;
    customerEmail?: unknown;
    originUrl?: unknown;
  };

  if (typeof amountUSD !== 'number' || !Number.isFinite(amountUSD) || amountUSD <= 0 || amountUSD > 100000) {
    res.status(400).json({ error: 'Invalid USD amount.' });
    return;
  }

  const safeOrderNum =
    typeof orderNumber === 'string' && /^[A-Z0-9\-]{4,40}$/.test(orderNumber)
      ? orderNumber
      : `NXR-${Date.now()}`;

  const rawEnvUrl = process.env.APP_URL?.trim();
  const trustedEnvUrl =
    rawEnvUrl && rawEnvUrl !== 'MY_APP_URL' && /^https?:\/\/[a-zA-Z0-9.\-:]+$/.test(rawEnvUrl)
      ? rawEnvUrl.replace(/\/+$/, '')
      : null;
  const vercelUrl = process.env.VERCEL_URL?.trim()
    ? `https://${process.env.VERCEL_URL.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
    : null;
  const forwardedHost = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  const forwardedProto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').toString().split(',')[0].trim();
  const safeHostUrl =
    /^[a-zA-Z0-9.\-:]+$/.test(forwardedHost) && (forwardedProto === 'http' || forwardedProto === 'https')
      ? `${forwardedProto}://${forwardedHost}`
      : null;

  const baseUrl = trustedEnvUrl || vercelUrl || safeHostUrl || 'http://localhost:3000';

  try {
    const params = new URLSearchParams();
    params.append('mode', 'payment');
    params.append('success_url', `${baseUrl}/checkout?stripe_session_id={CHECKOUT_SESSION_ID}&order=${safeOrderNum}`);
    params.append('cancel_url', `${baseUrl}/checkout?stripe_cancelled=1`);
    params.append('line_items[0][price_data][currency]', 'usd');
    params.append('line_items[0][price_data][product_data][name]', `NEXORA Order ${safeOrderNum}`);
    params.append('line_items[0][price_data][unit_amount]', String(Math.round(amountUSD * 100)));
    params.append('line_items[0][quantity]', '1');
    if (typeof customerEmail === 'string' && customerEmail.includes('@')) {
      params.append('customer_email', customerEmail);
    }

    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeSecret}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });
    const stripeData = (await stripeRes.json()) as Record<string, unknown>;
    if (!stripeRes.ok) {
      res.status(502).json({
        error: 'Stripe session creation failed.',
        details: (stripeData.error as { message?: string } | undefined)?.message || 'Stripe error',
      });
      return;
    }

    res.json({
      sessionId: stripeData.id,
      url: stripeData.url,
    });
  } catch {
    res.status(502).json({ error: 'Unable to reach Stripe API.' });
  }
});

// GET /api/payments/stripe/verify-session — Real Stripe payment_status check
app.get('/api/payments/stripe/verify-session', async (req: Request, res: Response) => {
  const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!stripeSecret) {
    res.status(503).json({
      verified: false,
      error: 'Stripe is not configured on the server.',
      requiredEnvVars: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
    });
    return;
  }

  const sessionId = typeof req.query.session_id === 'string' ? req.query.session_id.trim() : '';
  if (!/^cs_(test|live)_[a-zA-Z0-9]+$/.test(sessionId)) {
    res.status(400).json({ verified: false, error: 'Invalid Stripe session ID.' });
    return;
  }

  try {
    const stripeRes = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
      headers: {
        Authorization: `Bearer ${stripeSecret}`,
      },
    });
    const session = (await stripeRes.json()) as Record<string, unknown>;
    if (!stripeRes.ok) {
      res.status(400).json({ verified: false, error: 'Unable to verify Stripe session.' });
      return;
    }

    const paid = session.payment_status === 'paid';
    res.json({
      verified: paid,
      paymentStatus: session.payment_status,
      paymentReference: typeof session.payment_intent === 'string' ? session.payment_intent : sessionId,
    });
  } catch {
    res.status(502).json({ verified: false, error: 'Unable to reach Stripe API.' });
  }
});

// Health endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'nexora-commerce' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`NEXORA server running on http://0.0.0.0:${port}`);
  });
}

startServer();
