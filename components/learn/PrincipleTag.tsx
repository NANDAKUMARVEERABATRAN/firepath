import Link from "next/link";
import { BookOpen } from "lucide-react";
import { moneyPrinciples } from "@/lib/moneyPrinciples";

/**
 * A small "this screen follows a book principle" tag. Links to the principle's card on Learn.
 * Our own short summaries of widely known ideas; no quotes. FIREpath isn't affiliated with the authors.
 */
export default function PrincipleTag({ id, className = "" }: { id: (typeof moneyPrinciples)[number]["id"]; className?: string }) {
  const p = moneyPrinciples.find(x => x.id === id);
  if (!p) return null;
  return <Link href={`/learn#${p.id}`} className={`principle-tag ${className}`.trim()} title={`${p.idea} (Our own summary. FIREpath isn’t affiliated with the book’s author or publisher.)`}>
    <BookOpen size={12} aria-hidden="true" /> <span>Book principle: <b>{p.title}</b> · <i>{p.inspiration}</i></span>
  </Link>;
}
