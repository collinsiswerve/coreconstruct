# Project creation

The principal can choose **New project** at the top of Company health or Projects on desktop and mobile. The mobile Projects tab opens a searchable directory; a project name opens that project's overview.

## Planning navigation

The project overview's Planning card provides four actions in order: **Project details**, **Project documents**, **Project team**, and **Project program**. They open the dedicated project-details form, document register, team access screen and site/programme settings respectively. The selected project is retained. The card remains available after a budget is set; existing role and module restrictions still apply. Buttons use a two-column grid with a single-column layout for narrow or enlarged-text views. The content within these destinations will be refined separately.

## Intake page

The first form contains these fields in the requested order:

1. Project name
2. Client name
3. Client phone number
4. Client email
5. Client gender
6. Project status
7. Client manager
8. Project phase
9. Contract type
10. Start date

Project and client names are required. Other fields may remain blank until known. Phone and email use native contact input types. Gender is optional, with Not specified, Prefer not to say and Not applicable available. Status, phase and contract type are free text with suggestions; custom wording is retained. Client manager is a name or role responsible for the relationship, not an automatic membership assignment. Start date uses a native calendar date input and accepts past or future dates.

This page replaces the earlier New client / Existing client choice and optional location field. Location, prices, financial reporting mode and measured site progress remain available in project settings. Contract type describes the appointed service and is distinct from the contract's monetary value or fixed-price/open-book reporting mode.

## Persistence and review

Creation writes the project and all intake details atomically to the firm's saved workspace. Contact email, phone and start date feed the existing contact and programme fields. Gender, client manager and contract type are retained in project details. Project status and project phase are stored separately from measured physical progress and construction reporting stage, without inventing a percentage from a descriptive phase.

The principal and project PM can review the ten saved fields in the project's overview and choose Edit details to correct them. The same field layout is reused in the editor. Updating programme settings preserves the added profile fields. Profile edits record previous details in decision history so historical programme views retain the earlier start date.

A new unentered budget remains pending and displays Not set; it does not produce a false overspend alert. Entering a positive budget later confirms it. Leaving a budget edit blank preserves the existing amount. No invitations or messages are sent by project creation or by naming a client manager.

Existing records remain valid without a schema migration. Older clients can still use the previous quick-create API and explicit returning-client linkage. Sample or cross-firm source project IDs are rejected. Typing equal client names on the new intake page does not automatically merge identities or share records.

## Access and verification

Creation remains principal-only on the server. Existing project permissions govern editing. Only the principal and assigned PM receive the client gender field; foreman contact filtering and client-portal whitelists remain in force. Offline references do not produce financial totals.

Checks cover persisted intake and editing, retries, custom statuses/phases/contracts, optional fields, leap dates, malformed email/date rejection, atomic failure, cross-firm and role restrictions, profile preservation in programme edits, and the exact ten-field form order. Browser checks use fictional data at phone and desktop widths, including enlarged text. Physical Android interaction remains for the user's installed-app review.
