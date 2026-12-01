import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { getSiteUrl, SITE_BRAND } from "@/lib/seo";

const CLARITY_PROJECT_ID = process.env.NEXT_PUBLIC_CLARITY_ID?.trim() || "zlofo70qlj";
const GOOGLE_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() ||
  "QyQmWObPoW-qr-FK-5XYhcLE3zEe0vUU0aLap1_wQvE";
const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${SITE_BRAND.name} (${SITE_BRAND.spacedName}) | ${SITE_BRAND.tagline}`,
    template: `%s | ${SITE_BRAND.name} (${SITE_BRAND.spacedName})`,
  },
  description: SITE_BRAND.description,
  applicationName: `${SITE_BRAND.name} (${SITE_BRAND.spacedName})`,
  keywords: [
    "هم بام",
    "هم‌بام",
    "همبام",
    "hambam",
    "hambam.vercel.app",
    "میزبانی متقابل",
    "میزبانی دوطرفه",
    "مهمان شدن در سفر",
    "اقامت رایگان در سفر",
    "کوچ سرفینگ ایرانی",
    "میزبان محلی ایران",
    "سفر دوستانه",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: siteUrl,
    siteName: `${SITE_BRAND.name} | ${SITE_BRAND.spacedName}`,
    title: `${SITE_BRAND.name} (${SITE_BRAND.spacedName}) | ${SITE_BRAND.tagline}`,
    description: SITE_BRAND.description,
    images: [
      {
        url: "/images/logo-with-bg.png",
        width: 1200,
        height: 630,
        alt: "هم‌بام (هم بام) - میزبانی متقابل و سفر دوستانه",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_BRAND.name} (${SITE_BRAND.spacedName}) | ${SITE_BRAND.tagline}`,
    description: SITE_BRAND.description,
    images: ["/images/logo-with-bg.png"],
  },
  verification: GOOGLE_SITE_VERIFICATION
    ? {
        google: GOOGLE_SITE_VERIFICATION,
      }
    : undefined,
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/images/logo-icon.png', type: 'image/png' },
    ],
    apple: [
      { url: '/images/logo-icon.png' },
    ],
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: SITE_BRAND.name,
      alternateName: [SITE_BRAND.spacedName, SITE_BRAND.compactName, SITE_BRAND.englishName],
      url: siteUrl,
      logo: `${siteUrl}/images/logo-icon.png`,
      email: SITE_BRAND.email,
      sameAs: [SITE_BRAND.instagram],
    },
    {
      "@type": "WebSite",
      name: `${SITE_BRAND.name} (${SITE_BRAND.spacedName})`,
      alternateName: [SITE_BRAND.spacedName, SITE_BRAND.compactName, SITE_BRAND.englishName],
      url: siteUrl,
      inLanguage: "fa-IR",
      potentialAction: {
        "@type": "SearchAction",
        target: `${siteUrl}/explore?city={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fa" dir="rtl" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        {CLARITY_PROJECT_ID && (
          <Script id="microsoft-clarity" strategy="beforeInteractive">
            {`
              (function(c,l,a,r,i,t,y){
                  c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                  t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                  y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
              })(window, document, "clarity", "script", "${CLARITY_PROJECT_ID}");
            `}
          </Script>
        )}
      </head>
      <body className="min-h-full flex flex-col bg-[#F9F8F6] text-[#1F2937] font-sans">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
