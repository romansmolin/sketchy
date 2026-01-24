# Dependency Injection with Inversify in Next.js

## Prerequisites

Install dependencies:

```bash
npm i inversify reflect-metadata
```

Recommended place:

-   `src/shared/lib/di/reflect-metadata.server.ts`

### Next.js runtime constraint

Inversify and decorator metadata require the **Node.js runtime**.

Rules:

-   Route Handlers that resolve the container must run in Node.js, not Edge.
-   Middleware must not import or resolve the container.

If your project uses Edge by default for some routes, enforce Node.js runtime in any DI-resolving route handler.

Example:

```ts
export const runtime = 'nodejs'
```

## Complete Example

This example shows a minimal clean flow wired with Inversify.

> **Template note**: This example uses placeholder paths like `src/entities/<entity>/...`.
> It is a **template** for structure and wiring. Replace `<entity>` and Prisma model names with your real module names.

### 1) Define interfaces and types

```ts
// src/entities/resource-a/types.ts

export interface IResourceAService {
    getData(): Promise<string>
}

export const TYPES = {
    ResourceAService: Symbol.for('ResourceAService'),
}
```

### 2) Implement service

```ts
// src/entities/resource-a/service.ts

import { injectable } from 'inversify'
import { IResourceAService } from './types'

@injectable()
export class ResourceAService implements IResourceAService {
    async getData() {
        return 'Hello from Resource A'
    }
}
```

### 3) Setup container

```ts
// src/shared/lib/di/container.ts

import { Container } from 'inversify'
import { TYPES } from 'src/entities/resource-a/types'
import { ResourceAService } from 'src/entities/resource-a/service'

const container = new Container()
container.bind(TYPES.ResourceAService).to(ResourceAService)

export { container }
```

### 4) Create DI context

```ts
// src/shared/lib/di/context.ts

import { container } from './container'

export function getContainer() {
    return container
}
```

### 5) Route Handler

```ts
// src/app/api/<resource-a>/route.ts

export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { getContainer } from 'src/shared/lib/di/context'
import { TYPES } from 'src/entities/resource-a/types'

export async function GET() {
    const container = getContainer()
    const service = container.get(TYPES.ResourceAService)
    const data = await service.getData()
    return NextResponse.json({ message: data })
}
```

## Common Errors and Fixes

### 1) Missing "reflect-metadata" import

Make sure to import `reflect-metadata` once in your server entry point or DI setup file:

```ts
import 'reflect-metadata'
```

### 2) Duplicate container instances

Ensure you export a singleton container instance to avoid multiple bindings.

### 3) Importing container into client code

The container and its dependencies should only be used on the server side.

### 4) Edge runtime errors

Symptoms:

-   Runtime errors when importing `reflect-metadata`
-   Missing Node APIs
-   Unexpected behavior in route handlers

Fix:

-   Ensure DI-resolving route handlers export `runtime = 'nodejs'`.
-   Avoid resolving DI in middleware and Edge routes.
