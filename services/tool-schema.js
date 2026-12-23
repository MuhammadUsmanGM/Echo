const actionSchema = {
    type: 'object',
    properties: {
        command: {
            type: 'string',
            enum: ['open_app', 'web_search', 'create_folder', 'write_file', 'read_file',
                'screenshot', 'system_info', 'date_time', 'run_terminal_command', 'type_text', 'press_key']
        },
        args: {
            type: 'object',
            properties: {
                app: { type: 'string', description: 'Application name for open_app' },
                query: { type: 'string', description: 'Search query for web_search' },
                path: { type: 'string', description: 'File or folder path' },
                content: { type: 'string', description: 'File contents for write_file' },
                command: { type: 'string', description: 'Shell command for run_terminal_command' },
                text: { type: 'string', description: 'Text for type_text' },
                key: { type: 'string', description: 'Key or shortcut for press_key' }
            }
        }
    },
    required: ['command']
};

module.exports = {
    name: 'execute_system_command',
    description: 'Request a desktop action. Only request terminal commands or keyboard input when the user explicitly asks.',
    parameters: actionSchema
};
