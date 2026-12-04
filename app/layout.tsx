import type { Metadata } from 'next';
import './globals.css';
import './workspace-design.css';
import './site-ultra.css';
import './company-health.css';
import './project-creation.css';
import 'leaflet/dist/leaflet.css';
import './project-details.css';
import './project-documents.css';
import './project-team.css';
export const metadata: Metadata = { title: 'CoreConstruct | Your site, in sync', description: 'Private construction operations: attendance, wagebills, expenses, approvals and weekly reporting.', robots: { index: false, follow: false }, icons: { icon: '/favicon.svg' } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" data-theme="site-ultra"><head>
    <link rel="manifest" href="/manifest.webmanifest?v=3" crossOrigin="use-credentials" />
  </head><body>{children}</body></html>;
}
