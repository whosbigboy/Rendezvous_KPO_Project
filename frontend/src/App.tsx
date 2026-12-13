import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";

import { AuthProvider } from "./auth/AuthContext";
import { AuthModalProvider } from "./components/AuthModal";
import { Layout } from "./components/Layout";
import { AccountPage } from "./pages/Account";
import { EventDetailsPage } from "./pages/EventDetails";
import { HomePage } from "./pages/Home";
import { OrganizerPage } from "./pages/Organizer";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000
    }
  }
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AuthModalProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<HomePage />} />
                <Route path="events/:id" element={<EventDetailsPage />} />
                <Route path="organizers/:id" element={<OrganizerPage />} />
                <Route path="account" element={<AccountPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthModalProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
