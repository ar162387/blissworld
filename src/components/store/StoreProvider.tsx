"use client";
import { useEffect, useMemo, type ReactNode } from "react";
import {
  useCommerce,
  storefrontCatalogue,
  cataloguePersistence,
} from "@/lib/demo-store";
export function StoreProvider({ children }: { children: ReactNode }) {
  const hydrate = useCommerce((s) => s.hydrate);
  useEffect(() => {
    void hydrate();
    const sync = (event: StorageEvent) => {
      if (useCommerce.getState().connected) {
        if (event.key === "marvdeluxe.cart.v1") {
          try {
            const cart = JSON.parse(event.newValue || "[]");
            if (Array.isArray(cart))
              useCommerce.setState((s) => ({ data: { ...s.data, cart } }));
          } catch {}
        }
        return;
      }
      if (event.key !== "blissworld.demo.v2") return;
      try {
        const data = cataloguePersistence.read();
        if (data) {
          useCommerce.setState({
            data,
            notice: "Demo updated from another browser tab.",
          });
          void import("@/lib/media")
            .then(async ({ allMedia }) => {
              const blobs = await allMedia();
              for (const [id, blob] of Object.entries(blobs)) {
                if (!useCommerce.getState().media[id])
                  useCommerce
                    .getState()
                    .addMedia(id, URL.createObjectURL(blob));
              }
            })
            .catch(() =>
              useCommerce.setState({
                error: "Updated images could not be loaded.",
              }),
            );
        }
      } catch {
        useCommerce.setState({
          error: "The other tab’s saved changes could not be read.",
        });
      }
    };
    let checked = Date.now();
    const refresh = (admin: boolean) => {
      if (!useCommerce.getState().connected || useCommerce.getState().saving)
        return;
      checked = Date.now();
      void useCommerce
        .getState()
        .refresh(admin, true)
        .catch(() => {});
    };
    const inStudio = () =>
      window.location.pathname === "/studio" && useCommerce.getState().admin;
    // Only the owner's studio needs live orders. Shoppers refresh when they
    // return to the tab, and checkout rechecks stock and prices on the server.
    const timer = window.setInterval(() => {
      if (!document.hidden && inStudio()) refresh(true);
    }, 15000);
    const onFocus = () => {
      const admin = inStudio();
      if (admin || Date.now() - checked >= 60000) refresh(admin);
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
    };
  }, [hydrate]);
  return <>{children}</>;
}
export function useStore() {
  const data = useCommerce((s) => s.data),
    media = useCommerce((s) => s.media),
    ready = useCommerce((s) => s.ready),
    error = useCommerce((s) => s.error);
  const store = useMemo(() => storefrontCatalogue(data, media), [data, media]);
  return {
    store,
    ready,
    error,
    saving: false,
    refresh: async () => true,
    save: async (value: typeof store) =>
      useCommerce
        .getState()
        .commit({ ...useCommerce.getState().data, catalogue: value }),
  };
}
