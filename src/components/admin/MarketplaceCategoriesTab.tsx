"use client";

import { useMemo, useState } from "react";
import { ChevronRight, Layers, Pencil, Plus, Power, Save, X } from "lucide-react";
import { Button, Card, Chip, EmptyState, Field, Notice, inputCls } from "@/components/ui";
import type { AData } from "./adminTypes";
import { PanelHead } from "./adminShared";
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
            <input value={form.name} onChange={(e) => set("name", e.target.value)} className={inputCls} placeholder="e.g. Garden tools" />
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
          <Field label="Icon or emoji (optional)">
            <input value={form.icon} onChange={(e) => set("icon", e.target.value)} className={inputCls} placeholder="🏠" />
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
