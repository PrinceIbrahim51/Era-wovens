export function Prose({ eyebrow, title, updated, children }: { eyebrow?: string; title: string; updated?: string; children: React.ReactNode }) {
  return (
    <article className="container-x max-w-3xl py-14">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className="mt-3 font-display text-5xl text-plum">{title}</h1>
      {updated && <p className="mt-3 text-sm text-muted">Last updated {updated}</p>}
      <div className="mt-8 space-y-5 leading-relaxed text-charcoal/90 [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-3xl [&_h2]:text-plum [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5 [&_a]:font-semibold [&_a]:text-gold-deep [&_a]:underline">
        {children}
      </div>
    </article>
  );
}
