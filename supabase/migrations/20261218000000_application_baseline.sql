--
-- PostgreSQL database dump
--



-- Dumped from database version 17.12
-- Dumped by pg_dump version 19.0

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--




--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--




--
-- Name: accept_quotation(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.accept_quotation(p_quotation_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_user_id uuid;
    v_role text;
    v_quotation record;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT p.role
    INTO v_role
    FROM public.profiles p
    WHERE p.id = v_user_id
      AND p.is_active = true;

    IF v_role IS NULL OR v_role NOT IN (
        'admin',
        'management',
        'operations_manager',
        'department_head',
        'operations_employee'
    ) THEN
        RAISE EXCEPTION 'You are not authorized to record quotation acceptance.';
    END IF;

    SELECT q.id, q.quotation_number, q.status
    INTO v_quotation
    FROM public.quotations q
    WHERE q.id = p_quotation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Quotation not found.';
    END IF;

    IF v_quotation.status <> 'sent' THEN
        RAISE EXCEPTION 'Only sent quotations can be accepted.';
    END IF;

    UPDATE public.quotations
    SET
        status = 'accepted',
        accepted_at = now(),
        updated_at = now()
    WHERE id = p_quotation_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'quotation',
        p_quotation_id,
        'accepted',
        jsonb_build_object('status', 'sent'),
        jsonb_build_object(
            'status', 'accepted',
            'accepted_at', now()
        ),
        v_user_id,
        now(),
        jsonb_build_object(
            'quotation_number', v_quotation.quotation_number
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'quotation_id', p_quotation_id,
        'quotation_number', v_quotation.quotation_number,
        'status', 'accepted'
    );
END;
$$;


--
-- Name: approve_and_issue_invoice(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.approve_and_issue_invoice(p_invoice_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_invoice public.invoices%ROWTYPE;
    v_role text;
BEGIN
    SELECT p.role
    INTO v_role
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = true;

    IF v_role IS NULL OR v_role NOT IN (
        'admin',
        'management',
        'accounts_employee'
    ) THEN
        RAISE EXCEPTION 'You are not authorized to approve invoices.';
    END IF;

    SELECT *
    INTO v_invoice
    FROM public.invoices
    WHERE id = p_invoice_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invoice not found.';
    END IF;

    IF v_invoice.status <> 'pending_approval' THEN
        RAISE EXCEPTION 'Only invoices pending approval can be issued.';
    END IF;

    IF v_invoice.created_by = auth.uid() THEN
        RAISE EXCEPTION 'You cannot approve an invoice you created.';
    END IF;

    UPDATE public.invoices
    SET status = 'issued',
        updated_at = now()
    WHERE id = p_invoice_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'invoice',
        p_invoice_id,
        'invoice_approved_and_issued',
        jsonb_build_object('status', 'pending_approval'),
        jsonb_build_object('status', 'issued'),
        auth.uid(),
        now(),
        '{}'::jsonb
    );

    RETURN jsonb_build_object(
        'success', true,
        'invoice_id', p_invoice_id,
        'status', 'issued'
    );
END;
$$;


--
-- Name: approve_quotation(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.approve_quotation(p_quotation_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_user_id uuid;
    v_role text;
    v_quotation record;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT p.role
    INTO v_role
    FROM public.profiles p
    WHERE p.id = v_user_id
      AND p.is_active = true;

    IF v_role IS NULL OR v_role NOT IN (
        'admin',
        'management',
        'accounts_employee'
    ) THEN
        RAISE EXCEPTION 'You are not authorized to approve quotations.';
    END IF;

    SELECT q.id, q.quotation_number, q.status, q.created_by
    INTO v_quotation
    FROM public.quotations q
    WHERE q.id = p_quotation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Quotation not found.';
    END IF;

    IF v_quotation.status <> 'pending_approval' THEN
        RAISE EXCEPTION 'Only quotations pending approval can be approved.';
    END IF;

    IF v_quotation.created_by = v_user_id THEN
        RAISE EXCEPTION 'You cannot approve your own quotation.';
    END IF;

    UPDATE public.quotations
    SET
        status = 'approved',
        approved_by = v_user_id,
        approved_at = now(),
        updated_at = now()
    WHERE id = p_quotation_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'quotation',
        p_quotation_id,
        'approved',
        jsonb_build_object('status', 'pending_approval'),
        jsonb_build_object(
            'status', 'approved',
            'approved_by', v_user_id,
            'approved_at', now()
        ),
        v_user_id,
        now(),
        jsonb_build_object(
            'quotation_number', v_quotation.quotation_number,
            'approved_by_role', v_role
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'quotation_id', p_quotation_id,
        'quotation_number', v_quotation.quotation_number,
        'status', 'approved'
    );
END;
$$;


--
-- Name: close_job_financially(uuid, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.close_job_financially(p_job_id uuid, p_no_financial_activity_exception boolean DEFAULT false, p_exception_reason text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_actor uuid;
    v_role text;
    v_job public.jobs%ROWTYPE;
    v_invoice_count integer;
    v_expense_count integer;
    v_old_status text;
    v_exception_used boolean := false;
BEGIN
    v_actor := auth.uid();

    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT p.role
    INTO v_role
    FROM public.profiles p
    WHERE p.id = v_actor
      AND p.is_active = true;

    IF v_role IS NULL OR v_role NOT IN (
        'admin',
        'accounts_employee'
    ) THEN
        RAISE EXCEPTION 'You are not authorized to close jobs financially.';
    END IF;

    SELECT *
    INTO v_job
    FROM public.jobs
    WHERE id = p_job_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Job not found.';
    END IF;

    v_old_status := v_job.status;

    IF v_old_status NOT IN (
        'operationally_completed',
        'awaiting_financial_reconciliation'
    ) THEN
        RAISE EXCEPTION
            'Job must be operationally completed before financial closure. Current status: %',
            v_old_status;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.workflow_instances wi
        WHERE wi.job_id = p_job_id
          AND wi.status = 'active'
    ) THEN
        RAISE EXCEPTION 'An active workflow still exists for this job.';
    END IF;

    SELECT COUNT(*)
    INTO v_invoice_count
    FROM public.invoices
    WHERE job_id = p_job_id;

    SELECT COUNT(*)
    INTO v_expense_count
    FROM public.expenses
    WHERE job_id = p_job_id;

    IF v_invoice_count = 0 AND v_expense_count = 0 THEN

        IF v_role <> 'admin'
           OR p_no_financial_activity_exception IS NOT TRUE
           OR NULLIF(BTRIM(p_exception_reason), '') IS NULL THEN
            RAISE EXCEPTION
                'No financial records exist. An admin must provide an explicit exception reason.';
        END IF;

        v_exception_used := true;

    ELSE

        IF p_no_financial_activity_exception IS TRUE THEN
            RAISE EXCEPTION
                'The no-financial-activity exception cannot be used when financial records exist.';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.invoices i
            WHERE i.job_id = p_job_id
              AND i.status <> 'cancelled'
              AND (
                  i.status <> 'paid'
                  OR i.amount_paid <> i.total_amount
                  OR i.amount_paid <> COALESCE(
                      (
                          SELECT SUM(pay.amount)
                          FROM public.payments pay
                          WHERE pay.invoice_id = i.id
                      ),
                      0
                  )
              )
        ) THEN
            RAISE EXCEPTION
                'Financial closure blocked: an invoice is unpaid or its payment ledger does not reconcile.';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.expenses e
            WHERE e.job_id = p_job_id
              AND e.status NOT IN ('paid', 'rejected')
        ) THEN
            RAISE EXCEPTION
                'Financial closure blocked: an expense is pending or approved but not paid.';
        END IF;

    END IF;

    UPDATE public.jobs
    SET
        status = 'financially_closed',
        financially_closed_at = now(),
        updated_at = now()
    WHERE id = p_job_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'job',
        p_job_id,
        'financially_closed',
        jsonb_build_object(
            'status', v_old_status
        ),
        jsonb_build_object(
            'status', 'financially_closed',
            'financial_activity_exception', v_exception_used,
            'exception_reason', CASE
                WHEN v_exception_used THEN BTRIM(p_exception_reason)
                ELSE NULL
            END
        ),
        v_actor,
        now(),
        jsonb_build_object(
            'source', 'authorized_financial_closure',
            'invoice_count', v_invoice_count,
            'expense_count', v_expense_count
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'job_id', p_job_id,
        'status', 'financially_closed',
        'invoice_count', v_invoice_count,
        'expense_count', v_expense_count,
        'exception_used', v_exception_used
    );
END;
$$;


--
-- Name: complete_job_operationally(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.complete_job_operationally(p_job_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_user_id uuid;
    v_user_role text;
    v_job record;
    v_workflow_id uuid;
    v_workflow_status text;
    v_task_count integer;
    v_incomplete_mandatory_count integer;
    v_active_workflows integer;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT role
    INTO v_user_role
    FROM public.profiles
    WHERE id = v_user_id
      AND is_active = true;

    IF NOT FOUND OR v_user_role NOT IN (
        'admin',
        'management',
        'operations_manager',
        'department_head'
    ) THEN
        RAISE EXCEPTION 'You are not authorized to complete jobs operationally.';
    END IF;

    SELECT id, job_number, status
    INTO v_job
    FROM public.jobs
    WHERE id = p_job_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Job not found.';
    END IF;

    IF v_job.status NOT IN (
        'confirmed',
        'in_progress',
        'delivered'
    ) THEN
        RAISE EXCEPTION
            'Job cannot be completed operationally from status: %',
            v_job.status;
    END IF;

    -- Reject completion if any workflow is still active.
    SELECT COUNT(*)
    INTO v_active_workflows
    FROM public.workflow_instances
    WHERE job_id = p_job_id
      AND status = 'active';

    IF v_active_workflows > 0 THEN
        RAISE EXCEPTION
            'Cannot complete job: % active workflow instance(s) remain.',
            v_active_workflows;
    END IF;

    -- Get latest workflow instance.
    SELECT id, status
    INTO v_workflow_id, v_workflow_status
    FROM public.workflow_instances
    WHERE job_id = p_job_id
    ORDER BY started_at DESC, created_at DESC
    LIMIT 1;

    IF NOT FOUND OR v_workflow_status <> 'completed' THEN
        RAISE EXCEPTION 'The latest workflow must be completed first.';
    END IF;

    SELECT
        COUNT(*),
        COUNT(*) FILTER (
            WHERE is_mandatory = true
              AND status NOT IN ('completed', 'waived')
        )
    INTO
        v_task_count,
        v_incomplete_mandatory_count
    FROM public.workflow_tasks
    WHERE workflow_instance_id = v_workflow_id;

    IF v_task_count = 0 THEN
        RAISE EXCEPTION 'Workflow contains no tasks.';
    END IF;

    IF v_incomplete_mandatory_count > 0 THEN
        RAISE EXCEPTION
            'Cannot complete job: % mandatory workflow tasks remain incomplete.',
            v_incomplete_mandatory_count;
    END IF;

    UPDATE public.jobs
    SET
        status = 'operationally_completed',
        operationally_completed_at = pg_catalog.now(),
        updated_at = pg_catalog.now()
    WHERE id = p_job_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'job',
        p_job_id,
        'operationally_completed',
        pg_catalog.jsonb_build_object('status', v_job.status),
        pg_catalog.jsonb_build_object(
            'status', 'operationally_completed',
            'operationally_completed_at', pg_catalog.now()
        ),
        v_user_id,
        pg_catalog.now(),
        pg_catalog.jsonb_build_object(
            'workflow_instance_id', v_workflow_id,
            'completed_by_role', v_user_role
        )
    );

    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'job_id', p_job_id,
        'job_number', v_job.job_number,
        'previous_status', v_job.status,
        'new_status', 'operationally_completed'
    );
END;
$$;


--
-- Name: create_job_invoice(text, uuid, uuid, text, text, numeric, numeric, date, date, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_job_invoice(p_invoice_number text, p_job_id uuid, p_customer_id uuid, p_invoice_type text, p_currency text, p_subtotal numeric, p_tax_amount numeric, p_invoice_date date, p_due_date date DEFAULT NULL::date, p_notes text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE
    v_user_id uuid;
    v_role text;
    v_invoice_id uuid;
    v_total numeric;
BEGIN
    v_user_id := auth.uid();

    SELECT p.role
    INTO v_role
    FROM public.profiles p
    WHERE p.id = v_user_id
      AND p.is_active = true;

    IF v_user_id IS NULL
       OR v_role IS NULL
       OR v_role NOT IN ('admin', 'accounts_employee') THEN
        RAISE EXCEPTION 'Not authorized to create invoices.';
    END IF;

    IF p_invoice_number IS NULL
       OR length(trim(p_invoice_number)) = 0 THEN
        RAISE EXCEPTION 'Invoice number is required.';
    END IF;

    IF p_job_id IS NULL OR p_customer_id IS NULL THEN
        RAISE EXCEPTION 'Job and customer are required.';
    END IF;

    IF p_invoice_type NOT IN ('sales', 'purchase') THEN
        RAISE EXCEPTION 'Invalid invoice type.';
    END IF;

    IF p_currency IS NULL
       OR p_currency !~ '^[A-Z]{3}$' THEN
        RAISE EXCEPTION 'Currency must be a valid three-letter uppercase code.';
    END IF;

    IF p_subtotal IS NULL OR p_subtotal < 0
       OR p_tax_amount IS NULL OR p_tax_amount < 0 THEN
        RAISE EXCEPTION 'Subtotal and tax cannot be negative.';
    END IF;

    IF p_invoice_date IS NULL THEN
        RAISE EXCEPTION 'Invoice date is required.';
    END IF;

    IF p_due_date IS NOT NULL
       AND p_due_date < p_invoice_date THEN
        RAISE EXCEPTION 'Due date cannot be earlier than invoice date.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.jobs j
        WHERE j.id = p_job_id
          AND j.customer_id = p_customer_id
    ) THEN
        RAISE EXCEPTION 'Selected customer does not belong to this job.';
    END IF;

    v_total := p_subtotal + p_tax_amount;

    INSERT INTO public.invoices (
        invoice_number,
        job_id,
        customer_id,
        invoice_type,
        status,
        currency,
        subtotal,
        tax_amount,
        total_amount,
        amount_paid,
        invoice_date,
        due_date,
        notes,
        created_by
    )
    VALUES (
        trim(p_invoice_number),
        p_job_id,
        p_customer_id,
        p_invoice_type,
        'draft',
        p_currency,
        p_subtotal,
        p_tax_amount,
        v_total,
        0,
        p_invoice_date,
        p_due_date,
        NULLIF(trim(COALESCE(p_notes, '')), ''),
        v_user_id
    )
    RETURNING id INTO v_invoice_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'invoice',
        v_invoice_id,
        'invoice_created',
        jsonb_build_object(
            'invoice_number', trim(p_invoice_number),
            'job_id', p_job_id,
            'customer_id', p_customer_id,
            'invoice_type', p_invoice_type,
            'currency', p_currency,
            'subtotal', p_subtotal,
            'tax_amount', p_tax_amount,
            'total_amount', v_total,
            'status', 'draft'
        ),
        v_user_id,
        now(),
        jsonb_build_object('source', 'create_job_invoice')
    );

    RETURN jsonb_build_object(
        'success', true,
        'invoice_id', v_invoice_id,
        'invoice_number', trim(p_invoice_number),
        'total_amount', v_total,
        'status', 'draft'
    );
END;
$_$;


--
-- Name: create_quotation(text, uuid, jsonb, text, date, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_quotation(p_quotation_number text, p_customer_id uuid, p_items jsonb, p_currency text DEFAULT 'INR'::text, p_valid_until date DEFAULT NULL::date, p_terms text DEFAULT NULL::text, p_job_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE
    v_user_id uuid;
    v_role text;
    v_quotation_id uuid;
    v_subtotal numeric(14,2) := 0;
    v_tax_amount numeric(14,2) := 0;
    v_total_amount numeric(14,2) := 0;
    v_line_subtotal numeric(14,2);
    v_line_tax numeric(14,2);
    v_line_total numeric(14,2);
    v_item record;
    v_item_count integer := 0;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT p.role
    INTO v_role
    FROM public.profiles p
    WHERE p.id = v_user_id
      AND p.is_active = true;

    IF v_role IS NULL OR v_role NOT IN (
        'admin',
        'management',
        'operations_manager',
        'department_head',
        'operations_employee'
    ) THEN
        RAISE EXCEPTION 'You are not authorized to create quotations.';
    END IF;

    IF p_quotation_number IS NULL
       OR length(trim(p_quotation_number)) = 0 THEN
        RAISE EXCEPTION 'Quotation number is required.';
    END IF;

    IF p_currency IS NULL
       OR p_currency !~ '^[A-Z]{3}$' THEN
        RAISE EXCEPTION 'Invalid currency code.';
    END IF;

    IF p_items IS NULL
       OR jsonb_typeof(p_items) <> 'array'
       OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'At least one quotation item is required.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.customers c
        WHERE c.id = p_customer_id
          AND c.is_active = true
    ) THEN
        RAISE EXCEPTION 'Customer does not exist or is inactive.';
    END IF;

    IF p_job_id IS NOT NULL AND NOT EXISTS (
        SELECT 1
        FROM public.jobs j
        WHERE j.id = p_job_id
          AND j.customer_id = p_customer_id
    ) THEN
        RAISE EXCEPTION 'The selected job does not belong to this customer.';
    END IF;

    FOR v_item IN
        SELECT *
        FROM jsonb_to_recordset(p_items)
        AS x(
            description text,
            quantity numeric,
            unit_price numeric,
            tax_rate numeric
        )
    LOOP
        v_item_count := v_item_count + 1;

        IF v_item.description IS NULL
           OR length(trim(v_item.description)) = 0 THEN
            RAISE EXCEPTION 'Every item needs a description.';
        END IF;

        IF v_item.quantity IS NULL
           OR v_item.quantity <= 0 THEN
            RAISE EXCEPTION 'Item quantity must be greater than zero.';
        END IF;

        IF v_item.unit_price IS NULL
           OR v_item.unit_price < 0 THEN
            RAISE EXCEPTION 'Unit price cannot be negative.';
        END IF;

        IF v_item.tax_rate IS NULL
           OR v_item.tax_rate < 0
           OR v_item.tax_rate > 100 THEN
            RAISE EXCEPTION 'Tax rate must be between 0 and 100.';
        END IF;

        v_line_subtotal :=
            round(v_item.quantity * v_item.unit_price, 2);

        v_line_tax :=
            round(v_line_subtotal * v_item.tax_rate / 100, 2);

        v_line_total := v_line_subtotal + v_line_tax;

        v_subtotal := v_subtotal + v_line_subtotal;
        v_tax_amount := v_tax_amount + v_line_tax;
        v_total_amount := v_total_amount + v_line_total;
    END LOOP;

    INSERT INTO public.quotations (
        quotation_number,
        customer_id,
        job_id,
        status,
        currency,
        subtotal,
        tax_amount,
        total_amount,
        valid_until,
        terms,
        created_by
    )
    VALUES (
        trim(p_quotation_number),
        p_customer_id,
        p_job_id,
        'draft',
        p_currency,
        v_subtotal,
        v_tax_amount,
        v_total_amount,
        p_valid_until,
        p_terms,
        v_user_id
    )
    RETURNING id INTO v_quotation_id;

    FOR v_item IN
        SELECT *
        FROM jsonb_to_recordset(p_items)
        AS x(
            description text,
            quantity numeric,
            unit_price numeric,
            tax_rate numeric
        )
    LOOP
        v_line_subtotal :=
            round(v_item.quantity * v_item.unit_price, 2);

        v_line_tax :=
            round(v_line_subtotal * v_item.tax_rate / 100, 2);

        v_line_total := v_line_subtotal + v_line_tax;

        INSERT INTO public.quotation_items (
            quotation_id,
            description,
            quantity,
            unit_price,
            tax_rate,
            line_total
        )
        VALUES (
            v_quotation_id,
            trim(v_item.description),
            v_item.quantity,
            v_item.unit_price,
            v_item.tax_rate,
            v_line_total
        );
    END LOOP;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'quotation',
        v_quotation_id,
        'created',
        NULL,
        jsonb_build_object(
            'quotation_number', trim(p_quotation_number),
            'status', 'draft',
            'subtotal', v_subtotal,
            'tax_amount', v_tax_amount,
            'total_amount', v_total_amount,
            'currency', p_currency
        ),
        v_user_id,
        now(),
        jsonb_build_object(
            'customer_id', p_customer_id,
            'item_count', v_item_count,
            'created_by_role', v_role
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'quotation_id', v_quotation_id,
        'quotation_number', trim(p_quotation_number),
        'subtotal', v_subtotal,
        'tax_amount', v_tax_amount,
        'total_amount', v_total_amount,
        'currency', p_currency,
        'status', 'draft'
    );
END;
$_$;


--
-- Name: current_user_role(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.current_user_role() RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
    SELECT p.role
    FROM public.profiles AS p
    WHERE p.id = (SELECT auth.uid())
      AND p.is_active = true
    LIMIT 1;
$$;


--
-- Name: get_finance_dashboard_summary(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_finance_dashboard_summary() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_role text;
    v_result jsonb;
BEGIN
    SELECT p.role
    INTO v_role
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = true;

    IF v_role IS NULL OR v_role NOT IN (
        'admin',
        'management',
        'operations_manager',
        'department_head',
        'accounts_employee'
    ) THEN
        RAISE EXCEPTION 'Not authorized to view financial summaries.';
    END IF;

    SELECT jsonb_build_object(
        'invoice_count',
        (SELECT COUNT(*) FROM public.invoices),

        'expense_count',
        (SELECT COUNT(*) FROM public.expenses),

        'pending_expense_count',
        (
            SELECT COUNT(*)
            FROM public.expenses
            WHERE status = 'pending'
        ),

        'payment_count',
        (SELECT COUNT(*) FROM public.payments),

        'outstanding_by_currency',
        COALESCE(
            (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'currency', currency,
                        'amount', outstanding
                    )
                )
                FROM (
                    SELECT
                        currency,
                        SUM(total_amount - amount_paid) AS outstanding
                    FROM public.invoices
                    WHERE status <> 'cancelled'
                    GROUP BY currency
                ) balances
            ),
            '[]'::jsonb
        )
    )
    INTO v_result;

    RETURN v_result;
END;
$$;


--
-- Name: guard_financial_job_closure(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_financial_job_closure() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN
    IF current_user <> 'postgres' THEN

        IF TG_OP = 'INSERT'
           AND NEW.status = 'financially_closed' THEN

            RAISE EXCEPTION
                'New jobs cannot be created as financially closed.';

        ELSIF TG_OP = 'UPDATE'
          AND NEW.status IS DISTINCT FROM OLD.status
          AND (
              NEW.status = 'financially_closed'
              OR OLD.status = 'financially_closed'
          ) THEN

            RAISE EXCEPTION
                'Financial closure and reopening must use an authorized process.';

        END IF;

    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: guard_operational_job_completion(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_operational_job_completion() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN
    IF current_user <> 'postgres' THEN

        IF TG_OP = 'INSERT'
           AND NEW.status IN (
               'operationally_completed',
               'awaiting_financial_reconciliation'
           ) THEN

            RAISE EXCEPTION
                'Operational completion must use an authorized process.';

        ELSIF TG_OP = 'UPDATE'
          AND NEW.status IS DISTINCT FROM OLD.status
          AND (
              NEW.status IN (
                  'operationally_completed',
                  'awaiting_financial_reconciliation'
              )
              OR OLD.status IN (
                  'operationally_completed',
                  'awaiting_financial_reconciliation'
              )
          ) THEN

            RAISE EXCEPTION
                'Operational completion and reopening must use an authorized process.';

        END IF;

    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    INSERT INTO public.profiles (
        id,
        full_name,
        email,
        role
    )
    VALUES (
        NEW.id,
        COALESCE(
            NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''),
            NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
            'New Employee'
        ),
        NEW.email,
        'operations_employee'
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;


--
-- Name: is_active_employee(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_active_employee() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles AS p
        WHERE p.id = (SELECT auth.uid())
          AND p.is_active = true
    );
$$;


--
-- Name: mark_quotation_sent(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.mark_quotation_sent(p_quotation_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_user_id uuid;
    v_role text;
    v_quotation record;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT p.role
    INTO v_role
    FROM public.profiles p
    WHERE p.id = v_user_id
      AND p.is_active = true;

    IF v_role IS NULL OR v_role NOT IN (
        'admin',
        'management',
        'operations_manager',
        'department_head',
        'operations_employee'
    ) THEN
        RAISE EXCEPTION 'You are not authorized to send quotations.';
    END IF;

    SELECT q.id, q.quotation_number, q.status
    INTO v_quotation
    FROM public.quotations q
    WHERE q.id = p_quotation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Quotation not found.';
    END IF;

    IF v_quotation.status <> 'approved' THEN
        RAISE EXCEPTION 'Only approved quotations can be sent.';
    END IF;

    UPDATE public.quotations
    SET
        status = 'sent',
        sent_at = now(),
        updated_at = now()
    WHERE id = p_quotation_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'quotation',
        p_quotation_id,
        'sent',
        jsonb_build_object('status', 'approved'),
        jsonb_build_object(
            'status', 'sent',
            'sent_at', now()
        ),
        v_user_id,
        now(),
        jsonb_build_object(
            'quotation_number', v_quotation.quotation_number
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'quotation_id', p_quotation_id,
        'quotation_number', v_quotation.quotation_number,
        'status', 'sent'
    );
END;
$$;


--
-- Name: record_invoice_payment(uuid, numeric, text, date, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_invoice_payment(p_invoice_id uuid, p_amount numeric, p_currency text, p_payment_date date, p_payment_reference text DEFAULT NULL::text, p_payment_method text DEFAULT NULL::text, p_notes text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_invoice public.invoices%ROWTYPE;
    v_role text;
    v_payment_id uuid;
    v_new_paid numeric;
    v_new_status text;
BEGIN
    -- Verify the signed-in employee
    IF (SELECT auth.uid()) IS NULL
       OR NOT public.is_active_employee() THEN
        RAISE EXCEPTION 'Active employee authentication required.';
    END IF;

    v_role := public.current_user_role();

    IF v_role NOT IN ('admin', 'accounts_employee') THEN
        RAISE EXCEPTION 'You are not authorized to record payments.';
    END IF;

    -- Validate input
    IF p_invoice_id IS NULL
       OR p_amount IS NULL
       OR p_amount <= 0
       OR p_currency IS NULL
       OR p_payment_date IS NULL THEN
        RAISE EXCEPTION 'Invalid payment details.';
    END IF;

    -- Lock invoice to prevent concurrent overpayment
    SELECT *
    INTO v_invoice
    FROM public.invoices
    WHERE id = p_invoice_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invoice not found.';
    END IF;

    -- Only issued, partially paid or overdue invoices accept payments
    IF v_invoice.status NOT IN (
        'issued',
        'partially_paid',
        'overdue'
    ) THEN
        RAISE EXCEPTION 'This invoice cannot accept payments in its current status.';
    END IF;

    -- Currency must match
    IF upper(trim(p_currency)) <> upper(trim(v_invoice.currency)) THEN
        RAISE EXCEPTION 'Payment currency does not match invoice currency.';
    END IF;

    -- Calculate outstanding balance
    IF p_amount > (v_invoice.total_amount - v_invoice.amount_paid) THEN
        RAISE EXCEPTION 'Payment exceeds the outstanding invoice balance.';
    END IF;

    v_new_paid := v_invoice.amount_paid + p_amount;

    IF v_new_paid = v_invoice.total_amount THEN
        v_new_status := 'paid';
    ELSE
        v_new_status := 'partially_paid';
    END IF;

    -- Record payment
    INSERT INTO public.payments (
        invoice_id,
        payment_reference,
        amount,
        currency,
        payment_date,
        payment_method,
        notes,
        recorded_by
    )
    VALUES (
        p_invoice_id,
        p_payment_reference,
        p_amount,
        v_invoice.currency,
        p_payment_date,
        p_payment_method,
        p_notes,
        (SELECT auth.uid())
    )
    RETURNING id INTO v_payment_id;

    -- Update invoice balance
    UPDATE public.invoices
    SET
        amount_paid = v_new_paid,
        status = v_new_status,
        updated_at = now()
    WHERE id = p_invoice_id;

    -- Record audit history
    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'payment',
        v_payment_id,
        'payment_recorded',
        jsonb_build_object(
            'invoice_amount_paid', v_invoice.amount_paid,
            'invoice_status', v_invoice.status
        ),
        jsonb_build_object(
            'invoice_id', p_invoice_id,
            'payment_amount', p_amount,
            'currency', v_invoice.currency,
            'invoice_amount_paid', v_new_paid,
            'invoice_status', v_new_status
        ),
        (SELECT auth.uid()),
        now(),
        jsonb_build_object(
            'source', 'record_invoice_payment'
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'payment_id', v_payment_id,
        'invoice_id', p_invoice_id,
        'amount_paid', v_new_paid,
        'invoice_status', v_new_status
    );
END;
$$;


--
-- Name: record_job_communication(uuid, uuid, uuid, text, text, text, text, text, timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_job_communication(p_job_id uuid, p_customer_id uuid, p_partner_id uuid, p_channel text, p_direction text, p_subject text, p_message_summary text, p_external_reference text, p_sent_at timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_user_id uuid;
  v_role text;
  v_job_customer_id uuid;
  v_communication_id uuid;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT role
  INTO v_role
  FROM public.profiles
  WHERE id = v_user_id
    AND is_active = true;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Active employee profile required';
  END IF;

  IF p_channel NOT IN ('email', 'whatsapp', 'phone', 'internal') THEN
    RAISE EXCEPTION 'Invalid communication channel';
  END IF;

  IF p_direction NOT IN ('inbound', 'outbound', 'internal') THEN
    RAISE EXCEPTION 'Invalid communication direction';
  END IF;

  IF p_job_id IS NULL
     AND p_customer_id IS NULL
     AND p_partner_id IS NULL THEN
    RAISE EXCEPTION 'Link communication to a job, customer or partner';
  END IF;

  IF p_message_summary IS NULL
     OR length(btrim(p_message_summary)) = 0
     OR length(p_message_summary) > 5000 THEN
    RAISE EXCEPTION 'Message summary is required and must be at most 5000 characters';
  END IF;

  IF p_subject IS NOT NULL AND length(p_subject) > 500 THEN
    RAISE EXCEPTION 'Subject cannot exceed 500 characters';
  END IF;

  IF p_external_reference IS NOT NULL
     AND length(p_external_reference) > 255 THEN
    RAISE EXCEPTION 'External reference cannot exceed 255 characters';
  END IF;

  IF p_job_id IS NOT NULL THEN
    SELECT customer_id
    INTO v_job_customer_id
    FROM public.jobs
    WHERE id = p_job_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Job not found';
    END IF;

    IF p_customer_id IS NOT NULL
       AND v_job_customer_id IS NOT NULL
       AND p_customer_id <> v_job_customer_id THEN
      RAISE EXCEPTION 'Customer does not match the selected job';
    END IF;

    IF p_customer_id IS NULL THEN
      p_customer_id := v_job_customer_id;
    END IF;
  END IF;

  IF p_customer_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.customers
       WHERE id = p_customer_id
     ) THEN
    RAISE EXCEPTION 'Customer not found';
  END IF;

  IF p_partner_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.business_partners
       WHERE id = p_partner_id
     ) THEN
    RAISE EXCEPTION 'Business partner not found';
  END IF;

  INSERT INTO public.communications (
    job_id,
    customer_id,
    partner_id,
    channel,
    direction,
    subject,
    message_summary,
    external_reference,
    sent_by,
    sent_at
  )
  VALUES (
    p_job_id,
    p_customer_id,
    p_partner_id,
    p_channel,
    p_direction,
    NULLIF(btrim(p_subject), ''),
    btrim(p_message_summary),
    NULLIF(btrim(p_external_reference), ''),
    v_user_id,
    COALESCE(p_sent_at, now())
  )
  RETURNING id INTO v_communication_id;

  INSERT INTO public.audit_logs (
    entity_type,
    entity_id,
    action,
    old_values,
    new_values,
    performed_by,
    metadata
  )
  VALUES (
    'communication',
    v_communication_id,
    'communication_recorded',
    NULL,
    jsonb_build_object(
      'job_id', p_job_id,
      'customer_id', p_customer_id,
      'partner_id', p_partner_id,
      'channel', p_channel,
      'direction', p_direction,
      'subject', p_subject
    ),
    v_user_id,
    jsonb_build_object('source', 'record_job_communication')
  );

  RETURN jsonb_build_object(
    'success', true,
    'communication_id', v_communication_id,
    'message', 'Communication recorded successfully'
  );
END;
$$;


--
-- Name: register_job_document(uuid, uuid, text, text, text, text, bigint, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_job_document(p_job_id uuid, p_shipment_id uuid, p_document_type text, p_document_name text, p_storage_path text, p_mime_type text, p_file_size bigint, p_notes text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_user_id uuid;
    v_document_id uuid;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = v_user_id
          AND p.is_active = true
    ) THEN
        RAISE EXCEPTION 'Active employee account required';
    END IF;

    IF p_document_type IS NULL
       OR length(trim(p_document_type)) = 0
       OR length(p_document_type) > 100 THEN
        RAISE EXCEPTION 'Invalid document type';
    END IF;

    IF p_document_name IS NULL
       OR length(trim(p_document_name)) = 0
       OR length(p_document_name) > 255 THEN
        RAISE EXCEPTION 'Invalid document name';
    END IF;

    IF p_storage_path IS NULL
       OR split_part(p_storage_path, '/', 1) <> v_user_id::text
       OR split_part(p_storage_path, '/', 2) <> p_job_id::text
       OR position('..' in p_storage_path) > 0 THEN
        RAISE EXCEPTION 'Invalid document storage path';
    END IF;

    IF p_file_size IS NOT NULL AND p_file_size < 0 THEN
        RAISE EXCEPTION 'Invalid file size';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.jobs j
        WHERE j.id = p_job_id
    ) THEN
        RAISE EXCEPTION 'Job not found';
    END IF;

    IF p_shipment_id IS NOT NULL AND NOT EXISTS (
        SELECT 1
        FROM public.shipments s
        WHERE s.id = p_shipment_id
          AND s.job_id = p_job_id
    ) THEN
        RAISE EXCEPTION 'Shipment does not belong to this job';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM storage.objects o
        WHERE o.bucket_id = 'job-documents'
          AND o.name = p_storage_path
    ) THEN
        RAISE EXCEPTION 'Uploaded storage file not found';
    END IF;

    INSERT INTO public.documents (
        job_id,
        shipment_id,
        document_type,
        document_name,
        storage_path,
        mime_type,
        file_size,
        verification_status,
        uploaded_by,
        notes
    )
    VALUES (
        p_job_id,
        p_shipment_id,
        trim(p_document_type),
        trim(p_document_name),
        p_storage_path,
        p_mime_type,
        p_file_size,
        'pending',
        v_user_id,
        p_notes
    )
    RETURNING id INTO v_document_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        new_values,
        performed_by,
        metadata
    )
    VALUES (
        'document',
        v_document_id,
        'document_uploaded',
        jsonb_build_object(
            'job_id', p_job_id,
            'document_type', p_document_type,
            'document_name', p_document_name,
            'verification_status', 'pending'
        ),
        v_user_id,
        jsonb_build_object(
            'storage_path', p_storage_path
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'document_id', v_document_id,
        'verification_status', 'pending'
    );
END;
$$;


--
-- Name: review_job_document(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.review_job_document(p_document_id uuid, p_decision text, p_reason text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_user_id uuid;
    v_role text;
    v_document record;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT p.role
    INTO v_role
    FROM public.profiles p
    WHERE p.id = v_user_id
      AND p.is_active = true;

    IF v_role IS NULL THEN
        RAISE EXCEPTION 'Active employee account required';
    END IF;

    IF v_role NOT IN (
        'admin',
        'management',
        'operations_manager',
        'department_head'
    ) THEN
        RAISE EXCEPTION 'You are not authorized to review documents';
    END IF;

    IF p_decision NOT IN ('verified', 'rejected') THEN
        RAISE EXCEPTION 'Invalid document review decision';
    END IF;

    IF p_decision = 'rejected'
       AND (
           p_reason IS NULL
           OR length(trim(p_reason)) = 0
       ) THEN
        RAISE EXCEPTION 'A rejection reason is required';
    END IF;

    SELECT *
    INTO v_document
    FROM public.documents
    WHERE id = p_document_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Document not found';
    END IF;

    IF v_document.verification_status <> 'pending' THEN
        RAISE EXCEPTION 'Only pending documents can be reviewed';
    END IF;

    IF v_document.uploaded_by = v_user_id THEN
        RAISE EXCEPTION 'You cannot review your own uploaded document';
    END IF;

    UPDATE public.documents
    SET
        verification_status = p_decision,
        verified_by = v_user_id,
        verified_at = pg_catalog.now(),
        notes = CASE
            WHEN p_reason IS NOT NULL THEN trim(p_reason)
            ELSE notes
        END
    WHERE id = p_document_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        metadata
    )
    VALUES (
        'document',
        p_document_id,
        'document_' || p_decision,
        jsonb_build_object(
            'verification_status', 'pending'
        ),
        jsonb_build_object(
            'verification_status', p_decision,
            'reason', p_reason
        ),
        v_user_id,
        jsonb_build_object(
            'job_id', v_document.job_id
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'document_id', p_document_id,
        'verification_status', p_decision
    );
END;
$$;


--
-- Name: review_job_expense(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.review_job_expense(p_expense_id uuid, p_decision text, p_reason text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_expense public.expenses%ROWTYPE;
    v_user_id uuid;
    v_role text;
BEGIN
    v_user_id := (SELECT auth.uid());
    v_role := public.current_user_role();

    IF v_user_id IS NULL
       OR NOT public.is_active_employee() THEN
        RAISE EXCEPTION 'Active employee authentication required.';
    END IF;

    IF v_role NOT IN (
        'admin',
        'management',
        'operations_manager',
        'department_head',
        'accounts_employee'
    ) THEN
        RAISE EXCEPTION 'You are not authorized to review expenses.';
    END IF;

    IF p_decision NOT IN ('approved', 'rejected') THEN
        RAISE EXCEPTION 'Decision must be approved or rejected.';
    END IF;

    SELECT *
    INTO v_expense
    FROM public.expenses
    WHERE id = p_expense_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Expense not found.';
    END IF;

    IF v_expense.status <> 'pending' THEN
        RAISE EXCEPTION 'Only pending expenses can be reviewed.';
    END IF;

    IF v_expense.created_by = v_user_id THEN
        RAISE EXCEPTION 'You cannot approve or reject your own expense.';
    END IF;

    IF p_decision = 'rejected'
       AND (p_reason IS NULL OR trim(p_reason) = '') THEN
        RAISE EXCEPTION 'A rejection reason is required.';
    END IF;

    UPDATE public.expenses
    SET
        status = p_decision,
        approved_by = v_user_id,
        approved_at = now(),
        updated_at = now()
    WHERE id = p_expense_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'expense',
        p_expense_id,
        'expense_' || p_decision,
        jsonb_build_object('status', 'pending'),
        jsonb_build_object(
            'status', p_decision,
            'approved_by', v_user_id
        ),
        v_user_id,
        now(),
        jsonb_build_object(
            'source', 'review_job_expense',
            'reason', p_reason
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'expense_id', p_expense_id,
        'status', p_decision
    );
END;
$$;


--
-- Name: submit_invoice_for_approval(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_invoice_for_approval(p_invoice_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_invoice public.invoices%ROWTYPE;
    v_role text;
BEGIN
    SELECT p.role
    INTO v_role
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = true;

    IF v_role IS NULL OR v_role NOT IN ('admin', 'accounts_employee') THEN
        RAISE EXCEPTION 'You are not authorized to submit invoices.';
    END IF;

    SELECT *
    INTO v_invoice
    FROM public.invoices
    WHERE id = p_invoice_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invoice not found.';
    END IF;

    IF v_invoice.created_by IS DISTINCT FROM auth.uid()
       AND v_role <> 'admin' THEN
        RAISE EXCEPTION 'Only the invoice creator or an admin can submit it.';
    END IF;

    IF v_invoice.status <> 'draft' THEN
        RAISE EXCEPTION 'Only draft invoices can be submitted.';
    END IF;

    UPDATE public.invoices
    SET status = 'pending_approval',
        updated_at = now()
    WHERE id = p_invoice_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'invoice',
        p_invoice_id,
        'invoice_submitted_for_approval',
        jsonb_build_object('status', 'draft'),
        jsonb_build_object('status', 'pending_approval'),
        auth.uid(),
        now(),
        '{}'::jsonb
    );

    RETURN jsonb_build_object(
        'success', true,
        'invoice_id', p_invoice_id,
        'status', 'pending_approval'
    );
END;
$$;


--
-- Name: submit_job_expense(uuid, text, text, numeric, text, date, uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_job_expense(p_job_id uuid, p_expense_category text, p_description text, p_amount numeric, p_currency text, p_expense_date date, p_shipment_id uuid DEFAULT NULL::uuid, p_partner_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE
    v_expense_id uuid;
    v_user_id uuid;
BEGIN
    v_user_id := (SELECT auth.uid());

    IF v_user_id IS NULL
       OR NOT public.is_active_employee() THEN
        RAISE EXCEPTION 'Active employee authentication required.';
    END IF;

    IF p_job_id IS NULL
       OR p_expense_category IS NULL
       OR trim(p_expense_category) = ''
       OR p_description IS NULL
       OR trim(p_description) = ''
       OR p_amount IS NULL
       OR p_amount <= 0
       OR p_currency IS NULL
       OR upper(trim(p_currency)) !~ '^[A-Z]{3}$'
       OR p_expense_date IS NULL THEN
        RAISE EXCEPTION 'Invalid expense details.';
    END IF;

    -- Confirm the job exists
    IF NOT EXISTS (
        SELECT 1
        FROM public.jobs
        WHERE id = p_job_id
    ) THEN
        RAISE EXCEPTION 'Job not found.';
    END IF;

    -- Ensure optional shipment belongs to the same job
    IF p_shipment_id IS NOT NULL
       AND NOT EXISTS (
           SELECT 1
           FROM public.shipments
           WHERE id = p_shipment_id
             AND job_id = p_job_id
       ) THEN
        RAISE EXCEPTION 'Shipment does not belong to this job.';
    END IF;

    INSERT INTO public.expenses (
        job_id,
        shipment_id,
        partner_id,
        expense_category,
        description,
        amount,
        currency,
        expense_date,
        status,
        created_by
    )
    VALUES (
        p_job_id,
        p_shipment_id,
        p_partner_id,
        trim(p_expense_category),
        trim(p_description),
        p_amount,
        upper(trim(p_currency)),
        p_expense_date,
        'pending',
        v_user_id
    )
    RETURNING id INTO v_expense_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'expense',
        v_expense_id,
        'expense_submitted',
        jsonb_build_object(
            'job_id', p_job_id,
            'amount', p_amount,
            'currency', upper(trim(p_currency)),
            'status', 'pending'
        ),
        v_user_id,
        now(),
        jsonb_build_object(
            'source', 'submit_job_expense'
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'expense_id', v_expense_id,
        'status', 'pending'
    );
END;
$_$;


--
-- Name: submit_quotation_for_approval(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_quotation_for_approval(p_quotation_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_user_id uuid;
    v_role text;
    v_quotation record;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT p.role
    INTO v_role
    FROM public.profiles p
    WHERE p.id = v_user_id
      AND p.is_active = true;

    IF v_role IS NULL OR v_role NOT IN (
        'admin',
        'management',
        'operations_manager',
        'department_head',
        'operations_employee'
    ) THEN
        RAISE EXCEPTION 'You are not authorized to submit quotations.';
    END IF;

    SELECT q.id, q.quotation_number, q.status, q.created_by
    INTO v_quotation
    FROM public.quotations q
    WHERE q.id = p_quotation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Quotation not found.';
    END IF;

    IF v_quotation.status <> 'draft' THEN
        RAISE EXCEPTION 'Only draft quotations can be submitted.';
    END IF;

    IF v_quotation.created_by <> v_user_id
       AND v_role NOT IN ('admin', 'management') THEN
        RAISE EXCEPTION 'You can only submit quotations you created.';
    END IF;

    UPDATE public.quotations
    SET
        status = 'pending_approval',
        updated_at = now()
    WHERE id = p_quotation_id;

    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'quotation',
        p_quotation_id,
        'submitted_for_approval',
        jsonb_build_object('status', 'draft'),
        jsonb_build_object('status', 'pending_approval'),
        v_user_id,
        now(),
        jsonb_build_object(
            'quotation_number', v_quotation.quotation_number,
            'submitted_by_role', v_role
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'quotation_id', p_quotation_id,
        'quotation_number', v_quotation.quotation_number,
        'status', 'pending_approval'
    );
END;
$$;


--
-- Name: transition_workflow_task(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.transition_workflow_task(p_task_id uuid, p_new_status text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    v_user_id uuid;
    v_role text;
    v_task record;
    v_successor_id uuid;
    v_successor record;
    v_activated_ids uuid[] := ARRAY[]::uuid[];
    v_workflow_completed boolean := false;
BEGIN
    -- Verify authenticated user
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    -- Verify active employee profile
    SELECT p.role
    INTO v_role
    FROM public.profiles AS p
    WHERE p.id = v_user_id
      AND p.is_active = true;

    IF v_role IS NULL THEN
        RAISE EXCEPTION 'Active employee profile not found';
    END IF;

    -- Validate requested status
    IF p_new_status NOT IN ('in_progress', 'completed') THEN
        RAISE EXCEPTION 'Unsupported task status';
    END IF;

    -- Lock task
    SELECT
        wt.id,
        wt.task_code,
        wt.title,
        wt.status,
        wt.assigned_to,
        wt.workflow_instance_id
    INTO v_task
    FROM public.workflow_tasks AS wt
    WHERE wt.id = p_task_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Workflow task not found';
    END IF;

    -- Verify workflow is active
    IF NOT EXISTS (
        SELECT 1
        FROM public.workflow_instances AS wi
        WHERE wi.id = v_task.workflow_instance_id
          AND wi.status = 'active'
    ) THEN
        RAISE EXCEPTION 'Workflow is not active';
    END IF;

    -- Verify assignment or manager permission
    IF v_task.assigned_to IS DISTINCT FROM v_user_id
       AND v_role NOT IN (
           'admin',
           'management',
           'operations_manager',
           'department_head'
       )
    THEN
        RAISE EXCEPTION 'You are not authorized to update this task';
    END IF;

    -- Validate transition
    IF p_new_status = 'in_progress'
       AND v_task.status <> 'ready'
    THEN
        RAISE EXCEPTION 'Only ready tasks can be started';
    END IF;

    IF p_new_status = 'completed'
       AND v_task.status <> 'in_progress'
    THEN
        RAISE EXCEPTION 'Only in-progress tasks can be completed';
    END IF;

    -- Update task
    UPDATE public.workflow_tasks AS wt
    SET
        status = p_new_status,
        started_at = CASE
            WHEN p_new_status = 'in_progress'
            THEN COALESCE(wt.started_at, now())
            ELSE wt.started_at
        END,
        completed_at = CASE
            WHEN p_new_status = 'completed'
            THEN now()
            ELSE wt.completed_at
        END,
        updated_at = now()
    WHERE wt.id = p_task_id;

    -- Record task status change
    INSERT INTO public.audit_logs (
        entity_type,
        entity_id,
        action,
        old_values,
        new_values,
        performed_by,
        performed_at,
        metadata
    )
    VALUES (
        'workflow_task',
        p_task_id,
        'status_changed',
        jsonb_build_object('status', v_task.status),
        jsonb_build_object('status', p_new_status),
        v_user_id,
        now(),
        jsonb_build_object('source', 'workflow_engine')
    );

    -- Activate dependent tasks
    IF p_new_status = 'completed' THEN

        FOR v_successor_id IN
            SELECT DISTINCT d.successor_task_id
            FROM public.task_dependencies AS d
            WHERE d.predecessor_task_id = p_task_id
              AND d.dependency_type = 'finish_to_start'
            ORDER BY d.successor_task_id
        LOOP

            SELECT
                wt.id,
                wt.task_code,
                wt.title,
                wt.status
            INTO v_successor
            FROM public.workflow_tasks AS wt
            WHERE wt.id = v_successor_id
            FOR UPDATE;

            -- Activate only when every predecessor is completed
            IF v_successor.status = 'not_activated'
               AND NOT EXISTS (
                   SELECT 1
                   FROM public.task_dependencies AS d
                   JOIN public.workflow_tasks AS predecessor
                     ON predecessor.id = d.predecessor_task_id
                   WHERE d.successor_task_id = v_successor_id
                     AND d.dependency_type = 'finish_to_start'
                     AND predecessor.status <> 'completed'
               )
            THEN

                UPDATE public.workflow_tasks AS wt
                SET
                    status = 'ready',
                    updated_at = now()
                WHERE wt.id = v_successor_id;

                INSERT INTO public.audit_logs (
                    entity_type,
                    entity_id,
                    action,
                    old_values,
                    new_values,
                    performed_by,
                    performed_at,
                    metadata
                )
                VALUES (
                    'workflow_task',
                    v_successor_id,
                    'automatically_activated',
                    jsonb_build_object('status', 'not_activated'),
                    jsonb_build_object('status', 'ready'),
                    v_user_id,
                    now(),
                    jsonb_build_object(
                        'source', 'workflow_engine',
                        'triggered_by_task', p_task_id
                    )
                );

                v_activated_ids :=
                    array_append(v_activated_ids, v_successor_id);

            END IF;
        END LOOP;

        -- Complete workflow only when all mandatory tasks
        -- are completed or waived, and required approvals exist.
        IF NOT EXISTS (
            SELECT 1
            FROM public.workflow_tasks AS wt
            WHERE wt.workflow_instance_id = v_task.workflow_instance_id
              AND wt.is_mandatory = true
              AND (
                  wt.status NOT IN ('completed', 'waived')
                  OR (
                      wt.status = 'completed'
                      AND wt.requires_approval = true
                      AND wt.approved_by IS NULL
                  )
              )
        )
        THEN

            UPDATE public.workflow_instances AS wi
            SET
                status = 'completed',
                completed_at = now()
            WHERE wi.id = v_task.workflow_instance_id
              AND wi.status = 'active';

            IF FOUND THEN
                v_workflow_completed := true;

                INSERT INTO public.audit_logs (
                    entity_type,
                    entity_id,
                    action,
                    old_values,
                    new_values,
                    performed_by,
                    performed_at,
                    metadata
                )
                VALUES (
                    'workflow_instance',
                    v_task.workflow_instance_id,
                    'workflow_completed',
                    jsonb_build_object('status', 'active'),
                    jsonb_build_object('status', 'completed'),
                    v_user_id,
                    now(),
                    jsonb_build_object(
                        'source', 'workflow_engine',
                        'triggered_by_task', p_task_id
                    )
                );
            END IF;

        END IF;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'task_id', p_task_id,
        'new_status', p_new_status,
        'activated_task_ids', to_jsonb(v_activated_ids),
        'workflow_completed', v_workflow_completed
    );

END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    action text NOT NULL,
    old_values jsonb,
    new_values jsonb,
    performed_by uuid,
    performed_at timestamp with time zone DEFAULT now() NOT NULL,
    ip_address inet,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL
);


--
-- Name: business_partners; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.business_partners (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    partner_code text,
    company_name text NOT NULL,
    partner_type text NOT NULL,
    contact_name text,
    email text,
    phone text,
    country text,
    city text,
    is_approved boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT partner_type_check CHECK ((partner_type = ANY (ARRAY['agent'::text, 'carrier'::text, 'customs_broker'::text, 'transporter'::text, 'warehouse'::text, 'supplier'::text, 'other'::text])))
);


--
-- Name: cargo_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cargo_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    shipment_id uuid NOT NULL,
    description text NOT NULL,
    package_count integer,
    package_type text,
    gross_weight numeric(14,3),
    net_weight numeric(14,3),
    weight_unit text DEFAULT 'KG'::text,
    volume_cbm numeric(14,4),
    hsn_code text,
    is_dangerous_goods boolean DEFAULT false NOT NULL,
    special_handling_instructions text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT cargo_package_count_check CHECK (((package_count IS NULL) OR (package_count >= 0))),
    CONSTRAINT cargo_volume_check CHECK (((volume_cbm IS NULL) OR (volume_cbm >= (0)::numeric))),
    CONSTRAINT cargo_weight_check CHECK ((((gross_weight IS NULL) OR (gross_weight >= (0)::numeric)) AND ((net_weight IS NULL) OR (net_weight >= (0)::numeric))))
);


--
-- Name: communications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.communications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_id uuid,
    customer_id uuid,
    partner_id uuid,
    channel text NOT NULL,
    direction text NOT NULL,
    subject text,
    message_summary text,
    external_reference text,
    sent_by uuid,
    sent_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT communication_channel_check CHECK ((channel = ANY (ARRAY['email'::text, 'whatsapp'::text, 'phone'::text, 'internal'::text]))),
    CONSTRAINT communication_direction_check CHECK ((direction = ANY (ARRAY['inbound'::text, 'outbound'::text, 'internal'::text])))
);


--
-- Name: customers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.customers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_code text,
    company_name text NOT NULL,
    contact_name text,
    email text,
    phone text,
    billing_address text,
    tax_identifier text,
    payment_terms text,
    credit_limit numeric(14,2),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: departments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.departments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_id uuid NOT NULL,
    shipment_id uuid,
    document_type text NOT NULL,
    document_name text NOT NULL,
    storage_path text NOT NULL,
    mime_type text,
    file_size bigint,
    version integer DEFAULT 1 NOT NULL,
    verification_status text DEFAULT 'pending'::text NOT NULL,
    uploaded_by uuid,
    verified_by uuid,
    verified_at timestamp with time zone,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT document_size_check CHECK (((file_size IS NULL) OR (file_size >= 0))),
    CONSTRAINT document_verification_check CHECK ((verification_status = ANY (ARRAY['pending'::text, 'verified'::text, 'rejected'::text]))),
    CONSTRAINT document_version_check CHECK ((version > 0))
);


--
-- Name: expenses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.expenses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_id uuid NOT NULL,
    shipment_id uuid,
    partner_id uuid,
    expense_category text NOT NULL,
    description text NOT NULL,
    amount numeric(14,2) NOT NULL,
    currency text DEFAULT 'INR'::text NOT NULL,
    expense_date date DEFAULT CURRENT_DATE NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    approved_by uuid,
    approved_at timestamp with time zone,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT expense_amount_check CHECK ((amount >= (0)::numeric)),
    CONSTRAINT expense_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'paid'::text])))
);


--
-- Name: handoffs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.handoffs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_id uuid NOT NULL,
    from_department_id uuid,
    to_department_id uuid NOT NULL,
    handed_off_by uuid,
    received_by uuid,
    status text DEFAULT 'pending'::text NOT NULL,
    notes text,
    handed_off_at timestamp with time zone DEFAULT now() NOT NULL,
    received_at timestamp with time zone,
    CONSTRAINT handoff_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text])))
);


--
-- Name: invoices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_number text NOT NULL,
    job_id uuid NOT NULL,
    customer_id uuid NOT NULL,
    invoice_type text DEFAULT 'sales'::text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    currency text DEFAULT 'INR'::text NOT NULL,
    subtotal numeric(14,2) DEFAULT 0 NOT NULL,
    tax_amount numeric(14,2) DEFAULT 0 NOT NULL,
    total_amount numeric(14,2) DEFAULT 0 NOT NULL,
    amount_paid numeric(14,2) DEFAULT 0 NOT NULL,
    invoice_date date DEFAULT CURRENT_DATE NOT NULL,
    due_date date,
    notes text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT invoice_amount_check CHECK (((subtotal >= (0)::numeric) AND (tax_amount >= (0)::numeric) AND (total_amount >= (0)::numeric) AND (amount_paid >= (0)::numeric) AND (amount_paid <= total_amount))),
    CONSTRAINT invoice_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'pending_approval'::text, 'issued'::text, 'partially_paid'::text, 'paid'::text, 'overdue'::text, 'cancelled'::text]))),
    CONSTRAINT invoice_type_check CHECK ((invoice_type = ANY (ARRAY['sales'::text, 'purchase'::text])))
);


--
-- Name: jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.jobs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_number text NOT NULL,
    customer_id uuid NOT NULL,
    job_title text,
    mode text NOT NULL,
    direction text NOT NULL,
    status text DEFAULT 'enquiry'::text NOT NULL,
    incoterm text,
    origin text,
    destination text,
    branch text,
    service_description text,
    assigned_to uuid,
    created_by uuid,
    operationally_completed_at timestamp with time zone,
    financially_closed_at timestamp with time zone,
    archived_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT jobs_direction_check CHECK ((direction = ANY (ARRAY['import'::text, 'export'::text, 'cross_trade'::text, 'domestic'::text]))),
    CONSTRAINT jobs_mode_check CHECK ((mode = ANY (ARRAY['sea'::text, 'air'::text, 'road'::text, 'multimodal'::text]))),
    CONSTRAINT jobs_status_check CHECK ((status = ANY (ARRAY['enquiry'::text, 'quoted'::text, 'pending_approval'::text, 'confirmed'::text, 'in_progress'::text, 'on_hold'::text, 'delivered'::text, 'operationally_completed'::text, 'awaiting_financial_reconciliation'::text, 'financially_closed'::text, 'archived'::text, 'cancelled'::text])))
);


--
-- Name: milestones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.milestones (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    shipment_id uuid NOT NULL,
    milestone_code text NOT NULL,
    title text NOT NULL,
    description text,
    planned_at timestamp with time zone,
    actual_at timestamp with time zone,
    status text DEFAULT 'pending'::text NOT NULL,
    source text DEFAULT 'manual'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT milestone_source_check CHECK ((source = ANY (ARRAY['manual'::text, 'carrier'::text, 'agent'::text, 'system'::text]))),
    CONSTRAINT milestone_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'completed'::text, 'delayed'::text, 'cancelled'::text])))
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    recipient_id uuid NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    notification_type text DEFAULT 'info'::text NOT NULL,
    entity_type text,
    entity_id uuid,
    is_read boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT notification_type_check CHECK ((notification_type = ANY (ARRAY['info'::text, 'success'::text, 'warning'::text, 'error'::text])))
);


--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_id uuid NOT NULL,
    payment_reference text,
    amount numeric(14,2) NOT NULL,
    currency text DEFAULT 'INR'::text NOT NULL,
    payment_date date DEFAULT CURRENT_DATE NOT NULL,
    payment_method text,
    notes text,
    recorded_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT payment_amount_check CHECK ((amount > (0)::numeric))
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    full_name text NOT NULL,
    email text,
    department_id uuid,
    role text DEFAULT 'operations_employee'::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT profiles_role_check CHECK ((role = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text, 'accounts_employee'::text])))
);


--
-- Name: quotation_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quotation_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quotation_id uuid NOT NULL,
    description text NOT NULL,
    quantity numeric(14,3) DEFAULT 1 NOT NULL,
    unit_price numeric(14,2) DEFAULT 0 NOT NULL,
    tax_rate numeric(6,3) DEFAULT 0 NOT NULL,
    line_total numeric(14,2) DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT quotation_item_amount_check CHECK (((quantity >= (0)::numeric) AND (unit_price >= (0)::numeric) AND (tax_rate >= (0)::numeric)))
);


--
-- Name: quotations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quotations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quotation_number text NOT NULL,
    customer_id uuid NOT NULL,
    job_id uuid,
    status text DEFAULT 'draft'::text NOT NULL,
    currency text DEFAULT 'INR'::text NOT NULL,
    subtotal numeric(14,2) DEFAULT 0 NOT NULL,
    tax_amount numeric(14,2) DEFAULT 0 NOT NULL,
    total_amount numeric(14,2) DEFAULT 0 NOT NULL,
    valid_until date,
    terms text,
    created_by uuid,
    approved_by uuid,
    approved_at timestamp with time zone,
    sent_at timestamp with time zone,
    accepted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT quotation_amount_check CHECK (((subtotal >= (0)::numeric) AND (tax_amount >= (0)::numeric) AND (total_amount >= (0)::numeric))),
    CONSTRAINT quotation_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'pending_approval'::text, 'approved'::text, 'sent'::text, 'accepted'::text, 'rejected'::text, 'expired'::text])))
);


--
-- Name: shipments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shipments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_id uuid NOT NULL,
    shipment_number text NOT NULL,
    mode text NOT NULL,
    direction text NOT NULL,
    shipment_type text,
    pol text,
    pod text,
    place_of_receipt text,
    final_destination text,
    vessel_or_flight text,
    voyage_or_flight_number text,
    master_document_number text,
    house_document_number text,
    etd timestamp with time zone,
    eta timestamp with time zone,
    actual_departure timestamp with time zone,
    actual_arrival timestamp with time zone,
    status text DEFAULT 'planned'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT shipments_direction_check CHECK ((direction = ANY (ARRAY['import'::text, 'export'::text, 'cross_trade'::text, 'domestic'::text]))),
    CONSTRAINT shipments_mode_check CHECK ((mode = ANY (ARRAY['sea'::text, 'air'::text, 'road'::text, 'multimodal'::text])))
);


--
-- Name: task_dependencies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_dependencies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    predecessor_task_id uuid NOT NULL,
    successor_task_id uuid NOT NULL,
    dependency_type text DEFAULT 'finish_to_start'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT task_dependency_not_self_check CHECK ((predecessor_task_id <> successor_task_id)),
    CONSTRAINT task_dependency_type_check CHECK ((dependency_type = ANY (ARRAY['finish_to_start'::text, 'start_to_start'::text, 'finish_to_finish'::text])))
);


--
-- Name: workflow_instances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workflow_instances (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_id uuid NOT NULL,
    template_id uuid NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT workflow_instance_status_check CHECK ((status = ANY (ARRAY['active'::text, 'completed'::text, 'cancelled'::text, 'on_hold'::text])))
);


--
-- Name: workflow_tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workflow_tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    workflow_instance_id uuid NOT NULL,
    task_code text NOT NULL,
    title text NOT NULL,
    description text,
    department_id uuid,
    assigned_to uuid,
    sequence_number integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'not_activated'::text NOT NULL,
    priority text DEFAULT 'normal'::text NOT NULL,
    due_at timestamp with time zone,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    waiting_reason text,
    blocker_description text,
    is_mandatory boolean DEFAULT true NOT NULL,
    requires_approval boolean DEFAULT false NOT NULL,
    approved_by uuid,
    approved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT workflow_task_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'urgent'::text]))),
    CONSTRAINT workflow_task_sequence_check CHECK ((sequence_number >= 0)),
    CONSTRAINT workflow_task_status_check CHECK ((status = ANY (ARRAY['not_activated'::text, 'ready'::text, 'in_progress'::text, 'awaiting_customer'::text, 'awaiting_agent'::text, 'awaiting_documents'::text, 'awaiting_approval'::text, 'blocked'::text, 'completed'::text, 'waived'::text, 'cancelled'::text])))
);


--
-- Name: workflow_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workflow_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    mode text NOT NULL,
    direction text NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT workflow_template_direction_check CHECK ((direction = ANY (ARRAY['import'::text, 'export'::text, 'cross_trade'::text, 'domestic'::text]))),
    CONSTRAINT workflow_template_mode_check CHECK ((mode = ANY (ARRAY['sea'::text, 'air'::text, 'road'::text, 'multimodal'::text]))),
    CONSTRAINT workflow_template_version_check CHECK ((version > 0))
);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: business_partners business_partners_partner_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.business_partners
    ADD CONSTRAINT business_partners_partner_code_key UNIQUE (partner_code);


--
-- Name: business_partners business_partners_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.business_partners
    ADD CONSTRAINT business_partners_pkey PRIMARY KEY (id);


--
-- Name: cargo_items cargo_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cargo_items
    ADD CONSTRAINT cargo_items_pkey PRIMARY KEY (id);


--
-- Name: communications communications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communications
    ADD CONSTRAINT communications_pkey PRIMARY KEY (id);


--
-- Name: customers customers_customer_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_customer_code_key UNIQUE (customer_code);


--
-- Name: customers customers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);


--
-- Name: departments departments_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_name_key UNIQUE (name);


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- Name: documents documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_pkey PRIMARY KEY (id);


--
-- Name: expenses expenses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_pkey PRIMARY KEY (id);


--
-- Name: handoffs handoffs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.handoffs
    ADD CONSTRAINT handoffs_pkey PRIMARY KEY (id);


--
-- Name: invoices invoices_invoice_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_invoice_number_key UNIQUE (invoice_number);


--
-- Name: invoices invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);


--
-- Name: jobs jobs_job_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_job_number_key UNIQUE (job_number);


--
-- Name: jobs jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_pkey PRIMARY KEY (id);


--
-- Name: milestones milestones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.milestones
    ADD CONSTRAINT milestones_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: quotation_items quotation_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT quotation_items_pkey PRIMARY KEY (id);


--
-- Name: quotations quotations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_pkey PRIMARY KEY (id);


--
-- Name: quotations quotations_quotation_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_quotation_number_key UNIQUE (quotation_number);


--
-- Name: shipments shipments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shipments
    ADD CONSTRAINT shipments_pkey PRIMARY KEY (id);


--
-- Name: shipments shipments_shipment_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shipments
    ADD CONSTRAINT shipments_shipment_number_key UNIQUE (shipment_number);


--
-- Name: task_dependencies task_dependencies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_dependencies
    ADD CONSTRAINT task_dependencies_pkey PRIMARY KEY (id);


--
-- Name: task_dependencies task_dependencies_predecessor_task_id_successor_task_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_dependencies
    ADD CONSTRAINT task_dependencies_predecessor_task_id_successor_task_id_key UNIQUE (predecessor_task_id, successor_task_id);


--
-- Name: workflow_instances workflow_instances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_instances
    ADD CONSTRAINT workflow_instances_pkey PRIMARY KEY (id);


--
-- Name: workflow_tasks workflow_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_tasks
    ADD CONSTRAINT workflow_tasks_pkey PRIMARY KEY (id);


--
-- Name: workflow_tasks workflow_tasks_workflow_instance_id_task_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_tasks
    ADD CONSTRAINT workflow_tasks_workflow_instance_id_task_code_key UNIQUE (workflow_instance_id, task_code);


--
-- Name: workflow_templates workflow_templates_name_version_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_templates
    ADD CONSTRAINT workflow_templates_name_version_key UNIQUE (name, version);


--
-- Name: workflow_templates workflow_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_templates
    ADD CONSTRAINT workflow_templates_pkey PRIMARY KEY (id);


--
-- Name: idx_audit_logs_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_logs_entity ON public.audit_logs USING btree (entity_type, entity_id);


--
-- Name: idx_cargo_items_shipment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cargo_items_shipment ON public.cargo_items USING btree (shipment_id);


--
-- Name: idx_communications_job; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_communications_job ON public.communications USING btree (job_id);


--
-- Name: idx_documents_job; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_documents_job ON public.documents USING btree (job_id);


--
-- Name: idx_expenses_job; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_expenses_job ON public.expenses USING btree (job_id);


--
-- Name: idx_handoffs_job; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_handoffs_job ON public.handoffs USING btree (job_id);


--
-- Name: idx_invoices_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_customer ON public.invoices USING btree (customer_id);


--
-- Name: idx_invoices_job; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_job ON public.invoices USING btree (job_id);


--
-- Name: idx_jobs_assigned_to; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_jobs_assigned_to ON public.jobs USING btree (assigned_to);


--
-- Name: idx_jobs_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_jobs_customer ON public.jobs USING btree (customer_id);


--
-- Name: idx_jobs_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_jobs_status ON public.jobs USING btree (status);


--
-- Name: idx_milestones_shipment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_milestones_shipment ON public.milestones USING btree (shipment_id);


--
-- Name: idx_notifications_recipient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_recipient ON public.notifications USING btree (recipient_id, is_read);


--
-- Name: idx_one_active_workflow_per_job; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_one_active_workflow_per_job ON public.workflow_instances USING btree (job_id) WHERE (status = 'active'::text);


--
-- Name: idx_payments_invoice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_invoice ON public.payments USING btree (invoice_id);


--
-- Name: idx_profiles_department; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profiles_department ON public.profiles USING btree (department_id);


--
-- Name: idx_quotation_items_quotation; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quotation_items_quotation ON public.quotation_items USING btree (quotation_id);


--
-- Name: idx_quotations_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quotations_customer ON public.quotations USING btree (customer_id);


--
-- Name: idx_shipments_eta; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_shipments_eta ON public.shipments USING btree (eta);


--
-- Name: idx_shipments_job; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_shipments_job ON public.shipments USING btree (job_id);


--
-- Name: idx_task_dependencies_successor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_task_dependencies_successor ON public.task_dependencies USING btree (successor_task_id);


--
-- Name: idx_workflow_instances_job; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_workflow_instances_job ON public.workflow_instances USING btree (job_id);


--
-- Name: idx_workflow_tasks_assigned; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_workflow_tasks_assigned ON public.workflow_tasks USING btree (assigned_to);


--
-- Name: idx_workflow_tasks_instance; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_workflow_tasks_instance ON public.workflow_tasks USING btree (workflow_instance_id);


--
-- Name: idx_workflow_tasks_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_workflow_tasks_status ON public.workflow_tasks USING btree (status);


--
-- Name: jobs prevent_unauthorized_financial_job_closure; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER prevent_unauthorized_financial_job_closure BEFORE INSERT OR UPDATE OF status ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.guard_financial_job_closure();


--
-- Name: jobs prevent_unauthorized_operational_job_completion; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER prevent_unauthorized_operational_job_completion BEFORE INSERT OR UPDATE OF status ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.guard_operational_job_completion();


--
-- Name: audit_logs audit_logs_performed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_performed_by_fkey FOREIGN KEY (performed_by) REFERENCES public.profiles(id);


--
-- Name: cargo_items cargo_items_shipment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cargo_items
    ADD CONSTRAINT cargo_items_shipment_id_fkey FOREIGN KEY (shipment_id) REFERENCES public.shipments(id) ON DELETE CASCADE;


--
-- Name: communications communications_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communications
    ADD CONSTRAINT communications_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id);


--
-- Name: communications communications_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communications
    ADD CONSTRAINT communications_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id) ON DELETE SET NULL;


--
-- Name: communications communications_partner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communications
    ADD CONSTRAINT communications_partner_id_fkey FOREIGN KEY (partner_id) REFERENCES public.business_partners(id);


--
-- Name: communications communications_sent_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communications
    ADD CONSTRAINT communications_sent_by_fkey FOREIGN KEY (sent_by) REFERENCES public.profiles(id);


--
-- Name: documents documents_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id) ON DELETE CASCADE;


--
-- Name: documents documents_shipment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_shipment_id_fkey FOREIGN KEY (shipment_id) REFERENCES public.shipments(id) ON DELETE SET NULL;


--
-- Name: documents documents_uploaded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES public.profiles(id);


--
-- Name: documents documents_verified_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES public.profiles(id);


--
-- Name: expenses expenses_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.profiles(id);


--
-- Name: expenses expenses_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id);


--
-- Name: expenses expenses_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id);


--
-- Name: expenses expenses_partner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_partner_id_fkey FOREIGN KEY (partner_id) REFERENCES public.business_partners(id);


--
-- Name: expenses expenses_shipment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_shipment_id_fkey FOREIGN KEY (shipment_id) REFERENCES public.shipments(id);


--
-- Name: handoffs handoffs_from_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.handoffs
    ADD CONSTRAINT handoffs_from_department_id_fkey FOREIGN KEY (from_department_id) REFERENCES public.departments(id);


--
-- Name: handoffs handoffs_handed_off_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.handoffs
    ADD CONSTRAINT handoffs_handed_off_by_fkey FOREIGN KEY (handed_off_by) REFERENCES public.profiles(id);


--
-- Name: handoffs handoffs_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.handoffs
    ADD CONSTRAINT handoffs_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id) ON DELETE CASCADE;


--
-- Name: handoffs handoffs_received_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.handoffs
    ADD CONSTRAINT handoffs_received_by_fkey FOREIGN KEY (received_by) REFERENCES public.profiles(id);


--
-- Name: handoffs handoffs_to_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.handoffs
    ADD CONSTRAINT handoffs_to_department_id_fkey FOREIGN KEY (to_department_id) REFERENCES public.departments(id);


--
-- Name: invoices invoices_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id);


--
-- Name: invoices invoices_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id);


--
-- Name: invoices invoices_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id);


--
-- Name: jobs jobs_assigned_to_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES public.profiles(id);


--
-- Name: jobs jobs_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id);


--
-- Name: jobs jobs_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id);


--
-- Name: milestones milestones_shipment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.milestones
    ADD CONSTRAINT milestones_shipment_id_fkey FOREIGN KEY (shipment_id) REFERENCES public.shipments(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: payments payments_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id);


--
-- Name: payments payments_recorded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.profiles(id);


--
-- Name: profiles profiles_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: quotation_items quotation_items_quotation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT quotation_items_quotation_id_fkey FOREIGN KEY (quotation_id) REFERENCES public.quotations(id) ON DELETE CASCADE;


--
-- Name: quotations quotations_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.profiles(id);


--
-- Name: quotations quotations_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id);


--
-- Name: quotations quotations_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id);


--
-- Name: quotations quotations_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id);


--
-- Name: shipments shipments_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shipments
    ADD CONSTRAINT shipments_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id) ON DELETE CASCADE;


--
-- Name: task_dependencies task_dependencies_predecessor_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_dependencies
    ADD CONSTRAINT task_dependencies_predecessor_task_id_fkey FOREIGN KEY (predecessor_task_id) REFERENCES public.workflow_tasks(id) ON DELETE CASCADE;


--
-- Name: task_dependencies task_dependencies_successor_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_dependencies
    ADD CONSTRAINT task_dependencies_successor_task_id_fkey FOREIGN KEY (successor_task_id) REFERENCES public.workflow_tasks(id) ON DELETE CASCADE;


--
-- Name: workflow_instances workflow_instances_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_instances
    ADD CONSTRAINT workflow_instances_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id) ON DELETE CASCADE;


--
-- Name: workflow_instances workflow_instances_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_instances
    ADD CONSTRAINT workflow_instances_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.workflow_templates(id);


--
-- Name: workflow_tasks workflow_tasks_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_tasks
    ADD CONSTRAINT workflow_tasks_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.profiles(id);


--
-- Name: workflow_tasks workflow_tasks_assigned_to_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_tasks
    ADD CONSTRAINT workflow_tasks_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES public.profiles(id);


--
-- Name: workflow_tasks workflow_tasks_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_tasks
    ADD CONSTRAINT workflow_tasks_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: workflow_tasks workflow_tasks_workflow_instance_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workflow_tasks
    ADD CONSTRAINT workflow_tasks_workflow_instance_id_fkey FOREIGN KEY (workflow_instance_id) REFERENCES public.workflow_instances(id) ON DELETE CASCADE;


--
-- Name: customers active_employees_insert_customers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_insert_customers ON public.customers FOR INSERT TO authenticated WITH CHECK ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text, 'accounts_employee'::text]))));


--
-- Name: jobs active_employees_insert_jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_insert_jobs ON public.jobs FOR INSERT TO authenticated WITH CHECK ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text, 'accounts_employee'::text]))));


--
-- Name: communications active_employees_read_communications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_read_communications ON public.communications FOR SELECT TO authenticated USING (public.is_active_employee());


--
-- Name: customers active_employees_read_customers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_read_customers ON public.customers FOR SELECT TO authenticated USING (public.is_active_employee());


--
-- Name: documents active_employees_read_documents; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_read_documents ON public.documents FOR SELECT TO authenticated USING (public.is_active_employee());


--
-- Name: jobs active_employees_read_jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_read_jobs ON public.jobs FOR SELECT TO authenticated USING (public.is_active_employee());


--
-- Name: milestones active_employees_read_milestones; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_read_milestones ON public.milestones FOR SELECT TO authenticated USING (public.is_active_employee());


--
-- Name: quotation_items active_employees_read_quotation_items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_read_quotation_items ON public.quotation_items FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.quotations q
  WHERE ((q.id = quotation_items.quotation_id) AND public.is_active_employee()))));


--
-- Name: quotations active_employees_read_quotations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_read_quotations ON public.quotations FOR SELECT TO authenticated USING (public.is_active_employee());


--
-- Name: shipments active_employees_read_shipments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_read_shipments ON public.shipments FOR SELECT TO authenticated USING (public.is_active_employee());


--
-- Name: task_dependencies active_employees_read_task_dependencies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_read_task_dependencies ON public.task_dependencies FOR SELECT TO authenticated USING (public.is_active_employee());


--
-- Name: workflow_instances active_employees_read_workflow_instances; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_read_workflow_instances ON public.workflow_instances FOR SELECT TO authenticated USING (public.is_active_employee());


--
-- Name: workflow_tasks active_employees_read_workflow_tasks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_read_workflow_tasks ON public.workflow_tasks FOR SELECT TO authenticated USING (public.is_active_employee());


--
-- Name: workflow_templates active_employees_read_workflow_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_read_workflow_templates ON public.workflow_templates FOR SELECT TO authenticated USING (public.is_active_employee());


--
-- Name: customers active_employees_update_customers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_update_customers ON public.customers FOR UPDATE TO authenticated USING ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text, 'accounts_employee'::text])))) WITH CHECK ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text, 'accounts_employee'::text]))));


--
-- Name: jobs active_employees_update_jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY active_employees_update_jobs ON public.jobs FOR UPDATE TO authenticated USING ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text, 'accounts_employee'::text])))) WITH CHECK ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text, 'accounts_employee'::text]))));


--
-- Name: audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: milestones authorized_employees_insert_milestones; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY authorized_employees_insert_milestones ON public.milestones FOR INSERT TO authenticated WITH CHECK ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text]))));


--
-- Name: shipments authorized_employees_insert_shipments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY authorized_employees_insert_shipments ON public.shipments FOR INSERT TO authenticated WITH CHECK ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text]))));


--
-- Name: milestones authorized_employees_update_milestones; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY authorized_employees_update_milestones ON public.milestones FOR UPDATE TO authenticated USING ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text])))) WITH CHECK ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text]))));


--
-- Name: shipments authorized_employees_update_shipments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY authorized_employees_update_shipments ON public.shipments FOR UPDATE TO authenticated USING ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text])))) WITH CHECK ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'operations_employee'::text]))));


--
-- Name: business_partners; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.business_partners ENABLE ROW LEVEL SECURITY;

--
-- Name: cargo_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.cargo_items ENABLE ROW LEVEL SECURITY;

--
-- Name: communications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.communications ENABLE ROW LEVEL SECURITY;

--
-- Name: customers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

--
-- Name: departments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

--
-- Name: departments departments_admin_manage; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY departments_admin_manage ON public.departments TO authenticated USING ((( SELECT public.current_user_role() AS current_user_role) = 'admin'::text)) WITH CHECK ((( SELECT public.current_user_role() AS current_user_role) = 'admin'::text));


--
-- Name: departments departments_employee_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY departments_employee_select ON public.departments FOR SELECT TO authenticated USING (( SELECT public.is_active_employee() AS is_active_employee));


--
-- Name: documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

--
-- Name: workflow_tasks employees_update_workflow_tasks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY employees_update_workflow_tasks ON public.workflow_tasks FOR UPDATE TO authenticated USING ((public.is_active_employee() AND ((assigned_to = auth.uid()) OR (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text]))))) WITH CHECK ((public.is_active_employee() AND ((assigned_to = auth.uid()) OR (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text])))));


--
-- Name: expenses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

--
-- Name: expenses finance_authorized_read_expenses; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY finance_authorized_read_expenses ON public.expenses FOR SELECT TO authenticated USING ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'accounts_employee'::text]))));


--
-- Name: invoices finance_authorized_read_invoices; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY finance_authorized_read_invoices ON public.invoices FOR SELECT TO authenticated USING ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'accounts_employee'::text]))));


--
-- Name: payments finance_authorized_read_payments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY finance_authorized_read_payments ON public.payments FOR SELECT TO authenticated USING ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text, 'accounts_employee'::text]))));


--
-- Name: handoffs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.handoffs ENABLE ROW LEVEL SECURITY;

--
-- Name: invoices; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

--
-- Name: jobs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

--
-- Name: task_dependencies managers_insert_task_dependencies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY managers_insert_task_dependencies ON public.task_dependencies FOR INSERT TO authenticated WITH CHECK ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text]))));


--
-- Name: workflow_instances managers_insert_workflow_instances; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY managers_insert_workflow_instances ON public.workflow_instances FOR INSERT TO authenticated WITH CHECK ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text]))));


--
-- Name: workflow_tasks managers_insert_workflow_tasks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY managers_insert_workflow_tasks ON public.workflow_tasks FOR INSERT TO authenticated WITH CHECK ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text, 'department_head'::text]))));


--
-- Name: workflow_instances managers_update_workflow_instances; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY managers_update_workflow_instances ON public.workflow_instances FOR UPDATE TO authenticated USING ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text])))) WITH CHECK ((public.is_active_employee() AND (public.current_user_role() = ANY (ARRAY['admin'::text, 'management'::text, 'operations_manager'::text]))));


--
-- Name: milestones; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: payments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles profiles_admin_manage; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_admin_manage ON public.profiles TO authenticated USING ((( SELECT public.current_user_role() AS current_user_role) = 'admin'::text)) WITH CHECK ((( SELECT public.current_user_role() AS current_user_role) = 'admin'::text));


--
-- Name: profiles profiles_admin_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_admin_select ON public.profiles FOR SELECT TO authenticated USING ((( SELECT public.current_user_role() AS current_user_role) = 'admin'::text));


--
-- Name: profiles profiles_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_select_own ON public.profiles FOR SELECT TO authenticated USING (((id = ( SELECT auth.uid() AS uid)) AND (is_active = true)));


--
-- Name: quotation_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;

--
-- Name: quotations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;

--
-- Name: shipments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;

--
-- Name: task_dependencies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.task_dependencies ENABLE ROW LEVEL SECURITY;

--
-- Name: workflow_instances; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.workflow_instances ENABLE ROW LEVEL SECURITY;

--
-- Name: workflow_tasks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.workflow_tasks ENABLE ROW LEVEL SECURITY;

--
-- Name: workflow_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.workflow_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;


--
-- Name: FUNCTION accept_quotation(p_quotation_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.accept_quotation(p_quotation_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.accept_quotation(p_quotation_id uuid) TO authenticated;


--
-- Name: FUNCTION approve_and_issue_invoice(p_invoice_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.approve_and_issue_invoice(p_invoice_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.approve_and_issue_invoice(p_invoice_id uuid) TO authenticated;


--
-- Name: FUNCTION approve_quotation(p_quotation_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.approve_quotation(p_quotation_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.approve_quotation(p_quotation_id uuid) TO authenticated;


--
-- Name: FUNCTION close_job_financially(p_job_id uuid, p_no_financial_activity_exception boolean, p_exception_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.close_job_financially(p_job_id uuid, p_no_financial_activity_exception boolean, p_exception_reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.close_job_financially(p_job_id uuid, p_no_financial_activity_exception boolean, p_exception_reason text) TO authenticated;


--
-- Name: FUNCTION complete_job_operationally(p_job_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.complete_job_operationally(p_job_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.complete_job_operationally(p_job_id uuid) TO authenticated;


--
-- Name: FUNCTION create_job_invoice(p_invoice_number text, p_job_id uuid, p_customer_id uuid, p_invoice_type text, p_currency text, p_subtotal numeric, p_tax_amount numeric, p_invoice_date date, p_due_date date, p_notes text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.create_job_invoice(p_invoice_number text, p_job_id uuid, p_customer_id uuid, p_invoice_type text, p_currency text, p_subtotal numeric, p_tax_amount numeric, p_invoice_date date, p_due_date date, p_notes text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.create_job_invoice(p_invoice_number text, p_job_id uuid, p_customer_id uuid, p_invoice_type text, p_currency text, p_subtotal numeric, p_tax_amount numeric, p_invoice_date date, p_due_date date, p_notes text) TO authenticated;


--
-- Name: FUNCTION create_quotation(p_quotation_number text, p_customer_id uuid, p_items jsonb, p_currency text, p_valid_until date, p_terms text, p_job_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.create_quotation(p_quotation_number text, p_customer_id uuid, p_items jsonb, p_currency text, p_valid_until date, p_terms text, p_job_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.create_quotation(p_quotation_number text, p_customer_id uuid, p_items jsonb, p_currency text, p_valid_until date, p_terms text, p_job_id uuid) TO authenticated;


--
-- Name: FUNCTION current_user_role(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
GRANT ALL ON FUNCTION public.current_user_role() TO authenticated;


--
-- Name: FUNCTION get_finance_dashboard_summary(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_finance_dashboard_summary() FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_finance_dashboard_summary() TO authenticated;


--
-- Name: FUNCTION is_active_employee(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.is_active_employee() FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_active_employee() TO authenticated;


--
-- Name: FUNCTION mark_quotation_sent(p_quotation_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.mark_quotation_sent(p_quotation_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.mark_quotation_sent(p_quotation_id uuid) TO authenticated;


--
-- Name: FUNCTION record_invoice_payment(p_invoice_id uuid, p_amount numeric, p_currency text, p_payment_date date, p_payment_reference text, p_payment_method text, p_notes text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.record_invoice_payment(p_invoice_id uuid, p_amount numeric, p_currency text, p_payment_date date, p_payment_reference text, p_payment_method text, p_notes text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.record_invoice_payment(p_invoice_id uuid, p_amount numeric, p_currency text, p_payment_date date, p_payment_reference text, p_payment_method text, p_notes text) TO authenticated;


--
-- Name: FUNCTION record_job_communication(p_job_id uuid, p_customer_id uuid, p_partner_id uuid, p_channel text, p_direction text, p_subject text, p_message_summary text, p_external_reference text, p_sent_at timestamp with time zone); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.record_job_communication(p_job_id uuid, p_customer_id uuid, p_partner_id uuid, p_channel text, p_direction text, p_subject text, p_message_summary text, p_external_reference text, p_sent_at timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION public.record_job_communication(p_job_id uuid, p_customer_id uuid, p_partner_id uuid, p_channel text, p_direction text, p_subject text, p_message_summary text, p_external_reference text, p_sent_at timestamp with time zone) TO authenticated;


--
-- Name: FUNCTION register_job_document(p_job_id uuid, p_shipment_id uuid, p_document_type text, p_document_name text, p_storage_path text, p_mime_type text, p_file_size bigint, p_notes text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.register_job_document(p_job_id uuid, p_shipment_id uuid, p_document_type text, p_document_name text, p_storage_path text, p_mime_type text, p_file_size bigint, p_notes text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.register_job_document(p_job_id uuid, p_shipment_id uuid, p_document_type text, p_document_name text, p_storage_path text, p_mime_type text, p_file_size bigint, p_notes text) TO authenticated;


--
-- Name: FUNCTION review_job_document(p_document_id uuid, p_decision text, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.review_job_document(p_document_id uuid, p_decision text, p_reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.review_job_document(p_document_id uuid, p_decision text, p_reason text) TO authenticated;


--
-- Name: FUNCTION review_job_expense(p_expense_id uuid, p_decision text, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.review_job_expense(p_expense_id uuid, p_decision text, p_reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.review_job_expense(p_expense_id uuid, p_decision text, p_reason text) TO authenticated;


--
-- Name: FUNCTION submit_invoice_for_approval(p_invoice_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_invoice_for_approval(p_invoice_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_invoice_for_approval(p_invoice_id uuid) TO authenticated;


--
-- Name: FUNCTION submit_job_expense(p_job_id uuid, p_expense_category text, p_description text, p_amount numeric, p_currency text, p_expense_date date, p_shipment_id uuid, p_partner_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_job_expense(p_job_id uuid, p_expense_category text, p_description text, p_amount numeric, p_currency text, p_expense_date date, p_shipment_id uuid, p_partner_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_job_expense(p_job_id uuid, p_expense_category text, p_description text, p_amount numeric, p_currency text, p_expense_date date, p_shipment_id uuid, p_partner_id uuid) TO authenticated;


--
-- Name: FUNCTION submit_quotation_for_approval(p_quotation_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_quotation_for_approval(p_quotation_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_quotation_for_approval(p_quotation_id uuid) TO authenticated;


--
-- Name: FUNCTION transition_workflow_task(p_task_id uuid, p_new_status text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.transition_workflow_task(p_task_id uuid, p_new_status text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.transition_workflow_task(p_task_id uuid, p_new_status text) TO authenticated;


--
-- Name: TABLE audit_logs; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.audit_logs TO anon;
GRANT REFERENCES ON TABLE public.audit_logs TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.audit_logs TO service_role;


--
-- Name: TABLE business_partners; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.business_partners TO anon;
GRANT REFERENCES ON TABLE public.business_partners TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.business_partners TO service_role;


--
-- Name: TABLE cargo_items; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.cargo_items TO anon;
GRANT REFERENCES ON TABLE public.cargo_items TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.cargo_items TO service_role;


--
-- Name: TABLE communications; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.communications TO anon;
GRANT SELECT,REFERENCES ON TABLE public.communications TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.communications TO service_role;


--
-- Name: TABLE customers; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.customers TO anon;
GRANT SELECT,INSERT,REFERENCES,UPDATE ON TABLE public.customers TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.customers TO service_role;


--
-- Name: TABLE departments; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.departments TO anon;
GRANT SELECT,REFERENCES ON TABLE public.departments TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.departments TO service_role;


--
-- Name: TABLE documents; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.documents TO anon;
GRANT SELECT,REFERENCES ON TABLE public.documents TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.documents TO service_role;


--
-- Name: TABLE expenses; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.expenses TO anon;
GRANT SELECT,REFERENCES ON TABLE public.expenses TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.expenses TO service_role;


--
-- Name: TABLE handoffs; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.handoffs TO anon;
GRANT REFERENCES ON TABLE public.handoffs TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.handoffs TO service_role;


--
-- Name: TABLE invoices; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.invoices TO anon;
GRANT SELECT,REFERENCES ON TABLE public.invoices TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.invoices TO service_role;


--
-- Name: TABLE jobs; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.jobs TO anon;
GRANT SELECT,INSERT,REFERENCES,UPDATE ON TABLE public.jobs TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.jobs TO service_role;


--
-- Name: TABLE milestones; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.milestones TO anon;
GRANT SELECT,INSERT,REFERENCES,UPDATE ON TABLE public.milestones TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.milestones TO service_role;


--
-- Name: TABLE notifications; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.notifications TO anon;
GRANT REFERENCES ON TABLE public.notifications TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.notifications TO service_role;


--
-- Name: TABLE payments; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.payments TO anon;
GRANT SELECT,REFERENCES ON TABLE public.payments TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.payments TO service_role;


--
-- Name: TABLE profiles; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.profiles TO anon;
GRANT SELECT,REFERENCES ON TABLE public.profiles TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.profiles TO service_role;


--
-- Name: TABLE quotation_items; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.quotation_items TO service_role;
GRANT SELECT ON TABLE public.quotation_items TO authenticated;


--
-- Name: TABLE quotations; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.quotations TO service_role;
GRANT SELECT ON TABLE public.quotations TO authenticated;


--
-- Name: TABLE shipments; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.shipments TO anon;
GRANT SELECT,INSERT,REFERENCES,UPDATE ON TABLE public.shipments TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.shipments TO service_role;


--
-- Name: TABLE task_dependencies; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.task_dependencies TO anon;
GRANT SELECT,INSERT,REFERENCES ON TABLE public.task_dependencies TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.task_dependencies TO service_role;


--
-- Name: TABLE workflow_instances; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.workflow_instances TO anon;
GRANT SELECT,INSERT,REFERENCES,UPDATE ON TABLE public.workflow_instances TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.workflow_instances TO service_role;


--
-- Name: TABLE workflow_tasks; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.workflow_tasks TO anon;
GRANT SELECT,INSERT,REFERENCES,UPDATE ON TABLE public.workflow_tasks TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.workflow_tasks TO service_role;


--
-- Name: TABLE workflow_templates; Type: ACL; Schema: public; Owner: -
--

GRANT REFERENCES ON TABLE public.workflow_templates TO anon;
GRANT SELECT,REFERENCES ON TABLE public.workflow_templates TO authenticated;
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.workflow_templates TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--





--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--





--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT REFERENCES ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT REFERENCES ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--





--
-- PostgreSQL database dump complete
--
