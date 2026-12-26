import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./admin.css";
import "./cms.css";

export const metadata: Metadata = {
  title: "FORMA Studio Admin",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin-area">{children}<Toaster position="bottom-right" /></div>;
}
