import Link from "next/link";
import { TrendingUp } from "lucide-react";

export default function Footer() {
  return (
    <footer className="site-footer" id="how-it-works">
      <div className="container">
        <div className="footer-top">
          <div className="brand footer-brand"><span className="brand-mark"><TrendingUp size={18}/></span><span>FIRE<span className="brand-accent">path</span></span></div>
          <p>Know Your Wealth. Plan Your Freedom.</p>
          <div className="footer-links"><Link href="/#features">Features</Link><Link href="/pricing">Pricing</Link><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/refund-policy">Refunds</Link><Link href="/delete-account">Delete account</Link></div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} FIREpath. All rights reserved.</span>
          <p>Financial planning and educational tools. Calculations are illustrative, depend on user-entered assumptions and do not guarantee outcomes. This platform does not provide personalised securities investment recommendations.</p>
        </div>
      </div>
    </footer>
  );
}
