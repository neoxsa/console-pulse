import * as vscode from 'vscode';
import { DecorationManager } from './decorationManager';
import { CodeRunner } from './codeRunner';

let decorationManager: DecorationManager;
let codeRunner: CodeRunner;

export function activate(context: vscode.ExtensionContext) {
    console.log('ConsolePulse extension activated!');
    
    decorationManager = new DecorationManager();
    codeRunner = new CodeRunner(decorationManager);

    // Show activation message
    vscode.window.showInformationMessage('ConsolePulse is active!');

    context.subscriptions.push(
        vscode.commands.registerCommand('console-pulse.run', () => {
            const editor = vscode.window.activeTextEditor;
            if (editor) {
                vscode.window.showInformationMessage('Running ConsolePulse...');
                codeRunner.runFile(editor.document);
            } else {
                vscode.window.showErrorMessage('No active editor');
            }
        }),
        vscode.commands.registerCommand('console-pulse.clear', () => {
            decorationManager.clearAll();
            vscode.window.showInformationMessage('Output cleared');
        }),
        vscode.workspace.onDidSaveTextDocument(doc => {
            console.log('File saved:', doc.fileName);
            if (vscode.workspace.getConfiguration('consolePulse').get('runOnSave')) {
                console.log('Running on save...');
                codeRunner.runFile(doc);
            }
        }),
        vscode.workspace.onDidCloseTextDocument(doc => {
            decorationManager.clearFile(doc.uri.fsPath);
        }),
        decorationManager,
        codeRunner
    );

    if (vscode.workspace.getConfiguration('consolePulse').get('enabled')) {
        const editor = vscode.window.activeTextEditor;
        if (editor) {
            codeRunner.runFile(editor.document);
        }
    }
}

export function deactivate() {
    if (codeRunner) {
        codeRunner.dispose();
    }
}
