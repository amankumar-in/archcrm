import { TextField } from '../../components/fields';
import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useEffect, useRef, useState } from 'react';
import { ErrorNotice, Loading } from '../../components/common';
import { labels } from '../../labels';

const s = labels.visits.sketch;
type Tool = 'pen' | 'arrow' | 'text';
type Mark = { tool: 'pen'; colour: string; points: Array<[number, number]> } | { tool: 'arrow'; colour: string; from: [number, number]; to: [number, number] } | { tool: 'text'; colour: string; at: [number, number]; text: string };
// Marks must read on any photo: red, yellow and white, as CompanyCam offers.
const colours: Record<string, string> = { red: '#E2483D', yellow: '#F5CD47', white: '#FFFFFF' };

/** Draw on a site photo (CompanyCam's annotate): freehand, arrows and text; saves a marked-up copy, keeping the original. */
export function SketchEditor({ src, onSave, onClose }: { src: string; onSave: (png: Blob) => Promise<void>; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<ImageBitmap | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [tool, setTool] = useState<Tool>('pen');
  const [colour, setColour] = useState('red');
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const drawing = useRef<Mark | null>(null);
  /** Where on the photo words are being added, and the words. */
  const [typing, setTyping] = useState<{ at: [number, number]; text: string } | null>(null);
  const addText = () => {
    const text = typing?.text.trim();
    if (typing && text) setMarks([...marks, { tool: 'text', colour, at: typing.at, text: text.slice(0, 80) }]);
    setTyping(null);
  };

  // The photo is fetched as a blob so the canvas stays exportable (a cross-site image would lock it).
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const res = await fetch(src, { credentials: 'include' });
        if (!res.ok) throw new Error(labels.common.errorGeneric);
        const bmp = await createImageBitmap(await res.blob());
        if (alive) setImg(bmp);
      } catch (e) {
        if (alive) setError(e as Error);
      }
    })();
    return () => {
      alive = false;
    };
  }, [src]);

  const width = img ? Math.min(img.width, 2400) : 0;
  const height = img ? Math.round((img.height * width) / img.width) : 0;
  const line = Math.max(3, Math.round(width / 300));

  const redraw = (extra?: Mark | null) => {
    const c = canvas.current;
    if (!c || !img) return;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0, width, height);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = line;
    for (const m of [...marks, ...(extra ? [extra] : [])]) {
      g.strokeStyle = colours[m.colour]!;
      g.fillStyle = colours[m.colour]!;
      if (m.tool === 'pen') {
        g.beginPath();
        m.points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      } else if (m.tool === 'arrow') {
        const [x1, y1] = m.from;
        const [x2, y2] = m.to;
        const a = Math.atan2(y2 - y1, x2 - x1);
        const head = line * 5;
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.stroke();
        g.beginPath();
        g.moveTo(x2, y2);
        g.lineTo(x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45));
        g.lineTo(x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45));
        g.closePath();
        g.fill();
      } else {
        g.font = `bold ${line * 7}px system-ui, sans-serif`;
        g.lineWidth = line;
        g.strokeStyle = m.colour === 'white' ? '#172B4D' : '#FFFFFF';
        g.strokeText(m.text, m.at[0], m.at[1]);
        g.fillText(m.text, m.at[0], m.at[1]);
        g.lineWidth = line;
      }
    }
  };
  useEffect(() => redraw(), [img, marks]); // eslint-disable-line react-hooks/exhaustive-deps

  const point = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const box = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * width, ((e.clientY - box.top) / box.height) * height];
  };

  return (
    <ModalDialog onClose={onClose} width="x-large">
      <ModalHeader>
        <ModalTitle>{s.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        <div className="sketch-tools" role="toolbar" aria-label={s.title}>
          {(['pen', 'arrow', 'text'] as const).map((k) => (
            <button key={k} type="button" className={tool === k ? 'sketch-tool is-on' : 'sketch-tool'} aria-pressed={tool === k} onClick={() => setTool(k)}>
              {s[k]}
            </button>
          ))}
          <span className="sketch-sep" aria-hidden="true" />
          {Object.keys(colours).map((k) => (
            <button key={k} type="button" className={`sketch-colour c-${k}${colour === k ? ' is-on' : ''}`} aria-pressed={colour === k} aria-label={`${s.colour}: ${s.colours[k]}`} onClick={() => setColour(k)} />
          ))}
          <span className="sketch-sep" aria-hidden="true" />
          <Button spacing="compact" isDisabled={!marks.length} onClick={() => setMarks(marks.slice(0, -1))}>{s.undo}</Button>
        </div>
        <p className="muted">{s.hint}</p>
        {!img && !error ? (
          <Loading />
        ) : (
          <canvas
            ref={canvas}
            className="sketch-canvas"
            width={width}
            height={height}
            aria-label={s.title}
            onPointerDown={(e) => {
              const p = point(e);
              if (tool === 'text') {
                setTyping({ at: p, text: '' });
                return;
              }
              e.currentTarget.setPointerCapture(e.pointerId);
              drawing.current = tool === 'pen' ? { tool: 'pen', colour, points: [p] } : { tool: 'arrow', colour, from: p, to: p };
            }}
            onPointerMove={(e) => {
              const d = drawing.current;
              if (!d) return;
              const p = point(e);
              if (d.tool === 'pen') d.points.push(p);
              else if (d.tool === 'arrow') d.to = p;
              redraw(d);
            }}
            onPointerUp={() => {
              const d = drawing.current;
              drawing.current = null;
              if (d && (d.tool !== 'pen' || d.points.length > 1)) setMarks([...marks, d]);
            }}
          />
        )}
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          // Grey until something is drawn: blue, it looked ready and did nothing when pressed.
          appearance={marks.length ? 'primary' : 'default'}
          isLoading={saving}
          isDisabled={!img || !marks.length}
          onClick={() => {
            setSaving(true);
            canvas.current?.toBlob(async (blob) => {
              try {
                if (blob) await onSave(blob);
              } catch (e) {
                setError(e as Error);
              } finally {
                setSaving(false);
              }
            }, 'image/png');
          }}
        >
          {s.save}
        </Button>
      </ModalFooter>
      {typing && (
        <ModalDialog width="small" onClose={() => setTyping(null)}>
          <ModalHeader>
            <ModalTitle>{s.textPrompt}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <form id="sketch-text" onSubmit={(e) => { e.preventDefault(); addText(); }}>
              <TextField id="sketch-words" label={s.text} required autoFocus value={typing.text} onChange={(text) => setTyping({ ...typing, text })} />
            </form>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setTyping(null)}>{labels.common.cancel}</Button>
            <Button appearance="primary" isDisabled={!typing.text.trim()} onClick={addText}>{s.textPrompt}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </ModalDialog>
  );
}
