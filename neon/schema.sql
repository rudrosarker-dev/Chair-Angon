-- CHAIR ANGAN — Neon PostgreSQL Production Schema (Isolated Table Namespace)
-- Safe to run on dedicated or shared Neon PostgreSQL databases without table collisions.

CREATE TABLE IF NOT EXISTS chair_angan_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  google_sub TEXT UNIQUE,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  avatar_url TEXT,
  phone TEXT,
  default_division TEXT DEFAULT 'Dhaka',
  default_district TEXT DEFAULT 'Dhaka',
  default_upazila TEXT DEFAULT 'Jatrabari',
  default_address TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  email_verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chair_angan_cms_documents (
  key TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chair_angan_orders (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES chair_angan_users(id) ON DELETE SET NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  division TEXT NOT NULL,
  district TEXT NOT NULL,
  upazila TEXT NOT NULL,
  address TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal_bdt INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_bdt >= 0),
  discount_bdt INTEGER NOT NULL DEFAULT 0 CHECK (discount_bdt >= 0),
  delivery_fee_bdt INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee_bdt >= 0),
  total_bdt INTEGER NOT NULL DEFAULT 0 CHECK (total_bdt >= 0),
  coupon_code TEXT,
  payment_method TEXT NOT NULL DEFAULT 'COD',
  payment_trx_id TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Returned')
  ),
  risk_level TEXT NOT NULL DEFAULT 'Low' CHECK (risk_level IN ('Low', 'Medium', 'High Risk')),
  risk_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  courier_partner TEXT,
  courier_tracking_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ca_orders_user_id ON chair_angan_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ca_orders_email ON chair_angan_orders(LOWER(customer_email), created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ca_orders_phone ON chair_angan_orders(phone);
CREATE INDEX IF NOT EXISTS idx_ca_orders_status ON chair_angan_orders(status, created_at DESC);

CREATE TABLE IF NOT EXISTS chair_angan_blocked_phones (
  id TEXT PRIMARY KEY,
  phone TEXT UNIQUE NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chair_angan_contact_messages (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES chair_angan_users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ca_contact_messages_created ON chair_angan_contact_messages(created_at DESC);
