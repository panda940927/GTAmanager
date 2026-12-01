import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Move, Pencil, Plus, Trash2, X } from 'lucide-react';
import { GarageItem } from '../types/vehicle';

export interface MergedGarageRow {
  id?: string;
  name: string;
  order: number;
  capacity?: number | null;
  notes?: string;
  vehicleCount: number;
}

interface GarageManagerModalProps {
  open: boolean;
  garages: MergedGarageRow[];
  onClose: () => void;
  onCreateGarage: (name: string, capacity: number | null, notes: string) => Promise<void>;
  onUpdateGarage: (
    garage: MergedGarageRow,
    newName: string,
    newCapacity: number | null,
    newNotes: string
  ) => Promise<void>;
  onReorderGarages: (orderedGarages: MergedGarageRow[]) => Promise<void>;
  onDeleteGarage: (
    garage: MergedGarageRow,
    strategy: 'unassign' | 'deleteVehicles'
  ) => Promise<void>;
}

export const GarageManagerModal: React.FC<GarageManagerModalProps> = ({
  open,
  garages,
  onClose,
  onCreateGarage,
  onUpdateGarage,
  onReorderGarages,
  onDeleteGarage,
}) => {
  const [newName, setNewName] = useState('');
  const [newCapacity, setNewCapacity] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [error, setError] = useState('');

  const [editingName, setEditingName] = useState<string | null>(null);
  const [editNameVal, setEditNameVal] = useState('');
  const [editCapacityVal, setEditCapacityVal] = useState('');
  const [editNotesVal, setEditNotesVal] = useState('');

  const [confirmDeleteName, setConfirmDeleteName] = useState<string | null>(null);
  const [draggingName, setDraggingName] = useState<string | null>(null);
  const [dragOverName, setDragOverName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) {
      setError('請輸入車庫名稱');
      return;
    }
    if (garages.some((g) => g.name.toLowerCase() === clean.toLowerCase())) {
      setError('已存在相同名稱的車庫');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const cap = newCapacity.trim() ? Math.max(1, Number(newCapacity)) : null;
      await onCreateGarage(clean, Number.isFinite(cap as number) ? cap : null, newNotes.trim());
      setNewName('');
      setNewCapacity('');
      setNewNotes('');
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (g: MergedGarageRow) => {
    setEditingName(g.name);
    setEditNameVal(g.name);
    setEditCapacityVal(g.capacity ? String(g.capacity) : '');
    setEditNotesVal(g.notes || '');
    setConfirmDeleteName(null);
  };

  const handleSaveEdit = async (g: MergedGarageRow) => {
    const clean = editNameVal.trim();
    if (!clean) return;
    setBusy(true);
    try {
      const cap = editCapacityVal.trim() ? Math.max(1, Number(editCapacityVal)) : null;
      await onUpdateGarage(g, clean, Number.isFinite(cap as number) ? cap : null, editNotesVal.trim());
      setEditingName(null);
    } finally {
      setBusy(false);
    }
  };

  const moveByOffset = async (index: number, offset: -1 | 1) => {
    const targetIdx = index + offset;
    if (targetIdx < 0 || targetIdx >= garages.length) return;
    const next = [...garages];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    await onReorderGarages(next);
  };

  const handleDrop = async (targetName: string) => {
    if (!draggingName || draggingName === targetName) return;
    const fromIdx = garages.findIndex((g) => g.name === draggingName);
    const toIdx = garages.findIndex((g) => g.name === targetName);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...garages];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setDraggingName(null);
    setDragOverName(null);
    await onReorderGarages(next);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-2xl bg-[#11151E] border border-slate-800 rounded-xl shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">車庫管理與編輯</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              新增、重新命名、設定車位上限或拖曳調整顯示順序（同步更新所屬車輛）
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉車庫管理"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* 新增車庫表單 */}
          <form onSubmit={handleAdd} className="p-4 rounded-lg bg-[#0B0E14] border border-slate-800 space-y-3">
            <h3 className="text-xs font-medium text-slate-300">新增車庫據點</h3>
            {error && (
              <p className="text-xs text-rose-400">{error}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="車庫名稱（例：百車位好麥塢 B1）"
                className="sm:col-span-5 px-3 py-2 text-xs bg-[#11151E] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500"
              />
              <input
                type="number"
                min={1}
                max={1000}
                value={newCapacity}
                onChange={(e) => setNewCapacity(e.target.value)}
                placeholder="車位上限 (選填)"
                className="sm:col-span-3 px-3 py-2 text-xs font-mono-nums bg-[#11151E] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500"
              />
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="備註 (選填)"
                className="sm:col-span-4 px-3 py-2 text-xs bg-[#11151E] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 rounded-md transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                新增車庫
              </button>
            </div>
          </form>

          {/* 現有車庫列表 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>現有車庫（共 {garages.length} 個，可拖曳十字標調整順序）</span>
            </div>

            {garages.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 border border-slate-800 rounded-lg bg-[#0B0E14]">
                尚無任何車庫資料
              </div>
            ) : (
              <div className="border border-slate-800 rounded-lg divide-y divide-slate-800/70 bg-[#0B0E14]">
                {garages.map((g, idx) => {
                  const isEditing = editingName === g.name;
                  const isConfirmingDel = confirmDeleteName === g.name;
                  const isDragOver = dragOverName === g.name && draggingName !== g.name;

                  return (
                    <div
                      key={g.name}
                      draggable={!isEditing}
                      onDragStart={(e) => {
                        setDraggingName(g.name);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (draggingName && draggingName !== g.name) {
                          setDragOverName(g.name);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverName === g.name) setDragOverName(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDrop(g.name);
                      }}
                      onDragEnd={() => {
                        setDraggingName(null);
                        setDragOverName(null);
                      }}
                      className={`p-3 transition-colors ${
                        isDragOver ? 'bg-amber-500/10 ring-1 ring-amber-400' : ''
                      }`}
                    >
                      {isEditing ? (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                              type="text"
                              value={editNameVal}
                              onChange={(e) => setEditNameVal(e.target.value)}
                              className="sm:col-span-5 px-2.5 py-1.5 text-xs bg-[#11151E] border border-amber-500/50 rounded text-slate-100 focus:outline-none"
                              placeholder="車庫名稱"
                            />
                            <input
                              type="number"
                              min={1}
                              max={1000}
                              value={editCapacityVal}
                              onChange={(e) => setEditCapacityVal(e.target.value)}
                              className="sm:col-span-3 px-2.5 py-1.5 text-xs font-mono-nums bg-[#11151E] border border-slate-700 rounded text-slate-100 focus:outline-none"
                              placeholder="車位上限"
                            />
                            <input
                              type="text"
                              value={editNotesVal}
                              onChange={(e) => setEditNotesVal(e.target.value)}
                              className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-[#11151E] border border-slate-700 rounded text-slate-100 focus:outline-none"
                              placeholder="備註"
                            />
                          </div>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingName(null)}
                              className="px-2.5 py-1 text-xs text-slate-400 hover:text-slate-200"
                            >
                              取消
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSaveEdit(g)}
                              className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded"
                            >
                              <Check className="w-3.5 h-3.5" />
                              儲存
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              title="拖曳調整順序"
                              className="p-1 text-slate-500 hover:text-slate-300 cursor-grab active:cursor-grabbing shrink-0"
                            >
                              <Move className="w-3.5 h-3.5" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-slate-100 truncate">
                                  {g.name}
                                </span>
                                <span className="text-xs font-mono-nums text-amber-400 shrink-0">
                                  {g.capacity
                                    ? `${g.vehicleCount} / ${g.capacity} 輛`
                                    : `${g.vehicleCount} 輛`}
                                </span>
                              </div>
                              {g.notes && (
                                <p className="text-xs text-slate-500 truncate mt-0.5">{g.notes}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveByOffset(idx, -1)}
                              title="上移"
                              className="p-1.5 rounded text-slate-500 hover:text-slate-200 disabled:opacity-30 hover:bg-slate-800"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === garages.length - 1}
                              onClick={() => moveByOffset(idx, 1)}
                              title="下移"
                              className="p-1.5 rounded text-slate-500 hover:text-slate-200 disabled:opacity-30 hover:bg-slate-800"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(g)}
                              title="編輯車庫"
                              className="p-1.5 rounded text-slate-400 hover:text-amber-300 hover:bg-slate-800"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteName(isConfirmingDel ? null : g.name)
                              }
                              title="刪除車庫"
                              className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {isConfirmingDel && (
                        <div className="mt-2.5 pt-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-rose-300">
                            {g.vehicleCount > 0
                              ? `車庫內尚有 ${g.vehicleCount} 輛車，如何處理？`
                              : `確定要刪除「${g.name}」嗎？`}
                          </span>
                          <div className="flex items-center gap-2">
                            {g.vehicleCount > 0 ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    try {
                                      await onDeleteGarage(g, 'unassign');
                                      setConfirmDeleteName(null);
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                  className="px-2.5 py-1 text-xs rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                                >
                                  車輛移至未分類
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    try {
                                      await onDeleteGarage(g, 'deleteVehicles');
                                      setConfirmDeleteName(null);
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                  className="px-2.5 py-1 text-xs rounded bg-rose-600 hover:bg-rose-500 text-white"
                                >
                                  連同車輛刪除
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  setBusy(true);
                                  try {
                                    await onDeleteGarage(g, 'unassign');
                                    setConfirmDeleteName(null);
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                                className="px-2.5 py-1 text-xs rounded bg-rose-600 hover:bg-rose-500 text-white"
                              >
                                確認刪除
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteName(null)}
                              className="px-2 py-1 text-xs text-slate-400 hover:text-slate-200"
                            >
                              取消
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end px-6 py-3.5 border-t border-slate-800 bg-[#0E1219]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-200 border border-slate-700 hover:bg-slate-800 rounded-md transition-colors"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
};
