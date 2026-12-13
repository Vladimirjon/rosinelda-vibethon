"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { requireUser } from "../../server/auth";
import { getDatabase } from "../../server/db/client";
import {
  type CartLine,
  type CloseSaleInput,
  type CloseSaleResult,
  closeSale,
  quoteCart,
  SaleConfirmationPendingError,
} from "../../server/sales";
import { readDemand } from "../../server/sales/order";
import { CartCatalogError } from "../../server/sales/quote";

export type QuoteData = Awaited<ReturnType<typeof quoteCart>>;

export type QuoteActionResult =
  | { ok: true; quote: QuoteData; insufficientSupplies: string[] }
  | { ok: false; kind: "validation" | "catalog" | "error"; message: string };

export type ClientPaymentInput = CloseSaleInput["payment"];

export type ClientCloseSaleInput = {
  orderId: string;
  revision: number;
  attemptId: string;
  lines: CartLine[];
  discountPercent?: number;
  redeemReward?: boolean;
  customerId?: number;
  quoteHash: string;
  payment: ClientPaymentInput;
};

export type CloseSaleActionResult =
  | CloseSaleResult
  | {
      status: "pending_confirmation";
      attemptId: string;
      message: string;
    }
  | {
      status: "validation_error";
      message: string;
      field?: "receivedCents" | "reference";
    }
  | {
      status: "error";
      message: string;
    };

const lineOptionInputSchema = z.object({
  productId: z.number(),
  qty: z.number(),
});

const lineInputSchema = z.object({
  productId: z.number(),
  qty: z.number(),
  options: z.array(lineOptionInputSchema).optional(),
});

const linesInputSchema = z.array(lineInputSchema);

const closeInputSchema = z.object({
  orderId: z.string(),
  revision: z.number(),
  attemptId: z.string(),
  lines: linesInputSchema,
  discountPercent: z.number().optional(),
  redeemReward: z.boolean().optional(),
  customerId: z.number().optional(),
  quoteHash: z.string(),
  payment: z.discriminatedUnion("method", [
    z.object({ method: z.literal("CASH"), receivedCents: z.number() }),
    z.object({
      method: z.literal("CARD"),
      testCard: z.enum(["APPROVE", "REJECT"]),
    }),
    z.object({ method: z.literal("TRANSFER"), reference: z.string() }),
    z.object({ method: z.literal("REWARD") }),
  ]),
});

function formatCloseValidationError(error: z.ZodError): {
  message: string;
  field?: "receivedCents" | "reference";
} {
  const issue = error.issues[0];
  const path = issue?.path ?? [];

  if (path[0] === "payment" && path[1] === "reference") {
    if (issue.code === "too_big") {
      return {
        field: "reference",
        message: "La referencia puede tener hasta 64 caracteres.",
      };
    }
    return {
      field: "reference",
      message:
        "Falta la referencia de la transferencia. Cópiala del comprobante del cliente.",
    };
  }

  if (path[0] === "payment" && path[1] === "receivedCents") {
    return {
      field: "receivedCents",
      message:
        issue.code === "custom"
          ? issue.message
          : "Ingresa un monto de efectivo válido.",
    };
  }

  if (path[0] === "payment" && issue?.code === "custom") {
    return { message: issue.message };
  }

  if (path[0] === "lines") {
    return {
      message:
        path.length === 1 &&
        (issue.code === "too_small" || issue.code === "custom")
          ? "El carrito está vacío."
          : "Revisa los productos y cantidades del pedido.",
    };
  }

  return { message: "Revisa los datos del cobro e intenta de nuevo." };
}

export async function quoteCartAction(
  rawLines: unknown,
  rawDiscount?: unknown,
  rawReward?: unknown,
): Promise<QuoteActionResult> {
  await requireUser();

  try {
    const parsed = linesInputSchema.parse(rawLines);
    const db = await getDatabase();
    const discount = z.number().optional().parse(rawDiscount);
    const reward = z.boolean().optional().parse(rawReward);
    const quote = await quoteCart(db, parsed, discount, reward);
    const demand = await readDemand(db, quote.lines);
    const insufficientSupplies = demand
      .filter(({ supply, units }) => BigInt(supply.stockQty) < units)
      .map(({ supply }) => supply.name);
    return { ok: true, quote, insufficientSupplies };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof CartCatalogError) {
      return { ok: false, kind: "catalog", message: error.message };
    }
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      return {
        ok: false,
        kind: "validation",
        message:
          issue?.path.length === 0 && issue.code === "too_small"
            ? "El carrito está vacío."
            : "Revisa los productos del pedido.",
      };
    }
    return {
      ok: false,
      kind: "error",
      message:
        "No se pudo calcular el total. Revisa la conexión e intenta de nuevo.",
    };
  }
}

export async function closeSaleAction(
  rawInput: unknown,
): Promise<CloseSaleActionResult> {
  const user = await requireUser();

  let parsed: z.output<typeof closeInputSchema>;
  try {
    parsed = closeInputSchema.parse(rawInput);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        status: "validation_error",
        ...formatCloseValidationError(error),
      };
    }
    return {
      status: "validation_error",
      message: "Revisa los datos del cobro e intenta de nuevo.",
    };
  }

  // El cajero sale siempre de la sesión; los precios se ignoran en el servidor.
  const input: CloseSaleInput = {
    cashierId: user.id,
    orderId: parsed.orderId,
    revision: parsed.revision,
    attemptId: parsed.attemptId,
    lines: parsed.lines,
    discountPercent: parsed.discountPercent,
    redeemReward: parsed.redeemReward,
    customerId: parsed.customerId,
    quoteHash: parsed.quoteHash,
    payment: parsed.payment,
  };

  try {
    const db = await getDatabase();
    const result = await closeSale(db, input);

    if (result.status === "approved") {
      revalidatePath("/caja");
      revalidatePath("/facturas");
      revalidatePath("/cocina");
      revalidatePath("/admin");
      revalidatePath("/admin/inventario");
    } else if (
      result.status === "conflict" &&
      (result.reason === "price_changed" ||
        result.reason === "insufficient_points")
    ) {
      revalidatePath("/caja");
    }

    return result;
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof SaleConfirmationPendingError) {
      return {
        status: "pending_confirmation",
        attemptId: error.attemptId,
        message: error.message,
      };
    }
    if (error instanceof z.ZodError) {
      return {
        status: "validation_error",
        ...formatCloseValidationError(error),
      };
    }
    if (error instanceof CartCatalogError) {
      return {
        status: "validation_error",
        message: error.message,
      };
    }
    return {
      status: "error",
      message:
        "No se pudo completar el cobro. Revisa la conexión y consulta de nuevo antes de intentar otro pago.",
    };
  }
}
