const { createHmac } = require('node:crypto');

const id = Number(process.argv[2]);
const expires = String(Math.floor(Date.now() / 1000) + 60);
const signature = createHmac('sha256', process.env.JWT_SECRET)
  .update(`media:${id}:${expires}`)
  .digest('hex');

fetch(`http://127.0.0.1:3000/api/v1/media-files/${id}?expires=${expires}&signature=${signature}`)
  .then(async (response) => {
    const bytes = (await response.arrayBuffer()).byteLength;
    console.log(`HTTP ${response.status}; ${response.headers.get('content-type')}; ${bytes} bytes`);
    if (!response.ok || !bytes) process.exitCode = 1;
  })
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
