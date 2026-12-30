import Link from "next/link";
import { requireAdminPage } from "../../../features/auth/authorization";
import { AccountMenu } from "../../../features/auth/account-menu";
import { readAuthConfig } from "../../../features/auth/config";
import { DashboardBreadcrumbs, DashboardNavigation, MobileNavigation } from "../../../features/auth/dashboard-navigation";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminPage();
  const demo = readAuthConfig().mode === "read-only-demo";
  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <Link className="admin-brand" href="/admin">FORMA STUDIO</Link>
      <DashboardNavigation />
    </aside>
    <div className="admin-body">
      <header className="admin-top">
        <MobileNavigation />
        <span className="workspace-name">Studio workspace</span>
        <AccountMenu name={user.name} canChangePassword={!demo} />
      </header>
      <main className="admin-main">
        <DashboardBreadcrumbs />
        {demo && <p className="admin-demo">Read-only demo</p>}
        {children}
      </main>
    </div>
  </div>;
}
