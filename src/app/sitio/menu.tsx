import Image from "next/image";
import { formatUsd } from "../../server/money";
import type { SiteProduct } from "../../server/site";

type MenuGroup = { name: string; items: SiteProduct[] };

function MenuItem({ item }: { item: SiteProduct }) {
  return (
    <li
      className={
        item.imageUrl ? "menu-card site-reveal" : "menu-compact site-reveal"
      }
    >
      {item.imageUrl && (
        <div className="menu-photo site-photo">
          <Image
            alt=""
            fill
            sizes="(min-width: 1040px) 350px, (min-width: 640px) 46vw, 92vw"
            src={item.imageUrl}
          />
        </div>
      )}
      <div className="menu-card-text">
        <span>{item.name}</span>
        <span className="site-price">{formatUsd(item.priceCents)}</span>
      </div>
    </li>
  );
}

export function SiteMenu({ groups }: { groups: MenuGroup[] }) {
  return (
    <section aria-labelledby="carta" className="site-container site-section">
      <h2 className="site-heading site-reveal" id="carta" tabIndex={-1}>
        La carta
      </h2>
      {groups.length === 0 ? (
        <p className="site-intro">Todavía no hay productos en la carta.</p>
      ) : (
        <nav aria-label="Categorías de la carta" className="site-categories">
          {groups.map(({ name, items }) => (
            <a
              className="site-link"
              href={`#categoria-${items[0].id}`}
              key={name}
            >
              {name}
            </a>
          ))}
        </nav>
      )}
      {groups.map(({ name, items }) => {
        const id = `categoria-${items[0].id}`;
        return (
          <section aria-labelledby={id} className="menu-group" key={name}>
            <h3 className="menu-heading site-reveal" id={id} tabIndex={-1}>
              {name}
            </h3>
            {[
              items.filter(({ imageUrl }) => imageUrl),
              items.filter(({ imageUrl }) => !imageUrl),
            ]
              .filter((group) => group.length > 0)
              .map((group) => (
                <ul className="menu-grid" key={group[0].id}>
                  {group.map((item) => (
                    <MenuItem item={item} key={item.id} />
                  ))}
                </ul>
              ))}
          </section>
        );
      })}
    </section>
  );
}
