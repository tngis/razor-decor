"use client";

import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { NodeSelection, TextSelection, type Transaction } from "@tiptap/pm/state";
import { EditorContent, useEditor, useEditorState, type ChainedCommands, type Command, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Heading3, ImagePlus, Italic, Link as LinkIcon, List, ListOrdered, Loader2, Minus, Quote, Redo2, Trash2, Undo2, type LucideIcon } from "lucide-react";
import { Toolbar } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { IMAGE_TYPES, uploadImage } from "@/features/admin/upload-image";
import { RICH_TEXT_CLASS } from "@/features/blog/components/rich-text";
import { toHref } from "@/lib/link-address";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Dialog, DialogContent } from "./dialog";
import { useDrawer } from "./form-parts";
import { Field, Input } from "./input";
import { tidyPaste, unwrapPictures } from "./tidy-paste";

type Tool = { label: string; icon: LucideIcon; run: (c: ChainedCommands) => ChainedCommands; active?: (e: Editor) => boolean };

const TOOLS: Tool[] = [
  { label: "Тод", icon: Bold, run: (c) => c.toggleBold(), active: (e) => e.isActive("bold") },
  { label: "Налуу", icon: Italic, run: (c) => c.toggleItalic(), active: (e) => e.isActive("italic") },
  { label: "Гарчиг", icon: Heading2, run: (c) => c.toggleHeading({ level: 2 }), active: (e) => e.isActive("heading", { level: 2 }) },
  { label: "Дэд гарчиг", icon: Heading3, run: (c) => c.toggleHeading({ level: 3 }), active: (e) => e.isActive("heading", { level: 3 }) },
  { label: "Жагсаалт", icon: List, run: (c) => c.toggleBulletList(), active: (e) => e.isActive("bulletList") },
  { label: "Дугаарласан жагсаалт", icon: ListOrdered, run: (c) => c.toggleOrderedList(), active: (e) => e.isActive("orderedList") },
  { label: "Ишлэл", icon: Quote, run: (c) => c.toggleBlockquote(), active: (e) => e.isActive("blockquote") },
  { label: "Зураас", icon: Minus, run: (c) => c.setHorizontalRule() },
];

/** Only what the shop keeps when the text is saved (lib/sanitize): two levels of headings, no code, links and pictures that are safe. */
const starterKit = StarterKit.configure({
  code: false,
  codeBlock: false,
  heading: { levels: [2, 3] },
  link: {
    openOnClick: false,
    defaultProtocol: "https",
    isAllowedUri: (url, ctx) => ctx.defaultValidate(url) && !/^(?!https?:|mailto:|tel:)[a-z][a-z\d+.-]*:/i.test(url),
  },
});

const Picture = Image.extend({
  parseHTML: () => [{ tag: 'img[src^="https://"], img[src^="/"]' }],
  // A picture that is a link, from the days this text was written as HTML, stays one.
  addAttributes() {
    return { ...this.parent?.(), href: { default: null, rendered: false, parseHTML: (el) => toHref(el.closest("a")?.getAttribute("href") ?? "") } };
  },
  renderHTML(props) {
    const picture = this.parent?.(props) ?? ["img", props.HTMLAttributes];
    return props.node.attrs.href ? ["a", { href: props.node.attrs.href }, picture] : picture;
  },
});

/** Puts the cursor on the line after `pos`, on a new one if there is none. */
function goOnAfter(tr: Transaction, pos: number) {
  if (!tr.doc.resolve(pos).nodeAfter?.isTextblock) tr.insert(pos, tr.doc.type.schema.nodes.paragraph.create());
  tr.setSelection(TextSelection.create(tr.doc, pos + 1)).scrollIntoView();
}

/** From the picture that is selected to the line after it: what is written next would take the picture's place. */
const pastPicture: Command = ({ tr }) => {
  if (tr.selection instanceof NodeSelection) goOnAfter(tr, tr.selection.to);
  return true;
};

/**
 * The text as it is saved: nothing when it is empty, and without the empty line
 * the editor keeps at the end to write on. The shop drops links to http:, which
 * is what a pasted «www.…» becomes.
 */
const htmlOf = (editor: Editor) =>
  editor.isEmpty
    ? ""
    : editor
        .getHTML()
        .replace(/(<p><\/p>)+$/, "")
        .replace(/(<a\b[^>]*\shref=")http:/g, "$1https:");

const loadPicture = (src: string) =>
  new Promise((done) => {
    const picture = new window.Image();
    picture.onload = picture.onerror = done;
    picture.src = src;
  });

const picturesIn = (data: DataTransfer | null) => [...(data?.files ?? [])].filter((f) => IMAGE_TYPES.includes(f.type));

export type RichTextEditorProps = {
  id: string;
  /** What is written here, for a screen reader: «Хариулт». */
  label: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  invalid?: boolean;
  /** The form cannot be saved while a picture is on its way. */
  onBusyChange?: (busy: boolean) => void;
  /** The text itself: how tall, how large. */
  className?: string;
};

/**
 * Text with headings, lists, links and pictures, written the way the shop shows
 * it. The value is HTML. Put it on a page with RichTextField, which loads it.
 */
export function RichTextEditor({ id, label, value, onChange, placeholder = "Энд бичнэ…", invalid = false, onBusyChange, className }: RichTextEditorProps) {
  const [extensions] = useState(() => [starterKit, Picture, Placeholder.configure({ placeholder })]);
  const [uploading, setUploading] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const linkDialog = useDrawer<LinkDraft>();
  // The editor writes the same text in its own way («<li><p>»). Until something is changed the value stays as it was given.
  const given = useRef({ value, written: "" });
  const last = useRef(value);

  const editor = useEditor({
    extensions,
    content: unwrapPictures(value),
    immediatelyRender: true,
    editorProps: {
      attributes: {
        id,
        "aria-label": label,
        "aria-multiline": "true",
        ...(invalid ? { "aria-invalid": "true", "aria-describedby": `${id}-error` } : null),
        class: cn(RICH_TEXT_CLASS, "min-h-32 px-3 py-2 text-base outline-none md:text-sm [&_blockquote]:border-hairline-strong [&_hr]:border-hairline-strong", className),
      },
      transformPastedHTML: tidyPaste,
      // The line being written stays clear of the toolbar above and the page's save bar below.
      scrollThreshold: { top: 112, bottom: 80, left: 0, right: 0 },
      scrollMargin: { top: 120, bottom: 96, left: 5, right: 5 },
      handlePaste(_view, event) {
        const pictures = picturesIn(event.clipboardData);
        // A table copied from Excel comes with a picture of itself: its text is what is wanted.
        if (!pictures.length || event.clipboardData?.getData("text/plain")) return false;
        void addPictures(pictures);
        return true;
      },
      handleDrop(view, event, _slice, moved) {
        const pictures = moved ? [] : picturesIn(event.dataTransfer);
        if (!pictures.length) return false;
        event.preventDefault();
        void addPictures(pictures, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
        return true;
      },
    },
    onCreate: ({ editor: e }) => {
      given.current.written = htmlOf(e);
    },
    onUpdate: ({ editor: e }) => {
      const html = htmlOf(e);
      last.current = html === given.current.written ? given.current.value : html;
      onChange(last.current);
    },
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      active: TOOLS.map((t) => t.active?.(e) ?? false),
      link: e.isActive("link"),
      picture: e.isActive("image") ? { alt: (e.getAttributes("image").alt as string | null) ?? "" } : null,
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  // The value was changed from outside.
  useEffect(() => {
    if (value === last.current) return;
    last.current = value;
    editor.commands.setContent(unwrapPictures(value), { emitUpdate: false });
    given.current = { value, written: htmlOf(editor) };
  }, [editor, value]);

  // A click on a label puts the cursor only into real form fields by itself.
  useEffect(() => {
    const el = document.querySelector(`label[for="${CSS.escape(id)}"]`);
    const focus = () => editor.commands.focus();
    el?.addEventListener("click", focus);
    return () => el?.removeEventListener("click", focus);
  }, [editor, id]);

  async function addPictures(files: File[], dropped?: number) {
    setUploading(true);
    onBusyChange?.(true);
    // Their place is where the cursor is now; what is written while they are on their way only moves it along.
    let at = dropped ?? editor.state.selection.to;
    const follow = ({ transaction, appendedTransactions }: { transaction: Transaction; appendedTransactions: Transaction[] }) => {
      for (const { mapping } of [transaction, ...appendedTransactions]) at = mapping.map(at, -1);
    };
    editor.on("transaction", follow);
    try {
      for (const f of files) {
        const src = await uploadImage(f, "blog");
        // In the text only once it can be seen: until then it has no height, and pushes the line being written out of view when it gets one.
        await loadPicture(src);
        // Left while the picture was on its way.
        if (editor.isDestroyed) return;
        at = putPicture(src, at);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Зураг хуулахад алдаа гарлаа");
    } finally {
      editor.off("transaction", follow);
      setUploading(false);
      onBusyChange?.(false);
      if (file.current) file.current.value = "";
    }
  }

  /** Puts a picture between two lines, or where `at` is in the middle of one, and returns the place after it. */
  function putPicture(src: string, at: number) {
    const { tr, schema, selection } = editor.state;
    const { $to } = selection;
    // The cursor is still there, or on the empty line made for it under the picture before.
    const here = $to.pos === at || (selection.empty && $to.depth > 0 && $to.parentOffset === 0 && $to.before() === at);
    const el = document.activeElement;
    const free = !el || el === document.body || (!!box.current?.contains(el) && !(el instanceof HTMLInputElement));
    tr.replaceRangeWith(at, at, schema.nodes.image.create({ src }));
    let after = at;
    tr.doc.descendants((node, pos) => {
      if (node.attrs.src === src) after = pos + node.nodeSize;
    });
    // Writing goes on below it, unless by now it goes on somewhere else, in the text or in another field.
    const goOn = here && free;
    if (goOn) goOnAfter(tr, after);
    editor.view.dispatch(tr);
    if (goOn) editor.commands.focus();
    return after;
  }

  function openLink() {
    if (editor.isActive("link")) editor.commands.extendMarkRange("link");
    const { from, to } = editor.state.selection;
    linkDialog.show({ href: (editor.getAttributes("link").href as string | undefined) ?? "", words: editor.state.doc.textBetween(from, to, " ") });
  }

  function putLink(href: string, words: string) {
    const chain = editor.chain().focus();
    if (linkDialog.item?.words) chain.setLink({ href }).run();
    // The space after it is not part of the link: what is written next is plain text again.
    else chain.insertContent([{ type: "text", text: words || href.replace(/^(https:\/\/|mailto:|tel:)/, ""), marks: [{ type: "link", attrs: { href } }] }, { type: "text", text: " " }]).run();
    linkDialog.hide();
  }

  return (
    <div ref={box} className={cn("relative rounded-md bg-secondary has-[.ProseMirror:focus-visible]:outline-2 has-[.ProseMirror:focus-visible]:outline-offset-2 has-[.ProseMirror:focus-visible]:outline-ring", invalid ? "shadow-[inset_0_0_0_1.5px_var(--danger)]" : "field-edge")}>
      {/* Stays in view over a long text: under the top bar on a phone, at the very top in a drawer. */}
      <div className="sticky top-0 z-10 mx-[1.5px] translate-y-[1.5px] rounded-md bg-secondary max-lg:in-[main]:top-14">
        <Toolbar.Root aria-label={`${label}: хэлбэржүүлэх`} className="no-scrollbar relative flex items-center gap-0.5 overflow-x-auto p-1.5">
          {TOOLS.map((t, i) => (
            <ToolButton key={t.label} label={t.label} icon={t.icon} pressed={t.active ? state.active[i] : undefined} onClick={() => t.run(editor.chain().focus()).run()} />
          ))}
          {/* Not for a picture: the link would take its place. */}
          <ToolButton label="Холбоос" icon={LinkIcon} pressed={state.link} disabled={!!state.picture} onClick={openLink} />
          <ToolButton label="Зураг оруулах" icon={uploading ? Loader2 : ImagePlus} disabled={uploading} className={uploading ? "[&_svg]:animate-spin" : undefined} onClick={() => file.current?.click()} />
          <span role="status" className="min-w-0 flex-1 truncate px-1 text-xs text-muted-foreground">
            {uploading ? "Зураг хуулж байна…" : null}
          </span>
          <ToolButton label="Буцаах" icon={Undo2} disabled={!state.canUndo} onClick={() => editor.chain().focus().undo().run()} />
          <ToolButton label="Давтах" icon={Redo2} disabled={!state.canRedo} onClick={() => editor.chain().focus().redo().run()} />
        </Toolbar.Root>
        {state.picture ? (
          <div className="flex items-center gap-1.5 px-1.5 pb-1.5">
            <Input
              aria-label="Зургийн тайлбар"
              placeholder="Зурагт юу харагдаж байна вэ"
              value={state.picture.alt}
              maxLength={200}
              className="bg-card md:h-9"
              onChange={(e) => editor.view.dispatch(editor.state.tr.setNodeAttribute(editor.state.selection.from, "alt", e.target.value || null))}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                e.stopPropagation();
                editor.chain().focus().command(pastPicture).run();
              }}
            />
            <Button type="button" variant="ghost" size="icon" className="shrink-0 hover:text-danger max-md:size-11 md:size-9" aria-label="Зургийг хасах" onClick={() => editor.chain().focus().deleteSelection().run()}>
              <Trash2 />
            </Button>
          </div>
        ) : null}
      </div>
      <EditorContent editor={editor} />
      <input ref={file} type="file" accept={IMAGE_TYPES.join(",")} hidden onChange={(e) => e.target.files?.length && void addPictures([...e.target.files])} />
      {linkDialog.item ? (
        <LinkDialog
          key={linkDialog.key}
          id={`${id}-link`}
          open={linkDialog.open}
          draft={linkDialog.item}
          onClose={linkDialog.hide}
          onSave={putLink}
          onRemove={() => {
            editor.chain().focus().unsetLink().run();
            linkDialog.hide();
          }}
        />
      ) : null}
    </div>
  );
}

function ToolButton({ label, icon: Icon, pressed, className, ...props }: { label: string; icon: LucideIcon; pressed?: boolean; className?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <Toolbar.Button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      // The cursor stays in the text.
      onMouseDown={(e) => e.preventDefault()}
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40 md:size-8 [&_svg]:size-4",
        pressed && "bg-foreground/10 text-foreground",
        className,
      )}
      {...props}
    >
      <Icon aria-hidden />
    </Toolbar.Button>
  );
}

/** The link the cursor is on, and the words it is (or will be) on. */
type LinkDraft = { href: string; words: string };

function LinkDialog({ id, open, draft, onClose, onSave, onRemove }: { id: string; open: boolean; draft: LinkDraft; onClose: () => void; onSave: (href: string, words: string) => void; onRemove: () => void }) {
  const [address, setAddress] = useState(draft.href);
  const [words, setWords] = useState("");
  const [error, setError] = useState<string>();

  function save() {
    const href = toHref(address);
    if (!href) return setError(address.trim() ? "Ийм хаяг байхгүй байна. Жишээ: https://…, /products" : "Хаяг оруулна уу");
    onSave(href, words.trim());
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        title={draft.href ? "Холбоос засах" : "Холбоос нэмэх"}
        description={draft.words ? <span className="line-clamp-2">«{draft.words}»</span> : undefined}
        // Around the form in React, though not in the page: its Enter must not reach that form.
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
          e.preventDefault();
          e.stopPropagation();
          save();
        }}
        footer={
          <>
            {draft.href ? (
              <Button type="button" variant="ghost" className="mr-auto text-danger" onClick={onRemove}>
                Холбоосыг авах
              </Button>
            ) : null}
            <Button type="button" onClick={save}>
              {draft.href ? "Хадгалах" : "Нэмэх"}
            </Button>
          </>
        }
      >
        <Field label="Хаяг" htmlFor={id} hint="Сайтын хаяг, өөрийн хуудас (/products), имэйл эсвэл утас." error={error}>
          <Input
            id={id}
            inputMode="url"
            autoCapitalize="none"
            value={address}
            placeholder="https://…"
            aria-invalid={!!error || undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onChange={(e) => {
              setAddress(e.target.value);
              setError(undefined);
            }}
          />
        </Field>
        {draft.words ? null : (
          <Field label="Харагдах үг" htmlFor={`${id}-words`} hint="Хоосон бол хаяг өөрөө харагдана.">
            <Input id={`${id}-words`} value={words} maxLength={200} placeholder="Жишээ: бараа үзэх" onChange={(e) => setWords(e.target.value)} />
          </Field>
        )}
      </DialogContent>
    </Dialog>
  );
}
