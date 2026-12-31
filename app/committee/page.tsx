import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { JsonLd } from "@/components/JsonLd";
import { Nav } from "@/components/Nav";
import { RoleHistoryTable } from "@/components/RoleHistoryTable";
import { getBatches, rolesChanged } from "@/lib/committee";
import { breadcrumbLd, pageMetadata } from "@/lib/seo";

export const revalidate = 300;

const title = "Committee history";
const description = "Every batch of NISM's Student Monetary Policy Committee, with the role each member held in each policy session.";

export const metadata = pageMetadata({ title, description, path: "/committee" });

export default async function CommitteeHistoryPage() {
  const batches = await getBatches();
  return (
    <>
      <Nav solid />
      <main id="main" className="min-h-screen bg-canvas pt-20">
        <div className="mx-auto max-w-7xl px-6 pb-20 pt-8 md:pt-12">
          <nav aria-label="Breadcrumb" className="text-sm text-fg-muted/75">
            <Link href="/#committee" className="hover:text-accent">← The Committee</Link>
          </nav>
          <h1 className="mt-6 font-display text-3xl leading-tight text-fg md:text-5xl">Committee history</h1>
          <p className="mt-4 max-w-2xl text-fg-muted/80">
            Every batch that has served on the SMPC, and the role each member held in each policy session.
          </p>
          {batches.map((b) => (
            <section key={b.id} aria-labelledby={`batch-${b.id}`} className="mt-14">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 id={`batch-${b.id}`} className="font-display text-2xl text-fg">
                  {b.label}
                  <span className="ml-3 align-middle text-sm font-sans font-medium text-accent">{b.isCurrent ? "Current batch" : "Past batch"}</span>
                </h2>
                {!rolesChanged(b) && (
                  <p className="text-sm text-fg-muted/80">
                    {b.isCurrent ? "Designations have not changed so far" : "Designations did not change over the tenure"}
                  </p>
                )}
              </div>
              <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {b.members.map((m) => (
                  <li key={m.id}>
                    <div className="relative aspect-square overflow-hidden rounded-xl bg-ink-900">
                      <Image src={m.photo} alt="" fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 200px" className="object-cover object-[center_15%]" />
                    </div>
                    <p className="mt-2 font-display text-fg">{m.name}</p>
                    <p className="text-xs text-fg-muted/80">{m.role}</p>
                  </li>
                ))}
              </ul>
              {rolesChanged(b) && (
                <>
                  <h3 className="mb-3 mt-8 text-sm font-semibold text-fg">Roles by session</h3>
                  <RoleHistoryTable batch={b} />
                </>
              )}
            </section>
          ))}
        </div>
      </main>
      <Footer />
      <JsonLd data={[breadcrumbLd([{ name: title, path: "/committee" }])]} />
    </>
  );
}
