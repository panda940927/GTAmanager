import React, { useEffect, useState } from 'react';
import { Copy, Pencil, Star, Trash2, X } from 'lucide-react';
import { Vehicle } from '../types/vehicle';

interface VehicleDetailDrawerProps {
  vehicle: Vehicle | null;
  onClose: () => void;
  onEdit: (vehicle: Vehicle) => void;
  onDuplicate: (vehicle: Vehicle) => void;
  onDelete: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

export const VehicleDetailDrawer: React.FC<VehicleDetailDrawerProps> = ({
  vehicle,
  onClose,
  onEdit,
  onDuplicate,
  onDelete,
  onToggleFavorite,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
  }, [vehicle?.id]);

  if (!vehicle) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full max-w-md bg-[#11151E] border-l border-slate-800 h-full flex flex-col shadow-2xl">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
              <span>{vehicle.garage || '未分類車庫'}</span>
              {vehicle.manufacturer && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{vehicle.manufacturer}</span>
                </>
              )}
            </div>
            <h2 className="text-xl font-semibold text-slate-100 leading-snug">{vehicle.name}</h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(vehicle.id)}
              aria-label={vehicle.isFavorite ? '取消收藏' : '加入收藏'}
              className="p-2 rounded-md hover:bg-slate-800 transition-colors"
            >
              <Star
                className={`w-4 h-4 ${
                  vehicle.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉詳細資訊"
              className="p-2 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div className="grid grid-cols-2 gap-4 pb-5 border-b border-slate-800/80">
            <div>
              <div className="text-xs text-slate-400 mb-1">停放車庫</div>
              <div className="text-sm font-medium text-slate-100">
                {vehicle.garage || '未分類車庫'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400 mb-1">製造廠牌</div>
              <div className="text-sm font-medium text-slate-100">
                {vehicle.manufacturer || '未填寫'}
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-medium text-slate-400 mb-2">備註</h3>
            <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
              {vehicle.notes || '無備註內容'}
            </p>
          </div>
        </div>

        {/* 底部操作列 */}
        <div className="px-6 py-4 border-t border-slate-800 bg-[#0E1219] flex items-center justify-between gap-2">
          {confirmDelete ? (
            <div className="flex items-center justify-between w-full gap-2">
              <span className="text-xs text-rose-300">確定要從車庫刪除此車？</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 text-xs text-slate-300 hover:text-slate-100 border border-slate-700 rounded-md"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(vehicle.id);
                    onClose();
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-md"
                >
                  確認刪除
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-md transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                刪除
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onDuplicate(vehicle)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 hover:text-slate-100 border border-slate-700 rounded-md hover:bg-slate-800 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  複製新增
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onEdit(vehicle);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  編輯資料
                </button>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};
