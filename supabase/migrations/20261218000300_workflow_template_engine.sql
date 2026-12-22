-- RTC Logistics: Phase 1 workflow template engine
-- Additive migration. Existing operational records are preserved.

CREATE TABLE public.workflow_template_tasks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    template_id uuid NOT NULL
        REFERENCES public.workflow_templates(id) ON DELETE CASCADE,
    task_code text NOT NULL,
    title text NOT NULL,
    description text,
    department_id uuid REFERENCES public.departments(id),
    default_assignee_role text NOT NULL DEFAULT 'operations_employee',
    sequence_number integer NOT NULL DEFAULT 0,
    priority text NOT NULL DEFAULT 'normal',
    is_mandatory boolean NOT NULL DEFAULT true,
    requires_approval boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT workflow_template_task_code_unique
        UNIQUE (template_id, task_code),

    CONSTRAINT workflow_template_task_sequence_check
        CHECK (sequence_number >= 0),

    CONSTRAINT workflow_template_task_priority_check
        CHECK (priority IN ('low', 'normal', 'high', 'urgent')),

    CONSTRAINT workflow_template_task_role_check
        CHECK (default_assignee_role IN (
            'admin',
            'management',
            'operations_manager',
            'department_head',
            'operations_employee',
            'accounts_employee'
        ))
);

CREATE TABLE public.workflow_template_task_dependencies (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    predecessor_template_task_id uuid NOT NULL
        REFERENCES public.workflow_template_tasks(id) ON DELETE CASCADE,
    successor_template_task_id uuid NOT NULL
        REFERENCES public.workflow_template_tasks(id) ON DELETE CASCADE,
    dependency_type text NOT NULL DEFAULT 'finish_to_start',
    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT workflow_template_dependency_unique
        UNIQUE (
            predecessor_template_task_id,
            successor_template_task_id
        ),

    CONSTRAINT workflow_template_dependency_not_self
        CHECK (
            predecessor_template_task_id <>
            successor_template_task_id
        ),

    CONSTRAINT workflow_template_dependency_type_check
        CHECK (dependency_type = 'finish_to_start')
);

CREATE INDEX idx_workflow_template_tasks_template
    ON public.workflow_template_tasks(template_id);

CREATE INDEX idx_workflow_template_dependencies_successor
    ON public.workflow_template_task_dependencies(
        successor_template_task_id
    );

ALTER TABLE public.workflow_template_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_template_task_dependencies ENABLE ROW LEVEL SECURITY;

CREATE POLICY active_employees_read_workflow_template_tasks
    ON public.workflow_template_tasks
    FOR SELECT TO authenticated
    USING (public.is_active_employee());

CREATE POLICY active_employees_read_workflow_template_dependencies
    ON public.workflow_template_task_dependencies
    FOR SELECT TO authenticated
    USING (public.is_active_employee());

GRANT SELECT ON TABLE public.workflow_template_tasks TO authenticated;
GRANT SELECT ON TABLE public.workflow_template_task_dependencies TO authenticated;

-- Template definitions are maintained through database migrations.
-- Authenticated users receive no direct write permissions.

-- ============================================================
-- SECTION 2: Four operational workflow templates
-- ============================================================

INSERT INTO public.workflow_templates
    (id, name, mode, direction, version, description, is_active)
VALUES
(
    '8cb629c9-f3f6-4117-828f-2334e4e40692',
    'Sea Import Standard', 'sea', 'import', 1,
    'Sea import documentation, customs clearance, delivery and financial reconciliation.',
    true
),
(
    'a1000000-0000-4000-8000-000000000001',
    'Sea Export Standard', 'sea', 'export', 1,
    'Sea export booking, documentation, customs, loading and shipment closure.',
    true
),
(
    'a1000000-0000-4000-8000-000000000002',
    'Air Import Standard', 'air', 'import', 1,
    'Air import documentation, customs clearance, cargo delivery and closure.',
    true
),
(
    'a1000000-0000-4000-8000-000000000003',
    'Air Export Standard', 'air', 'export', 1,
    'Air export booking, documentation, customs, cargo acceptance and closure.',
    true
)
ON CONFLICT (id) DO NOTHING;


-- ============================================================
-- TASK DEFINITIONS
-- ============================================================

WITH task_data (
    template_name, task_code, title, description,
    department_name, assignee_role, sequence_number,
    priority, is_mandatory
) AS (
    VALUES

    -- SEA IMPORT: recovered from the existing tested workflow
    ('Sea Import Standard','SI-01','Receive pre-alert and shipping documents','Receive shipment pre-alert and initial shipping documents.','Operations','operations_employee',1,'high',true),
    ('Sea Import Standard','SI-02','Validate commercial and shipping documents','Review commercial invoice, packing list and transport documents.','Documentation','operations_employee',2,'high',true),
    ('Sea Import Standard','SI-03','Verify vessel, voyage and arrival details','Verify carrier arrival information, vessel and estimated arrival.','Operations','operations_employee',3,'normal',true),
    ('Sea Import Standard','SI-04','Prepare customs declaration','Prepare customs declaration using verified documents.','Customs','operations_employee',4,'high',true),
    ('Sea Import Standard','SI-05','File customs declaration and obtain duty assessment','Submit customs declaration and record duty assessment.','Customs','operations_employee',5,'high',true),
    ('Sea Import Standard','SI-06','Confirm duty and customs payments','Verify customs duty and payment confirmation.','Accounts','accounts_employee',6,'high',true),
    ('Sea Import Standard','SI-07','Confirm customs release','Record customs release confirmation and reference.','Customs','operations_employee',7,'high',true),
    ('Sea Import Standard','SI-08','Obtain shipping line delivery order','Obtain and verify shipping line delivery order.','Operations','operations_employee',8,'high',true),
    ('Sea Import Standard','SI-09','Arrange cargo pickup and delivery','Coordinate transporter, pickup and final delivery.','Transport','operations_employee',9,'normal',true),
    ('Sea Import Standard','SI-10','Deliver cargo and collect proof of delivery','Complete delivery and obtain proof of delivery.','Transport','operations_employee',10,'high',true),
    ('Sea Import Standard','SI-11','Reconcile shipment expenses and invoices','Review shipment expenses and supplier invoices.','Accounts','accounts_employee',11,'normal',true),
    ('Sea Import Standard','SI-12','Complete operational handover and close job','Verify operational completion and handover.','Operations','operations_employee',12,'normal',true),

    -- SEA EXPORT
    ('Sea Export Standard','SE-01','Receive export booking and shipping instructions','Register booking and exporter shipping instructions.','Operations','operations_employee',1,'high',true),
    ('Sea Export Standard','SE-02','Validate export commercial documents','Verify invoice, packing list and export documents.','Documentation','operations_employee',2,'high',true),
    ('Sea Export Standard','SE-03','Confirm carrier booking and vessel schedule','Confirm booking, vessel and sailing schedule.','Operations','operations_employee',3,'high',true),
    ('Sea Export Standard','SE-04','Coordinate cargo pickup and transport','Arrange cargo pickup and movement to the port.','Transport','operations_employee',4,'normal',true),
    ('Sea Export Standard','SE-05','Prepare and file export customs declaration','Prepare and submit export customs declaration.','Customs','operations_employee',5,'high',true),
    ('Sea Export Standard','SE-06','Confirm customs clearance and port entry','Verify customs release and port gate-in.','Customs','operations_employee',6,'high',true),
    ('Sea Export Standard','SE-07','Confirm loading and obtain shipment documents','Confirm vessel loading and collect shipping documents.','Documentation','operations_employee',7,'high',true),
    ('Sea Export Standard','SE-08','Reconcile charges and close export job','Reconcile expenses and complete operational handover.','Accounts','accounts_employee',8,'normal',true),

    -- AIR IMPORT
    ('Air Import Standard','AI-01','Receive pre-alert and airway bill','Register pre-alert and airway bill details.','Operations','operations_employee',1,'high',true),
    ('Air Import Standard','AI-02','Validate invoice and packing documents','Verify commercial invoice and packing list.','Documentation','operations_employee',2,'high',true),
    ('Air Import Standard','AI-03','Verify flight arrival and cargo availability','Confirm flight arrival and cargo availability.','Operations','operations_employee',3,'high',true),
    ('Air Import Standard','AI-04','Prepare and file import customs declaration','Prepare and submit import customs declaration.','Customs','operations_employee',4,'high',true),
    ('Air Import Standard','AI-05','Confirm duty payment and customs release','Verify duty payment and customs release.','Accounts','accounts_employee',5,'high',true),
    ('Air Import Standard','AI-06','Obtain cargo release and delivery documents','Obtain cargo release and delivery documentation.','Operations','operations_employee',6,'high',true),
    ('Air Import Standard','AI-07','Arrange cargo delivery and proof of delivery','Coordinate final delivery and collect proof.','Transport','operations_employee',7,'normal',true),
    ('Air Import Standard','AI-08','Reconcile charges and close import job','Reconcile shipment expenses and close operations.','Accounts','accounts_employee',8,'normal',true),

    -- AIR EXPORT
    ('Air Export Standard','AE-01','Receive export booking and instructions','Register air export booking and instructions.','Operations','operations_employee',1,'high',true),
    ('Air Export Standard','AE-02','Validate commercial and export documents','Verify invoice, packing list and export documents.','Documentation','operations_employee',2,'high',true),
    ('Air Export Standard','AE-03','Confirm airline booking and flight schedule','Confirm airline booking and planned flight.','Operations','operations_employee',3,'high',true),
    ('Air Export Standard','AE-04','Arrange cargo pickup and terminal delivery','Coordinate cargo pickup and terminal delivery.','Transport','operations_employee',4,'normal',true),
    ('Air Export Standard','AE-05','Prepare and file export customs declaration','Prepare and submit export customs declaration.','Customs','operations_employee',5,'high',true),
    ('Air Export Standard','AE-06','Confirm customs clearance and cargo acceptance','Verify customs release and airline cargo acceptance.','Customs','operations_employee',6,'high',true),
    ('Air Export Standard','AE-07','Confirm flight departure and shipment documents','Confirm flight departure and shipment documentation.','Documentation','operations_employee',7,'high',true),
    ('Air Export Standard','AE-08','Reconcile charges and close export job','Reconcile expenses and complete operational handover.','Accounts','accounts_employee',8,'normal',true)
)
INSERT INTO public.workflow_template_tasks (
    template_id, task_code, title, description,
    department_id, default_assignee_role, sequence_number,
    priority, is_mandatory
)
SELECT
    wt.id,
    td.task_code,
    td.title,
    td.description,
    d.id,
    td.assignee_role,
    td.sequence_number,
    td.priority,
    td.is_mandatory
FROM task_data td
JOIN public.workflow_templates wt
    ON wt.name = td.template_name
JOIN public.departments d
    ON d.name = td.department_name
ON CONFLICT (template_id, task_code)
DO UPDATE SET
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    department_id = EXCLUDED.department_id,
    default_assignee_role = EXCLUDED.default_assignee_role,
    sequence_number = EXCLUDED.sequence_number,
    priority = EXCLUDED.priority,
    is_mandatory = EXCLUDED.is_mandatory;


-- ============================================================
-- TASK DEPENDENCIES
-- ============================================================

WITH dependency_data (template_name, predecessor, successor) AS (
    VALUES
    -- Sea import: two parallel branches after SI-01
    ('Sea Import Standard','SI-01','SI-02'),
    ('Sea Import Standard','SI-01','SI-03'),
    ('Sea Import Standard','SI-02','SI-04'),
    ('Sea Import Standard','SI-03','SI-08'),
    ('Sea Import Standard','SI-04','SI-05'),
    ('Sea Import Standard','SI-05','SI-06'),
    ('Sea Import Standard','SI-06','SI-07'),
    ('Sea Import Standard','SI-07','SI-08'),
    ('Sea Import Standard','SI-08','SI-09'),
    ('Sea Import Standard','SI-09','SI-10'),
    ('Sea Import Standard','SI-10','SI-11'),
    ('Sea Import Standard','SI-11','SI-12'),

    -- Sea export
    ('Sea Export Standard','SE-01','SE-02'),
    ('Sea Export Standard','SE-02','SE-03'),
    ('Sea Export Standard','SE-03','SE-04'),
    ('Sea Export Standard','SE-04','SE-05'),
    ('Sea Export Standard','SE-05','SE-06'),
    ('Sea Export Standard','SE-06','SE-07'),
    ('Sea Export Standard','SE-07','SE-08'),

    -- Air import
    ('Air Import Standard','AI-01','AI-02'),
    ('Air Import Standard','AI-02','AI-03'),
    ('Air Import Standard','AI-03','AI-04'),
    ('Air Import Standard','AI-04','AI-05'),
    ('Air Import Standard','AI-05','AI-06'),
    ('Air Import Standard','AI-06','AI-07'),
    ('Air Import Standard','AI-07','AI-08'),

    -- Air export
    ('Air Export Standard','AE-01','AE-02'),
    ('Air Export Standard','AE-02','AE-03'),
    ('Air Export Standard','AE-03','AE-04'),
    ('Air Export Standard','AE-04','AE-05'),
    ('Air Export Standard','AE-05','AE-06'),
    ('Air Export Standard','AE-06','AE-07'),
    ('Air Export Standard','AE-07','AE-08')
)
INSERT INTO public.workflow_template_task_dependencies (
    predecessor_template_task_id,
    successor_template_task_id,
    dependency_type
)
SELECT
    predecessor_task.id,
    successor_task.id,
    'finish_to_start'
FROM dependency_data dd
JOIN public.workflow_templates wt
    ON wt.name = dd.template_name
JOIN public.workflow_template_tasks predecessor_task
    ON predecessor_task.template_id = wt.id
   AND predecessor_task.task_code = dd.predecessor
JOIN public.workflow_template_tasks successor_task
    ON successor_task.template_id = wt.id
   AND successor_task.task_code = dd.successor
ON CONFLICT (
    predecessor_template_task_id,
    successor_template_task_id
) DO NOTHING;


-- ============================================================
-- Preserve the template's responsible role on generated runtime tasks.
ALTER TABLE public.workflow_tasks
    ADD COLUMN default_assignee_role text;

ALTER TABLE public.workflow_tasks
    ADD CONSTRAINT workflow_task_default_assignee_role_check
    CHECK (default_assignee_role IN (
        'admin',
        'management',
        'operations_manager',
        'department_head',
        'operations_employee',
        'accounts_employee'
    ));

-- SECTION 3: Automatic workflow generation
-- ============================================================

CREATE OR REPLACE FUNCTION public.generate_job_workflow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
    v_template_id uuid;
    v_instance_id uuid;
    v_performed_by uuid;
BEGIN
    -- Generate workflows only after a job becomes operationally eligible.
    IF NEW.status NOT IN (
        'confirmed',
        'in_progress',
        'on_hold',
        'delivered',
        'operationally_completed',
        'awaiting_financial_reconciliation',
        'financially_closed'
    ) THEN
        RETURN NEW;
    END IF;

    -- Only the four supported Phase 1 combinations.
    IF NOT (
        (NEW.mode = 'sea' AND NEW.direction IN ('import', 'export'))
        OR
        (NEW.mode = 'air' AND NEW.direction IN ('import', 'export'))
    ) THEN
        RETURN NEW;
    END IF;

    -- Never generate a second workflow for a job.
    IF EXISTS (
        SELECT 1
        FROM public.workflow_instances wi
        WHERE wi.job_id = NEW.id
    ) THEN
        RETURN NEW;
    END IF;

    -- Find the active matching template.
    SELECT wt.id
    INTO v_template_id
    FROM public.workflow_templates wt
    WHERE wt.mode = NEW.mode
      AND wt.direction = NEW.direction
      AND wt.is_active = true
    ORDER BY wt.version DESC
    LIMIT 1;

    IF v_template_id IS NULL THEN
        RAISE EXCEPTION
            'No active workflow template found for mode % and direction %',
            NEW.mode,
            NEW.direction;
    END IF;

    -- Create the workflow instance.
    INSERT INTO public.workflow_instances (
        job_id,
        template_id,
        status
    )
    VALUES (
        NEW.id,
        v_template_id,
        'active'
    )
    ON CONFLICT (job_id) WHERE status = 'active'
    DO NOTHING
    RETURNING id INTO v_instance_id;

    -- Another transaction may have created it.
    IF v_instance_id IS NULL THEN
        RETURN NEW;
    END IF;

    -- Generate runtime tasks from template definitions.
    -- Tasks without predecessors become ready immediately.
    -- All other tasks remain inactive until dependencies complete.
    INSERT INTO public.workflow_tasks (
        workflow_instance_id,
        task_code,
        title,
        description,
        department_id,
        assigned_to,
        default_assignee_role,
        sequence_number,
        status,
        priority,
        is_mandatory,
        requires_approval
    )
    SELECT
        v_instance_id,
        t.task_code,
        t.title,
        t.description,
        t.department_id,
        NULL,
        t.default_assignee_role,
        t.sequence_number,
        CASE
            WHEN NOT EXISTS (
                SELECT 1
                FROM public.workflow_template_task_dependencies dep
                WHERE dep.successor_template_task_id = t.id
            )
            THEN 'ready'
            ELSE 'not_activated'
        END,
        t.priority,
        t.is_mandatory,
        t.requires_approval
    FROM public.workflow_template_tasks t
    WHERE t.template_id = v_template_id
    ORDER BY t.sequence_number;

    -- Copy template dependencies to runtime dependencies.
    INSERT INTO public.task_dependencies (
        predecessor_task_id,
        successor_task_id,
        dependency_type
    )
    SELECT
        predecessor.id,
        successor.id,
        template_dependency.dependency_type
    FROM public.workflow_template_task_dependencies template_dependency
    JOIN public.workflow_template_tasks predecessor_definition
        ON predecessor_definition.id =
           template_dependency.predecessor_template_task_id
    JOIN public.workflow_template_tasks successor_definition
        ON successor_definition.id =
           template_dependency.successor_template_task_id
    JOIN public.workflow_tasks predecessor
        ON predecessor.workflow_instance_id = v_instance_id
       AND predecessor.task_code = predecessor_definition.task_code
    JOIN public.workflow_tasks successor
        ON successor.workflow_instance_id = v_instance_id
       AND successor.task_code = successor_definition.task_code;

    -- Record workflow generation in the audit trail.
    v_performed_by := COALESCE(auth.uid(), NEW.created_by);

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
        v_instance_id,
        'workflow_generated',
        '{}'::jsonb,
        jsonb_build_object(
            'status', 'active',
            'template_id', v_template_id,
            'job_id', NEW.id
        ),
        v_performed_by,
        now(),
        jsonb_build_object(
            'source', 'automatic_job_workflow_generation'
        )
    );

    RETURN NEW;
END;
$$;

CREATE TRIGGER generate_workflow_after_job_eligibility
AFTER INSERT OR UPDATE OF status, mode, direction
ON public.jobs
FOR EACH ROW
EXECUTE FUNCTION public.generate_job_workflow();



-- Prevent changing shipment classification after workflow generation.
CREATE OR REPLACE FUNCTION public.prevent_job_mode_change_after_workflow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
    IF (
        NEW.mode IS DISTINCT FROM OLD.mode
        OR NEW.direction IS DISTINCT FROM OLD.direction
    ) AND EXISTS (
        SELECT 1
        FROM public.workflow_instances wi
        WHERE wi.job_id = OLD.id
    ) THEN
        RAISE EXCEPTION
            'Shipment mode or direction cannot be changed after workflow generation.';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER prevent_job_mode_change_after_workflow
BEFORE UPDATE OF mode, direction
ON public.jobs
FOR EACH ROW
EXECUTE FUNCTION public.prevent_job_mode_change_after_workflow();

-- Trigger functions are not directly callable by application users.
REVOKE ALL ON FUNCTION public.generate_job_workflow()
    FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.prevent_job_mode_change_after_workflow()
    FROM PUBLIC, anon, authenticated;
