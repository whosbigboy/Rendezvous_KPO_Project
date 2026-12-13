import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";

import { AuthProvider } from "../auth/AuthContext";
import { AuthModalProvider } from "../components/AuthModal";

export function renderWithProviders(ui: ReactElement, route = "/") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <AuthModalProvider>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </AuthModalProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
