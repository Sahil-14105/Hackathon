import React, { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, Clock, Plus, Edit, Trash2, Play, CheckCircle, BarChart3 } from 'lucide-react';

const Calendar = () => {
  const [schedules, setSchedules] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [showStats, setShowStats] = useState(false);
  const [stats, setStats] = useState(null);
  const [draggedItem, setDraggedItem] = useState(null);

  const weekdays = [
    { id: 0, name: 'Monday', short: 'Mon' },
    { id: 1, name: 'Tuesday', short: 'Tue' },
    { id: 2, name: 'Wednesday', short: 'Wed' },
    { id: 3, name: 'Thursday', short: 'Thu' },
    { id: 4, name: 'Friday', short: 'Fri' },
    { id: 5, name: 'Saturday', short: 'Sat' },
    { id: 6, name: 'Sunday', short: 'Sun' }
  ];

  const timeSlots = Array.from({ length: 24 }, (_, i) => {
    const hour = i.toString().padStart(2, '0');
    return `${hour}:00`;
  });

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    weekday: 0,
    start_time: '09:00',
    end_time: '10:00',
    subject_name: '',
    topic_name: '',
    color: '#3B82F6',
    is_recurring: true
  });

  // Fetch schedules from API
  const fetchSchedules = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/calendar/schedules/weekly_overview/');
      if (!response.ok) throw new Error('Failed to fetch schedules');
      const data = await response.json();
      
      // Flatten the weekly data into a simple schedules array
      const allSchedules = [];
      data.forEach(day => {
        allSchedules.push(...day.schedules);
      });
      setSchedules(allSchedules);
    } catch (err) {
      setError(err.message);
    }
  };

  // Fetch sessions from API
  const fetchSessions = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/calendar/sessions/recent/?limit=20');
      if (!response.ok) throw new Error('Failed to fetch sessions');
      const data = await response.json();
      setSessions(data);
    } catch (err) {
      console.error('Error fetching sessions:', err);
    }
  };

  // Fetch stats from API
  const fetchStats = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/calendar/sessions/stats/');
      if (!response.ok) throw new Error('Failed to fetch stats');
      const data = await response.json();
      setStats(data);
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchSchedules(), fetchSessions(), fetchStats()]);
      setLoading(false);
    };
    loadData();
  }, []);

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const method = editingSchedule ? 'PUT' : 'POST';
      const url = editingSchedule 
        ? `http://localhost:8000/api/calendar/schedules/${editingSchedule.id}/`
        : 'http://localhost:8000/api/calendar/schedules/';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (!response.ok) throw new Error('Failed to save schedule');
      
      await fetchSchedules();
      setShowForm(false);
      setEditingSchedule(null);
      setFormData({
        title: '',
        description: '',
        weekday: 0,
        start_time: '09:00',
        end_time: '10:00',
        subject_name: '',
        topic_name: '',
        color: '#3B82F6',
        is_recurring: true
      });
    } catch (err) {
      setError(err.message);
    }
  };

  // Handle delete schedule
  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this schedule?')) return;
    
    try {
      const response = await fetch(`http://localhost:8000/api/calendar/schedules/${id}/`, {
        method: 'DELETE'
      });
      
      if (!response.ok) throw new Error('Failed to delete schedule');
      await fetchSchedules();
    } catch (err) {
      setError(err.message);
    }
  };

  // Handle start session
  const handleStartSession = async (scheduleId) => {
    try {
      const response = await fetch(`http://localhost:8000/api/calendar/schedules/${scheduleId}/start_session/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to start session');
      }
      
      await fetchSessions();
      alert('Study session started!');
    } catch (err) {
      alert(err.message);
    }
  };

  // Handle toggle complete
  const handleToggleComplete = async (id) => {
    try {
      const response = await fetch(`http://localhost:8000/api/calendar/schedules/${id}/toggle_complete/`, {
        method: 'PATCH'
      });
      
      if (!response.ok) throw new Error('Failed to toggle completion');
      await fetchSchedules();
    } catch (err) {
      setError(err.message);
    }
  };

  // Handle edit
  const handleEdit = (schedule) => {
    setEditingSchedule(schedule);
    setFormData({
      title: schedule.title,
      description: schedule.description || '',
      weekday: schedule.weekday,
      start_time: schedule.start_time,
      end_time: schedule.end_time,
      subject_name: schedule.subject_name || '',
      topic_name: schedule.topic_name || '',
      color: schedule.color,
      is_recurring: schedule.is_recurring
    });
    setShowForm(true);
  };

  // Drag and drop handlers
  const handleDragStart = (e, schedule) => {
    setDraggedItem(schedule);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (e, newWeekday) => {
    e.preventDefault();
    
    if (!draggedItem || draggedItem.weekday === newWeekday) {
      setDraggedItem(null);
      return;
    }

    try {
      const response = await fetch(`http://localhost:8000/api/calendar/schedules/${draggedItem.id}/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekday: newWeekday })
      });

      if (!response.ok) throw new Error('Failed to move schedule');
      
      await fetchSchedules();
      setDraggedItem(null);
    } catch (err) {
      setError(err.message);
      setDraggedItem(null);
    }
  };

  // Get schedules for a specific day
  const getSchedulesForDay = (weekday) => {
    return schedules.filter(schedule => schedule.weekday === weekday)
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
  };

  // Format time for display
  const formatTime = (time) => {
    return new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center space-x-3">
          <CalendarIcon className="h-8 w-8 text-blue-600" />
          <h1 className="text-3xl font-bold text-gray-800">Weekly Study Calendar</h1>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowStats(!showStats)}
            className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            <BarChart3 className="h-4 w-4 mr-2" />
            Stats
          </button>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Schedule
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {/* Stats Panel */}
      {showStats && stats && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Calendar Statistics</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">{stats.total_scheduled_hours}h</div>
              <div className="text-sm text-gray-600">Weekly Scheduled</div>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-green-600">{stats.completion_rate}%</div>
              <div className="text-sm text-gray-600">Completion Rate</div>
            </div>
            <div className="bg-purple-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-purple-600">{stats.average_productivity_rating}/5</div>
              <div className="text-sm text-gray-600">Avg. Productivity</div>
            </div>
            <div className="bg-orange-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-orange-600">{stats.most_productive_day}</div>
              <div className="text-sm text-gray-600">Most Productive Day</div>
            </div>
          </div>
        </div>
      )}

      {/* Calendar Grid */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="grid grid-cols-7 gap-px bg-gray-200">
          {weekdays.map((day) => (
            <div
              key={day.id}
              className="bg-gray-50 p-4 text-center font-semibold text-gray-700 border-b-2 border-gray-200"
            >
              <div className="text-lg">{day.name}</div>
              <div className="text-sm text-gray-500">
                {getSchedulesForDay(day.id).length} sessions
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-px bg-gray-200 min-h-96">
          {weekdays.map((day) => (
            <div
              key={day.id}
              className="bg-white p-2 min-h-96"
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, day.id)}
            >
              <div className="space-y-2">
                {getSchedulesForDay(day.id).map((schedule) => (
                  <div
                    key={schedule.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, schedule)}
                    className="bg-white border-l-4 rounded-lg shadow-sm p-3 hover:shadow-md transition-shadow cursor-move"
                    style={{ borderLeftColor: schedule.color }}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-medium text-gray-800 text-sm truncate">
                        {schedule.title}
                      </h3>
                      <div className="flex space-x-1">
                        <button
                          onClick={() => handleStartSession(schedule.id)}
                          className="p-1 text-green-600 hover:bg-green-50 rounded"
                          title="Start Session"
                        >
                          <Play className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => handleToggleComplete(schedule.id)}
                          className={`p-1 rounded ${
                            schedule.is_completed 
                              ? 'text-green-600 bg-green-50' 
                              : 'text-gray-400 hover:bg-gray-50'
                          }`}
                          title="Toggle Complete"
                        >
                          <CheckCircle className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => handleEdit(schedule)}
                          className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                          title="Edit"
                        >
                          <Edit className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => handleDelete(schedule.id)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded"
                          title="Delete"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    
                    <div className="flex items-center text-xs text-gray-600 mb-1">
                      <Clock className="h-3 w-3 mr-1" />
                      {formatTime(schedule.start_time)} - {formatTime(schedule.end_time)}
                    </div>
                    
                    {schedule.subject_name && (
                      <div className="text-xs text-gray-500 mb-1">
                        📚 {schedule.subject_name}
                      </div>
                    )}
                    
                    {schedule.topic_name && (
                      <div className="text-xs text-gray-500">
                        📖 {schedule.topic_name}
                      </div>
                    )}
                    
                    <div className="text-xs text-gray-400 mt-1">
                      {schedule.duration_minutes} min
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h2 className="text-xl font-semibold mb-4">
              {editingSchedule ? 'Edit Schedule' : 'Add New Schedule'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows="2"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={formData.subject_name}
                    onChange={(e) => setFormData({ ...formData, subject_name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Topic
                  </label>
                  <input
                    type="text"
                    value={formData.topic_name}
                    onChange={(e) => setFormData({ ...formData, topic_name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Day of Week
                </label>
                <select
                  value={formData.weekday}
                  onChange={(e) => setFormData({ ...formData, weekday: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {weekdays.map((day) => (
                    <option key={day.id} value={day.id}>
                      {day.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={formData.start_time}
                    onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={formData.end_time}
                    onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Color
                </label>
                <input
                  type="color"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  className="w-full h-10 px-1 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="is_recurring"
                  checked={formData.is_recurring}
                  onChange={(e) => setFormData({ ...formData, is_recurring: e.target.checked })}
                  className="mr-2"
                />
                <label htmlFor="is_recurring" className="text-sm text-gray-700">
                  Recurring weekly
                </label>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingSchedule(null);
                  }}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  {editingSchedule ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Recent Sessions */}
      {sessions.length > 0 && (
        <div className="mt-6 bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold mb-4">Recent Study Sessions</h2>
          <div className="space-y-3">
            {sessions.slice(0, 5).map((session) => (
              <div key={session.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <div>
                  <div className="font-medium">{session.schedule_title}</div>
                  <div className="text-sm text-gray-600">
                    {session.schedule_subject && `📚 ${session.schedule_subject} • `}
                    {new Date(session.actual_start_time).toLocaleDateString()}
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-sm ${session.is_completed ? 'text-green-600' : 'text-orange-600'}`}>
                    {session.is_completed ? '✅ Completed' : '⏳ In Progress'}
                  </div>
                  {session.actual_duration_minutes > 0 && (
                    <div className="text-xs text-gray-500">
                      {session.actual_duration_minutes} minutes
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Calendar;