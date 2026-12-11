"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Activity, ArrowRight, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publicSiteConfig } from "@/config/public-site";
import {
  PhotoPlaceholder,
  PublicFooter,
  PublicNavbar,
  SectionEyebrow,
  VideoPreview,
} from "@/components/public/PublicSiteChrome";
import { computeHiddenNav } from "@/components/public/public-nav";
import { hrefWithAcademy, publicAcademyIdFromParam } from "@/lib/domain/public-academy";

interface CoachContent {
  name: string;
  role?: string;
  bio?: string;
}

interface CoachVideo {
  id?: string;
  title: string;
  description?: string;
  videoId: string;
  thumbnail: string;
  isFeatured?: boolean;
}

interface CoachesPageData {
  content: {
    coaches?: CoachContent[];
    schedules?: { day: string; time: string; className?: string }[];
    contact?: { phone?: string; email?: string; whatsapp?: string };
  };
  videos: CoachVideo[];
}

const philosophyIcons = {
  activity: Activity,
  shield: ShieldCheck,
  users: Users,
  sparkles: Sparkles,
} as const;

const PRIMARY_CTA = "h-11 bg-[#c8e600] font-bold text-[#08251a] hover:bg-[#d9f528]";

export function CoachesPage() {
  // The academy comes from ?academyId=, the same way as the other public views.
  const academyId = publicAcademyIdFromParam(useSearchParams().get("academyId"));
  const [page, setPage] = useState<CoachesPageData | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // Changing `attempt` refetches the content (the "Coba lagi" button).
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(
          `/api/public/landing?academyId=${encodeURIComponent(academyId)}`,
        );
        if (cancelled) return;
        if (!response.ok) {
          setLoadFailed(true);
          return;
        }
        setPage((await response.json()) as CoachesPageData);
        setLoadFailed(false);
      } catch {
        if (!cancelled) setLoadFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [academyId, attempt]);

  // Only real content is shown. Empty sections are left out entirely.
  const coaches: CoachContent[] = page?.content?.coaches ?? [];
  const videos = (page?.videos ?? []).filter((video) => video.videoId);
  const trainingPhotos = publicSiteConfig.coaches.trainingPhotos.filter((photo) => photo.image);
  const hasHeroImage = Boolean(publicSiteConfig.coaches.heroImage);
  const contact = page?.content?.contact ?? publicSiteConfig.contact;
  const hidden = computeHiddenNav(page, publicSiteConfig);

  return (
    <div className="min-h-screen bg-[#08251a] text-[#f5f5ef]">
      <PublicNavbar activePage="coaches" hidden={hidden} academyId={academyId} />

      <main>
        {loadFailed && (
          <div
            role="status"
            className="flex flex-col items-center gap-3 border-b border-[#c8e600]/20 bg-[#103a29] px-4 py-4 text-center text-sm text-[#f5f5ef]/85 sm:flex-row sm:justify-center"
          >
            <p>Konten pelatih belum dapat dimuat.</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAttempt((n) => n + 1)}
              className="h-11 border-white/45 bg-transparent text-white hover:bg-white/10 hover:text-white"
            >
              Coba lagi
            </Button>
          </div>
        )}

        <section
          className={`grid min-h-[430px] overflow-hidden bg-[#08251a] ${hasHeroImage ? "lg:grid-cols-[0.85fr_1.15fr]" : ""}`}
        >
          <div className="flex flex-col justify-center px-5 py-14 sm:px-8 sm:py-20 lg:pl-[max(2rem,calc((100vw-80rem)/2))] lg:pr-10">
            <SectionEyebrow>Kenali Tim Kami</SectionEyebrow>
            <h1 className="mt-5 text-5xl font-black italic leading-[0.98] tracking-tight sm:text-6xl xl:text-7xl">
              DIDAMPINGI
              <span className="block text-[#c8e600]">PENGALAMAN.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#f5f5ef]/75 sm:text-lg">
              Pelatih kami mendampingi setiap pemain dengan latihan yang terarah,
              lingkungan yang positif, dan semangat untuk terus berkembang.
            </p>
            <div className="mt-8">
              <Button asChild size="lg" className={PRIMARY_CTA}>
                <Link href={hrefWithAcademy("/domain?view=register", academyId)}>
                  Gabung Sekarang <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
          {hasHeroImage && (
            <div className="relative min-h-[300px] sm:min-h-[380px] lg:min-h-[430px]">
              <PhotoPlaceholder
                src={publicSiteConfig.coaches.heroImage}
                alt={publicSiteConfig.coaches.heroImageAlt}
                className="inset-0"
                position="absolute"
                imageClassName="object-[center_35%]"
                priority
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#08251a] via-[#08251a]/10 to-transparent" />
            </div>
          )}
        </section>

        <section id="team" className="scroll-mt-20 bg-[#f5f5ef] px-5 py-16 text-[#08251a] sm:px-8 sm:py-20">
          <div className="mx-auto max-w-7xl">
            <SectionEyebrow>Tim Pelatih</SectionEyebrow>
            {coaches.length > 0 ? (
              <>
                <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="text-3xl font-black italic sm:text-4xl">Kenali Para Pelatih</h2>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-[#526258]">
                      Kenali tim yang hadir untuk membimbing proses belajar dan perkembangan pemain.
                    </p>
                  </div>
                </div>
                <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {coaches.map((coach, index) => (
                    <article key={`${coach.name}-${index}`} className="overflow-hidden rounded-xl border border-[#08251a]/10 bg-white p-5 shadow-sm">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#547b25]">Pelatih 0{index + 1}</p>
                      <h3 className="mt-2 text-xl font-black italic">{coach.name}</h3>
                      {coach.role && <p className="mt-1 text-xs font-semibold text-[#547b25]">{coach.role}</p>}
                      {coach.bio && <p className="mt-4 text-sm leading-6 text-[#526258]">{coach.bio}</p>}
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <div className="mt-3 max-w-2xl">
                <p className="text-base leading-7 text-[#526258]">
                  Daftarkan anak Anda untuk berlatih bersama tim pelatih kami.
                </p>
                <Button asChild className={`mt-6 ${PRIMARY_CTA}`}>
                  <Link href={hrefWithAcademy("/domain?view=register", academyId)}>
                    Gabung Sekarang <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </section>

        <section className="bg-[#103a29] px-5 py-16 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-7xl">
            <SectionEyebrow>Filosofi Kami</SectionEyebrow>
            <div className="mt-3 max-w-2xl">
              <h2 className="text-3xl font-black italic sm:text-4xl">Lebih dari Sekadar Permainan</h2>
              <p className="mt-3 text-sm leading-6 text-[#b8c5bb]">
                Setiap sesi latihan adalah kesempatan untuk mengembangkan kemampuan,
                karakter, dan kecintaan terhadap permainan.
              </p>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {publicSiteConfig.coaches.philosophy.map((item) => {
                const Icon = philosophyIcons[item.icon];
                return (
                  <article key={item.title} className="rounded-xl border border-white/10 bg-[#08251a]/45 p-5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#c8e600] text-[#08251a]">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <h3 className="mt-4 font-bold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-[#b8c5bb]">{item.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {trainingPhotos.length > 0 && (
          <section id="training" className="scroll-mt-20 bg-[#08251a] px-5 py-16 sm:px-8 sm:py-20">
            <div className="mx-auto max-w-7xl">
              <SectionEyebrow>Di Lapangan</SectionEyebrow>
              <h2 className="mt-3 text-3xl font-black italic sm:text-4xl">Latihan Beraksi</h2>
              <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {trainingPhotos.map((photo) => (
                  <figure key={photo.caption} className="overflow-hidden rounded-lg border border-white/10 bg-[#103a29]">
                    <PhotoPlaceholder
                      src={photo.image}
                      alt={photo.alt}
                      className="aspect-[4/3]"
                      imageClassName="transition-transform duration-300 hover:scale-105"
                    />
                    <figcaption className="px-4 py-3 text-sm font-semibold">{photo.caption}</figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}

        {videos.length > 0 && (
          <section className="bg-[#103a29] px-5 py-16 sm:px-8 sm:py-20">
            <div className="mx-auto max-w-7xl">
              <SectionEyebrow>Tonton Sesi Kami</SectionEyebrow>
              <h2 className="mt-3 text-3xl font-black italic sm:text-4xl">Video Latihan</h2>
              <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {videos.slice(0, 4).map((video) => (
                  <VideoPreview
                    key={video.id || video.title}
                    title={video.title}
                    description={video.description ?? ""}
                    thumbnail={video.thumbnail}
                    videoId={video.videoId}
                  />
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="relative overflow-hidden bg-[#08251a] px-5 py-16 sm:px-8 sm:py-20">
          {hasHeroImage && (
            <PhotoPlaceholder
              src={publicSiteConfig.coaches.heroImage}
              alt=""
              className="inset-0"
              position="absolute"
            />
          )}
          <div className="absolute inset-0 bg-[#08251a]/85" />
          <div className="relative mx-auto flex max-w-7xl flex-col items-start justify-between gap-7 md:flex-row md:items-center">
            <div>
              <SectionEyebrow>Mulai Perjalananmu</SectionEyebrow>
              <h2 className="mt-3 text-3xl font-black italic sm:text-4xl">SIAP BERKEMBANG?</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/75">
                Mulai perjalanan futsal dan berkembang bersama tim akademi kami.
              </p>
            </div>
            <Button asChild size="lg" className={PRIMARY_CTA}>
              <Link href={hrefWithAcademy("/domain?view=register", academyId)}>
                Daftar Sekarang <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <PublicFooter contact={contact} hidden={hidden} academyId={academyId} />
    </div>
  );
}
