"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, Trophy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publicSiteConfig } from "@/config/public-site";
import { hrefWithAcademy } from "@/lib/domain/public-academy";

export type PublicNavId = "home" | "programs" | "schedule" | "about" | "coaches" | "contact" | "status";

const navigation: { label: string; href: string; id: PublicNavId }[] = [
  { label: "Beranda", href: "/#top", id: "home" },
  { label: "Program", href: "/#programs", id: "programs" },
  { label: "Jadwal", href: "/#schedule", id: "schedule" },
  { label: "Tentang", href: "/#about", id: "about" },
  { label: "Pelatih", href: "/coaches", id: "coaches" },
  { label: "Kontak", href: "/#contact", id: "contact" },
  { label: "Cek Status", href: "/domain?view=status", id: "status" },
];

export function PublicNavbar({
  activePage,
  onLoginClick,
  hidden = [],
  academyId,
}: {
  activePage: "home" | "coaches";
  onLoginClick?: () => void;
  /** Keeps the academy of the URL on every link. The default academy adds nothing. */
  academyId?: string;
  /** Nav items to leave out, for example when their section has no content. */
  hidden?: PublicNavId[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const visibleNavigation = navigation.filter((item) => !hidden.includes(item.id));

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#08251a] text-white">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/#top" className="flex shrink-0 items-center gap-2.5" aria-label="Beranda ActiveKids Academy">
          {publicSiteConfig.logo.image ? (
            <PhotoPlaceholder
              src={publicSiteConfig.logo.image}
              alt={publicSiteConfig.logo.imageAlt}
              className="h-9 w-9 rounded-lg"
              imageClassName="object-contain p-0.5"
            />
          ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#c8e600] text-[#08251a]">
              <Trophy className="h-5 w-5" aria-hidden />
            </span>
          )}
          <span className="leading-tight">
            <span className="block text-sm font-black tracking-wide">{publicSiteConfig.logo.text}</span>
            <span className="block text-[10px] font-semibold tracking-[0.18em] text-white/65">{publicSiteConfig.logo.subtext}</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-5 lg:flex" aria-label="Navigasi utama">
          {visibleNavigation.map((item) => {
            const active = item.id === activePage || (activePage === "coaches" && item.id === "coaches");
            return (
              <Link
                key={item.id}
                href={hrefWithAcademy(item.href, academyId)}
                aria-current={active ? "page" : undefined}
                className={`text-xs font-medium transition-colors hover:text-[#c8e600] ${active ? "text-[#c8e600]" : "text-white/85"}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {onLoginClick ? (
            <Button
              variant="ghost"
              onClick={onLoginClick}
              className="hidden h-11 text-white hover:bg-white/10 hover:text-white sm:inline-flex"
            >
              Masuk
            </Button>
          ) : (
            <Link
              href="/admin"
              className="hidden h-11 items-center rounded-md px-3 text-sm text-white/85 transition-colors hover:bg-white/10 hover:text-white sm:inline-flex"
            >
              Masuk
            </Link>
          )}
          <Link
            href={hrefWithAcademy("/domain?view=register", academyId)}
            className="inline-flex h-11 items-center rounded-md bg-[#c8e600] px-4 text-sm font-bold text-[#08251a] transition-colors hover:bg-[#d9f528]"
          >
            Daftar
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-white/20 text-white lg:hidden"
          aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <nav className="border-t border-white/10 bg-[#08251a] px-4 py-3 lg:hidden" aria-label="Navigasi seluler">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {visibleNavigation.map((item) => {
              const active = item.id === activePage || (activePage === "coaches" && item.id === "coaches");
              return (
                <Link
                  key={item.id}
                  href={hrefWithAcademy(item.href, academyId)}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={`flex min-h-11 items-center rounded-md px-3 py-2.5 text-sm font-medium ${active ? "bg-white/10 text-[#c8e600]" : "text-white/85 hover:bg-white/5"}`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-2 flex gap-2 border-t border-white/10 pt-3">
              {onLoginClick ? (
                <Button
                  variant="outline"
                  onClick={() => { setMenuOpen(false); onLoginClick(); }}
                  className="h-11 border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white"
                >
                  Masuk
                </Button>
              ) : (
                <Link
                  href="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex h-11 items-center rounded-md border border-white/25 px-4 text-sm text-white"
                >
                  Masuk
                </Link>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

export function PublicFooter({
  academyName = publicSiteConfig.academyName,
  contact = publicSiteConfig.contact,
  hidden = [],
  academyId,
}: {
  academyName?: string;
  academyId?: string;
  contact?: { email?: string; phone?: string; whatsapp?: string };
  /** Footer links to leave out, for example when their section has no content. */
  hidden?: PublicNavId[];
}) {
  const footerLinks: { label: string; href: string; id: PublicNavId }[] = [
    { label: "Beranda", href: "/#top", id: "home" },
    { label: "Program", href: "/#programs", id: "programs" },
    { label: "Jadwal", href: "/#schedule", id: "schedule" },
    { label: "Tentang", href: "/#about", id: "about" },
    { label: "Pelatih", href: "/coaches", id: "coaches" },
    { label: "Kontak", href: "/#contact", id: "contact" },
  ];
  const socials = Object.entries(publicSiteConfig.socialLinks).filter(([, href]) => href);
  // The contact column is shown only when a channel is configured.
  const hasContactChannel = Boolean(contact.phone || contact.email || contact.whatsapp || socials.length > 0);
  const visibleLinks = footerLinks.filter(
    (item) => !hidden.includes(item.id) && (item.id !== "contact" || hasContactChannel),
  );

  return (
    <footer className="border-t border-white/10 bg-[#08251a] text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 sm:px-8 md:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <Link href="/#top" className="flex w-fit items-center gap-2.5">
            {publicSiteConfig.logo.image ? (
              <PhotoPlaceholder
                src={publicSiteConfig.logo.image}
                alt={publicSiteConfig.logo.imageAlt}
                className="h-9 w-9 rounded-lg"
                imageClassName="object-contain p-0.5"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#c8e600] text-[#08251a]">
                <Trophy className="h-5 w-5" aria-hidden />
              </span>
            )}
            <span className="leading-tight">
              <span className="block text-sm font-black tracking-wide">{publicSiteConfig.logo.text}</span>
              <span className="block text-[10px] font-semibold tracking-[0.18em] text-white/65">{publicSiteConfig.logo.subtext}</span>
            </span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-6 text-white/65">
            Tempat belajar futsal, membangun karakter, dan berkembang bersama.
          </p>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[#c8e600]">Jelajahi</h2>
          <nav className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1" aria-label="Navigasi footer">
            {visibleLinks.map((item) => (
              <Link
                key={item.label}
                href={hrefWithAcademy(item.href, academyId)}
                className="inline-flex min-h-11 items-center text-sm text-white/70 transition-colors hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {hasContactChannel && (
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[#c8e600]">Kontak</h2>
            <div className="mt-3 space-y-1 text-sm text-white/70">
              {contact.phone && (
                <a className="flex min-h-11 items-center hover:text-white" href={`tel:${contact.phone}`}>{contact.phone}</a>
              )}
              {contact.email && (
                <a className="flex min-h-11 items-center hover:text-white" href={`mailto:${contact.email}`}>{contact.email}</a>
              )}
              {contact.whatsapp && (
                <a
                  className="flex min-h-11 items-center hover:text-white"
                  href={`https://wa.me/${contact.whatsapp.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp
                </a>
              )}
            </div>
            {socials.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-4 text-xs">
                {socials.map(([network, href]) => (
                  <a key={network} href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center capitalize text-white/70 hover:text-white">
                    {network}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-5 py-4 text-xs text-white/50 sm:px-8">
          © {new Date().getFullYear()} {academyName}. Hak cipta dilindungi.
        </p>
      </div>
    </footer>
  );
}

export function SectionEyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#c8e600]">
      <span className="h-1 w-6 rounded-full bg-[#c8e600]" aria-hidden />
      {children}
    </p>
  );
}

/**
 * Photo slot. Renders nothing when there is no image or the image fails to
 * load, so visitors never see an empty box or a developer label.
 */
export function PhotoPlaceholder({
  src,
  alt,
  className,
  imageClassName,
  priority = false,
  position = "relative",
}: {
  src: string;
  alt: string;
  className: string;
  imageClassName?: string;
  priority?: boolean;
  position?: "absolute" | "relative";
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) return null;

  return (
    <div className={`${position} overflow-hidden bg-[#183d2d] ${className}`}>
      <img
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        onError={() => setFailed(true)}
        className={`absolute inset-0 h-full w-full object-cover ${imageClassName ?? ""}`}
      />
    </div>
  );
}

/** Click-to-play YouTube card. Renders nothing without a video ID. */
export function VideoPreview({
  title,
  description,
  thumbnail,
  videoId,
  className = "",
}: {
  title: string;
  description: string;
  thumbnail: string;
  videoId: string;
  className?: string;
}) {
  const [playing, setPlaying] = useState(false);

  if (!videoId) return null;

  if (playing) {
    return (
      <div className={`aspect-video overflow-hidden rounded-xl bg-black ${className}`}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`}
          title={title}
          allow="encrypted-media; picture-in-picture"
          allowFullScreen
          loading="lazy"
          className="h-full w-full"
        />
      </div>
    );
  }

  return (
    <div className={`overflow-hidden rounded-xl border border-white/10 bg-[#103a29] ${className}`}>
      <button
        type="button"
        onClick={() => setPlaying(true)}
        aria-label={`Putar ${title}`}
        className="group relative block aspect-video w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#c8e600]"
      >
        <PhotoPlaceholder src={thumbnail} alt="" className="h-full w-full" />
        <span className="absolute inset-0 bg-gradient-to-t from-[#08251a]/90 via-[#08251a]/15 to-transparent" />
        <span className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/70 bg-[#08251a]/70 text-white transition-colors group-hover:bg-[#c8e600] group-hover:text-[#08251a]">
          <span className="ml-1 border-y-[7px] border-y-transparent border-l-[11px] border-l-current" aria-hidden />
        </span>
      </button>
      <div className="px-4 py-3">
        <h3 className="font-bold text-white">{title}</h3>
        <p className="mt-1 text-sm leading-5 text-white/65">{description}</p>
      </div>
    </div>
  );
}
