#!/usr/bin/env node

const fs = require('node:fs/promises');
const path = require('node:path');
const readline = require('node:readline');
const puppeteer = require('puppeteer-core');

const { ResponsesAgent } = require('./llm');
const { buildRoundMessage, readSystemPrompt } = require('./prompts');
const { RoundLogger, captureState, makeRunDir } = require('./round_manage');
const { applyRoundNavigation } = require('./tool/navigate');

const ROOT = path.resolve(__dirname, '..');
const PROMPT_FILE = path.join(ROOT, 'prompt.txt');

function intEnv(name, fallback) {
  const value = Number.parseInt(process.env[name] || '', 10);
  return Number.isFinite(value) ? value : fallback;
}

class PromptReader {
  constructor(promptFile) {
    this.promptFile = promptFile;
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
  }

  async ensureFile() {
    try {
      await fs.access(this.promptFile);
    } catch {
      await fs.writeFile(this.promptFile, '');
    }
  }

  waitForEnter() {
    return new Promise((resolve) => {
      this.rl.question('', () => resolve());
    });
  }

  async readAndClear() {
    await this.ensureFile();
    const text = await fs.readFile(this.promptFile, 'utf8');
    await fs.writeFile(this.promptFile, '');
    return text.trim();
  }

  async read({ requireEnter }) {
    if (requireEnter) {
      await this.waitForEnter();
    }
    return this.readAndClear();
  }

  close() {
    this.rl.close();
  }
}

async function connectFirstTab() {
  const browserURL = process.env.CHROME_BROWSER_URL || 'http://127.0.0.1:9223';
  const browser = await puppeteer.connect({ browserURL, defaultViewport: null });
  const pages = await browser.pages();
  if (!pages.length) throw new Error('Chrome 9223 没有可用 tab。');
  return { browser, page: pages[0] };
}

function appendInstruction(current, next) {
  if (!next) return current;
  if (!current) return next;
  return `${current}\n\n用户追加指令:\n${next}`;
}

async function main() {
  const promptReader = new PromptReader(PROMPT_FILE);
  await promptReader.ensureFile();

  const { browser, page } = await connectFirstTab();
  const runDir = await makeRunDir(ROOT);
  const systemPrompt = readSystemPrompt();
  const llm = new ResponsesAgent({
    systemPrompt,
    logger: { write: async () => {} },
    readUserPrompt: (opts) => promptReader.read(opts),
  });

  const maxTurns = intEnv('MAX_TURNS', 8);
  const maxActions = intEnv('MAX_ACTIONS', 12);
  const summaries = [];
  let roundNo = 1;
  let userGoal = await promptReader.read({ requireEnter: false });

  if (!userGoal) {
    process.stdout.write(`prompt.txt 为空。写入指令后按回车开始；空回车表示继续一轮。\n`);
    userGoal = await promptReader.read({ requireEnter: true });
  }

  try {
    while (true) {
      const { state, screenshotPath } = await captureState(page, runDir, roundNo);
      const logger = new RoundLogger(runDir, roundNo);
      llm.logger = logger;

      await logger.write({ kind: 'round_start', roundNo, state, userGoal, maxTurns, maxActions });
      const initialMessage = buildRoundMessage({
        roundNo,
        state,
        summaries,
        screenshotPath,
        userGoal,
      });

      const result = await llm.runRound({ page, initialMessage, maxTurns, maxActions });
      await logger.write({ kind: 'round_finish', result });

      if (result.summary) summaries.push(result.summary);
      if (result.allFinished) {
        process.stdout.write(`任务完成。日志目录: ${runDir}\n`);
        break;
      }

      await applyRoundNavigation(page, result);

      process.stdout.write(`第 ${roundNo} 轮结束。日志目录: ${runDir}\n按回车继续；可先写 prompt.txt 追加指令。\n`);
      const nextInstruction = await promptReader.read({ requireEnter: true });
      userGoal = appendInstruction(userGoal, nextInstruction);
      roundNo += 1;
    }
  } finally {
    promptReader.close();
    await browser.disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
