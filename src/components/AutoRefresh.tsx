"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-fetch the server page every few seconds (used while waiting for a WhatsApp QR scan). */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
