-- CHAIR ANGAN (chairangan.com) — Production PostgreSQL Schema, RLS & Verified Server RPCs
-- Compatible with Supabase Postgres 15+

create extension if not exists "pgcrypto";

-- Helper function: verifies authenticated admin role via JWT app_metadata
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
     or coalesce((auth.jwt() ->> 'role') = 'service_role', false);
$$;

-- Helper function: normalizes Bangladeshi mobile numbers to canonical 01[3-9]XXXXXXXX format
create or replace function public.normalize_bd_phone(raw_phone text)
returns text
language plpgsql
immutable
as $$
declare
  v_clean text;
  v_match text[];
begin
  if raw_phone is null then
    return null;
  end if;
  v_clean := regexp_replace(trim(raw_phone), '[\s\-()]', '', 'g');
  v_match := regexp_match(v_clean, '^(?:\+88|88)?(01[3-9][0-9]{8})$');
  if v_match is null then
    return null;
  end if;
  return v_match[1];
end;
$$;

-- 1. Site Settings (Singleton CMS configuration — PUBLIC-ONLY FIELDS, ZERO PRIVATE SECRETS)
-- marketing_config stores ONLY public browser IDs:
--   metaPixelId, metaTestEventCode, metaCapiEndpoint, ga4MeasurementId,
--   gtmContainerId, googleSearchConsoleTag, bingWebmasterTag.
-- Private keys (META_CAPI_ACCESS_TOKEN, STEADFAST_*, PATHAO_*, REDX_API_TOKEN)
-- MUST live exclusively in Supabase Edge Function / Vercel server secrets.
create table if not exists public.site_settings (
  id text primary key default 'default',
  brand_name text not null default 'CHAIR ANGAN',
  address text not null default 'North Jatrabari, Dhaka, Bangladesh, 1204',
  phone text not null default '+880 1910-048182',
  whatsapp text not null default '8801910048182',
  messenger_url text not null default 'https://m.me/chairangan',
  email text not null default 'hello@chairangan.com',
  theme_config jsonb not null default '{}'::jsonb,
  marketing_config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Drop legacy courier_config column if upgrading an existing deployment
alter table public.site_settings drop column if exists courier_config;

-- 2. Navigation Menus (Header & Footer)
create table if not exists public.navigation_menus (
  id uuid primary key default gen_random_uuid(),
  location text not null check (location in ('header', 'footer_company', 'footer_support')),
  label text not null,
  href text not null,
  style_config jsonb not null default '{}'::jsonb,
  sub_items jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 3. Page Sections (Homepage & Built-in Page Editable Blocks)
create table if not exists public.page_sections (
  id text primary key,
  page_key text not null,
  section_type text not null,
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 4. Custom Pages (/p/:slug)
create table if not exists public.custom_pages (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  meta_description text not null default '',
  body_html text not null default '',
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  subtitle text not null default '',
  hero_image text not null default '',
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

-- 6. Products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null,
  slug text unique not null,
  name text not null,
  category_slug text not null references public.categories(slug) on update cascade,
  price_bdt integer not null check (price_bdt > 0),
  compare_at_bdt integer check (compare_at_bdt is null or compare_at_bdt >= price_bdt),
  stock_qty integer not null default 10 check (stock_qty >= 0),
  status text not null default 'active' check (status in ('active', 'draft')),
  is_best_seller boolean not null default false,
  is_new_arrival boolean not null default false,
  is_trending boolean not null default false,
  images jsonb not null default '[]'::jsonb,
  variants jsonb not null default '[]'::jsonb,
  specs jsonb not null default '{}'::jsonb,
  description_html text not null default '',
  warranty_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Coupons
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value integer not null check (discount_value > 0),
  min_order_bdt integer not null default 0 check (min_order_bdt >= 0),
  max_uses integer not null default 100 check (max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 8. Blocked Phones (Anti-Fraud)
create table if not exists public.blocked_phones (
  id uuid primary key default gen_random_uuid(),
  phone text unique not null,
  reason text not null default 'Blocked by Admin',
  created_at timestamptz not null default now()
);

-- 9. Orders (Direct public INSERT is disabled; all public orders go through create_verified_order RPC)
create table if not exists public.orders (
  id text primary key,
  customer_name text not null,
  phone text not null,
  division text not null,
  district text not null,
  upazila text not null,
  address text not null,
  note text not null default '',
  items jsonb not null,
  subtotal_bdt integer not null check (subtotal_bdt > 0),
  discount_bdt integer not null default 0 check (discount_bdt >= 0),
  delivery_fee_bdt integer not null default 0 check (delivery_fee_bdt >= 0),
  total_bdt integer not null check (total_bdt >= 0),
  coupon_code text,
  payment_method text not null default 'COD',
  status text not null default 'Pending' check (status in ('Pending', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Returned')),
  risk_level text not null default 'Low' check (risk_level in ('Low', 'Medium', 'High Risk')),
  risk_reasons jsonb not null default '[]'::jsonb,
  device_token text,
  courier_partner text,
  courier_tracking_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders add column if not exists device_token text;
create index if not exists idx_orders_device_token on public.orders (device_token) where device_token is not null;

-- 10. Analytics Events
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_id text not null,
  event_name text not null,
  page_path text not null,
  referrer_source text not null default 'Direct',
  dwell_seconds integer not null default 0,
  scroll_depth integer not null default 0,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 11. Contact Messages
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text not null default '',
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- STRICT ROW-LEVEL SECURITY (RLS) POLICIES ON EVERY TABLE
-- =========================================================================
alter table public.site_settings enable row level security;
alter table public.navigation_menus enable row level security;
alter table public.page_sections enable row level security;
alter table public.custom_pages enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.coupons enable row level security;
alter table public.blocked_phones enable row level security;
alter table public.orders enable row level security;
alter table public.analytics_events enable row level security;
alter table public.contact_messages enable row level security;

-- Public Read / Admin Full Write for storefront CMS tables
create policy "Public read site_settings" on public.site_settings for select using (true);
create policy "Admin write site_settings" on public.site_settings for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read visible menus" on public.navigation_menus for select using (is_visible = true or public.is_admin());
create policy "Admin write menus" on public.navigation_menus for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read visible sections" on public.page_sections for select using (is_visible = true or public.is_admin());
create policy "Admin write sections" on public.page_sections for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read published custom_pages" on public.custom_pages for select using (is_published = true or public.is_admin());
create policy "Admin write custom_pages" on public.custom_pages for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read categories" on public.categories for select using (is_visible = true or public.is_admin());
create policy "Admin write categories" on public.categories for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read active products" on public.products for select using (status = 'active' or public.is_admin());
create policy "Admin write products" on public.products for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read active coupons" on public.coupons for select using (is_active = true or public.is_admin());
create policy "Admin write coupons" on public.coupons for all using (public.is_admin()) with check (public.is_admin());

-- Blocked phones: Admin only
create policy "Admin manage blocked_phones" on public.blocked_phones for all using (public.is_admin()) with check (public.is_admin());

-- Orders: NO direct public INSERT/SELECT (prevents price tampering & PII IDOR).
-- Public checkout MUST call public.create_verified_order(...).
-- Public tracking MUST call public.track_order_public(order_id, phone).
drop policy if exists "Public create order" on public.orders;
create policy "Admin manage orders" on public.orders for all using (public.is_admin()) with check (public.is_admin());

-- Analytics: Public insert, Admin read
create policy "Public log analytics" on public.analytics_events for insert with check (true);
create policy "Admin read analytics" on public.analytics_events for select using (public.is_admin());

-- Contact messages: Public insert, Admin manage
create policy "Public submit inquiry" on public.contact_messages for insert with check (length(name) > 1 and length(message) > 3);
create policy "Admin manage inquiries" on public.contact_messages for all using (public.is_admin()) with check (public.is_admin());

-- =========================================================================
-- SERVER-AUTHORITATIVE RPCs (SECURITY DEFINER)
-- =========================================================================

-- A. Server-Authoritative Order Creation RPC
--    - Enforces honeypot check & BD mobile regex
--    - Rejects numbers in public.blocked_phones
--    - Looks up authoritative price_bdt from public.products
--    - Validates & atomically increments coupons.used_count under row lock
--    - Computes risk_level (Low / Medium / High Risk) server-side
-- Drop previous 10-argument overload if upgrading an existing deployment
drop function if exists public.create_verified_order(
  text, text, text, text, text, text, text, jsonb, text, text
);

create or replace function public.create_verified_order(
  p_customer_name text,
  p_phone text,
  p_division text,
  p_district text,
  p_upazila text,
  p_address text,
  p_note text default '',
  p_items jsonb default '[]'::jsonb,
  p_coupon_code text default null,
  p_honeypot text default '',
  p_device_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text;
  v_item jsonb;
  v_product record;
  v_qty integer;
  v_line_total integer;
  v_verified_items jsonb := '[]'::jsonb;
  v_subtotal_bdt integer := 0;
  v_total_qty integer := 0;
  v_coupon record;
  v_applied_coupon_code text := null;
  v_discount_bdt integer := 0;
  v_delivery_fee_bdt integer := 0;
  v_total_bdt integer := 0;
  v_recent_orders integer := 0;
  v_hourly_orders integer := 0;
  v_bad_history integer := 0;
  v_same_device_other_phone integer := 0;
  v_same_device_total integer := 0;
  v_device_token text := nullif(trim(coalesce(p_device_token, '')), '');
  v_clean_name text := trim(coalesce(p_customer_name, ''));
  v_clean_address text := trim(coalesce(p_address, ''));
  v_risk_score integer := 0;
  v_risk_reasons jsonb := '[]'::jsonb;
  v_risk_level text := 'Low';
  v_order_id text;
  v_created_at timestamptz := now();
begin
  -- 1. Bot honeypot check
  if coalesce(trim(p_honeypot), '') <> '' then
    raise exception 'Automated submission rejected.' using errcode = 'P0001';
  end if;

  -- 2. Required customer fields & Bangladesh mobile validation
  if coalesce(length(trim(p_customer_name)), 0) < 2 then
    raise exception 'Valid customer name is required.' using errcode = 'P0001';
  end if;

  v_phone := public.normalize_bd_phone(p_phone);
  if v_phone is null then
    raise exception 'Invalid Bangladesh mobile number format (01XXXXXXXXX).' using errcode = 'P0001';
  end if;

  if coalesce(length(trim(p_division)), 0) = 0
     or coalesce(length(trim(p_district)), 0) = 0
     or coalesce(length(trim(p_upazila)), 0) = 0
     or coalesce(length(trim(p_address)), 0) < 3 then
    raise exception 'Complete delivery address is required.' using errcode = 'P0001';
  end if;

  -- 3. Blocked phone check
  if exists (
    select 1
    from public.blocked_phones bp
    where public.normalize_bd_phone(bp.phone) = v_phone
       or bp.phone = v_phone
  ) then
    raise exception 'This phone number is restricted from placing orders. Please contact CHAIR ANGAN support.'
      using errcode = 'P0001';
  end if;

  -- 4. Authoritative product lookup & subtotal calculation
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one valid product.' using errcode = 'P0001';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item ->> 'quantity')::integer, 0);
    if v_qty < 1 or v_qty > 20 then
      raise exception 'Invalid item quantity (must be between 1 and 20).' using errcode = 'P0001';
    end if;

    select id, sku, name, price_bdt, images
      into v_product
    from public.products
    where status = 'active'
      and (
        id::text = coalesce(v_item ->> 'productId', '')
        or sku = coalesce(v_item ->> 'sku', '')
        or slug = coalesce(v_item ->> 'slug', '')
      )
    limit 1;

    if not found then
      raise exception 'One or more products are unavailable.' using errcode = 'P0001';
    end if;

    v_line_total := v_product.price_bdt * v_qty;
    v_subtotal_bdt := v_subtotal_bdt + v_line_total;
    v_total_qty := v_total_qty + v_qty;

    v_verified_items := v_verified_items || jsonb_build_array(
      jsonb_build_object(
        'productId', v_product.id::text,
        'sku', v_product.sku,
        'name', v_product.name,
        'variantName', nullif(trim(coalesce(v_item ->> 'variantName', '')), ''),
        'unitPriceBdt', v_product.price_bdt,
        'quantity', v_qty,
        'lineTotalBdt', v_line_total,
        'imageUrl', coalesce(v_product.images ->> 0, '')
      )
    );
  end loop;

  if v_subtotal_bdt <= 0 then
    raise exception 'Order subtotal must be greater than zero.' using errcode = 'P0001';
  end if;

  -- 5. Authoritative coupon validation & atomic usage increment
  if coalesce(trim(p_coupon_code), '') <> '' then
    select *
      into v_coupon
    from public.coupons
    where upper(code) = upper(trim(p_coupon_code))
    for update;

    if not found then
      raise exception 'Invalid coupon code.' using errcode = 'P0001';
    end if;
    if not v_coupon.is_active then
      raise exception 'Coupon is no longer active.' using errcode = 'P0001';
    end if;
    if v_coupon.expires_at <= now() then
      raise exception 'Coupon has expired.' using errcode = 'P0001';
    end if;
    if v_coupon.used_count >= v_coupon.max_uses then
      raise exception 'Coupon usage limit has been reached.' using errcode = 'P0001';
    end if;
    if v_subtotal_bdt < v_coupon.min_order_bdt then
      raise exception 'Minimum order amount not met for this coupon.' using errcode = 'P0001';
    end if;

    if v_coupon.discount_type = 'percentage' then
      v_discount_bdt := floor((v_subtotal_bdt * v_coupon.discount_value) / 100.0);
    else
      v_discount_bdt := v_coupon.discount_value;
    end if;
    v_discount_bdt := least(v_subtotal_bdt, greatest(0, v_discount_bdt));
    v_applied_coupon_code := v_coupon.code;

    update public.coupons
       set used_count = used_count + 1
     where id = v_coupon.id;
  end if;

  v_delivery_fee_bdt := 0;
  v_total_bdt := greatest(0, v_subtotal_bdt - v_discount_bdt + v_delivery_fee_bdt);

  -- 6. Server-side Fake-Order Risk Scoring (Hourly Velocity, Gibberish/Test Detector, Device Fingerprint)
  select count(*)
    into v_hourly_orders
  from public.orders
  where public.normalize_bd_phone(phone) = v_phone
    and created_at >= now() - interval '1 hour';

  if v_hourly_orders >= 2 then
    v_risk_score := v_risk_score + 60;
    v_risk_reasons := v_risk_reasons || to_jsonb('High velocity: >2 orders from same phone in 1 hour'::text);
  end if;

  select count(*)
    into v_recent_orders
  from public.orders
  where public.normalize_bd_phone(phone) = v_phone
    and created_at >= now() - interval '10 minutes';

  if v_recent_orders > 0 then
    v_risk_score := v_risk_score + 55;
    v_risk_reasons := v_risk_reasons || to_jsonb('Duplicate order from same mobile within 10 minutes'::text);
  end if;

  select count(*)
    into v_bad_history
  from public.orders
  where public.normalize_bd_phone(phone) = v_phone
    and status in ('Returned', 'Cancelled');

  if v_bad_history > 0 then
    v_risk_score := v_risk_score + 45;
    v_risk_reasons := v_risk_reasons || to_jsonb('Previous returned/cancelled order history'::text);
  end if;

  -- Gibberish / test / repeated-char customer name check
  if length(v_clean_name) < 3
     or v_clean_name ~* '(^|\s)(test|testing|asdf|qwer|qwerty|zxcv|fake|demo|dummy|1234|0000|abc|xyz|null|none)(\s|$)'
     or v_clean_name ~* '(.)\1{3,}'
     or regexp_replace(v_clean_name, '\s+', '', 'g') ~ '^[0-9]+$' then
    v_risk_score := v_risk_score + 45;
    v_risk_reasons := v_risk_reasons || to_jsonb('Suspicious or test customer name detected'::text);
  end if;

  -- Incomplete / fake / placeholder delivery address check
  if length(v_clean_address) < 10
     or v_clean_address ~* '(^|[\s,])(test|asdf|qwer|fake|dummy|1234|0000)([\s,]|$)'
     or v_clean_address ~* '(.)\1{3,}' then
    v_risk_score := v_risk_score + 40;
    v_risk_reasons := v_risk_reasons || to_jsonb('Very short or fake placeholder delivery address'::text);
  elsif length(v_clean_address) < 14 then
    v_risk_score := v_risk_score + 30;
    v_risk_reasons := v_risk_reasons || to_jsonb('Incomplete delivery address'::text);
  end if;

  -- Device-level repeat-order fingerprint check
  if v_device_token is not null and v_device_token like 'dev-%' then
    select count(*)
      into v_same_device_other_phone
    from public.orders
    where device_token = v_device_token
      and public.normalize_bd_phone(phone) <> v_phone;

    select count(*)
      into v_same_device_total
    from public.orders
    where device_token = v_device_token;

    if v_same_device_other_phone > 0 then
      v_risk_score := v_risk_score + 55;
      v_risk_reasons := v_risk_reasons || to_jsonb('Same device used for multiple orders (different phone)'::text);
    elsif v_same_device_total >= 2 then
      v_risk_score := v_risk_score + 35;
      v_risk_reasons := v_risk_reasons || to_jsonb('Same device used for multiple orders'::text);
    end if;
  end if;

  if v_total_qty >= 5 then
    v_risk_score := v_risk_score + 25;
    v_risk_reasons := v_risk_reasons || to_jsonb('Unusually large quantity in single COD order'::text);
  end if;

  if v_risk_score >= 50 then
    v_risk_level := 'High Risk';
  elsif v_risk_score >= 25 then
    v_risk_level := 'Medium';
  else
    v_risk_level := 'Low';
  end if;

  -- 7. Generate collision-safe Order ID and insert
  v_order_id := 'CA-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.orders (
    id,
    customer_name,
    phone,
    division,
    district,
    upazila,
    address,
    note,
    items,
    subtotal_bdt,
    discount_bdt,
    delivery_fee_bdt,
    total_bdt,
    coupon_code,
    payment_method,
    status,
    risk_level,
    risk_reasons,
    device_token,
    created_at,
    updated_at
  ) values (
    v_order_id,
    v_clean_name,
    v_phone,
    trim(p_division),
    trim(p_district),
    trim(p_upazila),
    v_clean_address,
    coalesce(trim(p_note), ''),
    v_verified_items,
    v_subtotal_bdt,
    v_discount_bdt,
    v_delivery_fee_bdt,
    v_total_bdt,
    v_applied_coupon_code,
    'COD',
    'Pending',
    v_risk_level,
    v_risk_reasons,
    v_device_token,
    v_created_at,
    v_created_at
  );

  return jsonb_build_object(
    'id', v_order_id,
    'status', 'Pending',
    'subtotal_bdt', v_subtotal_bdt,
    'discount_bdt', v_discount_bdt,
    'delivery_fee_bdt', v_delivery_fee_bdt,
    'total_bdt', v_total_bdt,
    'coupon_code', v_applied_coupon_code,
    'created_at', v_created_at
  );
end;
$$;

revoke all on function public.create_verified_order(
  text, text, text, text, text, text, text, jsonb, text, text, text
) from public;
grant execute on function public.create_verified_order(
  text, text, text, text, text, text, text, jsonb, text, text, text
) to anon, authenticated;

-- B. PII-Safe Public Order Tracking RPC
--    - Requires BOTH Order ID AND normalized customer phone to match
--    - Returns ONLY non-PII fulfillment fields (never leaks customer name, address, phone, or risk flags)
create or replace function public.track_order_public(
  p_order_id text,
  p_phone text
)
returns table (
  id text,
  status text,
  courier_partner text,
  courier_tracking_id text,
  created_at timestamptz,
  total_bdt integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id text := upper(trim(coalesce(p_order_id, '')));
  v_phone text := public.normalize_bd_phone(p_phone);
begin
  if v_order_id = '' or v_phone is null then
    return;
  end if;

  return query
  select
    o.id,
    o.status,
    o.courier_partner,
    o.courier_tracking_id,
    o.created_at,
    o.total_bdt
  from public.orders o
  where upper(o.id) = v_order_id
    and public.normalize_bd_phone(o.phone) = v_phone
  limit 1;
end;
$$;

revoke all on function public.track_order_public(text, text) from public;
grant execute on function public.track_order_public(text, text) to anon, authenticated;
