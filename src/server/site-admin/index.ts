import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDatabase } from "../db/client";
import { promotions, settings } from "../db/schema";
import { formatContact, parseContact, parseHours } from "../site/contact";

type Database = Awaited<ReturnType<typeof getDatabase>>;

export type SiteSettingsValues = {
  shopName: string;
  about: string;
  phone: string;
  address: string;
  hours: string;
  note: string;
  vatRate: string;
};

export type SiteSettingsErrors = Partial<
  Record<keyof SiteSettingsValues, string>
>;
export type PromotionValues = { title: string; body: string };
export type PromotionErrors = Partial<Record<keyof PromotionValues, string>>;
export type ValidatedSiteSettings = {
  shopName: string;
  about: string;
  phone: string;
  address: string;
  hours: string;
  note: string;
  vatBps: number;
  contactText: string;
};

export type SiteSettingsState = {
  status: "idle" | "error" | "saved";
  message?: string;
  fieldErrors: SiteSettingsErrors;
  values: SiteSettingsValues;
  noticeId?: number;
};

export type PromotionFormState = {
  status: "idle" | "error" | "saved";
  message?: string;
  fieldErrors: PromotionErrors;
  values: PromotionValues;
  noticeId?: number;
};

export type PromotionToggleState = {
  status: "idle" | "error" | "saved";
  message?: string;
  noticeId?: number;
};

const percentage = z
  .string()
  .trim()
  .regex(/^\d{1,3}(?:[.,]\d{1,2})?$/, "Escribe un porcentaje de 0 a 100.")
  .transform((value, ctx) => {
    const [whole, fraction = ""] = value.replace(",", ".").split(".");
    const vatBps = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (vatBps > 10_000) {
      ctx.addIssue({
        code: "custom",
        message: "El IVA debe estar entre 0 y 100.",
      });
      return z.NEVER;
    }
    return vatBps;
  });

const settingsSchema = z.object({
  shopName: z.string().trim().min(1, "Escribe el nombre del local."),
  about: z.string().trim(),
  phone: z
    .string()
    .trim()
    .refine((value) => !value || /^(?=(?:\D*\d){6})[\d\s()+-]+$/.test(value), {
      message: "Escribe el teléfono con números, o deja el campo vacío.",
    }),
  address: z.string().trim(),
  hours: z
    .string()
    .trim()
    .refine((value) => !value || Boolean(parseHours(value)), {
      message: "Escribe un horario como 9:00 a 19:00 o deja el campo vacío.",
    }),
  note: z.string().trim(),
  vatRate: percentage,
});

const promotionSchema = z.object({
  title: z.string().trim().min(1, "Escribe el título de la promoción."),
  body: z.string().trim().min(1, "Escribe el texto de la promoción."),
});

function fieldErrors<T extends string>(
  issues: readonly { path: readonly unknown[]; message: string }[],
): Partial<Record<T, string>> {
  const errors: Partial<Record<T, string>> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !(key in errors)) {
      errors[key as T] = issue.message;
    }
  }
  return errors;
}

export function readSiteSettingsValues(formData: FormData): SiteSettingsValues {
  return {
    shopName: String(formData.get("shopName") ?? ""),
    about: String(formData.get("about") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    address: String(formData.get("address") ?? ""),
    hours: String(formData.get("hours") ?? ""),
    note: String(formData.get("note") ?? ""),
    vatRate: String(formData.get("vatRate") ?? ""),
  };
}

export function validateSiteSettings(raw: SiteSettingsValues) {
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false as const,
      fieldErrors: fieldErrors<keyof SiteSettingsValues>(parsed.error.issues),
    };
  }
  const { vatRate, ...values } = parsed.data;
  return {
    ok: true as const,
    data: {
      ...values,
      vatBps: vatRate,
      contactText: formatContact(values),
    },
  };
}

export function readPromotionValues(formData: FormData): PromotionValues {
  return {
    title: String(formData.get("title") ?? ""),
    body: String(formData.get("body") ?? ""),
  };
}

export function validatePromotion(raw: PromotionValues) {
  const parsed = promotionSchema.safeParse(raw);
  return parsed.success
    ? { ok: true as const, data: parsed.data }
    : {
        ok: false as const,
        fieldErrors: fieldErrors<keyof PromotionValues>(parsed.error.issues),
      };
}

export async function readSiteAdminData(db?: Database) {
  const database = db ?? (await getDatabase());
  const [[shop], promotionRows] = await Promise.all([
    database
      .select({
        shopName: settings.shopName,
        about: settings.about,
        contactText: settings.contactText,
        vatBps: settings.vatBps,
      })
      .from(settings)
      .where(eq(settings.id, 1))
      .limit(1),
    database
      .select({
        id: promotions.id,
        title: promotions.title,
        body: promotions.body,
        active: promotions.active,
      })
      .from(promotions)
      .orderBy(asc(promotions.id)),
  ]);
  if (!shop) throw new Error("Falta la configuración del local.");
  const contact = parseContact(shop.contactText);
  return {
    settings: {
      shopName: shop.shopName,
      about: shop.about,
      ...contact,
      vatRate: (shop.vatBps / 100).toString(),
    },
    promotions: promotionRows,
  };
}

export async function saveSiteSettingsRecord(
  input: ValidatedSiteSettings,
  db?: Database,
): Promise<boolean> {
  const database = db ?? (await getDatabase());
  const [updated] = await database
    .update(settings)
    .set({
      shopName: input.shopName,
      about: input.about,
      contactText: input.contactText,
      vatBps: input.vatBps,
    })
    .where(eq(settings.id, 1))
    .returning({ id: settings.id });
  return Boolean(updated);
}

export async function createPromotionRecord(
  input: PromotionValues,
  db?: Database,
) {
  const database = db ?? (await getDatabase());
  const [created] = await database
    .insert(promotions)
    .values({
      title: input.title,
      body: input.body,
      imageUrl: null,
      active: true,
      startsAt: null,
      endsAt: null,
    })
    .returning({ id: promotions.id });
  return created.id;
}

export async function updatePromotionRecord(
  id: number,
  input: PromotionValues,
  db?: Database,
) {
  const database = db ?? (await getDatabase());
  const [updated] = await database
    .update(promotions)
    .set({ title: input.title, body: input.body })
    .where(eq(promotions.id, id))
    .returning({ id: promotions.id });
  return Boolean(updated);
}

export async function setPromotionActiveRecord(
  id: number,
  active: boolean,
  db?: Database,
) {
  const database = db ?? (await getDatabase());
  const [updated] = await database
    .update(promotions)
    .set({ active })
    .where(eq(promotions.id, id))
    .returning({ id: promotions.id });
  return Boolean(updated);
}
