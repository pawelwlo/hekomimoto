"use client";

import { useRef, type ChangeEvent } from "react";
import { Camera, Images } from "lucide-react";
import { cn } from "@/lib/utils";

type PhotoAddButtonsProps = {
  onAdd: (files: FileList | null) => void;
  takePhotoLabel: string;
  fromGalleryLabel: string;
  className?: string;
};

/**
 * Mobile-friendly photo pickers: one input opens the camera, the other the
 * gallery/library. Omitting `capture` on the gallery input is what lets
 * phones choose existing photos.
 */
export function PhotoAddButtons({
  onAdd,
  takePhotoLabel,
  fromGalleryLabel,
  className,
}: PhotoAddButtonsProps) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    onAdd(event.target.files);
    event.target.value = "";
  }

  const buttonClass =
    "inline-flex items-center gap-2 rounded-lg border border-dashed border-white/20 px-4 py-3 text-sm text-muted transition-colors hover:border-accent hover:text-accent";

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        className="sr-only"
        onChange={handleChange}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={handleChange}
      />
      <button
        type="button"
        onClick={() => cameraRef.current?.click()}
        className={buttonClass}
      >
        <Camera className="h-4 w-4" />
        {takePhotoLabel}
      </button>
      <button
        type="button"
        onClick={() => galleryRef.current?.click()}
        className={buttonClass}
      >
        <Images className="h-4 w-4" />
        {fromGalleryLabel}
      </button>
    </div>
  );
}
