"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { setAvatar } from "./actions";
import { AVATAR_MAX_BYTES, AVATAR_TYPES } from "./schema";
import { Avatar } from "./avatar";
import { useQueryClient } from "@tanstack/react-query";
import { PROFILE_SUMMARY_KEY } from "@/features/account/use-profile-summary";

const SIZE = 512;

/** Center-crops and downsizes to a 512px WebP so uploads stay small. Falls back to the original file. */
async function toSquareWebp(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const side = Math.min(bmp.width, bmp.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(SIZE, side);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.85));
    return blob && blob.type === "image/webp" ? blob : file;
  } catch {
    return file;
  }
}

export function AvatarUpload({ userId, name, url }: { userId: string; name: string | null; url: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const queryClient = useQueryClient();

  async function onFile(file: File) {
    if (!AVATAR_TYPES.includes(file.type)) return toast.error("JPG, PNG, WEBP зураг сонгоно уу");
    if (file.size > 10 * AVATAR_MAX_BYTES) return toast.error("Зураг хэт том байна");
    if (!isSupabaseConfigured) return toast.error("Туршилтын горимд зураг хадгалахгүй");
    setBusy(true);
    try {
      const blob = await toSquareWebp(file);
      if (blob.size > AVATAR_MAX_BYTES) throw new Error("Зураг 2MB-аас бага байх ёстой");
      const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
      const path = `${userId}/${Date.now()}.${ext}`;
      const { error } = await createClient()
        .storage.from("avatars")
        .upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: "31536000" });
      if (error) throw new Error("Зураг хуулж чадсангүй");
      const r = await setAvatar({ path });
      if ("error" in r) throw new Error(r.error);
      toast.success("Зураг шинэчлэгдлээ");
      void queryClient.invalidateQueries({ queryKey: PROFILE_SUMMARY_KEY });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Алдаа гарлаа");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const disabled = busy || pending;
  return (
    <div className="flex items-center gap-4">
      <Avatar name={name} url={url} className="size-20 text-2xl" />
      <div className="flex flex-col gap-2">
        <input
          ref={input}
          type="file"
          accept={AVATAR_TYPES.join(",")}
          className="sr-only"
          id="avatar-file"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onFile(f);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => input.current?.click()}>
            {busy ? "Хуулж байна…" : url ? "Зураг солих" : "Зураг оруулах"}
          </Button>
          {url ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disabled}
              onClick={() =>
                start(async () => {
                  const r = await setAvatar({ path: null });
                  if ("error" in r) toast.error(r.error);
                  else {
                    toast.success("Зураг устгагдлаа");
                    void queryClient.invalidateQueries({ queryKey: PROFILE_SUMMARY_KEY });
                  }
                })
              }
            >
              Устгах
            </Button>
          ) : null}
        </div>
        <p className="text-[13px] text-muted-foreground">JPG, PNG, WEBP · дөрвөлжин хэлбэрт тайрна</p>
      </div>
    </div>
  );
}
