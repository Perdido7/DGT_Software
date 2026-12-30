# 0004. React and .NET

Status: accepted, December 2026

## Context

The site contains interactive diagrams, simulations and a 3D scene, but its text must be readable at once and without JavaScript. The backend signs in an administrator, validates events and writes to Azure Storage. The owner's profession is .NET, and the project should show it.

## Options

1. **React, prerendered at build time, served by ASP.NET Core.**
2. **Next.js for everything.** Prerendering is built in, and one language covers both sides. The backend would then not be .NET, or a second server would be needed.
3. **Blazor.** One language, but either a large WebAssembly download or a permanent connection, and fewer libraries for 3D and animation.
4. **Razor Pages with small scripts.** The least JavaScript. The simulations and the dashboard would be written without a component model.

## Decision

Option 1. Vite builds the React application, and a build script renders every public route in both languages to a static HTML file (`src/frontend/scripts/prerender.ts`). ASP.NET Core serves the files and the API. No Node.js runs in production.

Text comes from the typed content model in `content/`, which also produces the CVs.

## Consequences

- The first view is plain HTML. JavaScript adds behaviour to it.
- The production image contains one runtime to patch.
- **Negative:** two toolchains, two package ecosystems and two sets of updates.
- **Negative:** the event contract exists twice, in TypeScript and in C#. It is kept in step by [a document](../architecture/analytics-contract.md) and tests, not by a generator.
- **Negative:** a change of text needs a build and a deployment.
- **Negative:** prerendering is our own script, which a framework would maintain for us.

## Revisit when

- content must change without a deployment, or pages depend on the visitor;
- the API grows enough to make generated clients worth their setup.
