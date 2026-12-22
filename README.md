# RTC Logistics — Operations Command Dashboard

A full-stack logistics operations dashboard built with Next.js, TypeScript, React and Supabase.

The platform centralizes logistics jobs and connects operational workflows, shipment tracking, documents, quotations and finance.

## Features

- Authentication and protected dashboard
- Customer management and centralized job records
- Job Command Centre
- My Work and Kanban Board
- Four automated workflow templates:
  - Sea Import
  - Sea Export
  - Air Import
  - Air Export
- Workflow task dependencies and automatic successor activation
- Workflow progress and audit logging
- Sea shipment tracking with container, booking, vessel and port details
- Air shipment tracking with MAWB, HAWB, flight and airport details
- Milestone timelines and automatic shipment status calculation
- Quotations, enquiries and finance
- Document uploads and review
- Communications activity log
- Reports and administration

## Technology

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS
- Supabase PostgreSQL, Authentication and Storage
- PostgreSQL functions and triggers

## Local Setup

1. Install dependencies: `npm install`
2. Create `.env.local` with:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. Review and apply database migrations in order:
   - `20261218000000_application_baseline.sql`
   - `20261218000100_auth_storage_security.sql`
   - `20261218000200_reference_data.sql`
   - `20261218000300_workflow_template_engine.sql`
   - `20261218000400_sea_carrier_tracking.sql`
   - `20261218000500_tracking_status_engine.sql`
4. Create an authentication user and configure an appropriate active profile.
5. Run `npm run dev`.
6. Open http://localhost:3000.

Do not reapply migrations already applied to the demonstration database. The baseline migrations have not been validated as a clean installation against a separate Supabase project.

## Workflow Architecture

Workflow templates define tasks, departments, default assignee roles and finish-to-start dependencies.

When an eligible job is created or updated, a database trigger selects the matching active template and generates a workflow instance, tasks and dependencies.

A database function validates task transitions, activates successors when prerequisites are completed and records audit activity.

## Tracking Architecture

Sea and Air Tracking support shipment registration, milestone timelines and ETA monitoring.

Shipment status is calculated from recorded milestones and ETA information. Supported statuses include pending, received, in transit, delayed, arrived and delivered.

**Limitation:** Milestones are manually entered in this assessment version. Automatic status calculation is implemented, but live carrier API integration and automatic carrier polling are not.

## Security

- Supabase authentication
- PostgreSQL Row Level Security
- Role-checked workflow transitions
- Audit logging
- Private document storage

Production deployment requires further security review, role provisioning, monitoring and backup configuration.

## Verification

Tested:
- All four workflow types
- Task start and completion
- Automatic dependency activation
- Sea and Air shipment registration
- Shipment milestone status progression
- ETA overdue detection and status recalculation
- Job Command Centre and dashboard modules
- Production build using `npm run build`

## Known Limitations

- No live carrier API integration.
- Communications logs activity but does not send email or WhatsApp messages.
- Gmail and ELMS integrations are not implemented.
- Quotation communication and acceptance are recorded manually.
- Administration is read-only.
- Employee assignment requires corresponding active employee profiles.
- Document access boundaries require further production review.

This is a functional assessment MVP, not a production-complete logistics platform.
