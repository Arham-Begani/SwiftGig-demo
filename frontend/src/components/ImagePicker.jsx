import { useRef } from "react";
import { Plus, X } from "lucide-react";
import { t } from "../i18n";

/** Pick up to `max` photos. `value` is an array of { file, url } (url is an object-URL preview). */
export default function ImagePicker({ value, onChange, max = 4 }) {
  const input = useRef(null);
  const add = (files) => {
    const picked = [...files].filter((f) => f.type.startsWith("image/")).slice(0, max - value.length);
    onChange([...value, ...picked.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  };
  return (
    <div className="flex flex-wrap gap-2">
      {value.map((img, i) => (
        <div key={img.url} className="relative size-20 overflow-hidden rounded-lg border border-line">
          <img src={img.url} alt={t("Photo {n}", { n: i + 1 })} className="size-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(value.filter((_, j) => j !== i))}
            className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-[#1a1a17]/75 text-white"
            aria-label={t("Remove photo {n}", { n: i + 1 })}
          >
            <X className="size-3.5" />
          </button>
        </div>
      ))}
      {value.length < max && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex size-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong text-[13px] text-muted transition-colors hover:border-ink hover:text-ink"
        >
          <Plus className="size-5" strokeWidth={1.75} />
          {t("Add")}
        </button>
      )}
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
    </div>
  );
}
