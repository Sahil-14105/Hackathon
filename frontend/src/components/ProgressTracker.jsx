import React, { useState, useEffect } from 'react';
import SubjectCard from './SubjectCard';
import { subjectAPI, topicAPI } from '../services/api';

const ProgressTracker = () => {
  // State management
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modal states
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);
  const [subjectForm, setSubjectForm] = useState({
    name: '',
    description: '',
    color: '#3B82F6'
  });

  // Available colors for subjects
  const colors = [
    '#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6',
    '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1'
  ];

  // Fetch subjects data from API
  const fetchSubjects = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await subjectAPI.getAll();
      
      // Handle different possible response structures
      let subjectsData;
      
      if (response && response.data) {
        subjectsData = response.data;
      } else if (Array.isArray(response)) {
        subjectsData = response;
      } else if (response && Array.isArray(response.results)) {
        subjectsData = response.results;
      } else {
        subjectsData = response;
      }
      
      if (Array.isArray(subjectsData)) {
        setSubjects(subjectsData);
      } else {
        setSubjects([]);
        if (subjectsData === null || subjectsData === undefined) {
          setError('No data received from server. Make sure the backend is running.');
        } else {
          setError(`Invalid data format received: expected array, got ${typeof subjectsData}`);
        }
      }
    } catch (err) {
      console.error('Error fetching subjects:', err);
      if (err.message.includes('Network error')) {
        setError('Cannot connect to server. Make sure the Django backend is running on http://localhost:8000');
      } else {
        setError(`Failed to load subjects: ${err.message}`);
      }
      setSubjects([]);
    } finally {
      setLoading(false);
    }
  };

  // Load data on component mount
  useEffect(() => {
    fetchSubjects();
  }, []);

  // Calculate overall statistics
  const calculateStats = () => {
    const totalSubjects = subjects.length;
    const totalTopics = subjects.reduce((acc, subject) => acc + (subject.total_topics || 0), 0);
    const totalCompleted = subjects.reduce((acc, subject) => acc + (subject.completed_topics || 0), 0);
    const overallPercentage = totalTopics > 0 ? Math.round((totalCompleted / totalTopics) * 100) : 0;

    return {
      totalSubjects,
      totalTopics,
      totalCompleted,
      overallPercentage
    };
  };

  const stats = calculateStats();

  // Subject management functions
  const handleCreateSubject = async (e) => {
    e.preventDefault();
    if (!subjectForm.name.trim()) return;

    try {
      await subjectAPI.create({
        name: subjectForm.name.trim(),
        description: subjectForm.description.trim(),
        color: subjectForm.color
      });
      
      // Refresh subjects list
      await fetchSubjects();
      
      // Reset form and close modal
      setSubjectForm({ name: '', description: '', color: '#3B82F6' });
      setShowSubjectModal(false);
    } catch (err) {
      console.error('Error creating subject:', err);
      // Don't show error in UI for better UX, just log it
    }
  };

  const handleUpdateSubject = async (e) => {
    e.preventDefault();
    if (!subjectForm.name.trim() || !editingSubject) return;

    try {
      await subjectAPI.update(editingSubject.id, {
        name: subjectForm.name.trim(),
        description: subjectForm.description.trim(),
        color: subjectForm.color
      });
      
      // Refresh subjects list
      await fetchSubjects();
      
      // Reset form and close modal
      setSubjectForm({ name: '', description: '', color: '#3B82F6' });
      setEditingSubject(null);
      setShowSubjectModal(false);
    } catch (err) {
      console.error('Error updating subject:', err);
      // Don't show error in UI for better UX, just log it
    }
  };

  const handleDeleteSubject = async (subjectId) => {
    if (!window.confirm('Are you sure you want to delete this subject and all its topics?')) {
      return;
    }

    try {
      await subjectAPI.delete(subjectId);
      // Refresh subjects list
      await fetchSubjects();
    } catch (err) {
      console.error('Error deleting subject:', err);
      // Don't show error in UI for better UX, just log it
    }
  };

  const handleEditSubject = (subject) => {
    setEditingSubject(subject);
    setSubjectForm({
      name: subject.name,
      description: subject.description || '',
      color: subject.color
    });
    setShowSubjectModal(true);
  };

  // Topic management functions
  const handleAddTopic = async (subjectId, topicName) => {
    try {
      const newTopic = await topicAPI.create({
        subject: subjectId,
        name: topicName.trim(),
        completed: false
      });
      
      // Refresh subjects list to get updated topic counts and topics array
      await fetchSubjects();
      return newTopic;
    } catch (err) {
      console.error('Error adding topic:', err);
      throw err; // Re-throw to let SubjectCard handle the error
    }
  };

  const handleDeleteTopic = async (subjectId, topicId) => {
    try {
      await topicAPI.delete(topicId);
      
      // Refresh subjects list to get updated topic counts and topics array
      await fetchSubjects();
    } catch (err) {
      console.error('Error deleting topic:', err);
      throw err; // Re-throw to let SubjectCard handle the error
    }
  };

  const handleToggleTopicComplete = async (subjectId, topicId) => {
    try {
      await topicAPI.toggleComplete(topicId);
      
      // Refresh subjects list to get updated completion counts
      await fetchSubjects();
    } catch (err) {
      console.error('Error toggling topic completion:', err);
      throw err; // Re-throw to let SubjectCard handle the error
    }
  };

  // Modal handlers
  const openSubjectModal = () => {
    setEditingSubject(null);
    setSubjectForm({ name: '', description: '', color: '#3B82F6' });
    setShowSubjectModal(true);
  };

  const closeModal = () => {
    setShowSubjectModal(false);
    setEditingSubject(null);
    setSubjectForm({ name: '', description: '', color: '#3B82F6' });
  };

  // Error display component
  const ErrorMessage = ({ message, onClose }) => (
    <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center">
          <div className="text-red-400 mr-3">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
          </div>
          <p className="text-red-700">{message}</p>
        </div>
        <button
          onClick={onClose}
          className="text-red-400 hover:text-red-600"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
    </div>
  );

  // Loading spinner component
  const LoadingSpinner = () => (
    <div className="flex justify-center items-center py-12">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
      <span className="ml-3 text-gray-600">Loading subjects...</span>
    </div>
  );

  // Main render
  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white rounded-lg p-6 mb-8">
        <h1 className="text-3xl font-bold mb-2">📊 Progress Tracker</h1>
        <p className="text-indigo-100">Track your study progress across subjects and topics</p>
      </div>

      {/* Error Message - Only show connection errors */}
      {error && error.includes('connect') && (
        <ErrorMessage 
          message={error} 
          onClose={() => setError(null)} 
        />
      )}

      {/* Loading State */}
      {loading && <LoadingSpinner />}

      {/* Content (only show when not loading) */}
      {!loading && (
        <>
          {/* Overall Statistics */}
          {stats.totalSubjects > 0 && (
            <div className="bg-white rounded-lg shadow-md p-6 mb-8">
              <h2 className="text-xl font-semibold mb-4">Overall Progress</h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">{stats.totalSubjects}</div>
                  <div className="text-sm text-gray-600">Subjects</div>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">{stats.totalTopics}</div>
                  <div className="text-sm text-gray-600">Total Topics</div>
                </div>
                <div className="text-center p-4 bg-purple-50 rounded-lg">
                  <div className="text-2xl font-bold text-purple-600">{stats.totalCompleted}</div>
                  <div className="text-sm text-gray-600">Completed</div>
                </div>
                <div className="text-center p-4 bg-yellow-50 rounded-lg">
                  <div className="text-2xl font-bold text-yellow-600">{stats.overallPercentage}%</div>
                  <div className="text-sm text-gray-600">Progress</div>
                </div>
              </div>
              
              {/* Overall Progress Bar */}
              <div className="w-full bg-gray-200 rounded-full h-4">
                <div 
                  className="bg-gradient-to-r from-indigo-500 to-purple-600 h-4 rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${stats.overallPercentage}%` }}
                />
              </div>
            </div>
          )}

          {/* Add Subject Button */}
          <div className="mb-6">
            <button
              onClick={openSubjectModal}
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-bold py-3 px-6 rounded-lg transition-all duration-200 transform hover:scale-105 shadow-lg"
            >
              ➕ Add New Subject
            </button>
          </div>

          {/* Subjects Grid */}
          {subjects.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <div className="text-6xl mb-4">📚</div>
              <p className="text-lg">No subjects yet!</p>
              <p>Add your first subject to start tracking progress.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {subjects.map(subject => (
                <SubjectCard
                  key={subject.id}
                  subject={subject}
                  onDeleteSubject={handleDeleteSubject}
                  onAddTopic={handleAddTopic}
                  onDeleteTopic={handleDeleteTopic}
                  onToggleTopicComplete={handleToggleTopicComplete}
                  onEditSubject={handleEditSubject}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Subject Modal */}
      {showSubjectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h2 className="text-xl font-bold mb-4">
              {editingSubject ? 'Edit Subject' : 'Add New Subject'}
            </h2>
            
            <form onSubmit={editingSubject ? handleUpdateSubject : handleCreateSubject}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Subject Name *
                </label>
                <input
                  type="text"
                  value={subjectForm.name}
                  onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                  placeholder="e.g., Mathematics, Physics, History"
                />
              </div>
              
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  value={subjectForm.description}
                  onChange={(e) => setSubjectForm({ ...subjectForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows="3"
                  placeholder="Optional description..."
                />
              </div>
              
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Color Theme
                </label>
                <div className="flex flex-wrap gap-2">
                  {colors.map(color => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSubjectForm({ ...subjectForm, color })}
                      className={`w-8 h-8 rounded-full border-2 transition-all duration-200 ${
                        subjectForm.color === color ? 'border-gray-800 scale-110' : 'border-gray-300'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
              
              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="flex-1 bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded-md transition-colors duration-200"
                >
                  {editingSubject ? 'Update Subject' : 'Create Subject'}
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 font-bold py-2 px-4 rounded-md transition-colors duration-200"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProgressTracker;