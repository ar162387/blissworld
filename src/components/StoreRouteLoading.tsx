export function StoreRouteLoading({ label }: { label: string }) {
  return (
    <main id="main">
      <div className="empty-state" role="status">
        {label}
      </div>
    </main>
  );
}
