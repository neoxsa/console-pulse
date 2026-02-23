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
exports.DecorationManager = void 0;
const vscode = __importStar(require("vscode"));
class DecorationManager {
    constructor() {
        this.logDecorations = new Map();
        // Create decoration type for console output
        this.decorationType = vscode.window.createTextEditorDecorationType({
            after: {
                margin: '0 0 0 3em',
                color: new vscode.ThemeColor('editorCodeLens.foreground'),
                fontStyle: 'italic',
            },
            isWholeLine: false,
        });
        // Create decoration type for errors
        this.errorDecorationType = vscode.window.createTextEditorDecorationType({
            after: {
                margin: '0 0 0 3em',
                color: new vscode.ThemeColor('errorForeground'),
                fontStyle: 'italic',
            },
            isWholeLine: false,
            backgroundColor: new vscode.ThemeColor('inputValidation.errorBackground'),
        });
    }
    /**
     * Add a log output to display at a specific line
     */
    addLog(filePath, line, message) {
        if (!this.logDecorations.has(filePath)) {
            this.logDecorations.set(filePath, new Map());
        }
        const fileDecorations = this.logDecorations.get(filePath);
        const existing = fileDecorations.get(line);
        if (existing) {
            // Update existing log at this line
            existing.count++;
            existing.message = message;
        }
        else {
            // Create new log decoration
            fileDecorations.set(line, {
                line,
                message,
                count: 1,
            });
        }
        this.updateDecorations(filePath);
    }
    /**
     * Add an error to display at a specific line
     */
    addError(filePath, line, message) {
        // For errors, we'll use the same storage but mark them differently
        this.addLog(filePath, line, `❌ ${message}`);
    }
    /**
     * Clear all decorations for a file
     */
    clearFile(filePath) {
        this.logDecorations.delete(filePath);
        this.updateDecorations(filePath);
    }
    /**
     * Clear all decorations
     */
    clearAll() {
        for (const filePath of this.logDecorations.keys()) {
            this.clearFile(filePath);
        }
    }
    /**
     * Update decorations for a specific file
     */
    updateDecorations(filePath) {
        const editors = vscode.window.visibleTextEditors.filter(editor => editor.document.uri.fsPath === filePath);
        for (const editor of editors) {
            const decorations = [];
            const errorDecorations = [];
            const fileDecorations = this.logDecorations.get(filePath);
            if (fileDecorations) {
                for (const [lineNum, decoration] of fileDecorations.entries()) {
                    // Convert 1-based line number to 0-based index
                    const lineIndex = lineNum - 1;
                    // Validate line number is within document bounds
                    if (lineIndex < 0 || lineIndex >= editor.document.lineCount) {
                        continue;
                    }
                    const line = editor.document.lineAt(lineIndex);
                    const range = new vscode.Range(line.range.end, line.range.end);
                    let displayMessage = decoration.message;
                    if (decoration.count > 1) {
                        displayMessage = `${decoration.message} (×${decoration.count})`;
                    }
                    const isError = decoration.message.startsWith('❌');
                    const decorationOption = {
                        range,
                        renderOptions: {
                            after: {
                                contentText: ` // ${displayMessage}`,
                            },
                        },
                        hoverMessage: new vscode.MarkdownString(`**Console Output** (line ${lineNum})\n\n\`\`\`\n${decoration.message}\n\`\`\`\n\nExecuted ${decoration.count} time(s)`),
                    };
                    if (isError) {
                        errorDecorations.push(decorationOption);
                    }
                    else {
                        decorations.push(decorationOption);
                    }
                }
            }
            editor.setDecorations(this.decorationType, decorations);
            editor.setDecorations(this.errorDecorationType, errorDecorations);
        }
    }
    /**
     * Refresh decorations for all visible editors
     */
    refreshAll() {
        for (const editor of vscode.window.visibleTextEditors) {
            this.updateDecorations(editor.document.uri.fsPath);
        }
    }
    /**
     * Dispose of decoration types
     */
    dispose() {
        this.decorationType.dispose();
        this.errorDecorationType.dispose();
    }
}
exports.DecorationManager = DecorationManager;
//# sourceMappingURL=decorationManager.js.map