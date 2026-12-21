import { ArrowRight, ExternalLink } from "lucide-react";
import { Link } from "wouter";

export default function NotFound() {
  return (
    <main className="min-h-screen grid place-items-center bg-[#0B192C] text-white p-6">
      <section className="max-w-xl">
        <p className="font-mono tracking-widest text-amber-300">BRE470 / 404</p>
        <h1 className="mt-5 font-heading text-4xl sm:text-5xl font-bold">
          Page not found
        </h1>
        <p className="mt-4 text-lg text-slate-200">
          We couldn’t find that page. Start a preliminary piling mat calculation
          or visit the consultancy for project advice.
        </p>
        <div className="mt-8 flex gap-6 flex-wrap items-center">
          <Link
            href="/calculator"
            className="inline-flex gap-3 items-center rounded-md bg-amber-300 text-slate-950 px-5 py-3 font-bold"
          >
            Start free calculation <ArrowRight aria-hidden size={20} />
          </Link>
          <a
            href="https://www.temporaryworksconsulting.com/"
            className="inline-flex items-center gap-2 underline underline-offset-4 min-h-12"
          >
            Consultancy website <ExternalLink aria-hidden size={16} />
          </a>
        </div>
      </section>
    </main>
  );
}
