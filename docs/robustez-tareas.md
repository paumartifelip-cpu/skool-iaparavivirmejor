# Robustez y seguridad — lista de tareas

Objetivo: que nadie pueda entrar donde no debe, ver contenido de pago, inventarse premios o monedas,
ni tirar la web; y que los alumnos nunca vean errores raros.

Leyenda: [x] hecho y comprobado · [ ] pendiente

## A. Secretos y configuración
1. [x] En producción, no arrancar si falta ADMIN_PASSWORD o es la de ejemplo («cambiame»).
2. [x] `.env.example` con los nombres de las variables (sin valores).
3. [x] `.gitignore`: bases de datos, copias de seguridad y subidas nunca van a GitHub.
4. [x] Script `check-secrets` que revisa que no se suben contraseñas ni claves (dentro de `npm run check`).

## B. Cuentas y sesiones
5. [x] Contraseñas: longitud mínima y máxima en todos los sitios donde se ponen.
6. [x] Sesiones: máximo de sesiones abiertas por persona y limpieza de caducadas.
7. [x] Al borrar o bloquear a alguien, cerrar todas sus sesiones al momento.
8. [x] Comprobar que todas las acciones del servidor exigen sesión (script automático).
9. [x] Comprobar que todas las acciones de administración exigen ser admin (script automático).
10. [x] Subidas de archivos: comprobar el origen de la petición (que venga de nuestra web).

## C. Acceso al contenido (que nadie vea lo que no le toca)
11. [x] Lecciones privadas, sin publicar o de nivel: bloqueadas también por URL directa.
12. [x] Vídeos y archivos subidos: solo con sesión y con acceso a su curso.
13. [x] Páginas de administración: solo admin, también por URL directa.
14. [x] Editar o borrar publicaciones y comentarios: solo su autor o un admin.
15. [x] Perfiles: el email de los miembros nunca se envía a otros miembros.

## D. Juego y monedas (que nadie se invente premios)
16. [x] Cada premio solo se puede cobrar una vez (también con dos clics a la vez).
17. [x] Compras, mejoras y edificios: nunca saldo negativo, todo dentro de una transacción.
18. [x] Validar todo lo que llega del navegador en el juego (escalón, edificio, marco, pandilla…).
19. [x] Límite de velocidad en las acciones del juego.
20. [x] Piques: no a uno mismo, no a quien no existe, no fuera de reglas.
21. [x] Pandillas: nombre y emoji validados, no unirse a una llena, no dos a la vez.
22. [x] Comprobador de cuentas: el saldo cuadra con el historial (script).
23. [x] Las liquidaciones semanales/de temporada no pagan dos veces aunque entren muchos a la vez.
24. [x] La hora la decide siempre el servidor (nada del navegador).

## E. Textos, HTML y base de datos
25. [x] HTML de lecciones y publicaciones: limpiar enlaces `javascript:` e iframes de sitios no permitidos.
26. [x] Revisar todos los `dangerouslySetInnerHTML`.
27. [x] Todas las consultas a la base de datos con parámetros (nada pegado a mano).
28. [x] Límite de longitud en todos los textos que escriben los alumnos.
29. [x] Archivos servidos: tipo correcto, `nosniff` y descarga forzada para los que no son imagen/vídeo.
30. [x] Nombres de archivo: sin rutas raras (`../`).

## F. Que no se caiga
31. [x] Base de datos: espera si está ocupada (busy_timeout), claves foráneas activas.
32. [x] Índices en las consultas más usadas.
33. [x] Listados largos con límite (comunidad, miembros, notificaciones, clasificación).
34. [x] Tamaño máximo de lo que se envía en una acción.
35. [x] Los errores nunca enseñan detalles técnicos al alumno.
36. [x] Página de error amable en todas las secciones.
37. [x] Comprobación de salud que avisa si la base de datos no puede escribir.
38. [x] Copias de seguridad: probar que se hacen y que se pueden restaurar.
39. [ ] La versión de producción compila (`next build`) sin errores.
40. [ ] Dependencias sin vulnerabilidades graves (`npm audit`).

## G. Pruebas automáticas
41. [ ] Prueba: sin sesión, ninguna página privada se ve.
42. [ ] Prueba: un miembro no puede abrir ninguna página ni acción de admin.
43. [ ] Prueba: dos cobros a la vez del mismo premio solo pagan uno.
44. [ ] Prueba de carga: muchas peticiones seguidas y la web sigue respondiendo.
45. [ ] Registro (auditoría) de las acciones de administración.
46. [ ] Guía de despliegue: variables, copias, restaurar y qué hacer si algo falla.
