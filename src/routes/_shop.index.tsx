import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { QueryErrorState } from "@/components/shared/BackendNotice";
import { motion } from "motion/react";
import {
  ArrowRight,
  Boxes,
  Beef,
  Croissant,
  CupSoda,
  IceCreamCone,
  MapPin,
  Phone,
  Pizza,
  Quote,
  Search,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { HomeAdvertisement } from "@/components/customer/HomeAdvertisement";
import { SectionHeading } from "@/components/shared/Primitives";
import { ProductCard } from "@/components/customer/ProductCard";
import { images } from "@/lib/images";
import { fetchApprovedReviews, fetchCategories, fetchOffers, fetchProducts } from "@/lib/api";
import type { SiteSettingsData } from "@/lib/api";
import { resolveBrand, useSiteSettings, type HomeSectionId } from "@/lib/site-settings";
import { Fragment, type ReactNode } from "react";

export const Route = createFileRoute("/_shop/")({
  head: ({ matches }) => {
    // SEO title/description published from Admin → Settings → Brand (root loader).
    const root = matches[0]?.loaderData as { siteSettings?: SiteSettingsData | null } | undefined;
    const brand = resolveBrand(root?.siteSettings?.brand);
    return {
      meta: [
        { title: brand.seoTitle },
        { name: "description", content: brand.seoDescription },
        { property: "og:title", content: brand.seoTitle },
        { property: "og:description", content: brand.seoDescription },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: HomePage,
});

const iconMap = { Pizza, Beef, Croissant, IceCreamCone, CupSoda, Boxes };

function HomePage() {
  const navigate = Route.useNavigate();
  const { brand, storeInfo, branches: stores, isLoading: settingsLoading } = useSiteSettings();
  const adsEnabled = !settingsLoading && brand.promotionsEnabled;
  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
    staleTime: 30_000,
  });
  const {
    data: products = [],
    isLoading: productsLoading,
    error: productsError,
  } = useQuery({
    queryKey: ["products"],
    queryFn: fetchProducts,
    staleTime: 30_000,
  });
  const { data: offers = [] } = useQuery({
    queryKey: ["offers"],
    queryFn: fetchOffers,
    enabled: adsEnabled,
    staleTime: 30_000,
  });
  const { data: reviews = [] } = useQuery({
    queryKey: ["reviews", "approved"],
    queryFn: fetchApprovedReviews,
  });
  const catalogMissing = !productsLoading && products.length === 0;
  const bestSellers = products.filter((p) => p.badges.includes("bestseller"));
  const recommended = products.filter((p) => p.recommended);
  const popular = products.filter((p) => p.popular);

  const sections: Record<HomeSectionId, ReactNode> = {
    hero: (
      <div key="hero">
        {/* Hero */}
        <section className="relative isolate overflow-hidden">
          <img
            src={brand.heroImage || images.heroOven}
            fetchPriority="high"
            alt={
              brand.heroImage
                ? brand.brandName
                : "Pizzaiolo drawing a wood-fired pizza from the brick oven"
            }
            width={1600}
            height={1000}
            className="absolute inset-0 -z-10 size-full object-cover"
          />
          <div className="absolute inset-0 -z-10 bg-linear-to-r from-charcoal/92 via-charcoal/70 to-charcoal/25" />
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-32">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-xl"
            >
              <h1 className="font-display mt-4 text-4xl leading-[1.05] font-bold text-cream text-balance sm:text-6xl">
                {brand.heroHeading}
                {brand.heroHighlight && (
                  <span className="block text-secondary">{brand.heroHighlight}</span>
                )}
              </h1>
              {brand.heroSubheading && (
                <p className="mt-4 max-w-md text-sm leading-relaxed text-cream/80 text-pretty sm:text-base">
                  {brand.heroSubheading}
                </p>
              )}
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg" variant="hero">
                  <Link to="/menu" search={{ category: undefined, sort: "popularity" as const }}>
                    {brand.heroCta} <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="glass">
                  <Link to="/categories">View Categories</Link>
                </Button>
              </div>
            </motion.div>
          </div>
        </section>
      </div>
    ),
    categories: (
      <Fragment key="categories">
        {categories.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
            <SectionHeading
              center
              eyebrow="Handpicked"
              title="Explore Our Categories"
              subtitle="Find your favourite way to enjoy the hearth."
            />
            <div className="mt-8 grid grid-cols-3 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {categories.map((c, i) => {
                const Icon = iconMap[c.icon as keyof typeof iconMap] ?? Boxes;
                return (
                  <motion.div
                    key={c.id}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.05 }}
                  >
                    <Link
                      to="/menu"
                      search={{ category: c.slug, sort: "popularity" as const }}
                      className="group flex flex-col items-center gap-2 rounded-2xl border border-border/70 bg-card p-3 text-center shadow-soft transition-all hover:-translate-y-1 hover:border-primary/30 hover:shadow-lift sm:p-5"
                    >
                      <span className="bg-primary-soft grid size-11 place-items-center rounded-full text-primary transition-transform group-hover:scale-110 sm:size-14">
                        <Icon className="size-5 sm:size-6" strokeWidth={1.5} />
                      </span>
                      <span className="text-[11px] leading-tight font-semibold sm:text-sm">
                        {c.name}
                      </span>
                      <span className="hidden text-[11px] text-muted-foreground sm:block">
                        {c.count} items
                      </span>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </section>
        )}
      </Fragment>
    ),
    bestsellers: (
      <Fragment key="bestsellers">
        {bestSellers.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
            <SectionHeading
              center
              eyebrow="Crowd Favourites"
              title="Our Best Sellers"
              subtitle="Explore the selection from our menu."
            />
            <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {bestSellers.map((p, i) => (
                <ProductCard key={p.id} product={p} index={i} />
              ))}
            </div>
          </section>
        )}
      </Fragment>
    ),
    recommended: (
      <Fragment key="recommended">
        {recommended.length > 0 && (
          <section className="bg-surface-container py-14">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <SectionHeading
                eyebrow="For You"
                title="Recommended Items"
                subtitle="Picked by our kitchen."
              />
              <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {recommended.map((p, i) => (
                  <ProductCard key={p.id} product={p} index={i} />
                ))}
              </div>
            </div>
          </section>
        )}
      </Fragment>
    ),
    popular: (
      <Fragment key="popular">
        {popular.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
            <SectionHeading eyebrow="Menu Highlights" title="Popular Picks" />
            <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {popular.map((p, i) => (
                <ProductCard key={p.id} product={p} index={i} />
              ))}
            </div>
          </section>
        )}
      </Fragment>
    ),
    promo: (
      <Fragment key="promo">
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="bg-ember-gradient grid gap-6 rounded-4xl p-8 text-primary-foreground sm:p-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div className="min-w-0">
              <h2 className="font-display text-2xl leading-tight font-bold text-balance sm:text-4xl">
                Explore the full menu
              </h2>
              <p className="mt-2 max-w-lg text-sm text-primary-foreground/80 text-pretty">
                Choose a dish and see which options are available.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" variant="glass">
                <Link to="/menu" search={{ category: undefined, sort: "popularity" as const }}>
                  <ArrowRight /> View menu
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </Fragment>
    ),
    reviews: (
      <Fragment key="reviews">
        {reviews.some((r) => r.status === "approved") && (
          <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <SectionHeading center eyebrow="Kind Words" title="What Our Crust-Lovers Say" />
            <div className="no-scrollbar mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-3">
              {reviews
                .filter((r) => r.status === "approved")
                .slice(0, 3)
                .map((r) => (
                  <figure
                    key={r.id}
                    className="w-[86%] shrink-0 snap-center rounded-3xl border border-border/70 bg-card p-6 shadow-soft lg:w-auto"
                  >
                    <Quote className="size-7 text-primary/25" />
                    <blockquote className="mt-3 text-sm leading-relaxed text-pretty">
                      {r.body}
                    </blockquote>
                    <figcaption className="mt-5 flex min-w-0 items-center gap-3">
                      <span className="bg-primary-soft grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold text-primary">
                        {r.initials}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold">{r.author}</span>
                        <span className="flex gap-0.5">
                          {Array.from({ length: r.rating }).map((_, i) => (
                            <Star key={i} className="size-3 fill-secondary text-secondary" />
                          ))}
                        </span>
                      </span>
                    </figcaption>
                  </figure>
                ))}
            </div>
          </section>
        )}
      </Fragment>
    ),
    stores:
      stores.length || storeInfo.phone || storeInfo.mapsUrl || storeInfo.address ? (
        <Fragment key="stores">
          <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
            <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center">
              <div>
                <SectionHeading eyebrow="Find Us" title="Visit Our Stores" />
                <ul className="mt-6 space-y-4">
                  {stores.length === 0 && (
                    <li className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                      {storeInfo.address || "Contact the store for directions."}
                    </li>
                  )}
                  {stores.map((s) => (
                    <li
                      key={s.id}
                      className="flex min-w-0 gap-3 border-b border-border pb-4 last:border-0"
                    >
                      <span className="bg-primary-soft grid size-10 shrink-0 place-items-center rounded-xl text-primary">
                        <MapPin className="size-5" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">{s.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{s.address}</p>
                        <p className="mt-0.5 text-xs font-semibold text-primary">{s.hours}</p>
                      </div>
                    </li>
                  ))}
                  {storeInfo.phone && (
                    <li className="flex items-center gap-3">
                      <span className="bg-primary-soft grid size-10 shrink-0 place-items-center rounded-xl text-primary">
                        <Phone className="size-5" strokeWidth={1.75} />
                      </span>
                      <div>
                        <p className="text-sm font-bold">Call the store</p>
                        <p className="text-xs text-primary">{storeInfo.phone}</p>
                      </div>
                    </li>
                  )}
                </ul>
              </div>
              {storeInfo.mapsUrl && (
                <a
                  href={storeInfo.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="grid h-48 place-items-center rounded-3xl border border-border bg-surface-container text-center shadow-soft transition-colors hover:border-primary/40"
                >
                  <span className="flex flex-col items-center gap-2 text-sm font-semibold text-primary">
                    <MapPin className="size-8" strokeWidth={1.5} />
                    Open our location in Google Maps
                  </span>
                </a>
              )}
            </div>
          </section>
        </Fragment>
      ) : null,
  };
  const heroEnabled = brand.homeSections.find((x) => x.id === "hero")?.enabled !== false;

  return (
    <div className="pb-4">
      <HomeAdvertisement offers={offers} enabled={adsEnabled} />
      {heroEnabled && sections.hero}

      {/* Search + filters */}
      <div className="relative z-10 mx-auto mt-6 max-w-5xl px-4 sm:px-6">
        <form
          role="search"
          className="glass-strong flex items-center gap-2 rounded-2xl p-2 shadow-lift"
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
            void navigate({ to: "/search", search: { q, category: undefined } });
          }}
        >
          <Search className="ml-2 size-5 shrink-0 text-muted-foreground" />
          <input
            placeholder="Search for a dish…"
            name="q"
            type="search"
            aria-label="Search the menu"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none placeholder:text-muted-foreground"
          />
          <Button type="submit" size="sm" variant="hero" className="shrink-0">
            Search
          </Button>
        </form>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
          {categories.map((category) => (
            <Link
              key={category.id}
              to="/menu"
              search={{ category: category.slug, sort: "popularity" }}
              className="shrink-0 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              {category.name}
            </Link>
          ))}
        </div>
      </div>

      {catalogMissing && (
        <section className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
          {productsError ? (
            <QueryErrorState error={productsError} label="the menu" />
          ) : (
            <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              The menu hasn't been published yet.
            </p>
          )}
        </section>
      )}

      {products.length > 0 &&
        !bestSellers.length &&
        !recommended.length &&
        !popular.length &&
        brand.homeSections.some((section) => section.enabled && section.id === "recommended") && (
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
            <SectionHeading eyebrow="Menu" title="Available now" />
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {products.slice(0, 4).map((product, index) => (
                <ProductCard key={product.id} product={product} index={index} />
              ))}
            </div>
          </section>
        )}
      {brand.homeSections.filter((x) => x.id !== "hero" && x.enabled).map((x) => sections[x.id])}
    </div>
  );
}
