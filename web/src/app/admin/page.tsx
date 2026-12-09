"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// /admin/ is the PWA start URL and the target after pairing: go to the shopping list.
export default function AdminIndex() {
  const router = useRouter();
  useEffect(() => router.replace("/admin/einkauf/"), [router]);
  return null;
}
