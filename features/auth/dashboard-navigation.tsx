"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { ArrowUpRight, LayoutDashboard, Users, CalendarDays, Calculator, Mail, Images, Tags, Layers, MessageSquare, Settings, ImageIcon, Menu, X } from "lucide-react";
import { contentSections } from "../content/model";

const sections = new Map([
  ["leads", "Leads"], ["consultations", "Consultations"], ["budget", "Budget packages"],
  ["notifications", "Email delivery"],
  ...Object.entries(contentSections).map(([key, section]): [string, string] => [key, section.title]),
  ["media", "Media library"],
]);

const icons = new Map([
  ["leads", Users], ["consultations", CalendarDays], ["budget", Calculator], ["notifications", Mail],
  ["projects", Images], ["categories", Tags], ["services", Layers], ["testimonials", MessageSquare],
  ["settings", Settings], ["media", ImageIcon],
]);

export function MobileNavigation() {
  const menu = useRef<HTMLDialogElement>(null);
  return <div className="mobile-admin">
    <button type="button" aria-haspopup="dialog" onClick={() => menu.current?.showModal()}><Menu size={19} /> Menu</button>
    <dialog ref={menu} aria-label="Studio navigation">
      <button type="button" onClick={() => menu.current?.close()}><X size={18} /> Close</button>
      <div onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("a")) menu.current?.close();
      }}><DashboardNavigation /></div>
    </dialog>
  </div>;
}

export function DashboardNavigation() {
  const path = usePathname();
  return <nav className="studio-nav" aria-label="Dashboard navigation">
    <Link href="/admin" aria-current={path === "/admin" ? "page" : undefined}><LayoutDashboard size={18} aria-hidden /> Overview</Link>
    {Array.from(sections, ([key, label]) => {
      const href = "/admin/" + key;
      const Icon = icons.get(key);
      return <Link key={key} href={href} aria-current={path === href ? "page" : path.startsWith(href + "/") ? "location" : undefined}>{Icon && <Icon size={18} aria-hidden />}{label}</Link>;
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
