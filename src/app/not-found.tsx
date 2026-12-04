import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicFooter, PublicNavbar } from "@/components/public/PublicSiteChrome";

/** Shown for unknown URLs and for notFound() calls. Bahasa Indonesia, public styling. */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#08251a] text-[#f5f5ef]">
      <PublicNavbar activePage="home" />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-start justify-center gap-6 px-5 py-20 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c8e600]">Error 404</p>
        <h1 className="text-4xl font-black italic leading-tight sm:text-5xl">Halaman tidak ditemukan</h1>
        <p className="max-w-xl text-base leading-7 text-[#f5f5ef]/75">
          Alamat yang Anda buka tidak tersedia. Periksa kembali tautannya, atau kembali ke halaman utama akademi.
        </p>
        <Button asChild size="lg" className="h-11 bg-[#c8e600] font-bold text-[#08251a] hover:bg-[#d9f528]">
          <Link href="/">
            Kembali ke halaman utama <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      </main>
      <PublicFooter />
    </div>
  );
}
