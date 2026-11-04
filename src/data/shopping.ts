export function categorySearchHref(category: { id: string; name: string }) {
  return `/catalogue?${new URLSearchParams({ category: category.id, q: category.name })}`;
}
