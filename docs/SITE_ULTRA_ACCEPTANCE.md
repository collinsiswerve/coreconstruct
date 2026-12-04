# Site Ultra completion — 3 December 2026

This continues the 18 November Site Ultra source and the 16 November design specification. The existing private Site and its audience are retained. All browser changes described below used fictional records in isolated browser storage.

## Completed

- Overview chart dates can be entered and applied. The selected range follows the address and browser history. Weekly approved gross costs exclude cash movements, unapproved records, other projects and undated opening balances. Partial weeks are clipped; payroll is assigned to its work-week start. The project KPI tiles explicitly show latest totals, independent of the chart period.
- Field log joins the selected project's weekly attendance, expenses, deliveries, photo evidence and actions. Staff can open the relevant records; evidence links open the authorised file directly.
- RFIs and tasks support overdue/open/completed filters, search, sorting and assigned-to-me. Filter preferences are partitioned by account, firm, project and view. Rows show references, responsible people and days overdue.
- New entry offers only the operations allowed by the role and enabled project modules. Site photo entry separates camera and file selection, captures location only on request, supports an exception reason, and saves privately for review using the existing upload and offline operation flow.
- Both shared entry dialogs keep edits after validation failures, focus the error summary, trap keyboard focus, isolate the background and restore focus. Cancel, Escape and backdrop dismissal confirm before discarding edits. Leaving or reloading the page warns about an unsaved form. An entry stays pinned to its original project and reporting week if browser history changes the underlying view.
- Permission changes clear protected in-memory state and stale offline reference data. Pending drafts retain their account and firm scope and still require server authorisation before sync.
- Role preview retains allowed views, reporting week, chart dates and Site Ultra. A restricted deep link falls back to a permitted view. The foreman overview shows physical progress and work queues without internal cost and profit tiles.
- Client navigation provides Updates, Documents, Payments and Decisions, with an explicit empty decision state. Sticky navigation height determines the anchor offset, including enlarged text.
- Mobile controls reflow at enlarged text sizes. Buttons wrap, panel actions stack, and the mobile dock uses two columns when large labels need more space.

## Verification

| Check | Evidence |
| --- | --- |
| Automated tests | 89 passed; no failures or skips. Includes existing server permissions, account/firm isolation, offline retry, finance, receipts and recovery coverage, plus range reconciliation, partial weeks, field-entry grants, field-log scoping and stale-reference removal. |
| TypeScript | `tsc --noEmit` passed. |
| Release outputs | Worker and browser demo builds passed. The Site publication workflow rebuilds the final source before packaging. |
| Responsive browser | Inspected the staff dashboard at 320, 390, 768, 1024 and 1440 CSS px. Tested 320 px with 200% text for staff and client views. Corrected observed horizontal overflow and crowded actions. |
| Entry workflow | Saved a fictional RFI and saw it in the project queue. Dismissing the discard confirmation retained the entered text. Background content was inert while the entry sheet was open. |
| Navigation | Applied a one-week chart range and verified the URL and chart scope. Opened the combined field log. Verified an overdue RFI filter after leaving and returning. |
| Roles and client view | Checked the foreman overview and entry choices in the browser preview. Verified the four client navigation destinations. These preview identities supplement the automated server tests; they are not separate hosted-account sign-off. |

## Manual acceptance still required

The design specification's physical iPhone/Android/tablet sunlight trial, VoiceOver/TalkBack checks, real-device camera/GPS permissions and separate named hosted-account acceptance need the intended users and devices. They are not claimed complete here. Existing production integrations, live payment execution and commercial-launch work remain outside this dashboard task; see the release tracker and technical notes.
