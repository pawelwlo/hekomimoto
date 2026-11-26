"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  GripVertical,
  HardDriveDownload,
  Loader2,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import {
  GALLERY_CATEGORIES,
  MAX_FEATURED_HOME,
  type GalleryImage,
} from "@/lib/gallery/types";

type Draft = {
  id?: string;
  alt: string;
  sortOrder: string;
  category: string;
  featuredOnHome: boolean;
  previewSrc: string;
  beforePreview: string;
  afterPreview: string;
  file: File | null;
  beforeFile: File | null;
  afterFile: File | null;
  clearBefore: boolean;
  clearAfter: boolean;
};

const emptyDraft = (): Draft => ({
  alt: "",
  sortOrder: "",
  category: "",
  featuredOnHome: false,
  previewSrc: "",
  beforePreview: "",
  afterPreview: "",
  file: null,
  beforeFile: null,
  afterFile: null,
  clearBefore: false,
  clearAfter: false,
});

const CATEGORY_LABELS: Record<string, string> = {
  hail: "Gradobicie",
  parking: "Parking",
  vandalism: "Akty wandalizmu",
  classic: "Klasyki",
};

function revokeUrl(url: string) {
  if (url.startsWith("blob:")) URL.revokeObjectURL(url);
}

export function AdminGalleryPanel() {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [draggingFeaturedId, setDraggingFeaturedId] = useState<string | null>(
    null,
  );
  const [dropFeaturedTargetId, setDropFeaturedTargetId] = useState<
    string | null
  >(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const draftTitleId = useId();
  const liveRegionId = useId();
  const blobUrlsRef = useRef<string[]>([]);
  const [announce, setAnnounce] = useState("");

  const refresh = useCallback(async () => {
    const res = await fetch("/api/admin/gallery");
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setMessage(data.error ?? "Nie udało się wczytać galerii.");
      setLoading(false);
      return;
    }
    const data = (await res.json()) as { images?: GalleryImage[] };
    setImages(data.images ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (draft) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [draft]);

  useEffect(() => {
    return () => {
      for (const url of blobUrlsRef.current) revokeUrl(url);
      blobUrlsRef.current = [];
    };
  }, []);

  function trackBlobUrl(url: string) {
    if (url.startsWith("blob:")) blobUrlsRef.current.push(url);
    return url;
  }

  function releaseBlobUrl(url: string) {
    revokeUrl(url);
    blobUrlsRef.current = blobUrlsRef.current.filter((item) => item !== url);
  }

  function startCreate() {
    setDraft(emptyDraft());
  }

  const featuredImages = useMemo(
    () =>
      images
        .filter((image) => image.featuredOnHome)
        .sort(
          (a, b) =>
            (a.featuredSortOrder ?? a.sortOrder) -
              (b.featuredSortOrder ?? b.sortOrder) ||
            a.createdAt.localeCompare(b.createdAt),
        )
        .slice(0, MAX_FEATURED_HOME),
    [images],
  );
  const featuredCount = featuredImages.length;
  const emptyFeaturedSlots = Math.max(0, MAX_FEATURED_HOME - featuredCount);

  const remoteCount = useMemo(
    () =>
      images.filter((image) =>
        [image.src, image.fullSrc, image.beforeSrc, image.afterSrc].some(
          (src) =>
            Boolean(src) &&
            /^https?:\/\//i.test(String(src)) &&
            !/firebasestorage\.googleapis\.com|storage\.googleapis\.com|\.firebasestorage\.app/i.test(
              String(src),
            ),
        ),
      ).length,
    [images],
  );

  function startEdit(image: GalleryImage) {
    setDraft({
      id: image.id,
      alt: image.alt,
      sortOrder: String(image.sortOrder),
      category: image.category ?? "",
      featuredOnHome: image.featuredOnHome,
      previewSrc: image.src,
      beforePreview: image.beforeSrc ?? "",
      afterPreview: image.afterSrc ?? "",
      file: null,
      beforeFile: null,
      afterFile: null,
      clearBefore: false,
      clearAfter: false,
    });
  }

  function clearDraftState() {
    setDraft((current) => {
      if (current) {
        releaseBlobUrl(current.previewSrc);
        releaseBlobUrl(current.beforePreview);
        releaseBlobUrl(current.afterPreview);
      }
      return null;
    });
  }

  function closeDraft() {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
      return;
    }
    clearDraftState();
  }

  async function saveDraft() {
    if (!draft) return;
    if (!draft.alt.trim()) {
      setMessage("Opis (alt) jest wymagany.");
      return;
    }
    if (!draft.id && !draft.file) {
      setMessage("Dodaj zdjęcie główne.");
      return;
    }

    setBusy(true);
    setMessage(null);
    try {
      const form = new FormData();
      form.set("alt", draft.alt.trim());
      form.set("featuredOnHome", draft.featuredOnHome ? "1" : "0");
      form.set("category", draft.category);
      if (draft.sortOrder.trim()) form.set("sortOrder", draft.sortOrder.trim());
      if (draft.id) form.set("id", draft.id);
      if (draft.file) form.set("file", draft.file);
      if (draft.beforeFile) form.set("beforeFile", draft.beforeFile);
      if (draft.afterFile) form.set("afterFile", draft.afterFile);
      if (draft.clearBefore) form.set("clearBefore", "1");
      if (draft.clearAfter) form.set("clearAfter", "1");

      const res = await fetch("/api/admin/gallery", {
        method: draft.id ? "PATCH" : "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Nie udało się zapisać.");
      } else {
        setMessage(draft.id ? "Zdjęcie zaktualizowane." : "Zdjęcie dodane.");
        closeDraft();
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function removeImage(id: string, alt: string) {
    const ok = window.confirm(`Usunąć zdjęcie „${alt}”?`);
    if (!ok) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/gallery?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Nie udało się usunąć.");
      } else {
        setMessage("Zdjęcie usunięte.");
        if (draft?.id === id) closeDraft();
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function importFromWordpress() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "importWordpress" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Import z WordPress nie powiódł się.");
      } else {
        const imported = Number(data.imported ?? 0);
        setMessage(
          imported > 0
            ? `Zaimportowano ${imported} zdjęć z WordPress. Kliknij „Pobierz do Storage”, żeby skopiować pliki.`
            : "Brak nowych zdjęć z WordPress do zaimportowania.",
        );
        if (Array.isArray(data.images)) {
          setImages(data.images);
        } else {
          await refresh();
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function downloadRemoteToStorage() {
    setBusy(true);
    setMessage("Pobieranie zdjęć WordPress do Storage…");
    let mirroredTotal = 0;
    let failedTotal = 0;

    try {
      for (;;) {
        const res = await fetch("/api/admin/gallery", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "mirrorRemote", limit: 12 }),
        });
        const data = await res.json();
        if (!res.ok) {
          setMessage(data.error ?? "Pobieranie do Storage nie powiodło się.");
          return;
        }

        mirroredTotal += Number(data.mirrored ?? 0);
        failedTotal += Number(data.failed ?? 0);
        if (Array.isArray(data.images)) setImages(data.images);

        const remaining = Number(data.remaining ?? 0);
        setMessage(
          `Pobrano ${mirroredTotal} zdjęć… pozostało ${remaining}.`,
        );
        if (remaining <= 0) break;
      }

      setMessage(
        failedTotal > 0
          ? `Gotowe: skopiowano ${mirroredTotal} zdjęć (${failedTotal} błędów).`
          : `Gotowe: skopiowano ${mirroredTotal} zdjęć do Firebase Storage.`,
      );
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function toggleFeatured(image: GalleryImage) {
    const next = !image.featuredOnHome;
    if (next && featuredCount >= MAX_FEATURED_HOME) {
      setMessage(
        `Możesz oznaczyć maksymalnie ${MAX_FEATURED_HOME} zdjęcia na stronie głównej.`,
      );
      return;
    }

    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/gallery", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: image.id, featuredOnHome: next }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Nie udało się zaktualizować.");
      } else {
        setMessage(
          next
            ? "Dodano do strony głównej."
            : "Usunięto ze strony głównej.",
        );
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function moveFeatured(image: GalleryImage, direction: -1 | 1) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/gallery", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: image.id,
          action: "moveFeatured",
          direction,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Nie udało się zmienić kolejności.");
      } else {
        setAnnounce(`Zmieniono kolejność: ${image.alt}`);
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  function reorderLocal(list: GalleryImage[], fromId: string, toId: string) {
    if (fromId === toId) return list;
    const fromIndex = list.findIndex((image) => image.id === fromId);
    const toIndex = list.findIndex((image) => image.id === toId);
    if (fromIndex < 0 || toIndex < 0) return list;
    const next = [...list];
    const [moved] = next.splice(fromIndex, 1);
    if (!moved) return list;
    next.splice(toIndex, 0, moved);
    return next;
  }

  async function persistGalleryOrder(nextImages: GalleryImage[]) {
    const previous = images;
    setImages(nextImages);
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/gallery", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reorder",
          orderedIds: nextImages.map((image) => image.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImages(previous);
        setMessage(data.error ?? "Nie udało się zapisać kolejności.");
      } else {
        if (Array.isArray(data.images)) setImages(data.images);
        setAnnounce("Zapisano nową kolejność galerii.");
        setMessage("Zapisano kolejność galerii.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function persistFeaturedOrder(nextFeatured: GalleryImage[]) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/gallery", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reorderFeatured",
          orderedIds: nextFeatured.map((image) => image.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Nie udało się zapisać kolejności.");
        await refresh();
      } else {
        setAnnounce("Zapisano kolejność na stronie głównej.");
        setMessage("Zapisano kolejność na stronie głównej.");
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  function onGalleryDragStart(imageId: string) {
    setDraggingId(imageId);
    setDropTargetId(imageId);
  }

  function onGalleryDrop(targetId: string) {
    if (!draggingId) return;
    const next = reorderLocal(images, draggingId, targetId);
    setDraggingId(null);
    setDropTargetId(null);
    if (next === images) return;
    void persistGalleryOrder(next);
  }

  function onFeaturedDragStart(imageId: string) {
    setDraggingFeaturedId(imageId);
    setDropFeaturedTargetId(imageId);
  }

  function onFeaturedDrop(targetId: string) {
    if (!draggingFeaturedId) return;
    const next = reorderLocal(featuredImages, draggingFeaturedId, targetId);
    setDraggingFeaturedId(null);
    setDropFeaturedTargetId(null);
    if (next === featuredImages) return;
    void persistFeaturedOrder(next);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Ładowanie galerii…
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">
            Galeria
          </h2>
          <p className="mt-1 text-sm text-muted">
            Dodawaj, edytuj i usuwaj zdjęcia. Gwiazdką oznacz do{" "}
            {MAX_FEATURED_HOME} na stronę główną ({featuredCount}/
            {MAX_FEATURED_HOME}).
            {remoteCount > 0
              ? ` ${remoteCount} zdjęć nadal na WordPress — użyj „Pobierz do Storage” przed usunięciem WP.`
              : " Wszystkie zdjęcia są w Firebase Storage."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => void importFromWordpress()}
          >
            <Download className="h-4 w-4" />
            Import WordPress
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => void downloadRemoteToStorage()}
          >
            <HardDriveDownload className="h-4 w-4" />
            Pobierz do Storage
          </Button>
          <Button size="sm" disabled={busy} onClick={startCreate}>
            <Plus className="h-4 w-4" />
            Dodaj zdjęcie
          </Button>
        </div>
      </div>

      {message ? <p className="mt-4 text-sm text-gold">{message}</p> : null}
      <p id={liveRegionId} className="sr-only" aria-live="polite">
        {announce}
      </p>

      <div className="mt-6 rounded-xl border border-gold/30 bg-gold/5 p-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Strona główna — wybrane realizacje
            </h3>
            <p className="mt-1 text-xs text-muted">
              Gwiazdką dodajesz zdjęcia (max {MAX_FEATURED_HOME}). Przeciągnij
              uchwyt ⋮⋮ albo użyj strzałek, żeby zmienić kolejność.
            </p>
          </div>
          <p className="text-xs font-medium text-gold">
            {featuredCount}/{MAX_FEATURED_HOME}
          </p>
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {featuredImages.map((image, index) => (
            <li
              key={image.id}
              onDragOver={(event) => {
                if (!draggingFeaturedId) return;
                event.preventDefault();
                setDropFeaturedTargetId(image.id);
              }}
              onDrop={(event) => {
                event.preventDefault();
                onFeaturedDrop(image.id);
              }}
              className={cn(
                "relative overflow-hidden rounded-lg border bg-black/40",
                dropFeaturedTargetId === image.id && draggingFeaturedId
                  ? "border-accent ring-2 ring-accent/40"
                  : "border-gold/40",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- admin thumb */}
              <img
                src={image.src}
                alt={image.alt}
                referrerPolicy="no-referrer"
                className="aspect-[4/5] w-full object-cover"
              />
              <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-1 bg-gradient-to-b from-black/80 to-transparent px-1.5 pb-6 pt-1.5">
                <button
                  type="button"
                  draggable
                  className="cursor-grab rounded bg-black/50 p-1 text-white hover:bg-black/70 active:cursor-grabbing [-webkit-user-select:none] [user-select:none] [touch-action:none]"
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", image.id);
                    onFeaturedDragStart(image.id);
                  }}
                  onDragEnd={() => {
                    setDraggingFeaturedId(null);
                    setDropFeaturedTargetId(null);
                  }}
                  aria-label={`Przeciągnij: ${image.alt}`}
                  disabled={busy}
                >
                  <GripVertical className="h-3.5 w-3.5" />
                </button>
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="rounded bg-black/50 p-1 text-white hover:bg-black/70 disabled:opacity-30"
                    onClick={() => void moveFeatured(image, -1)}
                    disabled={busy || index === 0}
                    aria-label="Przesuń w lewo"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="rounded bg-black/50 p-1 text-white hover:bg-black/70 disabled:opacity-30"
                    onClick={() => void moveFeatured(image, 1)}
                    disabled={busy || index === featuredImages.length - 1}
                    aria-label="Przesuń w prawo"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/90 to-transparent px-2 pb-2 pt-6">
                <span className="truncate text-[10px] font-medium text-white">
                  {index + 1}. {image.alt}
                </span>
                <button
                  type="button"
                  className="shrink-0 rounded bg-black/50 p-1 text-gold hover:bg-black/70"
                  onClick={() => void toggleFeatured(image)}
                  disabled={busy}
                  aria-label="Usuń ze strony głównej"
                >
                  <Star className="h-3.5 w-3.5 fill-current" />
                </button>
              </div>
            </li>
          ))}
          {Array.from({ length: emptyFeaturedSlots }).map((_, index) => (
            <li
              key={`empty-featured-${index}`}
              className="flex aspect-[4/5] items-center justify-center rounded-lg border border-dashed border-white/15 bg-black/20 px-2 text-center text-[11px] text-muted"
            >
              Wolne miejsce — oznacz zdjęcie ★
            </li>
          ))}
        </ul>
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby={draftTitleId}
        closedby="any"
        className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 open:flex open:items-center open:justify-center backdrop:bg-black/80"
        onClose={clearDraftState}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeDraft();
        }}
      >
        {draft ? (
          <div
            className="relative mx-4 max-h-[90vh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-surface p-4 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
          <div className="mb-4 flex items-start justify-between gap-3">
            <h3 id={draftTitleId} className="font-semibold text-white">
              {draft.id ? "Edycja zdjęcia" : "Nowe zdjęcie"}
            </h3>
            <button
              type="button"
              className="rounded-lg p-2 text-muted hover:bg-white/10 hover:text-white"
              onClick={closeDraft}
              aria-label="Zamknij"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-4">
          <label className="block text-sm">
            <span className="mb-1.5 block text-muted">Opis (alt)</span>
            <input
              autoFocus
              value={draft.alt}
              onChange={(e) =>
                setDraft((d) => (d ? { ...d, alt: e.target.value } : d))
              }
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white outline-none focus:border-accent"
              placeholder="Np. MINI — wgniecenie przed i po PDR"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1.5 block text-muted">
              Kolejność (mniejsza = wyżej)
            </span>
            <input
              type="number"
              value={draft.sortOrder}
              onChange={(e) =>
                setDraft((d) => (d ? { ...d, sortOrder: e.target.value } : d))
              }
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white outline-none focus:border-accent"
              placeholder="auto"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1.5 block text-muted">Kategoria (filtr galerii)</span>
            <select
              value={draft.category}
              onChange={(e) =>
                setDraft((d) => (d ? { ...d, category: e.target.value } : d))
              }
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white outline-none focus:border-accent"
            >
              <option value="" className="bg-surface">
                Brak
              </option>
              {GALLERY_CATEGORIES.map((key) => (
                <option key={key} value={key} className="bg-surface">
                  {CATEGORY_LABELS[key] ?? key}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-sm text-white">
            <input
              type="checkbox"
              checked={draft.featuredOnHome}
              onChange={(e) =>
                setDraft((d) =>
                  d ? { ...d, featuredOnHome: e.target.checked } : d,
                )
              }
              className="h-4 w-4 rounded border-white/20 bg-white/5"
            />
            Pokaż na stronie głównej (max {MAX_FEATURED_HOME})
          </label>

          <label className="block text-sm">
            <span className="mb-1.5 block text-muted">
              Zdjęcie główne {draft.id ? "(opcjonalna zamiana)" : ""}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setDraft((d) => {
                  if (!d) return d;
                  releaseBlobUrl(d.previewSrc);
                  return {
                    ...d,
                    file,
                    previewSrc: file
                      ? trackBlobUrl(URL.createObjectURL(file))
                      : d.id
                        ? d.previewSrc
                        : "",
                  };
                });
              }}
              className="block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-white"
            />
            {draft.previewSrc ? (
              // eslint-disable-next-line @next/next/no-img-element -- blob/remote admin preview
              <img
                src={draft.previewSrc}
                alt=""
                referrerPolicy="no-referrer"
                className="mt-3 max-h-56 w-full max-w-sm rounded-xl border border-white/10 object-cover"
              />
            ) : null}
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">
                Przed (opcjonalnie)
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setDraft((d) => {
                    if (!d) return d;
                    releaseBlobUrl(d.beforePreview);
                    return {
                      ...d,
                      beforeFile: file,
                      clearBefore: false,
                      beforePreview: file
                        ? trackBlobUrl(URL.createObjectURL(file))
                        : d.beforePreview,
                    };
                  });
                }}
                className="block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-white"
              />
              {draft.beforePreview && !draft.clearBefore ? (
                // eslint-disable-next-line @next/next/no-img-element -- blob/remote admin preview
                <img
                  src={draft.beforePreview}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="mt-3 max-h-40 w-full rounded-xl border border-white/10 object-cover"
                />
              ) : null}
              {draft.id && draft.beforePreview ? (
                <button
                  type="button"
                  className="mt-2 text-xs text-red-300 hover:underline"
                  onClick={() =>
                    setDraft((d) =>
                      d
                        ? {
                            ...d,
                            clearBefore: true,
                            beforeFile: null,
                            beforePreview: "",
                          }
                        : d,
                    )
                  }
                >
                  Usuń zdjęcie „przed”
                </button>
              ) : null}
            </label>

            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">
                Po (opcjonalnie)
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setDraft((d) => {
                    if (!d) return d;
                    releaseBlobUrl(d.afterPreview);
                    return {
                      ...d,
                      afterFile: file,
                      clearAfter: false,
                      afterPreview: file
                        ? trackBlobUrl(URL.createObjectURL(file))
                        : d.afterPreview,
                    };
                  });
                }}
                className="block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-white"
              />
              {draft.afterPreview && !draft.clearAfter ? (
                // eslint-disable-next-line @next/next/no-img-element -- blob/remote admin preview
                <img
                  src={draft.afterPreview}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="mt-3 max-h-40 w-full rounded-xl border border-white/10 object-cover"
                />
              ) : null}
              {draft.id && draft.afterPreview ? (
                <button
                  type="button"
                  className="mt-2 text-xs text-red-300 hover:underline"
                  onClick={() =>
                    setDraft((d) =>
                      d
                        ? {
                            ...d,
                            clearAfter: true,
                            afterFile: null,
                            afterPreview: "",
                          }
                        : d,
                    )
                  }
                >
                  Usuń zdjęcie „po”
                </button>
              ) : null}
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => void saveDraft()}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Zapisz
            </Button>
            <Button variant="secondary" disabled={busy} onClick={closeDraft}>
              Anuluj
            </Button>
          </div>
          </div>
          </div>
        ) : null}
      </dialog>

      <p className="mt-6 text-xs text-muted">
        Przeciągnij uchwyt ⋮⋮ przy zdjęciu, żeby zmienić kolejność w galerii.
      </p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((image, index) => (
          <li
            key={image.id}
            onDragOver={(event) => {
              if (!draggingId) return;
              event.preventDefault();
              setDropTargetId(image.id);
            }}
            onDrop={(event) => {
              event.preventDefault();
              onGalleryDrop(image.id);
            }}
            className={cn(
              "overflow-hidden rounded-xl border",
              dropTargetId === image.id && draggingId
                ? "border-accent ring-2 ring-accent/40"
                : image.featuredOnHome
                  ? "border-gold/50"
                  : "border-white/10",
              draggingId === image.id && "opacity-60",
            )}
          >
            <div className="relative aspect-[4/3] bg-black/40">
              {/* eslint-disable-next-line @next/next/no-img-element -- admin list thumb */}
              <img
                src={image.src}
                alt={image.alt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                draggable
                className="absolute left-2 top-2 cursor-grab rounded-lg bg-black/70 p-1.5 text-white hover:bg-black/80 active:cursor-grabbing [-webkit-user-select:none] [user-select:none] [touch-action:none]"
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", image.id);
                  onGalleryDragStart(image.id);
                }}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDropTargetId(null);
                }}
                aria-label={`Przeciągnij, żeby zmienić kolejność: ${image.alt}`}
                disabled={busy}
              >
                <GripVertical className="h-4 w-4" />
              </button>
              {image.featuredOnHome ? (
                <span className="absolute right-2 top-2 rounded bg-black/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gold">
                  Strona główna
                </span>
              ) : null}
            </div>
            <div className="flex items-start justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">
                  {image.alt}
                </p>
                <p className="text-xs text-muted">
                  kolejność {index + 1}
                  {image.beforeSrc ? " · przed/po" : ""}
                  {image.id.startsWith("wp-") ? " · WordPress" : ""}
                  {image.storagePaths.length > 0
                    ? " · Storage"
                    : /^https?:\/\//i.test(image.src) &&
                        !/firebasestorage/i.test(image.src)
                      ? " · remote"
                      : ""}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  className={cn(
                    "rounded-lg p-2 hover:bg-white/5",
                    image.featuredOnHome
                      ? "text-gold"
                      : "text-muted hover:text-white",
                  )}
                  onClick={() => void toggleFeatured(image)}
                  aria-label={
                    image.featuredOnHome
                      ? "Usuń ze strony głównej"
                      : "Pokaż na stronie głównej"
                  }
                  disabled={busy}
                >
                  <Star
                    className={cn(
                      "h-4 w-4",
                      image.featuredOnHome && "fill-current",
                    )}
                  />
                </button>
                <button
                  type="button"
                  className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white"
                  onClick={() => startEdit(image)}
                  aria-label="Edytuj"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="rounded-lg p-2 text-red-400 hover:bg-white/5 hover:text-red-300"
                  onClick={() => void removeImage(image.id, image.alt)}
                  aria-label="Usuń"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </li>
        ))}
        {!images.length ? (
          <li className="text-sm text-muted sm:col-span-2 lg:col-span-3">
            Brak zdjęć. Dodaj pierwsze.
          </li>
        ) : null}
      </ul>
    </section>
  );
}
