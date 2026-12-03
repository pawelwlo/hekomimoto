"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PhotoAddButtons } from "@/components/shared/PhotoAddButtons";
import { Link } from "@/i18n/navigation";
import {
  MAX_IMAGE_FILES,
  pickImageFiles,
  type ImageReject,
  type ImageRejectReason,
} from "@/lib/image-upload";
import { trackGenerateLead } from "@/lib/analytics/track";
import { cn } from "@/lib/utils";

type ContactFormProps = {
  className?: string;
  onSuccess?: () => void;
};

export function ContactForm({
  className,
  onSuccess,
}: ContactFormProps) {
  const t = useTranslations("form");
  const locale = useLocale();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [messageOnly, setMessageOnly] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">(
    "idle",
  );
  const [fieldError, setFieldError] = useState<string | null>(null);

  function describeRejects(rejected: ImageReject[]) {
    return rejected
      .map((item) =>
        t(`photoErrors.${item.reason}`, {
          name: item.name,
          max: MAX_IMAGE_FILES,
        }),
      )
      .join(" ");
  }

  function messageForApiImageError(data: {
    code?: string;
    fileName?: string;
    error?: string;
  }) {
    const code = data.code as ImageRejectReason | undefined;
    if (code === "wrongType" || code === "tooLarge" || code === "tooMany") {
      return t(`photoErrors.${code}`, {
        name: data.fileName || "file",
        max: MAX_IMAGE_FILES,
      });
    }
    return data.error?.trim() || t("error");
  }

  function addFiles(list: FileList | null) {
    const { accepted, rejected } = pickImageFiles(list, files.length);
    if (accepted.length) {
      setFiles((current) => [...current, ...accepted]);
      setPreviews((current) => [
        ...current,
        ...accepted.map((file) => URL.createObjectURL(file)),
      ]);
    }
    setFieldError(rejected.length ? describeRejects(rejected) : null);
  }

  function removeFile(index: number) {
    URL.revokeObjectURL(previews[index]);
    setFiles((f) => f.filter((_, i) => i !== index));
    setPreviews((p) => p.filter((_, i) => i !== index));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFieldError(null);

    if (!name.trim() || !phone.trim() || !email.trim()) {
      setFieldError(t("required"));
      return;
    }
    if (files.length === 0 && !messageOnly) {
      setFieldError(t("photosRequired"));
      return;
    }
    if (files.length === 0 && messageOnly && !message.trim()) {
      setFieldError(t("messageRequired"));
      return;
    }

    setStatus("sending");
    try {
      const body = new FormData();
      body.set("name", name.trim());
      body.set("phone", phone.trim());
      body.set("email", email.trim());
      if (message.trim()) body.set("message", message.trim());
      body.set("locale", locale);
      if (messageOnly) body.set("messageOnly", "true");
      files.forEach((file) => body.append("files", file));

      const res = await fetch("/api/quote", { method: "POST", body });
      const data = (await res.json().catch(() => null)) as {
        code?: string;
        fileName?: string;
        error?: string;
      } | null;
      if (!res.ok) {
        setStatus("error");
        setFieldError(messageForApiImageError(data ?? {}));
        return;
      }
      trackGenerateLead("contact_form");
      setStatus("success");
      setName("");
      setPhone("");
      setEmail("");
      setMessage("");
      setMessageOnly(false);
      previews.forEach((url) => URL.revokeObjectURL(url));
      setFiles([]);
      setPreviews([]);
      onSuccess?.();
    } catch {
      setStatus("error");
      setFieldError(t("error"));
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className={cn("space-y-4", className)}
      noValidate
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1.5 block text-muted">{t("name")}</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-white outline-none focus:border-accent"
            autoComplete="name"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block text-muted">{t("phone")}</span>
          <input
            required
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-white outline-none focus:border-accent"
            autoComplete="tel"
          />
        </label>
      </div>

      <label className="block text-sm">
        <span className="mb-1.5 block text-muted">{t("email")}</span>
        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-white outline-none focus:border-accent"
          autoComplete="email"
        />
      </label>

      <label className="block text-sm">
        <span className="mb-1.5 block text-muted">{t("message")}</span>
        <textarea
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t("messagePlaceholder")}
          className="w-full resize-y rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-white outline-none focus:border-accent"
        />
      </label>

      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-muted">
        <input
          type="checkbox"
          checked={messageOnly}
          onChange={(e) => {
            setMessageOnly(e.target.checked);
            setFieldError(null);
          }}
          className="h-5 w-5 shrink-0 cursor-pointer rounded border-white/20 bg-white/5 accent-[var(--color-accent)]"
        />
        <span>{t("messageOnly")}</span>
      </label>

      <div className={cn(messageOnly && "opacity-60")}>
        <p className="mb-1.5 text-sm text-muted">
          {t("photos")}
          {messageOnly ? null : " *"}
        </p>
        <p className="mb-3 text-xs text-muted/80">{t("photosHint")}</p>
        <PhotoAddButtons
          takePhotoLabel={t("takePhoto")}
          fromGalleryLabel={t("fromGallery")}
          onAdd={(list) => {
            addFiles(list);
            if (list?.length) setMessageOnly(false);
          }}
        />
        {previews.length > 0 ? (
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {previews.map((src, i) => (
              <li key={src} className="relative aspect-square overflow-hidden rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  className="absolute right-1 top-1 rounded-full bg-black/70 p-1"
                  aria-label={t("removePhoto")}
                >
                  <X className="h-3 w-3" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {fieldError ? (
        <p className="text-sm text-red-400" role="alert">
          {fieldError}
        </p>
      ) : null}
      {status === "success" ? (
        <p className="text-sm text-emerald-400" role="status">
          {t("success")}
        </p>
      ) : null}
      {status === "error" && !fieldError ? (
        <p className="text-sm text-red-400" role="alert">
          {t("error")}
        </p>
      ) : null}

      <p className="text-xs text-muted">
        {t.rich("privacy", {
          privacy: (chunks) => (
            <Link
              href="/privacy"
              className="font-medium text-accent underline-offset-2 hover:underline"
            >
              {chunks}
            </Link>
          ),
        })}
      </p>

      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={status === "sending"}>
        {status === "sending" ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {t("sending")}
          </>
        ) : (
          t("submit")
        )}
      </Button>
    </form>
  );
}
