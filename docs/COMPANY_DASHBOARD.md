# Principal company dashboard

The principal's default landing screen is Company health. A deliberate project link still opens its requested view. The brand/home control and the mobile Company tab return to the company view. Project details and entries remain separate.

## Figures and reporting scope

- The live view includes all real projects in the current firm, including completed projects. Sample records are excluded unless the principal selects the separate Sample projects view. The standalone fictional demo includes its rehearsal projects and identifies itself as sample data.
- All time, yearly, monthly and Monday-based weekly periods use Africa/Nairobi dates. Current periods stop at today. Historical periods stop at their calendar end. Period controls and dates follow the URL and browser back/forward navigation.
- Profit is earned revenue minus approved project costs, additional staff costs and allocated overhead from dated finance reviews. Cash received is not earned revenue. Unrecorded costs, tax and unallocated firm overhead are outside this operational result.
- All-time profit uses the latest dated review up to the cutoff for each project. Earlier review snapshots are recovered from the existing decision history; no new storage binding or schema migration is required.
- Period profit requires a closing review inside the period and an opening review on the day immediately before it. A project first beginning inside the period starts from zero. A completed project with no subsequent costs or certified billing contributes zero to later periods. Existing incomplete histories remain unreported rather than assigning an entire lifetime result to one month or week.
- The screen states review coverage and dates. A partial result is a reviewed subtotal, not the firm's complete result. A partial zero is displayed as unreported, not break-even. Costs or commitments changing after a review trigger a review cue.
- Client receipts, payments and worker advances use their entered dates and exclude voids/reversals. Approved costs use expense dates and wagebill work-week starts. Supplier invoice costs are already linked expenses and are not counted again. Undated opening amounts appear only in all-time totals, not period movements or the dated cash chart. Historical cash/cost figures reflect the current corrected ledger.

## Programme and progress

Site & brief now accepts an agreed completion target separately from the PM completion forecast. Existing project configurations preserve their target when older clients omit the new field. Both dates must be valid and cannot precede the start date. Existing project permissions apply.

- Approved completion-affecting variations extend the target and forecast. Historical programme views rewind later configuration changes using their decision-history snapshots and ignore variations accepted after the cutoff.
- A forecast beyond the target is Off track. Incomplete work past the target is Overdue, with the day count shown.
- At risk means actual progress is over 10 percentage points behind a straight-line elapsed-time guide. It is a signal for review, not critical-path scheduling.
- An update older than 14 days is Update needed. Missing start/completion dates are Dates needed. A future start is Not started. A reported 100% is Complete.
- Without an agreed target, the current forecast is explicitly identified as the plan reference. Historical progress uses dated reports and project-update snapshots; current values are not copied backwards into unknown periods.
- The delivery ring is the equally weighted average of known active-site progress. Its coverage is stated. Completed sites are counted separately.

## Interface and access

Large result figures lead the page, followed by delivery, receipts/payments/costs, cash trends and the project comparison. Green, red, amber and neutral states always have text labels or icons. The chart has selectable periods, spoken values and an exact-data table. Search, filters, sorting, finance and programme drill-downs provide the next action.

The layout uses restrained surfaces, clear hierarchy, 44px minimum controls and responsive segmented periods. A labelled New project action appears above the headline figures on phones and in the desktop heading. The Projects screen and mobile Projects tab provide a direct directory. At 200% text, period/date controls reflow instead of overlapping. No chart package or external data integration was added.

Only the principal can open company results. Existing server filtering continues to restrict project finance and historical audit snapshots. The company view requires an online workspace; stripped offline reference records never become misleading zero financial totals.

## Verification

Automated checks include multi-project reconciliation, opening balances, cash/advance separation, missing historical cutoffs, revised reviews, leap months and cross-year weeks, dated progress, approved time changes, programme validation, role filtering and a saved-database/API finance cycle. Browser checks used fictional records only: all four period controls, history navigation, loss filters, project drill-downs, programme saving, principal/foreman visibility, 320/390/768/1024px responsive frames and 320px at 200% text. The enlarged period and native month control overflow found during review was corrected and checked again.

Physical Android installation has been confirmed by the user for the preceding release. This dashboard's physical-device interaction and TalkBack acceptance remain for the user's handset trial.
