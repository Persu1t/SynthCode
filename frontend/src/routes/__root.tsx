// Added by AI: Wrapped root app with AuthProvider
import { Link, Outlet, createRootRoute } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/features/auth/AuthContext';

const queryClient = new QueryClient();

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    </QueryClientProvider>
  );
}

function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-32">
      <h1 className="text-4xl font-bold tracking-tight">That page doesn&apos;t exist</h1>
      <p className="mt-4 text-slate">Check the address, or head back to the start.</p>
      <Link to="/" className="mt-6 inline-block font-medium text-teal underline underline-offset-4">
        Back to the home page
      </Link>
    </main>
  );
}
