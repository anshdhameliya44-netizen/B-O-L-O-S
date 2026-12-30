import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-forest border-t border-emerald-400/25 text-emerald-50">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <p className="text-sm text-emerald-100/90">
            BOLOS — Built by <span className="font-bold text-white">Ansh Dhameliya</span>
          </p>
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-emerald-100/80">
            <Link href="/" className="transition hover:text-white">Studio</Link>
            <Link href="/expenses" className="transition hover:text-white">Money Ledger</Link>
            <Link href="/history" className="transition hover:text-white">History</Link>
            <Link href="/about" className="transition hover:text-white">Founder</Link>
            <a href="https://pimpleroad.vercel.app/" target="_blank" rel="noopener noreferrer" className="transition hover:text-white">PIMPLEROAD</a>
            <a href="https://github.com/anshdhameliya44-netizen" target="_blank" rel="noopener noreferrer" className="transition hover:text-white">GitHub</a>
            <a href="mailto:anshdhameliya44@gmail.com" className="transition hover:text-white">Email</a>
          </nav>
        </div>
        <p className="text-center text-xs leading-relaxed text-emerald-100/55 sm:text-left">
          A hobby project, completely free for everyone. No accounts, no paywalls — your dumps stay on your own device.
        </p>
      </div>
    </footer>
  );
}
