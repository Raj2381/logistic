-- Shared Sea and Air shipment tracking status engine.
-- Preserves all existing shipment and milestone records.

CREATE OR REPLACE FUNCTION public.recalculate_shipment_tracking_status(
    p_shipment_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_status text;
    v_eta timestamptz;
    v_has_delayed_event boolean;
    v_has_delivered_event boolean;
    v_has_arrived_event boolean;
    v_has_departed_event boolean;
    v_has_received_event boolean;
BEGIN
    SELECT eta
    INTO v_eta
    FROM public.shipments
    WHERE id = p_shipment_id;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    SELECT
        COALESCE(bool_or(
            status = 'delayed'
        ), false),
        COALESCE(bool_or(
            status = 'completed'
            AND (
                upper(milestone_code) LIKE '%DELIVER%'
                OR upper(milestone_code) LIKE '%POD%'
                OR upper(title) LIKE '%DELIVERED%'
            )
        ), false),
        COALESCE(bool_or(
            status = 'completed'
            AND (
                upper(milestone_code) LIKE '%ARRIV%'
                OR upper(milestone_code) LIKE '%DISCHARG%'
                OR upper(milestone_code) LIKE '%LANDED%'
                OR upper(title) LIKE '%ARRIVED%'
                OR upper(title) LIKE '%LANDED%'
            )
        ), false),
        COALESCE(bool_or(
            status = 'completed'
            AND (
                upper(milestone_code) LIKE '%DEPART%'
                OR upper(milestone_code) LIKE '%SAIL%'
                OR upper(milestone_code) LIKE '%TAKEOFF%'
                OR upper(milestone_code) LIKE '%FLIGHT%'
                OR upper(title) LIKE '%DEPARTED%'
                OR upper(title) LIKE '%SAILED%'
                OR upper(title) LIKE '%TAKE OFF%'
            )
        ), false),
        COALESCE(bool_or(
            status = 'completed'
            AND (
                upper(milestone_code) LIKE '%RECEIVED%'
                OR upper(milestone_code) LIKE '%GATE_IN%'
                OR upper(milestone_code) LIKE '%ACCEPTED%'
                OR upper(milestone_code) LIKE '%PICKUP%'
                OR upper(title) LIKE '%RECEIVED%'
                OR upper(title) LIKE '%ACCEPTED%'
            )
        ), false)
    INTO
        v_has_delayed_event,
        v_has_delivered_event,
        v_has_arrived_event,
        v_has_departed_event,
        v_has_received_event
    FROM public.milestones
    WHERE shipment_id = p_shipment_id;

    v_status := CASE
        WHEN v_has_delivered_event THEN 'delivered'
        WHEN v_has_arrived_event THEN 'arrived'
        WHEN v_eta IS NOT NULL
             AND v_eta < now()
             AND NOT v_has_arrived_event
             AND NOT v_has_delivered_event
            THEN 'delayed'
        WHEN v_has_delayed_event THEN 'delayed'
        WHEN v_has_departed_event THEN 'in_transit'
        WHEN v_has_received_event THEN 'received'
        ELSE 'pending'
    END;

    UPDATE public.shipments
    SET
        tracking_status = v_status,
        last_tracking_update = now()
    WHERE id = p_shipment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.recalculate_shipment_tracking_status(uuid)
FROM PUBLIC, anon, authenticated;


-- Recalculate when a tracking milestone is created, changed or deleted.

CREATE OR REPLACE FUNCTION public.handle_tracking_milestone_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        PERFORM public.recalculate_shipment_tracking_status(OLD.shipment_id);
        RETURN OLD;
    END IF;

    PERFORM public.recalculate_shipment_tracking_status(NEW.shipment_id);

    IF TG_OP = 'UPDATE'
       AND OLD.shipment_id IS DISTINCT FROM NEW.shipment_id THEN
        PERFORM public.recalculate_shipment_tracking_status(OLD.shipment_id);
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tracking_milestone_status_trigger
ON public.milestones;

CREATE TRIGGER tracking_milestone_status_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.milestones
FOR EACH ROW
EXECUTE FUNCTION public.handle_tracking_milestone_change();


-- Recalculate when the ETA changes.

CREATE OR REPLACE FUNCTION public.handle_shipment_eta_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM public.recalculate_shipment_tracking_status(NEW.id);
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS shipment_eta_status_trigger
ON public.shipments;

CREATE TRIGGER shipment_eta_status_trigger
AFTER UPDATE OF eta ON public.shipments
FOR EACH ROW
WHEN (OLD.eta IS DISTINCT FROM NEW.eta)
EXECUTE FUNCTION public.handle_shipment_eta_change();


-- Refresh overdue shipment statuses whenever an authorized tracking page loads.

CREATE OR REPLACE FUNCTION public.refresh_shipment_tracking_statuses()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL OR NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = v_user_id
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'An active employee account is required.';
    END IF;

    WITH calculated AS (
        SELECT
            s.id,
            CASE
        WHEN EXISTS (
            SELECT 1 FROM public.milestones m
            WHERE m.shipment_id = s.id
              AND m.status = 'completed'
              AND (
                  upper(m.milestone_code) LIKE '%DELIVER%'
                  OR upper(m.milestone_code) LIKE '%POD%'
                  OR upper(m.title) LIKE '%DELIVERED%'
              )
        ) THEN 'delivered'
        WHEN EXISTS (
            SELECT 1 FROM public.milestones m
            WHERE m.shipment_id = s.id
              AND m.status = 'completed'
              AND (
                  upper(m.milestone_code) LIKE '%ARRIV%'
                  OR upper(m.milestone_code) LIKE '%DISCHARG%'
                  OR upper(m.milestone_code) LIKE '%LANDED%'
                  OR upper(m.title) LIKE '%ARRIVED%'
                  OR upper(m.title) LIKE '%LANDED%'
              )
        ) THEN 'arrived'
        WHEN s.eta IS NOT NULL AND s.eta < now() THEN 'delayed'
        WHEN EXISTS (
            SELECT 1 FROM public.milestones m
            WHERE m.shipment_id = s.id
              AND m.status = 'delayed'
        ) THEN 'delayed'
        WHEN EXISTS (
            SELECT 1 FROM public.milestones m
            WHERE m.shipment_id = s.id
              AND m.status = 'completed'
              AND (
                  upper(m.milestone_code) LIKE '%DEPART%'
                  OR upper(m.milestone_code) LIKE '%SAIL%'
                  OR upper(m.milestone_code) LIKE '%TAKEOFF%'
                  OR upper(m.milestone_code) LIKE '%FLIGHT%'
                  OR upper(m.title) LIKE '%DEPARTED%'
                  OR upper(m.title) LIKE '%SAILED%'
                  OR upper(m.title) LIKE '%TAKE OFF%'
              )
        ) THEN 'in_transit'
        WHEN EXISTS (
            SELECT 1 FROM public.milestones m
            WHERE m.shipment_id = s.id
              AND m.status = 'completed'
              AND (
                  upper(m.milestone_code) LIKE '%RECEIVED%'
                  OR upper(m.milestone_code) LIKE '%GATE_IN%'
                  OR upper(m.milestone_code) LIKE '%ACCEPTED%'
                  OR upper(m.milestone_code) LIKE '%PICKUP%'
                  OR upper(m.title) LIKE '%RECEIVED%'
                  OR upper(m.title) LIKE '%ACCEPTED%'
              )
        ) THEN 'received'
        ELSE 'pending'
    END AS calculated_status
        FROM public.shipments s
        WHERE s.mode IN ('sea', 'air')
    )
    UPDATE public.shipments s
    SET
        tracking_status = c.calculated_status,
        last_tracking_update = now()
    FROM calculated c
    WHERE s.id = c.id
      AND s.tracking_status IS DISTINCT FROM c.calculated_status;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_shipment_tracking_statuses()
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.refresh_shipment_tracking_statuses()
TO authenticated;

COMMENT ON FUNCTION public.refresh_shipment_tracking_statuses() IS
'Refreshes Sea and Air shipment statuses from milestone history and ETA.';
