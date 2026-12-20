import type { DemoOrder, Product } from "../types";

const STORAGE_KEY = "nuvora_demo_orders_v1";

export function loadDemoOrders(): DemoOrder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DemoOrder[]).slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function saveDemoOrders(orders: DemoOrder[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders.slice(0, 20)));
  } catch {
    // Demo tetap berjalan di memori bila penyimpanan browser tidak tersedia.
  }
}

export function createDemoOrder(
  products: Product[],
  cart: Record<string, number>,
): DemoOrder | null {
  const items = Object.entries(cart)
    .map(([id, quantity]) => {
      const product = products.find((p) => p.id === id);
      if (!product || quantity <= 0) return null;
      return {
        name: product.name,
        quantity: Math.min(99, Math.floor(quantity)),
        price: product.price,
      };
    })
    .filter((item): item is DemoOrder["items"][number] => item !== null);
  if (!items.length) return null;
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return {
    id,
    reference: `NV-DEMO-${id.replace(/\D/g, "").slice(0, 4).padEnd(4, "0")}`,
    total,
    created_at: new Date().toISOString(),
    items,
  };
}
