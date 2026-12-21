
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileText, RefreshCw, ShieldCheck, Upload, Wallet, CheckCircle2 } from "lucide-react";
import { api } from "../../lib/api";
import { documentExpiryLabel, documentLifecycleLabel, validateEmployeeDocument } from "./documentPolicy";
import { formatPayrollPeriod, validatePayrollDraft } from "./payrollPolicy";

type Row = Record<string, unknown>;
type Tab = "documents" | "payroll";

function rowsOf(data: unknown): Row[] {
  if (Array.isArray(data)) return data as Row[];
  if (data && typeof data === "object") {
    const value = data as { items?: unknown; data?: unknown; results?: unknown };
    for (const key of ["items", "data", "results"] as const) if (Array.isArray(value[key])) return value[key] as Row[];
  }
  return [];
}
function value(row: Row, ...keys: string[]): string {
  for (const key of keys) if (row[key] !== undefined && row[key] !== null && row[key] !== "") return String(row[key]);
  return "—";
}
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function DocumentsPayrollPage({ initialTab = "documents" }: { initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [employeeId, setEmployeeId] = useState("");
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentError, setDocumentError] = useState("");
  const [templateDraft, setTemplateDraft] = useState({ code: "", title: "", version: "1", content: "", retentionDays: "365", requiresSignature: false });
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [documentDueAt, setDocumentDueAt] = useState("");
  const [draft, setDraft] = useState({
    employeeId: "", year: String(new Date().getFullYear()), month: String(new Date().getMonth() + 1),
    monthlyBasic: "", paidDays: "26", payableDays: "26", currency: "INR", reference: "",
  });
  const [periodFilter, setPeriodFilter] = useState(String(new Date().getFullYear()));
  const [taxDraft, setTaxDraft] = useState({ employeeId: "", name: "Statutory deductions", code: "STATUTORY_DEDUCTION", componentName: "Statutory deduction", amount: "", effectiveFrom: new Date().toISOString().slice(0, 10) });
  const [structureDraft, setStructureDraft] = useState({
    employeeId: "", name: "Standard salary structure", monthlyBasic: "",
    currency: "INR", effectiveFrom: new Date().toISOString().slice(0, 10),
  });
  const client = useQueryClient();

  const employeesQuery = useQuery({
    queryKey: ["documents-payroll-employees", tab],
    queryFn: async () => rowsOf((await api.get(tab === "payroll" ? "/payroll/employees" : "/employees")).data),
    enabled: tab === "documents" || tab === "payroll",
  });
  const documentsQuery = useQuery({
    queryKey: ["employee-document-lifecycle", employeeId],
    queryFn: async () => rowsOf((await api.get(`/employees/${encodeURIComponent(employeeId)}/documents`)).data),
    enabled: tab === "documents" && Boolean(employeeId),
  });
  const templatesQuery = useQuery({
    queryKey: ["document-templates"],
    queryFn: async () => rowsOf((await api.get("/document-templates")).data),
    enabled: tab === "documents",
  });
  const assignmentsQuery = useQuery({
    queryKey: ["document-assignments", employeeId],
    queryFn: async () => rowsOf((await api.get("/document-assignments", { params: { page: 1, pageSize: 100 } })).data)
      .filter((row) => !employeeId || String(row.employeeId) === employeeId),
    enabled: tab === "documents",
  });
  const payrollQuery = useQuery({
    queryKey: ["documents-payroll-records", periodFilter],
    queryFn: async () => rowsOf((await api.get("/payroll", { params: { year: periodFilter ? Number(periodFilter) : undefined, page: 1, pageSize: 100 } })).data),
    enabled: tab === "payroll",
  });
  const salaryStructuresQuery = useQuery({
    queryKey: ["payroll-salary-structures", structureDraft.employeeId],
    queryFn: async () => rowsOf((await api.get("/payroll/salary-structures", {
      params: { employeeId: structureDraft.employeeId },
    })).data),
    enabled: tab === "payroll" && Boolean(structureDraft.employeeId),
  });

  const taxConfigurationsQuery = useQuery({
    queryKey: ["payroll-tax-configurations", taxDraft.employeeId],
    queryFn: async () => {
      const employee = (employeesQuery.data ?? []).find((row) => String(row.id ?? "") === taxDraft.employeeId);
      const branchId = String(employee?.branchId ?? "");
      if (!branchId) return [];
      return rowsOf((await api.get("/payroll/tax-configurations", { params: { branchId } })).data);
    },
    enabled: tab === "payroll" && Boolean(taxDraft.employeeId),
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      const error = validateEmployeeDocument(documentFile);
      if (error) throw new Error(error);
      if (!employeeId) throw new Error("Select an employee.");
      const body = new FormData();
      body.append("file", documentFile as File);
      return api.post(`/employees/${encodeURIComponent(employeeId)}/documents`, body);
    },
    onSuccess: async () => {
      setDocumentFile(null);
      setDocumentError("");
      await client.invalidateQueries({ queryKey: ["employee-document-lifecycle", employeeId] });
    },
    onError: (error) => setDocumentError(error instanceof Error ? error.message : "Document upload failed."),
  });
  const downloadMutation = useMutation({
    mutationFn: async (id: string) => ({ id, response: await api.get(`/documents/${encodeURIComponent(id)}`, { responseType: "blob" }) }),
    onSuccess: ({ id, response }) => downloadBlob(response.data as Blob, `employee-document-${id}`),
  });
  const createTemplateMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        code: templateDraft.code.trim().toUpperCase(), title: templateDraft.title.trim(),
        version: Number(templateDraft.version), content: templateDraft.content,
        retentionDays: Number(templateDraft.retentionDays), requiresSignature: templateDraft.requiresSignature,
      };
      if (!payload.code || !payload.title || !payload.content.trim() || !Number.isInteger(payload.version) || payload.version < 1 ||
          !Number.isInteger(payload.retentionDays) || payload.retentionDays < 1 || payload.retentionDays > 36500) {
        throw new Error("Enter a code, title, content, positive version and retention period (up to 36,500 days).");
      }
      return api.post("/document-templates", payload);
    },
    onSuccess: async () => {
      setTemplateDraft({ code: "", title: "", version: "1", content: "", retentionDays: "365", requiresSignature: false });
      await client.invalidateQueries({ queryKey: ["document-templates"] });
    },
  });
  const deactivateTemplateMutation = useMutation({
    mutationFn: async (templateId: string) => api.post(`/document-templates/${encodeURIComponent(templateId)}/deactivate`, {}),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ["document-templates"] }); },
  });
  const assignDocumentMutation = useMutation({
    mutationFn: async () => {
      if (!employeeId || !selectedTemplateId) throw new Error("Select an employee and document template.");
      return api.post(`/employees/${encodeURIComponent(employeeId)}/document-assignments`, {
        templateId: selectedTemplateId, dueAt: documentDueAt ? new Date(documentDueAt).toISOString() : null,
      });
    },
    onSuccess: async () => {
      setSelectedTemplateId(""); setDocumentDueAt("");
      await client.invalidateQueries({ queryKey: ["document-assignments"] });
    },
  });
  const retentionMutation = useMutation({
    mutationFn: async () => api.post("/documents/retention/execute", {}),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["document-assignments"] });
    },
  });
  const createPayrollMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        employeeId: draft.employeeId, year: Number(draft.year), month: Number(draft.month),
        monthlyBasic: Number(draft.monthlyBasic), paidDays: Number(draft.paidDays),
        payableDays: Number(draft.payableDays), currency: draft.currency.trim().toUpperCase(),
        reference: draft.reference.trim(), components: [],
      };
      const error = validatePayrollDraft(payload);
      if (error) throw new Error(error);
      return api.post("/payroll/calculate", payload);
    },
    onSuccess: async () => {
      setDraft((current) => ({ ...current, employeeId: "", monthlyBasic: "", reference: "" }));
      await client.invalidateQueries({ queryKey: ["documents-payroll-records"] });
    },
  });
  const payslipDownloadMutation = useMutation({
    mutationFn: async (id: string) => ({ id, response: await api.get(`/payroll/${encodeURIComponent(id)}/payslip.pdf`, { responseType: "blob" }) }),
    onSuccess: ({ id, response }) => downloadBlob(response.data as Blob, `payslip-${id}.pdf`),
  });
  const publishMutation = useMutation({
    mutationFn: async (id: string) => api.post(`/payroll/${encodeURIComponent(id)}/publish`, {}),
    onSuccess: () => client.invalidateQueries({ queryKey: ["documents-payroll-records"] }),
  });
  const createSalaryStructureMutation = useMutation({
    mutationFn: async () => {
      const employee = (employeesQuery.data ?? []).find((row) => String(row.id ?? "") === structureDraft.employeeId);
      const branchId = String(employee?.branchId ?? "");
      if (!branchId) throw new Error("The selected employee does not expose a branch. Refresh the employee directory.");
      const monthlyBasic = Number(structureDraft.monthlyBasic);
      if (!structureDraft.name.trim() || !Number.isFinite(monthlyBasic) || monthlyBasic < 0) {
        throw new Error("Enter a valid structure name and non-negative monthly basic pay.");
      }
      return api.post("/payroll/salary-structures", {
        branchId, employeeId: structureDraft.employeeId, name: structureDraft.name.trim(),
        monthlyBasic, currency: structureDraft.currency.trim().toUpperCase(),
        effectiveFrom: structureDraft.effectiveFrom, effectiveTo: null, components: [],
      });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["payroll-salary-structures", structureDraft.employeeId] });
    },
  });
  const createTaxConfigurationMutation = useMutation({
    mutationFn: async () => {
      const employee = (employeesQuery.data ?? []).find((row) => String(row.id ?? "") === taxDraft.employeeId);
      const branchId = String(employee?.branchId ?? "");
      const amount = Number(taxDraft.amount);
      if (!branchId) throw new Error("Select an employee with a branch.");
      if (!taxDraft.name.trim() || !taxDraft.code.trim() || !taxDraft.componentName.trim() || !taxDraft.amount.trim() || !Number.isFinite(amount) || amount < 0) {
        throw new Error("Enter a valid configuration name, component code, component name and non-negative amount.");
      }
      return api.post("/payroll/tax-configurations", {
        branchId, name: taxDraft.name.trim(), effectiveFrom: taxDraft.effectiveFrom, effectiveTo: null,
        components: [{ code: taxDraft.code.trim().toUpperCase(), name: taxDraft.componentName.trim(),
          kind: "Deduction", method: "Fixed", value: amount, isStatutory: true, isTaxable: false }],
      });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["payroll-tax-configurations", taxDraft.employeeId] });
    },
  });
  const deactivateTaxConfigurationMutation = useMutation({
    mutationFn: async (id: string) => api.post(`/payroll/tax-configurations/${encodeURIComponent(id)}/deactivate`, {}),
    onSuccess: () => client.invalidateQueries({ queryKey: ["payroll-tax-configurations", taxDraft.employeeId] }),
  });

  const deactivateSalaryStructureMutation = useMutation({
    mutationFn: async (id: string) => api.post(`/payroll/salary-structures/${encodeURIComponent(id)}/deactivate`, {}),
    onSuccess: () => client.invalidateQueries({ queryKey: ["payroll-salary-structures", structureDraft.employeeId] }),
  });

  const calculation = createPayrollMutation.data?.data as Record<string, unknown> | undefined;

  const payrollRows = useMemo(() => (payrollQuery.data ?? []).filter((row) => {
    const year = String(row.year ?? "");
    return !periodFilter.trim() || year.includes(periodFilter.trim());
  }), [payrollQuery.data, periodFilter]);

  return <section className="module-workspace">
    <div className="module-heading">
      <div><div className="module-kicker"><ShieldCheck size={13}/> PEOPLE OPERATIONS</div><h1>Documents & payroll<span>.</span></h1><p>Manage employee records and payroll entries within the capabilities exposed by the current backend.</p></div>
      <button className="module-refresh" onClick={() => { client.invalidateQueries({ queryKey: ["employee-document-lifecycle"] }); client.invalidateQueries({ queryKey: ["documents-payroll-records"] }); }}><RefreshCw size={14}/> Refresh</button>
    </div>
    <div className="attendance-tabs">
      <button className={tab === "documents" ? "selected" : ""} onClick={() => setTab("documents")}><FileText size={14}/> Employee documents</button>
      <button className={tab === "payroll" ? "selected" : ""} onClick={() => setTab("payroll")}><Wallet size={14}/> Payroll periods</button>
    </div>

    {tab === "documents" && <div className="hr-panel">
      <div className="hr-panel-heading"><div><h2>Employee document register</h2><p>Upload files and manage versioned policy assignments, employee acknowledgements and retention schedules.</p></div></div>
      <label>Employee
        <select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>
          <option value="">Select an employee</option>
          {(employeesQuery.data ?? []).map((employee, index) => <option key={String(employee.id ?? index)} value={String(employee.id ?? "")}>{value(employee, "fullName", "displayName", "employeeCode")} · {value(employee, "employeeCode")}</option>)}
        </select>
      </label>
      {employeesQuery.isError && <p className="module-form-error">Employee directory could not be loaded. Verify HR permission.</p>}
      <div className="hr-form-grid" style={{ marginTop: 14 }}>
        <label className="hr-wide">Document file (PDF, PNG or JPEG; maximum 25 MB)
          <input type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" onChange={(event) => { setDocumentFile(event.target.files?.[0] ?? null); setDocumentError(""); }}/>
        </label>
        <div className="hr-form-actions"><button type="button" className="module-create" disabled={!employeeId || !documentFile || uploadMutation.isPending} onClick={() => uploadMutation.mutate()}><Upload size={13}/>{uploadMutation.isPending ? "Uploading…" : "Upload document"}</button></div>
      </div>
      {documentError && <p className="module-form-error">{documentError}</p>}
      {uploadMutation.isSuccess && <p className="hr-policy-note">Document uploaded successfully. Review and retention metadata will appear when supplied by the backend.</p>}
      <h3 className="hr-list-title">Document templates</h3>
      <form className="hr-form-grid" onSubmit={(event) => { event.preventDefault(); createTemplateMutation.mutate(); }}>
        <label>Template code<input required maxLength={64} value={templateDraft.code} onChange={(event) => setTemplateDraft((v) => ({ ...v, code: event.target.value.toUpperCase() }))}/></label>
        <label>Title<input required maxLength={200} value={templateDraft.title} onChange={(event) => setTemplateDraft((v) => ({ ...v, title: event.target.value }))}/></label>
        <label>Version<input type="number" min="1" required value={templateDraft.version} onChange={(event) => setTemplateDraft((v) => ({ ...v, version: event.target.value }))}/></label>
        <label>Retention days<input type="number" min="1" max="36500" required value={templateDraft.retentionDays} onChange={(event) => setTemplateDraft((v) => ({ ...v, retentionDays: event.target.value }))}/></label>
        <label className="hr-wide">Document content<textarea required maxLength={100000} rows={4} value={templateDraft.content} onChange={(event) => setTemplateDraft((v) => ({ ...v, content: event.target.value }))}/></label>
        <label><input type="checkbox" checked={templateDraft.requiresSignature} onChange={(event) => setTemplateDraft((v) => ({ ...v, requiresSignature: event.target.checked }))}/> Requires employee acknowledgement</label>
        <div className="hr-form-actions"><button className="module-create" disabled={createTemplateMutation.isPending}>{createTemplateMutation.isPending ? "Creating…" : "Create versioned template"}</button></div>
      </form>
      {createTemplateMutation.isError && <p className="module-form-error">{createTemplateMutation.error instanceof Error ? createTemplateMutation.error.message : "Template could not be created. Versions are immutable; use a new version number."}</p>}
      {templatesQuery.isError && <p className="module-form-error">Document templates could not be loaded. Verify documents.read permission.</p>}
      {deactivateTemplateMutation.isError && <p className="module-form-error">Template could not be deactivated. Refresh and verify documents.manage permission.</p>}
      <div className="hr-request-list">{(templatesQuery.data ?? []).map((row, index) => <article className="hr-request-row" key={String(row.id ?? index)}>
        <div className="hr-request-main"><strong>{value(row, "title")} · v{value(row, "version", "versionNumber")}</strong><span>{value(row, "code")} · Retention {value(row, "retentionDays")} days</span><small>{row.requiresSignature ? "Employee acknowledgement required" : "Informational document"} · {row.isActive ? "Active" : "Inactive"}</small></div>
        {row.isActive === true && <button type="button" className="module-refresh" disabled={deactivateTemplateMutation.isPending} onClick={() => deactivateTemplateMutation.mutate(String(row.id))}>Deactivate version</button>}
      </article>)}</div>
      <h3 className="hr-list-title">Assign a document</h3>
      <div className="hr-form-grid">
        <label>Template<select value={selectedTemplateId} onChange={(event) => setSelectedTemplateId(event.target.value)}><option value="">Select a template</option>{(templatesQuery.data ?? []).filter((row) => row.isActive !== false).map((row, index) => <option key={String(row.id ?? index)} value={String(row.id)}>{value(row, "code")} · {value(row, "title")} · v{value(row, "version", "versionNumber")}</option>)}</select></label>
        <label>Due date (optional)<input type="datetime-local" value={documentDueAt} onChange={(event) => setDocumentDueAt(event.target.value)}/></label>
        <div className="hr-form-actions"><button type="button" className="module-create" disabled={!employeeId || !selectedTemplateId || assignDocumentMutation.isPending} onClick={() => assignDocumentMutation.mutate()}>{assignDocumentMutation.isPending ? "Assigning…" : "Assign to selected employee"}</button></div>
      </div>
      {assignDocumentMutation.isError && <p className="module-form-error">Document assignment failed. Confirm the selected employee, active template and due date.</p>}
      <div className="hr-panel-heading" style={{ marginTop: 20 }}><div><h3 className="hr-list-title">Acknowledgement & retention register</h3><p>Assignments retain the exact template version and content snapshot used at assignment time.</p></div><button type="button" className="module-create" disabled={retentionMutation.isPending} onClick={() => retentionMutation.mutate()}>{retentionMutation.isPending ? "Processing…" : "Archive retention-expired"}</button></div>
      {retentionMutation.isError && <p className="module-form-error">Retention processing failed. Verify documents.manage permission.</p>}
      {assignmentsQuery.isLoading ? <div className="platform-loading">Loading document assignments…</div>
        : assignmentsQuery.isError ? <div className="hr-empty">Document assignments are unavailable.</div>
        : <div className="hr-request-list">{(assignmentsQuery.data ?? []).map((row, index) => <article className="hr-request-row" key={String(row.id ?? index)}>
          <div className="hr-request-main"><strong>{value(row, "title")} · {value(row, "templateCode")} v{value(row, "version", "templateVersion")}</strong><span>Employee: {value(row, "employeeId")} · {value(row, "state")}</span><small>Assigned {value(row, "assignedAt")} · Due {value(row, "dueAt")} · Retention until {value(row, "retentionUntil")}</small><small>{row.acknowledgedAt ? `Acknowledged ${String(row.acknowledgedAt)} by ${value(row, "signatoryName")}` : "Awaiting employee acknowledgement"}</small></div>
        </article>)}</div>}
      <h3 className="hr-list-title">Document lifecycle</h3>
      {!employeeId ? <div className="hr-empty">Select an employee to view their document register.</div>
        : documentsQuery.isLoading ? <div className="platform-loading">Loading employee documents…</div>
        : documentsQuery.isError ? <div className="hr-empty">Document register unavailable for this employee.</div>
        : (documentsQuery.data ?? []).length === 0 ? <div className="hr-empty">No documents are recorded for this employee.</div>
        : <div className="hr-request-list">{(documentsQuery.data ?? []).map((row, index) => {
          const id = String(row.id ?? index);
          const acknowledgedAt = row.acknowledgedAt ?? row.employeeAcknowledgedAt;
          const signatureStatus = row.signatureStatus ?? row.signingStatus;
          return <article className="hr-request-row" key={id}>
            <div className="hr-request-main"><strong>{value(row, "name", "fileName", "documentName")}</strong>
              <span>{value(row, "category", "documentType")} · {value(row, "contentType")} · {value(row, "sizeBytes")} bytes</span>
              <small>{documentLifecycleLabel(row)} · {documentExpiryLabel(row)}</small>
              <small>Acknowledgement: {acknowledgedAt ? `Recorded ${String(acknowledgedAt)}` : "Not recorded by current API"} · Signature: {typeof signatureStatus === "string" ? signatureStatus : "Not exposed by current API"}</small>
            </div>
            <button type="button" className="module-create" disabled={downloadMutation.isPending} onClick={() => downloadMutation.mutate(id)}><Download size={13}/> Download</button>
          </article>;
        })}</div>}
      {downloadMutation.isError && <p className="module-form-error">Document download failed. Check document access permissions.</p>}
      <div className="hr-policy-note">Uploaded files and policy assignments are separate workflows. Template acknowledgement records employee intent and a tamper-evident hash; it is not a qualified electronic signature. Retention processing archives only records whose configured retention date has expired.</div>
    </div>}

    {tab === "payroll" && <div className="hr-panel">
      <div className="hr-panel-heading"><div><h2>Payroll periods & records</h2><p>Calculate payroll drafts on the server, review the immutable calculation snapshot, then publish approved records.</p></div></div>
      <section className="hr-policy-note" aria-label="Salary structure management">
        <strong>Salary structure management</strong>
        <p>Save an employee-specific salary structure. The server applies the effective structure automatically during payroll calculation and records its version in the calculation snapshot.</p>
        <div className="hr-form-grid">
          <label>Employee
            <select value={structureDraft.employeeId} onChange={(event) => setStructureDraft((current) => ({ ...current, employeeId: event.target.value }))}>
              <option value="">Select an employee</option>
              {(employeesQuery.data ?? []).map((employee, index) => <option key={String(employee.id ?? index)} value={String(employee.id ?? "")}>{value(employee, "fullName", "displayName", "employeeCode")}</option>)}
            </select>
          </label>
          <label>Structure name<input value={structureDraft.name} maxLength={120} onChange={(event) => setStructureDraft((current) => ({ ...current, name: event.target.value }))}/></label>
          <label>Monthly basic pay<input type="number" min="0" step="0.01" value={structureDraft.monthlyBasic} onChange={(event) => setStructureDraft((current) => ({ ...current, monthlyBasic: event.target.value }))}/></label>
          <label>Currency<input maxLength={3} value={structureDraft.currency} onChange={(event) => setStructureDraft((current) => ({ ...current, currency: event.target.value.toUpperCase() }))}/></label>
          <label>Effective from<input type="date" value={structureDraft.effectiveFrom} onChange={(event) => setStructureDraft((current) => ({ ...current, effectiveFrom: event.target.value }))}/></label>
          <div className="hr-form-actions"><button type="button" className="module-create" disabled={!structureDraft.employeeId || createSalaryStructureMutation.isPending} onClick={() => createSalaryStructureMutation.mutate()}>{createSalaryStructureMutation.isPending ? "Saving…" : "Save salary structure"}</button></div>
        </div>
        {createSalaryStructureMutation.isError && <p className="module-form-error">{createSalaryStructureMutation.error instanceof Error ? createSalaryStructureMutation.error.message : "Salary structure could not be saved."}</p>}
        {salaryStructuresQuery.isError && <p className="module-form-error">Salary structures unavailable. Verify payroll.structure.manage permission.</p>}
        {salaryStructuresQuery.data && salaryStructuresQuery.data.length > 0 && <div className="hr-request-list">
          {salaryStructuresQuery.data.map((row, index) => {
            const id = String(row.id ?? index);
            const active = row.isActive === true;
            return <article className="hr-request-row" key={id}>
              <div className="hr-request-main"><strong>{value(row, "name")}</strong>
                <span>{value(row, "monthlyBasic")} {value(row, "currency")} · Effective {value(row, "effectiveFrom")}</span>
                <small>Version {value(row, "version")} · {active ? "Active" : "Inactive"}</small>
              </div>
              {active && <button type="button" className="module-create" disabled={deactivateSalaryStructureMutation.isPending} onClick={() => deactivateSalaryStructureMutation.mutate(id)}>Deactivate</button>}
            </article>;
          })}
        </div>}
      </section>
      <section className="hr-policy-note" aria-label="Statutory payroll tax configuration">
        <strong>Statutory deduction configuration</strong>
        <p>Configure branch-level statutory employee deductions with effective dates. Rates and applicability are supplied by your payroll administrator; verify current legal requirements before use.</p>
        <div className="hr-form-grid">
          <label>Branch via employee
            <select value={taxDraft.employeeId} onChange={(event) => setTaxDraft((current) => ({ ...current, employeeId: event.target.value }))}>
              <option value="">Select an employee</option>
              {(employeesQuery.data ?? []).map((employee, index) => <option key={String(employee.id ?? index)} value={String(employee.id ?? "")}>{value(employee, "fullName", "displayName", "employeeCode")}</option>)}
            </select>
          </label>
          <label>Configuration name<input value={taxDraft.name} maxLength={120} onChange={(event) => setTaxDraft((current) => ({ ...current, name: event.target.value }))}/></label>
          <label>Deduction code<input value={taxDraft.code} maxLength={40} onChange={(event) => setTaxDraft((current) => ({ ...current, code: event.target.value.toUpperCase() }))}/></label>
          <label>Deduction name<input value={taxDraft.componentName} maxLength={120} onChange={(event) => setTaxDraft((current) => ({ ...current, componentName: event.target.value }))}/></label>
          <label>Fixed monthly amount<input type="number" min="0" step="0.01" value={taxDraft.amount} onChange={(event) => setTaxDraft((current) => ({ ...current, amount: event.target.value }))}/></label>
          <label>Effective from<input type="date" value={taxDraft.effectiveFrom} onChange={(event) => setTaxDraft((current) => ({ ...current, effectiveFrom: event.target.value }))}/></label>
          <div className="hr-form-actions"><button type="button" className="module-create" disabled={!taxDraft.employeeId || createTaxConfigurationMutation.isPending} onClick={() => createTaxConfigurationMutation.mutate()}>{createTaxConfigurationMutation.isPending ? "Saving…" : "Save statutory deduction"}</button></div>
        </div>
        {createTaxConfigurationMutation.isError && <p className="module-form-error">{createTaxConfigurationMutation.error instanceof Error ? createTaxConfigurationMutation.error.message : "Tax configuration could not be saved."}</p>}
        {taxConfigurationsQuery.isError && <p className="module-form-error">Tax configurations unavailable. Verify payroll.tax.manage permission.</p>}
        {taxConfigurationsQuery.data && taxConfigurationsQuery.data.length > 0 && <div className="hr-request-list">
          {taxConfigurationsQuery.data.map((row, index) => {
            const id = String(row.id ?? index);
            const active = row.isActive === true;
            return <article className="hr-request-row" key={id}>
              <div className="hr-request-main"><strong>{value(row, "name")}</strong>
                <span>Effective {value(row, "effectiveFrom")} · Version {value(row, "version")}</span>
                <small>{active ? "Active" : "Inactive"} · {value(row, "componentsJson")}</small>
              </div>
              {active && <button type="button" className="module-create" disabled={deactivateTaxConfigurationMutation.isPending} onClick={() => deactivateTaxConfigurationMutation.mutate(id)}>Deactivate</button>}
            </article>;
          })}
        </div>}
      </section>
      <form className="hr-form-grid" onSubmit={(event) => { event.preventDefault(); createPayrollMutation.mutate(); }}>
        <label>Employee
          <select required value={draft.employeeId} onChange={(event) => setDraft((current) => ({ ...current, employeeId: event.target.value }))}>
            <option value="">Select an employee</option>
            {(employeesQuery.data ?? []).map((employee, index) => <option key={String(employee.id ?? index)} value={String(employee.id ?? "")}>{value(employee, "fullName", "displayName", "employeeCode")}</option>)}
          </select>
        </label>
        <label>Payroll year<input type="number" min="2000" max="2200" required value={draft.year} onChange={(event) => setDraft((current) => ({ ...current, year: event.target.value }))}/></label>
        <label>Payroll month<input type="number" min="1" max="12" required value={draft.month} onChange={(event) => setDraft((current) => ({ ...current, month: event.target.value }))}/></label>
        <label>Monthly basic pay<input type="number" min="0.01" step="0.01" required value={draft.monthlyBasic} onChange={(event) => setDraft((current) => ({ ...current, monthlyBasic: event.target.value }))}/></label>
        <label>Paid days<input type="number" min="0" step="1" required value={draft.paidDays} onChange={(event) => setDraft((current) => ({ ...current, paidDays: event.target.value }))}/></label>
        <label>Payable days<input type="number" min="1" step="1" required value={draft.payableDays} onChange={(event) => setDraft((current) => ({ ...current, payableDays: event.target.value }))}/></label>
        <label>Currency<input maxLength={3} required value={draft.currency} onChange={(event) => setDraft((current) => ({ ...current, currency: event.target.value.toUpperCase() }))}/></label>
        <label>Payroll reference<input required maxLength={100} value={draft.reference} onChange={(event) => setDraft((current) => ({ ...current, reference: event.target.value }))}/></label>
        <div className="hr-form-actions"><button className="module-create" disabled={createPayrollMutation.isPending}>{createPayrollMutation.isPending ? "Creating…" : "Create payroll draft"}</button></div>
      </form>
      <div className="hr-policy-note">The backend calculates prorated basic pay, earnings, employee deductions, employer contributions and net pay. This draft currently uses basic pay only; configure approved payroll components before relying on statutory outputs.</div>
      {createPayrollMutation.isError && <p className="module-form-error">{createPayrollMutation.error instanceof Error ? createPayrollMutation.error.message : "Payroll draft could not be created."}</p>}
      {calculation && <section className="hr-policy-note" aria-live="polite" aria-label="Latest payroll calculation">
        <strong>Latest server calculation · {value(calculation, "reference")}</strong>
        <div className="hr-request-main" style={{ marginTop: 8 }}>
          <span>Prorated basic: {draft.currency} {value(calculation, "proratedBasic")}</span>
          <span>Gross earnings: {draft.currency} {value(calculation, "grossEarnings")}</span>
          <span>Employee deductions: {draft.currency} {value(calculation, "employeeDeductions")}</span>
          <span>Employer contributions: {draft.currency} {value(calculation, "employerContributions")}</span>
          <strong>Net pay: {draft.currency} {value(calculation, "netPay")}</strong>
        </div>
        {Array.isArray(calculation.lines) && calculation.lines.length > 0 && <ul>
          {(calculation.lines as Row[]).map((line, index) => <li key={String(line.code ?? index)}>{value(line, "name", "code")} · {value(line, "kind")} · {draft.currency} {value(line, "amount")}</li>)}
        </ul>}
        <small>Review this server-generated breakdown before publishing the draft.</small>
      </section>}
      <div className="hr-panel-heading" style={{ marginTop: 24 }}><div><h2>Payroll register</h2><p>Filter payroll records by year and publish draft records after review.</p></div><label>Year<input value={periodFilter} inputMode="numeric" maxLength={4} onChange={(event) => setPeriodFilter(event.target.value.replace(/\D/g, ""))}/></label></div>
      {payrollQuery.isLoading ? <div className="platform-loading">Loading payroll records…</div>
        : payrollQuery.isError ? <div className="hr-empty">Payroll register unavailable. Verify finance or payroll permission.</div>
        : payrollRows.length === 0 ? <div className="hr-empty">No payroll records found for this year.</div>
        : <div className="hr-request-list">{payrollRows.map((row, index) => {
          const id = String(row.id ?? index);
          const year = Number(row.year);
          const month = Number(row.month);
          const isDraft = String(row.state ?? row.status).toLowerCase() === "draft";
          return <article className="hr-request-row" key={id}>
            <div className="hr-request-main"><strong>{value(row, "employeeName", "employeeId")} · {Number.isFinite(year) && month >= 1 && month <= 12 ? formatPayrollPeriod(year, month) : `${value(row, "year")}/${value(row, "month")}`}</strong>
              <span>Gross: {value(row, "grossAmount")} · Deductions: {value(row, "deductionAmount")} · Net: {value(row, "netAmount")} {value(row, "currency")}</span>
              <small>{value(row, "reference")} · {value(row, "state", "status")}</small>
              {Array.isArray(row.earnings) && <small>Earnings components: {(row.earnings as Row[]).map((item) => value(item, "name", "label")).join(", ")}</small>}
              {Array.isArray(row.deductions) && <small>Deduction components: {(row.deductions as Row[]).map((item) => value(item, "name", "label")).join(", ")}</small>}
            </div>
            {isDraft && <button type="button" className="module-create" disabled={publishMutation.isPending} onClick={() => publishMutation.mutate(id)}><CheckCircle2 size={13}/> Publish</button>}
            {!isDraft && <button type="button" className="module-create" disabled={payslipDownloadMutation.isPending} onClick={() => payslipDownloadMutation.mutate(id)}><Download size={13}/> Download payslip</button>}
          </article>;
        })}</div>}
      {publishMutation.isError && <p className="module-form-error">Payroll could not be published. Check the record state and permission.</p>}
      {payslipDownloadMutation.isError && <p className="module-form-error">Payslip download failed. Only published payroll records within your branch access can be downloaded.</p>}
      <div className="hr-policy-note">Payroll amounts are calculated server-side and the calculation snapshot is retained with the draft. Statutory rates and applicability remain tenant-configured inputs and must be reviewed against current legal requirements. Approval chains, period locking, payslip generation and exports remain separate release items.</div>
    </div>}
  </section>;
}
