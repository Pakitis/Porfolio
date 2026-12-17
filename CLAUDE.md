# Instrucciones para Claude

## Arquitectura obligatoria para proyectos nuevos

Todo proyecto que se cree **desde cero** (sea cual sea el lenguaje o el tipo de proyecto)
debe seguir esta organización por capas dentro de `src/`:

```
src/
├── domain/
│   ├── model/          ← entidades del negocio (User, Product, Photo...)
│   └── repository/     ← contratos/interfaces de acceso a datos (UserRepository)
├── data/
│   └── repository/     ← implementaciones concretas (SQLiteUserRepository, SupabaseUserRepository, LocalUserRepository...)
├── service/            ← lógica de negocio / casos de uso (UserService)
└── api/                ← punto de entrada de cada pantalla o endpoint (UserController)
```

Si el proyecto necesita clientes de bases de datos o APIs externas, van en `data/source/`
(por ejemplo `data/source/SupabaseApi.js`, `data/source/LocalDatabase.js`).

### Reglas de dependencia

- `domain` **no depende de nada**: no importa nada de `data`, `service` ni `api`,
  ni librerías de base de datos o frameworks.
- `data` implementa las interfaces de `domain/repository` y es la única capa que sabe
  dónde se guardan los datos (SQLite, MySQL, Supabase, IndexedDB, localStorage...).
- `service` contiene la lógica y trabaja con las interfaces de `domain`, nunca con una
  implementación concreta de `data`.
- `api` (controladores) solo recibe la entrada (petición HTTP, eventos de la interfaz),
  llama a un servicio y devuelve o pinta el resultado. Sin lógica de negocio ni SQL.
- Las piezas se conectan en un único punto de arranque (`main.js`, `index.php`,
  `main.py`, `Main.kt`...): ahí se crea el repositorio concreto y se inyecta en el servicio,
  y el servicio en el controlador.

### Nombres

- Un archivo por clase / módulo, con el mismo nombre: `User`, `UserRepository`,
  `SQLiteUserRepository`, `UserService`, `UserController`.
- Las implementaciones de `data` llevan delante la tecnología que usan
  (`SQLite`, `MySql`, `Supabase`, `Local`, `InMemory`...).
- Los archivos estáticos (HTML, CSS, imágenes) quedan fuera de `src/`
  (`index.html`, `styles/`, `assets/`).

### Ejemplo de referencia

El repositorio `Pakitis/Boda-amigos` ya sigue esta estructura.

## Este repositorio (Porfolio)

El porfolio es una web estática (`index.html`, `assets/`) y no sigue la estructura
anterior. Las demos de `assets/proyectos/` son copias de otros repositorios.
