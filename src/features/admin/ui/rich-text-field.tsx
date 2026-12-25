"use client";

import dynamic from "next/dynamic";
import { Field } from "./input";
import type { RichTextEditorProps } from "./rich-text-editor";
import { Bone } from "./skeletons";

// Loaded with the first form that has one: the editor weighs more than the rest of the page.
const RichTextEditor = dynamic(() => import("./rich-text-editor").then((m) => m.RichTextEditor), {
  ssr: false,
  loading: () => <Bone className="h-44 w-full" />,
});

/** A field for formatted text. The value is HTML: exactly the tags the shop shows. */
export function RichTextField({
  label,
  tip,
  hint,
  error,
  ...editor
}: Omit<RichTextEditorProps, "invalid"> & { tip?: React.ReactNode; hint?: React.ReactNode; error?: string }) {
  return (
    <Field label={label} htmlFor={editor.id} tip={tip} hint={hint} error={error}>
      <RichTextEditor label={label} invalid={!!error} {...editor} />
    </Field>
  );
}
