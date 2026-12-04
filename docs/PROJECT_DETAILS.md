# Project location and design details

The Planning card's Project details action opens a dedicated page for the selected project. Project details is also available in the project navigation. The original intake information and its editor remain available in the overview.

The new page contains county, exact location, architectural style, total built-up area in square metres, and nature of project. Style and nature accept custom text alongside suggestions. Optional blank values remain unknown rather than becoming zero area. Information buttons beside each field expand short hints and support touch, keyboard and screen readers.

Exact location includes a descriptive address or plot reference and an optional map pin. The interactive map supports tapping to place a pin, dragging to adjust, zoom/pan, and keyboard placement at the map centre with Enter. Latitude and longitude are also editable directly. Use my current location requests device permission only after the user chooses it; device accuracy is displayed and the user can check or adjust the point. Clear pin removes both coordinates. The selected point can be opened in OpenStreetMap. Map loading problems do not prevent coordinate entry or saving other details.

The browser loads Leaflet only when this page opens. OpenStreetMap tile requests use HTTPS, visible attribution, normal browser caching and origin referrers; there is no bulk tile download or offline map prefetch. The initial Kenya map view is not stored as a selected project location.

The new project.details.update command writes only location, pin, county, architectural style, built-up area and project nature. It preserves client intake, programme dates, finance, modules, geofence radius and other project settings. Text lengths, positive area with at most two decimal places, and coordinate pairs/ranges are validated on the server. Invalid changes fail atomically. The principal and assigned PM can save; other roles cannot. The usual workspace version and retry protections apply. Existing records need no migration.

Verification includes API persistence and reload, zero and boundary coordinates, partial or malformed pin rejection, area validation, deliberate clearing, custom descriptions, preservation of other settings, replay/conflict handling and project/firm role boundaries. Browser acceptance uses fictional data at phone widths and enlarged text; actual handset location permission and GPS accuracy remain for the user's device trial.
