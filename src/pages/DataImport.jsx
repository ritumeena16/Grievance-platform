import { useState, useRef, useMemo } from 'react';
import {
  Upload, FileSpreadsheet, Download, CheckCircle2, XCircle, AlertTriangle,
  FileUp, ArrowRight, ArrowLeft, RefreshCw, AlertCircle, RotateCcw,
} from 'lucide-react';
import { SAMPLE_CSV } from '@/data/mockData';
import { api } from '@/services/api';
import { useReferenceData } from '@/hooks/useApi';

const STEPS = ['upload', 'mapping', 'validation', 'complete'];

const DB_FIELDS = [
  { key: 'id', label: 'id', required: true, hint: 'Unique complaint ID (text)' },
  { key: 'description', label: 'description', required: true, hint: 'Complaint text (text)' },
  { key: 'category', label: 'category', required: true, hint: 'Category ID or name' },
  { key: 'ward', label: 'ward', required: true, hint: 'Ward name or ID' },
  { key: 'date', label: 'date', required: true, hint: 'Report date (YYYY-MM-DD)' },
  { key: 'department', label: 'department', required: false, hint: 'Department name or ID' },
  { key: 'status', label: 'status', required: false, hint: 'Status value' },
  { key: 'priority', label: 'priority', required: false, hint: 'Low, Medium, High, Critical' },
];

function parseCsvDocument(text) {
  const clean = (text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(current.trim());
      current = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(current.trim());
      if (row.some((cell) => cell !== '')) {
        rows.push(row);
      }
      row = [];
      current = '';
    } else {
      current += ch;
    }
  }

  row.push(current.trim());
  if (row.some((cell) => cell !== '')) {
    rows.push(row);
  }

  return { rows, unclosedQuote: inQuotes };
}

function autoMatchColumns(headers) {
  const mapping = {};
  const usedDbFields = new Set();

  for (const header of headers) {
    const normalized = header.trim().toLowerCase();
    const match = DB_FIELDS.find(
      (f) => f.key.toLowerCase() === normalized && !usedDbFields.has(f.key),
    );
    if (match) {
      mapping[header] = match.key;
      usedDbFields.add(match.key);
    } else {
      mapping[header] = '';
    }
  }

  return mapping;
}

export default function DataImport() {
  const { reference } = useReferenceData();
  const [step, setStep] = useState('upload');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [csvText, setCsvText] = useState('');
  const [rows, setRows] = useState([]);
  const [columns, setColumns] = useState([]);
  const [mapping, setMapping] = useState({});
  const [dragging, setDragging] = useState(false);
  const [validating, setValidating] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [validation, setValidation] = useState(null);
  const [importedCount, setImportedCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const fileRef = useRef(null);

  const categoriesCount = reference?.categories?.length || 6;
  const wardsCount = reference?.wards?.length || 5;

  function loadCsvText(text, name, size) {
    setErrorMsg('');
    setValidation(null);

    const { rows: parsedRows, unclosedQuote } = parseCsvDocument(text);
    if (unclosedQuote) {
      setErrorMsg('Malformed CSV file: unclosed quotation mark detected.');
      return;
    }
    if (parsedRows.length === 0) {
      setErrorMsg('The selected CSV file is empty.');
      return;
    }

    const header = parsedRows[0].map((h) => h.trim());
    if (header.length === 0 || header.some((h) => !h)) {
      setErrorMsg('CSV header row contains empty column names.');
      return;
    }

    const seenHeaders = new Set();
    for (const h of header) {
      const lower = h.toLowerCase();
      if (seenHeaders.has(lower)) {
        setErrorMsg(`Duplicate CSV header detected: "${h}". Column names must be unique.`);
        return;
      }
      seenHeaders.add(lower);
    }

    if (parsedRows.length < 2) {
      setErrorMsg('The CSV file contains headers but no data rows.');
      return;
    }

    const dataRows = parsedRows.slice(1).map((cols, i) => {
      const obj = { _row: i + 1 };
      header.forEach((h, idx) => {
        obj[h] = cols[idx] ?? '';
      });
      return obj;
    });

    setCsvText(text);
    setFileName(name);
    setFileSize(size);
    setColumns(header);
    setRows(dataRows);
    setMapping(autoMatchColumns(header));
    setStep('mapping');
  }

  function handleFiles(files) {
    const file = files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      loadCsvText(String(e.target?.result || ''), file.name, file.size);
    };
    reader.onerror = () => {
      setErrorMsg('Could not read the selected file.');
    };
    reader.readAsText(file);
  }

  function loadSample() {
    loadCsvText(SAMPLE_CSV, 'sample_complaints.csv', SAMPLE_CSV.length);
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

  function handleMappingChange(col, nextField) {
    setErrorMsg('');
    setMapping((prev) => {
      if (nextField) {
        const duplicateOwner = Object.entries(prev).find(
          ([otherCol, val]) => otherCol !== col && val === nextField,
        );
        if (duplicateOwner) {
          setErrorMsg(
            `Database field "${nextField}" is already mapped to CSV column "${duplicateOwner[0]}". Unmap it first before reassigning.`,
          );
          return prev;
        }
      }
      return { ...prev, [col]: nextField };
    });
  }

  const { matchedColumns, unmatchedColumns, missingRequiredFields, mappedTargets } = useMemo(() => {
    const matched = columns.filter((col) => !!mapping[col]);
    const unmatched = columns.filter((col) => !mapping[col]);
    const targets = new Set(Object.values(mapping).filter(Boolean));
    const missingReq = DB_FIELDS.filter((f) => f.required && !targets.has(f.key));
    return {
      matchedColumns: matched,
      unmatchedColumns: unmatched,
      missingRequiredFields: missingReq,
      mappedTargets: targets,
    };
  }, [columns, mapping]);

  async function runValidation() {
    if (missingRequiredFields.length > 0) {
      setErrorMsg(
        `Please map all required database fields before validating: ${missingRequiredFields.map((f) => f.label).join(', ')}.`,
      );
      return;
    }

    setValidating(true);
    setErrorMsg('');
    try {
      const result = await api.validateCsv(csvText, mapping);
      setValidation(result);
      setStep('validation');
    } catch (err) {
      setErrorMsg(err.message || 'Could not validate CSV data.');
    } finally {
      setValidating(false);
    }
  }

  async function completeImport() {
    if (!validation?.canImport) return;
    setCommitting(true);
    setErrorMsg('');
    try {
      const result = await api.importCsv(csvText, mapping);
      setImportedCount(result.imported ?? result.valid ?? 0);
      setStep('complete');
    } catch (err) {
      setErrorMsg(err.message || 'Import failed. Please review validation errors.');
    } finally {
      setCommitting(false);
    }
  }

  function reset() {
    setStep('upload');
    setFileName('');
    setFileSize(0);
    setCsvText('');
    setRows([]);
    setColumns([]);
    setMapping({});
    setValidation(null);
    setImportedCount(0);
    setErrorMsg('');
    if (fileRef.current) fileRef.current.value = '';
  }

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

      {errorMsg && (
        <div className="flex items-start gap-2.5 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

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
                    ['id', 'Unique complaint identifier (required)', 'GRV-2001'],
                    ['description', 'Complaint text (required)', 'Paani nahi aa raha 3 din se'],
                    ['category', 'Complaint category (required)', 'water, roads, drainage...'],
                    ['ward', 'Ward name (required)', 'Ward 12'],
                    ['date', 'Report date YYYY-MM-DD (required)', '2026-11-28'],
                    ['department', 'Assigned department (optional)', 'Water Supply Dept'],
                    ['status', 'Current status (optional)', 'Pending Review'],
                    ['priority', 'Priority level (optional)', 'Low, Medium, High, Critical'],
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
          <div className="card p-5 space-y-5">
            <div className="flex items-start justify-between flex-wrap gap-3">
              <div>
                <h3 className="text-sm font-semibold text-navy-900 mb-1">Column Mapping</h3>
                <p className="text-xs text-gray-500">
                  CSV headers are matched automatically to exact database field names. Each database field can only be mapped to one CSV column.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setMapping(autoMatchColumns(columns));
                }}
                className="btn-secondary !py-1.5 !px-3 text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Auto-Match
              </button>
            </div>

            {missingRequiredFields.length > 0 && (
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <span className="font-semibold">Required database fields unmapped: </span>
                  <span className="font-mono">{missingRequiredFields.map((f) => f.label).join(', ')}</span>
                </div>
              </div>
            )}

            {/* Matched columns */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-navy-700">
                  Matched Columns ({matchedColumns.length})
                </h4>
              </div>
              {matchedColumns.length === 0 ? (
                <div className="p-4 rounded-lg bg-gray-50 text-xs text-gray-500">
                  No CSV columns are currently mapped. Select database fields below to map your columns.
                </div>
              ) : (
                <div className="space-y-2">
                  {matchedColumns.map((col) => (
                    <MappingRow
                      key={col}
                      col={col}
                      value={mapping[col] || ''}
                      mappedTargets={mappedTargets}
                      onChange={handleMappingChange}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Unmatched columns */}
            {unmatchedColumns.length > 0 && (
              <div className="pt-3 border-t border-gray-100">
                <div className="mb-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                    Unmatched Columns ({unmatchedColumns.length})
                  </h4>
                  <p className="text-xs text-gray-500 mt-0.5">
                    These CSV headers did not match a database field automatically. Map them manually or leave them skipped.
                  </p>
                </div>
                <div className="space-y-2">
                  {unmatchedColumns.map((col) => (
                    <MappingRow
                      key={col}
                      col={col}
                      value={mapping[col] || ''}
                      mappedTargets={mappedTargets}
                      onChange={handleMappingChange}
                      unmatched
                    />
                  ))}
                </div>
              </div>
            )}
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
                    {columns.map((c) => (
                      <th key={c} className="text-left px-3 py-2 font-semibold text-navy-700 whitespace-nowrap">
                        <span>{c}</span>
                        {mapping[c] ? (
                          <span className="ml-1.5 font-mono text-[10px] font-normal text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">
                            → {mapping[c]}
                          </span>
                        ) : (
                          <span className="ml-1.5 text-[10px] font-normal text-gray-400">
                            (skipped)
                          </span>
                        )}
                      </th>
                    ))}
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
            <button
              onClick={runValidation}
              disabled={validating || missingRequiredFields.length > 0}
              className="btn-primary"
            >
              {validating ? <><RefreshCw className="w-4 h-4 animate-spin" /> Validating...</> : <>Run Validation <ArrowRight className="w-4 h-4" /></>}
            </button>
          </div>
        </div>
      )}

      {/* Validation step */}
      {step === 'validation' && validation && (
        <div className="space-y-4">
          {!validation.canImport && (
            <div className="flex items-start gap-2.5 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Import blocked due to validation errors</p>
                <p className="text-xs mt-0.5">
                  Fix the flagged rows in your CSV or adjust your column mappings before importing. Invalid, missing, or duplicate records cannot be imported.
                </p>
              </div>
            </div>
          )}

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
              <ResultRow ok label="CSV structure" detail={`${columns.length} columns detected, ${validation.total} rows parsed`} />
              <ResultRow ok={validation.missing === 0} label="Required fields present" detail={validation.missing === 0 ? 'All rows have required fields' : `${validation.missing} rows have missing required fields`} />
              <ResultRow ok={validation.duplicates === 0} label="Duplicate check" detail={validation.duplicates === 0 ? 'No duplicate complaint IDs' : `${validation.duplicates} duplicate IDs detected`} />
              <ResultRow ok={validation.invalid === 0} label="Data integrity" detail={validation.invalid === 0 ? 'All records pass type and reference validation' : `${validation.invalid} records have invalid values or formats`} />
              <ResultRow ok={validation.invalid === 0} label="Category validation" detail={`${categoriesCount} valid categories recognized`} />
              <ResultRow ok={validation.invalid === 0} label="Ward validation" detail={`${wardsCount} wards matched`} />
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
                    {validation.flaggedRows.map((r, idx) => (
                      <tr key={`${r.row}-${idx}`}>
                        <td className="px-3 py-2 text-gray-500">#{r.row}</td>
                        <td className="px-3 py-2 font-mono text-navy-700">{r.id}</td>
                        <td className="px-3 py-2 text-red-700">{r.issue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-between">
            <button onClick={() => { setErrorMsg(''); setStep('mapping'); }} className="btn-secondary"><ArrowLeft className="w-4 h-4" /> Back</button>
            <button
              onClick={completeImport}
              disabled={!validation.canImport || committing}
              className="btn-accent"
            >
              {committing ? (
                <><RefreshCw className="w-4 h-4 animate-spin" /> Importing...</>
              ) : (
                <><CheckCircle2 className="w-4 h-4" /> Confirm Import ({validation.valid} records)</>
              )}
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
          <p className="text-sm text-gray-500 mt-1">{importedCount} records have been imported successfully and are now available in the Complaint Explorer.</p>
          <div className="flex items-center justify-center gap-3 mt-5">
            <button onClick={reset} className="btn-secondary"><Upload className="w-4 h-4" /> Import Another File</button>
          </div>
        </div>
      )}
    </div>
  );
}

function MappingRow({ col, value, mappedTargets, onChange, unmatched = false }) {
  return (
    <div
      className={`flex items-center gap-3 p-3 rounded-lg ${
        unmatched ? 'bg-amber-50/70 border border-amber-100' : 'bg-gray-50'
      }`}
    >
      <span className="font-mono text-sm text-navy-700 w-44 truncate" title={col}>{col}</span>
      <ArrowRight className="w-4 h-4 text-gray-300 shrink-0" />
      <select
        value={value}
        onChange={(e) => onChange(col, e.target.value)}
        aria-label={`Map column ${col}`}
        className="select flex-1"
      >
        <option value="">— Skip (Unmapped) —</option>
        {DB_FIELDS.map((field) => {
          const takenByOther = mappedTargets.has(field.key) && value !== field.key;
          return (
            <option key={field.key} value={field.key} disabled={takenByOther}>
              {field.label}{field.required ? ' *' : ''}{takenByOther ? ' (already mapped)' : ''}
            </option>
          );
        })}
      </select>
    </div>
  );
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
