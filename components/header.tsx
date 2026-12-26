"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import type { DisplayImage } from "../features/content/model";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { navigation } from "../data/studio";

export function Wordmark({ name = "FORMA Studio", logo }: { name?: string; logo?: DisplayImage }) {
  if (logo) return <Image className="studio-wordmark-image" src={logo.src} alt={name} width={160} height={50} />;
  if (name !== "FORMA Studio") return <span className="wordmark">{name}</span>;
  return <span className="wordmark">FORMA<span>STUDIO</span></span>;
}

export function Header({ name = "FORMA Studio", logo, showAdminDashboard = false }: {
  name?: string; logo?: DisplayImage; showAdminDashboard?: boolean;
}) {
  const menu = useRef<HTMLDialogElement>(null);

  return <header className="site-header wrap">
    <a href="#top" aria-label={`${name} home`}><Wordmark name={name} logo={logo} /></a>
    <nav className="desktop-nav" aria-label="Main navigation">
      {navigation.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
    </nav>
    {showAdminDashboard
      ? <Link href="/admin" className="header-contact" prefetch={false}>Admin dashboard <ArrowUpRight size={15} /></Link>
      : <a href="#contact" className="header-contact">Start a project <ArrowUpRight size={15} /></a>}
    <button type="button" className="menu-toggle" aria-haspopup="dialog" aria-controls="mobile-menu" onClick={() => menu.current?.showModal()}><Menu size={22} /> Menu</button>
    <dialog ref={menu} id="mobile-menu" className="mobile-menu" aria-label="Site menu">
      <div className="menu-top"><Wordmark name={name} logo={logo} /><button type="button" onClick={() => menu.current?.close()} aria-label="Close menu"><X size={24} /></button></div>
      <nav aria-label="Mobile navigation">{navigation.map(([label, href]) => <a key={href} href={href} onClick={() => menu.current?.close()}>{label}<ArrowUpRight size={24} /></a>)}</nav>
      <a className="text-link" href="#contact" onClick={() => menu.current?.close()}>Start a project <ArrowUpRight size={16} /></a>
      {showAdminDashboard && <Link href="/admin" className="text-link" prefetch={false} onClick={() => menu.current?.close()}>
        Admin dashboard <ArrowUpRight size={16} />
      </Link>}
    </dialog>
  </header>;
}

