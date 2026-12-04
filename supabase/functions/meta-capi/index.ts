// CHAIR ANGAN — Server-Side Meta Conversions API (CAPI) Proxy (Supabase Edge Function / Deno)
// Keeps META_CAPI_ACCESS_TOKEN strictly server-side via Deno.env.get(...).

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve: (handler: (req: Request) => Response | Promise<Response>) => void;
};

const ALLOWED_EVENTS = new Set([
  'PageView',
  'ViewContent',
  'Search',
  'AddToCart',
  'InitiateCheckout',
  'Purchase',
]);

function buildCorsHeaders(req: Request): Record<string, string> {
  const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || 'https://chairangan.com';
  const origin = req.headers.get('origin') || '';
  const matchedOrigin = origin === allowedOrigin ? origin : allowedOrigin;

  return {
    'Access-Control-Allow-Origin': matchedOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, apikey',
    Vary: 'Origin',
  };
}

function jsonResponse(body: unknown, status: number, corsHeaders: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req: Request): Promise<Response> => {
  const corsHeaders = buildCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }

  const pixelId = Deno.env.get('META_PIXEL_ID');
  const accessToken = Deno.env.get('META_CAPI_ACCESS_TOKEN');
  if (!pixelId || !accessToken) {
    return jsonResponse(
      { ok: false, error: 'Meta CAPI server secrets are not configured.' },
      503,
      corsHeaders
    );
  }

  let body: {
    eventName?: string;
    eventId?: string;
    eventSourceUrl?: string;
    valueBdt?: number;
    phone?: string;
    email?: string;
    testEventCode?: string;
    fbp?: string;
    fbc?: string;
  };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON payload.' }, 400, corsHeaders);
  }

  const eventName = String(body.eventName || '').trim();
  const eventId = String(body.eventId || '').trim();
  if (!ALLOWED_EVENTS.has(eventName) || eventId.length < 8 || eventId.length > 100) {
    return jsonResponse({ ok: false, error: 'Invalid eventName or eventId.' }, 400, corsHeaders);
  }

  // Validate eventSourceUrl is a safe HTTPS URL
  let safeSourceUrl = 'https://chairangan.com/';
  if (body.eventSourceUrl) {
    try {
      const parsed = new URL(body.eventSourceUrl);
      if (parsed.protocol === 'https:') {
        safeSourceUrl = parsed.toString();
      }
    } catch {
      // Keep default safe origin URL
    }
  }

  const userData: Record<string, unknown> = {
    client_ip_address: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || undefined,
    client_user_agent: req.headers.get('user-agent') || undefined,
  };
  if (body.fbp) userData.fbp = String(body.fbp).slice(0, 120);
  if (body.fbc) userData.fbc = String(body.fbc).slice(0, 120);
  if (body.phone) {
    const digits = String(body.phone).replace(/\D/g, '');
    if (digits.length >= 10) {
      userData.ph = [await sha256Hex(digits.startsWith('88') ? digits : `88${digits}`)];
    }
  }
  if (body.email && body.email.includes('@')) {
    userData.em = [await sha256Hex(body.email)];
  }

  const capiBody: Record<string, unknown> = {
    data: [
      {
        event_name: eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        action_source: 'website',
        event_source_url: safeSourceUrl,
        user_data: userData,
        custom_data: {
          currency: 'BDT',
          value: Number.isFinite(Number(body.valueBdt)) ? Math.max(0, Number(body.valueBdt)) : 0,
        },
      },
    ],
  };

  if (body.testEventCode && /^[A-Z0-9_-]{4,32}$/i.test(body.testEventCode)) {
    capiBody.test_event_code = body.testEventCode;
  }

  try {
    const graphUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events`;
    const metaRes = await fetch(graphUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(capiBody),
    });
    const metaData = await metaRes.json();
    if (!metaRes.ok) {
      return jsonResponse(
        { ok: false, error: metaData?.error?.message || 'Meta CAPI forwarding failed.' },
        502,
        corsHeaders
      );
    }
    return jsonResponse({ ok: true, eventsReceived: metaData?.events_received ?? 1 }, 200, corsHeaders);
  } catch {
    return jsonResponse({ ok: false, error: 'Unable to reach Meta Graph API.' }, 502, corsHeaders);
  }
});
