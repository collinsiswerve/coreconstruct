# CoreConstruct

CoreConstruct joins design control, site operations and client reporting for a Kenyan design and construction firm. This repository contains the executable pilot, automated checks, database migrations and test guide.

[Sign in to the hosted pilot](https://collinsiswerve.github.io/coreconstruct/login/) · [Completion report](docs/COMPLETION_REPORT.md) · [Test guide](docs/PILOT_CHECKLIST.md) · [Technical notes](docs/TECHNICAL_NOTES.md)

The hosted pilot is restricted to approved users. The application supports team invitations and assigned client accounts, but those people also need permission to enter the hosted Site. An invitation does not change hosting access.

## What you can test

- Firm branding, light/dark/sunlight themes, firm presets and non-destructive module switches with project overrides.
- Project briefs, plot coordinates, navigation, county/LR references, client contacts, reference currency and completion forecasts.
- A project team page for Architect, Engineer and QS names, progress, timelines, warnings and notes, with Foreman / Builder reserved for the next stage. See [Project team](docs/PROJECT_TEAM.md).
- Twelve project document sections with attachments and notes, typed or recorded client briefs, and discipline/sheet drawing revisions with current/superseded issues, stamped PDF downloads, site acknowledgements and exact-revision client design acceptance. See [Project documents](docs/PROJECT_DOCUMENTS.md).
- Daily attendance, full/half days, historical rates, BOQ work items, piece work, advances, wagebill submission, separate approval and confirmed payment records.
- BOQ CSV imports, measured progress and review signals for rates, labour budgets, purchase commitments and reported GPS evidence.
- Purchase orders, delivery photo/note review, stock issues/returns/wastage/adjustments/transfers, supplier invoice three-way matching and corrections.
- Internal costs and forecasts separated from fixed-price client figures; open-book clients receive approved cost totals plus the configured fee.
- Sequential client receipts, branded PDF downloads, authenticated QR status verification, publication controls and revocable client links.
- Versioned variations: scope, price and assessed programme impact change only when the exact sent revision is accepted.
- Offline field drafts with attachments, account/firm scoping, deliberate sync and retained conflicts. Approvals, payment records and client decisions require a connection.
- A weekly close checklist and project balances in **Pilot results**, with an owner-only recovery ZIP for records and uploaded files.

M-Pesa payouts, bank reconciliation, WhatsApp/email delivery, eTIMS submission, government identity verification and a multi-firm commercial launch are not activated. Payment entries acknowledge references checked by your firm; they do not move money. See the completion report for the precise remaining gaps.

## Start testing

Use the [test guide](docs/PILOT_CHECKLIST.md) with one project and fictional inputs first. In [the GitHub Pages demo](https://collinsiswerve.github.io/coreconstruct/?view=pilot&v=10), go to **Pilot results → Open sample weekly close** to load fictional attendance, an advance, a delivery note and an invoice. Check the weekly approvals and the current project balances there. For your own test project, the [Excel BOQ template](public/templates/boq-import.xlsx) and [CSV template](public/templates/boq-import.csv) are included.

Keep source code in GitHub and operational records in private storage. This repository intentionally excludes credentials, database contents, uploaded documents and exports. Its public visibility does not make your hosted workspace public.

## Run code checks

Requires Node.js 22.13 or newer and the pinned pnpm version in `package.json`.

```sh
corepack enable
corepack prepare pnpm@11.25.0 --activate
pnpm install --frozen-lockfile
pnpm test
pnpm run typecheck
pnpm run build
```

The test suite uses Node SQLite and a private object-storage test double. It does not need your production credentials. CI runs the same checks after pushes and pull requests.

`pnpm run dev` starts the local framework. The source uses the hosted platform's authenticated identity headers and D1/R2 bindings. A plain GitHub clone does not supply a production login gateway, database or file bucket. Use the hosted pilot for signed-in manual testing; read [technical notes](docs/TECHNICAL_NOTES.md) before deploying elsewhere. GitHub Pages cannot run this backend.

## Scope

This is a bounded pilot, with one JSON workspace per firm and application-enforced tenant/role checks. It is not the PostgreSQL/RLS commercial architecture proposed in the original PRD. Each workspace is capped at 950 KB of serialized records; uploads are separate and capped at 8 MB each. Original drawing PDFs may contain up to 80 pages.

The principal can export a recovery ZIP under **Settings → Workspace backup**. The [recovery drill and restore instructions](docs/PILOT_CHECKLIST.md#recovery-drill) cover the supported local restore and the items managed separately.

## Site Ultra

The [Site Ultra completion and acceptance record](docs/SITE_ULTRA_ACCEPTANCE.md) covers the dashboard date range, field log, role-aware entry sheet, client navigation and responsive checks. Physical-device and separate hosted-account acceptance remain listed explicitly.
