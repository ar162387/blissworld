import { money, pricing } from "@/data/pricing";
export function Price({
  price,
  salePrice,
  detailed = false,
}: {
  price: number;
  salePrice?: number;
  detailed?: boolean;
}) {
  const p = pricing(price, salePrice);
  return (
    <div className={`store-price ${detailed ? "store-price-large" : ""}`}>
      <div>
        <strong>
          <span className="sr-only">Current price </span>
          {money(p.current)}
        </strong>
        {p.onSale && (
          <>
            <del>
              <span className="sr-only">Original price </span>
              {money(p.original)}
            </del>
            <span className="saving-badge">{p.percent}% off</span>
          </>
        )}
      </div>
      {detailed && p.onSale && (
        <p className="price-saving">You save {money(p.saving)}</p>
      )}
    </div>
  );
}
