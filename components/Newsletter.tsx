import { NewsletterForm } from "./NewsletterForm";

export function Newsletter() {
  return (
    <section id="newsletter" aria-labelledby="newsletter-title" className="bg-canvas">
      <div className="mx-auto grid max-w-7xl gap-8 px-6 py-20 lg:grid-cols-2 lg:items-center">
        <div>
          <p className="text-sm font-medium uppercase tracking-widest text-accent">Newsletter</p>
          <h2 id="newsletter-title" className="mt-3 font-display text-3xl leading-tight text-fg md:text-4xl">
            Get each decision by email
          </h2>
          <p className="mt-4 max-w-xl text-fg-muted/80">
            The committee&rsquo;s rate decision, the vote and the reasoning, after each policy review.
          </p>
        </div>
        <NewsletterForm />
      </div>
    </section>
  );
}
