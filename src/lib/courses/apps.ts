/** El apartado de cursos que en realidad son apps (Rumbo, Ringo…): va al final, en círculos. */
export const APPS_SHELF = "Apps";
export const isAppsShelf = (name: string | null | undefined) => /^(apps?|aplicaciones)$/i.test(name?.trim() ?? "");
