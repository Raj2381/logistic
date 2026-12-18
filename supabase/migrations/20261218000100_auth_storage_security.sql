-- RTC Logistics: Auth trigger, private document storage and security hardening.
-- Intended for a fresh Supabase project. Do not run against the existing live DB.

-- 1. Create profile automatically when a user signs up.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

-- 2. Create the private job document bucket.
INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'job-documents',
    'job-documents',
    false,
    20971520,
    ARRAY[
        'application/pdf',
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ]
)
ON CONFLICT (id) DO NOTHING;

-- 3. Allow active employees to read documents in this private bucket.
DROP POLICY IF EXISTS active_employees_read_job_documents
ON storage.objects;

CREATE POLICY active_employees_read_job_documents
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'job-documents'
    AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.is_active = true
    )
);

-- 4. Employees may upload only into their own user-ID folder.
DROP POLICY IF EXISTS employees_upload_own_job_documents
ON storage.objects;

CREATE POLICY employees_upload_own_job_documents
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'job-documents'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.is_active = true
    )
);

-- 5. Remove dangerous table privileges from ordinary application roles.
REVOKE TRUNCATE, TRIGGER, MAINTAIN
ON TABLE
    public.audit_logs,
    public.business_partners,
    public.cargo_items,
    public.communications,
    public.customers,
    public.departments,
    public.documents,
    public.expenses,
    public.handoffs,
    public.invoices,
    public.jobs,
    public.milestones,
    public.notifications,
    public.payments,
    public.profiles,
    public.quotation_items,
    public.quotations,
    public.shipments,
    public.task_dependencies,
    public.workflow_instances,
    public.workflow_tasks,
    public.workflow_templates
FROM anon, authenticated;

-- 6. Preserve safe default privileges for future application tables.
ALTER DEFAULT PRIVILEGES
FOR ROLE postgres
IN SCHEMA public
REVOKE TRUNCATE, TRIGGER, MAINTAIN
ON TABLES
FROM anon, authenticated;
