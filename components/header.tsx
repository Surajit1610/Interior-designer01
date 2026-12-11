"use client";

import { useRef } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { navigation } from "../data/studio";

export function Wordmark() {
  return <span className="wordmark">FORMA<span>STUDIO</span></span>;
}

export function Header() {
  const menu = useRef<HTMLDialogElement>(null);

  return <header className="site-header wrap">
    <a href="#top" aria-label="FORMA Studio home"><Wordmark /></a>
    <nav className="desktop-nav" aria-label="Main navigation">
      {navigation.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
    </nav>
    <a href="#contact" className="header-contact">Start a project <ArrowUpRight size={15} /></a>
    <button type="button" className="menu-toggle" aria-haspopup="dialog" aria-controls="mobile-menu" onClick={() => menu.current?.showModal()}><Menu size={22} /> Menu</button>
    <dialog ref={menu} id="mobile-menu" className="mobile-menu" aria-label="Site menu">
      <div className="menu-top"><Wordmark /><button type="button" onClick={() => menu.current?.close()} aria-label="Close menu"><X size={24} /></button></div>
      <nav aria-label="Mobile navigation">{navigation.map(([label, href]) => <a key={href} href={href} onClick={() => menu.current?.close()}>{label}<ArrowUpRight size={24} /></a>)}</nav>
      <a className="text-link" href="#contact" onClick={() => menu.current?.close()}>Start a project <ArrowUpRight size={16} /></a>
    </dialog>
  </header>;
}

