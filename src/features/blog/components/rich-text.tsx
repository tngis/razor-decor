/** Typography for sanitized rich text (blog body, FAQ answers). Content must come from sanitizeRichText. */
export const RICH_TEXT_CLASS =
  "text-[16px] leading-relaxed [&_*+*]:mt-4 [&_p:empty]:min-h-[1lh] [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-semibold [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-5 [&_ol]:pl-5 [&_li]:mt-1 [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:border-l-2 [&_blockquote]:border-border-strong [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded [&_hr]:border-border";

export function RichText({ html, className }: { html: string; className?: string }) {
  return <div className={className ? `${RICH_TEXT_CLASS} ${className}` : RICH_TEXT_CLASS} dangerouslySetInnerHTML={{ __html: html }} />;
}
