export function money(pence: number, currency = "GBP") {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(
    pence / 100,
  );
}
export function pricing(price: number, salePrice?: number) {
  const onSale =
    Number.isInteger(salePrice) && salePrice! >= 0 && salePrice! < price;
  const current = onSale ? salePrice! : price;
  return {
    current,
    original: price,
    onSale,
    saving: price - current,
    percent: price > 0 ? Math.round(((price - current) / price) * 100) : 0,
  };
}
export function fromPounds(value: string) {
  return Math.round(Number(value) * 100);
}
