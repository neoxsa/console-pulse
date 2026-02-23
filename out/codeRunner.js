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
const instrumentationTemplate_1 = require("./instrumentationTemplate");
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
        const configuredTimeout = vscode.workspace.getConfiguration('consolePulse').get('timeout', 30000) || 30000;
        const code = this.instrumentCode(document.getText());
        const tempFile = await this.createTempFile(code);
        try {
            const outputs = await this.executeCode(tempFile, configuredTimeout, document.uri.fsPath);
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
        instrumented.push((0, instrumentationTemplate_1.getInstrumentationHeader)());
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
    executeCode(filePath, configuredTimeout, originalFilePath) {
        return new Promise((resolve, reject) => {
            const timeoutMs = configuredTimeout;
            const killTimeoutMs = timeoutMs + 2000;
            // If there's an existing running process for this source file, kill it
            const existing = this.runningProcesses.get(originalFilePath);
            if (existing && existing.proc) {
                try {
                    existing.proc.kill();
                }
                catch { }
                try {
                    require('fs').unlink(existing.tmpFile, () => { });
                }
                catch { }
                this.runningProcesses.delete(originalFilePath);
            }
            const nodeProcess = (0, child_process_1.spawn)('node', [filePath], {
                env: { ...process.env, CONSOLE_PULSE_TIMEOUT: String(timeoutMs) }
            });
            this.runningProcesses.set(originalFilePath, { proc: nodeProcess, tmpFile: filePath });
            let stdout = '';
            let stderr = '';
            let killed = false;
            const timeout = setTimeout(() => {
                killed = true;
                try {
                    nodeProcess.kill();
                }
                catch { }
                // Use seconds in message for readability
                this.runningProcesses.delete(originalFilePath);
                reject(new Error(`Code execution timeout (${Math.ceil(killTimeoutMs / 1000)}s)`));
            }, killTimeoutMs);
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
                    const idx = stdout.lastIndexOf(marker);
                    if (idx !== -1) {
                        const after = stdout.substring(idx + marker.length);
                        // Find first JSON bracket
                        const firstArray = after.indexOf('[');
                        const firstObj = after.indexOf('{');
                        let jsonStart = -1;
                        if (firstArray === -1)
                            jsonStart = firstObj;
                        else if (firstObj === -1)
                            jsonStart = firstArray;
                        else
                            jsonStart = Math.min(firstArray, firstObj);
                        if (jsonStart === -1) {
                            throw new Error('No JSON found after marker');
                        }
                        const jsonStr = after.substring(jsonStart).trim();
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
                finally {
                    require('fs').unlink(filePath, () => { });
                    this.runningProcesses.delete(originalFilePath);
                }
            });
            nodeProcess.on('error', (error) => {
                clearTimeout(timeout);
                require('fs').unlink(filePath, () => { });
                this.runningProcesses.delete(originalFilePath);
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