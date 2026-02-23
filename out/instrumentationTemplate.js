"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getInstrumentationHeader = void 0;
function getInstrumentationHeader() {
    return `const __consolePulse = {
    outputs: [],
    log: function(line, ...args) {
        this.outputs.push({ line, type: 'log', message: args.map(a => this.stringify(a)).join(' ') });
        console.log(...args);
    },
    error: function(line, ...args) {
        this.outputs.push({ line, type: 'error', message: args.map(a => this.stringify(a)).join(' ') });
        console.error(...args);
    },
    warn: function(line, ...args) {
        this.outputs.push({ line, type: 'warn', message: args.map(a => this.stringify(a)).join(' ') });
        console.warn(...args);
    },
    stringify: function(obj) {
        try {
            if (obj === null) return 'null';
            if (obj === undefined) return 'undefined';
            if (typeof obj === 'object') return JSON.stringify(obj);
            return String(obj);
        } catch {
            return String(obj);
        }
    },
    finish: function() {
        console.log('__CONSOLE_PULSE_OUTPUT__');
        console.log(JSON.stringify(this.outputs));
    }
};

// Flush outputs when the process exits or errors, and use a short safety timeout.
let __consolePulse_finished = false;
const __consolePulse_safeFinish = () => { if (__consolePulse_finished) return; __consolePulse_finished = true; try{ __consolePulse.finish(); } catch(e){} };
process.on('beforeExit', __consolePulse_safeFinish);
process.on('exit', __consolePulse_safeFinish);
process.on('uncaughtException', (err) => { __consolePulse_safeFinish(); console.error(err); });
process.on('unhandledRejection', (err) => { __consolePulse_safeFinish(); console.error(err); });
// Safety: if the program keeps running (long-running async), emit whatever we have soon.
const __consolePulse_safety = 2000;
setTimeout(() => { __consolePulse_safeFinish(); }, __consolePulse_safety);
`;
}
exports.getInstrumentationHeader = getInstrumentationHeader;
//# sourceMappingURL=instrumentationTemplate.js.map