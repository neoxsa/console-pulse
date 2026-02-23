import * as vscode from 'vscode';
import { spawn } from 'child_process';
import * as path from 'path';
import { DecorationManager } from './decorationManager';

interface ConsoleOutput {
    line: number;
    message: string;
    type: 'log' | 'error' | 'warn';
}

export class CodeRunner {
    private runningProcesses: Map<string, any> = new Map();

    constructor(private decorationManager: DecorationManager) {}

    async runFile(document: vscode.TextDocument): Promise<void> {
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
        } catch (error: any) {
            vscode.window.showErrorMessage(`ConsolePulse: ${error.message}`);
        }
    }

    private async checkNodeJs(): Promise<boolean> {
        try {
            const { exec } = require('child_process');
            return new Promise((resolve) => {
                exec('node --version', (error: any) => {
                    resolve(!error);
                });
            });
        } catch {
            return false;
        }
    }

    private isSupported(document: vscode.TextDocument): boolean {
        return document.languageId === 'javascript' || 
               document.languageId === 'typescript';
    }

    private instrumentCode(code: string): string {
        const lines = code.split('\n');
        const instrumented: string[] = [];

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

    private async createTempFile(code: string): Promise<string> {
        const tmpDir = require('os').tmpdir();
        const tmpFile = path.join(tmpDir, `consolepulse-${Date.now()}.js`);
        const fs = require('fs').promises;
        await fs.writeFile(tmpFile, code);
        return tmpFile;
    }

    private executeCode(filePath: string): Promise<ConsoleOutput[]> {
        return new Promise((resolve, reject) => {
            const nodeProcess = spawn('node', [filePath], {
                timeout: 20000, // Increased to 30s for API calls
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
                    } else if (stderr) {
                        reject(new Error('Syntax error in code'));
                    } else {
                        resolve([]);
                    }
                } catch (error) {
                    reject(new Error('Failed to parse output'));
                }

                require('fs').unlink(filePath, () => {});
            });

            nodeProcess.on('error', (error) => {
                clearTimeout(timeout);
                reject(error);
            });
        });
    }

    private displayOutputs(filePath: string, outputs: ConsoleOutput[]): void {
        outputs.forEach(output => {
            if (output.type === 'error') {
                this.decorationManager.addError(filePath, output.line, output.message);
            } else {
                this.decorationManager.addLog(filePath, output.line, output.message);
            }
        });
    }

    dispose(): void {
        this.runningProcesses.forEach(proc => proc.kill());
        this.runningProcesses.clear();
    }
}
