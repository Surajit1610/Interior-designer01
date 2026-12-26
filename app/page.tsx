import Link from "next/link";
import { whatsappLink } from "../features/content/whatsapp";
import type { Metadata } from "next";
import { connection } from "next/server";
import { ArrowDown, ArrowUpRight, Plus } from "lucide-react";
import { Header, Wordmark } from "../components/header";
import { Cinematic } from "../components/cinematic";
import { Inquiry } from "../components/inquiry";
import { Services } from "../components/services";
import { Visual } from "../components/visual";
import { journal, navigation, process, studio } from "../data/studio";
import { databaseContentEnabled, getHomeContent, siteOrigin } from "../features/content/public-data";
import { headers } from "next/headers";
import { requireAdmin } from "../features/auth/authorization";

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getHomeContent();
  const origin = siteOrigin();
  return { title: settings.seo?.title ?? `${settings.name} | Interior & Spatial Design`,
    description: settings.seo?.description ?? "Thoughtful residential and commercial interiors.",
    alternates: origin ? { canonical: origin } : undefined };
}

export default async function Home() {
  await connection();
  const { projects, settings, services, spotlight, comparison, testimonials } = await getHomeContent();
  const [lead, ...index] = projects;
  const connected = databaseContentEnabled();
  const admin = connected ? await requireAdmin(await headers()).catch(() => null) : null;
  const whatsapp = whatsappLink(settings.whatsappNumber);
  const hasStudioContact = settings.publicEmail || settings.publicPhone || whatsapp
    || settings.address || settings.openingHours || settings.mapUrl;
  const originalSpotlight = spotlight?.image?.src === "/images/stillwood.webp";
  const spotlightDetail = originalSpotlight
    ? { src: "retreat-detail", alt: "Hand-thrown bowl on a deep oak window ledge overlooking the forest", caption: "Oak window seat · Detail study" }
    : spotlight?.gallery[0] && { ...spotlight.gallery[0], caption: spotlight.gallery[0].alt };

  return <>
    <a className="skip-link" href="#content">Skip to content</a>
    <div className="hero" id="top">
      <Visual image="hero" alt="Linen seating and walnut beams in a warm plaster living room" sizes="100vw" className="hero-image" preload />
      <div className="hero-shade" />
      <Header name={settings.name} logo={settings.logo} showAdminDashboard={Boolean(admin)} />
      <div className="hero-content wrap">
        <p className="eyebrow hero-enter">Interior &amp; spatial design studio</p>
        <h1><span className="hero-line"><span>Interiors shaped</span></span>{" "}<span className="hero-line"><span><em>by light.</em></span></span></h1>
        <p className="hero-copy hero-enter">{settings.description}</p>
        <div className="hero-actions hero-enter"><a className="button button-light" href="#work">Explore our work <ArrowUpRight size={17} /></a><a className="hero-secondary" href="#contact">Start a project</a></div>
      </div>
      <div className="hero-foot wrap"><a className="eyebrow" href="#content"><ArrowDown size={14} /> Scroll to explore</a><span className="eyebrow">AI concept visualization</span></div>
    </div>
    <main id="content">
      <section className="manifesto band wrap" aria-labelledby="manifesto-title">
        <p className="eyebrow side-label">The FORMA philosophy</p>
        <h2 id="manifesto-title">A space begins with how it’s used.</h2>
        <div className="manifesto-copy"><p>Where the morning light falls. What needs to be within reach. How people gather and move. These are the details we start with.</p><a className="text-link" href="#studio">Meet the studio <ArrowUpRight size={16} /></a></div>
      </section>

      <section className="work band wrap" id="work" aria-labelledby="work-title">
        <div className="section-head"><h2 id="work-title">Selected work</h2><p>{projects.every((project) => project.isDemo) ? "Residential and commercial concepts shown through AI visualizations." : "Residential and commercial interiors."}</p></div>
        {lead && <article className="project project-lead" id={lead.slug}>
          {lead.image && <Visual image={lead.image.src} alt={lead.image.alt} sizes="(max-width: 760px) 92vw, (max-width: 1000px) 87vw, 60vw" className="lead-room" />}
          <div className="lead-notes">
            <p className="project-category">{lead.category}</p>
            <h3>{lead.name}</h3>
            <p>{lead.image?.src === "/images/ivory.webp" ? "Keeping the seating below the windowsill lets daylight travel across the limestone floor." : lead.description}</p>
            <details className="project-details">
              <summary className="lead-summary" aria-label={`Explore project: ${lead.name}`}>Explore project <Plus size={17} /></summary>
              <p className="project-description">{lead.description}{connected && <> <Link className="text-link" href={`/projects/${lead.slug}`}>View project</Link></>}</p>
            </details>
            {lead.image?.src === "/images/ivory.webp" && <figure><Visual image="vessel" alt="Ceramic vessel and branches casting shadows on plaster" sizes="(max-width: 760px) 85vw, 25vw" /><figcaption>Material study · Plaster and ceramic</figcaption></figure>}
          </div>
        </article>}
        {index.length > 0 && <div className="project-grid" aria-label="More project concepts">
          {index.map((project) => <article key={project.slug} className={`project project-${project.slug}`} id={project.slug}>
            <details className="project-details">
              <summary aria-label={`Explore project: ${project.name}`}>
                {project.image && <Visual image={project.image.src} alt={project.image.alt} sizes="(max-width: 480px) 89vw, (max-width: 900px) 44vw, 30vw" />}
                <div className="project-caption"><div><p className="project-category">{project.category}</p><h3>{project.name}</h3></div><Plus size={19} aria-hidden="true" /></div>
              </summary>
              <p className="project-description">{project.description}{connected && <> <Link className="text-link" href={`/projects/${project.slug}`}>View project</Link></>}</p>
            </details>
          </article>)}
        </div>}
        {connected && projects.length > 0 && <Link className="text-link" href="/projects">All projects <ArrowUpRight size={16} /></Link>}
      </section>

      {spotlight?.image && <section className="signature" aria-labelledby="signature-title">
        <div className="signature-head wrap"><p className="eyebrow">In focus</p><h2 id="signature-title">{originalSpotlight && spotlight.name === "Stillwood Retreat" ? <>Stillwood <em>Retreat</em></> : spotlight.name}</h2></div>
        <figure className="signature-frame">
          <Visual image={originalSpotlight ? "signature" : spotlight.image.src} alt={originalSpotlight ? "Oak-framed living room looking toward a wooded landscape" : spotlight.image.alt} sizes="100vw" />
        </figure>
        <div className="signature-foot wrap">
          <div className="signature-copy"><p className="eyebrow">{spotlight.category}</p><p>{originalSpotlight ? "Deep oak window reveals frame the trees and give the room a place to sit close to the glass." : spotlight.description}</p><Link className="text-link" href={connected ? `/projects/${spotlight.slug}` : `#${spotlight.slug}`}>{originalSpotlight ? "Explore Stillwood" : "Explore project"} <ArrowUpRight size={16} /></Link></div>
          {spotlightDetail && <figure className="signature-detail"><Visual image={spotlightDetail.src} alt={spotlightDetail.alt} sizes="(max-width: 760px) 92vw, 50vw" /><figcaption>{spotlightDetail.caption}</figcaption></figure>}
        </div>
      </section>}

      {comparison && <section className="transformation band wrap" id="before-after" aria-labelledby="transformation-title">
        <div className="section-head">
          <h2 id="transformation-title">Before &amp; <em>After</em></h2>
          <p>{comparison.project.name}{comparison.project.isDemo && " · AI concept visualization"}</p>
        </div>
        <div className="transformation-grid">
          <figure>
            <Visual image={comparison.before.src} alt={comparison.before.alt} sizes="(max-width: 680px) 90vw, 44vw" />
            <figcaption>Before</figcaption>
          </figure>
          <figure>
            <Visual image={comparison.after.src} alt={comparison.after.alt} sizes="(max-width: 680px) 90vw, 44vw" />
            <figcaption>After</figcaption>
          </figure>
        </div>
      </section>}

      <Services services={services} detailLinks={connected} />

      <section className="process band wrap" aria-labelledby="process-title">
        <div className="process-head"><h2 id="process-title">How we work</h2><figure><Visual image="plan" alt="Drawings and cut stone samples on an oak worktable" sizes="(max-width: 760px) 92vw, 30vw" /><figcaption>Concept study · Layout and materials</figcaption></figure></div>
        <ol>{process.map(([title, copy], index) => <li key={title}><span>{String(index + 1).padStart(2, "0")}</span><div><h3>{title}</h3><p>{copy}</p></div></li>)}</ol>
      </section>

      <section className="studio band" id="studio" aria-labelledby="studio-title">
        <div className="wrap studio-grid">
          <div className="studio-text"><h2 id="studio-title">The studio</h2><p>FORMA designs interiors for homes, workplaces and hospitality. We develop the plan, lighting and storage alongside the finishes and furniture, so the room feels considered from the way you enter to the things you touch.</p><a className="text-link" href="#contact">Work with the studio <ArrowUpRight size={16} /></a></div>
          <figure className="studio-photo"><Visual image="studio" alt="Warm studio workspace with a long table and material boards" sizes="(max-width: 760px) 92vw, 55vw" /><figcaption>Studio workspace visualization</figcaption></figure>
          <div className="material-note"><Visual image="materials" alt="Linen folds against honed stone and warm oak" sizes="(max-width: 480px) 35vw, 22vw" /><div><h3>Material notes</h3><p>Honed stone, open-grain timber and unbleached linen catch light differently. We choose them for how they feel in the hand and how they age.</p><p className="project-category">Stone, linen and timber · Concept study</p></div></div>
        </div>
      </section>

      {testimonials.length > 0 && <section className="wrap band" aria-labelledby="testimonials-title">
        <div className="section-head"><h2 id="testimonials-title">Testimonials</h2></div>
        <div className="testimonial-grid">{testimonials.map((item, index) => <figure key={`${item.name}-${index}`}>
          {item.image && <Visual image={item.image.src} alt={item.image.alt} sizes="144px" />}
          <blockquote>{item.content}</blockquote>
          <figcaption>{item.name}{item.rating && ` · ${item.rating}/5`}{item.isDemo && " · Fictional testimonial"}{item.project && <> · <Link href={`/projects/${item.project.slug}`}>{item.project.title}</Link></>}</figcaption>
        </figure>)}</div>
      </section>}

      <section className="journal wrap band" aria-labelledby="journal-title">
        <h2 id="journal-title">Field notes</h2>
        <div>{journal.map(([title, copy]) => <details key={title}><summary>{title}<Plus size={17} /></summary><p>{copy}</p></details>)}</div>
      </section>

      <section className="contact band" id="contact" aria-labelledby="contact-title"><div className="wrap contact-grid">
        <div><p className="eyebrow">Project inquiries</p><h2 id="contact-title">Tell us about your space.</h2><p>Share what you’d like to change and when you’d like to start.</p><div className="contact-links"><Link className="text-link" href="/consultation">Request a consultation <ArrowUpRight size={16} /></Link>
            <Link className="text-link" href="/estimate">Estimate your budget <ArrowUpRight size={16} /></Link></div>
          {hasStudioContact && <section className="studio-contact" aria-labelledby="studio-contact-title">
            <h3 id="studio-contact-title">Contact the studio</h3>
            {(settings.publicEmail || settings.publicPhone || whatsapp) && <ul className="studio-contact-links">
              {settings.publicEmail && <li><a href={`mailto:${settings.publicEmail}`}>{settings.publicEmail}</a></li>}
              {settings.publicPhone && <li><a href={`tel:${settings.publicPhone}`}>Call {settings.publicPhone}</a></li>}
              {whatsapp && <li><a href={whatsapp}>Chat on WhatsApp <ArrowUpRight size={14} aria-hidden /></a></li>}
            </ul>}
            {(settings.address || settings.openingHours || settings.mapUrl) && <div className="studio-location">
              <h4>Studio location</h4>
              {settings.address && <address>{settings.address}</address>}
              {settings.openingHours && <p>{settings.openingHours}</p>}
              {settings.mapUrl && <a className="text-link" href={settings.mapUrl}>Open in Google Maps <ArrowUpRight size={16} aria-hidden /></a>}
            </div>}
          </section>}
        </div><Inquiry />
      </div></section>
    </main>
    <footer className="footer wrap">
      <div className="footer-top"><nav aria-label="Footer navigation">{navigation.map(([name, href]) => <a key={href} href={href}>{name}</a>)}</nav><p>{settings.publicEmail ? <a href={`mailto:${settings.publicEmail}`}>{settings.publicEmail}</a> : <>{studio.email} <span>(placeholder)</span></>}</p><a className="text-link" href="#top">Back to top <ArrowUpRight size={16} /></a></div>
      <div className="footer-signature" aria-label={settings.name}><Wordmark name={settings.name} logo={settings.logo} /></div>
      {(settings.address || settings.openingHours || settings.publicPhone || settings.whatsappNumber || settings.socialLinks.length > 0 || settings.mapUrl) && <div className="footer-business">
        {settings.address && <span>{settings.address}</span>}{settings.openingHours && <span>{settings.openingHours}</span>}
        {settings.publicPhone && <a href={`tel:${settings.publicPhone}`}>{settings.publicPhone}</a>}
        {whatsapp && <a href={whatsapp}>WhatsApp</a>}
        {settings.mapUrl && <a href={settings.mapUrl}>Directions</a>}{settings.socialLinks.map(({ label, url }) => <a key={`${label}-${url}`} href={url}>{label}</a>)}
      </div>}
      <div className="footer-bottom eyebrow"><span>© 2026 {settings.name}</span><span>Interior &amp; spatial design</span>
        {connected && <Link className="footer-admin" href={admin ? "/admin" : "/admin/login"} prefetch={false}>
          {admin ? "Admin dashboard" : "Admin sign in"}
        </Link>}
      </div>
    </footer>
    <Cinematic />
  </>;
}

