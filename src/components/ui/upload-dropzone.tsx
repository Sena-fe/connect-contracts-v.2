import * as React from "react";
import { CloudUpload } from "lucide-react";
import { cn } from "@/lib/utils";

export type UploadDropzoneProps = {
  title?: string;
  description?: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  compact?: boolean;
  ariaLabel: string;
  onFiles: (files: FileList | null) => void;
  className?: string;
};

/** Shared keyboard and drag-and-drop file picker for contract attachments. */
export function UploadDropzone({
  title = "Choose a file",
  description = "or drag and drop",
  accept,
  multiple = true,
  disabled = false,
  compact = false,
  ariaLabel,
  onFiles,
  className,
}: UploadDropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={event => {
        if (!disabled && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={event => { event.preventDefault(); if (!disabled) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => { event.preventDefault(); setDragging(false); if (!disabled) onFiles(event.dataTransfer.files); }}
      className={cn(
        "grid cursor-pointer place-items-center rounded-md border border-dashed text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        compact ? "min-h-12 grid-cols-[auto_1fr] gap-2 px-2 py-2 text-xs" : "min-h-36 gap-2 px-4 py-6 text-sm",
        dragging ? "border-primary bg-primary-soft/40" : "border-input hover:border-primary hover:bg-primary-soft/30",
        disabled && "pointer-events-none cursor-not-allowed opacity-50",
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="sr-only"
        aria-label={ariaLabel}
        onClick={event => event.stopPropagation()}
        onChange={event => { onFiles(event.currentTarget.files); event.currentTarget.value = ""; }}
      />
      <CloudUpload aria-hidden="true" className={cn("text-muted-foreground", compact ? "size-4" : "size-7")} />
      <span className={cn("min-w-0", compact && "text-left")}>
        <span className="font-medium">{title}</span>
        {description && <span className={cn(compact ? "ml-1" : "block text-muted-foreground")}>{description}</span>}
      </span>
    </div>
  );
}
