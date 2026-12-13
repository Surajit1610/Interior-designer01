import { ArrowDown, ArrowUpRight, Plus } from "lucide-react";
import { Header, Wordmark } from "../components/header";
import { Cinematic } from "../components/cinematic";
import { Inquiry } from "../components/inquiry";
import { Services } from "../components/services";
import { Visual } from "../components/visual";
import { journal, navigation, process, projects, studio } from "../data/studio";

export default function Home() {
  const [lead, ...index] = projects;

  return <>
    <a className="skip-link" href="#content">Skip to content</a>
    <div className="hero" id="top">
      <Visual image="hero" alt="Linen seating and walnut beams in a warm plaster living room" sizes="100vw" className="hero-image" preload />
      <div className="hero-shade" />
      <Header />
      <div className="hero-content wrap">
        <p className="eyebrow hero-enter">Interior &amp; spatial design studio</p>
        <h1><span className="hero-line"><span>Interiors shaped</span></span>{" "}<span className="hero-line"><span><em>by light.</em></span></span></h1>
        <p className="hero-copy hero-enter">{studio.intro}</p>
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
        <div className="section-head"><h2 id="work-title">Selected work</h2><p>Residential and commercial concepts shown through AI visualizations.</p></div>
        <article className="project project-lead" id={lead.slug}>
          <Visual image={lead.image} alt={lead.alt} sizes="(max-width: 760px) 92vw, (max-width: 1000px) 87vw, 60vw" className="lead-room" />
          <div className="lead-notes">
            <p className="project-category">{lead.category}</p>
            <h3>{lead.name}</h3>
            <p>Keeping the seating below the windowsill lets daylight travel across the limestone floor.</p>
            <details className="project-details">
              <summary className="lead-summary" aria-label={`Explore project: ${lead.name}`}>Explore project <Plus size={17} /></summary>
              <p className="project-description">{lead.description}</p>
            </details>
            <figure><Visual image="vessel" alt="Ceramic vessel and branches casting shadows on plaster" sizes="(max-width: 760px) 85vw, 25vw" /><figcaption>Material study · Plaster and ceramic</figcaption></figure>
          </div>
        </article>
        <div className="project-grid" aria-label="More project concepts">
          {index.map((project) => <article key={project.slug} className={`project project-${project.slug}`} id={project.slug}>
            <details className="project-details">
              <summary aria-label={`Explore project: ${project.name}`}>
                <Visual image={project.image} alt={project.alt} sizes="(max-width: 480px) 89vw, (max-width: 900px) 44vw, 30vw" />
                <div className="project-caption"><div><p className="project-category">{project.category}</p><h3>{project.name}</h3></div><Plus size={19} aria-hidden="true" /></div>
              </summary>
              <p className="project-description">{project.description}</p>
            </details>
          </article>)}
        </div>
      </section>

      <section className="signature" aria-labelledby="signature-title">
        <div className="signature-head wrap"><p className="eyebrow">In focus</p><h2 id="signature-title">Stillwood <em>Retreat</em></h2></div>
        <figure className="signature-frame">
          <Visual image="signature" alt="Oak-framed living room looking toward a wooded landscape" sizes="100vw" />
        </figure>
        <div className="signature-foot wrap">
          <div className="signature-copy"><p className="eyebrow">Residential retreat concept</p><p>Deep oak window reveals frame the trees and give the room a place to sit close to the glass.</p><a className="text-link" href="#stillwood">Explore Stillwood <ArrowUpRight size={16} /></a></div>
          <figure className="signature-detail"><Visual image="retreat-detail" alt="Hand-thrown bowl on a deep oak window ledge overlooking the forest" sizes="(max-width: 760px) 92vw, 50vw" /><figcaption>Oak window seat · Detail study</figcaption></figure>
        </div>
      </section>

      <section className="transformation band wrap" id="before-after" aria-labelledby="transformation-title">
        <div className="section-head">
          <h2 id="transformation-title">Before &amp; <em>After</em></h2>
          <p>The Ivory Residence · AI concept visualization</p>
        </div>
        <div className="transformation-grid">
          <figure>
            <Visual image="ivory-before" alt="Vacant Ivory Residence concept with bare floors and unfinished plaster columns" sizes="(max-width: 680px) 90vw, 44vw" />
            <figcaption>Before</figcaption>
          </figure>
          <figure>
            <Visual image="ivory" alt={lead.alt} sizes="(max-width: 680px) 90vw, 44vw" />
            <figcaption>After</figcaption>
          </figure>
        </div>
      </section>

      <Services />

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

      <section className="journal wrap band" aria-labelledby="journal-title">
        <h2 id="journal-title">Field notes</h2>
        <div>{journal.map(([title, copy]) => <details key={title}><summary>{title}<Plus size={17} /></summary><p>{copy}</p></details>)}</div>
      </section>

      <section className="contact band" id="contact" aria-labelledby="contact-title"><div className="wrap contact-grid">
        <div><p className="eyebrow">Project inquiries</p><h2 id="contact-title">Tell us about your space.</h2><p>Share what you’d like to change and when you’d like to start.</p></div><Inquiry />
      </div></section>
    </main>
    <footer className="footer wrap">
      <div className="footer-top"><nav aria-label="Footer navigation">{navigation.map(([name, href]) => <a key={href} href={href}>{name}</a>)}</nav><p>{studio.email} <span>(placeholder)</span></p><a className="text-link" href="#top">Back to top <ArrowUpRight size={16} /></a></div>
      <div className="footer-signature" aria-label="FORMA Studio"><Wordmark /></div>
      <div className="footer-bottom eyebrow"><span>© 2026 FORMA Studio</span><span>Interior &amp; spatial design</span></div>
    </footer>
    <Cinematic />
  </>;
}

