import { useState, useMemo, type FormEvent, type ReactNode } from "react";
import { MoreHorizontal, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatCard, StatusBadge, SectionHeader, useCrmAccess } from "../CrmShell";
import { useFirebaseRows as useEditableRows } from "@/hooks/useFirebaseRows";
import { team, type TeamRow } from "@/data/crm";
import {
  PageFrame,
  RouteTableHeader,
  ReportToolbar,
  AddRecordPanel,
  DataTable,
  SortableHeader,
  TablePagination,
  EditableInput,
  AdminBadge,
  AdminDeleteButton,
  createRecordId,
  useTableSort,
  useTablePagination,
} from "../crmCommon";
export function SalesTeamPage() {
  const { role: teamRole } = useCrmAccess();
  const isAdmin = teamRole === "admin";
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({
    rep: "",
    region: "",
    focus: "",
    email: "",
    phone: "",
    status: "active",
  });
  const store = useEditableRows("medsales-team", team);
  const rows = store.rows.filter((row) =>
    ((row.rep || "") + (row.focus || "")).toLowerCase().includes(search.toLowerCase()),
  );
  const exportRows = store.rows.map((row) => [
    row.id,
    row.rep,
    row.region,
    row.email ?? "",
    row.phone ?? "",
    row.status,
    row.focus,
  ]);
  const addRecord = () => {
    if (!draft.rep.trim() || !draft.region.trim() || !draft.focus.trim()) {
      toast.error(
        "Enter the rep, region, and focus before adding the sales-team member.",
      );
      return;
    }
    store.addRow({
      id: createRecordId("REP", store.rows),
      rep: draft.rep.trim(),
      region: draft.region.trim(),
      email: draft.email.trim() || undefined,
      phone: draft.phone.trim() || undefined,
      status: draft.status as TeamRow["status"],
      focus: draft.focus.trim(),
    });
    setDraft({
      rep: "",
      region: "",
      focus: "",
      email: "",
      phone: "",
      status: "active",
    });
    setAdding(false);
    toast.success("Sales-team member added. Save changes to keep it.");
  };
  const { sortedData, sortConfig, requestSort } = useTableSort(rows);
  const pagination = useTablePagination(sortedData, 20);
  return (
    <PageFrame>
      <SectionHeader
        title="Sales team"
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <div style={{ display: "flex", alignItems: "center", gap: 8, height: 36, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: "0 10px" }}>
              <Search size={15} />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search team..."
              />
            </div>
            <Button
              className="btn-secondary"
              onClick={() => setAdding(true)}
            >
              + Add team member
            </Button>
            <ReportToolbar
              title="Sales team"
              headers={[
                "Rep ID",
                "Sales Rep",
                "Region",
                "Email",
                "Phone",
                "Status",
                "Focus area",
              ]}
              rows={exportRows}
              fileName="medsales-team"
              editing={store.editing}
              onEdit={() => store.setEditing(true)}
              onSave={store.save}
              onReset={store.reset}
              saved={store.saved}
            />
          </div>
        }
      />
      {adding && (
        <AddRecordPanel
          title="Add sales-team member"
          fields={[
            { name: "rep", label: "Sales rep", required: true },
            { name: "region", label: "Region", required: true },
            { name: "focus", label: "Focus area", required: true },
            { name: "email", label: "Email", type: "text" },
            { name: "phone", label: "Phone", type: "text" },
            { name: "status", label: "Status", options: ["active", "setup"] },
          ]}
          values={draft}
          onChange={(name, value) =>
            setDraft((current) => ({ ...current, [name]: value }))
          }
          onSubmit={addRecord}
          onCancel={() => setAdding(false)}
        />
      )}
      <section style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", boxShadow: "var(--shadow-card)", overflow: "hidden" }}>
        <div style={{ padding: "10px 16px 8px", display: "flex", alignItems: "center", gap: 8, borderBottom: "1px solid var(--border)" }}><AdminBadge /></div>
        <DataTable editing={store.editing} loading={store.loading} pagination={<TablePagination {...pagination} onPageChange={pagination.setCurrentPage} />}>
          <thead>
            <tr>
              <SortableHeader label="Rep" sortKey="rep" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Region" sortKey="region" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Focus area" sortKey="focus" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Contact" sortKey="contact" sortConfig={sortConfig} requestSort={requestSort} />
              <SortableHeader label="Status" sortKey="status" sortConfig={sortConfig} requestSort={requestSort} />
              <th />
            </tr>
          </thead>
          <tbody>
            {pagination.pagedData.map((row) => {
              const originalIndex = store.rows.findIndex(
                (item) => item.id === row.id,
              );
              return (
                <tr key={row.id} id={`row-${row.id}`}>
                  <td onDoubleClick={isAdmin ? () => store.startEditingCell(`${row.id}-1`) : undefined}>
                    <div className="flex items-center gap-3">
                      <div className="crm-table-avatar">
                        {row.rep
                          .split(" ")
                          .map((part) => part[0])
                          .join("")
                          .slice(0, 2)}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, color: "var(--text-heading)", fontSize: 14 }}>
                          {store.editingCell === `${row.id}-${1}` ? (
                            <EditableInput
                              value={row.rep}
                              onChange={(value) =>
                                store.updateRow(originalIndex, { rep: value })
                              }
                            />
                          ) : (
                            row.rep
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>
                          {row.id}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td onDoubleClick={isAdmin ? () => store.startEditingCell(`${row.id}-2`) : undefined}>
                    {store.editingCell === `${row.id}-${2}` ? (
                      <EditableInput
                        value={row.region}
                        onChange={(value) =>
                          store.updateRow(originalIndex, { region: value })
                        }
                      />
                    ) : (
                      row.region
                    )}
                  </td>
                  <td onDoubleClick={isAdmin ? () => store.startEditingCell(`${row.id}-3`) : undefined}>
                    {store.editingCell === `${row.id}-${3}` ? (
                      <EditableInput
                        value={row.focus}
                        onChange={(value) =>
                          store.updateRow(originalIndex, { focus: value })
                        }
                      />
                    ) : (
                      row.focus
                    )}
                  </td>
                  <td onDoubleClick={isAdmin ? () => store.startEditingCell(`${row.id}-4`) : undefined}>
                    {store.editingCell === `${row.id}-${4}` ? (
                      <div className="grid gap-1">
                        <EditableInput
                          value={row.email ?? ""}
                          onChange={(value) =>
                            store.updateRow(originalIndex, { email: value })
                          }
                        />
                        <EditableInput
                          value={row.phone ?? ""}
                          onChange={(value) =>
                            store.updateRow(originalIndex, { phone: value })
                          }
                        />
                      </div>
                    ) : (
                      <>
                        <div>{row.email ?? "—"}</div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>
                          {row.phone ?? "—"}
                        </div>
                      </>
                    )}
                  </td>
                  <td onDoubleClick={isAdmin ? () => store.startEditingCell(`${row.id}-5`) : undefined}>
                    {store.editingCell === `${row.id}-${5}` ? (
                      <Select
                        value={row.status}
                        onValueChange={(value) =>
                          store.updateRow(originalIndex, {
                            status: value as TeamRow["status"],
                          })
                        }
                      >
                        <SelectTrigger style={{ height: 32, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontSize: 13, background: "var(--surface)" }}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["active", "setup"].map((value) => (
                            <SelectItem key={value} value={value}>
                              {value}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <StatusBadge status={row.status} />
                    )}
                  </td>
                  <td>
                    <AdminDeleteButton
                      onDelete={() => store.deleteRow(originalIndex)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      </section>
    </PageFrame>
  );
}

