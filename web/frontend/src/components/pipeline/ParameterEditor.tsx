import { getStep } from '../../core/steps';
import type { PipelineNode } from '../../types';

interface ParameterEditorProps {
  node: PipelineNode;
  onChange: (id: string, params: Record<string, unknown>) => void;
}

export function ParameterEditor({ node, onChange }: ParameterEditorProps) {
  const step = getStep(node.type);

  if (!step) {
    return (
      <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
        Unknown step type
      </div>
    );
  }

  const handleChange = (name: string, value: unknown) => {
    onChange(node.id, { ...node.parameters, [name]: value });
  };

  const getValue = (name: string, defaultValue: unknown): unknown => {
    return node.parameters[name] !== undefined
      ? node.parameters[name]
      : defaultValue;
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <div
          className="text-xs font-medium"
          style={{ color: 'var(--text-primary)' }}
        >
          {node.name}
        </div>
        <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {node.description}
        </div>
      </div>

      <div className="space-y-3">
        {step.parameters.map((param) => {
          const val = getValue(param.name, param.default);

          return (
            <div key={param.name} className="space-y-1.5">
              <label
                className="text-xs font-medium block"
                style={{ color: 'var(--text-primary)' }}
              >
                {param.name}
              </label>

              {(param.type === 'number' || param.type === 'range') && (
                <input
                  type="number"
                  value={Number(val)}
                  min={param.min}
                  max={param.max}
                  step={param.step ?? 'any'}
                  onChange={(e) =>
                    handleChange(
                      param.name,
                      e.target.value === '' ? '' : e.target.valueAsNumber
                    )
                  }
                  className="w-full px-2 py-1.5 rounded text-xs border outline-none focus:border-[var(--accent)] transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-primary)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                />
              )}

              {param.type === 'boolean' && (
                <button
                  onClick={() => handleChange(param.name, !Boolean(val))}
                  className="relative w-10 h-5 rounded-full transition-colors"
                  style={{
                    backgroundColor: Boolean(val) ? 'var(--accent)' : '#4B5563',
                  }}
                >
                  <div
                    className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform"
                    style={{ left: Boolean(val) ? '20px' : '2px' }}
                  />
                </button>
              )}

              {param.type === 'string' && (
                <input
                  type="text"
                  value={String(val ?? '')}
                  onChange={(e) => handleChange(param.name, e.target.value)}
                  className="w-full px-2 py-1.5 rounded text-xs border outline-none focus:border-[var(--accent)] transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-primary)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                />
              )}

              {param.type === 'select' && (
                <select
                  value={String(val ?? '')}
                  onChange={(e) => handleChange(param.name, e.target.value)}
                  className="w-full px-2 py-1.5 rounded text-xs border outline-none focus:border-[var(--accent)] transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-primary)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {param.options?.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              )}

              {param.description && (
                <div
                  className="text-[10px]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {param.description}
                </div>
              )}
            </div>
          );
        })}

        {step.parameters.length === 0 && (
          <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            No configurable parameters
          </div>
        )}
      </div>
    </div>
  );
}
