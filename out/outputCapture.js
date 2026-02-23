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
exports.OutputCapture = void 0;
const vscode = __importStar(require("vscode"));
class OutputCapture {
    constructor(decorationManager) {
        this.decorationManager = decorationManager;
        this.disposables = [];
        this.isActive = false;
    }
    start() {
        if (this.isActive)
            return;
        this.isActive = true;
        this.disposables.push(vscode.debug.onDidReceiveDebugSessionCustomEvent(event => {
            if (event.event === 'output') {
                this.handleOutput(event.body);
            }
        }), vscode.debug.registerDebugAdapterTrackerFactory('*', {
            createDebugAdapterTracker: (session) => {
                return {
                    onDidSendMessage: (message) => {
                        if (message.type === 'event' && message.event === 'output') {
                            this.parseAndDisplay(message.body);
                        }
                    }
                };
            }
        }));
    }
    stop() {
        this.isActive = false;
        this.disposables.forEach(d => d.dispose());
        this.disposables = [];
    }
    handleOutput(body) {
        this.parseAndDisplay(body);
    }
    parseAndDisplay(body) {
        if (!body.output || body.category !== 'stdout')
            return;
        const output = body.output.trim();
        const source = body.source;
        if (source && source.path && typeof source.line === 'number' && source.line > 0) {
            // Validate the file exists and is accessible
            try {
                this.decorationManager.addLog(source.path, source.line, output);
            }
            catch (error) {
                console.error('Failed to add log decoration:', error);
            }
        }
    }
    dispose() {
        this.stop();
    }
}
exports.OutputCapture = OutputCapture;
//# sourceMappingURL=outputCapture.js.map