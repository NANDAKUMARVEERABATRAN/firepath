import Link from "next/link";
import { ArrowRight, Link2 } from "lucide-react";
import { CONNECTIONS, type ConnectedPage, type Link as Item } from "@/lib/connections";

const Chip = ({ item }: { item: Item }) => {
  const body = <><strong>{item.label}</strong><small>{item.detail}</small></>;
  return item.href ? <Link href={item.href} className="cn-chip">{body}</Link> : <span className="cn-chip static">{body}</span>;
};

/** "How this page connects": where this page's numbers come from and what it feeds, one tap to each. */
export default function ConnectedTo({ page }: { page: ConnectedPage }) {
  const { from, to } = CONNECTIONS[page];
  return <aside className="connected" aria-label="How this page connects">
    <p className="cn-head"><Link2 size={14} /> How this page connects</p>
    <div className="cn-grid">
      <div className="cn-col"><span className="cn-title">Comes from</span><div className="cn-chips">{from.map(i => <Chip key={i.label} item={i} />)}</div></div>
      <ArrowRight className="cn-arrow" size={18} aria-hidden="true" />
      <div className="cn-col"><span className="cn-title">Feeds into</span><div className="cn-chips">{to.map(i => <Chip key={i.label} item={i} />)}</div></div>
    </div>
  </aside>;
}
