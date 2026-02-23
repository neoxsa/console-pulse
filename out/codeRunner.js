"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CodeRunner = void 0;
const vscode = __importStar(require("vscode"));
const child_process_1 = require("child_process");
const path = __importStar(require("path"));
class CodeRunner {
    constructor(decorationManager) {
        this.decorationManager = decorationManager;
        this.runningProcesses = new Map();
    }
    async runFile(document) {
        if (!this.isSupported(document)) {
            return;
        }
        // Check if Node.js is available
        if (!await this.checkNodeJs()) {
            vscode.window.showErrorMessage('ConsolePulse: Node.js not found. Please install Node.js.');
            return;
        }
        this.decorationManager.clearFile(document.uri.fsPath);
        const code = this.instrumentCode(document.getText());
        const tempFile = await this.createTempFile(code);
        try {
            const outputs = await this.executeCode(tempFile);
            this.displayOutputs(document.uri.fsPath, outputs);
        }
        catch (error) {
            vscode.window.showErrorMessage(`ConsolePulse: ${error.message}`);
        }
    }
    async checkNodeJs() {
        try {
            const { exec } = require('child_process');
            return new Promise((resolve) => {
                exec('node --version', (error) => {
                    resolve(!error);
                });
            });
        }
        catch {
            return false;
        }
    }
    isSupported(document) {
        return document.languageId === 'javascript' ||
            document.languageId === 'typescript';
    }
    instrumentCode(code) {
        const lines = code.split('\n');
        const instrumented = [];
        instrumented.push(`const __consolePulse = {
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

// Wait for async operations to complete
setTimeout(() => {
    __consolePulse.finish();
    process.exit(0);
}, 2000);
`);
        lines.forEach((line, index) => {
            const lineNum = index + 1;
            let modifiedLine = line;
            modifiedLine = modifiedLine.replace(/console\.log\(/g, `__consolePulse.log(${lineNum}, `);
            modifiedLine = modifiedLine.replace(/console\.error\(/g, `__consolePulse.error(${lineNum}, `);
            modifiedLine = modifiedLine.replace(/console\.warn\(/g, `__consolePulse.warn(${lineNum}, `);
            instrumented.push(modifiedLine);
        });
        return instrumented.join('\n');
    }
    async createTempFile(code) {
        const tmpDir = require('os').tmpdir();
        const tmpFile = path.join(tmpDir, `consolepulse-${Date.now()}.js`);
        const fs = require('fs').promises;
        await fs.writeFile(tmpFile, code);
        return tmpFile;
    }
    executeCode(filePath) {
        return new Promise((resolve, reject) => {
            const nodeProcess = (0, child_process_1.spawn)('node', [filePath], {
                timeout: 20000,
                env: { ...process.env }
            });
            let stdout = '';
            let stderr = '';
            let killed = false;
            const timeout = setTimeout(() => {
                killed = true;
                nodeProcess.kill();
                reject(new Error('Code execution timeout (30s)'));
            }, 20000);
            nodeProcess.stdout.on('data', (data) => {
                stdout += data.toString();
            });
            nodeProcess.stderr.on('data', (data) => {
                stderr += data.toString();
            });
            nodeProcess.on('close', (code) => {
                clearTimeout(timeout);
                if (killed) {
                    return;
                }
                try {
                    const marker = '__CONSOLE_PULSE_OUTPUT__';
                    if (stdout.includes(marker)) {
                        const jsonStart = stdout.indexOf(marker) + marker.length;
                        const jsonStr = stdout.substring(jsonStart).trim();
                        const outputs = JSON.parse(jsonStr);
                        resolve(outputs);
                    }
                    else if (stderr) {
                        reject(new Error('Syntax error in code'));
                    }
                    else {
                        resolve([]);
                    }
                }
                catch (error) {
                    reject(new Error('Failed to parse output'));
                }
                require('fs').unlink(filePath, () => { });
            });
            nodeProcess.on('error', (error) => {
                clearTimeout(timeout);
                reject(error);
            });
        });
    }
    displayOutputs(filePath, outputs) {
        outputs.forEach(output => {
            if (output.type === 'error') {
                this.decorationManager.addError(filePath, output.line, output.message);
            }
            else {
                this.decorationManager.addLog(filePath, output.line, output.message);
            }
        });
    }
    dispose() {
        this.runningProcesses.forEach(proc => proc.kill());
        this.runningProcesses.clear();
    }
}
exports.CodeRunner = CodeRunner;
//# sourceMappingURL=codeRunner.js.map