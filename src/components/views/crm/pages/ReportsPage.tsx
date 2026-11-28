import React, { useState, useMemo } from "react";
import {
  FileSpreadsheet,
  Download,
  CheckSquare,
  Square,
  Filter,
  Calendar,
  Printer,
  BookOpen,
  Layers,
  Sparkles,
  TrendingUp,
  Receipt,
  ShoppingCart,
  Target,
  FileSignature,
  Users,
} from "lucide-react";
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
import { PageFrame } from "../crmCommon";
import { useFirebaseRows } from "@/hooks/useFirebaseRows";
import {
  deals,
  targets,
  upaContracts,
  team,
  invoicesEGP,
  type DealRow,
  type PurchaseOrderRow,
  type InvoiceRow,
  type TargetRow,
  type UpaContractRow,
  type TeamRow,
} from "@/data/crm";
import {
  buildExecutiveReport,
  downloadBlob,
  type ReportCoverMetadata,
  type ReportPart,
} from "@/lib/report-generator";

type ModuleKey = "pipelines" | "orders" | "invoices" | "targets" | "upa" | "team";
type CurrencyKey = "EUR" | "USD" | "EGP";

export function ReportsPage() {
  // ─── 1. Connect to All Firestore CRM Collections ─────────────
  const pipelineEUR = useFirebaseRows<DealRow>("medsales-forecast", deals);
  const pipelineUSD = useFirebaseRows<DealRow>("medsales-forecast-usd", []);
  const pipelineEGP = useFirebaseRows<DealRow>("medsales-forecast-egp", []);

  const poEUR = useFirebaseRows<PurchaseOrderRow>("medsales-purchase-orders", []);
  const poUSD = useFirebaseRows<PurchaseOrderRow>("medsales-purchase-orders-usd", []);
  const poEGP = useFirebaseRows<PurchaseOrderRow>("medsales-purchase-orders-egp", []);

  const invEUR = useFirebaseRows<InvoiceRow>("medsales-invoices", []);
  const invUSD = useFirebaseRows<InvoiceRow>("medsales-invoices-usd", []);
  const invEGP = useFirebaseRows<InvoiceRow>("medsales-invoices-egp", invoicesEGP);

  const targetsStore = useFirebaseRows<TargetRow>("medsales-targets", targets);
  const upaStore = useFirebaseRows<UpaContractRow>("upa-contracts", upaContracts);
  const teamStore = useFirebaseRows<TeamRow>("medsales-team", team);

  // ─── 2. State: Selection & Customization ──────────────────────
  const [selectedModules, setSelectedModules] = useState<Record<ModuleKey, boolean>>({
    pipelines: true,
    orders: true,
    invoices: true,
    targets: true,
    upa: true,
    team: false,
  });

  const [selectedCurrencies, setSelectedCurrencies] = useState<Record<CurrencyKey, boolean>>({
    EUR: true,
    USD: true,
    EGP: true,
  });

  const [productLineFilter, setProductLineFilter] = useState<string>("ALL");
  const [dateFilterType, setDateFilterType] = useState<"ALL" | "THIS_YEAR" | "CUSTOM">("ALL");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Cover page metadata
  const [metadata, setMetadata] = useState<ReportCoverMetadata>({
    title: "",
    organization: "",
    subtitle: "",
    author: "",
    address: "",
    date: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  // Extract all unique product line options across data (excluding 'Other')
  const productLineOptions = useMemo(() => {
    const lines = new Set<string>();
    [
      ...pipelineEUR.rows,
      ...pipelineUSD.rows,
      ...pipelineEGP.rows,
      ...poEUR.rows,
      ...poUSD.rows,
      ...poEGP.rows,
      ...invEUR.rows,
      ...invUSD.rows,
      ...invEGP.rows,
      ...targetsStore.rows,
    ].forEach((r: any) => {
      const line = r.productLine || r.product || r.supplier;
      if (line && line !== "Other") lines.add(line);
    });
    lines.add("KLS Martin");
    return Array.from(lines).sort();
  }, [
    pipelineEUR.rows,
    pipelineUSD.rows,
    pipelineEGP.rows,
    poEUR.rows,
    poUSD.rows,
    poEGP.rows,
    invEUR.rows,
    invUSD.rows,
    invEGP.rows,
    targetsStore.rows,
  ]);

  // ─── 3. Quick Presets ─────────────────────────────────────────
  const applyPreset = (preset: string) => {
    switch (preset) {
      case "OVERALL":
        setSelectedModules({ pipelines: true, orders: true, invoices: true, targets: true, upa: true, team: true });
        setSelectedCurrencies({ EUR: true, USD: true, EGP: true });
        setProductLineFilter("ALL");
        setMetadata((prev) => ({
          ...prev,
          title: "Executive Master Business & Operations Report",
          subtitle: "Complete Overview: Pipelines, Orders, Invoices, Targets & UPA Contracts",
        }));
        toast.info("Applied 'Overall Master Report' preset");
        break;

      case "PIPELINE":
        setSelectedModules({ pipelines: true, orders: false, invoices: false, targets: false, upa: false, team: false });
        setSelectedCurrencies({ EUR: true, USD: true, EGP: true });
        setMetadata((prev) => ({
          ...prev,
          title: "Executive Pipeline & Forecast Report",
          subtitle: "Active Opportunities, Deal Stages & Forecast Margins Across All Currencies",
        }));
        toast.info("Applied 'Pipeline Only' preset");
        break;

      case "INVOICES":
        setSelectedModules({ pipelines: false, orders: false, invoices: true, targets: false, upa: false, team: false });
        setSelectedCurrencies({ EUR: true, USD: true, EGP: true });
        setMetadata((prev) => ({
          ...prev,
          title: "Executive Invoices & Collections Report",
          subtitle: "Billing Status, Downpayments, Outstanding Overdue Analysis & Collections",
        }));
        toast.info("Applied 'Invoices Only' preset");
        break;

      case "ORDERS":
        setSelectedModules({ pipelines: false, orders: true, invoices: false, targets: false, upa: false, team: false });
        setSelectedCurrencies({ EUR: true, USD: true, EGP: true });
        setMetadata((prev) => ({
          ...prev,
          title: "Executive Purchase Orders Report",
          subtitle: "Approved Orders, Supplier Deliveries & Logistics Tracking",
        }));
        toast.info("Applied 'Purchase Orders Only' preset");
        break;

      case "USD_ONLY":
        setSelectedModules({ pipelines: true, orders: true, invoices: true, targets: false, upa: false, team: false });
        setSelectedCurrencies({ EUR: false, USD: true, EGP: false });
        setMetadata((prev) => ({
          ...prev,
          title: "USD Operations & Revenue Report",
          subtitle: "Consolidated Pipeline Deals, Orders, and Invoices Denominated in USD ($)",
        }));
        toast.info("Applied 'USD Only' preset");
        break;

      case "EUR_ONLY":
        setSelectedModules({ pipelines: true, orders: true, invoices: true, targets: false, upa: true, team: false });
        setSelectedCurrencies({ EUR: true, USD: false, EGP: false });
        setMetadata((prev) => ({
          ...prev,
          title: "EUR Operations & Revenue Report",
          subtitle: "Consolidated Pipeline Deals, Orders, Invoices, and UPA Contracts Denominated in EUR (€)",
        }));
        toast.info("Applied 'EUR Only' preset");
        break;

      case "EGP_ONLY":
        setSelectedModules({ pipelines: true, orders: true, invoices: true, targets: false, upa: false, team: false });
        setSelectedCurrencies({ EUR: false, USD: false, EGP: true });
        setMetadata((prev) => ({
          ...prev,
          title: "EGP Local Market & Invoices Report",
          subtitle: "Invoices, Purchase Orders, and Pipeline Deals Denominated in Egyptian Pounds (EGP)",
        }));
        toast.info("Applied 'EGP Only' preset");
        break;

      case "TARGETS":
        setSelectedModules({ pipelines: false, orders: false, invoices: false, targets: true, upa: true, team: true });
        setSelectedCurrencies({ EUR: true, USD: true, EGP: true });
        setMetadata((prev) => ({
          ...prev,
          title: "Sales Rep Performance & Quota Attainment Report",
          subtitle: "Annual Targets, Territory Performance, and Rep Quotas",
        }));
        toast.info("Applied 'Targets & Team' preset");
        break;
    }
  };

  // ─── 4. Filter Helper ─────────────────────────────────────────
  const filterRows = <T extends Record<string, any>>(
    rows: T[],
    dateField?: string
  ): T[] => {
    return rows.filter((row) => {
      // Product Line filter (resolve KLS Martin for pipeline if missing)
      const rLine =
        row.productLine && row.productLine !== "Other"
          ? row.productLine
          : row.product && row.product !== "Other"
            ? row.product
            : row.supplier || "KLS Martin";

      if (productLineFilter !== "ALL" && rLine !== productLineFilter) {
        return false;
      }
      // Date filter
      if (dateField && row[dateField]) {
        const rowDate = String(row[dateField]).slice(0, 10);
        if (dateFilterType === "THIS_YEAR") {
          const currentYear = new Date().getFullYear().toString();
          if (!rowDate.startsWith(currentYear)) return false;
        } else if (dateFilterType === "CUSTOM") {
          if (startDate && rowDate < startDate) return false;
          if (endDate && rowDate > endDate) return false;
        }
      }
      return true;
    });
  };

  // ─── 5. Dynamic Report Parts Builder ─────────────────────────
  const generatedParts = useMemo<ReportPart[]>(() => {
    const parts: ReportPart[] = [];

    // --- PIPELINES (Product Line merged, 'Other' eliminated) ---
    if (selectedModules.pipelines) {
      if (selectedCurrencies.USD) {
        const rows = filterRows(pipelineUSD.rows, "closeDate").map((r) => ({
          ...r,
          productLine: r.productLine && r.productLine !== "Other" ? r.productLine : (r.product || "KLS Martin"),
        }));
        parts.push({
          id: "pipe-usd",
          title: "Pipeline Forecast - USD ($)",
          category: "pipeline",
          currency: "USD",
          amountKey: "amount",
          productLineDividerKey: "productLine",
          columns: [
            { header: "REF", key: "code", width: 14, alignment: "center" },
            { header: "Client", key: "client", width: 26 },
            { header: "Product Line", key: "productLine", width: 20 },
            { header: "Stage", key: "stage", width: 16, alignment: "center" },
            { header: "Amount", key: "amount", width: 18, isCurrency: true },
            { header: "Margin", key: "margin", width: 14, isPercentage: true },
            { header: "Close Date", key: "closeDate", width: 14, isDate: true },
            { header: "Next Action", key: "nextAction", width: 24 },
          ],
          rows,
        });
      }
      if (selectedCurrencies.EUR) {
        const rows = filterRows(pipelineEUR.rows, "closeDate").map((r) => ({
          ...r,
          productLine: r.productLine && r.productLine !== "Other" ? r.productLine : (r.product || "KLS Martin"),
        }));
        parts.push({
          id: "pipe-eur",
          title: "Pipeline Forecast - EUR (€)",
          category: "pipeline",
          currency: "EUR",
          amountKey: "amount",
          productLineDividerKey: "productLine",
          columns: [
            { header: "REF", key: "code", width: 14, alignment: "center" },
            { header: "Client", key: "client", width: 35 },
            { header: "Product Line", key: "productLine", width: 20 },
            { header: "Stage", key: "stage", width: 16, alignment: "center" },
            { header: "Amount", key: "amount", width: 18, isCurrency: true },
            { header: "Margin", key: "margin", width: 14, isPercentage: true },
            { header: "Close Date", key: "closeDate", width: 14, isDate: true },
            { header: "Next Action", key: "nextAction", width: 24 },
          ],
          rows,
        });
      }
      if (selectedCurrencies.EGP) {
        const rows = filterRows(pipelineEGP.rows, "closeDate").map((r) => ({
          ...r,
          productLine: r.productLine && r.productLine !== "Other" ? r.productLine : (r.product || "KLS Martin"),
        }));
        parts.push({
          id: "pipe-egp",
          title: "Pipeline Forecast - EGP",
          category: "pipeline",
          currency: "EGP",
          amountKey: "amount",
          productLineDividerKey: "productLine",
          columns: [
            { header: "REF", key: "code", width: 14, alignment: "center" },
            { header: "Client", key: "client", width: 26 },
            { header: "Product Line", key: "productLine", width: 20 },
            { header: "Stage", key: "stage", width: 16, alignment: "center" },
            { header: "Amount", key: "amount", width: 18, isCurrency: true },
            { header: "Margin", key: "margin", width: 14, isPercentage: true },
            { header: "Close Date", key: "closeDate", width: 14, isDate: true },
            { header: "Next Action", key: "nextAction", width: 24 },
          ],
          rows,
        });
      }
    }

    // --- PURCHASE ORDERS ---
    if (selectedModules.orders) {
      if (selectedCurrencies.USD) {
        const rows = filterRows(poUSD.rows, "orderDate").map((r) => ({
          ...r,
          productLine: r.productLine && r.productLine !== "Other" ? r.productLine : "General",
        }));
        parts.push({
          id: "po-usd",
          title: "Purchase Orders - USD ($)",
          category: "orders",
          currency: "USD",
          amountKey: "amount",
          productLineDividerKey: "productLine",
          columns: [
            { header: "REF", key: "code", width: 14, alignment: "center" },
            { header: "PO Number", key: "poNumber", width: 16, alignment: "center" },
            { header: "Product Line", key: "productLine", width: 18 },
            { header: "Client", key: "client", width: 26 },
            { header: "Amount", key: "amount", width: 18, isCurrency: true },
            { header: "Status", key: "status", width: 16, alignment: "center" },
            { header: "Order Date", key: "orderDate", width: 14, isDate: true },
            { header: "Delivery Date", key: "deliveryDate", width: 14, isDate: true },
            { header: "Follow-up", key: "followUp", width: 24 },
          ],
          rows,
        });
      }
      if (selectedCurrencies.EUR) {
        const rows = filterRows(poEUR.rows, "orderDate").map((r) => ({
          ...r,
          productLine: r.productLine && r.productLine !== "Other" ? r.productLine : "General",
        }));
        parts.push({
          id: "po-eur",
          title: "Purchase Orders - EUR (€)",
          category: "orders",
          currency: "EUR",
          amountKey: "amount",
          productLineDividerKey: "productLine",
          columns: [
            { header: "REF", key: "code", width: 14, alignment: "center" },
            { header: "PO Number", key: "poNumber", width: 16, alignment: "center" },
            { header: "Product Line", key: "productLine", width: 18 },
            { header: "Client", key: "client", width: 26 },
            { header: "Amount", key: "amount", width: 18, isCurrency: true },
            { header: "Status", key: "status", width: 16, alignment: "center" },
            { header: "Order Date", key: "orderDate", width: 14, isDate: true },
            { header: "Delivery Date", key: "deliveryDate", width: 14, isDate: true },
            { header: "Follow-up", key: "followUp", width: 24 },
          ],
          rows,
        });
      }
      if (selectedCurrencies.EGP) {
        const rows = filterRows(poEGP.rows, "orderDate").map((r) => ({
          ...r,
          productLine: r.productLine && r.productLine !== "Other" ? r.productLine : "General",
        }));
        parts.push({
          id: "po-egp",
          title: "Purchase Orders - EGP",
          category: "orders",
          currency: "EGP",
          amountKey: "amount",
          productLineDividerKey: "productLine",
          columns: [
            { header: "REF", key: "code", width: 14, alignment: "center" },
            { header: "PO Number", key: "poNumber", width: 16, alignment: "center" },
            { header: "Product Line", key: "productLine", width: 18 },
            { header: "Client", key: "client", width: 26 },
            { header: "Amount", key: "amount", width: 18, isCurrency: true },
            { header: "Status", key: "status", width: 16, alignment: "center" },
            { header: "Order Date", key: "orderDate", width: 14, isDate: true },
            { header: "Delivery Date", key: "deliveryDate", width: 14, isDate: true },
            { header: "Follow-up", key: "followUp", width: 24 },
          ],
          rows,
        });
      }
    }

    // --- INVOICES ---
    if (selectedModules.invoices) {
      if (selectedCurrencies.EGP) {
        const rows = filterRows(invEGP.rows, "issueDate").map((r) => ({
          ...r,
          productLine: r.productLine && r.productLine !== "Other" ? r.productLine : "Diagon",
        }));
        parts.push({
          id: "inv-egp",
          title: "Invoices & Collections - EGP",
          category: "invoices",
          currency: "EGP",
          amountKey: "amount",
          productLineDividerKey: "productLine",
          columns: [
            { header: "REF", key: "code", width: 14, alignment: "center" },
            { header: "Invoice Number", key: "invoiceNumber", width: 18, alignment: "center" },
            { header: "Product Line", key: "productLine", width: 18 },
            { header: "Client", key: "client", width: 26 },
            { header: "Amount", key: "amount", width: 18, isCurrency: true },
            { header: "Down payment", key: "downPayment", width: 16, isCurrency: true },
            { header: "Status", key: "invoiceStatus", width: 15, alignment: "center" },
            { header: "Issue Date", key: "issueDate", width: 14, isDate: true },
            { header: "Due Date", key: "dueDate", width: 14, isDate: true },
            { header: "Overdue (Days)", key: "daysOverdue", width: 14, alignment: "center" },
            { header: "Follow-up", key: "followUp", width: 22 },
          ],
          rows,
        });
      }
      if (selectedCurrencies.USD) {
        const rows = filterRows(invUSD.rows, "issueDate").map((r) => ({
          ...r,
          productLine: r.productLine && r.productLine !== "Other" ? r.productLine : "General",
        }));
        parts.push({
          id: "inv-usd",
          title: "Invoices & Collections - USD ($)",
          category: "invoices",
          currency: "USD",
          amountKey: "amount",
          productLineDividerKey: "productLine",
          columns: [
            { header: "REF", key: "code", width: 14, alignment: "center" },
            { header: "Invoice Number", key: "invoiceNumber", width: 18, alignment: "center" },
            { header: "Product Line", key: "productLine", width: 18 },
            { header: "Client", key: "client", width: 26 },
            { header: "Amount", key: "amount", width: 18, isCurrency: true },
            { header: "Down payment", key: "downPayment", width: 16, isCurrency: true },
            { header: "Status", key: "invoiceStatus", width: 15, alignment: "center" },
            { header: "Issue Date", key: "issueDate", width: 14, isDate: true },
            { header: "Due Date", key: "dueDate", width: 14, isDate: true },
            { header: "Overdue (Days)", key: "daysOverdue", width: 14, alignment: "center" },
            { header: "Follow-up", key: "followUp", width: 22 },
          ],
          rows,
        });
      }
      if (selectedCurrencies.EUR) {
        const rows = filterRows(invEUR.rows, "issueDate").map((r) => ({
          ...r,
          productLine: r.productLine && r.productLine !== "Other" ? r.productLine : "General",
        }));
        parts.push({
          id: "inv-eur",
          title: "Invoices & Collections - EUR (€)",
          category: "invoices",
          currency: "EUR",
          amountKey: "amount",
          productLineDividerKey: "productLine",
          columns: [
            { header: "REF", key: "code", width: 14, alignment: "center" },
            { header: "Invoice Number", key: "invoiceNumber", width: 18, alignment: "center" },
            { header: "Product Line", key: "productLine", width: 18 },
            { header: "Client", key: "client", width: 26 },
            { header: "Amount", key: "amount", width: 18, isCurrency: true },
            { header: "Down payment", key: "downPayment", width: 16, isCurrency: true },
            { header: "Status", key: "invoiceStatus", width: 15, alignment: "center" },
            { header: "Issue Date", key: "issueDate", width: 14, isDate: true },
            { header: "Due Date", key: "dueDate", width: 14, isDate: true },
            { header: "Overdue (Days)", key: "daysOverdue", width: 14, alignment: "center" },
            { header: "Follow-up", key: "followUp", width: 22 },
          ],
          rows,
        });
      }
    }

    // --- TARGETS ---
    if (selectedModules.targets) {
      const rows = filterRows(targetsStore.rows);
      parts.push({
        id: "targets",
        title: "Sales Rep Targets & Attainment",
        category: "targets",
        currency: "EUR",
        amountKey: "target",
        productLineDividerKey: "productLine",
        columns: [
          { header: "Sales Rep", key: "rep", width: 20 },
          { header: "Region", key: "region", width: 18 },
          { header: "Product Line", key: "productLine", width: 18 },
          { header: "Focus Area", key: "focus", width: 24 },
          { header: "Annual Target", key: "target", width: 18, isCurrency: true },
          { header: "Achieved", key: "achieved", width: 18, isCurrency: true },
          { header: "Status", key: "status", width: 16, alignment: "center" },
        ],
        rows,
      });
    }

    // --- UPA CONTRACTS ---
    if (selectedModules.upa && selectedCurrencies.EUR) {
      const rows = filterRows(upaStore.rows);
      parts.push({
        id: "upa",
        title: "UPA Public Tenders & Contracts (EUR)",
        category: "upa",
        currency: "EUR",
        amountKey: "contractValue",
        columns: [
          { header: "Contract ID", key: "id", width: 16, alignment: "center" },
          { header: "Customer Name", key: "customerName", width: 26 },
          { header: "Supplier", key: "supplier", width: 20 },
          { header: "Contract Value", key: "contractValue", width: 20, isCurrency: true },
          { header: "Commission (%)", key: "commissionPct", width: 16, isPercentage: true },
          { header: "Commission (EUR)", key: "commissionValue", width: 20, isCurrency: true },
          { header: "Status", key: "status", width: 22, alignment: "center" },
          { header: "Collection Period", key: "expectedCollectionPeriod", width: 22 },
        ],
        rows,
      });
    }

    // --- SALES TEAM ---
    if (selectedModules.team) {
      const rows = filterRows(teamStore.rows);
      parts.push({
        id: "team",
        title: "Sales Team & Territory Roster",
        category: "team",
        currency: "EUR",
        amountKey: "quota",
        columns: [
          { header: "Team Member", key: "name", width: 22 },
          { header: "Role", key: "role", width: 18 },
          { header: "Territory", key: "territory", width: 20 },
          { header: "Assigned Quota", key: "quota", width: 18, isCurrency: true },
          { header: "Achieved", key: "achieved", width: 18, isCurrency: true },
          { header: "Email", key: "email", width: 26 },
        ],
        rows,
      });
    }

    return parts;
  }, [
    selectedModules,
    selectedCurrencies,
    productLineFilter,
    dateFilterType,
    startDate,
    endDate,
    pipelineEUR.rows,
    pipelineUSD.rows,
    pipelineEGP.rows,
    poEUR.rows,
    poUSD.rows,
    poEGP.rows,
    invEUR.rows,
    invUSD.rows,
    invEGP.rows,
    targetsStore.rows,
    upaStore.rows,
    teamStore.rows,
  ]);

  // Aggregate metrics across generated parts
  const reportStats = useMemo(() => {
    let totalRecords = 0;
    let sumEUR = 0;
    let sumUSD = 0;
    let sumEGP = 0;

    generatedParts.forEach((part) => {
      totalRecords += part.rows.length;
      if (part.amountKey) {
        const sum = part.rows.reduce((acc, r) => acc + (Number(r[part.amountKey!]) || 0), 0);
        if (part.currency === "EUR") sumEUR += sum;
        else if (part.currency === "USD") sumUSD += sum;
        else if (part.currency === "EGP") sumEGP += sum;
      }
    });

    const totalSheets = 2 + generatedParts.length * 2;

    return { totalRecords, sumEUR, sumUSD, sumEGP, totalSheets };
  }, [generatedParts]);

  // ─── 6. Action: Generate & Export ─────────────────────────────
  const handleExport = async () => {
    if (generatedParts.length === 0) {
      toast.error("Please select at least one module and currency to generate a report.");
      return;
    }

    setIsExporting(true);
    const toastId = toast.loading("Compiling Executive Report booklet...");

    try {
      const blob = await buildExecutiveReport(metadata, generatedParts);
      const safeTitle = (metadata.title || "Executive_Report")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/(^_|_$)/g, "");
      const fileName = `${safeTitle}_${new Date().toISOString().slice(0, 10)}.xlsx`;

      downloadBlob(blob, fileName);
      toast.success("Executive Report successfully generated and downloaded!", { id: toastId });
    } catch (e: any) {
      console.error("Export error:", e);
      toast.error(`Export failed: ${e.message}`, { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <PageFrame>
      <div className="space-y-6 pt-4 pb-12">
        {/* Header Section (Top-right duplicate button removed) */}
        <div className="border-b border-slate-200 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white shadow-sm" style={{ background: "var(--primary)" }}>
              <FileSpreadsheet size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reports Studio</h1>
              <p className="text-sm text-slate-500">
                Customizable executive reporting formatted strictly to the official corporate Excel template.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Presets Bar */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2.5">
            <Sparkles size={14} className="text-amber-500" />
            Quick Report Presets
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applyPreset("OVERALL")}
              className="px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 transition-colors shadow-2xs"
            >
              🌟 Overall Master Report
            </button>
            <button
              type="button"
              onClick={() => applyPreset("PIPELINE")}
              className="px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 transition-colors shadow-2xs"
            >
              💼 All Pipelines
            </button>
            <button
              type="button"
              onClick={() => applyPreset("INVOICES")}
              className="px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 transition-colors shadow-2xs"
            >
              🧾 Invoices & Collections
            </button>
            <button
              type="button"
              onClick={() => applyPreset("ORDERS")}
              className="px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 transition-colors shadow-2xs"
            >
              📦 Purchase Orders
            </button>
            <button
              type="button"
              onClick={() => applyPreset("USD_ONLY")}
              className="px-3 py-1.5 text-xs font-semibold rounded-md border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 transition-colors shadow-2xs"
            >
              💵 USD Master ($)
            </button>
            <button
              type="button"
              onClick={() => applyPreset("EUR_ONLY")}
              className="px-3 py-1.5 text-xs font-semibold rounded-md border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-900 transition-colors shadow-2xs"
            >
              💶 EUR Master (€)
            </button>
            <button
              type="button"
              onClick={() => applyPreset("EGP_ONLY")}
              className="px-3 py-1.5 text-xs font-semibold rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 transition-colors shadow-2xs"
            >
              🇪🇬 EGP Master (EGP)
            </button>
            <button
              type="button"
              onClick={() => applyPreset("TARGETS")}
              className="px-3 py-1.5 text-xs font-semibold rounded-md border border-purple-300 bg-purple-50 hover:bg-purple-100 text-purple-900 transition-colors shadow-2xs"
            >
              🎯 Targets & Team
            </button>
          </div>
        </div>

        {/* Main Grid: Customizer on Left, Live Preview on Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT: Customizer Panel (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            {/* 1. Modules & Scope */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-3">
                <Layers size={18} className="text-blue-600" />
                1. Select Report Modules
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { key: "pipelines", label: "Pipeline Deals", icon: TrendingUp },
                  { key: "orders", label: "Purchase Orders", icon: ShoppingCart },
                  { key: "invoices", label: "Invoices", icon: Receipt },
                  { key: "targets", label: "Targets & Quota", icon: Target },
                  { key: "upa", label: "UPA Contracts", icon: FileSignature },
                  { key: "team", label: "Sales Team", icon: Users },
                ].map(({ key, label, icon: Icon }) => {
                  const mKey = key as ModuleKey;
                  const active = selectedModules[mKey];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setSelectedModules((prev) => ({
                          ...prev,
                          [mKey]: !prev[mKey],
                        }))
                      }
                      className={`flex items-center gap-2.5 p-3 rounded-lg border text-left text-sm font-medium transition-all ${active
                          ? "border-blue-600 bg-blue-50/60 text-blue-900 shadow-xs"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                      {active ? (
                        <CheckSquare size={16} className="text-blue-600 shrink-0" />
                      ) : (
                        <Square size={16} className="text-slate-400 shrink-0" />
                      )}
                      <Icon size={16} className={active ? "text-blue-600" : "text-slate-400"} />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Currencies & Filtering */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Filter size={18} className="text-blue-600" />
                2. Currencies & Filters
              </h2>

              {/* Currency selection pills */}
              <div>
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-2">
                  Currencies Included
                </label>
                <div className="flex gap-2">
                  {(["EUR", "USD", "EGP"] as CurrencyKey[]).map((curr) => {
                    const active = selectedCurrencies[curr];
                    return (
                      <button
                        key={curr}
                        type="button"
                        onClick={() =>
                          setSelectedCurrencies((prev) => ({
                            ...prev,
                            [curr]: !prev[curr],
                          }))
                        }
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-semibold transition-all ${active
                            ? "border-primary bg-primary text-white shadow-xs"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                      >
                        {active ? <CheckSquare size={14} /> : <Square size={14} />}
                        {curr}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Product Line Filter */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1.5">
                    Product Line Filter
                  </label>
                  <Select value={productLineFilter} onValueChange={setProductLineFilter}>
                    <SelectTrigger className="w-full h-10 bg-white">
                      <SelectValue placeholder="All Product Lines" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Product Lines (Full Scope)</SelectItem>
                      {productLineOptions.map((line) => (
                        <SelectItem key={line} value={line}>
                          {line}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1.5">
                    Date Filter Scope
                  </label>
                  <Select
                    value={dateFilterType}
                    onValueChange={(val: any) => setDateFilterType(val)}
                  >
                    <SelectTrigger className="w-full h-10 bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Time (No Date Filter)</SelectItem>
                      <SelectItem value="THIS_YEAR">Current Year ({new Date().getFullYear()})</SelectItem>
                      <SelectItem value="CUSTOM">Custom Date Range</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Custom Date Inputs if CUSTOM */}
              {dateFilterType === "CUSTOM" && (
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="text-xs font-medium text-slate-500 mb-1 block">From Date</label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500 mb-1 block">To Date</label>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 3. Cover Page & Metadata Settings */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <BookOpen size={18} className="text-blue-600" />
                3. Cover Page & Booklet Information
              </h2>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Report Title (Cover Banner)
                  </label>
                  <Input
                    value={metadata.title}
                    onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
                    placeholder="e.g. Executive Business & Financial Report"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Organization / Company
                    </label>
                    <Input
                      value={metadata.organization}
                      onChange={(e) => setMetadata({ ...metadata, organization: e.target.value })}
                      placeholder="e.g. Egyptian Drug Authority - UPA"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Prepared By (Author)
                    </label>
                    <Input
                      value={metadata.author}
                      onChange={(e) => setMetadata({ ...metadata, author: e.target.value })}
                      placeholder="e.g. Anas Mohamed"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Subtitle / Subject
                  </label>
                  <Input
                    value={metadata.subtitle}
                    onChange={(e) => setMetadata({ ...metadata, subtitle: e.target.value })}
                    placeholder="e.g. Practice No. 51 - Medical Supplies for Neurosurgery"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Report Date
                    </label>
                    <Input
                      type="date"
                      value={metadata.date}
                      onChange={(e) => setMetadata({ ...metadata, date: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Office / Address
                    </label>
                    <Input
                      value={metadata.address || ""}
                      onChange={(e) => setMetadata({ ...metadata, address: e.target.value })}
                      placeholder="e.g. Government District, New Administrative Capital"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Cover Notes / Disclaimers
                  </label>
                  <textarea
                    rows={2}
                    value={metadata.notes || ""}
                    onChange={(e) => setMetadata({ ...metadata, notes: e.target.value })}
                    placeholder="Optional notes printed inside the Cover details box..."
                    className="w-full text-sm rounded-md border border-slate-200 p-2 focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Live Booklet Preview & Summary (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            {/* KPI Summary Card */}
            <div className="bg-slate-900 text-white rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Booklet Output Summary
                </span>
                <span className="text-xs bg-blue-500/20 text-blue-300 font-semibold px-2 py-0.5 rounded-full border border-blue-500/30">
                  {reportStats.totalSheets} Total Worksheets
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-slate-400">Total Sections</div>
                  <div className="text-2xl font-bold">{generatedParts.length} Parts</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Total Records</div>
                  <div className="text-2xl font-bold">{reportStats.totalRecords} Rows</div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 space-y-1.5 text-xs">
                <div className="flex justify-between items-center text-slate-300">
                  <span>Total Value (USD):</span>
                  <span className="font-bold text-emerald-400">
                    ${reportStats.sumUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-300">
                  <span>Total Value (EUR):</span>
                  <span className="font-bold text-blue-400">
                    €{reportStats.sumEUR.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-300">
                  <span>Total Value (EGP):</span>
                  <span className="font-bold text-amber-400">
                    {reportStats.sumEGP.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP
                  </span>
                </div>
              </div>

              <Button
                className="w-full btn-primary flex items-center justify-center gap-2 py-3 text-sm font-bold shadow-md mt-2"
                onClick={handleExport}
                disabled={isExporting || generatedParts.length === 0}
              >
                <Download size={18} />
                {isExporting ? "Compiling Workbook..." : "Generate & Download (.xlsx)"}
              </Button>
            </div>

            {/* Generated Worksheets Structure */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center justify-between">
                <span>Workbook Sheet Structure</span>
                <span className="text-xs text-slate-500 font-normal">A4 Landscape</span>
              </h3>

              <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                {/* Fixed Cover Sheet */}
                <div className="flex items-center gap-2.5 p-2.5 rounded-lg border border-amber-200 bg-amber-50/60 text-xs font-semibold text-amber-900">
                  <span className="w-5 h-5 rounded bg-amber-200 text-amber-900 flex items-center justify-center text-[10px] font-bold">
                    1
                  </span>
                  <span className="flex-1">cover (Executive Title & Metadata Page)</span>
                  <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">Cover</span>
                </div>

                {/* Fixed TOC Sheet */}
                <div className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800">
                  <span className="w-5 h-5 rounded bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold">
                    2
                  </span>
                  <span className="flex-1">Table Of Content (Dynamic TOC)</span>
                  <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">TOC</span>
                </div>

                {/* Parts listing */}
                {generatedParts.map((part, idx) => (
                  <React.Fragment key={part.id}>
                    {/* Section divider */}
                    <div className="flex items-center gap-2.5 p-2 rounded border border-dashed border-slate-300 bg-slate-50/80 text-[11px] text-slate-600 pl-4">
                      <span className="text-slate-400 font-bold">§{idx + 1}</span>
                      <span className="font-medium">Sections {idx + 1} (Divider Page)</span>
                    </div>

                    {/* Part data sheet */}
                    <div className="flex items-center gap-2.5 p-2.5 rounded-lg border border-blue-200 bg-blue-50/40 text-xs text-slate-900 pl-4">
                      <span className="w-5 h-5 rounded bg-blue-600 text-white flex items-center justify-center text-[10px] font-bold">
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold truncate">{part.title}</div>
                        <div className="text-[10px] text-slate-500">
                          {part.rows.length} rows • {part.columns.length} columns
                        </div>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-100 px-2 py-0.5 rounded shrink-0">
                        {part.currency || "Data"}
                      </span>
                    </div>
                  </React.Fragment>
                ))}

                {generatedParts.length === 0 && (
                  <div className="text-center py-8 text-xs text-slate-400">
                    No parts selected. Toggle modules or currencies above.
                  </div>
                )}
              </div>
            </div>

            {/* Print Note Card */}
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-amber-950">
                <Printer size={15} />
                Ready for Paper Printing
              </div>
              <p className="text-amber-800 leading-relaxed">
                Every worksheet has its <strong>Print Area strictly bounded</strong> to the active table in <strong>A4 Landscape</strong> layout with exact print margins, header logos, and autofitted column widths. When printed or exported to PDF, no extra empty columns or rows outside the table will be printed.
              </p>
            </div>
          </div>
        </div>
      </div>
    </PageFrame>
  );
}
