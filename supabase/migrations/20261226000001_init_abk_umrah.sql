-- ============================================================================
-- Badr Al Koubra Umrah System (ABK-Umrah) — Initial Schema & Security Policies
-- Version: 2.0 (Final)
-- ============================================================================

-- 1. Staff Profiles (Role-Based Access Control for Admin & Operations Officer)
-- Note: Authorization checks use staff_profiles / app_metadata, NEVER user_metadata.
CREATE TABLE IF NOT EXISTS public.staff_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'officer' CHECK (role IN ('admin', 'officer')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Umrah Packages
CREATE TABLE IF NOT EXISTS public.umrah_packages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    departure_date DATE,
    price NUMERIC(12, 2),
    currency TEXT NOT NULL DEFAULT 'MRU',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Pilgrims
CREATE TABLE IF NOT EXISTS public.pilgrims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    passport_number TEXT UNIQUE NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    nationality TEXT NOT NULL,
    birth_date DATE NOT NULL,
    expiry_date DATE NOT NULL,
    gender CHAR(1) NOT NULL CHECK (gender IN ('M', 'F')),
    phone TEXT NOT NULL,
    email TEXT,
    package_id UUID REFERENCES public.umrah_packages(id) ON DELETE SET NULL,
    workflow_status TEXT NOT NULL DEFAULT 'Scanned' CHECK (
        workflow_status IN (
            'Scanned',
            'NeedsCorrection',
            'Verified',
            'SubmittedToNusuk',
            'VisaIssued',
            'Notified'
        )
    ),
    visa_status TEXT NOT NULL DEFAULT 'pending' CHECK (visa_status IN ('pending', 'issued', 'notified')),
    visa_pdf_path TEXT,
    visa_pdf_url TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Notification Logs
CREATE TABLE IF NOT EXISTS public.notification_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pilgrim_id UUID NOT NULL REFERENCES public.pilgrims(id) ON DELETE CASCADE,
    channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email')),
    recipient TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'failed', 'pending')),
    sent_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Indexes (FK columns & frequent query predicates)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_pilgrims_package_id ON public.pilgrims(package_id);
CREATE INDEX IF NOT EXISTS idx_pilgrims_visa_status ON public.pilgrims(visa_status);
CREATE INDEX IF NOT EXISTS idx_pilgrims_workflow_status ON public.pilgrims(workflow_status);
CREATE INDEX IF NOT EXISTS idx_pilgrims_created_at ON public.pilgrims(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_logs_pilgrim_id ON public.notification_logs(pilgrim_id);
CREATE INDEX IF NOT EXISTS idx_notification_logs_channel ON public.notification_logs(channel);
CREATE INDEX IF NOT EXISTS idx_notification_logs_sent_at ON public.notification_logs(sent_at DESC);

-- ============================================================================
-- Updated-at Trigger for pilgrims
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_pilgrims_updated_at ON public.pilgrims;
CREATE TRIGGER trg_pilgrims_updated_at
    BEFORE UPDATE ON public.pilgrims
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Row-Level Security (RLS)
-- ============================================================================
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.umrah_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pilgrims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- Staff Profiles: users can view their own profile; admins can view/manage all
CREATE POLICY "staff_profiles_select_own_or_admin"
ON public.staff_profiles
FOR SELECT
TO authenticated
USING (
    id = (SELECT auth.uid())
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

CREATE POLICY "staff_profiles_admin_insert"
ON public.staff_profiles
FOR INSERT
TO authenticated
WITH CHECK (
    (SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

CREATE POLICY "staff_profiles_admin_update"
ON public.staff_profiles
FOR UPDATE
TO authenticated
USING ((SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
WITH CHECK ((SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Umrah Packages: all active staff can read; only admins can insert/update/delete
CREATE POLICY "umrah_packages_staff_select"
ON public.umrah_packages
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.staff_profiles sp
        WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE
    )
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'officer')
);

CREATE POLICY "umrah_packages_admin_insert"
ON public.umrah_packages
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.staff_profiles sp
        WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE AND sp.role = 'admin'
    )
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

CREATE POLICY "umrah_packages_admin_update"
ON public.umrah_packages
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.staff_profiles sp
        WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE AND sp.role = 'admin'
    )
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.staff_profiles sp
        WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE AND sp.role = 'admin'
    )
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

CREATE POLICY "umrah_packages_admin_delete"
ON public.umrah_packages
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.staff_profiles sp
        WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE AND sp.role = 'admin'
    )
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

-- Pilgrims: active staff (admin + operations officer) can read, insert, update; admins can delete
CREATE POLICY "pilgrims_staff_select"
ON public.pilgrims
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.staff_profiles sp
        WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE
    )
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'officer')
);

CREATE POLICY "pilgrims_staff_insert"
ON public.pilgrims
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.staff_profiles sp
        WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE
    )
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'officer')
);

CREATE POLICY "pilgrims_staff_update"
ON public.pilgrims
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.staff_profiles sp
        WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE
    )
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'officer')
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.staff_profiles sp
        WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE
    )
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'officer')
);

CREATE POLICY "pilgrims_admin_delete"
ON public.pilgrims
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.staff_profiles sp
        WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE AND sp.role = 'admin'
    )
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

-- Notification Logs: active staff can select & insert
CREATE POLICY "notification_logs_staff_select"
ON public.notification_logs
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.staff_profiles sp
        WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE
    )
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'officer')
);

CREATE POLICY "notification_logs_staff_insert"
ON public.notification_logs
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.staff_profiles sp
        WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE
    )
    OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'officer')
);

-- ============================================================================
-- Private Storage Bucket for Visa PDFs (visas)
-- Note: Upsert requires INSERT + SELECT + UPDATE policies.
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('visas', 'visas', FALSE, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "visas_staff_select"
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'visas'
    AND (
        EXISTS (
            SELECT 1 FROM public.staff_profiles sp
            WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE
        )
        OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'officer')
    )
);

CREATE POLICY "visas_staff_insert"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'visas'
    AND (
        EXISTS (
            SELECT 1 FROM public.staff_profiles sp
            WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE
        )
        OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'officer')
    )
);

CREATE POLICY "visas_staff_update"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
    bucket_id = 'visas'
    AND (
        EXISTS (
            SELECT 1 FROM public.staff_profiles sp
            WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE
        )
        OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'officer')
    )
)
WITH CHECK (
    bucket_id = 'visas'
    AND (
        EXISTS (
            SELECT 1 FROM public.staff_profiles sp
            WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE
        )
        OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'officer')
    )
);

CREATE POLICY "visas_admin_delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'visas'
    AND (
        EXISTS (
            SELECT 1 FROM public.staff_profiles sp
            WHERE sp.id = (SELECT auth.uid()) AND sp.is_active = TRUE AND sp.role = 'admin'
        )
        OR (SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    )
);
