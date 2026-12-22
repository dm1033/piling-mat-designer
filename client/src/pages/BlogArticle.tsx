/**
 * Blog Article Page — Individual SEO-rich article with structured content
 */
import NotFound from "./NotFound";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link, useParams } from "wouter";
import { Calculator, ArrowLeft, ArrowRight, Clock, User, Tag, Share2, CheckCircle2 } from "lucide-react";
import { BLOG_ARTICLES, getArticleBySlug } from "@/data/blog-articles";

export default function BlogArticle() {
  const params = useParams<{ slug: string }>();
  const article = getArticleBySlug(params.slug || "");

  if (!article) return <NotFound />;

  // Find related articles (exclude current)
  const related = BLOG_ARTICLES.filter(a => a.slug !== article.slug).slice(0, 2);

  // Current article index for prev/next
  const currentIdx = BLOG_ARTICLES.findIndex(a => a.slug === article.slug);
  const prevArticle = currentIdx > 0 ? BLOG_ARTICLES[currentIdx - 1] : null;
  const nextArticle = currentIdx < BLOG_ARTICLES.length - 1 ? BLOG_ARTICLES[currentIdx + 1] : null;

  return (
    <div className="min-h-[55vh] flex flex-col">

      {/* Article Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img src={article.heroImage} alt={article.title} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/60 to-black/30" />
        </div>
        <div className="relative z-10 container py-16 sm:py-20">
          <Button asChild variant="ghost" size="sm" className="text-white hover:text-white hover:bg-white/15 mb-6 -ml-2 gap-1"><Link href="/blog">
              <ArrowLeft className="w-4 h-4" /> Back to Blog
            </Link></Button>
          <div className="flex flex-wrap gap-2 mb-4">
            {article.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 text-xs bg-primary/20 text-primary border border-primary/30 px-2.5 py-1 rounded-full"
              >
                <Tag className="w-3 h-3" />
                {tag}
              </span>
            ))}
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight max-w-4xl">
            {article.title}
          </h1>
          <div className="flex items-center gap-4 mt-6 text-white/70 text-sm">
            <span className="flex items-center gap-1.5">
              <User className="w-4 h-4" />
              {article.author}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              {article.readTime}
            </span>
            <span>{new Date(article.date).toLocaleDateString("en-GB", { timeZone:"UTC", day: "numeric", month: "long", year: "numeric" })}</span>
          </div>
        </div>
      </section>

      {/* Article Content */}
      <article className="py-12 bg-background flex-1">
        <div className="container">
          <div className="max-w-3xl mx-auto">
            {/* Excerpt / Lead */}
            <p className="text-lg text-muted-foreground leading-relaxed mb-10 border-l-4 border-primary pl-6 italic">
              {article.excerpt}
            </p>

            {/* Table of Contents */}
            <Card className="mb-10 border border-border">
              <CardContent className="pt-5 pb-4">
                <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">
                  In This Article
                </h2>
                <ol className="space-y-1.5">
                  {article.sections.map((section, i) => (
                    <li key={i}>
                      <a
                        href={`#section-${i}`}
                        className="text-sm text-primary hover:underline flex items-center gap-2"
                      >
                        <span className="text-muted-foreground w-5 text-right">{i + 1}.</span>
                        {section.heading}
                      </a>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            {/* Sections */}
            {article.sections.map((section, i) => (
              <section key={i} id={`section-${i}`} className="mb-10">
                <h2 className="font-heading text-2xl font-bold mb-4 scroll-mt-20">
                  {section.heading}
                </h2>
                <div className="prose prose-slate max-w-none">
                  {section.content.split("\n\n").map((paragraph, j) => {
                    // Handle bold text with **
                    const renderParagraph = (text: string) => {
                      const parts = text.split(/(\*\*[^*]+\*\*)/g);
                      return parts.map((part, k) => {
                        if (part.startsWith("**") && part.endsWith("**")) {
                          return <strong key={k}>{part.slice(2, -2)}</strong>;
                        }
                        return <span key={k}>{part}</span>;
                      });
                    };

                    const trimmed = paragraph.trim();
                    if (!trimmed) return null;

                    return (
                      <p key={j} className="text-foreground/85 leading-relaxed mb-4">
                        {renderParagraph(trimmed)}
                      </p>
                    );
                  })}
                </div>
              </section>
            ))}

            {/* CTA Box */}
            <Card className="border-2 border-primary bg-primary/5 my-10">
              <CardContent className="pt-6 pb-6 text-center">
                <CheckCircle2 className="w-10 h-10 text-primary mx-auto mb-3" />
                <h3 className="font-heading text-xl font-bold mb-2">
                  Request engineering review
                </h3>
                <p className="text-muted-foreground mb-4 max-w-lg mx-auto">
                  Calculate for free. The £299.99 fee submits your inputs for engineering review. The reviewer may ask for further information before issue.
                </p>
                <Button asChild size="lg" className="h-12 px-8 font-heading font-bold gap-2"><Link href="/calculator">
                    <Calculator className="w-5 h-5" />
                    Start Your Design
                    <ArrowRight className="w-5 h-5" />
                  </Link></Button>
              </CardContent>
            </Card>

            {/* Share */}
            <div className="flex items-center gap-3 py-6 border-t border-border">
              <Share2 className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Share this article:</span>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`https://www.bre470pilingmatdesign.com/blog/${article.slug}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-primary hover:underline"
              >
                LinkedIn
              </a>
              <a
                href={`mailto:?subject=${encodeURIComponent(article.title)}&body=${encodeURIComponent(`Read this article: https://www.bre470pilingmatdesign.com/blog/${article.slug}`)}`}
                className="text-sm text-primary hover:underline"
              >
                Email
              </a>
            </div>

            {/* Prev / Next Navigation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-6 border-t border-border">
              {prevArticle ? (
                <Link href={`/blog/${prevArticle.slug}`}>
                  <Card className="border border-border hover:border-primary/30 transition-colors cursor-pointer h-full">
                    <CardContent className="pt-4 pb-4">
                      <span className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                        <ArrowLeft className="w-3 h-3" /> Previous
                      </span>
                      <span className="text-sm font-medium line-clamp-2">{prevArticle.title}</span>
                    </CardContent>
                  </Card>
                </Link>
              ) : <div />}
              {nextArticle ? (
                <Link href={`/blog/${nextArticle.slug}`}>
                  <Card className="border border-border hover:border-primary/30 transition-colors cursor-pointer h-full">
                    <CardContent className="pt-4 pb-4 text-right">
                      <span className="text-xs text-muted-foreground flex items-center gap-1 justify-end mb-1">
                        Next <ArrowRight className="w-3 h-3" />
                      </span>
                      <span className="text-sm font-medium line-clamp-2">{nextArticle.title}</span>
                    </CardContent>
                  </Card>
                </Link>
              ) : <div />}
            </div>
          </div>

          {/* Related Articles */}
          {related.length > 0 && (
            <div className="max-w-3xl mx-auto mt-6">
              <h3 className="font-heading text-xl font-bold mb-4">Related Articles</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {related.map((rel) => (
                  <Link key={rel.slug} href={`/blog/${rel.slug}`}>
                    <Card className="border border-border hover:shadow-md hover:border-primary/30 transition-all cursor-pointer h-full">
                      <div className="aspect-[16/9] overflow-hidden rounded-t-lg">
                        <img
                          src={rel.heroImage}
                          alt={rel.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <CardContent className="pt-3 pb-4">
                        <h4 className="font-heading text-sm font-bold leading-snug line-clamp-2 mb-1">
                          {rel.title}
                        </h4>
                        <span className="text-xs text-muted-foreground">{rel.readTime}</span>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
