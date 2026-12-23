const { PassThrough } = require('node:stream');
const readEventStream = require('../services/event-stream');

test('reads events split across chunks and preserves UTF-8 text', async () => {
    const stream = new PassThrough();
    const events = [];
    const finished = new Promise((resolve, reject) => {
        readEventStream(stream, (event) => events.push(event), reject);
        stream.on('end', resolve);
    });
    const bytes = Buffer.from('data: {"text":"é"}\r\n\r\ndata: {"text":"done"}\n\ndata: [DONE]\n');
    const split = bytes.indexOf(Buffer.from('é')) + 1;
    stream.write(bytes.subarray(0, 9));
    stream.write(bytes.subarray(9, split));
    stream.end(bytes.subarray(split));

    await finished;
    expect(events).toEqual([{ text: 'é' }, { text: 'done' }]);
});

test('reports a provider error sent after streaming begins', async () => {
    const stream = new PassThrough();
    const failure = new Promise((resolve, reject) => {
        readEventStream(stream, () => {}, reject);
        stream.on('end', resolve);
    });
    stream.end('data: {"error":{"message":"try again"}}\n\n');
    await expect(failure).rejects.toThrow('try again');
});
