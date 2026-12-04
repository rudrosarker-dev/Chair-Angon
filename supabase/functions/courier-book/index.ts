// CHAIR ANGAN — Server-Side Courier Booking Proxy (Supabase Edge Function / Deno)
// All private courier credentials live strictly in Supabase Edge Function Secrets (Deno.env.get).
// Never store courier API keys in site_settings, client state, or localStorage.

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve: (handler: (req: Request) => Response | Promise<Response>) => void;
};

type SupportedPartner = 'Steadfast' | 'Pathao' | 'RedX';

const ALLOWED_PARTNERS = new Set<SupportedPartner>(['Steadfast', 'Pathao', 'RedX']);
const ORDER_ID_REGEX = /^CA-[A-Z0-9-]{4,24}$/;

function buildCorsHeaders(req: Request): Record<string, string> {
  const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || 'https://chairangan.com';
  const origin = req.headers.get('origin') || '';
  const matchedOrigin = origin === allowedOrigin ? origin : allowedOrigin;

  return {
    'Access-Control-Allow-Origin': matchedOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, apikey',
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

async function verifyAdminCaller(
  supabaseUrl: string,
  serviceRoleKey: string,
  authHeader: string | null
): Promise<{ ok: boolean; userId?: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false };
  }
  const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: serviceRoleKey,
      Authorization: authHeader,
    },
  });
  if (!res.ok) return { ok: false };
  const user = await res.json();
  if (user?.app_metadata?.role !== 'admin') {
    return { ok: false };
  }
  return { ok: true, userId: String(user.id || '') };
}

Deno.serve(async (req: Request): Promise<Response> => {
  const corsHeaders = buildCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      { ok: false, error: 'Server environment is missing Supabase credentials.' },
      500,
      corsHeaders
    );
  }

  // 1. Verify authenticated Admin JWT (app_metadata.role === 'admin')
  const authCheck = await verifyAdminCaller(
    supabaseUrl,
    serviceRoleKey,
    req.headers.get('Authorization')
  );
  if (!authCheck.ok) {
    return jsonResponse({ ok: false, error: 'Forbidden: admin authentication required.' }, 403, corsHeaders);
  }

  // 2. Parse & validate request body
  let payload: { orderId?: string; partner?: string };
  try {
    payload = (await req.json()) as { orderId?: string; partner?: string };
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON body.' }, 400, corsHeaders);
  }

  const orderId = String(payload.orderId || '').trim().toUpperCase();
  const partner = String(payload.partner || '').trim() as SupportedPartner;

  if (!ORDER_ID_REGEX.test(orderId)) {
    return jsonResponse({ ok: false, error: 'Invalid orderId format.' }, 400, corsHeaders);
  }
  if (!ALLOWED_PARTNERS.has(partner)) {
    return jsonResponse(
      { ok: false, error: 'Unsupported courier partner. Use Steadfast, Pathao, or RedX.' },
      400,
      corsHeaders
    );
  }

  // 3. Load authoritative order record from Postgres via Service Role
  const orderRes = await fetch(
    `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=*&limit=1`,
    {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
    }
  );
  const orders = (await orderRes.json()) as Array<Record<string, unknown>>;
  const order = orders?.[0];
  if (!orderRes.ok || !order) {
    return jsonResponse({ ok: false, error: 'Order not found.' }, 404, corsHeaders);
  }

  // 4. Execute server-to-server booking against hardcoded official partner endpoints
  let trackingId = '';

  try {
    if (partner === 'Steadfast') {
      const apiKey = Deno.env.get('STEADFAST_API_KEY');
      const secretKey = Deno.env.get('STEADFAST_SECRET_KEY');
      if (!apiKey || !secretKey) {
        return jsonResponse(
          { ok: false, error: 'Steadfast secrets are not configured on the server.' },
          503,
          corsHeaders
        );
      }

      const sfRes = await fetch('https://portal.packzy.com/api/v1/create_order', {
        method: 'POST',
        headers: {
          'Api-Key': apiKey,
          'Secret-Key': secretKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          invoice: order.id,
          recipient_name: order.customer_name,
          recipient_phone: order.phone,
          recipient_address: `${order.address}, ${order.upazila}, ${order.district}`,
          cod_amount: Number(order.total_bdt) || 0,
          note: String(order.note || ''),
        }),
      });
      const sfData = await sfRes.json();
      if (!sfRes.ok || !sfData?.consignment?.tracking_code) {
        return jsonResponse(
          { ok: false, error: sfData?.message || 'Steadfast booking rejected.' },
          502,
          corsHeaders
        );
      }
      trackingId = String(sfData.consignment.tracking_code);
    } else if (partner === 'Pathao') {
      const clientId = Deno.env.get('PATHAO_CLIENT_ID');
      const clientSecret = Deno.env.get('PATHAO_CLIENT_SECRET');
      const username = Deno.env.get('PATHAO_USERNAME');
      const password = Deno.env.get('PATHAO_PASSWORD');
      if (!clientId || !clientSecret || !username || !password) {
        return jsonResponse(
          { ok: false, error: 'Pathao OAuth secrets are not configured on the server.' },
          503,
          corsHeaders
        );
      }

      const tokenRes = await fetch('https://api-hermes.pathao.com/aladdin/api/v1/issue-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          username,
          password,
          grant_type: 'password',
        }),
      });
      const tokenData = await tokenRes.json();
      if (!tokenRes.ok || !tokenData?.access_token) {
        return jsonResponse({ ok: false, error: 'Pathao token exchange failed.' }, 502, corsHeaders);
      }

      const pRes = await fetch('https://api-hermes.pathao.com/aladdin/api/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          merchant_order_id: order.id,
          recipient_name: order.customer_name,
          recipient_phone: order.phone,
          recipient_address: `${order.address}, ${order.upazila}, ${order.district}`,
          delivery_type: 48,
          item_type: 2,
          amount_to_collect: Number(order.total_bdt) || 0,
          special_instruction: String(order.note || ''),
        }),
      });
      const pData = await pRes.json();
      if (!pRes.ok || !pData?.data?.consignment_id) {
        return jsonResponse(
          { ok: false, error: pData?.message || 'Pathao booking rejected.' },
          502,
          corsHeaders
        );
      }
      trackingId = String(pData.data.consignment_id);
    } else if (partner === 'RedX') {
      const redxToken = Deno.env.get('REDX_API_TOKEN');
      if (!redxToken) {
        return jsonResponse(
          { ok: false, error: 'REDX_API_TOKEN secret is not configured on the server.' },
          503,
          corsHeaders
        );
      }

      const rxRes = await fetch('https://openapi.redx.com.bd/v1.0.0-beta/parcel', {
        method: 'POST',
        headers: {
          'API-ACCESS-TOKEN': `Bearer ${redxToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customer_name: order.customer_name,
          customer_phone: order.phone,
          delivery_area: order.upazila,
          customer_address: `${order.address}, ${order.district}`,
          merchant_invoice_id: order.id,
          cash_collection_amount: Number(order.total_bdt) || 0,
          parcel_weight: 5000,
          instruction: String(order.note || ''),
        }),
      });
      const rxData = await rxRes.json();
      if (!rxRes.ok || !rxData?.tracking_id) {
        return jsonResponse(
          { ok: false, error: rxData?.message || 'RedX booking rejected.' },
          502,
          corsHeaders
        );
      }
      trackingId = String(rxData.tracking_id);
    }
  } catch {
    return jsonResponse({ ok: false, error: 'Upstream courier network error.' }, 502, corsHeaders);
  }

  // 5. Persist tracking ID & Shipped status back to public.orders
  await fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      courier_partner: partner,
      courier_tracking_id: trackingId,
      status: 'Shipped',
      updated_at: new Date().toISOString(),
    }),
  });

  return jsonResponse({ ok: true, orderId, partner, trackingId }, 200, corsHeaders);
});
