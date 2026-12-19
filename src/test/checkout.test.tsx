import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/_shop.checkout";
import { useCart } from "@/store/cart";
import { useAuth } from "@/store/auth";
import { placeOrder, fetchSavedAddresses } from "@/lib/api";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: "a",
}));
vi.mock("@/lib/supabaseClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/supabaseClient")>()),
  isBackendConfigured: true,
}));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  placeOrder: vi.fn(() => new Promise(() => {})),
  fetchSavedAddresses: vi.fn(),
}));
vi.mock("@/lib/auth-api", () => ({ fetchMyProfile: async () => null }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useAuth.setState({ userId: null });
  useCart.getState().clear();
});

function checkout(settings: object) {
  useAuth.setState({ isLoading: false });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(Route, "useNavigate").mockReturnValue(vi.fn());
  const Page = Route.options.component!;
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(["site-settings"], settings);
  useCart.setState({
    lines: [
      { key: "p", productId: "p", name: "Pizza", image: "", unitPrice: 500, qty: 1, addOns: [] },
    ],
  });
  render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>,
  );
  return screen.getByRole("button", { name: "Place Order" });
}

it.each([
  { store: { acceptingOrders: false } },
  { store: { minOrder: 501 } },
  { payments: { codEnabled: false, jazzcashEnabled: true, jazzcashNumber: "" } },
])("prevents orders when blocked by settings %j", (settings) => {
  expect(checkout(settings)).toBeDisabled();
  expect(screen.getByRole("alert")).toBeVisible();
});

it("keeps a typed address when saved addresses arrive and submits only once", async () => {
  useAuth.setState({ userId: "u" });
  vi.mocked(fetchSavedAddresses).mockResolvedValue([
    { id: "a", label: "Home", line: "Saved address", isDefault: true },
  ]);
  const submit = checkout({ store: { minOrder: 500 } });
  fireEvent.change(screen.getByLabelText("New Address"), { target: { value: "Typed address" } });
  await screen.findByText("Saved address");
  fireEvent.change(screen.getByLabelText("Full Name"), { target: { value: "Test User" } });
  fireEvent.change(screen.getByLabelText("Phone Number"), { target: { value: "03001234567" } });
  fireEvent.submit(submit.closest("form")!);
  fireEvent.submit(submit.closest("form")!);
  await waitFor(() => expect(placeOrder).toHaveBeenCalledTimes(1));
  expect(placeOrder).toHaveBeenCalledWith(
    expect.objectContaining({ address: "Typed address", payment: "cod" }),
  );
});

it("keeps a failed order in the cart and reuses the same request ID when retried", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const place = vi.mocked(placeOrder);
  place.mockClear();
  place.mockRejectedValueOnce(new Error("Network error")).mockResolvedValueOnce({
    orderNumber: "PC-42",
    subtotal: 500,
    total: 500,
    tax: 0,
    discount: 0,
    deliveryFee: 0,
  });
  const submit = checkout({ store: {} });
  const navigate = Route.useNavigate();
  fireEvent.change(screen.getByLabelText("Full Name"), { target: { value: "Test User" } });
  fireEvent.change(screen.getByLabelText("Phone Number"), { target: { value: "03001234567" } });
  fireEvent.change(screen.getByLabelText("New Address"), { target: { value: "Typed address" } });
  fireEvent.submit(submit.closest("form")!);
  await waitFor(() => expect(place).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(submit).toBeEnabled());
  expect(useCart.getState().lines).toHaveLength(1);
  expect(navigate).not.toHaveBeenCalled();
  fireEvent.submit(submit.closest("form")!);
  await waitFor(() =>
    expect(navigate).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "/order-success",
        state: { placedOrderNumber: "PC-42" },
        search: { orderId: "PC-42" },
      }),
    ),
  );
  expect(place.mock.calls[0]![0].idempotencyKey).toBeTruthy();
  expect(place.mock.calls[1]![0].idempotencyKey).toBe(place.mock.calls[0]![0].idempotencyKey);
  expect(useCart.getState().lines).toHaveLength(0);
});
