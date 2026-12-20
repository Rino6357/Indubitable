import { getProjectData, getAllProjectSlugs } from "@/lib/projects";

export async function generateStaticParams() {
  const paths = getAllProjectSlugs();
  return paths.map((path) => ({
    slug: path.params.slug,
  }));
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const projectData = await getProjectData(slug);

  return (
    <article className="space-y-8">
      <header className="space-y-4">
        <h1 className="text-3xl font-bold uppercase">{projectData.title}</h1>
        <div className="flex flex-wrap gap-2">
          {projectData.tags.map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 border border-foreground text-xs font-bold"
            >
              {tag}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          {projectData.status ? (
            <p className="uppercase">Status: {projectData.status}</p>
          ) : (
            <p className="italic">Released: {projectData.date}</p>
          )}
          {projectData.status && (
            <p className="italic">Updated: {projectData.date}</p>
          )}
        </div>
        {(projectData.repo || projectData.schematicPdf) && (
          <div className="flex flex-wrap gap-4 text-sm">
            {projectData.repo && (
              <a
                href={projectData.repo}
                target="_blank"
                rel="noopener noreferrer"
                className="px-1"
              >
                [GITHUB REPO]
              </a>
            )}
            {projectData.schematicPdf && (
              <a
                href={projectData.schematicPdf}
                target="_blank"
                rel="noopener noreferrer"
                className="px-1"
              >
                [SCHEMATIC PDF]
              </a>
            )}
          </div>
        )}
      </header>

      {projectData.gallery && projectData.gallery.length > 0 && (() => {
        const regularCount = projectData.gallery.filter((item) => !item.fullWidth).length;
        const useTwoCol = regularCount > 0 && regularCount <= 2;
        const gridColsClass = useTwoCol ? "md:grid-cols-2" : "md:grid-cols-3";
        const fullSpanClass = useTwoCol ? "md:col-span-2" : "md:col-span-3";

        return (
          <section className="pixel-box p-6 space-y-4">
            <h2 className="text-xl font-bold uppercase">
              {projectData.galleryTitle || "Hardware Visuals"}
            </h2>
            <div className={`grid grid-cols-1 ${gridColsClass} gap-4`}>
              {projectData.gallery.map((item, idx) => (
                <figure
                  key={item.src}
                  className={`project-figure border-2 border-[var(--pixel-border)] p-3 space-y-2 ${
                    item.fullWidth ? fullSpanClass : ""
                  }`}
                >
                <a
                  href={item.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block no-underline hover:bg-transparent"
                  title="Open full-resolution image"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.src}
                    alt={item.caption}
                    className="w-full h-auto block bg-black"
                  />
                </a>
                <figcaption className="text-xs uppercase leading-snug">
                  FIG {String(idx + 1).padStart(2, "0")} {"//"} {item.caption}
                </figcaption>
                </figure>
              ))}
            </div>
          </section>
        );
      })()}

      <div className="pixel-box p-6">
        <div
          className="prose max-w-none
          prose-headings:uppercase prose-headings:font-bold
          prose-p:leading-relaxed"
          dangerouslySetInnerHTML={{ __html: projectData.contentHtml || '' }}
        />
      </div>
    </article>
  );
}
