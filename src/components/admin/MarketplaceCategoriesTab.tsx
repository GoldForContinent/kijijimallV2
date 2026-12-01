"use client";

import { useMemo, useState } from "react";
import { ChevronRight, Pencil, Plus, Power, Save, X } from "lucide-react";
import { Button, Card, Chip, EmptyState, Field, Notice, inputCls } from "@/components/ui";
import type { AData } from "./adminTypes";
import { PanelHead } from "./adminShared";
import { CATEGORY_ICON_KEYS, CATEGORY_ICONS, suggestCategoryIcon } from "@/lib/category-icons";
import { CategoryIcon } from "@/components/marketplace/CategoryGrid";
import {
  buildCategoryTree,
  categoryHref,
  categoryPathById,
  type MarketplaceCategoryNode,
  type MarketplaceCategoryRow,
} from "@/lib/marketplace-taxonomy-core";

type Act = (action: string, payload?: Record<string, unknown>) => Promise<boolean>;

interface FormState {
  id: number | null;
  parentId: string;
  kind: "item" | "service";
  name: string;
  slug: string;
  description: string;
  icon: string;
  sortOrder: string;
  attributes: string;
  isActive: boolean;
}

const EMPTY_FORM: FormState = {
  id: null,
  parentId: "",
  kind: "item",
  name: "",
  slug: "",
  description: "",
  icon: "",
  sortOrder: "10",
  attributes: "",
  isActive: true,
};

export function MarketplaceCategoriesTab({ data, act }: { data: AData; act: Act }) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories = useMemo(() => data.marketplaceCategories ?? [], [data.marketplaceCategories]);
  const rows: MarketplaceCategoryRow[] = useMemo(
    () => categories.map((category) => ({ ...category, attributes: category.attributes ?? [] })),
    [categories],
  );
  const tree = useMemo(() => buildCategoryTree(rows), [rows]);

  const parentOptions = useMemo(
    () =>
      rows
        .filter((row) => row.kind === form.kind && row.id !== form.id)
        .map((row) => ({
          id: row.id,
          label: categoryPathById(rows, row.id)
            .map((item) => item.name)
            .join(" › "),
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [form.id, form.kind, rows],
  );

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const startEdit = (category: MarketplaceCategoryRow) => {
    setForm({
      id: category.id,
      parentId: category.parentId ? String(category.parentId) : "",
      kind: category.kind,
      name: category.name,
      slug: category.slug,
      description: category.description ?? "",
      icon: category.icon ?? "",
      sortOrder: String(category.sortOrder),
      attributes: (category.attributes ?? []).join(", "),
      isActive: category.isActive,
    });
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (form.name.trim().length < 2) {
      setError("Give the category a name of at least two characters.");
      return;
    }
    setBusy(true);
    setError(null);
    const payload = {
      id: form.id ?? undefined,
      parentId: form.parentId ? Number(form.parentId) : 0,
      kind: form.kind,
      name: form.name.trim(),
      slug: form.slug.trim(),
      description: form.description.trim(),
      icon: form.icon.trim(),
      sortOrder: Number(form.sortOrder) || 0,
      attributes: form.attributes,
      isActive: form.isActive,
    };
    const success = await act(form.id ? "marketplaceCategoryUpdate" : "marketplaceCategoryAdd", payload);
    setBusy(false);
    if (!success) {
      setError("Could not save that category. Check the details and try again.");
      return;
    }
    setForm(EMPTY_FORM);
  };

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <PanelHead
          title="Marketplace category tree"
          sub="Add main categories, subcategories and deeper levels here. New posts and shopper filters use this same tree, so no code change is needed."
        />

        {error && <Notice className="mt-3">{error}</Notice>}

        <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Category name">
            <input
              value={form.name}
              onChange={(e) => {
                const name = e.target.value;
                /* Give a brand-new category a sensible icon as the admin types,
                   without overwriting an icon they already picked. */
                setForm((prev) => ({ ...prev, name, icon: prev.icon || suggestCategoryIcon(name) }));
              }}
              className={inputCls}
              placeholder="e.g. Garden tools"
            />
          </Field>
          <Field label="URL name (optional)">
            <input value={form.slug} onChange={(e) => set("slug", e.target.value)} className={inputCls} placeholder="garden-tools" />
          </Field>
          <Field label="Parent category">
            <select value={form.parentId} onChange={(e) => set("parentId", e.target.value)} className={inputCls}>
              <option value="">Main category</option>
              {parentOptions.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Type">
            <select
              value={form.kind}
              onChange={(e) => set("kind", e.target.value as FormState["kind"])}
              className={inputCls}
              disabled={Boolean(form.parentId)}
            >
              <option value="item">Item</option>
              <option value="service">Service</option>
            </select>
          </Field>
          <Field label="Order">
            <input value={form.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} inputMode="numeric" className={inputCls} />
          </Field>
          <Field label="Category icon" className="sm:col-span-2">
            <div className="mt-1.5 flex flex-col gap-2.5 rounded-(--radius-md) border border-edge bg-surface2 p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-[0.9rem]"
                  style={{
                    background: "color-mix(in srgb, var(--km-primary) 13%, var(--km-surface))",
                    color: "color-mix(in srgb, var(--km-primary) 88%, var(--km-body))",
                  }}
                >
                  <CategoryIcon value={form.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">
                    {form.icon ? "Selected" : "Default tag"}
                  </p>
                  <p className="truncate text-xs font-bold">
                    {form.icon || "Pick an icon below, or type an emoji"}
                  </p>
                </div>
                {form.icon && (
                  <button
                    type="button"
                    onClick={() => set("icon", "")}
                    className="tap ml-auto rounded-full border border-edge px-3 py-1.5 text-[11px] font-bold text-quiet transition hover:text-body"
                  >
                    Clear
                  </button>
                )}
                <input
                  value={form.icon}
                  onChange={(e) => set("icon", e.target.value)}
                  className="h-9 w-28 rounded-(--radius-sm) border border-edge bg-surface px-3 text-xs outline-none focus:border-(--km-primary)"
                  placeholder="Or emoji"
                  aria-label="Custom icon or emoji"
                />
              </div>
              <div className="no-scrollbar grid max-h-44 grid-cols-8 gap-1 overflow-y-auto sm:grid-cols-12">
                {CATEGORY_ICON_KEYS.map((key) => {
                  const definition = CATEGORY_ICONS[key];
                  const Icon = definition.Icon;
                  const selected = form.icon === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => set("icon", key)}
                      aria-label={definition.label}
                      aria-pressed={selected}
                      title={definition.label}
                      className={`tap flex h-8 items-center justify-center rounded-(--radius-sm) border transition ${
                        selected
                          ? "border-(--km-primary) bg-(--km-primary)/10 text-(--km-primary)"
                          : "border-edge bg-surface text-quiet hover:border-(--km-primary)/40 hover:text-body"
                      }`}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.9} aria-hidden />
                    </button>
                  );
                })}
              </div>
            </div>
          </Field>
          <Field label="Attributes (comma separated)" className="sm:col-span-2">
            <input
              value={form.attributes}
              onChange={(e) => set("attributes", e.target.value)}
              className={inputCls}
              placeholder="Brand, Storage, Condition"
            />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <input value={form.description} onChange={(e) => set("description", e.target.value)} className={inputCls} placeholder="Shown on the category page" />
          </Field>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? <Save className="h-4 w-4" /> : form.id ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {form.id ? "Save category" : "Add category"}
            </Button>
            {form.id && (
              <Button type="button" size="sm" variant="outline" onClick={() => setForm(EMPTY_FORM)}>
                <X className="h-4 w-4" /> Cancel
              </Button>
            )}
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} />
              Visible to shoppers
            </label>
          </div>
        </form>
      </Card>

      <Card className="p-5">
        <PanelHead title="Current tree" sub={`${rows.length} categories across every level.`} />
        {tree.length === 0 ? (
          <EmptyState className="my-6" title="No categories yet" sub="Add a main category above to start the marketplace tree." />
        ) : (
          <div className="mt-4 space-y-2">
            {tree.map((node) => (
              <CategoryNodeRow key={node.id} node={node} depth={0} ancestorSlugs={[]} onEdit={startEdit} act={act} />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function CategoryNodeRow({
  node,
  depth,
  ancestorSlugs,
  onEdit,
  act,
}: {
  node: MarketplaceCategoryNode;
  depth: number;
  ancestorSlugs: string[];
  onEdit: (category: MarketplaceCategoryRow) => void;
  act: Act;
}) {
  return (
    <div>
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-(--radius-md) border border-edge bg-surface/60 p-2.5"
        style={{ marginLeft: depth * 18 }}
      >
        <div className="flex min-w-0 items-center gap-2">
          {depth > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-faint" />}
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-(--radius-sm) bg-mist text-body">
            <CategoryIcon value={node.icon} className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-xs font-extrabold">{node.name}</span>
          <Chip>{node.kind}</Chip>
          {node.attributes.length > 0 && <span className="text-[10px] text-quiet">{node.attributes.length} filters</span>}
          {!node.isActive && <Chip>Hidden</Chip>}
          <a
            href={categoryHref([...ancestorSlugs, node.slug])}
            target="_blank"
            rel="noreferrer"
            className="tap text-[10px] font-bold text-quiet hover:text-body"
          >
            View
          </a>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onEdit(node)} className="tap rounded-(--radius-sm) border border-edge p-1.5 text-quiet hover:text-body" aria-label={`Edit ${node.name}`}>
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void act("marketplaceCategoryToggle", { id: node.id })}
            className="tap rounded-(--radius-sm) border border-edge p-1.5 text-quiet hover:text-body"
            aria-label={`${node.isActive ? "Hide" : "Show"} ${node.name}`}
          >
            <Power className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      {node.children.length > 0 && (
        <div className="mt-2 space-y-2">
          {node.children.map((child) => (
            <CategoryNodeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              ancestorSlugs={[...ancestorSlugs, node.slug]}
              onEdit={onEdit}
              act={act}
            />
          ))}
        </div>
      )}
    </div>
  );
}
