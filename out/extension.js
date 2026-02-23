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
exports.deactivate = exports.activate = void 0;
const vscode = __importStar(require("vscode"));
const decorationManager_1 = require("./decorationManager");
const codeRunner_1 = require("./codeRunner");
let decorationManager;
let codeRunner;
function activate(context) {
    console.log('ConsolePulse extension activated!');
    decorationManager = new decorationManager_1.DecorationManager();
    codeRunner = new codeRunner_1.CodeRunner(decorationManager);
    // Show activation message
    vscode.window.showInformationMessage('ConsolePulse is active!');
    context.subscriptions.push(vscode.commands.registerCommand('console-pulse.run', () => {
        const editor = vscode.window.activeTextEditor;
        if (editor) {
            vscode.window.showInformationMessage('Running ConsolePulse...');
            codeRunner.runFile(editor.document);
        }
        else {
            vscode.window.showErrorMessage('No active editor');
        }
    }), vscode.commands.registerCommand('console-pulse.clear', () => {
        decorationManager.clearAll();
        vscode.window.showInformationMessage('Output cleared');
    }), vscode.workspace.onDidSaveTextDocument(doc => {
        console.log('File saved:', doc.fileName);
        if (vscode.workspace.getConfiguration('consolePulse').get('runOnSave')) {
            console.log('Running on save...');
            codeRunner.runFile(doc);
        }
    }), vscode.workspace.onDidCloseTextDocument(doc => {
        decorationManager.clearFile(doc.uri.fsPath);
    }), decorationManager, codeRunner);
    if (vscode.workspace.getConfiguration('consolePulse').get('enabled')) {
        const editor = vscode.window.activeTextEditor;
        if (editor) {
            codeRunner.runFile(editor.document);
        }
    }
}
exports.activate = activate;
function deactivate() {
    if (codeRunner) {
        codeRunner.dispose();
    }
}
exports.deactivate = deactivate;
//# sourceMappingURL=extension.js.map