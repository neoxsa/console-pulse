const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

async function run() {
  const tmpDir = os.tmpdir();
  const tmpFile = path.join(tmpDir, `consolepulse-integration-${Date.now()}.js`);

  const content = `const __consolePulse = {
  outputs: [],
  log: function(line, ...args) { this.outputs.push({ line, type: 'log', message: args.map(a=>{ try { if (typeof a==='object') return JSON.stringify(a); return String(a);} catch(e){return String(a)} }).join(' ') }); console.log(...args); },
  error: function(line, ...args) { this.outputs.push({ line, type: 'error', message: args.map(a=>{ try { if (typeof a==='object') return JSON.stringify(a); return String(a);} catch(e){return String(a)} }).join(' ') }); console.error(...args); },
  warn: function(line, ...args) { this.outputs.push({ line, type: 'warn', message: args.map(a=>String(a)).join(' ') }); console.warn(...args); },
  finish: function() { console.log('__CONSOLE_PULSE_OUTPUT__'); console.log(JSON.stringify(this.outputs)); }
};

process.on('beforeExit', () => { __consolePulse.finish(); });
process.on('uncaughtException', (err) => { __consolePulse.finish(); console.error(err); process.exit(1); });
process.on('unhandledRejection', (err) => { __consolePulse.finish(); console.error(err); process.exit(1); });

__consolePulse.log(1, 'it-works', 42);
__consolePulse.warn(2, 'be-careful');

setTimeout(()=>{ __consolePulse.finish(); process.exit(0); }, 500);
`;

  fs.writeFileSync(tmpFile, content);

  const proc = spawn(process.execPath, [tmpFile], { env: process.env });

  let out = '';
  let err = '';

  proc.stdout.on('data', d=> out += d.toString());
  proc.stderr.on('data', d=> err += d.toString());

  proc.on('close', (code) => {
    try {
      if (err) console.error('Child stderr:', err.trim());

      const marker = '__CONSOLE_PULSE_OUTPUT__';
      if (!out.includes(marker)) {
        console.error('Marker not found in output');
        process.exit(2);
      }

      const idx = out.lastIndexOf(marker);
      const after = out.substring(idx + marker.length);
      const arrStart = after.indexOf('[');
      const json = after.substring(arrStart).trim();
      const outputs = JSON.parse(json);

      if (!Array.isArray(outputs) || outputs.length < 1) {
        console.error('Unexpected outputs:', outputs);
        process.exit(3);
      }

      console.log('Integration test passed — outputs:', outputs);
      fs.unlinkSync(tmpFile);
      process.exit(0);
    } catch (e) {
      console.error('Integration test failed:', e);
      try { fs.unlinkSync(tmpFile); } catch {}
      process.exit(4);
    }
  });
}

run();
