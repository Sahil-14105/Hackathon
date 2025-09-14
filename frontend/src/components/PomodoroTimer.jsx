import React, { useState, useEffect, useRef } from 'react';
import { pomodoroAPI } from '../services/api';

const PomodoroTimer = () => {
  // Timer states
  const [timeLeft, setTimeLeft] = useState(25 * 60); // 25 minutes in seconds
  const [isRunning, setIsRunning] = useState(false);
  const [sessionType, setSessionType] = useState('study'); // 'study' or 'break'
  const [currentSessionId, setCurrentSessionId] = useState(null);
  
  // Statistics states
  const [stats, setStats] = useState({
    total_sessions: 0,
    completed_sessions: 0,
    study_sessions: 0,
    total_study_time_hours: 0,
    completion_rate: 0
  });
  
  // Settings
  const [studyDuration, setStudyDuration] = useState(25);
  const [breakDuration, setBreakDuration] = useState(5);
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  const intervalRef = useRef(null);

  // Load stats on component mount
  useEffect(() => {
    fetchStats();
    // Request notification permission on mount
    // requestNotificationPermission();
  }, []);

  // Clear messages after 3 seconds
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(''), 3000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  // Timer effect - Fixed dependency issue
  useEffect(() => {
    if (isRunning && timeLeft > 0) {
      intervalRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            // Session will complete on next render
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(intervalRef.current);
    }

    return () => clearInterval(intervalRef.current);
  }, [isRunning, timeLeft]);

  // Handle session completion when timer reaches 0
  useEffect(() => {
    if (isRunning && timeLeft === 0) {
      handleSessionComplete();
    }
  }, [timeLeft, isRunning]);

  // Update timer when session type or duration changes (only when not running)
  useEffect(() => {
    if (!isRunning) {
      const duration = sessionType === 'study' ? studyDuration : breakDuration;
      setTimeLeft(duration * 60);
    }
  }, [sessionType, studyDuration, breakDuration, isRunning]);

  // Fetch statistics
  const fetchStats = async () => {
    try {
      // Check if stats endpoint exists in API
      if (typeof pomodoroAPI.getStats !== 'function') {
        console.log('Stats API not available, using default stats');
        return;
      }

      const response = await pomodoroAPI.getStats();
      const statsData = response.data || response;
      
      setStats({
        total_sessions: statsData.total_sessions || 0,
        completed_sessions: statsData.completed_sessions || 0,
        study_sessions: statsData.study_sessions || 0,
        total_study_time_hours: statsData.total_study_time_hours || 0,
        completion_rate: statsData.completion_rate || 0
      });
      
    } catch (error) {
      console.error('Error fetching stats:', error);
      // Don't show error to user for stats loading failure
      console.log('Using default stats due to API error');
    }
  };

  // Start timer - Fixed API call
  const startTimer = async () => {
    if (!isRunning) {
      try {
        setLoading(true);
        setError('');
        setSuccess('');
        
        const duration = sessionType === 'study' ? studyDuration : breakDuration;
        
        console.log('Starting session:', { sessionType, duration });
        
        // Check if startSession method exists
        if (typeof pomodoroAPI.startSession !== 'function') {
          throw new Error('Pomodoro API not available. Please check your backend connection.');
        }

        const response = await pomodoroAPI.startSession({
          session_type: sessionType,
          duration_minutes: duration
        });
        
        const sessionData = response.data || response;
        
        if (sessionData && sessionData.id) {
          setCurrentSessionId(sessionData.id);
          setIsRunning(true);
          setSuccess(`${sessionType === 'study' ? 'Study' : 'Break'} session started!`);
        } else {
          throw new Error('Invalid response from server');
        }
        
      } catch (error) {
        console.error('Error starting session:', error);
        setError(`Failed to start session: ${error.message}`);
        // Allow timer to run locally even if API fails
        setIsRunning(true);
        setCurrentSessionId(null);
        console.log('Running timer locally due to API error');
      } finally {
        setLoading(false);
      }
    }
  };

  // Pause timer
  const pauseTimer = () => {
    setIsRunning(false);
    setError('');
    setSuccess('Timer paused');
  };

  // Reset timer
  const resetTimer = async () => {
    const wasRunning = isRunning;
    setIsRunning(false);
    
    // If there's a current session, try to mark it as interrupted
    if (currentSessionId && wasRunning) {
      try {
        // Check if the interrupt method exists (it might not be implemented)
        if (typeof pomodoroAPI.interruptSession === 'function') {
          await pomodoroAPI.interruptSession(currentSessionId);
        } else if (typeof pomodoroAPI.stopSession === 'function') {
          // Fallback to stop session if interrupt doesn't exist
          await pomodoroAPI.stopSession(currentSessionId);
        }
        
        setCurrentSessionId(null);
        fetchStats();
        setSuccess('Session ended');
      } catch (error) {
        console.error('Error ending session:', error);
        setCurrentSessionId(null);
        // Don't show error to user, just reset locally
        console.log('Session reset locally due to API error');
      }
    }
    
    const duration = sessionType === 'study' ? studyDuration : breakDuration;
    setTimeLeft(duration * 60);
    setError('');
    
    if (!wasRunning) {
      setSuccess('Timer reset');
    }
  };

  // Handle session completion
  const handleSessionComplete = async () => {
    setIsRunning(false);
    
    // Play notification sound
    playNotificationSound();
    
    // Mark session as complete
    if (currentSessionId) {
      try {
        // Check if complete method exists
        if (typeof pomodoroAPI.completeSession === 'function') {
          await pomodoroAPI.completeSession(currentSessionId);
        } else {
          // Try alternative methods
          console.log('Complete method not found, trying stopSession');
          if (typeof pomodoroAPI.stopSession === 'function') {
            await pomodoroAPI.stopSession(currentSessionId);
          }
        }
        
        setCurrentSessionId(null);
        fetchStats();
      } catch (error) {
        console.error('Error completing session:', error);
        setCurrentSessionId(null);
        // Don't show error, session completed locally
      }
    }
    
    // Show notification and success message
    showNotification();
    setSuccess(`${sessionType === 'study' ? 'Study' : 'Break'} session completed! 🎉`);
    
    // Auto-switch to next session type
    const nextSessionType = sessionType === 'study' ? 'break' : 'study';
    const nextDuration = nextSessionType === 'study' ? studyDuration : breakDuration;
    
    setSessionType(nextSessionType);
    setTimeLeft(nextDuration * 60);
  };

  // Play notification sound
  const playNotificationSound = () => {
    try {
      // Check if AudioContext is available
      if (!window.AudioContext && !window.webkitAudioContext) {
        console.log('Web Audio API not supported');
        return;
      }

      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const audioContext = new AudioContext();
      
      // Create a simple notification sound
      const createBeep = (frequency, duration, delay = 0) => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = frequency;
        oscillator.type = 'sine';
        
        const startTime = audioContext.currentTime + delay;
        const endTime = startTime + duration;
        
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(0.3, startTime + 0.01);
        gainNode.gain.exponentialRampToValueAtTime(0.01, endTime);
        
        oscillator.start(startTime);
        oscillator.stop(endTime);
      };
      
      // Play three beeps
      createBeep(800, 0.2, 0);
      createBeep(800, 0.2, 0.3);
      createBeep(800, 0.3, 0.6);
      
    } catch (error) {
      console.log('Audio playback failed:', error);
    }
  };

  // Show notification
  const showNotification = () => {
    if ('Notification' in window && Notification.permission === 'granted') {
      const nextSessionType = sessionType === 'study' ? 'break' : 'study';
      const title = `${sessionType === 'study' ? 'Study' : 'Break'} session completed!`;
      const body = `Time for a ${nextSessionType === 'study' ? 'study' : 'break'} session.`;
      
      try {
        const notification = new Notification(title, {
          body: body,
          icon: '/favicon.ico',
          tag: 'pomodoro-timer',
          requireInteraction: false
        });
        
        // Auto close notification after 5 seconds
        setTimeout(() => {
          notification.close();
        }, 5000);
        
      } catch (error) {
        console.log('Notification failed:', error);
      }
    }
  };

  // Format time display
  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  // Request notification permission
  const requestNotificationPermission = () => {
    if ('Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            setSuccess('Notifications enabled! 🔔');
          } else {
            console.log('Notification permission denied');
          }
        });
      } else if (Notification.permission === 'granted') {
        setSuccess('Notifications already enabled! 🔔');
      } else {
        setError('Notifications are blocked. Please enable them in browser settings.');
      }
    } else {
      setError('Notifications not supported in this browser.');
    }
  };

  // Calculate progress percentage
  const totalDuration = (sessionType === 'study' ? studyDuration : breakDuration) * 60;
  const progressPercentage = totalDuration > 0 ? ((totalDuration - timeLeft) / totalDuration) * 100 : 0;

  // Switch session type (only when not running)
  const switchSessionType = (newType) => {
    if (!isRunning && newType !== sessionType) {
      setSessionType(newType);
      setError('');
      setSuccess(`Switched to ${newType === 'study' ? 'study' : 'break'} mode`);
    }
  };

  // Handle settings changes
  const handleDurationChange = (type, value) => {
    const numValue = parseInt(value) || (type === 'study' ? 25 : 5);
    const clampedValue = type === 'study' 
      ? Math.max(1, Math.min(60, numValue))
      : Math.max(1, Math.min(30, numValue));
    
    if (type === 'study') {
      setStudyDuration(clampedValue);
    } else {
      setBreakDuration(clampedValue);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="bg-gradient-to-br from-purple-500 via-pink-500 to-red-500 text-white rounded-lg p-8 shadow-lg">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">🍅 Timer</h2>
          <div className="flex space-x-2">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="bg-white bg-opacity-20 hover:bg-opacity-30 px-4 py-2 rounded-lg transition-all duration-200"
            >
              ⚙️ Settings
            </button>
            <button
              onClick={requestNotificationPermission}
              className="bg-white bg-opacity-20 hover:bg-opacity-30 px-4 py-2 rounded-lg transition-all duration-200 text-sm"
            >
              🔔 Notifications
            </button>
          </div>
        </div>

        {/* Success Message */}
        {success && (
          <div className="bg-green-500 bg-opacity-80 text-white p-4 rounded-lg mb-6">
            <div className="flex justify-between items-center">
              <span>✅ {success}</span>
              <button onClick={() => setSuccess('')} className="text-white hover:text-gray-200">
                ×
              </button>
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="bg-red-500 bg-opacity-80 text-white p-4 rounded-lg mb-6">
            <div className="flex justify-between items-center">
              <span>⚠️ {error}</span>
              <button onClick={() => setError('')} className="text-white hover:text-gray-200">
                ×
              </button>
            </div>
          </div>
        )}

        {/* Settings Panel */}
        {showSettings && (
          <div className="bg-white bg-opacity-10 rounded-lg p-4 mb-6">
            <h3 className="text-lg font-semibold mb-4">Timer Settings</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Study Duration (minutes)</label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={studyDuration}
                  onChange={(e) => handleDurationChange('study', e.target.value)}
                  className="w-full px-3 py-2 bg-white bg-opacity-20 rounded-lg text-white placeholder-gray-200 border border-white border-opacity-20 focus:border-opacity-50 focus:outline-none"
                  disabled={isRunning}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Break Duration (minutes)</label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={breakDuration}
                  onChange={(e) => handleDurationChange('break', e.target.value)}
                  className="w-full px-3 py-2 bg-white bg-opacity-20 rounded-lg text-white placeholder-gray-200 border border-white border-opacity-20 focus:border-opacity-50 focus:outline-none"
                  disabled={isRunning}
                />
              </div>
            </div>
            <div className="mt-4 text-sm opacity-80">
              Changes will apply to the next session
            </div>
          </div>
        )}

        {/* Session Type Indicator */}
        <div className="text-center mb-8">
          <div className={`inline-flex items-center px-6 py-3 rounded-full text-lg font-semibold transition-all duration-300 ${
            sessionType === 'study' 
              ? 'bg-blue-500 bg-opacity-30 border-2 border-blue-300' 
              : 'bg-green-500 bg-opacity-30 border-2 border-green-300'
          }`}>
            {sessionType === 'study' ? '📚 Study Session' : '☕ Break Time'}
          </div>
        </div>

        {/* Timer Display */}
        <div className="text-center mb-8">
          <div className="relative inline-block">
            {/* Progress Circle */}
            <svg className="w-64 h-64 transform -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="45"
                stroke="white"
                strokeWidth="2"
                fill="none"
                opacity="0.3"
              />
              <circle
                cx="50"
                cy="50"
                r="45"
                stroke="white"
                strokeWidth="4"
                fill="none"
                strokeDasharray={`${2.827 * 45} ${2.827 * 45}`}
                strokeDashoffset={`${2.827 * 45 * (1 - progressPercentage / 100)}`}
                strokeLinecap="round"
                className="transition-all duration-1000 ease-out"
              />
            </svg>
            
            {/* Time Display */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <div className="text-4xl md:text-6xl font-mono font-bold">
                  {formatTime(timeLeft)}
                </div>
                <div className="text-sm md:text-base opacity-80 mt-2">
                  {loading ? 'Starting...' : isRunning ? 'Running' : 'Paused'}
                </div>
                {progressPercentage > 0 && (
                  <div className="text-xs opacity-60 mt-1">
                    {Math.round(progressPercentage)}% complete
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Control Buttons */}
        <div className="flex justify-center space-x-4 mb-8">
          {!isRunning ? (
            <button
              onClick={startTimer}
              disabled={loading}
              className={`font-bold py-3 px-8 rounded-full transition-all duration-200 transform hover:scale-105 shadow-lg ${
                loading 
                  ? 'bg-gray-500 cursor-not-allowed'
                  : 'bg-green-500 hover:bg-green-600 text-white'
              }`}
            >
              {loading ? '⏳ Starting...' : '▶️ Start'}
            </button>
          ) : (
            <button
              onClick={pauseTimer}
              className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-3 px-8 rounded-full transition-all duration-200 transform hover:scale-105 shadow-lg"
            >
              ⏸️ Pause
            </button>
          )}
          
          <button
            onClick={resetTimer}
            className="bg-red-500 hover:bg-red-600 text-white font-bold py-3 px-8 rounded-full transition-all duration-200 transform hover:scale-105 shadow-lg"
          >
            🔄 Reset
          </button>
        </div>

        {/* Session Type Toggle */}
        <div className="flex justify-center mb-8">
          <div className="bg-white bg-opacity-10 rounded-full p-1">
            <button
              onClick={() => switchSessionType('study')}
              disabled={isRunning}
              className={`px-6 py-2 rounded-full transition-all duration-200 ${
                sessionType === 'study'
                  ? 'bg-white text-purple-600 font-semibold shadow-lg'
                  : 'text-white hover:bg-white hover:bg-opacity-10 disabled:opacity-50'
              } ${isRunning ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              📚 Study
            </button>
            <button
              onClick={() => switchSessionType('break')}
              disabled={isRunning}
              className={`px-6 py-2 rounded-full transition-all duration-200 ${
                sessionType === 'break'
                  ? 'bg-white text-purple-600 font-semibold shadow-lg'
                  : 'text-white hover:bg-white hover:bg-opacity-10 disabled:opacity-50'
              } ${isRunning ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              ☕ Break
            </button>
          </div>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div className="bg-white bg-opacity-10 rounded-lg p-4">
            <div className="text-2xl font-bold">{stats.total_sessions || 0}</div>
            <div className="text-sm opacity-80">Total Sessions</div>
          </div>
          <div className="bg-white bg-opacity-10 rounded-lg p-4">
            <div className="text-2xl font-bold">{stats.completed_sessions || 0}</div>
            <div className="text-sm opacity-80">Completed</div>
          </div>
          <div className="bg-white bg-opacity-10 rounded-lg p-4">
            <div className="text-2xl font-bold">{stats.study_sessions || 0}</div>
            <div className="text-sm opacity-80">Study Sessions</div>
          </div>
          <div className="bg-white bg-opacity-10 rounded-lg p-4">
            <div className="text-2xl font-bold">{(stats.total_study_time_hours || 0).toFixed(1)}h</div>
            <div className="text-sm opacity-80">Study Time</div>
          </div>
        </div>

        {/* Completion Rate */}
        {stats.total_sessions > 0 && (
          <div className="mt-6 text-center">
            <div className="bg-white bg-opacity-10 rounded-lg p-4">
              <div className="text-lg font-semibold mb-2">
                Completion Rate: {(stats.completion_rate || 0).toFixed(1)}%
              </div>
              <div className="bg-white bg-opacity-20 rounded-full h-2">
                <div 
                  className="bg-green-400 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${stats.completion_rate || 0}%` }}
                ></div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PomodoroTimer;