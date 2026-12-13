"use client";

import { AlertCircle, ArrowLeft, Plus, Search, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Button, buttonClassName } from "../../../../components/ui/button";
import {
  controlClassName,
  Field,
  fieldDescribedBy,
  Input,
  Select,
} from "../../../../components/ui/field";
import { StatusNotice } from "../../../../components/ui/status-notice";
import { PRODUCT_KIND_LABELS } from "../../../../server/catalog/meta";
import type {
  ProductRecipeIngredient,
  ProductWithRecipe,
  SupplyOption,
} from "../../../../server/inventory";
import {
  formatQtyUnit,
  type RecipeFieldErrors,
  SUPPLY_UNIT_SHORT,
} from "../../../../server/inventory/meta";
import {
  addRecipeItemAction,
  removeRecipeItemAction,
  updateRecipeItemAction,
} from "../actions";

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function RecipeIngredientRow({
  productId,
  item,
  onSaved,
  onWarning,
}: {
  productId: number;
  item: ProductRecipeIngredient;
  onSaved: (message: string) => void;
  onWarning: (message: string) => void;
}) {
  const [qty, setQty] = useState(String(item.qty));
  const [qtyError, setQtyError] = useState<string | undefined>();
  const [pendingAction, setPendingAction] = useState<
    "update" | "remove" | null
  >(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setQty(String(item.qty));
  }, [item.qty]);

  const inputId = `recipe-qty-${productId}-${item.supplyId}`;
  const unitShort = SUPPLY_UNIT_SHORT[item.unit];

  function handleUpdate(event: React.FormEvent) {
    event.preventDefault();
    setQtyError(undefined);
    setPendingAction("update");
    startTransition(async () => {
      try {
        const result = await updateRecipeItemAction(
          productId,
          item.supplyId,
          qty,
        );
        if (result.ok) {
          onSaved(result.message);
        } else {
          setQtyError(result.fieldErrors.qty);
          if (result.message) onWarning(result.message);
        }
      } catch {
        onWarning("No se pudo actualizar la cantidad del insumo.");
      } finally {
        setPendingAction(null);
      }
    });
  }

  function handleRemove() {
    setQtyError(undefined);
    setPendingAction("remove");
    startTransition(async () => {
      try {
        const result = await removeRecipeItemAction(productId, item.supplyId);
        if (result.ok) {
          onSaved(result.message);
        } else if (result.message) {
          onWarning(result.message);
        }
      } catch {
        onWarning("No se pudo quitar el insumo de la receta.");
      } finally {
        setPendingAction(null);
      }
    });
  }

  return (
    <li className="border-b border-beige py-3">
      <form
        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
        noValidate
        onSubmit={handleUpdate}
      >
        <div className="grid gap-1.5">
          <label
            className="text-[16px] font-semibold text-marron wrap-anywhere"
            htmlFor={inputId}
          >
            {item.supplyName} ({unitShort})
          </label>
          <Input
            aria-describedby={fieldDescribedBy(inputId, {
              hasError: Boolean(qtyError),
            })}
            autoComplete="off"
            className="sm:max-w-[10rem] tabular-nums"
            id={inputId}
            inputMode="numeric"
            invalid={Boolean(qtyError)}
            name="qty"
            onChange={(event) => setQty(event.target.value)}
            required
            value={qty}
          />
          {qtyError && (
            <p
              className="flex items-start gap-2 rounded-lg bg-amarillo px-3 py-2 text-[15px] font-semibold text-marron"
              id={`${inputId}-error`}
              role="alert"
            >
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 shrink-0"
                size={18}
              />
              <span>{qtyError}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:pt-[30px]">
          <Button
            className="px-3 text-[16px]"
            disabled={pendingAction !== null}
            type="submit"
            variant="secondary"
          >
            {pendingAction === "update" ? "Guardando..." : "Guardar"}
          </Button>
          <Button
            aria-label={`Quitar ${item.supplyName} de la receta`}
            className="px-3 text-[16px]"
            disabled={pendingAction !== null}
            onClick={handleRemove}
            variant="ghost"
          >
            <Trash2 aria-hidden="true" size={18} />
            {pendingAction === "remove" ? "Quitando..." : "Quitar"}
          </Button>
        </div>
      </form>
    </li>
  );
}

function ProductRecipeEditor({
  product,
  allSupplies,
  onSaved,
  onWarning,
}: {
  product: ProductWithRecipe;
  allSupplies: readonly SupplyOption[];
  onSaved: (message: string) => void;
  onWarning: (message: string) => void;
}) {
  const usedIds = useMemo(
    () => new Set(product.items.map((item) => item.supplyId)),
    [product.items],
  );
  const availableSupplies = useMemo(
    () => allSupplies.filter((supply) => !usedIds.has(supply.id)),
    [allSupplies, usedIds],
  );

  const [supplyId, setSupplyId] = useState("");
  const [qty, setQty] = useState("");
  const [addErrors, setAddErrors] = useState<RecipeFieldErrors>({});
  const [adding, startTransition] = useTransition();

  const selectedSupply = availableSupplies.find(
    (item) => String(item.id) === supplyId,
  );
  const supplyFieldId = `add-supply-${product.id}`;
  const qtyFieldId = `add-qty-${product.id}`;

  function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    setAddErrors({});
    startTransition(async () => {
      try {
        const result = await addRecipeItemAction(product.id, supplyId, qty);
        if (result.ok) {
          setSupplyId("");
          setQty("");
          setAddErrors({});
          onSaved(result.message);
        } else {
          setAddErrors(result.fieldErrors);
          if (result.message) onWarning(result.message);
        }
      } catch {
        onWarning("No se pudo agregar el insumo a la receta.");
      }
    });
  }

  return (
    <div className="grid gap-5 border-t border-beige pt-4">
      {product.items.length === 0 ? (
        <p className="text-[15px] text-marron-claro">
          Este producto todavía no tiene insumos asignados.
        </p>
      ) : (
        <ul className="border-t border-beige">
          {product.items.map((item) => (
            <RecipeIngredientRow
              item={item}
              key={item.supplyId}
              onSaved={onSaved}
              onWarning={onWarning}
              productId={product.id}
            />
          ))}
        </ul>
      )}

      {availableSupplies.length === 0 ? (
        <p className="text-[15px] text-marron-claro">
          Todos los insumos registrados ya están en esta receta.
        </p>
      ) : (
        <form
          className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem_auto] sm:items-start"
          noValidate
          onSubmit={handleAdd}
        >
          <Field
            error={addErrors.supplyId}
            htmlFor={supplyFieldId}
            label="Agregar insumo"
          >
            <Select
              aria-describedby={fieldDescribedBy(supplyFieldId, {
                hasError: Boolean(addErrors.supplyId),
              })}
              id={supplyFieldId}
              invalid={Boolean(addErrors.supplyId)}
              name="supplyId"
              onChange={(event) => setSupplyId(event.target.value)}
              required
              value={supplyId}
            >
              <option value="">Elige un insumo</option>
              {availableSupplies.map((supply) => (
                <option key={supply.id} value={String(supply.id)}>
                  {supply.name} ({SUPPLY_UNIT_SHORT[supply.unit]})
                </option>
              ))}
            </Select>
          </Field>

          <Field
            error={addErrors.qty}
            htmlFor={qtyFieldId}
            label={
              selectedSupply
                ? `Cantidad (${SUPPLY_UNIT_SHORT[selectedSupply.unit]})`
                : "Cantidad"
            }
          >
            <Input
              aria-describedby={fieldDescribedBy(qtyFieldId, {
                hasError: Boolean(addErrors.qty),
              })}
              autoComplete="off"
              className="tabular-nums"
              id={qtyFieldId}
              inputMode="numeric"
              invalid={Boolean(addErrors.qty)}
              name="qty"
              onChange={(event) => setQty(event.target.value)}
              placeholder={selectedSupply?.unit === "UNIT" ? "1" : "80"}
              required
              value={qty}
            />
          </Field>

          <div className="sm:pt-[30px]">
            <Button disabled={adding} type="submit" variant="accent">
              <Plus aria-hidden="true" size={20} />
              {adding ? "Guardando..." : "Agregar"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function RecipesManager({
  products,
  supplies,
}: {
  products: readonly ProductWithRecipe[];
  supplies: readonly SupplyOption[];
}) {
  const [query, setQuery] = useState("");
  const [openProductId, setOpenProductId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{
    id: number;
    message: string;
    tone: "success" | "warning";
  } | null>(null);

  const grouped = useMemo(() => {
    const term = normalizeSearch(query);
    const groups = new Map<string, ProductWithRecipe[]>();

    for (const product of products) {
      if (term && !normalizeSearch(product.name).includes(term)) continue;
      const list = groups.get(product.categoryName);
      if (list) {
        list.push(product);
      } else {
        groups.set(product.categoryName, [product]);
      }
    }

    return [...groups.entries()];
  }, [products, query]);

  return (
    <div className="grid gap-6 px-5 py-6 md:px-8 md:py-8 lg:px-12">
      <div>
        <Link
          className={buttonClassName("ghost", "-ml-3 text-[16px]")}
          href="/admin/inventario"
        >
          <ArrowLeft aria-hidden="true" size={20} />
          Volver a inventario
        </Link>
        <h2 className="mt-2 font-serif text-[28px] leading-tight text-marron md:text-[32px]">
          Recetas por producto
        </h2>
      </div>

      {notice && (
        <StatusNotice
          autoDismissMs={notice.tone === "success" ? 6000 : undefined}
          key={notice.id}
          message={notice.message}
          onDismiss={() => setNotice(null)}
          tone={notice.tone}
        />
      )}

      <div className="relative w-full sm:max-w-sm">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-marron-claro"
          size={20}
        />
        <input
          aria-label="Buscar producto por nombre"
          className={controlClassName(false, "pr-12 pl-11")}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar producto por nombre"
          type="search"
          value={query}
        />
        {query && (
          <button
            aria-label="Limpiar búsqueda"
            data-tooltip="Limpiar búsqueda"
            className="absolute top-0 right-0 inline-flex size-12 cursor-pointer items-center justify-center rounded-lg text-marron hover:bg-beige"
            onClick={() => setQuery("")}
            type="button"
          >
            <X aria-hidden="true" size={18} />
          </button>
        )}
      </div>

      {grouped.length === 0 ? (
        <div className="grid justify-items-start gap-3 border-t border-beige py-8">
          <p className="text-[17px] text-marron">
            {query.trim()
              ? `No hay productos que coincidan con "${query.trim()}".`
              : "Todavía no hay productos registrados."}
          </p>
          {query.trim() && (
            <Button onClick={() => setQuery("")} variant="secondary">
              Ver todos los productos
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-8">
          {grouped.map(([categoryName, items]) => {
            const headingId = `recetas-categoria-${items[0].categoryId}`;
            return (
              <section
                aria-labelledby={headingId}
                className="grid gap-2"
                key={categoryName}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3
                    className="font-serif text-2xl leading-tight text-marron"
                    id={headingId}
                  >
                    {categoryName}
                  </h3>
                  <p className="text-[14px] text-marron-claro tabular-nums">
                    {items.length}{" "}
                    {items.length === 1 ? "producto" : "productos"}
                  </p>
                </div>

                <ul className="border-t border-beige">
                  {items.map((product) => {
                    const isOpen = openProductId === product.id;
                    const summary =
                      product.items.length === 0
                        ? "Sin receta"
                        : product.items
                            .map(
                              (ingredient) =>
                                `${ingredient.supplyName}: ${formatQtyUnit(ingredient.qty, ingredient.unit)}`,
                            )
                            .join(", ");

                    return (
                      <li
                        className="grid gap-3 border-b border-beige py-4"
                        key={product.id}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p
                              className={`text-[17px] leading-snug font-semibold wrap-anywhere ${
                                product.active
                                  ? "text-marron"
                                  : "text-marron-claro"
                              }`}
                            >
                              {product.name}
                              {!product.active && " (inactivo)"}
                            </p>
                            <p className="text-[14px] text-marron-claro">
                              {PRODUCT_KIND_LABELS[product.kind]}
                            </p>
                            <p className="mt-1 text-[15px] text-marron wrap-anywhere">
                              {summary}
                            </p>
                          </div>

                          <div className="shrink-0">
                            <Button
                              aria-expanded={isOpen}
                              aria-label={`${isOpen ? "Cerrar" : "Editar"} receta de ${product.name}`}
                              className="px-3 text-[16px]"
                              onClick={() =>
                                setOpenProductId(isOpen ? null : product.id)
                              }
                              variant="secondary"
                            >
                              {isOpen ? "Cerrar" : "Editar receta"}
                            </Button>
                          </div>
                        </div>

                        {isOpen && (
                          <ProductRecipeEditor
                            allSupplies={supplies}
                            onSaved={(message) =>
                              setNotice({
                                id: Date.now(),
                                message,
                                tone: "success",
                              })
                            }
                            onWarning={(message) =>
                              setNotice({
                                id: Date.now(),
                                message,
                                tone: "warning",
                              })
                            }
                            product={product}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
