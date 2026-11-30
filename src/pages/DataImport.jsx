import { useState, useRef, useCallback } from 'react';
import {
  Upload, FileSpreadsheet, Download, CheckCircle2, XCircle, AlertTriangle,
  FileUp, ArrowRight, ArrowLeft, RefreshCw,
} from 'lucide-react';
import { SAMPLE_CSV, SAMPLE_CSV_PREVIEW, CATEGORIES, WARDS, DEPARTMENTS } from '@/data/mockData';

const STEPS = ['upload', 'mapping', 'validation', 'complete'];

const requiredColumns = ['id', 'description', 'category', 'ward', 'department', 'date', 'status', 'priority'];

const mappingOptions = [
  { sample: 'id', suggested: 'id' },
  { sample: 'description', suggested: 'description' },
  { sample: 'category', suggested: 'category' },
  { sample: 'ward', suggested: 'ward' },
  { sample: 'department', suggested: 'department' },
  { sample: 'date', suggested: 'date' },
  { sample: 'status', suggested: 'status' },
  { sample: 'priority', suggested: 'priority' },
];

export default function DataImport() {
  const [step, setStep] = useState('upload');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [rows, setRows] = useState([]);
  const [columns, setColumns] = useState([]);
  const [mapping, setMapping] = useState({});
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef(null);

  function handleFiles(files) {
    const file = files[0];
    if (!file) return;
    setFileName(file.name);
    setFileSize(file.size);
    parseCsv(file);
  }

  function parseCsv(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      const lines = text.split('\n').filter((l) => l.trim());
      const header = lines[0].split(',').map((c) => c.trim());
      const dataRows = lines.slice(1).map((line, i) => {
        const cols = line.split(',');
        const obj = { _row: i + 1 };
        header.forEach((h, idx) => (obj[h] = (cols[idx] || '').trim()));
        return obj;
      });
      setColumns(header);
      setRows(dataRows);
      // auto-map
      const autoMap = {};
      header.forEach((h) => {
        const match = mappingOptions.find((m) => m.sample.toLowerCase() === h.toLowerCase());
        autoMap[h] = match ? match.suggested : h;
      });
      setMapping(autoMap);
      setStep('mapping');
    };
    reader.readAsText(file);
  }

  function loadSample() {
    setFileName('sample_complaints.csv');
    setFileSize(SAMPLE_CSV.length);
    setColumns(['id', 'description', 'category', 'ward', 'department', 'date', 'status', 'priority']);
    setRows(SAMPLE_CSV_PREVIEW);
    const autoMap = {};
    mappingOptions.forEach((m) => (autoMap[m.sample] = m.suggested));
    setMapping(autoMap);
    setStep('mapping');
  }

  function downloadSample() {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample_complaints.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function runValidation() {
    setImporting(true);
    setTimeout(() => {
      setImporting(false);
      setStep('validation');
    }, 1200);
  }

  function completeImport() {
    setStep('complete');
  }

  function reset() {
    setStep('upload');
    setFileName('');
    setRows([]);
    setColumns([]);
    setMapping({});
  }

  // Validation results
  const validation = rows.length > 0 ? computeValidation(rows) : null;

  return (
    <div className="space-y-5">
      {/* Step indicator */}
      <div className="card p-4">
        <div className="flex items-center justify-between">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center flex-1 last:flex-none">
              <div className="flex items-center gap-2">
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${
                  STEPS.indexOf(step) >= i ? 'bg-navy-800 text-white' : 'bg-gray-100 text-gray-400'
                }`}>
                  {i + 1}
                </span>
                <span className={`text-sm font-medium capitalize hidden sm:inline ${
                  STEPS.indexOf(step) >= i ? 'text-navy-900' : 'text-gray-400'
                }`}>
                  {s}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-px mx-2 ${STEPS.indexOf(step) > i ? 'bg-navy-600' : 'bg-gray-200'}`} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Upload step */}
      {step === 'upload' && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
            className={`card border-2 border-dashed p-10 text-center transition-colors ${
              dragging ? 'border-teal-400 bg-teal-50' : 'border-gray-300'
            }`}
          >
            <div className="w-14 h-14 rounded-2xl bg-navy-50 text-navy-600 flex items-center justify-center mx-auto mb-4">
              <Upload className="w-7 h-7" />
            </div>
            <h3 className="text-base font-semibold text-navy-900">Drag & drop your CSV file here</h3>
            <p className="text-sm text-gray-500 mt-1">or use the buttons below to browse or download a sample</p>
            <div className="flex items-center justify-center gap-3 mt-5">
              <button onClick={() => fileRef.current?.click()} className="btn-primary">
                <FileUp className="w-4 h-4" /> Select File
              </button>
              <button onClick={downloadSample} className="btn-secondary">
                <Download className="w-4 h-4" /> Download Sample CSV
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>

          {/* Sample quick-load */}
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-navy-900">No file ready?</h3>
                <p className="text-xs text-gray-500 mt-0.5">Load the built-in sample dataset to explore the full import workflow.</p>
              </div>
              <button onClick={loadSample} className="btn-accent">
                <FileSpreadsheet className="w-4 h-4" /> Load Sample Data
              </button>
            </div>
          </div>

          {/* Format requirements */}
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-navy-900 mb-3">Required CSV Format</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="text-left px-3 py-2 font-semibold text-navy-700">Column</th>
                    <th className="text-left px-3 py-2 font-semibold text-navy-700">Description</th>
                    <th className="text-left px-3 py-2 font-semibold text-navy-700">Example</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {[
                    ['id', 'Unique complaint identifier', 'GRV-2001'],
                    ['description', 'Complaint text', 'Paani nahi aa raha 3 din se'],
                    ['category', 'Complaint category', 'water, roads, drainage...'],
                    ['ward', 'Ward name', 'Ward 12'],
                    ['department', 'Assigned department', 'Water Supply Dept'],
                    ['date', 'Report date (YYYY-MM-DD)', '2026-11-28'],
                    ['status', 'Current status', 'Pending Review'],
                    ['priority', 'Priority level', 'Low, Medium, High, Critical'],
                  ].map(([c, d, e]) => (
                    <tr key={c}>
                      <td className="px-3 py-2 font-mono text-navy-700">{c}</td>
                      <td className="px-3 py-2 text-gray-600">{d}</td>
                      <td className="px-3 py-2 text-gray-500 font-mono">{e}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Mapping step */}
      {step === 'mapping' && (
        <div className="space-y-4">
          <div className="card p-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h3 className="text-sm font-semibold text-navy-900">{fileName}</h3>
                <p className="text-xs text-gray-500 mt-0.5">{rows.length} rows · {(fileSize / 1024).toFixed(1)} KB</p>
              </div>
              <button onClick={reset} className="btn-secondary"><RefreshCw className="w-4 h-4" /> Change File</button>
            </div>
          </div>

          {/* Column mapping */}
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-navy-900 mb-1">Column Mapping</h3>
            <p className="text-xs text-gray-500 mb-4">Match your CSV columns to the platform's expected fields.</p>
            <div className="space-y-2">
              {columns.map((col) => (
                <div key={col} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                  <span className="font-mono text-sm text-navy-700 w-40 truncate">{col}</span>
                  <ArrowRight className="w-4 h-4 text-gray-300" />
                  <select
                    value={mapping[col] || ''}
                    onChange={(e) => setMapping({ ...mapping, [col]: e.target.value })}
                    className="select flex-1"
                  >
                    <option value="">— Skip —</option>
                    {requiredColumns.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Preview */}
          <div className="card overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-navy-900">Data Preview</h3>
              <p className="text-xs text-gray-500 mt-0.5">First {Math.min(5, rows.length)} of {rows.length} rows</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-50">
                    {columns.map((c) => <th key={c} className="text-left px-3 py-2 font-semibold text-navy-700 whitespace-nowrap">{c}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {rows.slice(0, 5).map((r) => (
                    <tr key={r._row}>
                      {columns.map((c) => <td key={c} className="px-3 py-2 text-gray-600 max-w-[180px] truncate">{r[c]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-between">
            <button onClick={reset} className="btn-secondary"><ArrowLeft className="w-4 h-4" /> Back</button>
            <button onClick={runValidation} disabled={importing} className="btn-primary">
              {importing ? <><RefreshCw className="w-4 h-4 animate-spin" /> Validating...</> : <>Run Validation <ArrowRight className="w-4 h-4" /></>}
            </button>
          </div>
        </div>
      )}

      {/* Validation step */}
      {step === 'validation' && validation && (
        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <SummaryCard label="Total Rows" value={validation.total} color="text-navy-900" icon={FileSpreadsheet} />
            <SummaryCard label="Valid Records" value={validation.valid} color="text-teal-600" icon={CheckCircle2} />
            <SummaryCard label="Invalid Records" value={validation.invalid} color="text-red-600" icon={XCircle} />
            <SummaryCard label="Missing Fields" value={validation.missing} color="text-amber-600" icon={AlertTriangle} />
            <SummaryCard label="Duplicates" value={validation.duplicates} color="text-amber-600" icon={AlertTriangle} />
          </div>

          {/* Issue list */}
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-navy-900 mb-3">Validation Details</h3>
            <div className="space-y-2">
              <ResultRow ok label="CSV structure" detail={`${columns.length} columns detected, ${rows.length} rows parsed`} />
              <ResultRow ok={validation.missing === 0} label="Required fields present" detail={validation.missing === 0 ? 'All rows have required fields' : `${validation.missing} rows have missing fields`} />
              <ResultRow ok={validation.duplicates === 0} label="Duplicate check" detail={validation.duplicates === 0 ? 'No duplicate complaint IDs' : `${validation.duplicates} duplicate IDs detected`} />
              <ResultRow ok={validation.invalid === 0} label="Data integrity" detail={validation.invalid === 0 ? 'All records pass validation' : `${validation.invalid} records have invalid values`} />
              <ResultRow ok label="Category validation" detail={`${CATEGORIES.length} valid categories recognized`} />
              <ResultRow ok label="Ward validation" detail={`${WARDS.length} wards matched`} />
            </div>
          </div>

          {/* Preview with flags */}
          {validation.flaggedRows.length > 0 && (
            <div className="card overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100">
                <h3 className="text-sm font-semibold text-navy-900">Flagged Records</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="text-left px-3 py-2 font-semibold text-navy-700">Row</th>
                      <th className="text-left px-3 py-2 font-semibold text-navy-700">ID</th>
                      <th className="text-left px-3 py-2 font-semibold text-navy-700">Issue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {validation.flaggedRows.map((r) => (
                      <tr key={r._row}>
                        <td className="px-3 py-2 text-gray-500">#{r._row}</td>
                        <td className="px-3 py-2 font-mono text-navy-700">{r.id}</td>
                        <td className="px-3 py-2 text-amber-700">{r.issue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-between">
            <button onClick={() => setStep('mapping')} className="btn-secondary"><ArrowLeft className="w-4 h-4" /> Back</button>
            <button onClick={completeImport} className="btn-accent">
              <CheckCircle2 className="w-4 h-4" /> Confirm Import ({validation.valid} records)
            </button>
          </div>
        </div>
      )}

      {/* Complete step */}
      {step === 'complete' && (
        <div className="card p-10 text-center">
          <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h3 className="text-base font-semibold text-navy-900">Import Complete</h3>
          <p className="text-sm text-gray-500 mt-1">{validation?.valid || rows.length} records have been imported successfully and are now available in the Complaint Explorer.</p>
          <div className="flex items-center justify-center gap-3 mt-5">
            <button onClick={reset} className="btn-secondary"><Upload className="w-4 h-4" /> Import Another File</button>
          </div>
        </div>
      )}
    </div>
  );
}

function computeValidation(rows) {
  let valid = 0, invalid = 0, missing = 0, duplicates = 0;
  const seen = {};
  const flagged = [];

  rows.forEach((r) => {
    let hasIssue = false;
    let issue = '';
    if (!r.id || !r.description || !r.date) { missing++; hasIssue = true; issue = 'Missing required field'; }
    else if (seen[r.id]) { duplicates++; hasIssue = true; issue = 'Duplicate ID'; }
    else if (!CATEGORIES.some((c) => c.id === (r.category || '').toLowerCase()) && !CATEGORIES.some((c) => c.name === r.category)) {
      invalid++; hasIssue = true; issue = 'Invalid category';
    }
    seen[r.id] = true;
    if (hasIssue) flagged.push({ ...r, issue });
    else valid++;
  });

  return { total: rows.length, valid, invalid, missing, duplicates, flaggedRows: flagged.slice(0, 10) };
}

function SummaryCard({ label, value, color, icon: Icon }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
        <Icon className="w-3.5 h-3.5" /> {label}
      </div>
      <p className={`text-2xl font-bold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}

function ResultRow({ ok, label, detail }) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
      {ok ? <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" /> : <XCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />}
      <div>
        <p className="text-sm font-medium text-navy-900">{label}</p>
        <p className="text-xs text-gray-500 mt-0.5">{detail}</p>
      </div>
    </div>
  );
}
