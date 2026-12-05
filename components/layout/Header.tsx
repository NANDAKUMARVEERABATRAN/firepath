"use client";


import Link from "next/link";
import { useEffect, useState } from "react";
import { REFERRAL_KEY } from "@/lib/subscription";
import { FAMILY_FIRE_ENABLED, FAMILY_JOIN_KEY } from "@/lib/household";
import { usePathname } from "next/navigation";
import { Flame, Menu, Mic, PiggyBank, Plus, TrendingUp, UserRound, Wallet, X } from "lucide-react";
import VoiceSheet from "@/components/forms/VoiceSheet";
import AuthButton from "@/components/auth/AuthButton";
import { COUNTRIES, ENABLED_COUNTRIES } from "@/lib/country";
import { useCountry } from "@/lib/useCountry";

/**
 * App navigation in 4 hubs. The phone bottom bar shows the hubs; each hub's pages appear as tabs
 * under the header, so every page is at most two taps away.
 */
const HUBS = [
  { id: "home", label: "Home", short: "Home", icon: Flame, href: "/journey", pages: [
    { href: "/journey", label: "Overview" }, { href: "/plan", label: "My FIRE plan" }, { href: "/dashboard", label: "FIRE score" }, { href: "/report", label: "Monthly report" }, { href: "/recap", label: "Year recap" }, { href: "/learn", label: "Book principles" },
  ] },
  { id: "money", label: "Every month", short: "Monthly", icon: PiggyBank, href: "/month", pages: [
    { href: "/month", label: "This month" }, { href: "/trends", label: "Trends" }, { href: "/save-more", label: "Save more" }, { href: "/tax", label: "Tax planner" },
  ] },
  { id: "wealth", label: "Own & owe", short: "Net worth", icon: Wallet, href: "/accounts", pages: [
    { href: "/accounts", label: "Portfolio" }, { href: "/debt", label: "Loans & debt plan" }, { href: "/goals", label: "Goals" },
  ] },
  { id: "me", label: "Me", short: "Me", icon: UserRound, href: "/profile", pages: [
    { href: "/profile", label: "Profile" }, ...(FAMILY_FIRE_ENABLED ? [{ href: "/family", label: "Family FIRE" }] : []), { href: "/invite", label: "Invite friends" }, { href: "/feedback", label: "Ideas & rewards" }, { href: "/account", label: "Subscription" }, { href: "/pricing", label: "Pro plan" },
  ] },
];
const HUB_HINTS: Record<string, string> = { home: "Your progress, FIRE plan, score and lessons", money: "Log the month, see trends, save more", wealth: "What you own, what you owe, and your goals", me: "Profile, rewards and subscription" };

export default function Header() {
  const [open, setOpen] = useState(false);
  const [voice, setVoice] = useState(false);
  const pathname = usePathname();
  const { country, setCountry } = useCountry();
  const isLanding = pathname === "/";
  const hub = HUBS.find(h => h.pages.some(p => p.href === pathname)) ?? null;

  // A friend's link (?ref=CODE) is remembered until sign-in, then claimed once (see ProGate).
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref && /^[A-Za-z0-9]{6}$/.test(ref)) { try { window.localStorage.setItem(REFERRAL_KEY, ref.toUpperCase()); } catch { /* storage unavailable */ } }
    // A family invite (?join=CODE) survives sign-in and the trial screen; /family and Home pick it up.
    const join = new URLSearchParams(window.location.search).get("join");
    if (FAMILY_FIRE_ENABLED && join && /^[A-Za-z0-9]{8}$/.test(join)) { try { window.localStorage.setItem(FAMILY_JOIN_KEY, join.toUpperCase()); } catch { /* storage unavailable */ } }
  }, []);

  return (
    <>
      <header className="site-header">
        <div className="container nav-wrap">
          <Link href={isLanding ? "/" : "/journey"} className="brand" aria-label="FIREpath home">
            <span className="brand-mark"><TrendingUp size={19} strokeWidth={2.5} /></span>
            <span>FIRE<span className="brand-accent">path</span></span>
          </Link>
          <nav className={open ? "nav-links nav-open" : "nav-links"} aria-label="Main">
            {!open && HUBS.map(h => <Link key={h.id} href={h.href} className={hub?.id === h.id ? "active" : undefined}>{h.label}</Link>)}
            {open && <div className="nav-groups">{HUBS.map(h => <div key={h.id} className="nav-group">
              <strong>{h.label} <small>{HUB_HINTS[h.id]}</small></strong>
              <div>{h.pages.map(p => <Link key={p.href} href={p.href} className={pathname === p.href ? "active" : undefined} onClick={() => setOpen(false)}>{p.label}</Link>)}</div>
            </div>)}</div>}
          </nav>
          <div className="nav-actions">
            {ENABLED_COUNTRIES.length > 1 && <div className="country-switch" role="group" aria-label="Country">
              {ENABLED_COUNTRIES.map(code => <button key={code} type="button" aria-pressed={country.code === code} className={country.code === code ? "on" : ""} onClick={() => setCountry(code)} title={`${COUNTRIES[code].name} · ${COUNTRIES[code].currency}`}><b>{COUNTRIES[code].code === "IN" ? "₹" : "AED"}</b><span>{COUNTRIES[code].name}</span></button>)}
            </div>}
            {!isLanding && <button type="button" className="nav-log nav-voice" onClick={() => setVoice(true)}><Mic size={15} /> Say it</button>}
            <Link href="/month" className="nav-log"><Plus size={15} /> Log month</Link>
            <AuthButton />
          </div>
          <button className="menu-toggle" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>
      {hub && <nav className="hub-tabs" aria-label={`${hub.label} pages`}><div className="container">
        {hub.pages.map(p => <Link key={p.href} href={p.href} className={pathname === p.href ? "active" : undefined} aria-current={pathname === p.href ? "page" : undefined}>{p.label}</Link>)}
      </div></nav>}
      {voice && <VoiceSheet onClose={() => setVoice(false)} />}
      {!isLanding && (
        <nav className="tab-bar" aria-label="App">
          {HUBS.slice(0, 2).map(h => <Link key={h.id} href={h.href} className={hub?.id === h.id ? "active" : undefined}><h.icon size={20} /><span>{h.short}</span></Link>)}
          <button type="button" className="tab-log" aria-label="Say it: log money by voice" onClick={() => setVoice(true)}><span className="tab-log-btn"><Mic size={24} /></span><span>Say it</span></button>
          {HUBS.slice(2).map(h => <Link key={h.id} href={h.href} className={hub?.id === h.id ? "active" : undefined}><h.icon size={20} /><span>{h.short}</span></Link>)}
        </nav>
      )}
    </>
  );
}
