import { DocsNav } from "@/components/docs/DocsNav";

// The API's docs (docs/m16-jobs-api.md, part 6): the menu on the left, the page next to it.
export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-[1200px] gap-x-9 px-5 pt-5 md:px-8 lg:grid-cols-[228px_minmax(0,1fr)] lg:pt-0">
      <DocsNav />
      {children}
    </div>
  );
}
