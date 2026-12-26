"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, LayoutDashboard } from "lucide-react";
import { contentSections } from "../content/model";

const sections = new Map([
  ["leads", "Leads"], ["consultations", "Consultations"], ["budget", "Budget packages"],
  ["notifications", "Email delivery"],
  ...Object.entries(contentSections).map(([key, section]): [string, string] => [key, section.title]),
  ["media", "Media library"],
]);

export function DashboardNavigation() {
  const path = usePathname();
  return <nav aria-label="Dashboard navigation">
    <Link href="/admin" aria-current={path === "/admin" ? "page" : undefined}><LayoutDashboard size={18} aria-hidden /> Overview</Link>
    {Array.from(sections, ([key, label]) => {
      const href = "/admin/" + key;
      return <Link key={key} href={href} aria-current={path === href ? "page" : path.startsWith(href + "/") ? "location" : undefined}>{label}</Link>;
    })}
    <Link href="/">View website <ArrowUpRight size={15} aria-hidden /></Link>
  </nav>;
}

export function DashboardBreadcrumbs() {
  const [, , section, record, action] = usePathname().split("/");
  const label = sections.get(section);
  if (!label) return null;
  const current = action === "preview" ? "Preview" : record === "new" ? "New record" : "Record details";
  return <nav aria-label="Breadcrumb" className="admin-breadcrumb">
    <Link href="/admin">Overview</Link><span aria-hidden="true">/</span>
    {record ? <><Link href={"/admin/" + section}>{label}</Link><span aria-hidden="true">/</span>
      <span aria-current="page">{current}</span></> : <span aria-current="page">{label}</span>}
  </nav>;
}
