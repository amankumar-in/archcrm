// Contract wording as it will print. It is stored as plain text (# title, ## heading, - bullet, **bold**, {{field}}),
// which a person never sees: headings, bullets and bold are shown as they look, and a field as its name.
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { useEffect, useRef } from 'react';
import { labels } from '../labels';
import Button from '../ui/Button';
import { ChevronDownIcon } from '../ui/icons';

const t = labels.contracts;

export interface FieldGroup { group: string; fields: Array<[string, string]> }

const BLOCKS = new Set(['H1', 'H2', 'H3', 'H4', 'P', 'DIV', 'UL', 'OL', 'LI']);

function chip(key: string, label: string) {
  const el = document.createElement('span');
  el.className = 'contract-field';
  el.contentEditable = 'false';
  el.dataset.field = key;
  el.textContent = label;
  return el;
}

/** One line of text with its bold words and fields. */
function inline(into: HTMLElement, text: string, names: Map<string, string>) {
  for (const part of text.split(/(\*\*[^*]+\*\*|\{\{\s*[a-z_]+\s*\}\})/).filter(Boolean)) {
    const field = /^\{\{\s*([a-z_]+)\s*\}\}$/.exec(part);
    if (field) into.append(chip(field[1]!, names.get(field[1]!) ?? field[1]!.replaceAll('_', ' ')));
    else if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      const b = document.createElement('strong');
      inline(b, part.slice(2, -2), names);
      into.append(b);
    } else into.append(part);
  }
}

function draw(root: HTMLElement, text: string, names: Map<string, string>) {
  root.replaceChildren();
  let para: HTMLElement | null = null;
  let list: HTMLElement | null = null;
  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    const m = /^(##|#|-)\s+(.*)$/.exec(line);
    if (m?.[1] === '-') {
      para = null;
      if (!list) root.append((list = document.createElement('ul')));
      const li = document.createElement('li');
      inline(li, m[2]!, names);
      list.append(li);
      continue;
    }
    list = null;
    if (m) {
      para = null;
      const h = document.createElement(m[1] === '#' ? 'h3' : 'h4');
      inline(h, m[2]!, names);
      root.append(h);
    } else if (!line) para = null;
    else {
      if (para) para.append(document.createElement('br'));
      else root.append((para = document.createElement('p')));
      inline(para, line, names);
    }
  }
  if (!root.childNodes.length) root.append(Object.assign(document.createElement('p'), { innerHTML: '<br>' }));
}

/** Back to the stored form. */
function read(root: HTMLElement): string {
  const blocks: Array<{ bullet: boolean; text: string }> = [];
  let line = '';
  let prefix = '';
  const flush = () => {
    const text = line.replaceAll('\u00a0', ' ').replace(/\n+$/, '').trim();
    if (text) blocks.push({ bullet: prefix === '- ', text: `${prefix}${text}` });
    line = '';
  };
  const walk = (node: Node, bold: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      line += node.textContent ?? '';
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.dataset.field) line += `{{${node.dataset.field}}}`;
    else if (node.tagName === 'BR') line += '\n';
    else if (BLOCKS.has(node.tagName)) {
      flush();
      const outer = prefix;
      prefix = node.tagName === 'LI' ? '- ' : node.tagName === 'H3' || node.tagName === 'H1' ? '# ' : node.tagName === 'H4' || node.tagName === 'H2' ? '## ' : outer;
      node.childNodes.forEach((c) => walk(c, bold));
      flush();
      prefix = outer;
    } else if (!bold && !prefix.startsWith('#') && (node.tagName === 'STRONG' || node.tagName === 'B')) {
      const from = line.length;
      node.childNodes.forEach((c) => walk(c, true));
      // Stars sit against the words, a pair on each line.
      const inner = line.slice(from).split('\n').map((s) => s.replace(/^(\s*)(.*?)(\s*)$/, (_a, x: string, words: string, y: string) => (words ? `${x}**${words}**${y}` : `${x}${y}`))).join('\n');
      line = line.slice(0, from) + inner;
    } else node.childNodes.forEach((c) => walk(c, bold));
  };
  root.childNodes.forEach((c) => walk(c, false));
  flush();
  return blocks.map((b, i) => (i === 0 ? '' : b.bullet && blocks[i - 1]!.bullet ? '\n' : '\n\n') + b.text).join('');
}

export function ContractText({ value, onChange, fields, canInsert }: { value: string; onChange: (v: string) => void; fields?: FieldGroup[]; /** A template: fields can be put in at the cursor. */ canInsert?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const own = useRef<string | null>(null);
  const caret = useRef<Range | null>(null);
  const names = new Map((fields ?? []).flatMap((g) => g.fields));
  const loaded = names.size;

  useEffect(() => {
    if (box.current && own.current !== `${loaded}:${value}`) {
      draw(box.current, value, names);
      own.current = `${loaded}:${value}`;
    }
  });

  const changed = () => {
    if (!box.current) return;
    const next = read(box.current);
    own.current = `${loaded}:${next}`;
    onChange(next);
  };
  const keep = () => {
    const s = window.getSelection();
    if (s?.rangeCount && box.current?.contains(s.anchorNode)) caret.current = s.getRangeAt(0).cloneRange();
  };
  const command = (name: string, arg?: string) => {
    box.current?.focus();
    document.execCommand(name, false, arg);
    changed();
  };
  const put = (key: string, label: string) => {
    const el = box.current;
    if (!el) return;
    let at = caret.current;
    if (!at || !el.contains(at.startContainer)) {
      at = document.createRange();
      at.selectNodeContents(el.lastElementChild ?? el);
      at.collapse(false);
    }
    const node = chip(key, label);
    // Never inside another field's name.
    const holder = (at.startContainer instanceof Element ? at.startContainer : at.startContainer.parentElement)?.closest('[data-field]');
    if (holder) {
      at.setStartAfter(holder);
      at.collapse(true);
    }
    at.deleteContents();
    at.insertNode(node);
    at.setStartAfter(node);
    at.collapse(true);
    caret.current = at;
    el.focus();
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(at);
    changed();
  };

  return (
    <div className="stack-sm">
      <div className="contract-bar">
        {/* Pressing a button must not take the selection out of the text. */}
        <span className="quick-actions" onMouseDown={(e) => e.preventDefault()}>
          <Button spacing="compact" onClick={() => command('formatBlock', 'h3')}>{t.asTitle}</Button>
          <Button spacing="compact" onClick={() => command('formatBlock', 'h4')}>{t.asHeading}</Button>
          <Button spacing="compact" onClick={() => command('formatBlock', 'p')}>{t.asText}</Button>
          <Button spacing="compact" onClick={() => command('insertUnorderedList')}>{t.asBullets}</Button>
          <Button spacing="compact" onClick={() => command('bold')}>{t.asBold}</Button>
        </span>
        {canInsert && (
          <span onMouseDown={(e) => e.preventDefault()}>
          <DropdownMenu<HTMLButtonElement> shouldRenderToParent={false} trigger={({ triggerRef, ...props }) => <Button {...props} ref={triggerRef} spacing="compact" iconAfter={ChevronDownIcon}>{t.insert}</Button>}>
            {(fields ?? []).map((g) => (
              <DropdownItemGroup key={g.group} title={g.group}>
                {g.fields.map(([k, label]) => <DropdownItem key={k} onClick={() => put(k, label)}>{label}</DropdownItem>)}
              </DropdownItemGroup>
            ))}
          </DropdownMenu>
          </span>
        )}
      </div>
      <div
        ref={box}
        className="contract-paper"
        role="textbox"
        aria-multiline="true"
        aria-label={t.wording}
        contentEditable
        suppressContentEditableWarning
        onInput={changed}
        onBlur={keep}
        onKeyUp={keep}
        onMouseUp={keep}
        onPaste={(e) => {
          e.preventDefault();
          command('insertText', e.clipboardData.getData('text/plain'));
        }}
      />
    </div>
  );
}
