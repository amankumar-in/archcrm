import { useUnsaved } from '../../components/Unsaved';
import { BackToSettings } from './SettingsHome';
import { closestCenter, DndContext, DragOverlay, KeyboardSensor, MouseSensor, pointerWithin, TouchSensor, useDroppable, useSensor, useSensors, type CollisionDetection, type DragMoveEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import Button, { IconButton } from '../../ui/Button';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { AddIcon } from '../../ui/icons';
import { DragHandleVerticalIcon as DragHandleIcon } from '../../ui/icons';
import { ShowMoreHorizontalIcon } from '../../ui/icons';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ErrorNotice, Loading, PageHeader, useConfirm } from '../../components/common';
import { SelectField } from '../../components/fields';
import { Picks } from '../../ui/Picks';
import { Tabs } from '../../ui/Tabs';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { usePipelines } from '../../lib/deals';
import { useAllFields } from '../../lib/fields';
import { arrange, customKey, layoutObjects, sectionTitle, type Layout, type LayoutObject, type LayoutSection } from '../../lib/layouts';
import { labels } from '../../labels';

const t = labels.layouts;
const EVERYONE = '*';
const OFF = 'off';
/** Ids of what is dragged: a card, or a field. */
const cardId = (id: string) => `card/${id}`;
const fieldId = (key: string) => `field/${key}`;

/**
 * Settings, Page layouts (Salesforce page layouts, HubSpot's record customization): drag the cards and fields of the
 * lead, contact, deal and project pages into place, for everyone or a role, and on deals for one pipeline.
 */
export function LayoutsSettings() {
  const [object, setObject] = useState<LayoutObject>('lead');
  const [roleKey, setRoleKey] = useState(EVERYONE);
  const [pipelineId, setPipelineId] = useState('');
  const [dirty, setDirty] = useState(false);
  const [confirm, confirmUi] = useConfirm();
  useUnsaved(dirty);
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<{ roles: Array<{ id: string; key: string; name: string }> }>('/api/roles') });
  const pipelines = usePipelines().data?.pipelines ?? [];
  const line = object === 'deal' ? pipelineId : '';
  const layouts = useQuery({ queryKey: ['layouts', object], queryFn: () => api<{ layouts: Layout[] }>(`/api/layouts?object=${object}`) });
  // Changing what is being arranged would drop unsaved moves, so it asks first.
  const leave = async (go: () => void) => {
    if (dirty && !(await confirm({ title: t.leaveTitle, body: t.leaveBody, action: t.leaveAction, danger: true }))) return;
    setDirty(false);
    go();
  };
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.title} />
      <Tabs label={t.title} tabs={layoutObjects.filter((k) => k !== 'deal').map((k) => ({ key: k, label: t.objects[k] ?? k }))} value={object === 'deal' ? 'lead' : object} onChange={(k) => void leave(() => setObject(k))} />
      <ErrorNotice error={roles.error ?? layouts.error} />
      {roles.isPending || layouts.isPending ? (
        <Loading />
      ) : (
        <div className="stack">
          {(object === 'lead' || object === 'deal') && (
            <div className="field">
              <span className="field-legend">{labels.fields.whenLabel}</span>
              <Picks label={labels.fields.whenLabel} value={object} options={(['lead', 'deal'] as const).map((k) => ({ key: k, label: labels.fields.when[k] }))} onChange={(k) => k !== object && void leave(() => setObject(k))} />
            </div>
          )}
          <div className="form-grid">
            <SelectField id="layout-role" label={t.role} options={[{ key: EVERYONE, label: t.everyone }, ...(roles.data?.roles ?? []).map((r) => ({ key: r.key, label: r.name }))]} value={roleKey} onChange={(k) => void leave(() => setRoleKey(k || EVERYONE))} />
            {object === 'deal' && pipelines.length > 1 && (
              <SelectField id="layout-pipeline" label={t.pipeline} options={[{ key: 'all', label: t.allPipelines }, ...pipelines.map((p) => ({ key: p.id, label: p.name }))]} value={line || 'all'} onChange={(k) => void leave(() => setPipelineId(!k || k === 'all' ? '' : k))} />
            )}
          </div>
          <LayoutEditor
            key={`${object}-${roleKey}-${line}`}
            object={object}
            roleKey={roleKey}
            pipelineId={line || null}
            layouts={layouts.data?.layouts ?? []}
            roleName={(k) => (k === EVERYONE ? t.everyone : (roles.data?.roles.find((r) => r.key === k)?.name ?? k))}
            pipelineName={(id) => pipelines.find((p) => p.id === id)?.name ?? ''}
            onDirty={setDirty}
          />
        </div>
      )}
      {confirmUi}
    </>
  );
}

type Draft = { sections: LayoutSection[]; off: string[] };
type Drop = { to: string; before: string | null };
/** Rows stay where they are while one is dragged; the line shows where it goes. */
const still = () => null;

function LayoutEditor({ object, roleKey, pipelineId, layouts, roleName, pipelineName, onDirty }: { object: LayoutObject; roleKey: string; pipelineId: string | null; layouts: Layout[]; roleName: (k: string) => string; pipelineName: (id: string) => string; onDirty: (d: boolean) => void }) {
  const queryClient = useQueryClient();
  const custom = (useAllFields().data?.fields ?? []).filter((f) => f.object === object);
  const at = (role: string, line: string | null) => layouts.find((l) => l.roleKey === role && l.pipelineId === line);
  const own = at(roleKey, pipelineId);
  // Without a layout of its own it starts from the one people see today, in the order the pages choose it.
  const used = own ?? (pipelineId ? at(EVERYONE, pipelineId) : undefined) ?? at(roleKey, null) ?? at(EVERYONE, null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 4 } }), useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const page = draft ?? arrange(object, used, custom);
  const change = (next: Draft) => {
    setDraft(next);
    onDirty(true);
  };
  const names: Record<string, string> = { ...t.fields[object], ...Object.fromEntries(custom.map((f) => [customKey(f), f.label])) };
  const listOf = (id: string) => (id === OFF ? page.off : (page.sections.find((s) => s.id === id)?.fields ?? []));
  const homeOf = (key: string) => (page.off.includes(key) ? OFF : page.sections.find((s) => s.fields.includes(key))?.id);
  /** Puts a field in a card (or off the page), at a place in it. */
  const place = (key: string, to: string, index = listOf(to).length) => {
    const without = (list: string[]) => list.filter((k) => k !== key);
    const into = (list: string[]) => [...without(list).slice(0, index), key, ...without(list).slice(index)];
    change({ sections: page.sections.map((s) => ({ ...s, fields: s.id === to ? into(s.fields) : without(s.fields) })), off: to === OFF ? into(page.off) : without(page.off) });
  };
  const moveCard = (id: string, to: number) => change({ ...page, sections: arrayMove(page.sections, page.sections.findIndex((s) => s.id === id), to) });

  const collide: CollisionDetection = (args) => {
    const card = String(args.active.id).startsWith('card/');
    const targets = args.droppableContainers.filter((c) => (card ? String(c.id).startsWith('card/') && c.id !== cardId(OFF) : true));
    if (card) return closestCenter({ ...args, droppableContainers: targets });
    // The card under the pointer first, then the nearest field in it; an empty card takes the field itself.
    const hits = pointerWithin({ ...args, droppableContainers: targets });
    const over = hits.find((h) => String(h.id).startsWith('card/'));
    if (!over) return closestCenter({ ...args, droppableContainers: targets.filter((c) => String(c.id).startsWith('field/')) });
    const inside = new Set(listOf(String(over.id).slice(5)).map(fieldId));
    const near = closestCenter({ ...args, droppableContainers: targets.filter((c) => inside.has(String(c.id))) });
    return near.length ? near : [over];
  };
  /**
   * Where a drop would land: the card, and the field or card it would go above (null for the end). Nothing moves until
   * the drop, so the page holds still under the pointer; a line shows the place.
   */
  const landing = ({ active, over }: Pick<DragMoveEvent, 'active' | 'over'>): Drop | null => {
    if (!over || active.id === over.id) return null;
    const [kind, id] = [String(active.id).slice(0, 5), String(active.id).slice(String(active.id).indexOf('/') + 1)];
    const overId = String(over.id);
    const onto = overId.slice(overId.indexOf('/') + 1);
    const at = active.rect.current.translated;
    const past = at ? at.top + at.height / 2 - (over.rect.top + over.rect.height / 2) : 0;
    const beside = (list: string[]) => {
      const i = list.indexOf(onto);
      // Level with it means the keyboard put it there: past it when coming from above.
      const after = Math.abs(past) < 2 ? list.includes(id) && list.indexOf(id) < i : past > 0;
      return (after ? list.slice(i + 1) : list.slice(i)).find((k) => k !== id) ?? null;
    };
    if (kind === 'card/') return { to: 'page', before: beside(page.sections.map((s) => s.id)) };
    if (overId.startsWith('card/')) return { to: onto, before: null };
    const to = homeOf(onto);
    return to ? { to, before: beside(listOf(to)) } : null;
  };

  const save = async (reset: boolean) => {
    setBusy(true);
    setError(null);
    const url = `/api/layouts/${object}/${encodeURIComponent(roleKey)}`;
    try {
      if (reset) await api(`${url}${pipelineId ? `?pipelineId=${pipelineId}` : ''}`, { method: 'DELETE' });
      else await api(url, { method: 'PUT', json: { pipelineId, sections: page.sections, hidden: page.off } });
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['layouts', object] }), queryClient.invalidateQueries({ queryKey: ['layouts-mine'] })]);
      setDraft(null);
      onDirty(false);
      toast(reset ? t.resetDone : t.saved(roleName(roleKey)), { kind: 'success' });
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  const fieldMenu = (key: string, home: string) => {
    const list = listOf(home);
    const i = list.indexOf(key);
    return (
      <RowMenu label={t.moveField(names[key] ?? key)}>
        <DropdownItemGroup>
          {i > 0 && <DropdownItem onClick={() => place(key, home, i - 1)}>{t.moveUp}</DropdownItem>}
          {i < list.length - 1 && <DropdownItem onClick={() => place(key, home, i + 1)}>{t.moveDown}</DropdownItem>}
          {page.sections.filter((s) => s.id !== home).map((s) => (
            <DropdownItem key={s.id} onClick={() => place(key, s.id)}>{home === OFF ? t.addTo(sectionTitle(s, object)) : t.moveTo(sectionTitle(s, object))}</DropdownItem>
          ))}
          {home !== OFF && <DropdownItem onClick={() => place(key, OFF)}>{t.takeOff}</DropdownItem>}
        </DropdownItemGroup>
      </RowMenu>
    );
  };
  const rows = (home: string) => (
    <SortableContext items={listOf(home).map(fieldId)} strategy={still}>
      <ul className={drop?.to === home && !drop.before ? 'lay-fields is-landing-end' : 'lay-fields'}>
        {listOf(home).map((key) => (
          <FieldRow key={key} id={fieldId(key)} label={names[key] ?? key} own={key.startsWith('custom.')} drop={drop?.to === home && drop.before === key} menu={fieldMenu(key, home)} />
        ))}
        {listOf(home).length === 0 && <li className="lay-empty">{home === OFF ? t.offEmpty : t.cardEmpty}</li>}
      </ul>
    </SortableContext>
  );
  const dragged = dragging?.startsWith('field/') ? dragging.slice(6) : null;
  const draggedCard = dragging?.startsWith('card/') ? page.sections.find((s) => s.id === dragging.slice(5)) : undefined;

  return (
    <>
      <p className="muted">{own ? t.hasOwn(roleName(roleKey), pipelineId ? pipelineName(pipelineId) : null) : t.follows(used ? t.layoutOf(roleName(used.roleKey), used.pipelineId ? pipelineName(used.pipelineId) : null) : t.standardLayout)}</p>
      <ErrorNotice error={error} />
      <DndContext
        sensors={sensors}
        autoScroll={{ threshold: { x: 0, y: 0.08 } }}
        collisionDetection={collide}
        onDragStart={(e) => setDragging(String(e.active.id))}
        onDragMove={(e) => {
          const next = landing(e);
          setDrop((now) => (now?.to === next?.to && now?.before === next?.before ? now : next));
        }}
        onDragCancel={() => {
          setDragging(null);
          setDrop(null);
        }}
        onDragEnd={(e) => {
          setDragging(null);
          setDrop(null);
          const to = landing(e);
          if (!to) return;
          const id = String(e.active.id).slice(String(e.active.id).indexOf('/') + 1);
          if (String(e.active.id).startsWith('card/')) {
            const rest = page.sections.filter((s) => s.id !== id);
            const i = to.before ? rest.findIndex((s) => s.id === to.before) : rest.length;
            change({ ...page, sections: [...rest.slice(0, i), page.sections.find((s) => s.id === id)!, ...rest.slice(i)] });
          } else {
            const rest = listOf(to.to).filter((k) => k !== id);
            place(id, to.to, to.before ? rest.indexOf(to.before) : rest.length);
          }
        }}
      >
        <div className="lay-editor">
          <div className={drop?.to === 'page' && !drop.before ? 'lay-page is-landing-end' : 'lay-page'}>
            <SortableContext items={page.sections.map((s) => cardId(s.id))} strategy={still}>
              {page.sections.map((s, i) => (
                <Card
                  key={s.id}
                  id={cardId(s.id)}
                  title={sectionTitle(s, object)}
                  drop={drop?.to === 'page' && drop.before === s.id}
                  editing={naming === s.id}
                  onRename={(title) => {
                    if (title !== null) change({ ...page, sections: page.sections.map((x) => (x.id === s.id ? { ...x, title: title.trim() || null } : x)) });
                    setNaming(null);
                  }}
                  menu={
                    <RowMenu label={t.cardMenu(sectionTitle(s, object))}>
                      <DropdownItemGroup>
                        <DropdownItem onClick={() => setNaming(s.id)}>{t.rename}</DropdownItem>
                        {i > 0 && <DropdownItem onClick={() => moveCard(s.id, i - 1)}>{t.moveUp}</DropdownItem>}
                        {i < page.sections.length - 1 && <DropdownItem onClick={() => moveCard(s.id, i + 1)}>{t.moveDown}</DropdownItem>}
                        {s.id !== 'about' && (
                          <DropdownItem onClick={() => change({ ...page, sections: page.sections.filter((x) => x.id !== s.id).map((x) => (x.id === 'about' ? { ...x, fields: [...x.fields, ...s.fields] } : x)) })}>{t.removeCard}</DropdownItem>
                        )}
                      </DropdownItemGroup>
                    </RowMenu>
                  }
                >
                  {rows(s.id)}
                </Card>
              ))}
            </SortableContext>
            <span>
              <Button
                iconBefore={AddIcon}
                onClick={() => {
                  const id = `card:${Date.now().toString(36)}`;
                  change({ ...page, sections: [...page.sections, { id, title: t.newCard, fields: [] }] });
                  setNaming(id);
                }}
              >
                {t.addCard}
              </Button>
            </span>
          </div>
          <Tray>{rows(OFF)}</Tray>
        </div>
        <DragOverlay>
          {dragged && <div className="lay-field is-held"><DragHandleIcon label="" color="currentColor" /><span className="lay-name">{names[dragged] ?? dragged}</span></div>}
          {draggedCard && <div className="lay-card is-held"><div className="lay-card-head"><DragHandleIcon label="" color="currentColor" /><span className="lay-card-title">{sectionTitle(draggedCard, object)}</span></div></div>}
        </DragOverlay>
      </DndContext>
      <div className="form-actions form-actions-sticky lay-foot">
        <Button appearance="primary" isLoading={busy} isDisabled={!draft} onClick={() => void save(false)}>{labels.common.save}</Button>
        {draft && <Button appearance="subtle" onClick={() => { setDraft(null); onDirty(false); }}>{t.discard}</Button>}
        {!draft && own && <Button appearance="subtle" onClick={() => void save(true)}>{roleKey === EVERYONE && !pipelineId ? t.resetStandard : t.resetShared}</Button>}
      </div>
    </>
  );
}

function RowMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu<HTMLButtonElement> placement="bottom-end" trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" spacing="compact" icon={ShowMoreHorizontalIcon} label={label} />}>
      {children}
    </DropdownMenu>
  );
}

const rowClass = (base: string, gone: boolean, drop: boolean) => [base, gone && 'is-gone', drop && 'is-landing'].filter(Boolean).join(' ');

function FieldRow({ id, label, own, drop, menu }: { id: string; label: string; own: boolean; drop: boolean; menu: ReactNode }) {
  const s = useSortable({ id });
  return (
    <li ref={s.setNodeRef} className={rowClass('lay-field', s.isDragging, drop)}>
      <button type="button" ref={s.setActivatorNodeRef} className="lay-grip" {...s.attributes} {...s.listeners} aria-label={t.drag(label)}>
        <DragHandleIcon label="" color="currentColor" />
      </button>
      <span className="lay-name">{label}</span>
      {own && <span className="cell-sub">{t.yours}</span>}
      {menu}
    </li>
  );
}

function Card({ id, title, drop, editing, onRename, menu, children }: { id: string; title: string; drop: boolean; editing: boolean; onRename: (title: string | null) => void; menu: ReactNode; children: ReactNode }) {
  const s = useSortable({ id });
  return (
    <section ref={s.setNodeRef} className={rowClass('lay-card', s.isDragging, drop)} aria-label={title}>
      <header className="lay-card-head">
        <button type="button" ref={s.setActivatorNodeRef} className="lay-grip" {...s.attributes} {...s.listeners} aria-label={t.drag(title)}>
          <DragHandleIcon label="" color="currentColor" />
        </button>
        {editing ? (
          <form className="lay-rename" onSubmit={(e) => { e.preventDefault(); onRename(new FormData(e.currentTarget).get('title') as string); }}>
            <Textfield isCompact autoFocus name="title" maxLength={60} defaultValue={title} aria-label={t.cardName} onFocus={(e) => e.currentTarget.select()} onBlur={(e) => onRename(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Escape' && onRename(null)} />
          </form>
        ) : (
          <h2 className="lay-card-title">{title}</h2>
        )}
        {menu}
      </header>
      {children}
    </section>
  );
}

function Tray({ children }: { children: ReactNode }) {
  const { setNodeRef } = useDroppable({ id: cardId(OFF) });
  return (
    <section ref={setNodeRef} className="lay-card lay-tray" aria-label={t.off}>
      <header className="lay-card-head">
        <h2 className="lay-card-title">{t.off}</h2>
      </header>
      <p className="cell-sub">{t.offHelp}</p>
      {children}
    </section>
  );
}
