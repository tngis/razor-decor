import { redirect } from "next/navigation";

/** Stock is edited from the product list now; old links and bookmarks land there. */
export default async function AdminInventoryRedirect({ searchParams }: PageProps<"/admin/inventory">) {
  const { filter } = await searchParams;
  redirect(filter === "low" || filter === "out" ? `/admin/products?stock=${filter}` : "/admin/products");
}
