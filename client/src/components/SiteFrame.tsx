import { changePageHead } from "@/lib/page-head";
import { countQuote } from "@/lib/count";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { footerGroups } from "@/lib/footer";
import { getLoginUrl } from "@/const";
import PwaInstallPrompt from "./PwaInstallPrompt";
import "./site-frame.css";

import { CONSULTANCY, QUOTE_URL } from "@shared/service";

function Brand({ footer = false }: { footer?: boolean }) {
  const content = (
    <>
      <img src="/brand/logo.webp" width={50} height={50} alt="" />
      <span>
        Temporary Works<small>Consulting &amp; Design Ltd</small>
      </span>
    </>
  );
  return footer ? (
    <a className="tw-brand" href={CONSULTANCY + "/"}>
      {content}
    </a>
  ) : (
    <Link className="tw-brand" href="/" title="BRE470 home">
      {content}
    </Link>
  );
}

function Header({ path }: { path: string }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const { data: user } = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const { data: enabled } = trpc.auth.enabled.useQuery(undefined, {
    staleTime: 600000,
  });
  const links = [
    ["/calculator", "Calculator"],
    ["/reference", "Method & scope"],
    ["/status", "Review status"],
  ];
  if (user) links.push(["/my-designs", "My designs"]);
  if (user?.role === "admin") links.push(["/admin/designs", "Review queue"]);
  return (
    <header
      className="tw-header"
      onKeyDown={e => {
        if (open && e.key === "Escape") {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <a href="#main" className="tw-skip">
        Skip to content
      </a>
      <div className="tw-wrap tw-head-inner">
        <Brand />
        <button
          className="tw-menu"
          type="button"
          aria-expanded={open}
          aria-controls="site-nav"
          ref={trigger}
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
          {open ? "Close" : "Menu"}
        </button>
        <nav
          className="tw-nav"
          id="site-nav"
          aria-label="Main"
          data-open={open}
          onClick={() => setOpen(false)}
        >
          {links.map(([href, label]) => (
            <Link
              href={href}
              key={href}
              aria-current={path === href ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
          {!user && enabled && <a href={getLoginUrl()}>Sign in</a>}
          <a href={QUOTE_URL} className="tw-quote">
            Get a quote <ArrowUpRight size={17} aria-hidden />
          </a>
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 980px)");
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return (
    <footer className="tw-footer">
      <div className="tw-wrap">
        <nav aria-label="BRE470 services" className="tw-tools">
          <strong>BRE470</strong>
          <Link href="/calculator">Free calculator</Link>
          <Link href="/status">Review status</Link>
          <Link href="/for-contractors">For contractors</Link>
          <Link href="/partner">Work with us</Link>
          <Link href="/cpd">CPD</Link>
          <Link href="/blog">Guidance</Link>
          <PwaInstallPrompt />
        </nav>
        <div className="tw-foot-grid">
          <div className="tw-contact">
            <Brand footer />
            <p>
              Practical temporary works design, checking, BS 5975 support,
              RAMS/ITP review, virtual audits, tutoring and contractor advisory
              support — UK and international.
            </p>
            <a href="mailto:david@temporaryworksconsulting.com">
              david@temporaryworksconsulting.com
            </a>
            <a href="tel:+447900984900">07900 984900</a>
            <a href="https://x.com/TWCDLtd">
              TWCD on X <ArrowUpRight size={14} aria-hidden />
            </a>
            <a
              className="tw-brochure"
              href={CONSULTANCY + "/assets/downloads/TWCD_Brochure.pdf"}
            >
              Download brochure <span>PDF</span>
            </a>
          </div>
          {footerGroups.map(group => (
            <details className="tw-foot-links" key={group.title} open={wide}>
              <summary>
                {group.title}
                <ChevronDown size={16} aria-hidden />
              </summary>
              <ul>
                {group.links.map(([label, href]) => (
                  <li key={href}>
                    {href.startsWith("/") ? (
                      <Link href={href}>{label}</Link>
                    ) : (
                      <a href={href}>{label}</a>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
        <p className="tw-legal">
          Temporary Works Consulting &amp; Design Ltd · Registered in England
          &amp; Wales · Company No. 17198188 · Registered office at 71–75
          Shelton Street, Covent Garden, London WC2H 9JQ · £2m Professional
          Indemnity · £10m Public Liability
        </p>
        <nav className="tw-policies" aria-label="Calculator policies">
          <Link href="/terms">Paid pack terms</Link>
          <Link href="/privacy">Privacy policy</Link>
          <Link href="/cookies">Cookie notice</Link>
        </nav>
        <div className="tw-foot-last">
          <p>
            © <span suppressHydrationWarning>{new Date().getFullYear()}</span>{" "}
            Temporary Works Consulting &amp; Design Ltd. All rights reserved.
          </p>
          <p>
            Director David J. Miller · MSc · CEng MICE · PMI-CP · PRINCE2 · Tech
            IOSH · CITB Trainer
          </p>
        </div>
      </div>
    </footer>
  );
}

export default function SiteFrame({ children }: { children: ReactNode }) {
  const [path] = useLocation();
  const previous = useRef(path);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    if (previous.current === path) return;
    previous.current = path;
    changePageHead(path);
    if (!window.location.hash) {
      window.scrollTo({ top: 0, behavior: "instant" });
      main.current?.focus({ preventScroll: true });
    }
  }, [path]);
  if (path === "/admin" || path.startsWith("/admin/")) return <>{children}</>;
  return (
    <div
      className="tw-site"
      data-route={path}
      onClickCapture={countQuote}
      onAuxClickCapture={countQuote}
    >
      <Header path={path} key={path} />
      <main id="main" ref={main} tabIndex={-1}>
        {children}
      </main>
      <Footer />
    </div>
  );
}
