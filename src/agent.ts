#!/usr/bin/env node
import 'dotenv/config'
import { connectFirstTab } from './browser.js';
import { intEnv, PROMPT_FILE, ROOT, TARGET_FILE } from './config.js';
import { ResponsesAgent } from './llm.js';
import { PromptReader } from './prompt_reader.js';
import { buildRoundMessage, readSystemPrompt } from './prompts.js';
import { RoundLogger, captureState, makeRunDir } from './round_manage.js';
import { applyRoundNavigation } from './tool/navigate.js';

function appendInstruction(current: string, next: string): string {
  if (!next) return current;
  if (!current) return next;
  return `${current}\n\n用户追加指令:\n${next}`;
}

async function main(): Promise<void> {
  const targetReader = new PromptReader(TARGET_FILE, { clearAfterRead: false });
  await targetReader.ensureFile();
  let userGoal = await targetReader.readUntilText({
    readBeforeWait: true,
    emptyMessage: 'target.txt 为空。写入目标后按回车开始。\n',
  });
  targetReader.close();

  const promptReader = new PromptReader(PROMPT_FILE);
  await promptReader.ensureFile();

  const { browser, page } = await connectFirstTab();
  const runDir = await makeRunDir(ROOT);
  const systemPrompt = readSystemPrompt();
  const llm = new ResponsesAgent({
    systemPrompt,
    logger: { write: async () => {} },
    readUserPrompt: () => promptReader.readUntilText({
      emptyMessage: 'prompt.txt 为空。写入回复后按回车。\n',
    }),
  });

  const maxTurns = intEnv('MAX_TURNS', 8);
  const maxActions = intEnv('MAX_ACTIONS', 12);
  const summaries: string[] = [];
  let roundNo = 1;

  try {
    while (true) {
      const { state, screenshotPath } = await captureState(page, runDir, roundNo);
      const logger = new RoundLogger(runDir, roundNo);
      llm.logger = logger;

      // await logger.write({ kind: 'round_start', roundNo, state, userGoal, maxTurns, maxActions });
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

      const nextInstruction = await promptReader.read();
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
