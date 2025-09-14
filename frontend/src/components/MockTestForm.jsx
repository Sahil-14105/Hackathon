import React, { useState, useEffect, memo, useCallback } from 'react';
import { mockTestAPI } from '../services/api';

const MockTestForm = memo(({ onTestAdded, onCancel, editData = null, isVisible = true }) => {
  // Initialize form data properly and only once
  const [formData, setFormData] = useState(() => ({
    date: new Date().toISOString().split('T')[0],
    subject: '',
    score: '',
    accuracy: '',
    weak_areas: ''
  }));
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Update form data when editData changes - use useEffect to prevent re-renders
  useEffect(() => {
    if (editData) {
      setFormData({
        date: editData.date ? new Date(editData.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        subject: editData.subject || '',
        score: editData.score ? editData.score.toString() : '',
        accuracy: editData.accuracy ? editData.accuracy.toString() : '',
        weak_areas: editData.weak_areas || ''
      });
    } else {
      // Reset form for new test
      setFormData({
        date: new Date().toISOString().split('T')[0],
        subject: '',
        score: '',
        accuracy: '',
        weak_areas: ''
      });
    }
    // Clear messages when switching between edit/new
    setError('');
    setSuccessMessage('');
  }, [editData]);

  // Memoized submit handler to prevent re-creation
  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccessMessage('');

    try {
      // Validate form data
      if (!formData.subject.trim()) {
        throw new Error('Subject is required');
      }
      if (!formData.score || isNaN(formData.score) || formData.score < 0 || formData.score > 100) {
        throw new Error('Score must be between 0 and 100');
      }
      if (!formData.accuracy || isNaN(formData.accuracy) || formData.accuracy < 0 || formData.accuracy > 100) {
        throw new Error('Accuracy must be between 0 and 100');
      }

      const testData = {
        date: formData.date,
        subject: formData.subject.trim(),
        score: parseInt(formData.score),
        accuracy: parseFloat(formData.accuracy),
        weak_areas: formData.weak_areas.trim()
      };

      let newTest;
      if (editData) {
        newTest = await mockTestAPI.update(editData.id, testData);
        setSuccessMessage('Mock test updated successfully!');
      } else {
        newTest = await mockTestAPI.create(testData);
        setSuccessMessage('Mock test added successfully!');
        
        // Reset form only for new tests
        setFormData({
          date: new Date().toISOString().split('T')[0],
          subject: '',
          score: '',
          accuracy: '',
          weak_areas: ''
        });
      }

      if (onTestAdded) {
        onTestAdded(newTest);
      }
      
    } catch (err) {
      console.error('Error saving mock test:', err);
      setError(err.message || 'Failed to save mock test');
    } finally {
      setLoading(false);
    }
  }, [formData, editData, onTestAdded]);

  // Stable input change handler - Fixed to prevent unnecessary re-renders
  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    
    // Clear messages when user starts typing
    if (error) setError('');
    if (successMessage) setSuccessMessage('');
  }, [error, successMessage]);

  // Stable reset handler
  const handleReset = useCallback(() => {
    if (editData) {
      setFormData({
        date: editData.date ? new Date(editData.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        subject: editData.subject || '',
        score: editData.score ? editData.score.toString() : '',
        accuracy: editData.accuracy ? editData.accuracy.toString() : '',
        weak_areas: editData.weak_areas || ''
      });
    } else {
      setFormData({
        date: new Date().toISOString().split('T')[0],
        subject: '',
        score: '',
        accuracy: '',
        weak_areas: ''
      });
    }
    setError('');
    setSuccessMessage('');
  }, [editData]);

  // Don't render if not visible
  if (!isVisible) {
    return null;
  }

  return (
    <div className="bg-white p-6 rounded-lg shadow-md border-2 border-blue-200">
      <h3 className="text-xl font-bold mb-4 text-gray-800">
        {editData ? 'Edit Mock Test' : 'Add New Mock Test'}
      </h3>
      
      {error && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          {error}
        </div>
      )}
      
      {successMessage && (
        <div className="mb-4 p-3 bg-green-100 border border-green-400 text-green-700 rounded">
          {successMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              name="date"
              value={formData.date}
              onChange={handleInputChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Subject <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="subject"
              value={formData.subject}
              onChange={handleInputChange}
              required
              placeholder="e.g., Mathematics, Physics, Chemistry"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Score (%) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              name="score"
              value={formData.score}
              onChange={handleInputChange}
              required
              min="0"
              max="100"
              placeholder="85"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Accuracy (%) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              name="accuracy"
              value={formData.accuracy}
              onChange={handleInputChange}
              required
              min="0"
              max="100"
              step="0.01"
              placeholder="87.5"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Weak Areas (Optional)
          </label>
          <textarea
            name="weak_areas"
            value={formData.weak_areas}
            onChange={handleInputChange}
            rows="3"
            placeholder="e.g., Algebra, Thermodynamics, Organic Chemistry"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-vertical transition-colors"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 bg-blue-500 text-white py-2 px-4 rounded-md hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
          >
            {loading ? (editData ? 'Updating...' : 'Adding...') : (editData ? 'Update Mock Test' : 'Add Mock Test')}
          </button>
          
          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 disabled:opacity-50 transition-all duration-200"
          >
            Reset
          </button>
          
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 disabled:opacity-50 transition-all duration-200"
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
});

MockTestForm.displayName = 'MockTestForm';

export default MockTestForm;