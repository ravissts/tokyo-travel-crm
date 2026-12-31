import { useEffect, useId, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { TextAlign } from "@tiptap/extension-text-align";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, ChevronLeft, ChevronRight, Italic, Link, List, ListOrdered, Trash2, Underline, Unlink } from "lucide-react";

export const cardClass = "min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!";
export const inputClass = "min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3! py-2! text-sm outline-none focus:border-[#073F52] focus:ring-2 focus:ring-[#073F52]/15";
export const buttonClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3! py-2! text-sm font-semibold text-[#073F52] hover:bg-[#E9F6F9] disabled:opacity-50";
export const primaryClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#073F52] px-4! py-2! text-sm font-semibold text-white hover:bg-[#0d546a] disabled:opacity-50";
export const gridClass = "grid min-w-0 gap-4 sm:grid-cols-2";

const maxImageSize = 5 * 1024 * 1024;
export const isImageUrl = (value) => /^https?:\/\//i.test(value ?? "") && URL.canParse(value);

export function Field({ label, value, onChange, type = "text", required, readOnly }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5! block text-sm font-semibold text-slate-800">{label}{required && " *"}</span>
      {type === "textarea" ? (
        <textarea value={value ?? ""} onChange={(event) => onChange(event.target.value)} rows={3} className={inputClass} />
      ) : (
        <input value={value ?? ""} onChange={onChange ? (event) => onChange(event.target.value) : undefined}
          required={required} readOnly={readOnly} type={type} className={inputClass + (readOnly ? " bg-slate-50 text-slate-700" : "")} />
      )}
    </label>
  );
}

const descriptionExtensions = (editing) => [
  StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: !editing } }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
];

const formattingClass = "min-w-0 wrap-anywhere space-y-2 [&_h1]:text-2xl [&_h2]:text-xl [&_h3]:text-lg [&_h1]:font-bold [&_h2]:font-bold [&_h3]:font-semibold [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:ps-5 [&_ol]:ps-5 [&_a]:text-[#073F52] [&_a]:underline";
const actions = [
  ["Bold", Bold, "toggleBold", "bold"],
  ["Italic", Italic, "toggleItalic", "italic"],
  ["Underline", Underline, "toggleUnderline", "underline"],
  ["Bullet list", List, "toggleBulletList", "bulletList"],
  ["Numbered list", ListOrdered, "toggleOrderedList", "orderedList"],
  ["Remove link", Unlink, "unsetLink"],
];
const alignments = [["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight], ["justify", AlignJustify]];
const formatButton = "grid min-h-9 min-w-9 place-items-center rounded-lg text-[#073F52] hover:bg-[#E9F6F9] aria-pressed:bg-[#E9F6F9]";

const descriptionContent = (value) => /^\s*<(?:p|h[1-3]|ul|ol|blockquote|pre|hr|a|strong|em|u|br)(?=[\s/>])/i.test(value ?? "")
  ? value
  : "<p>" + (value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>") + "</p>";

export function RichDescription({ label, value, onChange }) {
  const id = useId();
  const editing = Boolean(onChange);
  const editor = useEditor({
    extensions: descriptionExtensions(editing),
    content: descriptionContent(value),
    editable: editing,
    shouldRerenderOnTransaction: editing,
    onUpdate: ({ editor }) => onChange?.(editor.isEmpty ? "" : editor.getHTML()),
    editorProps: {
      attributes: {
        class: formattingClass + (editing ? " min-h-28 px-3! py-2! outline-none" : ""),
        ...(editing ? { role: "textbox", "aria-labelledby": id, "aria-multiline": "true" } : {}),
      },
    },
  });
  if (!editing && !value) return null;

  return (
    <div className="grid min-w-0 gap-1.5">
      <span id={id} className="text-sm font-semibold text-slate-800">{label}</span>
      {editing && editor ? (
        <div className="min-w-0 rounded-xl border border-slate-300 bg-white focus-within:border-[#073F52]">
          <div role="group" aria-label={label + " formatting"} className="flex flex-wrap gap-1 rounded-t-xl border-b border-slate-200 bg-slate-50 p-2!">
            {actions.map(([name, Icon, command, mark]) => (
              <button key={command} type="button" title={name} aria-label={name} aria-pressed={mark ? editor.isActive(mark) : undefined}
                className={formatButton} onClick={() => editor.chain().focus()[command]().run()}><Icon size={16} aria-hidden="true" /></button>
            ))}
            <select aria-label="Heading style" className="min-h-9 rounded-lg border border-slate-300 bg-white px-2! text-sm"
              value={[1, 2, 3].find((level) => editor.isActive("heading", { level })) ?? ""}
              onChange={(event) => {
                const level = Number(event.target.value);
                const chain = editor.chain().focus();
                if (level) chain.setHeading({ level }).run();
                else chain.setParagraph().run();
              }}>
              <option value="">Paragraph</option>
              {[1, 2, 3].map((level) => <option key={level} value={level}>Heading {level}</option>)}
            </select>
            {alignments.map(([alignment, Icon]) => (
              <button key={alignment} type="button" title={"Align " + alignment} aria-label={"Align " + alignment}
                aria-pressed={editor.isActive({ textAlign: alignment })} className={formatButton}
                onClick={() => editor.chain().focus().setTextAlign(alignment).run()}><Icon size={16} aria-hidden="true" /></button>
            ))}
            <button type="button" title="Add or edit link" aria-label="Add or edit link" className={formatButton}
              aria-pressed={editor.isActive("link")} onClick={() => {
                const href = window.prompt("Enter a link URL", editor.getAttributes("link").href ?? "")?.trim();
                if (href) editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
              }}><Link size={16} aria-hidden="true" /></button>
          </div>
          <EditorContent editor={editor} />
        </div>
      ) : <EditorContent editor={editor} />}
    </div>
  );
}

function FilePreview({ file }) {
  const imageRef = useRef(null);
  useEffect(() => {
    const preview = URL.createObjectURL(file);
    imageRef.current.src = preview;
    return () => URL.revokeObjectURL(preview);
  }, [file]);
  return <img ref={imageRef} alt={file.name} className="aspect-video w-full rounded-lg bg-slate-100 object-cover" />;
}

export function ImageFields({ label, images = [], files = [], setImages, setFiles }) {
  const id = useId();
  const [error, setError] = useState("");
  const [navigation, setNavigation] = useState({ previous: false, next: false });
  const galleryRef = useRef(null);
  const count = images.length + files.length;

  useEffect(() => {
    const gallery = galleryRef.current;
    if (!gallery) return;
    const update = () => {
      const previous = gallery.scrollLeft > 1;
      const next = gallery.scrollLeft + gallery.clientWidth < gallery.scrollWidth - 1;
      setNavigation((current) => current.previous === previous && current.next === next ? current : { previous, next });
    };
    const observer = new ResizeObserver(update);
    observer.observe(gallery);
    gallery.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      gallery.removeEventListener("scroll", update);
    };
  }, [count]);

  const scroll = (direction) => {
    const gallery = galleryRef.current;
    gallery.scrollBy({ left: direction * gallery.clientWidth, behavior: "smooth" });
  };

  const addFiles = (event) => {
    const selected = Array.from(event.target.files);
    event.target.value = "";
    if (!selected.length) return;
    if (selected.some((file) => !file.type.startsWith("image/") || file.size > maxImageSize)) {
      setError("Select image files up to 5 MB each.");
      return;
    }
    setError("");
    setFiles([...files, ...selected]);
  };

  return (
    <div className="grid min-w-0 gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-slate-800">{label}</label>
      <input id={id} type="file" accept="image/*" multiple onChange={addFiles} aria-describedby={id + "-help"}
        className="w-full min-w-0 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-2! text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[#E9F6F9] file:px-3 file:py-2 file:font-semibold file:text-[#073F52]" />
      <p id={id + "-help"} className="text-xs text-slate-600">5 MB per file.</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {count > 0 && (
        <div className="grid min-w-0 gap-2">
          {(navigation.previous || navigation.next) && (
            <div className="flex justify-end gap-2">
              <button type="button" aria-label="Previous images" className={buttonClass}
                disabled={!navigation.previous} onClick={() => scroll(-1)}><ChevronLeft size={16} aria-hidden="true" /></button>
              <button type="button" aria-label="Next images" className={buttonClass}
                disabled={!navigation.next} onClick={() => scroll(1)}><ChevronRight size={16} aria-hidden="true" /></button>
            </div>
          )}
          <div ref={galleryRef} className="flex min-w-0 snap-x gap-3 overflow-x-auto pb-2!">
          {images.map((url, index) => (
            <div key={url + index} className="w-44 max-w-full shrink-0 snap-start rounded-xl border border-slate-200 p-2!">
              <img src={url} alt={label + " " + (index + 1)} loading="lazy" className="aspect-video w-full rounded-lg bg-slate-100 object-cover" />
              <button type="button" aria-label={"Remove saved image " + (index + 1)} onClick={() => { setError(""); setImages(images.filter((_, position) => position !== index)); }}
                className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-red-700 hover:underline"><Trash2 size={15} aria-hidden="true" /> Remove</button>
            </div>
          ))}
          {files.map((file, index) => (
            <div key={file.name + index} className="w-44 max-w-full shrink-0 snap-start rounded-xl border border-slate-200 p-2!">
              <FilePreview file={file} />
              <button type="button" aria-label={"Remove " + file.name} onClick={() => { setError(""); setFiles(files.filter((_, position) => position !== index)); }}
                className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-red-700 hover:underline"><Trash2 size={15} aria-hidden="true" /> Remove</button>
            </div>
          ))}
          </div>
        </div>
      )}
    </div>
  );
}
