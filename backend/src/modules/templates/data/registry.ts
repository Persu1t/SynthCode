import { TemplateDefinition } from "../interfaces/ITemplateService.js";

export const TEMPLATE_REGISTRY: TemplateDefinition[] = [
  {
    id: "react-vite-ts",
    name: "React + Vite (TypeScript)",
    category: "frontend",
    description: "Modern React 19 app with Vite and TypeScript",
    techStack: ["React", "Vite", "TypeScript"],
    defaultFile: "src/App.tsx",
    files: [
      {
        path: "package.json",
        language: "json",
        content: JSON.stringify({
          name: "my-react-ts-app",
          private: true,
          version: "0.0.0",
          type: "module",
          scripts: {
            dev: "vite",
            build: "tsc && vite build",
          },
          dependencies: {
            react: "^19.0.0",
            "react-dom": "^19.0.0",
          },
          devDependencies: {
            "@types/react": "^19.0.0",
            "@types/react-dom": "^19.0.0",
            "@vitejs/plugin-react": "^4.3.4",
            typescript: "~5.7.2",
            vite: "^6.0.0",
          },
        }),
      },
      {
        path: "index.html",
        language: "html",
        content: `
        <!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>React + TS</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
        `,
      },

      {
        path: "vite.config.ts",
        language: "typescript",
        content: `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
});`,
      },
      {
        path: "tsconfig.json",
        language: "json",
        content: JSON.stringify({
          compilerOptions: {
            target: "ES2020",
            module: "ES2020",
            moduleResolution: "node",
            lib: ["ES2020", "DOM", "DOM.Iterable"],
            skipLibCheck: true,
            strict: true,
            forceConsistentCasingInFileNames: true,
            noEmit: true,
            noImplicitReturns: true,
            noFallthroughCasesInSwitch: true,
          },
        }),
      },
      {
        path: "src/main.tsx",
        language: "typescript",
        content: `
        import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
        `,
      },
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `
import { useState } from 'react';

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <div>
      <h1>Hello React + TypeScript!</h1>
      <p>You clicked {count} times</p>
      <button onClick={() => setCount(count + 1)}>
        Click me!
      </button>
    </div>
  );
}
        `,
      },
    ],
  },

  {
    id: "angular-ts",
    name: "Angular (TypeScript)",
    category: "frontend",
    description: "Modern standalone Angular app with TypeScript and Signals",
    techStack: ["Angular", "TypeScript", "RxJS"],
    defaultFile: "src/app/app.component.ts",
    files: [
      {
        path: "package.json",
        language: "json",
        content: JSON.stringify(
          {
            name: "my-angular-app",
            version: "0.0.0",
            private: true,
            scripts: {
              ng: "ng",
              start: "ng serve",
              build: "ng build",
            },
            dependencies: {
              "@angular/common": "^22.0.0",
              "@angular/compiler": "^22.0.0",
              "@angular/core": "^22.0.0",
              "@angular/platform-browser": "^22.0.0",
              rxjs: "~7.8.0",
              tslib: "^2.3.0",
              "zone.js": "~0.15.0",
            },
            devDependencies: {
              "@angular/build": "^22.0.0",
              "@angular/cli": "^22.0.0",
              "@angular/compiler-cli": "^22.0.0",
              typescript: "~5.8.0",
            },
          },
          null,
          2,
        ),
      },
      {
        path: "angular.json",
        language: "json",
        content: JSON.stringify(
          {
            $schema: "./node_modules/@angular/cli/lib/config/schema.json",
            version: 1,
            newProjectRoot: "projects",
            projects: {
              "my-angular-app": {
                projectType: "application",
                root: "",
                sourceRoot: "src",
                prefix: "app",
                architect: {
                  build: {
                    builder: "@angular/build:application",
                    options: {
                      outputPath: "dist/my-angular-app",
                      index: "src/index.html",
                      browser: "src/main.ts",
                      polyfills: ["zone.js"],
                      tsConfig: "tsconfig.json",
                    },
                  },
                  serve: {
                    builder: "@angular/build:dev-server",
                    options: {
                      buildTarget: "my-angular-app:build",
                    },
                  },
                },
              },
            },
          },
          null,
          2,
        ),
      },
      {
        path: "tsconfig.json",
        language: "json",
        content: JSON.stringify(
          {
            compileOnSave: false,
            compilerOptions: {
              outDir: "./dist/out-tsc",
              strict: true,
              noImplicitOverride: true,
              noPropertyAccessFromIndexSignature: true,
              noImplicitReturns: true,
              noFallthroughCasesInSwitch: true,
              skipLibCheck: true,
              isolatedModules: true,
              esModuleInterop: true,
              experimentalDecorators: true,
              moduleResolution: "bundler",
              importHelpers: true,
              target: "ES2022",
              module: "ES2022",
            },
            angularCompilerOptions: {
              enableI18nLegacyMessageIdFormat: false,
              strictInjectionParameters: true,
              strictInputAccessModifiers: true,
              strictTemplates: true,
            },
            files: ["src/main.ts"],
          },
          null,
          2,
        ),
      },
      {
        path: "src/index.html",
        language: "html",
        content: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Angular App</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <app-root></app-root>
  </body>
</html>`,
      },
      {
        path: "src/main.ts",
        language: "typescript",
        content: `import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent).catch((err) => console.error(err));`,
      },
      {
        path: "src/app/app.component.ts",
        language: "typescript",
        content: `import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  standalone: true,
  template: \`
    <div>
      <h1>Hello Angular + TypeScript!</h1>
      <p>You clicked {{ count() }} times</p>
      <button (click)="increment()">Click me!</button>
    </div>
  \`,
})
export class AppComponent {
  count = signal(0);

  increment() {
    this.count.update((c) => c + 1);
  }
}`,
      },
    ],
  },

  {
    id: "node-express-mongo-ts",
    name: "Node.js + Express + MongoDB (TypeScript)",
    category: "backend",
    description: "REST API starter with Express, Mongoose, and TypeScript",
    techStack: ["Node.js", "Express", "MongoDB", "Mongoose", "TypeScript"],
    defaultFile: "src/index.ts",
    files: [
      {
        path: "package.json",
        language: "json",
        content: JSON.stringify(
          {
            name: "express-mongo-api",
            version: "1.0.0",
            private: true,
            type: "module",
            scripts: {
              dev: "tsx watch src/index.ts",
              build: "tsc",
              start: "node dist/index.js",
            },
            dependencies: {
              cors: "^2.8.5",
              dotenv: "^16.4.7",
              express: "^5.1.0",
              mongoose: "^8.9.0",
            },
            devDependencies: {
              "@types/cors": "^2.8.17",
              "@types/express": "^5.0.0",
              "@types/node": "^22.10.0",
              tsx: "^4.19.2",
              typescript: "~5.7.2",
            },
          },
          null,
          2,
        ),
      },
      {
        path: "tsconfig.json",
        language: "json",
        content: JSON.stringify(
          {
            compilerOptions: {
              target: "ES2022",
              module: "NodeNext",
              moduleResolution: "NodeNext",
              rootDir: "./src",
              outDir: "./dist",
              strict: true,
              esModuleInterop: true,
              skipLibCheck: true,
              forceConsistentCasingInFileNames: true,
            },
            include: ["src/**/*"],
          },
          null,
          2,
        ),
      },
      {
        path: ".env.example",
        language: "plaintext",
        content: `PORT=5000
MONGODB_URI=mongodb://localhost:27017/myapp`,
      },
      {
        path: "src/db.ts",
        language: "typescript",
        content: `import mongoose from 'mongoose';

export async function connectDB(): Promise<void> {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/myapp';
  try {
    await mongoose.connect(uri);
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
}`,
      },
      {
        path: "src/models/Item.ts",
        language: "typescript",
        content: `import { Schema, model } from 'mongoose';

export interface IItem {
  name: string;
  createdAt: Date;
}

const itemSchema = new Schema<IItem>({
  name: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

export const Item = model<IItem>('Item', itemSchema);`,
      },
      {
        path: "src/index.ts",
        language: "typescript",
        content: `import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './db.js';
import { Item } from './models/Item.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/items', async (_req: Request, res: Response) => {
  const items = await Item.find().sort({ createdAt: -1 });
  res.json(items);
});

app.post('/api/items', async (req: Request, res: Response) => {
  const item = await Item.create({ name: req.body.name });
  res.status(201).json(item);
});

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(\`Server running on http://localhost:\${PORT}\`);
  });
});`,
      },
    ],
  },

  {
    id: "nextjs-fullstack-ts",
    name: "Next.js Fullstack (TypeScript)",
    category: "fullstack",
    description:
      "Fullstack Next.js 16 App Router starter with TypeScript and API routes",
    techStack: ["Next.js", "React", "TypeScript"],
    defaultFile: "app/page.tsx",
    files: [
      {
        path: "package.json",
        language: "json",
        content: JSON.stringify(
          {
            name: "my-nextjs-fullstack-app",
            version: "0.1.0",
            private: true,
            scripts: {
              dev: "next dev",
              build: "next build",
              start: "next start",
            },
            dependencies: {
              next: "^16.4.6",
              react: "^19.0.0",
              "react-dom": "^19.0.0",
            },
            devDependencies: {
              "@types/node": "^22.10.0",
              "@types/react": "^19.0.0",
              "@types/react-dom": "^19.0.0",
              typescript: "~5.7.2",
            },
          },
          null,
          2,
        ),
      },
      {
        path: "next.config.ts",
        language: "typescript",
        content: `import type { NextConfig } from 'next';

const nextConfig: NextConfig = {};

export default nextConfig;`,
      },
      {
        path: "tsconfig.json",
        language: "json",
        content: JSON.stringify(
          {
            compilerOptions: {
              target: "ES2017",
              lib: ["dom", "dom.iterable", "esnext"],
              allowJs: true,
              skipLibCheck: true,
              strict: true,
              noEmit: true,
              esModuleInterop: true,
              module: "esnext",
              moduleResolution: "bundler",
              resolveJsonModule: true,
              isolatedModules: true,
              jsx: "preserve",
              incremental: true,
              plugins: [{ name: "next" }],
              paths: {
                "@/*": ["./*"],
              },
            },
            include: [
              "next-env.d.ts",
              "**/*.ts",
              "**/*.tsx",
              ".next/types/**/*.ts",
            ],
            exclude: ["node_modules"],
          },
          null,
          2,
        ),
      },
      {
        path: "app/layout.tsx",
        language: "typescript",
        content: `import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Next.js Fullstack App',
  description: 'Minimal fullstack starter',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}`,
      },
      {
        path: "app/api/hello/route.ts",
        language: "typescript",
        content: `import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    message: 'Hello from the Next.js backend API!',
    timestamp: new Date().toISOString(),
  });
}`,
      },
      {
        path: "app/page.tsx",
        language: "typescript",
        content: `'use client';

import { useState } from 'react';

export default function HomePage() {
  const [apiResponse, setApiResponse] = useState<string | null>(null);

  const callBackend = async () => {
    const res = await fetch('/api/hello');
    const data = await res.json();
    setApiResponse(JSON.stringify(data, null, 2));
  };

  return (
    <main style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1>Hello Next.js Fullstack!</h1>
      <p>Click below to test the built-in backend API route:</p>
      <button onClick={callBackend}>Fetch /api/hello</button>
      {apiResponse && (
        <pre style={{ marginTop: '1rem', background: '#f4f4f4', padding: '1rem' }}>
          {apiResponse}
        </pre>
      )}
    </main>
  );
}`,
      },
    ],
  },
];
