-- CareTaker Database Schema for Supabase
-- Run this SQL in the Supabase SQL Editor to set up all tables

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- USERS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL,
    registration_id TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'student' CHECK (role IN ('student', 'admin', 'driver')),
    hostel TEXT,
    avatar_url TEXT,
    payment_status TEXT DEFAULT 'unverified',
    payment_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- STORAGE BOOKINGS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS storage_bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_number TEXT UNIQUE NOT NULL,
    qr_code TEXT,
    pickup_date DATE NOT NULL,
    pickup_time TEXT NOT NULL,
    pickup_location TEXT NOT NULL,
    items JSONB NOT NULL DEFAULT '[]',
    extra_items JSONB DEFAULT '[]',
    duration_days INTEGER DEFAULT 60,
    extra_days INTEGER DEFAULT 0,
    base_price DECIMAL(10,2) NOT NULL,
    extra_items_price DECIMAL(10,2) DEFAULT 0,
    extra_days_price DECIMAL(10,2) DEFAULT 0,
    total_price DECIMAL(10,2) NOT NULL,
    payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
    payment_id TEXT,
    pickup_status TEXT DEFAULT 'pending' CHECK (pickup_status IN ('pending', 'confirmed', 'in_progress', 'completed')),
    storage_status TEXT DEFAULT 'pending' CHECK (storage_status IN ('pending', 'confirmed', 'in_progress', 'completed')),
    delivery_status TEXT DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'confirmed', 'in_progress', 'completed')),
    assigned_staff TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- SHUTTLE BOOKINGS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS shuttle_bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    booking_id TEXT UNIQUE NOT NULL,
    pickup_location TEXT NOT NULL,
    destination TEXT NOT NULL,
    travel_date DATE NOT NULL,
    travel_time TEXT NOT NULL,
    passengers INTEGER DEFAULT 1,
    price DECIMAL(10,2) NOT NULL,
    payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
    payment_id TEXT,
    ride_status TEXT DEFAULT 'pending' CHECK (ride_status IN ('pending', 'accepted', 'picking_up', 'in_transit', 'completed', 'cancelled')),
    driver_id UUID REFERENCES users(id),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- PAYMENTS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    booking_type TEXT NOT NULL CHECK (booking_type IN ('storage', 'shuttle')),
    booking_id UUID NOT NULL,
    razorpay_order_id TEXT,
    razorpay_payment_id TEXT,
    razorpay_signature TEXT,
    amount DECIMAL(10,2) NOT NULL,
    currency TEXT DEFAULT 'INR',
    status TEXT DEFAULT 'pending' CHECK (status IN ('created', 'pending', 'completed', 'failed', 'refunded')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- UNVERIFIED PAYMENTS TABLE (MANUAL UTR REVIEW)
-- =============================================
CREATE TABLE IF NOT EXISTS unverified_payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    booking_type TEXT NOT NULL CHECK (booking_type IN ('storage', 'shuttle')),
    booking_id UUID NOT NULL,
    utr_number TEXT UNIQUE NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- PRICING CONFIG TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS pricing_config (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key TEXT UNIQUE NOT NULL,
    value DECIMAL(10,2) NOT NULL,
    description TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- INSERT DEFAULT PRICING
-- =============================================
INSERT INTO pricing_config (key, value, description) VALUES
    ('STORAGE_BASE_PRICE', 1499, 'Base price for storage package (60 days)'),
    ('EXTRA_ITEM_PRICE', 100, 'Price per extra item'),
    ('EXTRA_DAY_PRICE', 50, 'Price per extra day beyond 60 days'),
    ('DEFAULT_DURATION_DAYS', 60, 'Default storage duration in days')
ON CONFLICT (key) DO NOTHING;

-- =============================================
-- INDEXES
-- =============================================
CREATE INDEX IF NOT EXISTS idx_storage_user ON storage_bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_storage_token ON storage_bookings(token_number);
CREATE INDEX IF NOT EXISTS idx_storage_payment ON storage_bookings(payment_status);
CREATE INDEX IF NOT EXISTS idx_shuttle_user ON shuttle_bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_shuttle_driver ON shuttle_bookings(driver_id);
CREATE INDEX IF NOT EXISTS idx_shuttle_status ON shuttle_bookings(ride_status);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_reg ON users(registration_id);

-- =============================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE shuttle_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Service role bypasses RLS (used by backend)
-- Students can read their own data
CREATE POLICY "Users can read own data" ON users FOR SELECT USING (auth.uid()::text = id::text);
CREATE POLICY "Students read own storage" ON storage_bookings FOR SELECT USING (auth.uid()::text = user_id::text);
CREATE POLICY "Students read own shuttle" ON shuttle_bookings FOR SELECT USING (auth.uid()::text = user_id::text);
CREATE POLICY "Students read own payments" ON payments FOR SELECT USING (auth.uid()::text = user_id::text);
