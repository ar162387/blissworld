"use client";
import { Suspense } from "react";
import { Catalogue } from "../Catalogue";
export function CategoryView({ id }: { id: string }) {
  return (
    <Suspense
      fallback={<div className="empty-state">Opening the collection…</div>}
    >
      <Catalogue category={id} />
    </Suspense>
  );
}
