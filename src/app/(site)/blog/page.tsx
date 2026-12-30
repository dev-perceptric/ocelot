import type { Metadata } from "next";
import { BlogList } from "@/components/blog/BlogList";
import { Figure } from "@/components/home/Figure";
import { livePosts, cardOf, TOPICS } from "@/lib/blog";

// Checked again every 5 minutes, so a post shows up soon after its time (docs/m18-blog.md).
export const revalidate = 300;
export const metadata: Metadata = {
  title: { absolute: "Ocelot blog: hiring data and job posting guides" },
  description: "Honest comparisons of hiring data tools and job posting sites, with real prices and the catch for each one, so you can choose with less guesswork.",
  alternates: { canonical: "/blog" },
};

export default function Blog() {
  const posts = livePosts(), used = Object.entries(TOPICS).filter(([key]) => posts.some((p) => p.topic === key));
  return (
    <div className="mx-auto max-w-[1200px] px-5 pb-20 pt-12 md:px-8 md:pt-16">
      <header className="mb-10 grid items-end gap-x-12 gap-y-6 md:mb-14 md:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <p className="font-bold text-muted">Blog</p>
          <h1 className="mt-3 text-display-sm font-black md:text-display">Guides to <span className="highlight">hiring</span> and hiring data</h1>
        </div>
        <div>
          <Figure name="layers" className="hidden h-[190px] md:block" />
          <p className="text-lede text-muted md:mt-4">Fair comparisons with real prices, so you can pick a tool with less guesswork.</p>
        </div>
      </header>
      <BlogList cards={posts.map(cardOf)} topics={used} />
    </div>
  );
}
