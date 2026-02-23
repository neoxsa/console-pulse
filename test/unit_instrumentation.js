const path = require('path');
const fs = require('fs');

try {
  const modulePath = path.join(__dirname, '..', 'out', 'instrumentationTemplate.js');
  if (!fs.existsSync(modulePath)) {
    console.error('Compiled instrumentation module not found at', modulePath);
    process.exit(2);
  }

  const tpl = require(modulePath);
  if (typeof tpl.getInstrumentationHeader !== 'function') {
    console.error('getInstrumentationHeader not found in compiled module');
    process.exit(3);
  }

  const header = tpl.getInstrumentationHeader();
  if (!header.includes('__CONSOLE_PULSE_OUTPUT__')) {
    console.error('Marker not present in header');
    process.exit(4);
  }

  if (!header.includes('process.on')) {
    console.error('Process hooks not present in header');
    process.exit(5);
  }

  console.log('Unit instrumentation test passed');
  process.exit(0);
} catch (e) {
  console.error('Unit test failed:', e);
  process.exit(1);
}
