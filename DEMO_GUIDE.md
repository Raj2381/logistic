# RTC Logistics — Assessment Demo Guide

Suggested presentation duration: 8–12 minutes.

## 1. Dashboard Overview
- Sign in to the application.
- Show operational summary cards and recent jobs.
- Explain how the centralized job record connects different departments.

## 2. Job Command Centre
- Open Jobs and select an existing job.
- Show customer details, shipment mode, direction and destination.
- Explain workflow progress and task dependencies.

## 3. Workflow Automation
Demonstrate one prepared job from each workflow type if time permits:
- Sea Import
- Sea Export
- Air Import
- Air Export

Show:
1. The generated workflow.
2. The initial ready task.
3. Starting and completing a task.
4. Automatic activation of the next eligible dependent task.

Architecture:
Workflow templates define reusable tasks and finish-to-start dependencies. A database trigger generates the workflow when an eligible job is created or updated. A database function validates task transitions, activates eligible successor tasks and records audit activity.

## 4. Shipment Tracking

Sea Tracking:
- Carrier and container information.
- Booking and bill of lading.
- Vessel, voyage and port information.
- Milestone timeline.

Air Tracking:
- Airline information.
- MAWB and HAWB.
- Flight number.
- Origin and destination airport codes.
- Milestone timeline.

Demonstrate shipment progression:
- Received
- In transit
- Arrived
- Delivered

Explain that milestone entries are manual, while shipment status calculation is automated. Live carrier API integration is not implemented.

## 5. Supporting Modules
Briefly demonstrate:
- My Work and Kanban.
- Quotations and Enquiries.
- Documents.
- Finance.
- Reports.
- Communications activity log.

Clarify that communications currently records activity but does not send external messages.

## 6. Technical Architecture

Technology:
- Next.js and React frontend.
- TypeScript.
- Tailwind CSS.
- Supabase Authentication.
- PostgreSQL database.
- Supabase Storage.
- Database functions and triggers.

Suggested explanation:

"The job is the central entity in the application. When an eligible job is created or updated, a database trigger selects the appropriate workflow template based on its mode and direction. It generates a workflow instance and copies its tasks and dependencies. A database function validates task transitions and activates dependent tasks when their prerequisites are complete. Shipment milestones and ETA information are used to calculate shipment tracking status."

## 7. Limitations and Future Enhancements
- Live carrier API integrations.
- Automated email and WhatsApp communication.
- Gmail and ELMS integration.
- Advanced employee assignment.
- Expanded administration and access controls.
- Production monitoring and security hardening.

## Final Demo Checklist
- [ ] Confirm login works.
- [ ] Open the dashboard before presenting.
- [ ] Keep prepared jobs available.
- [ ] Keep one workflow with a ready and dependent task.
- [ ] Keep one Sea and one Air shipment with milestone history.
- [ ] Do not expose `.env.local` or credentials.
- [ ] Confirm the application server is running.
