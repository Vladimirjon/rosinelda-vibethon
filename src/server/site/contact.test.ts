import { expect, test } from "vitest";
import { formatContact, parseContact, parseHours } from "./contact";

test("el contacto se escribe y se lee igual", () => {
  const contact = {
    phone: "(06) 264-0108",
    address: "Yacucalle, Ibarra",
    hours: "Todos los días, 9:00 a 19:00",
    note: "Entrega a domicilio.",
  };
  expect(parseContact(formatContact(contact))).toEqual(contact);
  expect(parseContact("Texto libre")).toMatchObject({
    phone: "",
    note: "Texto libre",
  });
});

test("solo entiende un rango de horas válido", () => {
  expect(parseHours("Todos los días, 9:00 a 19:00")).toEqual({
    opens: 540,
    closes: 1140,
  });
  expect(parseHours("19:00 a 9:00")).toBeUndefined();
  expect(parseHours("Por las tardes")).toBeUndefined();
});

test("una nota que parece etiqueta sigue siendo nota", () => {
  const contact = {
    phone: "",
    address: "",
    hours: "",
    note: "Horario: cerrado en feriados",
  };
  expect(parseContact(formatContact(contact))).toEqual(contact);
});

test("rechaza minutos imposibles", () => {
  expect(parseHours("9:90 a 19:00")).toBeUndefined();
});
