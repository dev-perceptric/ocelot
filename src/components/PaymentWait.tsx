"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

// After Stripe sends people back, the webhook may take a few seconds. Check again until it lands.
export function PaymentWait() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries >= 20) return;
    const t = setTimeout(() => { router.refresh(); setTries((n) => n + 1); }, 3000);
    return () => clearTimeout(t);
  }, [tries, router]);
  return <p className="mt-4 border border-border bg-surface p-4 text-body rounded-[var(--radius-card)]" role="status">
    {tries >= 20 ? "We haven't heard from Stripe yet. Reload this page in a minute." : "Payment received. Confirming with Stripe."}
  </p>;
}
