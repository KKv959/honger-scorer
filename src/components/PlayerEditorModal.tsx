import React, { useState } from 'react';
import { X } from 'lucide-react';

interface Props {
  title: string;
  initialTitle: string;
  initialPlayers: [string, string, string, string, string];
  knownPlayers: string[];
  confirmLabel: string;
  onClose: () => void;
  onConfirm: (
    sessionTitle: string,
    players: [string, string, string, string, string]
  ) => void;
}

export const PlayerEditorModal: React.FC<Props> = ({
  title,
  initialTitle,
  initialPlayers,
  knownPlayers,
  confirmLabel,
  onClose,
  onConfirm,
}) => {
  const [sessionTitle, setSessionTitle] = useState(initialTitle);
  const [names, setNames] = useState<[string, string, string, string, string]>([
    ...initialPlayers,
  ]);
  const [activeSlot, setActiveSlot] = useState<number>(0);

  const handlePickPreset = (presetName: string) => {
    const existingIdx = names.findIndex((n) => n.trim() === presetName);
    if (existingIdx >= 0) {
      setActiveSlot(existingIdx);
      return;
    }
    const next = [...names] as [string, string, string, string, string];
    next[activeSlot] = presetName;
    setNames(next);
    setActiveSlot((activeSlot + 1) % 5);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = names.map(
      (n, i) => n.trim() || `玩家${String.fromCharCode(65 + i)}`
    ) as [string, string, string, string, string];
    onConfirm(sessionTitle.trim(), cleaned);
  };

  return (
    <div className="sheet-backdrop animate-fade" onClick={onClose}>
      <form
        className="sheet-panel animate-sheet"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSave}
      >
        <div className="sheet-grabber" />
        <div className="sheet-header">
          <span className="sheet-title">{title}</span>
          <button
            type="button"
            className="icon-circle-btn"
            onClick={onClose}
            aria-label="关闭"
          >
            <X size={16} />
          </button>
        </div>

        <div className="field-group">
          <label className="field-label">场次名称</label>
          <input
            className="text-input"
            value={sessionTitle}
            onChange={(e) => setSessionTitle(e.target.value)}
            placeholder="例如：12月22日 晚场"
          />
        </div>

        <div className="field-group">
          <label className="field-label">
            5位玩家名称（当前选中：第 {activeSlot + 1} 位）
          </label>
          <div className="players-input-grid">
            {names.map((name, i) => (
              <input
                key={i}
                className={`text-input ${activeSlot === i ? 'is-active-slot' : ''}`}
                value={name}
                maxLength={8}
                placeholder={`玩家 ${i + 1}`}
                onFocus={() => setActiveSlot(i)}
                onChange={(e) => {
                  const next = [...names] as [string, string, string, string, string];
                  next[i] = e.target.value;
                  setNames(next);
                }}
              />
            ))}
          </div>
        </div>

        {knownPlayers.length > 0 && (
          <div className="field-group">
            <label className="field-label">常用牌友（点一下填入第 {activeSlot + 1} 位）</label>
            <div className="preset-chips">
              {knownPlayers.map((kp) => {
                const used = names.some((n) => n.trim() === kp);
                return (
                  <button
                    key={kp}
                    type="button"
                    className={`preset-chip ${used ? 'used' : ''}`}
                    onClick={() => handlePickPreset(kp)}
                  >
                    {kp}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="btn-row" style={{ marginTop: 4 }}>
          <button type="button" className="full-btn" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="full-btn primary">
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
};
