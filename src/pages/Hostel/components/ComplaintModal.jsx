import React, { useState, useEffect, useRef } from 'react';
import Modal from '../../../components/ui/Modal/Modal';
import FormInput from '../../../components/forms/FormInput/FormInput';
import { AlertCircle } from 'lucide-react';
import './ComplaintModal.css';

const CATEGORIES = [
  'Electrical',
  'Plumbing',
  'Furniture',
  'Internet',
  'Cleanliness',
];

const INITIAL_FORM_STATE = {
  title: '',
  category: 'Electrical',
  description: '',
};

// Controlled form modal for creating a new complaint or editing an open complaint's description
function ComplaintModal({ isOpen, onClose, onSubmit, complaintToEdit }) {
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);
  const [errors, setErrors] = useState({});

  const isEditMode = Boolean(complaintToEdit);

  // Refs to focus the relevant input when the modal opens
  const titleInputRef = useRef(null);
  const descriptionInputRef = useRef(null);

  // Reset form or populate with complaintToEdit when modal opens or complaintToEdit changes
  useEffect(() => {
    if (isOpen) {
      if (complaintToEdit) {
        setFormData({
          title: complaintToEdit.title || '',
          category: complaintToEdit.category || 'Electrical',
          description: complaintToEdit.description || '',
        });
      } else {
        setFormData(INITIAL_FORM_STATE);
      }
      setErrors({});

      // Auto-focus description in edit mode, or title when creating a new complaint
      const timer = setTimeout(() => {
        if (complaintToEdit && descriptionInputRef.current) {
          descriptionInputRef.current.focus();
        } else if (!complaintToEdit && titleInputRef.current) {
          titleInputRef.current.focus();
        }
      }, 50);

      return () => clearTimeout(timer);
    }
  }, [isOpen, complaintToEdit]);

  // Updates a controlled form field and clears its inline validation error
  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: '',
      }));
    }
  }

  // Validates form fields before submission and records any field errors
  function validate() {
    const newErrors = {};

    if (!isEditMode) {
      if (!formData.title.trim()) {
        newErrors.title = 'Complaint title is required.';
      } else if (formData.title.trim().length < 4) {
        newErrors.title = 'Title must be at least 4 characters long.';
      }

      if (!formData.category) {
        newErrors.category = 'Please select a category.';
      }
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Please describe the issue.';
    } else if (formData.description.trim().length < 8) {
      newErrors.description = 'Description must be at least 8 characters long.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  // Validates inputs and passes { title, category, description } to the parent submit handler
  function handleSubmit(e) {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    if (typeof onSubmit === 'function') {
      onSubmit({
        title: formData.title.trim(),
        category: formData.category,
        description: formData.description.trim(),
      });
    }
  }

  const modalTitle = isEditMode
    ? 'Edit Hostel Complaint'
    : 'Submit Hostel Complaint';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      size="md"
      className="hostel-complaint-modal-window"
    >
      <form onSubmit={handleSubmit} className="hostel-complaint-form" noValidate>
        {/* Title */}
        <FormInput
          id="hostel-complaint-title"
          name="title"
          label="Complaint Title"
          value={formData.title}
          onChange={handleChange}
          placeholder="e.g. Ceiling Fan Regulator Malfunctioning"
          error={errors.title}
          required
          disabled={isEditMode}
          inputRef={titleInputRef}
        />

        {/* Category */}
        <div className="form-group hostel-form-group">
          <label htmlFor="hostel-category-select" className="form-label">
            Category <span className="form-required">*</span>
          </label>
          <select
            id="hostel-category-select"
            name="category"
            value={formData.category}
            onChange={handleChange}
            disabled={isEditMode}
            className={`hostel-form-select ${errors.category ? 'error' : ''}`}
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          {errors.category && (
            <div className="form-error" role="alert">
              <AlertCircle size={12} />
              <span>{errors.category}</span>
            </div>
          )}
        </div>

        {/* Description */}
        <div className="form-group hostel-form-group">
          <label htmlFor="hostel-description-textarea" className="form-label">
            Issue Description <span className="form-required">*</span>
          </label>
          <textarea
            ref={descriptionInputRef}
            id="hostel-description-textarea"
            name="description"
            rows={4}
            value={formData.description}
            onChange={handleChange}
            placeholder="Describe the complaint in detail..."
            className={`hostel-form-textarea ${errors.description ? 'error' : ''}`}
          />
          {errors.description && (
            <div className="form-error" role="alert">
              <AlertCircle size={12} />
              <span>{errors.description}</span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="hostel-modal-actions">
          <button
            type="button"
            className="hostel-btn-cancel"
            onClick={onClose}
          >
            Cancel
          </button>
          <button type="submit" className="hostel-btn-submit">
            {isEditMode ? 'Save Changes' : 'Submit Complaint'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default React.memo(ComplaintModal);
