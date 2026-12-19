import { BlogPostForm } from "@/features/blog/components/post-form";
import { requireRole } from "@/lib/auth";

export const metadata = { title: "Нийтлэл нэмэх · Блог" };

export default async function NewBlogPostPage() {
  await requireRole(["operator", "super_admin"]);
  return (
    <div className="flex max-w-7xl flex-col gap-6">
      <h1 className="text-3xl font-bold">Нийтлэл нэмэх</h1>
      <BlogPostForm
        initial={{ title: "", slug: "", excerpt: "", coverUrl: "", bodyHtml: "", status: "draft", publishedAt: "", seoTitle: "", seoDescription: "", tags: [] }}
      />
    </div>
  );
}
