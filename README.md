# Jobnme frontend

Use Node 22.23.5/npm 10.9.9: `npm ci`, then `npm run check`. Type checks regenerate Next route types before TypeScript; build errors are not suppressed.

Set server-only `CORE_API_ORIGIN` to the core API origin (local `http://localhost:5000`; production HTTPS). Existing `NEXT_PUBLIC_API_URL` is a build-validation/fallback origin, with no `/api` suffix or credentials. Production builds require it to be HTTPS. Browser requests use only same-origin `/api`; the server proxy forwards the HttpOnly session cookies. No localStorage token or role authorizes a request.

The staff/portal workspace uses `session-task-v1`: managed login/recovery/MFA, scoped requests and detail, owner/VA manual intake/notes, owner member roles. See the sibling Task Manager repository's API contract and `TaskManager-BE/docs/AUTHENTICATION.md` for setup/limitations. No public role grants or completed invitations feature exist. Staff sessions require MFA; hosted Auth/email/cookie verification is still pending.

Only the Task Manager core is the backend. Legacy billing APIs and payment claims do not establish settlement; billing is unavailable until the finance workflow is implemented. Other legacy dashboard workflows are unavailable. Public website forms and business integrations still have separate unfinished tickets; this checkpoint is not launch-ready. Do not activate archived n8n flows with staff credentials.

The additive `website-intake-v1` extension now connects Contact/Hire/partner receipts and the owner/VA website inbox. See `TaskManager-BE/docs/WEBSITE_INTAKE.md` in the Task Manager repository for the explicit private website origin/organization settings. Careers links to partner intake; fake newsletter signup is removed. Vetting, quotes, notifications, privacy/retention approval and hosted launch checks remain incomplete.

Current extension: `employee-review-v1` / migration0005. Owner/VA employee evidence and availability plus human draft authoring/versioned internal review are connected in both workspaces. See `TaskManager-BE/docs/EMPLOYEE_DRAFT_REVIEW.md` in the Task Manager repository. Approval sends nothing; changed/inactive/expired employee evidence requires new review. Paid AI, marketplace sending, real provider/account verification and production launch remain disabled/unverified.

Current extension `generation-controls-v1` / migration0006 adds explicit generation requests, owner-reviewed prices/limits, atomic cost holds, usage reconciliation and evidence-bound unreviewed AI drafts. Runtime transport is disabled by default. Read `TaskManager-BE/docs/GENERATION_CONTROLS.md` in the Task Manager repository before provisioning a separate draft.generate worker; no provider access/pricing is assumed. Internal review still sends nothing.

Direct conversation extension: `conversation-takeover-v1` / migration0007. Explicit same-tenant client binding, portal/manual inbound history, VA attention and human control are connected in both dashboards. Client replies invalidate prior AI work/review; paid unknown holds remain. Outbound/marketplace transports and external alerts are unfinished. The newer notification extension adds durable in-app reminders. See the core `docs/CONVERSATIONS.md` runbook.

Durable in-app notifications: `durable-notifications-v1` / migration0008. Reply/follow-up intent is persisted before async processing; a separately configured notification.process worker publishes records with current recipient checks. Both dashboards expose Notifications and owner job audit/replay. Personal read, conversation acknowledgment and follow-up completion remain separate. Slack/email/client sends remain unavailable; see the core `docs/NOTIFICATIONS.md` runbook.

Direct human portal reply extension: `direct-portal-v1` / migration0009. The assigned active VA saves/reviews/explicitly posts a versioned reply; the bound client sees posted thread entries and may explicitly mark read. No email/marketplace delivery or automatic agreement/payment transition. See core `docs/DIRECT_PORTAL.md`.

Direct quotes: API contract `direct-quotes-v1`, schema `0010_direct_quotes.sql`. Explicit human offer and exact-version client acceptance are local records; payment/project conversion remain unavailable. See the core backend `docs/DIRECT_QUOTES.md`.

Direct project setup: `direct-projects-v1` / `0011_direct_projects.sql`. Owner/current assigned VA explicitly converts an accepted direct quote into one project and blocked-funding task. Payment and work remain pending; see the core backend `docs/DIRECT_PROJECTS.md`.

Private partner review: `partner-review-v1` / `0012_partner_review.sql`. Versioned staff decisions and owner evidence link an application to an existing authorized freelancer account; onboarding, terms/NDA, funding and assignment stay separate. See core `docs/PARTNER_REVIEW.md`.

Approved onboarding documents: `onboarding-documents-v1` / `0013_onboarding_documents.sql`. Owners publish actual approved terms/NDA without legal defaults; the bound freelancer explicitly acknowledges exact versions. Private review evidence, invitation delivery, project permissions, funding and work authorization remain separate. See core `docs/ONBOARDING_DOCUMENTS.md`.

Project-specific permissions: `project-permissions-v1` / `0014_project_permissions.sql`. Private owner-reviewed subcontracting/access scope, client/source approval evidence, expiry and immutable history for an existing project and bound freelancer. No file/project/work access grant; onboarding, funding and assignment remain separate. See core `docs/PROJECT_PERMISSIONS.md`.

Reported funding evidence: `funding-reports-v1` / `0015_funding_reports.sql`. Owner/finance preserve original money/source/account/reference and review immutable reported evidence. Internal checks do not establish provider reconciliation, available funds, payment/release/payout or work authorization. See core `docs/FUNDING_REPORTS.md`.
