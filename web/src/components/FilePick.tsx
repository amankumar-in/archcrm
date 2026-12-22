import { useEffect, useMemo, useRef, useState } from 'react';
import { labels } from '../labels';
import { formatSize } from '../lib/documents';
import { CrossIcon, FileIcon, UploadIcon } from '../ui/icons';
import { IconButton } from '../ui/Button';

const t = labels.filePick;

function Picked({ file, onRemove }: { file: File; onRemove: () => void }) {
  const url = useMemo(() => (file.type.startsWith('image/') ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return (
    <li className="fpick-file">
      {url ? <img src={url} alt="" /> : <span className="fpick-icon"><FileIcon label="" /></span>}
      <span className="item-main">
        <span className="item-title">{file.name}</span>
        <span className="item-detail">{formatSize(file.size)}</span>
      </span>
      <IconButton appearance="subtle" icon={CrossIcon} label={t.remove(file.name)} isTooltipDisabled onClick={onRemove} />
    </li>
  );
}

/**
 * Choosing a file: one large place to press or drop on, then the file itself with its picture, name and size.
 * Every window that takes a file uses this. In a window that is only about the file, ask the rest once it is chosen.
 */
export function FilePick({ id, files, onFiles, accept, multiple, hint, error }: { id: string; files: File[]; onFiles: (files: File[]) => void; accept?: string; multiple?: boolean; /** What is accepted, and how large. */ hint?: string; error?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = (list: FileList | null) => {
    const next = [...(list ?? [])];
    if (next.length) onFiles(multiple ? [...files, ...next.filter((f) => !files.some((x) => x.name === f.name && x.size === f.size))] : next.slice(0, 1));
  };
  return (
    <div className="fpick">
      <input ref={input} id={id} type="file" accept={accept} multiple={multiple} className="visually-hidden" tabIndex={-1} aria-label={multiple ? t.chooseMany : t.choose} onChange={(e) => { take(e.currentTarget.files); e.currentTarget.value = ''; }} />
      {files.length > 0 && <ul className="fpick-list">{files.map((f, i) => <Picked key={`${f.name}-${f.size}`} file={f} onRemove={() => onFiles(files.filter((_, n) => n !== i))} />)}</ul>}
      {files.length > 0 ? (
        <button type="button" className="lk" onClick={() => input.current?.click()}>{multiple ? t.addMore : t.change}</button>
      ) : (
        <button
          type="button"
          className={over ? 'fpick-drop is-over' : 'fpick-drop'}
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
        >
          <UploadIcon label="" />
          <span className="fpick-title">{multiple ? t.chooseMany : t.choose}</span>
          <span className="fpick-or">{t.orDrop}</span>
          {hint && <span className="t-detail">{hint}</span>}
        </button>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
