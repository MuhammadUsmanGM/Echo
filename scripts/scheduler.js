const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { exec } = require('child_process');

/**
 * Scheduler for time-based tasks and reminders
 * Supports cron-like scheduling and one-time reminders
 */
class Scheduler {
    constructor({ runInBackground = false } = {}) {
        this.schedulerDir = path.join(os.homedir(), '.echo-memory');
        this.tasksFile = path.join(this.schedulerDir, 'scheduled-tasks.json');
        this.tasks = [];
        this.intervals = new Map();
        this.init();
        if (runInBackground) this.startScheduler();
    }

    init() {
        if (!fs.existsSync(this.schedulerDir)) {
            fs.mkdirSync(this.schedulerDir, { recursive: true });
        }
        this.loadTasks();
    }

    /**
     * Load tasks from disk
     */
    loadTasks() {
        if (fs.existsSync(this.tasksFile)) {
            try {
                const data = fs.readFileSync(this.tasksFile, 'utf8');
                this.tasks = JSON.parse(data);
            } catch (error) {
                console.error('Error loading scheduled tasks:', error);
                this.tasks = [];
            }
        }
    }

    /**
     * Save tasks to disk
     */
    saveTasks() {
        try {
            fs.writeFileSync(this.tasksFile, JSON.stringify(this.tasks, null, 2));
        } catch (error) {
            console.error('Error saving scheduled tasks:', error);
        }
    }

    /**
     * Add a new scheduled task
     * @param {Object} task - Task object
     * @param {string} task.name - Task name
     * @param {string} task.type - 'reminder', 'workflow', 'command'
     * @param {string} task.schedule - Cron expression or ISO date string
     * @param {string} task.action - Action to perform
     * @param {boolean} task.recurring - Whether task repeats
     */
    addTask(task) {
        const newTask = {
            id: this.generateId(),
            name: task.name,
            type: task.type || 'reminder',
            schedule: task.schedule,
            action: task.action,
            recurring: task.recurring || false,
            enabled: true,
            createdAt: new Date().toISOString(),
            lastRun: null,
            nextRun: this.calculateNextRun(task.schedule)
        };

        this.tasks.push(newTask);
        this.saveTasks();
        return newTask;
    }

    /**
     * Generate unique task ID
     */
    generateId() {
        return crypto.randomBytes(8).toString('hex');
    }

    /**
     * Calculate next run time from schedule
     * Supports: ISO date strings, time strings (HH:MM), and simple cron
     */
    calculateNextRun(schedule) {
        const now = new Date();

        // ISO date string (one-time)
        if (schedule.includes('T') || schedule.includes('Z')) {
            return new Date(schedule).toISOString();
        }

        // Time string (HH:MM) - today or tomorrow
        if (/^\d{1,2}:\d{2}$/.test(schedule)) {
            const [hours, minutes] = schedule.split(':').map(Number);
            const nextRun = new Date(now);
            nextRun.setHours(hours, minutes, 0, 0);
            
            // If time has passed today, schedule for tomorrow
            if (nextRun <= now) {
                nextRun.setDate(nextRun.getDate() + 1);
            }
            return nextRun.toISOString();
        }

        // Simple cron: "daily HH:MM", "hourly", "every X minutes"
        if (schedule.startsWith('daily ')) {
            const time = schedule.replace('daily ', '');
            const [hours, minutes] = time.split(':').map(Number);
            const nextRun = new Date(now);
            nextRun.setHours(hours, minutes, 0, 0);
            if (nextRun <= now) {
                nextRun.setDate(nextRun.getDate() + 1);
            }
            return nextRun.toISOString();
        }

        if (schedule === 'hourly') {
            const nextRun = new Date(now);
            nextRun.setHours(nextRun.getHours() + 1, 0, 0, 0);
            return nextRun.toISOString();
        }

        if (schedule.startsWith('every ') && schedule.includes('minutes')) {
            const minutes = parseInt(schedule.match(/\d+/)[0]);
            const nextRun = new Date(now.getTime() + minutes * 60000);
            return nextRun.toISOString();
        }

        // Default: 1 hour from now
        return new Date(now.getTime() + 3600000).toISOString();
    }

    /**
     * Start the scheduler loop
     */
    startScheduler() {
        // Store interval ID for proper cleanup
        this.intervalId = setInterval(() => {
            this.checkAndRunTasks();
        }, 60000); // 60 seconds

        // Also check immediately
        this.checkAndRunTasks();
    }

    /**
     * Stop the scheduler and clean up
     */
    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
            console.log('Scheduler stopped');
        }
    }

    /**
     * Check for tasks that need to run
     */
    checkAndRunTasks() {
        this.loadTasks();
        const now = new Date();

        this.tasks.forEach(task => {
            if (!task.enabled) return;

            const nextRun = new Date(task.nextRun);
            
            if (nextRun <= now) {
                this.executeTask(task);
                
                if (task.recurring) {
                    // Reschedule recurring task
                    task.lastRun = now.toISOString();
                    task.nextRun = this.calculateNextRun(task.schedule);
                } else {
                    // Disable one-time task
                    task.enabled = false;
                    task.lastRun = now.toISOString();
                }
                
                this.saveTasks();
            }
        });
    }

    /**
     * Execute a scheduled task
     */
    executeTask(task) {
        console.log(`Executing scheduled task: ${task.name}`);

        switch (task.type) {
            case 'reminder':
                this.showReminder(task);
                break;
            case 'workflow':
                this.runWorkflow(task);
                break;
            case 'command':
                this.runCommand(task);
                break;
            case 'notification':
                this.showNotification(task);
                break;
        }
    }

    /**
     * Show a reminder notification
     */
    showReminder(task) {
        const message = task.action || task.name;

        try {
            const NotificationManager = require('./notification-manager');
            const notifier = new NotificationManager();
            notifier.remind(message);
        } catch (error) {
            // Fallback to console if notification fails
            console.log(`\n⏰ REMINDER: ${message}\n`);

            // Try system notification as fallback with proper sanitization
            const sanitizedMessage = message.replace(/"/g, '\\"').replace(/\\/g, '\\\\');

            if (process.platform === 'win32') {
                // Use execFile to prevent command injection
                const { execFile } = require('child_process');
                execFile('msg', ['*', `Echo Reminder: ${message}`], (err) => {
                    if (err) console.error('Reminder notification failed:', err.message);
                });
            } else if (process.platform === 'darwin') {
                const { execFile } = require('child_process');
                execFile('osascript', ['-e', `display notification "${sanitizedMessage}" with title "Echo Reminder"`], (err) => {
                    if (err) console.error('Reminder notification failed:', err.message);
                });
            }
        }
    }

    /**
     * Show a notification
     */
    showNotification(task) {
        this.showReminder(task);
    }

    /**
     * Run a workflow
     */
    async runWorkflow(task) {
        const ConfigManager = require('./config-manager');
        const config = new ConfigManager();
        const workflows = config.get('workflows') || {};
        const workflow = workflows[task.action];

        if (!workflow) {
            console.error(`Workflow "${task.action}" not found`);
            return;
        }

        console.log(`Running workflow: ${task.action}`);

        // Execute workflow actions sequentially with proper await
        const SystemActions = require('../services/system');
        for (const action of workflow) {
            try {
                switch (action.type) {
                    case 'app':
                        await SystemActions.openApp(action.value);
                        break;
                    case 'url':
                        await SystemActions.openUrl(action.value);
                        break;
                    case 'search':
                        await SystemActions.searchWeb(action.value);
                        break;
                    case 'command':
                        await SystemActions.executeCommand(action.value);
                        break;
                }
            } catch (error) {
                console.error(`Workflow action failed: ${action.type} ${action.value}`, error);
            }
        }
    }

    /**
     * Run a system command
     */
    runCommand(task) {
        const SystemActions = require('../services/system');
        SystemActions.executeCommand(task.action);
    }

    /**
     * Get all tasks
     */
    getTasks(filter = {}) {
        let filtered = [...this.tasks];

        if (filter.enabled !== undefined) {
            filtered = filtered.filter(t => t.enabled === filter.enabled);
        }

        if (filter.type) {
            filtered = filtered.filter(t => t.type === filter.type);
        }

        return filtered;
    }

    /**
     * Get task by ID
     */
    getTask(id) {
        return this.tasks.find(t => t.id === id);
    }

    /**
     * Update a task
     */
    updateTask(id, updates) {
        const task = this.getTask(id);
        if (!task) return false;

        Object.assign(task, updates);
        
        // Recalculate next run if schedule changed
        if (updates.schedule) {
            task.nextRun = this.calculateNextRun(updates.schedule);
        }

        this.saveTasks();
        return true;
    }

    /**
     * Delete a task
     */
    deleteTask(id) {
        const index = this.tasks.findIndex(t => t.id === id);
        if (index === -1) return false;

        this.tasks.splice(index, 1);
        this.saveTasks();
        return true;
    }

    /**
     * Enable/disable a task
     */
    toggleTask(id) {
        const task = this.getTask(id);
        if (!task) return false;

        task.enabled = !task.enabled;
        this.saveTasks();
        return task.enabled;
    }

    /**
     * Clear all tasks
     */
    clearAllTasks() {
        this.tasks = [];
        this.saveTasks();
    }

    /**
     * Parse natural language time to schedule format
     * Examples: "in 5 minutes", "at 3pm", "tomorrow at 9am", "daily at 8am"
     */
    parseNaturalTime(input) {
        const now = new Date();
        const time = input.trim().toLowerCase();
        const duration = time.match(/^in (\d+) (minutes?|hours?)$/);
        if (duration) {
            const unit = duration[2].startsWith('hour') ? 3600000 : 60000;
            return { schedule: new Date(now.getTime() + Number(duration[1]) * unit).toISOString(), recurring: false };
        }

        const match = time.match(/^(?:(tomorrow|daily|every day) )?(?:at )?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
        if (!match) throw new Error('Enter a time such as "in 15 minutes", "at 3pm", or "tomorrow at 9am".');

        const [, day, hour, minute = '0', meridiem] = match;
        const hours = Number(hour);
        const minutes = Number(minute);
        if (minutes > 59 || (meridiem ? hours < 1 || hours > 12 : hours > 23)) {
            throw new Error('Enter a valid time.');
        }
        const hour24 = meridiem ? hours % 12 + (meridiem === 'pm' ? 12 : 0) : hours;

        if (day === 'tomorrow') {
            now.setDate(now.getDate() + 1);
            now.setHours(hour24, minutes, 0, 0);
            return { schedule: now.toISOString(), recurring: false };
        }
        const clockTime = `${String(hour24).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
        const recurring = day === 'daily' || day === 'every day';
        return { schedule: recurring ? `daily ${clockTime}` : clockTime, recurring };
    }
}

module.exports = Scheduler;
