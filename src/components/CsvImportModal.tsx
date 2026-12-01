import React, { useMemo, useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { CsvTargetField, Vehicle } from '../types/vehicle';
import {
  autoDetectCsvMapping,
  convertCsvRowsToVehicles,
  downloadCsvFile,
  exportVehiclesToCsv,
  parseCsvText,
} from '../utils/csv';
import { DEFAULT_VEHICLES } from '../data/defaultVehicles';

interface CsvImportModalProps {
  open: boolean;
  existingCount: number;
  onClose: () => void;
  onImport: (vehicles: Vehicle[], mode: 'append' | 'replace') => void;
}

const TARGET_FIELD_OPTIONS: Array<{ value: CsvTargetField; label: string }> = [
  { value: 'ignore', label: '略過此欄位' },
  { value: 'garage', label: '車庫' },
  { value: 'manufacturer', label: '廠牌' },
  { value: 'name', label: '車輛 (必填)' },
  { value: 'notes', label: '備註' },
  { value: 'appendToNotes', label: '附加至備註欄' },
];

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  open,
  existingCount,
  onClose,
  onImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rawBuffer, setRawBuffer] = useState<ArrayBuffer | null>(null);
  const [fileName, setFileName] = useState('');
  const [encoding, setEncoding] = useState<'utf-8' | 'big5'>('utf-8');
  const [hasHeaderRow, setHasHeaderRow] = useState(true);
  const [mapping, setMapping] = useState<Record<number, CsvTargetField>>({});
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [dragOver, setDragOver] = useState(false);
  const [parseError, setParseError] = useState('');

  const parsed = useMemo(() => {
    if (!rawBuffer) return null;
    try {
      const decoder = new TextDecoder(encoding);
      const text = decoder.decode(rawBuffer);
      return parseCsvText(text, hasHeaderRow);
    } catch {
      return null;
    }
  }, [rawBuffer, encoding, hasHeaderRow]);

  const loadFile = async (file: File) => {
    setParseError('');
    try {
      const buffer = await file.arrayBuffer();
      const utf8Text = new TextDecoder('utf-8').decode(buffer);
      const initialParsed = parseCsvText(utf8Text, true);

      if (initialParsed.headers.length === 0 || initialParsed.rows.length === 0) {
        setParseError('無法讀取 CSV 欄位或資料列為空，請確認檔案格式是否為逗號分隔 (.csv)。');
        return;
      }

      const detected = autoDetectCsvMapping(initialParsed.headers);

      setRawBuffer(buffer);
      setFileName(file.name);
      setEncoding('utf-8');
      setHasHeaderRow(true);
      setMapping(detected);
    } catch {
      setParseError('讀取檔案時發生錯誤，請確認檔案未損毀。');
    }
  };

  const reDetectMapping = (nextEncoding: 'utf-8' | 'big5', nextHasHeader: boolean) => {
    if (!rawBuffer) return;
    try {
      const text = new TextDecoder(nextEncoding).decode(rawBuffer);
      const nextParsed = parseCsvText(text, nextHasHeader);
      if (nextParsed.headers.length > 0) {
        setMapping(autoDetectCsvMapping(nextParsed.headers));
      }
    } catch {
      // Keep current mapping if decoder fails
    }
  };

  const handleEncodingSwitch = (nextEncoding: 'utf-8' | 'big5') => {
    setEncoding(nextEncoding);
    reDetectMapping(nextEncoding, hasHeaderRow);
  };

  const handleHeaderToggle = (nextHasHeader: boolean) => {
    setHasHeaderRow(nextHasHeader);
    reDetectMapping(encoding, nextHasHeader);
  };

  const convertedPreview = useMemo(() => {
    if (!parsed) return [];
    return convertCsvRowsToVehicles(parsed.headers, parsed.rows, mapping);
  }, [parsed, mapping]);

  const hasNameMapped = Object.values(mapping).includes('name');

  const handleConfirmImport = () => {
    if (!hasNameMapped) {
      setParseError('請至少將一個 CSV 欄位對應到「車輛 (必填)」。');
      return;
    }
    if (convertedPreview.length === 0) {
      setParseError('沒有成功解析出任何有效車輛資料，請檢查欄位對應。');
      return;
    }
    onImport(convertedPreview, importMode);
    resetAndClose();
  };

  const resetAndClose = () => {
    setRawBuffer(null);
    setFileName('');
    setMapping({});
    setParseError('');
    onClose();
  };

  const handleDownloadSample = () => {
    const csv = exportVehiclesToCsv(DEFAULT_VEHICLES.slice(0, 5));
    downloadCsvFile('gta_garage_sample.csv', csv);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={resetAndClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-3xl bg-[#11151E] border border-slate-800 rounded-xl shadow-2xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">匯入 CSV 車庫清單</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              標準格式：車庫,廠牌,車輛,備註（支援自動辨識與手動調整欄位對應）
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSample}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-300 hover:text-slate-100 border border-slate-700 rounded-md hover:bg-slate-800 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              下載範本 CSV
            </button>
            <button
              type="button"
              onClick={resetAndClose}
              aria-label="關閉匯入視窗"
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {parseError && (
            <div className="px-4 py-2.5 rounded-md bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {parseError}
            </div>
          )}

          {!parsed ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file) loadFile(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-colors ${
                dragOver
                  ? 'border-amber-400 bg-amber-500/10'
                  : 'border-slate-700 hover:border-slate-500 bg-[#0B0E14]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) loadFile(file);
                }}
              />
              <Upload className="w-10 h-10 text-amber-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-100">
                拖曳您的 .csv 檔案到此處，或點擊選擇檔案
              </p>
              <p className="text-xs text-slate-400 mt-1.5">
                建議欄位順序：車庫, 廠牌, 車輛, 備註（支援 UTF-8 與 Big5 中文編碼）
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* File info & quick settings */}
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg bg-[#0B0E14] border border-slate-800">
                <div className="flex items-center gap-3">
                  <FileSpreadsheet className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-slate-100">{fileName}</div>
                    <div className="text-xs text-slate-400 font-mono-nums">
                      偵測到 {parsed.headers.length} 個欄位 · 共 {parsed.rows.length} 筆資料列
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasHeaderRow}
                      onChange={(e) => handleHeaderToggle(e.target.checked)}
                      className="rounded border-slate-600 accent-amber-500"
                    />
                    <span>第一列為標題</span>
                  </label>

                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-400">編碼：</span>
                    <div className="inline-flex rounded-md border border-slate-700 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => handleEncodingSwitch('utf-8')}
                        className={`px-2.5 py-1 text-xs ${
                          encoding === 'utf-8'
                            ? 'bg-amber-500/20 text-amber-300 font-medium'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        UTF-8
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEncodingSwitch('big5')}
                        className={`px-2.5 py-1 text-xs border-l border-slate-700 ${
                          encoding === 'big5'
                            ? 'bg-amber-500/20 text-amber-300 font-medium'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Big5
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setRawBuffer(null);
                      setFileName('');
                      setParseError('');
                    }}
                    className="text-xs text-slate-400 hover:text-amber-400 underline underline-offset-2"
                  >
                    重新選擇
                  </button>
                </div>
              </div>

              {/* Column mapping */}
              <div>
                <h3 className="text-xs font-medium text-slate-300 mb-2.5">
                  步驟 1：確認欄位對應（系統已自動配對車庫、廠牌、車輛、備註）
                </h3>

                <div className="border border-slate-800 rounded-lg overflow-hidden bg-[#0B0E14]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-800/60">
                    {parsed.headers.map((header, idx) => {
                      const sampleVal = parsed.rows[0]?.[idx] ?? '';
                      const selectedTarget = mapping[idx] ?? 'ignore';
                      return (
                        <div key={`${header}-${idx}`} className="bg-[#0E1219] p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-200 truncate" title={header}>
                              {header}
                            </span>
                            <span
                              className="text-xs text-slate-500 truncate max-w-[90px]"
                              title={sampleVal}
                            >
                              {sampleVal || '(空)'}
                            </span>
                          </div>
                          <select
                            value={selectedTarget}
                            onChange={(e) =>
                              setMapping({
                                ...mapping,
                                [idx]: e.target.value as CsvTargetField,
                              })
                            }
                            className={`w-full px-2.5 py-1.5 text-xs rounded border bg-[#141822] focus:outline-none focus:border-amber-500 ${
                              selectedTarget === 'ignore'
                                ? 'border-slate-800 text-slate-500'
                                : 'border-amber-500/40 text-amber-200'
                            }`}
                          >
                            {TARGET_FIELD_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Preview Table */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-medium text-slate-300">
                    步驟 2：預覽匯入結果（顯示前 5 筆，共解析 {convertedPreview.length} 筆有效車輛）
                  </h3>
                </div>

                {convertedPreview.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400 border border-slate-800 rounded-lg bg-[#0B0E14]">
                    尚未對應「車輛」欄位或找不到有效資料列。
                  </div>
                ) : (
                  <div className="border border-slate-800 rounded-lg overflow-x-auto bg-[#0B0E14]">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 bg-[#0E1219]">
                          <th className="py-2 px-3">車庫</th>
                          <th className="py-2 px-3">廠牌</th>
                          <th className="py-2 px-3">車輛</th>
                          <th className="py-2 px-3">備註</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {convertedPreview.slice(0, 5).map((v) => (
                          <tr key={v.id}>
                            <td className="py-2 px-3 text-slate-300">{v.garage}</td>
                            <td className="py-2 px-3 text-slate-300">{v.manufacturer || '—'}</td>
                            <td className="py-2 px-3 font-medium text-slate-100">{v.name}</td>
                            <td className="py-2 px-3 text-slate-400 max-w-[260px] truncate">
                              {v.notes || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Import mode */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-[#0B0E14] border border-slate-800">
                <div>
                  <div className="text-xs font-medium text-slate-200">匯入方式</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    目前車庫共有 {existingCount} 輛車，可選擇附加或完全取代
                  </div>
                </div>
                <div className="inline-flex rounded-md border border-slate-700 overflow-hidden shrink-0">
                  <button
                    type="button"
                    onClick={() => setImportMode('append')}
                    className={`px-3.5 py-2 text-xs whitespace-nowrap ${
                      importMode === 'append'
                        ? 'bg-amber-500/20 text-amber-300 font-medium'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    附加至現有車庫
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('replace')}
                    className={`px-3.5 py-2 text-xs border-l border-slate-700 whitespace-nowrap ${
                      importMode === 'replace'
                        ? 'bg-rose-500/20 text-rose-300 font-medium'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    覆蓋取代現有車庫
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-800 bg-[#0E1219]">
          <button
            type="button"
            onClick={resetAndClose}
            className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-slate-100 border border-slate-700 rounded-md hover:bg-slate-800 transition-colors"
          >
            取消
          </button>
          <button
            type="button"
            disabled={!parsed || !hasNameMapped || convertedPreview.length === 0}
            onClick={handleConfirmImport}
            className="px-5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed rounded-md transition-colors"
          >
            確認匯入 {convertedPreview.length > 0 ? `(${convertedPreview.length} 輛)` : ''}
          </button>
        </div>
      </div>
    </div>
  );
};
