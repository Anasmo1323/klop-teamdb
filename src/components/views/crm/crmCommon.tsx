import { useEffect, useState, useMemo, useRef, type FormEvent, type ReactNode } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import {
  MoreHorizontal,
  ChevronRight,
  Check,
  Trash2,
  Filter,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EmptyState,
  ReportActions,
  SectionHeader,
  StatCard,
  StatusBadge,
  useCrmAccess,
} from "./CrmShell";

export const formatCode = (prefix: "PL" | "PO" | "IN", rawCode?: string) => {
  if (!rawCode) return "—";
  const cleanCode = rawCode.replace(/^(PL-|PO-|IN-)/i, "");
  return `${prefix}-${cleanCode}`;
};

export const chartTooltip = {
  contentStyle: {
    borderRadius: 12,
    border: "1px solid #E2E8F0",
    boxShadow: "0 4px 12px rgba(15,31,61,0.08)",
    fontSize: 12,
    color: "#334155",
    background: "#FFFFFF",
  },
};

export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div style={{ color: "var(--text-body)", minHeight: "100%" }}>
      <div className="px-8 pb-10">{children}</div>
    </div>
  );
}

// Stage pill with dot — replaces plain StatusBadge for pipeline stages
export const stagePillMap: Record<string, string> = {
  "Cold": "badge badge-cold",
  "Prospecting": "badge badge-prospecting",
  "Qualification": "badge badge-qualification",
  "Proposal": "badge badge-proposal",
  "Closed Won": "badge badge-closed-won",
  "Closed Lost": "badge badge-closed-lost",
};

export function StagePill({ stage }: { stage: string }) {
  const cls = stagePillMap[stage] ?? "badge badge-neutral";
  return (
    <span className={cls}>
      <span className="badge-dot" />
      {stage}
    </span>
  );
}

export function ProductLineDivider({
  productLine,
  colSpan = 10,
  count,
  totalAmount,
  currency = "",
}: {
  productLine: string;
  colSpan?: number;
  count?: number;
  totalAmount?: string;
  currency?: string;
}) {
  const badgeColors: Record<string, { bg: string; text: string; border: string; accent: string; rowBg: string }> = {
    "KLS Martin": { bg: "#dbeafe", text: "#1e40af", border: "#93c5fd", accent: "#2563eb", rowBg: "#f0f7ff" },
    "Diagon": { bg: "#d1fae5", text: "#065f46", border: "#6ee7b7", accent: "#059669", rowBg: "#f0fdf4" },
    "OperaMed": { bg: "#fef3c7", text: "#92400e", border: "#fcd34d", accent: "#d97706", rowBg: "#fffbeb" },
    "General": { bg: "#e2e8f0", text: "#334155", border: "#cbd5e1", accent: "#64748b", rowBg: "#f8fafc" },
  };

  const theme = badgeColors[productLine] ?? { bg: "#e2e8f0", text: "#334155", border: "#cbd5e1", accent: "#64748b", rowBg: "#f8fafc" };

  return (
    <tr
      className="ct-group-divider-row"
      style={{
        background: theme.rowBg,
        boxShadow: "inset 0 1px 0 rgba(0,0,0,0.04), inset 0 -1px 0 rgba(0,0,0,0.06)",
      }}
    >
      <td
        colSpan={colSpan}
        style={{
          padding: "10px 16px",
          borderTop: `2px solid ${theme.border}`,
          borderBottom: `1.5px solid ${theme.border}`,
          borderLeft: `4px solid ${theme.accent}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "4px 12px",
                borderRadius: "6px",
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.03em",
                textTransform: "uppercase",
                background: theme.bg,
                color: theme.text,
                border: `1px solid ${theme.border}`,
                boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
              }}
            >
              <span style={{ fontSize: "14px" }}>🏷️</span> {productLine}
            </span>
            {count !== undefined && (
              <span style={{ fontSize: "12px", color: "var(--text-muted, #475569)", fontWeight: 600 }}>
                {count} {count === 1 ? "record" : "records"}
              </span>
            )}
          </div>
          {totalAmount && (
            <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-heading, #0f172a)" }}>
              Subtotal: <span style={{ color: theme.accent, marginLeft: 4 }}>{totalAmount}</span>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}

export function ChartCard({
  title,
  subtitle,
  children,
  className = "",
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={className}
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-md)",
        boxShadow: "var(--shadow-card)",
        padding: "20px",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: "var(--text-heading)", margin: 0 }}>{title}</h2>
          <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 3 }}>{subtitle}</p>
        </div>
        <button className="crm-more" aria-label={`More options for ${title}`}>
          <MoreHorizontal size={18} />
        </button>
      </div>
      {children}
    </section>
  );
}

export const toLocalISO = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export function useTableSort<T>(data: T[], initialSort: { key: string, direction: 'asc' | 'desc' } | null = null) {
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(initialSort);

  const sortedData = useMemo(() => {
    let sortableItems = [...data];
    if (sortConfig !== null) {
      sortableItems.sort((a, b) => {
        let aVal = (a as any)[sortConfig.key];
        let bVal = (b as any)[sortConfig.key];

        if (aVal == null) aVal = "";
        if (bVal == null) bVal = "";

        if (typeof aVal === 'string') aVal = aVal.toLowerCase();
        if (typeof bVal === 'string') bVal = bVal.toLowerCase();

        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return sortableItems;
  }, [data, sortConfig]);

  const requestSort = (key: string) => {
    let direction: 'asc' | 'desc' | null = 'asc';
    if (sortConfig && sortConfig.key === key) {
      if (sortConfig.direction === 'asc') direction = 'desc';
      else direction = null; // reset
    }
    setSortConfig(direction ? { key, direction } : null);
  };

  return { sortedData, sortConfig, requestSort };
}

export function useTablePagination<T extends { id?: string }>(data: T[], pageSize = 20) {
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  useEffect(() => {
    const checkHighlight = (id: string) => {
      const idx = data.findIndex((r) => r.id === id);
      if (idx !== -1) {
        const page = Math.floor(idx / pageSize) + 1;
        setCurrentPage(page);
      }
    };
    const hl = sessionStorage.getItem("highlightRow");
    if (hl) {
      checkHighlight(hl);
    }
    const handler = (e: any) => {
      if (e.detail) checkHighlight(e.detail);
    };
    window.addEventListener("highlight-row", handler as EventListener);
    return () => window.removeEventListener("highlight-row", handler as EventListener);
  }, [data, pageSize]);

  const pagedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [data, currentPage, pageSize]);

  return {
    currentPage,
    setCurrentPage,
    totalPages,
    totalItems: data.length,
    pageSize,
    pagedData,
  };
}

export function TablePagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize = 20,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
}) {
  if (totalItems === 0) return null;
  const start = (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);

  const pageNumbers: (number | string)[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pageNumbers.push(i);
  } else {
    pageNumbers.push(1);
    if (currentPage > 3) pageNumbers.push("...");
    const startPage = Math.max(2, currentPage - 1);
    const endPage = Math.min(totalPages - 1, currentPage + 1);
    for (let i = startPage; i <= endPage; i++) pageNumbers.push(i);
    if (currentPage < totalPages - 2) pageNumbers.push("...");
    pageNumbers.push(totalPages);
  }

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "10px 16px",
        borderTop: "1px solid var(--border)",
        background: "var(--surface)",
        fontSize: "12px",
        color: "var(--text-muted)",
        flexWrap: "wrap",
        gap: "8px",
      }}
    >
      <div>
        Showing <span style={{ fontWeight: 600, color: "var(--text-heading)" }}>{start}</span> to{" "}
        <span style={{ fontWeight: 600, color: "var(--text-heading)" }}>{end}</span> of{" "}
        <span style={{ fontWeight: 600, color: "var(--text-heading)" }}>{totalItems}</span> rows
      </div>
      {totalPages > 1 && (
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <button
            type="button"
            className="btn-secondary"
            style={{
              padding: "4px 10px",
              fontSize: "12px",
              height: "28px",
              cursor: currentPage <= 1 ? "not-allowed" : "pointer",
              opacity: currentPage <= 1 ? 0.4 : 1,
            }}
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
          >
            Previous
          </button>
          {pageNumbers.map((item, idx) =>
            item === "..." ? (
              <span key={`el-${idx}`} style={{ padding: "0 4px", color: "var(--text-muted)" }}>
                ...
              </span>
            ) : (
              <button
                key={`page-${item}`}
                type="button"
                style={{
                  minWidth: "28px",
                  height: "28px",
                  padding: "0 6px",
                  fontSize: "12px",
                  fontWeight: currentPage === item ? 700 : 500,
                  borderRadius: "var(--radius-sm)",
                  border: currentPage === item ? "1px solid var(--primary)" : "1px solid var(--border)",
                  background: currentPage === item ? "var(--primary)" : "var(--surface)",
                  color: currentPage === item ? "#ffffff" : "var(--text-body)",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
                onClick={() => onPageChange(item as number)}
              >
                {item}
              </button>
            )
          )}
          <button
            type="button"
            className="btn-secondary"
            style={{
              padding: "4px 10px",
              fontSize: "12px",
              height: "28px",
              cursor: currentPage >= totalPages ? "not-allowed" : "pointer",
              opacity: currentPage >= totalPages ? 0.4 : 1,
            }}
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

export function SortableHeader({ label, sortKey, sortConfig, requestSort, className }: { label: string, sortKey?: string, sortConfig: any, requestSort: any, className?: string }) {
  if (!sortKey) return <th className={className}>{label}</th>;

  const isActive = sortConfig?.key === sortKey;
  return (
    <th
      onClick={() => requestSort(sortKey)}
      className={`cursor-pointer select-none hover:bg-slate-50 transition-colors ${className || ''}`}
      style={{ whiteSpace: 'nowrap' }}
    >
      <div className="flex items-center gap-1">
        {label}
        <span className="inline-flex flex-col text-[8px] leading-[0.5] opacity-40 ml-1">
          <span className={isActive && sortConfig.direction === 'asc' ? 'text-blue-600 opacity-100 font-bold text-[10px]' : ''}>▲</span>
          <span className={isActive && sortConfig.direction === 'desc' ? 'text-blue-600 opacity-100 font-bold text-[10px]' : ''}>▼</span>
        </span>
      </div>
    </th>
  );
}

export function DataTable({
  children,
  onDoubleClick,
  editing,
  loading,
  pagination,
}: {
  children: ReactNode;
  onDoubleClick?: () => void;
  editing?: boolean;
  loading?: boolean;
  pagination?: ReactNode;
}) {
  return (
    <div className={`ct-table-wrap relative ${editing ? " ct-editing" : ""}`} onDoubleClick={onDoubleClick}>
      {editing && (
        <div className="ct-edit-banner">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
          Edit mode — double-click any cell to edit. Hit Save changes when done.
        </div>
      )}
      {loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/50 backdrop-blur-[1px] min-h-[150px]">
          <svg className="animate-spin h-8 w-8 text-[#2563eb]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </div>
      )}
      <div className="ct-table-container">
        <table className="ct-table">{children}</table>
      </div>
      {pagination}
    </div>
  );
}

export type AddField = {
  name: string;
  label: string;
  type?: "text" | "number" | "date";
  required?: boolean;
  placeholder?: string;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  options?: string[];
};

export function AddRecordPanel({
  title,
  description,
  fields,
  values,
  onChange,
  onSubmit,
  onCancel,
}: {
  title: string;
  description?: string;
  fields: AddField[];
  values: Record<string, string>;
  onChange: (name: string, value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <section style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", boxShadow: "var(--shadow-card)", padding: "20px", marginBottom: 16 }}>
      <div className="crm-card-heading">
        <div>
          <h2 className="crm-card-title">{title}</h2>
          {description && <p className="crm-card-subtitle">{description}</p>}
        </div>
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
      <form style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 16, marginTop: 16 }} onSubmit={submit}>
        {fields.map((field) => (
          <label key={field.name} style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, fontWeight: 500, color: "var(--text-body)" }}>
            <span>
              {field.label}
              {field.required ? " *" : ""}
            </span>
            {field.options ? (
              <select
                style={{ height: 34, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", padding: "0 10px", fontSize: 13, background: "var(--surface)", width: "100%" }}
                value={values[field.name] ?? ""}
                required={field.required}
                onChange={(event) => onChange(field.name, event.target.value)}
              >
                {field.options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : field.type === "date" ? (
              <DatePicker
                selected={values[field.name] ? new Date(`${values[field.name]}T00:00:00`) : null}
                onChange={(date: Date | null) => {
                  if (date) {
                    const y = date.getFullYear();
                    const m = String(date.getMonth() + 1).padStart(2, "0");
                    const d = String(date.getDate()).padStart(2, "0");
                    onChange(field.name, `${y}-${m}-${d}`);
                  } else {
                    onChange(field.name, "");
                  }
                }}
                dateFormat="dd/MM/yyyy"
                placeholderText="dd/mm/yyyy"
                showMonthDropdown
                showYearDropdown
                dropdownMode="select"
                portalId="root"
                customInput={
                  <Input
                    style={{ height: 34, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", padding: "0 10px", fontSize: 13, outline: "none", width: "100%", background: "var(--surface)" }}
                    required={field.required}
                  />
                }
              />
            ) : (
              <Input
                style={{ height: 34, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", padding: "0 10px", fontSize: 13, outline: "none", width: "100%", background: "var(--surface)" }}
                type={field.type ?? "text"}
                value={values[field.name] ?? ""}
                placeholder={field.placeholder}
                required={field.required}
                min={field.min}
                max={field.max}
                step={field.step ?? (field.type === "number" ? "any" : undefined)}
                onChange={(event) => onChange(field.name, event.target.value)}
              />
            )}
          </label>
        ))}
        <div style={{ gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: 12, marginTop: 8 }}>
          <Button type="submit" className="btn-blue">
            Add record
          </Button>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            The new record will be appended and remain in edit mode until you
            save.
          </span>
        </div>
      </form>
    </section>
  );
}

export function createRecordId(prefix: string, rows: Array<{ id: string }>) {
  let index = rows.length + 1;
  let id = `${prefix}-${String(index).padStart(3, "0")}`;
  while (rows.some((row) => row.id === id)) {
    index += 1;
    id = `${prefix}-${String(index).padStart(3, "0")}`;
  }
  return id;
}

export function EditableInput({
  value,
  type = "text",
  min,
  max,
  step,
  onChange,
}: {
  value: string | number;
  type?: "text" | "number" | "date";
  min?: string | number;
  max?: string | number;
  step?: string | number;
  onChange: (value: string) => void;
}) {
  if (type === "date") {
    const dateObj = typeof value === "string" && value ? new Date(`${value}T00:00:00`) : null;
    const isValid = dateObj && !isNaN(dateObj.getTime());

    return (
      <DatePicker
        selected={isValid ? dateObj : null}
        onChange={(date: Date | null) => {
          if (date) {
            const y = date.getFullYear();
            const m = String(date.getMonth() + 1).padStart(2, "0");
            const d = String(date.getDate()).padStart(2, "0");
            onChange(`${y}-${m}-${d}`);
          } else {
            onChange("");
          }
        }}
        dateFormat="dd/MM/yyyy"
        placeholderText="dd/mm/yyyy"
        showMonthDropdown
        showYearDropdown
        dropdownMode="select"
        portalId="root"
        customInput={
          <Input
            style={{ height: 34, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", padding: "0 10px", fontSize: 13, outline: "none", width: "100%", background: "var(--surface)" }}
          />
        }
      />
    );
  }

  return (
    <Input
      style={{ height: 34, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", padding: "0 10px", fontSize: 13, outline: "none", width: "100%", background: "var(--surface)" }}
      type={type}
      value={value}
      min={min}
      max={max}
      step={step ?? (type === "number" ? "any" : undefined)}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function ReportToolbar({
  title,
  headers,
  rows,
  fileName,
  editing,
  onEdit,
  onSave,
  onReset,
  saved,
}: {
  title: string;
  headers: string[];
  rows: Array<Array<unknown>>;
  fileName: string;
  editing?: boolean;
  onEdit?: () => void;
  onSave?: () => void;
  onReset?: () => void;
  saved?: boolean;
}) {
  return (
    <ReportActions
      title={title}
      headers={headers}
      rows={rows}
      fileName={fileName}
      editing={editing}
      onEdit={onEdit}
      onSave={onSave}
      onReset={onReset}
      saved={saved}
    />
  );
}

export function AdminBadge() {
  const { role } = useCrmAccess();
  if (role !== "admin") return null;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        fontSize: 11,
        fontWeight: 700,
        background: "var(--primary-light)",
        color: "var(--primary-text)",
        border: "1px solid rgba(37,99,235,0.2)",
        borderRadius: "var(--radius-pill)",
        padding: "3px 8px",
      }}
    >
      <ShieldCheck size={12} /> Admin controls
    </span>
  );
}

export function AdminDeleteButton({ onDelete }: { onDelete: () => void }) {
  const { role } = useCrmAccess();
  if (role !== "admin") return null;
  return (
    <button
      className="btn-danger"
      aria-label="Delete row"
      style={{ padding: "5px 8px", fontSize: 12 }}
      onClick={() => onDelete()}
    >
      <Trash2 size={13} />
    </button>
  );
}

export function RouteTableHeader({
  title,
  description,
  search,
  setSearch,
  filter,
  setFilter,
  filterOptions,
  action,
}: {
  title: string;
  description?: string;
  search: string;
  setSearch: (value: string) => void;
  filter: string;
  setFilter: (value: string) => void;
  filterOptions: string[];
  action?: ReactNode;
}) {
  return (
    <SectionHeader
      title={title}
      description={description}
      action={
        action ?? (
          <div className="flex items-center gap-2">
            <div style={{ display: "flex", alignItems: "center", gap: 8, height: 36, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: "0 10px" }}>
              <Search size={15} />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search..."
              />
            </div>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger style={{ height: 36, minWidth: 140, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13 }}>
                <Filter size={14} />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {filterOptions.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )
      }
    />
  );
}
