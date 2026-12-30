import Link from "next/link";

export const metadata = {
  title: "Founder",
  description: "Meet Ansh Dhameliya — solo web designer and full-stack builder from India. Projects, stack and contact.",
};

const EMAIL = "anshdhameliya44@gmail.com";
const GITHUB = "https://github.com/anshdhameliya44-netizen";

const DESIGN_SKILLS = ["Web Design", "Responsive Systems", "Tailwind CSS v4", "HTML5", "CSS3", "JavaScript (ES6+)", "React", "Next.js 16"];
const BUILD_SKILLS = ["PimpleAi Proprietary Model", "Multi-Provider AI APIs", "Supabase — Auth, PostgreSQL, RLS, Storage", "Vercel Hosting", "GitHub"];

const PROJECTS = [
  {
    name: "PIMPLEROAD",
    badge: "Flagship Live Platform",
    desc: "Indian Gumroad-inspired digital product marketplace with a Shopify-style 60-option Visual Page Studio — selling templates & spreadsheets, online courses & workshops, eBooks & guides, planners & printables, and design assets & presets.",
    live: "https://pimpleroad.vercel.app/",
    repo: "https://github.com/anshdhameliya44-netizen/pimpleroad",
  },
  {
    name: "BOLOS",
    badge: "Current App",
    desc: "Hinglish voice-to-action brain dump that turns raw voice notes into tasks, udhar and expense ledgers, and clean notes — saved privately in the browser.",
    live: "/",
    liveLabel: "Open BOLOS",
    internal: true,
  },
  {
    name: "PIMPLE BOY",
    badge: "AI Website Builder",
    desc: "AI website builder and instant /s/[slug] hosting platform built with Next.js, Supabase, and PimpleAi.",
    repo: "https://github.com/anshdhameliya44-netizen/pimple-boy",
  },
  {
    name: "The Cinema Verdict",
    badge: "Movie Recommender",
    desc: "Zero-repeat 100-movie recommender paired with dry, sarcastic roast lines for every pick.",
    repo: "https://github.com/anshdhameliya44-netizen/The-Cinema-Verdict",
  },
  {
    name: "anshkatool",
    badge: "Browser Utility",
    desc: "TypeScript web-based video splitting utility supporting MP4, MOV, AVI, and MKV directly in the browser.",
    repo: "https://github.com/anshdhameliya44-netizen/anshkatool",
  },
  {
    name: "tracker2028",
    badge: "Web Project",
    desc: "A self-built tracker web project crafted from scratch on a low-end PC.",
    repo: "https://github.com/anshdhameliya44-netizen/tracker2028",
  },
  {
    name: "portfolioo",
    badge: "Design Showcase",
    desc: "Personal web design showcase built in HTML.",
    repo: "https://github.com/anshdhameliya44-netizen/portfolioo",
  },
];

function ExtLink({ href, children, primary = false }) {
  const internal = href.startsWith("/");
  if (internal) {
    return (
      <Link
        href={href}
        className={
          primary
            ? "rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#052e16] transition hover:bg-emerald-50"
            : "rounded-xl border-2 border-white/40 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10"
        }
      >
        {children}
      </Link>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={
        primary
          ? "rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#052e16] transition hover:bg-emerald-50"
          : "rounded-xl border-2 border-white/40 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10"
      }
    >
      {children}
    </a>
  );
}

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      {/* ---------- founder hero ---------- */}
      <section className="rise-in relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#052e16] via-[#064e3b] to-[#052e16] px-6 py-12 shadow-[0_30px_70px_rgba(5,46,22,0.35)] sm:px-12">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="relative flex flex-col items-center text-center">
          <div className="grid h-24 w-24 place-items-center rounded-[1.75rem] bg-white font-display text-3xl font-extrabold text-[#052e16] shadow-xl" aria-hidden="true">
            AD
          </div>
          <p className="mt-6 text-[11px] font-black tracking-[0.32em] text-emerald-300">FOUNDER</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold leading-tight text-white sm:text-5xl">Ansh Dhameliya</h1>
          <p className="mt-2 text-lg font-semibold text-emerald-100">Solo Web Designer &amp; Full-Stack Builder (India)</p>
          <p className="mt-4 max-w-2xl leading-relaxed text-emerald-50/85">
            Independent builder focused on crafting fast, practical, zero-bloat web apps and AI tools from scratch.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <ExtLink href={`mailto:${EMAIL}`} primary>Email: {EMAIL}</ExtLink>
            <ExtLink href={GITHUB}>GitHub Profile</ExtLink>
          </div>
          <p className="mt-6 max-w-xl text-sm leading-relaxed text-emerald-100/65">
            BOLOS is a hobby project, completely free for everyone — no accounts, no subscriptions, no paywalls.
            If it saves you five minutes remembering who owes whom, it has done its job.
          </p>
        </div>
      </section>

      {/* ---------- skills ---------- */}
      <section className="mt-12" aria-label="Skills and stack">
        <h2 className="font-display text-3xl font-extrabold text-[#052e16]">Skills &amp; stack</h2>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <article className="glass-card rise-in rounded-3xl p-6">
            <h3 className="font-display text-xl font-bold text-[#052e16]">Design &amp; Frontend</h3>
            <div className="mt-4 flex flex-wrap gap-2">
              {DESIGN_SKILLS.map((s) => (
                <span key={s} className="rounded-full border border-emerald-600/30 bg-emerald-50 px-3.5 py-1.5 text-sm font-semibold text-[#064e3b]">{s}</span>
              ))}
            </div>
          </article>
          <article className="glass-card rise-in rounded-3xl p-6">
            <h3 className="font-display text-xl font-bold text-[#052e16]">Backend, AI &amp; Cloud</h3>
            <div className="mt-4 flex flex-wrap gap-2">
              {BUILD_SKILLS.map((s) => (
                <span key={s} className="rounded-full border border-[#052e16]/25 bg-[#052e16] px-3.5 py-1.5 text-sm font-semibold text-emerald-50">{s}</span>
              ))}
            </div>
          </article>
        </div>
      </section>

      {/* ---------- projects ---------- */}
      <section className="mt-14" aria-label="Project showcase">
        <p className="text-xs font-black tracking-[0.3em] text-emerald-600">SELECTED WORK</p>
        <h2 className="mt-2 font-display text-3xl font-extrabold text-[#052e16] sm:text-4xl">Projects, live and open</h2>
        <p className="mt-3 max-w-2xl leading-relaxed text-slate-600">
          Flagship platforms, AI tools and small utilities — each built end to end, from design to deployment.
        </p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PROJECTS.map((p) => (
            <article key={p.name} className="glass-card rise-in flex flex-col rounded-3xl p-6">
              <span className="w-fit rounded-full bg-[#052e16] px-3 py-1 text-[11px] font-black tracking-wider text-emerald-200">{p.badge}</span>
              <h3 className="mt-3.5 font-display text-2xl font-extrabold tracking-wide text-[#052e16]">{p.name}</h3>
              <p className="mt-2 flex-1 text-[15px] leading-relaxed text-slate-600">{p.desc}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {p.live &&
                  (p.internal ? (
                    <Link href={p.live} className="rounded-xl bg-[#052e16] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#064e3b]">
                      {p.liveLabel || "Visit Live"}
                    </Link>
                  ) : (
                    <a
                      href={p.live}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-[#052e16] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#064e3b]"
                    >
                      {p.liveLabel || "Visit Live"}
                    </a>
                  ))}
                {p.repo && (
                  <a
                    href={p.repo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border-2 border-[#052e16] px-4 py-2.5 text-sm font-bold text-[#052e16] transition hover:bg-[#f4f8f5]"
                  >
                    GitHub
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ---------- privacy ---------- */}
      <section className="mt-14 rounded-[2rem] bg-[#052e16] px-6 py-10 shadow-[0_30px_70px_rgba(5,46,22,0.35)] sm:px-12" aria-label="Privacy">
        <h2 className="font-display text-3xl font-extrabold text-white">Privacy, plainly</h2>
        <div className="mt-4 grid gap-4 leading-relaxed text-emerald-50/85 md:grid-cols-2">
          <p>
            Voice audio is <b className="text-white">never stored on any BOLOS server</b>. When a recording is
            submitted, the browser sends it to the app&apos;s own API route, PimpleAi analyzes it, and the
            audio buffer is discarded immediately after the response returns.
          </p>
          <p>
            Everything BOLOS creates — dumps, tasks, expenses and notes — is stored only in your
            browser&apos;s localStorage on this device. Clearing site data removes it, which is why the
            History page offers full JSON and CSV exports as your backup.
          </p>
        </div>
        <p className="mt-5 text-sm leading-relaxed text-emerald-100/65">
          Deploying BOLOS yourself? Add your PimpleAi API key as <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-emerald-100">PIMPLEAI_API_KEY</code> in
          your environment (locally in <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-emerald-100">.env.local</code>). Without a key, Text mode still works with the built-in offline parser.
        </p>
      </section>

      {/* ---------- contact CTA ---------- */}
      <section className="mt-12 text-center" aria-label="Contact">
        <h2 className="font-display text-3xl font-extrabold text-[#052e16]">Say hello</h2>
        <p className="mx-auto mt-3 max-w-xl leading-relaxed text-slate-600">
          Product ideas, collaboration, or just want to talk shop about fast, zero-bloat web apps — the inbox and GitHub are open.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a href={`mailto:${EMAIL}`} className="max-w-full break-all rounded-2xl bg-[#052e16] px-5 py-3.5 text-[15px] font-bold text-white transition hover:bg-[#064e3b] sm:px-7 sm:text-base">
            {EMAIL}
          </a>
          <a
            href={GITHUB}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl border-2 border-[#052e16] bg-white px-7 py-3 font-bold text-[#052e16] transition hover:bg-[#f4f8f5]"
          >
            github.com/anshdhameliya44-netizen
          </a>
        </div>
        <p className="mt-8 text-sm text-slate-500">BOLOS — Built by Ansh Dhameliya</p>
      </section>
    </div>
  );
}
