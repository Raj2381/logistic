-- Sea carrier tracking foundation.
-- Extends the existing jobs -> shipments -> milestones model.

ALTER TABLE public.shipments
    ADD COLUMN IF NOT EXISTS carrier_name text,
    ADD COLUMN IF NOT EXISTS container_number text,
    ADD COLUMN IF NOT EXISTS booking_number text,
    ADD COLUMN IF NOT EXISTS tracking_reference text,
    ADD COLUMN IF NOT EXISTS tracking_provider text,
    ADD COLUMN IF NOT EXISTS tracking_status text DEFAULT 'not_started',
    ADD COLUMN IF NOT EXISTS last_tracking_update timestamptz,
    ADD COLUMN IF NOT EXISTS tracking_url text;

CREATE INDEX IF NOT EXISTS idx_shipments_container_number
    ON public.shipments (container_number)
    WHERE container_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_shipments_tracking_reference
    ON public.shipments (tracking_reference)
    WHERE tracking_reference IS NOT NULL;

COMMENT ON COLUMN public.shipments.tracking_status IS
    'Tracking state: not_started, pending, in_transit, delayed, arrived, delivered';

COMMENT ON COLUMN public.shipments.tracking_provider IS
    'Carrier API provider identifier; null for manual tracking';
