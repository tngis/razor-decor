import { BackLink } from "@/features/admin/ui/back-link";
import { PageHeader } from "@/features/admin/ui/page-header";
import { BlogPostForm } from "@/features/blog/components/post-form";
import { requireRole } from "@/lib/auth";

export const metadata = { title: "Нийтлэл нэмэх · Блог" };

export default async function NewBlogPostPage() {
  await requireRole(["operator", "super_admin"]);
  return (
    <div className="space-y-6">
      <BackLink href="/admin/blog">Блог</BackLink>
      <PageHeader title="Нийтлэл нэмэх" />
      <BlogPostForm
        // eslint-disable-next-line react-hooks/purity -- the time of this request
        serverNow={Date.now()}
        initial={{ title: "", slug: "", excerpt: "", coverUrl: "", bodyHtml: "", status: "draft", publishedAt: "", seoTitle: "", seoDescription: "", tags: [] }}
      />
    </div>
  );
}
