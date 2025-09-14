import React, { useState, useEffect } from 'react';
import { todoAPI } from '../services/api';

const TodoList = () => {
  // State management
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [newTodo, setNewTodo] = useState({ title: '', description: '' });
  const [editingTodo, setEditingTodo] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', description: '' });
  const [submitting, setSubmitting] = useState(false);

  // Load todos on component mount
  useEffect(() => {
    fetchTodos();
  }, []);

  // Clear success message after 3 seconds
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(''), 3000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  // Fetch all todos from backend
  const fetchTodos = async () => {
    try {
      setLoading(true);
      setError('');
      console.log('Fetching todos...');
      
      const response = await todoAPI.getAllTodos();
      console.log('API Response:', response);
      
      // Handle different response structures
      let todosData = [];
      if (Array.isArray(response)) {
        todosData = response;
      } else if (response && response.data && Array.isArray(response.data)) {
        todosData = response.data;
      } else if (response && response.results && Array.isArray(response.results)) {
        todosData = response.results;
      }
      
      setTodos(todosData);
      console.log('Todos loaded:', todosData.length);
      
    } catch (err) {
      console.error('Error fetching todos:', err);
      setError(`Failed to load tasks: ${err.message}`);
      setTodos([]);
    } finally {
      setLoading(false);
    }
  };

  // Add new todo
  const handleAddTodo = async (e) => {
    e.preventDefault();
    
    const title = (newTodo.title || '').trim();
    
    if (!title) {
      setError('Task title is required');
      return;
    }

    try {
      setError('');
      setSuccess('');
      setSubmitting(true);
      console.log('Creating todo:', { title, description: newTodo.description || '' });
      
      const todoData = {
        title,
        description: (newTodo.description || '').trim(),
        completed: false
      };
      
      const response = await todoAPI.createTodo(todoData);
      const newTodoData = response.data || response;
      
      if (newTodoData && newTodoData.id) {
        setTodos(prevTodos => [newTodoData, ...prevTodos]);
        setNewTodo({ title: '', description: '' });
        setSuccess('Task added successfully!');
      }
      
    } catch (err) {
      console.error('Error adding todo:', err);
      setError(`Failed to add task: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  // Delete todo
  const handleDeleteTodo = async (id) => {
    if (!window.confirm('Are you sure you want to delete this task?')) {
      return;
    }

    try {
      setError('');
      setSuccess('');
      console.log('Deleting todo:', id);
      
      await todoAPI.deleteTodo(id);
      setTodos(prevTodos => prevTodos.filter(todo => todo.id !== id));
      setSuccess('Task deleted successfully!');
      
    } catch (err) {
      console.error('Error deleting todo:', err);
      setError(`Failed to delete task: ${err.message}`);
    }
  };

  // Toggle todo completion
  const handleToggleComplete = async (id) => {
    try {
      setError('');
      setSuccess('');
      console.log('Toggling completion for todo:', id);
      
      const response = await todoAPI.toggleComplete(id);
      const updatedTodo = response.data || response;
      
      if (updatedTodo && updatedTodo.id) {
        setTodos(prevTodos => 
          prevTodos.map(t => t.id === id ? updatedTodo : t)
        );
        setSuccess(`Task marked as ${updatedTodo.completed ? 'completed' : 'incomplete'}!`);
      }
      
    } catch (err) {
      console.error('Error toggling todo:', err);
      setError(`Failed to update task: ${err.message}`);
    }
  };

  // Start editing
  const startEditing = (todo) => {
    setEditingTodo(todo.id);
    setEditForm({ 
      title: todo.title || '', 
      description: todo.description || '' 
    });
    setError('');
    setSuccess('');
  };

  // Cancel editing
  const cancelEditing = () => {
    setEditingTodo(null);
    setEditForm({ title: '', description: '' });
    setError('');
  };

  // Save edited todo
  const handleEditTodo = async (e) => {
    e.preventDefault();
    
    const title = (editForm.title || '').trim();
    
    if (!title) {
      setError('Task title is required');
      return;
    }

    try {
      setError('');
      setSuccess('');
      setSubmitting(true);
      console.log('Updating todo:', editingTodo);
      
      const updateData = {
        title,
        description: (editForm.description || '').trim(),
      };
      
      const response = await todoAPI.partialUpdateTodo ? 
        await todoAPI.partialUpdateTodo(editingTodo, updateData) :
        await todoAPI.updateTodo(editingTodo, updateData);
        
      const updatedTodo = response.data || response;
      
      if (updatedTodo && updatedTodo.id) {
        setTodos(prevTodos => 
          prevTodos.map(todo => todo.id === editingTodo ? updatedTodo : todo)
        );
        setEditingTodo(null);
        setEditForm({ title: '', description: '' });
        setSuccess('Task updated successfully!');
      }
      
    } catch (err) {
      console.error('Error updating todo:', err);
      setError(`Failed to update task: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  // Format date
  const formatDate = (dateString) => {
    try {
      if (!dateString) return 'N/A';
      return new Date(dateString).toLocaleDateString();
    } catch (err) {
      return 'Invalid date';
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-lg text-gray-600">Loading your tasks...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-lg p-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold mb-2">Study Tasks</h1>
            <p className="text-blue-100">Organize and track your daily study goals</p>
          </div>
          <button
            onClick={fetchTodos}
            disabled={loading}
            className="bg-white bg-opacity-20 hover:bg-opacity-30 text-white px-4 py-2 rounded-lg transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Success Message */}
      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">
          <div className="flex items-center justify-between">
            <span>✓ {success}</span>
            <button onClick={() => setSuccess('')} className="text-green-500 hover:text-green-700">
              ×
            </button>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          <div className="flex items-center justify-between">
            <span>⚠ {error}</span>
            <button onClick={() => setError('')} className="text-red-500 hover:text-red-700">
              ×
            </button>
          </div>
        </div>
      )}

      {/* Add New Todo Form */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold mb-4">Add New Study Task</h2>
        <form onSubmit={handleAddTodo} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Task Title *
            </label>
            <input
              type="text"
              placeholder="e.g., Study Chapter 5 - Physics"
              value={newTodo.title}
              onChange={(e) => setNewTodo({ ...newTodo, title: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
              disabled={submitting}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description (Optional)
            </label>
            <textarea
              placeholder="Add more details..."
              value={newTodo.description}
              onChange={(e) => setNewTodo({ ...newTodo, description: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows="3"
              disabled={submitting}
            />
          </div>
          <button 
            type="submit" 
            disabled={submitting || !newTodo.title.trim()}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 transition-colors"
          >
            {submitting ? 'Adding...' : 'Add Task'}
          </button>
        </form>
      </div>

      {/* Todo List */}
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold text-gray-900">
          Your Study Tasks ({todos.length})
        </h2>
        
        {todos.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow-sm">
            <div className="text-gray-400 text-6xl mb-4">📝</div>
            <p className="text-xl text-gray-500 mb-2">No study tasks yet!</p>
            <p className="text-gray-400">Add your first task above to get started.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {todos.map(todo => (
              <div 
                key={todo.id} 
                className={`bg-white rounded-lg shadow-sm border p-6 ${
                  todo.completed ? 'bg-gray-50 opacity-75' : ''
                }`}
              >
                {editingTodo === todo.id ? (
                  // Edit Form
                  <form onSubmit={handleEditTodo} className="space-y-4">
                    <input
                      type="text"
                      value={editForm.title}
                      onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                      disabled={submitting}
                    />
                    <textarea
                      value={editForm.description}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      rows="3"
                      disabled={submitting}
                    />
                    <div className="flex space-x-3">
                      <button 
                        type="submit"
                        disabled={submitting || !editForm.title.trim()}
                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400"
                      >
                        {submitting ? 'Saving...' : 'Save'}
                      </button>
                      <button 
                        type="button" 
                        onClick={cancelEditing}
                        disabled={submitting}
                        className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  // Display Todo
                  <div className="flex justify-between items-start">
                    <div className="flex items-start space-x-4 flex-1">
                      <button
                        onClick={() => handleToggleComplete(todo.id)}
                        className={`flex-shrink-0 mt-1 w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                          todo.completed 
                            ? 'bg-green-600 border-green-600 text-white' 
                            : 'border-gray-300 hover:border-green-600'
                        }`}
                      >
                        {todo.completed && '✓'}
                      </button>
                      
                      <div className="flex-1">
                        <h3 className={`text-lg font-medium ${
                          todo.completed ? 'line-through text-gray-500' : 'text-gray-900'
                        }`}>
                          {todo.title}
                        </h3>
                        {todo.description && (
                          <p className={`text-gray-600 mt-1 ${
                            todo.completed ? 'line-through' : ''
                          }`}>
                            {todo.description}
                          </p>
                        )}
                        <div className="text-sm text-gray-400 mt-3">
                          <span>Created: {formatDate(todo.created_at)}</span>
                          {todo.updated_at !== todo.created_at && (
                            <span> • Updated: {formatDate(todo.updated_at)}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2 ml-4">
                      <button
                        onClick={() => startEditing(todo)}
                        disabled={editingTodo !== null}
                        className="px-3 py-1 text-blue-600 hover:bg-blue-50 rounded transition-colors disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteTodo(todo.id)}
                        disabled={editingTodo !== null}
                        className="px-3 py-1 text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Statistics */}
      {todos.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-900">Progress Statistics</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg p-4 text-center">
              <div className="text-3xl font-bold">{todos.length}</div>
              <div className="text-blue-100">Total Tasks</div>
            </div>
            <div className="bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg p-4 text-center">
              <div className="text-3xl font-bold">
                {todos.filter(t => t.completed).length}
              </div>
              <div className="text-green-100">Completed</div>
            </div>
            <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-lg p-4 text-center">
              <div className="text-3xl font-bold">
                {todos.filter(t => !t.completed).length}
              </div>
              <div className="text-orange-100">Pending</div>
            </div>
          </div>
          
          {/* Completion Rate */}
          <div className="mt-6">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-gray-700">Completion Rate</span>
              <span className="text-sm text-gray-500">
                {todos.length > 0 ? Math.round((todos.filter(t => t.completed).length / todos.length) * 100) : 0}%
              </span>
            </div>
            <div className="bg-gray-200 rounded-full h-3">
              <div 
                className="bg-gradient-to-r from-green-500 to-green-600 h-3 rounded-full transition-all duration-500"
                style={{
                  width: `${todos.length > 0 ? (todos.filter(t => t.completed).length / todos.length) * 100 : 0}%`
                }}
              ></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TodoList;