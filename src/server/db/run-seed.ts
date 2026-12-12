import { SeedPasswordError, seedDemo } from "./seed";

seedDemo()
  .then(() => console.log("Datos de demostración cargados."))
  .catch((error) => {
    console.error(
      error instanceof SeedPasswordError
        ? error.message
        : "No se pudo cargar la demostración. Verifica la conexión y que la base esté migrada.",
    );
    process.exitCode = 1;
  });
