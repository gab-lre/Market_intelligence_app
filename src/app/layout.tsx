import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navigation from "@/components/Navigation";
import TopHeader from "@/components/TopHeader";
import { getGuideFacts, getProfile } from "@/lib/data";
import { isMvpMode } from "@/lib/flags";

const inter = Inter({ subsets: ["latin"] });

// Les pages relisent les données à chaque requête (pas de pré-rendu figé au build),
// pour que les chiffres suivent la base une fois branchée.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "SaaS Market Intelligence",
  description: "Dénichez des opportunités B2B réelles",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // En mode MVP, les chiffres de la grille de lecture (null hors MVP ou si Supabase ne répond pas).
  const [profile, guide] = await Promise.all([getProfile(), isMvpMode ? getGuideFacts() : null]);

  return (
    <html lang="fr">
      <body className={`${inter.className} bg-[#F4F6F8] text-[#1A1C1E] h-screen w-screen overflow-hidden antialiased selection:bg-[#E6F4EA] print:h-auto print:w-auto print:overflow-visible print:bg-white`}>
        {/* Full container padding for floating effect */}
        <div className="flex h-full w-full p-4 lg:p-6 gap-2 print:block print:h-auto print:p-0">
          <Navigation />
          <main className="flex-1 flex flex-col h-full min-w-0 print:h-auto">
            <TopHeader name={profile?.display_name ?? ""} role={profile?.role ?? ""} guide={guide} />
            <div className="flex-1 overflow-y-auto plugin-noscrollbar flex flex-col print:overflow-visible">
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
