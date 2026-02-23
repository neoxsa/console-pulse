import * as vscode from 'vscode';
import { spawn } from 'child_process';
import * as path from 'path';
import { DecorationManager } from './decorationManager';
import { getInstrumentationHeader } from './instrumentationTemplate';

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

        const configuredTimeout = vscode.workspace.getConfiguration('consolePulse').get<number>('timeout', 30000) || 30000;

        const code = this.instrumentCode(document.getText());
        const tempFile = await this.createTempFile(code);

        try {
            const outputs = await this.executeCode(tempFile, configuredTimeout, document.uri.fsPath);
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

        instrumented.push(getInstrumentationHeader());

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

    private executeCode(filePath: string, configuredTimeout: number, originalFilePath: string): Promise<ConsoleOutput[]> {
        return new Promise((resolve, reject) => {
            const timeoutMs = configuredTimeout;
            const killTimeoutMs = timeoutMs + 2000;

            // If there's an existing running process for this source file, kill it
            const existing = this.runningProcesses.get(originalFilePath);
            if (existing && existing.proc) {
                try { existing.proc.kill(); } catch {}
                try { require('fs').unlink(existing.tmpFile, () => {}); } catch {}
                this.runningProcesses.delete(originalFilePath);
            }

            const nodeProcess = spawn('node', [filePath], {
                env: { ...process.env, CONSOLE_PULSE_TIMEOUT: String(timeoutMs) }
            });

            this.runningProcesses.set(originalFilePath, { proc: nodeProcess, tmpFile: filePath });

            let stdout = '';
            let stderr = '';
            let killed = false;

            const timeout = setTimeout(() => {
                killed = true;
                try { nodeProcess.kill(); } catch {}
                // Use seconds in message for readability
                this.runningProcesses.delete(originalFilePath);
                reject(new Error(`Code execution timeout (${Math.ceil(killTimeoutMs/1000)}s)`));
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
                        if (firstArray === -1) jsonStart = firstObj;
                        else if (firstObj === -1) jsonStart = firstArray;
                        else jsonStart = Math.min(firstArray, firstObj);

                        if (jsonStart === -1) {
                            throw new Error('No JSON found after marker');
                        }

                        const jsonStr = after.substring(jsonStart).trim();
                        const outputs = JSON.parse(jsonStr);
                        resolve(outputs);
                    } else if (stderr) {
                        reject(new Error('Syntax error in code'));
                    } else {
                        resolve([]);
                    }
                } catch (error) {
                    reject(new Error('Failed to parse output'));
                } finally {
                    require('fs').unlink(filePath, () => {});
                    this.runningProcesses.delete(originalFilePath);
                }
            });

            nodeProcess.on('error', (error) => {
                clearTimeout(timeout);
                require('fs').unlink(filePath, () => {});
                this.runningProcesses.delete(originalFilePath);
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
