import { Plus, Trash2 } from 'lucide-react';
import Button from '../common/Button';
import Input from '../common/Input';
import './TechSpecsEditor.css';

export function TechSpecsEditor({ specs = [], onChange }) {
  const handleAddRow = () => {
    onChange([...specs, { label: '', value: '', unit: '' }]);
  };

  const handleRemoveRow = (index) => {
    onChange(specs.filter((_, i) => i !== index));
  };

  const handleFieldChange = (index, field, val) => {
    const updated = specs.map((item, i) =>
      i === index ? { ...item, [field]: val } : item
    );
    onChange(updated);
  };

  return (
    <div className="tech-specs-editor">
      <div className="flex items-center justify-between">
        <span className="form-label">Technical Specifications</span>
        <Button type="button" variant="secondary" size="sm" onClick={handleAddRow}>
          <Plus size={14} />
          <span>Add Spec</span>
        </Button>
      </div>

      {specs.length === 0 ? (
        <p className="text-muted" style={{ fontSize: '0.82rem' }}>
          No technical specifications added yet. Click &quot;Add Spec&quot; to add rows.
        </p>
      ) : (
        specs.map((spec, idx) => (
          <div key={idx} className="tech-spec-row">
            <Input
              placeholder="Parameter (e.g., Capacity)"
              value={spec.label}
              onChange={(e) => handleFieldChange(idx, 'label', e.target.value)}
            />
            <Input
              placeholder="Value (e.g., 500)"
              value={spec.value}
              onChange={(e) => handleFieldChange(idx, 'value', e.target.value)}
            />
            <Input
              placeholder="Unit (e.g., kg/hr)"
              value={spec.unit || ''}
              onChange={(e) => handleFieldChange(idx, 'unit', e.target.value)}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleRemoveRow(idx)}
              title="Remove specification"
            >
              <Trash2 size={15} className="text-danger" />
            </Button>
          </div>
        ))
      )}
    </div>
  );
}

export default TechSpecsEditor;
