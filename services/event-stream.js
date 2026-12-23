const readline = require('node:readline');

module.exports = function readEventStream(response, onData, onError) {
    const lines = readline.createInterface({ input: response, crlfDelay: Infinity });
    response.on('error', onError);
    lines.on('error', onError);
    lines.on('line', (line) => {
        if (!line.startsWith('data:')) return;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') return;
        try {
            const event = JSON.parse(data);
            if (event.error) throw new Error(event.error.message || 'The provider returned a stream error.');
            onData(event);
        } catch (error) {
            onError(error);
            lines.close();
        }
    });
};
