import type { Metadata } from "next";
import { AdminShell } from "./AdminShell";
import "./admin.css";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className="admin-root"><AdminShell>{children}</AdminShell></div>;
}
