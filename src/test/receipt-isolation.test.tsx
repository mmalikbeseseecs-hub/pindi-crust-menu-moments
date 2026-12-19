import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/_shop.receipt";
import { useAuth } from "@/store/auth";

const track = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ trackOrder: track }));
vi.mock("@/components/shared/Receipt", () => ({
  Receipt: ({ order }: { order: { customer: string } }) => <div>{order.customer}</div>,
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({
    options,
    useSearch: () => ({ orderId: "PC-42" }),
  }),
  Link: "a",
}));

afterEach(() => {
  cleanup();
  useAuth.setState(useAuth.getInitialState());
});

it("hides a cached receipt immediately on account change and does not fetch as guest", async () => {
  const ReceiptPage = Route.options.component!;
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  useAuth.setState({ userId: "first", role: "customer", isLoading: false });
  track.mockResolvedValueOnce({ customer: "First customer" }).mockResolvedValueOnce(null);
  render(
    <QueryClientProvider client={client}>
      <ReceiptPage />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("First customer")).toBeInTheDocument();
  act(() => useAuth.setState({ userId: "second" }));
  expect(screen.queryByText("First customer")).toBeNull();
  expect(await screen.findByText("Receipt not available")).toBeInTheDocument();
  act(() => useAuth.setState({ userId: null, role: "guest" }));
  expect(track).toHaveBeenCalledTimes(2);
});
