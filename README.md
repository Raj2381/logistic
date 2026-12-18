# RTC Logistics — Operations Command Dashboard

A logistics operations dashboard built with Next.js, TypeScript, React and Supabase.

## Implemented Modules

- Authentication and protected dashboard
- Overview and customer management
- Jobs and Job Command Centre
- Workflow tasks, dependencies and completion checks
- My Work and Kanban Board
- Quotes and Enquiries
- Finance: invoices, approvals, payments and expenses
- Documents: private uploads, review and downloads
- Communications activity log
- Reports and Analytics
- Read-only Administration

## Technology

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS
- Supabase PostgreSQL, Auth and Storage

## Setup

1. Install dependencies: `npm install`
2. Create `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. For a fresh Supabase project, apply these migrations in order:
   - `supabase/migrations/20261218000000_application_baseline.sql`
   - `supabase/migrations/20261218000100_auth_storage_security.sql`
   - `supabase/migrations/20261218000200_reference_data.sql`

   These migrations have not been tested against a separate clean Supabase project. Do not run them against the existing demonstration database.
4. Create a user through Supabase Authentication. The profile trigger assigns the default `operations_employee` role.
5. Promote your own initial administrator account using the Supabase SQL Editor.
6. Start with `npm run dev` and open http://localhost:3000.

## Security

- Supabase authentication and protected routes
- PostgreSQL Row Level Security
- Role-checked database RPC functions
- Audit logging
- Private document storage
- Database protection for operational and financial job closure

## Tested Workflows

- Job and shipment workflow execution
- Task completion and audit history
- Quotation approval and acceptance recording
- Invoice approval and payment reconciliation
- Operational completion and financial closure
- Document upload, management review and signed download
- Communication logging
- Reports and role-restricted administration access

## Known Limitations

Not implemented: external email delivery, WhatsApp messaging, carrier tracking, ELMS integration, automatic job creation after quotation acceptance, and automatic workflow generation for new jobs.

Communications records activity but does not send messages. Quotation sent and accepted statuses are recorded manually.

The Sea Import Standard template metadata is seeded, but automatic creation of its 12 tasks for new jobs is not implemented. Finish-to-start dependency activation is supported; other dependency types are not fully automated.

Administration is read-only. Document read access is not restricted by individual job or department.

## Verification

Both `npx tsc --noEmit` and `npm run build` passed in the development environment.

This is a functional assessment MVP, not a production-complete logistics platform.
