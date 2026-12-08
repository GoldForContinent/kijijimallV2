"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, CornerDownRight, LayoutGrid, Pencil, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, Card, inputCls } from "@/components/ui";
import type { VData, Act } from "../shared";
import { childCategories, rootCategories } from "@/lib/store-categories";

export function SectionsTab({ data, act }: { data: VData; act: Act }) {
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [subFor, setSubFor] = useState<number | null>(null);
  const [subDraft, setSubDraft] = useState("");

  const roots = rootCategories(data.categories);
  const productsIn = (id: number) => {
    const childIds = childCategories(data.categories, id).map((c) => c.id);
    return data.products.filter((p) => p.categoryId === id || childIds.includes(p.categoryId ?? -1)).length;
  };

  const renameRow = (id: number, current: string) => {
    setRenaming(id);
    setDraft(current);
  };

  return (
    <Card className="p-4">
      <p className="flex items-center gap-1.5 text-sm font-extrabold">
        <LayoutGrid className="h-4 w-4" /> Shop sections
      </p>
      <p className="mt-1 text-xs text-quiet">
        Aisles are the first row customers scroll. Add shelves inside an aisle when a shop needs them —
        for example Drinks → Wines, Spirits, Beers. A shop with no shelves keeps the simple one-level layout.
      </p>

      <div className="mt-3 space-y-2">
        {roots.length === 0 && (
          <p className="rounded-(--radius-md) border border-dashed border-line2 p-3 text-center text-[11px] text-faint">
            No sections yet. Add your first aisle.
          </p>
        )}
        {roots.map((c, i) => {
          const children = childCategories(data.categories, c.id);
          return (
            <div key={c.id} className="rounded-(--radius-md) border border-edge">
              <div className="flex items-center gap-2 p-3">
                {renaming === c.id ? (
                  <>
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      className={cn(inputCls, "mt-0 flex-1 py-1.5 text-sm")}
                      autoFocus
                    />
                    <Button
                      size="sm"
                      onClick={async () => {
                        const ok = await act("categoryRename", { categoryId: c.id, name: draft });
                        if (ok) setRenaming(null);
                      }}
                    >
                      Save
                    </Button>
                    <button onClick={() => setRenaming(null)} className="tap text-quiet">
                      <X className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 text-sm font-bold">{c.name}</span>
                    <span className="text-[11px] font-bold text-quiet">
                      {productsIn(c.id)} items{children.length > 0 ? ` · ${children.length} shelves` : ""}
                    </span>
                    <button
                      onClick={() => act("categoryMove", { categoryId: c.id, direction: "up" })}
                      disabled={i === 0}
                      className="tap text-quiet transition hover:text-body disabled:opacity-30"
                      aria-label={`Move ${c.name} up`}
                    >
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => act("categoryMove", { categoryId: c.id, direction: "down" })}
                      disabled={i === roots.length - 1}
                      className="tap text-quiet transition hover:text-body disabled:opacity-30"
                      aria-label={`Move ${c.name} down`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => renameRow(c.id, c.name)}
                      className="tap text-quiet transition hover:text-body"
                      aria-label={`Rename ${c.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => act("categoryDelete", { categoryId: c.id })}
                      className="tap text-quiet transition hover:text-rose-500"
                      aria-label={`Delete ${c.name}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>

              {children.length > 0 && (
                <div className="space-y-1 border-t border-edge/70 px-3 py-2">
                  {children.map((child, ci) => (
                    <div key={child.id} className="flex items-center gap-2 pl-4">
                      <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-faint" />
                      {renaming === child.id ? (
                        <>
                          <input
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            className={cn(inputCls, "mt-0 flex-1 py-1 text-sm")}
                            autoFocus
                          />
                          <Button
                            size="sm"
                            onClick={async () => {
                              const ok = await act("categoryRename", { categoryId: child.id, name: draft });
                              if (ok) setRenaming(null);
                            }}
                          >
                            Save
                          </Button>
                          <button onClick={() => setRenaming(null)} className="tap text-quiet">
                            <X className="h-4 w-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="flex-1 text-sm">{child.name}</span>
                          <span className="text-[11px] font-bold text-quiet">
                            {data.products.filter((p) => p.categoryId === child.id).length} items
                          </span>
                          <button
                            onClick={() => act("categoryMove", { categoryId: child.id, direction: "up" })}
                            disabled={ci === 0}
                            className="tap text-quiet transition hover:text-body disabled:opacity-30"
                            aria-label={`Move ${child.name} up`}
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => act("categoryMove", { categoryId: child.id, direction: "down" })}
                            disabled={ci === children.length - 1}
                            className="tap text-quiet transition hover:text-body disabled:opacity-30"
                            aria-label={`Move ${child.name} down`}
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => renameRow(child.id, child.name)}
                            className="tap text-quiet transition hover:text-body"
                            aria-label={`Rename ${child.name}`}
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            onClick={() => act("categoryDelete", { categoryId: child.id })}
                            className="tap text-quiet transition hover:text-rose-500"
                            aria-label={`Delete ${child.name}`}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {renaming !== c.id && (
                <div className="border-t border-edge/70 px-3 py-2">
                  {subFor === c.id ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const ok = await act("categoryAdd", { name: subDraft, parentId: c.id });
                        if (ok) {
                          setSubDraft("");
                          setSubFor(null);
                        }
                      }}
                      className="flex gap-2 pl-4"
                    >
                      <input
                        value={subDraft}
                        onChange={(e) => setSubDraft(e.target.value)}
                        placeholder={`Shelf inside ${c.name}`}
                        className={cn(inputCls, "mt-0 flex-1 py-1.5 text-sm")}
                        autoFocus
                      />
                      <Button type="submit" size="sm" disabled={subDraft.trim().length < 2}>
                        Add
                      </Button>
                      <button type="button" onClick={() => setSubFor(null)} className="tap text-quiet">
                        <X className="h-4 w-4" />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSubFor(c.id);
                        setSubDraft("");
                      }}
                      className="tap flex items-center gap-1 pl-4 text-[11px] font-extrabold text-quiet transition hover:text-body"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add shelf inside {c.name}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await act("categoryAdd", { name });
          if (ok) setName("");
        }}
        className="mt-3 flex gap-2"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New aisle name"
          className={cn(inputCls, "mt-0 flex-1")}
        />
        <Button type="submit" disabled={name.trim().length < 2}>
          <Plus className="h-4 w-4" /> Add aisle
        </Button>
      </form>
      <p className="mt-2 text-[11px] text-faint">
        Deleting a section keeps its items. They move to &ldquo;no section&rdquo; rather than
        disappearing. Deleting an aisle also removes its shelves.
      </p>
    </Card>
  );
}
