import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function readSystemPrompt() {
  return fs.readFileSync(path.join(__dirname, 'system.txt'), 'utf8').trim();
}

function toDataUrl(filePath) {
  const data = fs.readFileSync(filePath).toString('base64');
  return `data:image/jpeg;base64,${data}`;
}

export function userMessage(text) {
  return {
    role: 'user',
    content: [{ type: 'input_text', text }],
  };
}

export function buildRoundMessage({ roundNo, state, summaries, screenshotPath, userGoal }) {
  const summaryText = summaries.length
    ? summaries.map((item, index) => `${index + 1}. ${item}`).join('\n')
    : '无';

  const text = [
    `主目标:\n${userGoal || '无额外目标'}`,
    // `当前轮次: ${roundNo}`,
    `之前每轮总结:\n${summaryText}`,
    '当前页面:',
    JSON.stringify(state, null, 2),
  ].join('\n\n');

  return {
    role: 'user',
    content: [
      { type: 'input_text', text },
      { type: 'input_image', image_url: toDataUrl(screenshotPath), detail: 'auto' },
    ],
  };
}
