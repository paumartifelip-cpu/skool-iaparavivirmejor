/** País según la zona horaria del móvil. No es la ubicación exacta: solo se sabe el país. */
const PAISES: Record<string, string> = {
  México: "Mexico_City Cancun Merida Monterrey Matamoros Chihuahua Ciudad_Juarez Ojinaga Hermosillo Mazatlan Bahia_Banderas Tijuana Ensenada Santa_Isabel",
  Guatemala: "Guatemala", Honduras: "Tegucigalpa", "El Salvador": "El_Salvador", Nicaragua: "Managua", "Costa Rica": "Costa_Rica", Panamá: "Panama",
  Colombia: "Bogota", Perú: "Lima", Ecuador: "Guayaquil Galapagos", Venezuela: "Caracas", Bolivia: "La_Paz", Paraguay: "Asuncion", Uruguay: "Montevideo",
  Chile: "Santiago Punta_Arenas Coyhaique Easter", "República Dominicana": "Santo_Domingo", "Puerto Rico": "Puerto_Rico", Cuba: "Havana",
  Argentina: "Buenos_Aires Cordoba Rosario Mendoza Salta Tucuman Jujuy Catamarca La_Rioja San_Juan San_Luis Rio_Gallegos Ushuaia",
  Brasil: "Sao_Paulo Bahia Fortaleza Recife Manaus Belem Cuiaba Campo_Grande Porto_Velho",
  "Estados Unidos": "New_York Detroit Chicago Denver Boise Phoenix Los_Angeles Anchorage Honolulu Louisville Indianapolis",
  Canadá: "Toronto Montreal Vancouver Edmonton Winnipeg Halifax",
  España: "Madrid Canary Ceuta", Andorra: "Andorra", Portugal: "Lisbon Madeira Azores", Francia: "Paris", Italia: "Rome", Alemania: "Berlin", "Reino Unido": "London",
  Suiza: "Zurich", Bélgica: "Brussels", "Países Bajos": "Amsterdam", Irlanda: "Dublin",
};
const POR_CIUDAD = new Map(Object.entries(PAISES).flatMap(([pais, zonas]) => zonas.split(" ").map((z) => [z, pais] as const)));

/** «America/Mexico_City» → «México»; si no está en la lista, la ciudad de la zona. */
export function lugar(zone: string | null) {
  const city = zone?.split("/").pop() ?? "";
  return POR_CIUDAD.get(city) ?? city.replace(/_/g, " ");
}
