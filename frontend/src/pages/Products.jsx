import { useState } from "react";
import { useResource } from "../lib/useResource";
import { imageUrl, safeUrl } from "../lib/urls";
import ResourceState from "../components/ResourceState";
export function ProductCard({ product }) {
  return (
    <article className="product-card">
      <div className="product-image">
        <img src={imageUrl(product.image)} alt={product.name} loading="lazy" />
      </div>
      <div className="product-body">
        <h3 className="product-name">{product.name}</h3>
        <p className="product-meta">
          {product.quantity && product.unit
            ? `Weight/Volume: ${product.quantity} ${product.unit}`
            : ""}
        </p>
        <p className="product-meta product-brand">
          Brand: {product.brand || "—"}
        </p>
        <p className="product-price">
          ₹{" "}
          {Number.isFinite(Number(product.price))
            ? Number(product.price).toFixed(2)
            : "—"}
        </p>
        <p className="product-desc">{product.description}</p>
        <a
          href={`/product-detail/${encodeURIComponent(product._id ?? product.id)}`}
          className="product-view-btn"
        >
          View Product
        </a>
      </div>
    </article>
  );
}
export default function Products() {
  const resource = useResource("/api/products");
  const [animal, setAnimal] = useState("");
  const [type, setType] = useState("");
  const products = (
    Array.isArray(resource.data) ? resource.data : resource.data?.products || []
  ).filter(
    (product) =>
      (!animal || product.category === animal) &&
      (!type || product.type === type),
  );
  const groups = Object.groupBy
    ? Object.groupBy(products, (p) => p.type || "Uncategorized")
    : products.reduce((groups, p) => {
        (groups[p.type || "Uncategorized"] ||= []).push(p);
        return groups;
      }, {});
  return (
    <main>
      <section className="products-hero">
        <h1 className="products-title">Products for Every Kind of Pet</h1>
        <p className="products-subtitle">
          Browse curated food, lotions, medicines, accessories, and toys chosen
          to keep tails wagging, whiskers twitching, and feathers bright.
        </p>
      </section>
      <section className="product-filters-container">
        <div className="filter-group">
          <br />
          <label htmlFor="animal-category">Filter by Animal:</label>
          <select
            id="animal-category"
            value={animal}
            onChange={(event) => setAnimal(event.target.value)}
          >
            <option value="">All Animals</option>
            {["Dog", "Cat", "Bird", "Fish", "Small Animal"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <br />
          <label htmlFor="product-type">Filter by Type:</label>
          <select
            id="product-type"
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            <option value="">All Types</option>
            {["Food", "Lotion", "Syrup", "Medicine", "Toy", "Accessory"].map(
              (value) => (
                <option key={value}>{value}</option>
              ),
            )}
          </select>
        </div>
      </section>
      <div id="dynamic-product-sections">
        <ResourceState
          {...resource}
          empty={!products.length && "No products match the selected filters."}
        >
          {Object.entries(groups)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([name, items]) => (
              <section key={name} className="products-section">
                <div className="products-section-header">
                  <h2 className="products-section-title">{name}</h2>
                </div>
                <div className="products-row">
                  {items.map((product) => (
                    <ProductCard
                      key={product._id ?? product.id}
                      product={product}
                    />
                  ))}
                </div>
              </section>
            ))}
        </ResourceState>
      </div>
    </main>
  );
}
export function ProductDetail({ id }) {
  const resource = useResource(`/api/products/${encodeURIComponent(id)}`);
  const product = resource.data?.product || resource.data;
  return (
    <main>
      <section className="products-section">
        <a href="/products">← All products</a>
        <ResourceState {...resource}>
          {product && (
            <>
              <h1>{product.name}</h1>
              <ProductCard product={product} />
              <div className="product-marketplaces">
                {(product.marketplaces || []).map((market, i) =>
                  safeUrl(market.url || market.link) ? (
                    <a
                      key={i}
                      className="product-view-btn"
                      href={safeUrl(market.url || market.link)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View on {market.name}
                    </a>
                  ) : null,
                )}
                {["amazon", "flipkart", "meesho"].map((name) => {
                  const url = safeUrl(
                    product[`${name}_link`] ||
                      product[`${name}_url`] ||
                      product[name],
                  );
                  return url ? (
                    <a
                      key={name}
                      className="product-view-btn"
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View on {name}
                    </a>
                  ) : null;
                })}
              </div>
            </>
          )}
        </ResourceState>
      </section>
    </main>
  );
}
