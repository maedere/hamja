'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';

interface MicrosoftClarityProps {
  projectId: string;
}

export default function MicrosoftClarity({ projectId }: MicrosoftClarityProps) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin') ?? false;

  useEffect(() => {
    if (!isAdminRoute || typeof window === 'undefined') return;
    try {
      const clarityFn = (window as unknown as { clarity?: (...args: unknown[]) => void }).clarity;
      if (typeof clarityFn === 'function') {
        clarityFn('consent', false);
      }
    } catch {
      // ignore if clarity is not initialized
    }
  }, [isAdminRoute]);

  if (!projectId || isAdminRoute) {
    return null;
  }

  return (
    <Script id="microsoft-clarity" strategy="afterInteractive">
      {`
        if (!window.location.pathname.startsWith('/admin')) {
          (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window, document, "clarity", "script", "${projectId}");
        }
      `}
    </Script>
  );
}
