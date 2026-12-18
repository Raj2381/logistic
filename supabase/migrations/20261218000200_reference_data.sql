-- RTC Logistics reference data.
-- Does not include customers, employees, jobs or demonstration transactions.

INSERT INTO public.departments (id, name)
VALUES
    ('7498d83e-b398-40d9-b04f-c23379247a5e', 'Accounts'),
    ('d5354ed5-dc51-4268-914d-8942c768ed53', 'Customs'),
    ('6e8bc89a-53be-4d37-b5de-a8bb0e30f858', 'Documentation'),
    ('64a374fb-1acd-4e7f-9729-43f6ca91c4af', 'Management'),
    ('22e80e50-da66-428b-9b09-847595d88785', 'Operations'),
    ('18696627-2981-41ae-8c3c-d61e598ee71e', 'Transport')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workflow_templates (
    id, name, mode, direction, version, description, is_active
)
VALUES (
    '8cb629c9-f3f6-4117-828f-2334e4e40692',
    'Sea Import Standard',
    'sea',
    'import',
    1,
    'Standard workflow for sea import shipments, covering documentation, customs clearance, delivery and financial reconciliation.',
    true
)
ON CONFLICT (id) DO NOTHING;
