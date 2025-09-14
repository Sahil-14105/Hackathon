// src/services/api.js

// ----------------------
// Base API Request Helper - ENHANCED
// ----------------------
const API_BASE_URL = 'http://localhost:8000/api';

const apiRequest = async (endpoint, options = {}) => {
  try {
    console.log(`Making API request: ${options.method || 'GET'} ${API_BASE_URL}${endpoint}`);
    console.log('Request options:', options);

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });

    console.log('Response status:', response.status);
    console.log('Response headers:', Object.fromEntries(response.headers.entries()));

    // Handle different success status codes
    if (response.ok) {
      // For DELETE requests, return success status if no content
      if (response.status === 204) {
        console.log('DELETE successful - no content');
        return { success: true, status: response.status };
      }
      
      // For other successful requests, try to parse JSON
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const data = await response.json();
        console.log('Response data:', data);
        return data;
      }
      
      // If no JSON content, return success status
      return { success: true, status: response.status };
    }

    // Handle error responses
    let errorData = {};
    try {
      const text = await response.text();
      console.log('Error response text:', text);
      if (text) {
        try {
          errorData = JSON.parse(text);
        } catch (parseError) {
          errorData = { error: text };
        }
      } else {
        errorData = { error: response.statusText };
      }
    } catch (e) {
      console.error('Error parsing error response:', e);
      errorData = { error: response.statusText };
    }

    console.error('API Error:', errorData);
    throw new Error(errorData.error || errorData.detail || errorData.message || `HTTP ${response.status}: ${response.statusText}`);
  } catch (error) {
    console.error('API request error:', error);
    
    // Re-throw with more specific error message if it's a network error
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error('Network error: Unable to connect to server. Please check if the server is running.');
    }
    
    throw error;
  }
};

// ----------------------
// Subject API - FIXED
// ----------------------
export const subjectAPI = {
  // Get all subjects
  getAll: async () => {
    try {
      console.log('Fetching all subjects...');
      const data = await apiRequest('/subjects/');
      console.log('Subjects fetched successfully:', data);
      
      // Ensure we always return an array
      if (Array.isArray(data)) {
        return data;
      } else if (data && Array.isArray(data.results)) {
        return data.results;
      } else if (data && data.success && Array.isArray(data.data)) {
        return data.data;
      } else {
        console.warn('Unexpected data format, returning empty array:', data);
        return [];
      }
    } catch (error) {
      console.error('Error fetching subjects:', error);
      throw error;
    }
  },
  
  // Get single subject
  get: async (id) => {
    if (!id) {
      throw new Error('Subject ID is required');
    }
    try {
      console.log(`Fetching subject with ID: ${id}`);
      const data = await apiRequest(`/subjects/${id}/`);
      console.log('Subject fetched successfully:', data);
      return data;
    } catch (error) {
      console.error(`Error fetching subject ${id}:`, error);
      throw error;
    }
  },
  
  // Create a new subject
  create: async (data) => {
    try {
      console.log('Creating subject with data:', data);
      
      // Validate data
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid data provided');
      }
      if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
        throw new Error('Subject name is required and cannot be empty');
      }

      // Clean and format data
      const cleanData = {
        name: data.name.trim(),
        description: data.description ? data.description.trim() : '',
        color: data.color || '#3B82F6'
      };

      console.log('Cleaned data for creation:', cleanData);
      
      const result = await apiRequest('/subjects/', { 
        method: 'POST', 
        body: JSON.stringify(cleanData) 
      });
      
      console.log('Subject created successfully:', result);
      return result;
    } catch (error) {
      console.error('Error creating subject:', error);
      throw error;
    }
  },
  
  // Update a subject (full update)
  update: async (id, data) => {
    try {
      console.log(`Updating subject ${id} with data:`, data);
      
      if (!id) {
        throw new Error('Subject ID is required for update');
      }
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid data provided');
      }

      // Clean and format data
      const cleanData = {
        name: data.name ? data.name.trim() : undefined,
        description: data.description !== undefined ? data.description.trim() : undefined,
        color: data.color || undefined
      };

      // Remove undefined values
      Object.keys(cleanData).forEach(key => {
        if (cleanData[key] === undefined) {
          delete cleanData[key];
        }
      });

      console.log('Cleaned data for update:', cleanData);
      
      const result = await apiRequest(`/subjects/${id}/`, { 
        method: 'PUT', 
        body: JSON.stringify(cleanData) 
      });
      
      console.log('Subject updated successfully:', result);
      return result;
    } catch (error) {
      console.error(`Error updating subject ${id}:`, error);
      throw error;
    }
  },
  
  // Partially update a subject
  partialUpdate: async (id, data) => {
    try {
      console.log(`Partially updating subject ${id} with data:`, data);
      
      if (!id) {
        throw new Error('Subject ID is required for update');
      }
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid data provided');
      }

      const result = await apiRequest(`/subjects/${id}/`, { 
        method: 'PATCH', 
        body: JSON.stringify(data) 
      });
      
      console.log('Subject partially updated successfully:', result);
      return result;
    } catch (error) {
      console.error(`Error partially updating subject ${id}:`, error);
      throw error;
    }
  },
  
  // Delete a subject
  delete: async (id) => {
    try {
      console.log(`Deleting subject with ID: ${id}`);
      
      if (!id) {
        throw new Error('Subject ID is required for deletion');
      }
      
      const result = await apiRequest(`/subjects/${id}/`, { method: 'DELETE' });
      console.log('Subject deleted successfully:', result);
      return result;
    } catch (error) {
      console.error(`Error deleting subject ${id}:`, error);
      throw error;
    }
  }
};

// ----------------------
// Topic API - FIXED WITH REVISION FUNCTIONS
// ----------------------
export const topicAPI = {
  // Get all topics
  getAll: async () => {
    try {
      console.log('Fetching all topics...');
      const data = await apiRequest('/topics/');
      console.log('Topics fetched successfully:', data);
      
      // Ensure we always return an array
      if (Array.isArray(data)) {
        return data;
      } else if (data && Array.isArray(data.results)) {
        return data.results;
      } else {
        console.warn('Unexpected data format, returning empty array:', data);
        return [];
      }
    } catch (error) {
      console.error('Error fetching topics:', error);
      throw error;
    }
  },
  
  // Get topics for a specific subject
  getBySubject: async (subjectId) => {
    try {
      console.log(`Fetching topics for subject ${subjectId}...`);
      const data = await apiRequest(`/topics/?subject=${subjectId}`);
      console.log('Topics fetched successfully:', data);
      
      if (Array.isArray(data)) {
        return data;
      } else if (data && Array.isArray(data.results)) {
        return data.results;
      } else {
        return [];
      }
    } catch (error) {
      console.error('Error fetching topics by subject:', error);
      throw error;
    }
  },
  
  // Get single topic
  get: async (id) => {
    if (!id) {
      throw new Error('Topic ID is required');
    }
    try {
      console.log(`Fetching topic with ID: ${id}`);
      const data = await apiRequest(`/topics/${id}/`);
      console.log('Topic fetched successfully:', data);
      return data;
    } catch (error) {
      console.error(`Error fetching topic ${id}:`, error);
      throw error;
    }
  },
  
  // Create a new topic
  create: async (data) => {
    try {
      console.log('Creating topic with data:', data);
      
      // Validate data
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid data provided');
      }
      if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
        throw new Error('Topic name is required and cannot be empty');
      }
      if (!data.subject) {
        throw new Error('Subject is required for topic');
      }

      // Clean and format data
      const cleanData = {
        name: data.name.trim(),
        description: data.description ? data.description.trim() : '',
        subject: data.subject,
        completed: data.completed || false
      };

      console.log('Cleaned data for creation:', cleanData);
      
      const result = await apiRequest('/topics/', { 
        method: 'POST', 
        body: JSON.stringify(cleanData) 
      });
      
      console.log('Topic created successfully:', result);
      return result;
    } catch (error) {
      console.error('Error creating topic:', error);
      throw error;
    }
  },
  
  // Update a topic (full update)
  update: async (id, data) => {
    try {
      console.log(`Updating topic ${id} with data:`, data);
      
      if (!id) {
        throw new Error('Topic ID is required for update');
      }
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid data provided');
      }

      // Clean and format data
      const cleanData = {
        name: data.name ? data.name.trim() : undefined,
        description: data.description !== undefined ? data.description.trim() : undefined,
        subject: data.subject || undefined,
        completed: data.completed !== undefined ? data.completed : undefined
      };

      // Remove undefined values
      Object.keys(cleanData).forEach(key => {
        if (cleanData[key] === undefined) {
          delete cleanData[key];
        }
      });

      console.log('Cleaned data for update:', cleanData);
      
      const result = await apiRequest(`/topics/${id}/`, { 
        method: 'PUT', 
        body: JSON.stringify(cleanData) 
      });
      
      console.log('Topic updated successfully:', result);
      return result;
    } catch (error) {
      console.error(`Error updating topic ${id}:`, error);
      throw error;
    }
  },
  
  // Toggle topic completion
  toggleComplete: async (id) => {
    try {
      console.log(`Toggling completion for topic ${id}`);
      
      if (!id) {
        throw new Error('Topic ID is required to toggle completion');
      }
      
      const result = await apiRequest(`/topics/${id}/toggle_complete/`, { 
        method: 'PATCH' 
      });
      
      console.log('Topic completion toggled successfully:', result);
      return result;
    } catch (error) {
      console.error(`Error toggling topic completion ${id}:`, error);
      throw error;
    }
  },
  
  // Delete a topic
  delete: async (id) => {
    try {
      console.log(`Deleting topic with ID: ${id}`);
      
      if (!id) {
        throw new Error('Topic ID is required for deletion');
      }
      
      const result = await apiRequest(`/topics/${id}/`, { method: 'DELETE' });
      console.log('Topic deleted successfully:', result);
      return result;
    } catch (error) {
      console.error(`Error deleting topic ${id}:`, error);
      throw error;
    }
  },
  
  // MISSING REVISION FUNCTIONS - ADDED
  // Get topics due for revision
  getDueForRevision: async () => {
    try {
      console.log('Fetching topics due for revision...');
      const data = await apiRequest('/topics/due_for_revision/');
      console.log('Due revision topics fetched successfully:', data);
      return data;
    } catch (error) {
      console.error('Error fetching topics due for revision:', error);
      throw error;
    }
  },
  
  // Complete a revision for a topic
  completeRevision: async (topicId, revisionData = {}) => {
    try {
      console.log(`Completing revision for topic ${topicId} with data:`, revisionData);
      
      if (!topicId) {
        throw new Error('Topic ID is required to complete revision');
      }
      
      const result = await apiRequest(`/topics/${topicId}/mark_revision_complete/`, { 
        method: 'POST',
        body: JSON.stringify(revisionData)
      });
      
      console.log('Revision completed successfully:', result);
      return result;
    } catch (error) {
      console.error(`Error completing revision for topic ${topicId}:`, error);
      throw error;
    }
  }
};

// ----------------------
// Mock Test API - COMPREHENSIVE FIX
// ----------------------
export const mockTestAPI = {
  // Get all mock tests
  getAll: async () => {
    try {
      console.log('Fetching all mock tests...');
      const data = await apiRequest('/mocktests/');
      console.log('Mock tests fetched successfully:', data);
      
      // Ensure we always return an array
      if (Array.isArray(data)) {
        return data;
      } else if (data && Array.isArray(data.results)) {
        return data.results;
      } else if (data && data.success && Array.isArray(data.data)) {
        return data.data;
      } else {
        console.warn('Unexpected data format, returning empty array:', data);
        return [];
      }
    } catch (error) {
      console.error('Error fetching mock tests:', error);
      throw error;
    }
  },
  
  // Get single mock test
  get: async (id) => {
    if (!id) {
      throw new Error('Mock test ID is required');
    }
    try {
      console.log(`Fetching mock test with ID: ${id}`);
      const data = await apiRequest(`/mocktests/${id}/`);
      console.log('Mock test fetched successfully:', data);
      return data;
    } catch (error) {
      console.error(`Error fetching mock test ${id}:`, error);
      throw error;
    }
  },
  
  // Create a new mock test
  create: async (data) => {
    try {
      console.log('Creating mock test with data:', data);
      
      // Validate data
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid data provided');
      }
      if (!data.subject || typeof data.subject !== 'string' || !data.subject.trim()) {
        throw new Error('Subject is required and cannot be empty');
      }
      if (data.score === undefined || data.score === null || isNaN(data.score) || data.score < 0 || data.score > 100) {
        throw new Error('Score must be between 0 and 100');
      }
      if (data.accuracy === undefined || data.accuracy === null || isNaN(data.accuracy) || data.accuracy < 0 || data.accuracy > 100) {
        throw new Error('Accuracy must be between 0 and 100');
      }

      // Clean and format data
      const cleanData = {
        subject: data.subject.trim(),
        score: parseInt(data.score),
        accuracy: parseFloat(data.accuracy),
        weak_areas: data.weak_areas ? data.weak_areas.trim() : '',
        date: data.date || new Date().toISOString().split('T')[0]
      };

      console.log('Cleaned data for creation:', cleanData);
      
      const result = await apiRequest('/mocktests/', { 
        method: 'POST', 
        body: JSON.stringify(cleanData) 
      });
      
      console.log('Mock test created successfully:', result);
      return result;
    } catch (error) {
      console.error('Error creating mock test:', error);
      throw error;
    }
  },
  
  // Update a mock test (full update)
  update: async (id, data) => {
    try {
      console.log(`Updating mock test ${id} with data:`, data);
      
      if (!id) {
        throw new Error('Mock test ID is required for update');
      }
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid data provided');
      }

      // Clean and format data
      const cleanData = {
        subject: data.subject ? data.subject.trim() : undefined,
        score: data.score !== undefined ? parseInt(data.score) : undefined,
        accuracy: data.accuracy !== undefined ? parseFloat(data.accuracy) : undefined,
        weak_areas: data.weak_areas !== undefined ? data.weak_areas.trim() : undefined,
        date: data.date || undefined
      };

      // Remove undefined values
      Object.keys(cleanData).forEach(key => {
        if (cleanData[key] === undefined) {
          delete cleanData[key];
        }
      });

      console.log('Cleaned data for update:', cleanData);
      
      const result = await apiRequest(`/mocktests/${id}/`, { 
        method: 'PUT', 
        body: JSON.stringify(cleanData) 
      });
      
      console.log('Mock test updated successfully:', result);
      return result;
    } catch (error) {
      console.error(`Error updating mock test ${id}:`, error);
      throw error;
    }
  },
  
  // Partially update a mock test
  partialUpdate: async (id, data) => {
    try {
      console.log(`Partially updating mock test ${id} with data:`, data);
      
      if (!id) {
        throw new Error('Mock test ID is required for update');
      }
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid data provided');
      }

      const result = await apiRequest(`/mocktests/${id}/`, { 
        method: 'PATCH', 
        body: JSON.stringify(data) 
      });
      
      console.log('Mock test partially updated successfully:', result);
      return result;
    } catch (error) {
      console.error(`Error partially updating mock test ${id}:`, error);
      throw error;
    }
  },
  
  // Delete a mock test
  delete: async (id) => {
    try {
      console.log(`Deleting mock test with ID: ${id}`);
      
      if (!id) {
        throw new Error('Mock test ID is required for deletion');
      }
      
      const result = await apiRequest(`/mocktests/${id}/`, { method: 'DELETE' });
      console.log('Mock test deleted successfully:', result);
      return result;
    } catch (error) {
      console.error(`Error deleting mock test ${id}:`, error);
      throw error;
    }
  },
  
  // Get mock test statistics
  getStats: async () => {
    try {
      console.log('Fetching mock test statistics...');
      const data = await apiRequest('/mocktests/stats/');
      console.log('Mock test stats fetched successfully:', data);
      return data;
    } catch (error) {
      console.error('Error fetching mock test stats:', error);
      throw error;
    }
  },
  
  // Get subject list
  getSubjects: async () => {
    try {
      console.log('Fetching subject list...');
      const data = await apiRequest('/mocktests/subject_list/');
      console.log('Subject list fetched successfully:', data);
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Error fetching subject list:', error);
      throw error;
    }
  },
};

// ----------------------
// Todo API (keeping existing code)
// ----------------------
export const todoAPI = {
  getAllTodos: () => apiRequest('/todos/'),
  getTodos: () => apiRequest('/todos/'),
  
  createTodo: (data) => {
    if (!data || !data.title || !data.title.trim()) {
      throw new Error('Todo title is required');
    }
    return apiRequest('/todos/', { 
      method: 'POST', 
      body: JSON.stringify(data) 
    });
  },
  
  updateTodo: (id, data) => {
    if (!id) {
      throw new Error('Todo ID is required for update');
    }
    if (!data || !data.title || !data.title.trim()) {
      throw new Error('Todo title is required');
    }
    return apiRequest(`/todos/${id}/`, { 
      method: 'PUT', 
      body: JSON.stringify(data) 
    });
  },
  
  partialUpdateTodo: (id, data) => {
    if (!id) {
      throw new Error('Todo ID is required for update');
    }
    return apiRequest(`/todos/${id}/`, { 
      method: 'PATCH', 
      body: JSON.stringify(data) 
    });
  },
  
  deleteTodo: async (id) => {
    if (!id) {
      throw new Error('Todo ID is required for deletion');
    }
    
    try {
      const result = await apiRequest(`/todos/${id}/`, { method: 'DELETE' });
      console.log('Delete result:', result);
      return result;
    } catch (error) {
      console.error('Delete error:', error);
      throw error;
    }
  },
  
  toggleComplete: (id) => {
    if (!id) {
      throw new Error('Todo ID is required to toggle completion');
    }
    return apiRequest(`/todos/${id}/toggle_complete/`, { method: 'PATCH' });
  },
};

// ----------------------
// Pomodoro API (keeping existing code)
// ----------------------
export const pomodoroAPI = {
  startSession: (data) => {
    const sessionData = {
      session_type: data.session_type || 'study',
      duration_minutes: data.duration_minutes || 25,
      ...data
    };
    return apiRequest('/pomodoro-sessions/', { 
      method: 'POST', 
      body: JSON.stringify(sessionData) 
    });
  },
  
  stopSession: (id) => {
    if (!id) {
      throw new Error('Session ID is required to stop session');
    }
    return apiRequest(`/pomodoro-sessions/${id}/interrupt_session/`, { method: 'PATCH' });
  },

  completeSession: (id) => {
    if (!id) {
      throw new Error('Session ID is required to complete session');
    }
    return apiRequest(`/pomodoro-sessions/${id}/complete_session/`, { method: 'PATCH' });
  },

  interruptSession: (id) => {
    if (!id) {
      throw new Error('Session ID is required to interrupt session');
    }
    return apiRequest(`/pomodoro-sessions/${id}/interrupt_session/`, { method: 'PATCH' });
  },
  
  getSessions: () => apiRequest('/pomodoro-sessions/'),
  getStats: () => apiRequest('/pomodoro-sessions/stats/'),
};

// ----------------------
// Calendar API (keeping existing code)
// ----------------------
export const calendarAPI = {
  // --- Schedules ---
  getAllSchedules: () => apiRequest('/calendar/schedules/'),
  getWeeklyOverview: () => apiRequest('/calendar/schedules/weekly_overview/'),
  getSubjectsList: () => apiRequest('/calendar/schedules/subjects_list/'),
  
  createSchedule: (data) => {
    if (!data || !data.title || !data.title.trim()) {
      throw new Error('Schedule title is required');
    }
    return apiRequest('/calendar/schedules/', { 
      method: 'POST', 
      body: JSON.stringify(data) 
    });
  },
  
  updateSchedule: (id, data) => {
    if (!id) {
      throw new Error('Schedule ID is required for update');
    }
    return apiRequest(`/calendar/schedules/${id}/`, { 
      method: 'PUT', 
      body: JSON.stringify(data) 
    });
  },
  
  partialUpdateSchedule: (id, data) => {
    if (!id) {
      throw new Error('Schedule ID is required for update');
    }
    return apiRequest(`/calendar/schedules/${id}/`, { 
      method: 'PATCH', 
      body: JSON.stringify(data) 
    });
  },
  
  deleteSchedule: (id) => {
    if (!id) {
      throw new Error('Schedule ID is required for deletion');
    }
    return apiRequest(`/calendar/schedules/${id}/`, { method: 'DELETE' });
  },
  
  startSession: (scheduleId) => {
    if (!scheduleId) {
      throw new Error('Schedule ID is required to start session');
    }
    return apiRequest(`/calendar/schedules/${scheduleId}/start_session/`, { method: 'POST' });
  },
  
  toggleComplete: (id) => {
    if (!id) {
      throw new Error('Schedule ID is required to toggle completion');
    }
    return apiRequest(`/calendar/schedules/${id}/toggle_complete/`, { method: 'PATCH' });
  },
  
  bulkCreateSchedules: (schedules) => {
    if (!schedules || !Array.isArray(schedules) || schedules.length === 0) {
      throw new Error('Valid schedules array is required');
    }
    return apiRequest('/calendar/schedules/bulk_create/', { 
      method: 'POST', 
      body: JSON.stringify(schedules) 
    });
  },

  // --- Sessions ---
  getAllSessions: (params = {}) => {
    const queryString = Object.keys(params).length ? `?${new URLSearchParams(params).toString()}` : '';
    return apiRequest(`/calendar/sessions/${queryString}`);
  },
  
  getSessionById: (id) => {
    if (!id) {
      throw new Error('Session ID is required');
    }
    return apiRequest(`/calendar/sessions/${id}/`);
  },
  
  createSession: (data) => {
    if (!data || !data.title || !data.title.trim()) {
      throw new Error('Session title is required');
    }
    return apiRequest('/calendar/sessions/', { 
      method: 'POST', 
      body: JSON.stringify(data) 
    });
  },
  
  updateSession: (id, data) => {
    if (!id) {
      throw new Error('Session ID is required for update');
    }
    return apiRequest(`/calendar/sessions/${id}/`, { 
      method: 'PUT', 
      body: JSON.stringify(data) 
    });
  },
  
  completeSession: (id, data = {}) => {
    if (!id) {
      throw new Error('Session ID is required to complete session');
    }
    return apiRequest(`/calendar/sessions/${id}/complete_session/`, { 
      method: 'PATCH', 
      body: JSON.stringify(data) 
    });
  },
  
  deleteSession: (id) => {
    if (!id) {
      throw new Error('Session ID is required for deletion');
    }
    return apiRequest(`/calendar/sessions/${id}/`, { method: 'DELETE' });
  },
  
  getRecentSessions: (limit = 10) => {
    if (limit < 1) {
      throw new Error('Limit must be greater than 0');
    }
    return apiRequest(`/calendar/sessions/recent/?limit=${limit}`);
  },
  
  getSessionStats: (startDate = null, endDate = null) => {
    const params = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    const queryString = Object.keys(params).length ? `?${new URLSearchParams(params).toString()}` : '';
    return apiRequest(`/calendar/sessions/stats/${queryString}`);
  },
};

// ----------------------
// FIXED PRODUCTIVITY API
// ----------------------
export const productivityAPI = {
  // Get dashboard data (current streak, today's score, etc.)
  getDashboard: () => apiRequest('/productivity/productivity/dashboard/'),
  
  // Get comprehensive statistics
  getStats: () => apiRequest('/productivity/productivity/stats/'),
  
  // Get historical data
  getHistory: (period = 'month') => apiRequest(`/productivity/productivity/history/?period=${period}`),
  
  // Update productivity metrics manually
  updateMetrics: (data) => {
    const cleanData = {
      date: data.date || new Date().toISOString().split('T')[0],
      study_minutes: data.study_minutes || 0,
      tasks_completed: data.tasks_completed || 0,
      tasks_created: data.tasks_created || 0,
      mock_test_score: data.mock_test_score || null,
      topics_completed: data.topics_completed || 0,
      revisions_completed: data.revisions_completed || 0
    };
    
    return apiRequest('/productivity/productivity/update_metrics/', {
      method: 'POST',
      body: JSON.stringify(cleanData)
    });
  },
  
  // Sync data from existing apps (for initial setup)
  syncFromExistingData: (days = 30) => {
    return apiRequest('/productivity/productivity/sync_from_existing_data/', {
      method: 'POST',
      body: JSON.stringify({ days })
    });
  },
  
  // Get all productivity records
  getAll: (startDate = null, endDate = null) => {
    let url = '/productivity/productivity/';
    const params = new URLSearchParams();
    
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    
    if (params.toString()) {
      url += `?${params.toString()}`;
    }
    
    return apiRequest(url);
  },
  
  // Streaks
  getStreaks: () => apiRequest('/productivity/streaks/'),
  updateStreaks: () => apiRequest('/productivity/streaks/update_streaks/', { method: 'POST' }),
  
  // Achievements
  getAchievements: (type = null, days = null) => {
    let url = '/productivity/achievements/';
    const params = new URLSearchParams();
    
    if (type) params.append('type', type);
    if (days) params.append('days', days);
    
    if (params.toString()) {
      url += `?${params.toString()}`;
    }
    
    return apiRequest(url);
  },
  
  getRecentAchievements: (days = 30) => apiRequest(`/productivity/achievements/recent/?days=${days}`),
  getAchievementStats: () => apiRequest('/productivity/achievements/stats/')
};